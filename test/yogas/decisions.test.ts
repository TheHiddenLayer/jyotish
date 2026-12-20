/**
 * docs/spec/yogas.md §11 (source disagreements and decisions) against the label list at the top of the spec: every row
 * carries the label its sources call for, a DISPUTED row records the decision, its reason and the other reading, and
 * the label is applied the same way wherever the spec, the fixture and the Settings catalogue point to the row.
 *
 * The expected label of each row (`EXPECTED`) was set by reading the sources the row cites (fix round 4, §17; Q24 in
 * the instrument port, §19), not by reading the spec's Label column: the comment on each entry names the texts that
 * disagree, or why none do.
 */
import type { PlanetId } from '@shared/types'
import { describe, expect, it } from 'vitest'
import { SAMPLE_INPUT } from '../../src/renderer/src/model/sample'
import { ITEMS as YOGA_SETTINGS } from '../../src/renderer/src/model/settingsMeta/yogas'
import { at, BASE, cond, FIXTURE, item, place, placedOf, vector, yogasOf } from './helpers'
import { catalogTable, lineIndex, paragraph, SPEC_LINES, tableAfter, ticks } from './spec'

type Label = 'DISPUTED' | '[IMPL]' | 'UNVERIFIED' | 'SCOPE' | `[VERIFIED ${string}]`

const EXPECTED: Record<string, Label[]> = {
  Q1: ['DISPUTED'], // BPHS 41.28, 39.37, PVR 11.7.1 (any house) vs BPHS 34.11-12 with Santhanam's notes (angle or trine; opposition)
  Q2: ['UNVERIFIED'], // no verse states the pair table (BPHS 41.16 and PVR 11.9 give the principle only)
  Q3: ['DISPUTED'], // PD 6.57 and Raman 105-107 (any duḥsthāna) vs PVR 11.6 (the 6th lord in the 6th, etc.)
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
  Q24: ['[VERIFIED PD 6.32]'], // PD 6.32's count (30/8/28 of the 66 pairs of bhāvas) and Sastri's list fit the pair only; its words read word by word fit either; no source read gives the lordship reading (as Q8, SCOPE C91)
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
  it('the rows are Q1…Q24 in order, and each carries the label its sources call for', () => {
    expect(ROWS.map((r) => r.q)).toEqual(Array.from({ length: 24 }, (_, i) => `Q${i + 1}`))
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

  // Sastri lists PD 6.32's 66 exchanges pair by pair: two bhāvas whose lords occupy each other's bhāva, the class the
  // pair's. Read word by word, the verse (30 "caused by the lords of the 6th, 8th and 12th", 8 "by the lord of the 3rd")
  // would make an exchange Dainya whenever either graha lords a duḥsthāna, and otherwise Khala whenever either lords the
  // 3rd: the class of every bhāva the two grahas lord. Worked here from the placements alone, with yogas §1.1's
  // whole-sign houses, §1.2's sign lords and §3.16's class of a set of bhāvas (Dainya with any of 6, 8, 12; else Khala
  // with 3; else Mahā).
  const SIGN_LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju']
  const HOUSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  const sign = (lon: number): number => Math.floor(lon / 30)
  const houseOf = (lagna: number, lon: number): number => ((sign(lon) - sign(lagna) + 12) % 12) + 1
  const lordOf = (lagnaSign: number, h: number): string | undefined => SIGN_LORD[(lagnaSign + h - 1) % 12]
  const lordships = (lagna: number, g: string): number[] => HOUSES.filter((h) => lordOf(sign(lagna), h) === g)
  type PvClass = 'dainya' | 'khala' | 'maha'
  const classOf = (hs: readonly number[]): PvClass => (hs.some((h) => h === 6 || h === 8 || h === 12) ? 'dainya' : hs.includes(3) ? 'khala' : 'maha')

  it('PD 6.32 (§11 Q24): an exchange is classed by its two bhāvas; a graha’s other lordship does not count', () => {
    // E10b-T-PV1: Aries Lagna; Mercury, lord of the 3rd and the 6th, in the 11th; Saturn, lord of the 10th and the 11th,
    // in the 3rd. The pair is (3, 11): Khala; Mercury's 6th lordship would make it Dainya.
    const pv1 = placedOf(vector('E10b-T-PV1'))
    expect(vector('E10b-T-PV1').agreement).toBe('agrees')
    expect([lordships(pv1.lagna, 'Me'), lordships(pv1.lagna, 'Sa')]).toEqual([[3, 6], [10, 11]])
    expect([houseOf(pv1.lagna, pv1.lon.Me), houseOf(pv1.lagna, pv1.lon.Sa)]).toEqual([11, 3])
    const khala = item(yogasOf(pv1, {}), 'parivartana:Me-Sa')
    expect(khala.id).toBe('parivartana.khala')
    expect([cond(khala, 'thirdA').value, cond(khala, 'thirdB').value]).toEqual([11, 3])

    // The 9th and 11th lords exchanged: from a Gemini Lagna Mars (also the 6th lord) and Saturn (also the 8th), as on
    // the app's sample chart (Delhi 2000); from a Leo Lagna Mars (also the 4th) and Mercury (also the 2nd). One pair, one
    // class. And the Lagna and 10th lords exchanged from a Leo Lagna: the Sun in Taurus and Venus (also the 3rd lord) in
    // Leo, Mahā although by every lordship it would be Khala.
    const gemini = place(BASE, { La: at('Ge'), Ma: at('Aq'), Sa: at('Ar') })
    const leo = place(BASE, { La: at('Le'), Ma: at('Ge'), Me: at('Ar') })
    const leoSuVe = place(BASE, { La: at('Le'), Su: at('Ta'), Ve: at('Le') })
    expect([lordships(gemini.lagna, 'Ma'), lordships(gemini.lagna, 'Sa')]).toEqual([[6, 11], [8, 9]])
    expect([lordships(leo.lagna, 'Ma'), lordships(leo.lagna, 'Me')]).toEqual([[4, 9], [2, 11]])
    expect([lordships(leoSuVe.lagna, 'Su'), lordships(leoSuVe.lagna, 'Ve')]).toEqual([[1], [3, 10]])
    const cases = [
      { p: gemini, key: 'parivartana:Ma-Sa', a: 'Ma', b: 'Sa', houses: [9, 11], byLordship: 'dainya' },
      { p: leo, key: 'parivartana:Ma-Me', a: 'Ma', b: 'Me', houses: [11, 9], byLordship: 'maha' },
      { p: leoSuVe, key: 'parivartana:Su-Ve', a: 'Su', b: 'Ve', houses: [10, 1], byLordship: 'khala' },
    ] as const
    for (const { p, key, a, b, houses, byLordship } of cases) {
      expect([houseOf(p.lagna, p.lon[a]), houseOf(p.lagna, p.lon[b])], key).toEqual(houses)
      expect(classOf([...lordships(p.lagna, a), ...lordships(p.lagna, b)]), key).toBe(byLordship)
      const y = item(yogasOf(p, {}), key)
      expect(y.id, key).toBe('parivartana.maha')
      expect([cond(y, 'mahaA').value, cond(y, 'mahaB').value], key).toEqual(houses)
    }

    const q24 = paragraph('| Q24 |')
    for (const s of [
      '[VERIFIED PD 6.32]',
      'PD 6.32',
      'Sastri',
      'caused by the lords of the 6th, 8th and 12th',
      'caused by the lord of the 3rd',
      'Dainya when either graha also lords the 6th, 8th or 12th, and otherwise Khala when either also lords the 3rd',
      '`hA` and `hB`',
      'E10b-T-PV1',
      'Gemini Lagna',
      'Leo Lagna',
    ]) {
      expect(q24).toContain(s)
    }
  })

  it('PD 6.32 (§11 Q24): the verse’s 30 + 8 + 28 class the 66 pairs of bhāvas; from one Lagna 27 or 28 exchanges are Dainya by the pair, 43 or 48 by every lordship', () => {
    const pairs = HOUSES.flatMap((a) => HOUSES.filter((b) => b > a).map((b) => [a, b] as const))
    const tally = (classes: PvClass[]): Record<PvClass, number> => {
      const n = (k: PvClass): number => classes.filter((c) => c === k).length
      return { dainya: n('dainya'), khala: n('khala'), maha: n('maha') }
    }
    expect(tally(pairs.map((hs) => classOf(hs)))).toEqual({ dainya: 30, khala: 8, maha: 28 })
    expect(FIXTURE.vectors.find((v) => v.id === 'E10b-E-PD6.32')?.expected).toEqual({ dainya: 30, khala: 8, maha: 28 })
    // the row's arithmetic (SCOPE C91), counted over the pairs: those with none of 6, 8 and 12 are the C(9,2) = 36 pairs
    // of the other nine bhāvas, so 66 - 36 = 30 hold one; of the 36, the 8 with the 3rd are Khala and the C(8,2) = 28
    // without it Mahā
    const choose2 = (n: number): number => (n * (n - 1)) / 2
    const noDusthana = pairs.filter((hs) => !hs.some((h) => h === 6 || h === 8 || h === 12))
    const withThird = noDusthana.filter((hs) => hs.includes(3))
    expect([pairs.length, noDusthana.length, pairs.length - noDusthana.length, withThird.length, noDusthana.length - withThird.length]).toEqual([
      choose2(12),
      choose2(9),
      30,
      8,
      choose2(8),
    ])
    // From each Lagna, Aries to Pisces: the exchanges possible there (the pairs whose two signs have different lords,
    // 66 - 5), the Dainya among them by the pair and by every bhāva the two grahas lord. By the pair, worked by hand: the
    // verse's 30 less the pairs with one lord that hold the 6th, 8th or 12th (Aries: Mars's 1 and 8, Mercury's 3 and 6,
    // Jupiter's 9 and 12, so 27; Leo: Jupiter's 5 and 8, Saturn's 6 and 7, so 28).
    const byPair: number[] = []
    const byLordship: number[] = []
    for (let L = 0; L < 12; L++) {
      const possible = pairs.filter(([a, b]) => lordOf(L, a) !== lordOf(L, b))
      expect(possible.length, `Lagna sign ${L}`).toBe(61)
      byPair.push(tally(possible.map((hs) => classOf(hs))).dainya)
      byLordship.push(tally(possible.map(([a, b]) => classOf(HOUSES.filter((h) => lordOf(L, h) === lordOf(L, a) || lordOf(L, h) === lordOf(L, b))))).dainya)
    }
    expect(byPair).toEqual([27, 27, 27, 27, 28, 28, 27, 27, 28, 28, 28, 28])
    expect(byLordship).toEqual([48, 48, 48, 48, 43, 43, 48, 48, 43, 43, 43, 43])
    const q24 = paragraph('| Q24 |')
    expect(rowOf('Q24').decision).toContain('30 hold the 6th, 8th or 12th (66 − C(9,2) = 66 − 36), 8 hold the 3rd and none of those (the 3rd with each of 1, 2, 4, 5, 7, 9, 10 and 11), and the other 28 (C(8,2)) are Mahā')
    expect(q24).toContain('the verse\'s 30 + 8 + 28 class the 66 pairs with no Lagna named')
    expect(q24).toContain('of the 61 exchanges possible there (the 66 pairs less the 5 whose two signs have one lord), 27 or 28 are Dainya by the two bhāvas')
    expect(q24).toContain('and 43 or 48 by every lordship, more than the verse\'s 30 Dainya among all 66')
  })

  it('PD 6.32 (§11 Q24): the reading the count rules out names every vector whose asserted class it changes, and the sample chart as the app names it', () => {
    const changed: string[] = []
    for (const v of FIXTURE.vectors) {
      if (typeof v.input === 'string') continue
      const p = placedOf(v)
      for (const run of Object.values(v.expected) as Record<string, { id?: string } | null>[]) {
        for (const [key, want] of Object.entries(run)) {
          if (!key.startsWith('parivartana:') || want === null || want.id === undefined) continue
          const [a, b] = key.slice('parivartana:'.length).split('-') as [PlanetId, PlanetId]
          const byPair = classOf([houseOf(p.lagna, p.lon[a]), houseOf(p.lagna, p.lon[b])])
          expect(want.id, `${v.id} ${key}`).toBe(`parivartana.${byPair}`)
          if (classOf([...lordships(p.lagna, a), ...lordships(p.lagna, b)]) !== byPair) changed.push(v.id)
        }
      }
    }
    const q24 = paragraph('| Q24 |')
    // [VERIFIED PD 6.32] (SCOPE C91): the lordship reading is in the row's Sources, as the reading the count rules out
    const { sources, decision } = rowOf('Q24')
    const ruledOut = sources.indexOf('The reading the count rules out')
    expect(ruledOut, 'Q24 Sources: the reading the count rules out').toBeGreaterThan(0)
    const other = sources.slice(ruledOut)
    // the reading as `changed` applies it: both clauses, the 3rd lord's Khala beside the duḥsthāna lords' Dainya
    expect(other).toContain('an exchange Dainya when either graha also lords the 6th, 8th or 12th, and otherwise Khala when either also lords the 3rd')
    expect(decision, 'Q24 Decision: the vectors that reading changes are named in the Sources only').not.toMatch(/E10b-T-/)
    const changedIds = [...new Set(changed)].sort()
    expect(changedIds).toEqual(['E10b-T-PV1', 'E10b-T-RJ1'])
    expect([...new Set(other.match(/E10b-[A-Z]+-[A-Za-z0-9.-]*[A-Za-z0-9]/g))].sort()).toEqual(changedIds)
    // a vector citing a class of PD 6.32 states it by the pair of exchanged bhāvas, not by "the 6th, 8th or 12th lord"
    const cited = FIXTURE.vectors.filter((v) => /^PD 6\.32 \(\d+ (Dainya|Khala|Maha)/.test(v.source))
    expect(cited.map((v) => v.id).sort()).toEqual(['E10b-T-PV1', 'E10b-T-PV2'])
    for (const v of cited) expect(v.source, v.id).toMatch(/one of the two exchanged bhavas is the (3rd|6th, 8th or 12th)/)
    const { year, month, day, hour, minute } = SAMPLE_INPUT.dateTime
    const pad = (n: number): string => String(n).padStart(2, '0')
    expect(other).toContain(`the app's sample chart (${SAMPLE_INPUT.place.name} ${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)} IST, display §13.3 Chart A`)
    expect(q24).not.toMatch(/second chart/)
  })
})
