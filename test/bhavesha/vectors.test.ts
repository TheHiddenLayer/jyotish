/**
 * IR-OV §9 item 1 (docs/spec/redesign/IR-OV.md): every external vector of test/fixtures/external/IR-OV.json (§8)
 * through the pure core `bhaveshaFrom` on its own signs and longitudes, every stated field; the vectors that name a
 * chart (OV-D-01 to -05, -07, -08) also through `computeChart` with DEFAULT_CALC_SETTINGS. The yoga items a vector's
 * exchanges name come from the shipped yoga evaluator on the same placed chart (test/yogas/helpers.ts).
 *
 * The fixture itself: its `published` markers name one stated entry each (§8), and every degree that §8 and the
 * fixture's strings quote is the truncation of one of the vector's own longitudes, as the app writes angles; any
 * other decimal must be on the test's list of verse and section numbers or of checked differences (§9 item 1). Each
 * published vector's §8 text and its `publishedClaim` quote the same words of the author. The §5 source strings are
 * read from the spec and cite each verse for what it says (§0).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartResult, PlanetId } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS } from '@engine/index'
import { bhaveshaFrom } from '@engine/bhavesha'
import { item, yogasOf } from '../yogas/helpers'
import { bhaveshaOf, expectRecord, FIXTURE, placedBodies, SPEC, SPEC_SOURCE, vectorChartInput, type OvVector, type Reference } from './helpers'

const E10B = JSON.parse(readFileSync(resolve('test/fixtures/external/E10b.json'), 'utf8')) as { vectors: { id: string; input: { lagna: number; lon: unknown } | string }[] }

const SCHEMA_FIELDS = [
  'lords', 'lordsOf', 'lordHouse', 'lordHouseOf', 'countFromHouse', 'rows', 'ownHouse', 'dusthanaFrom', 'occupants',
  'occupantsIn', 'terminals', 'terminalOf', 'paths', 'exchanges', 'yogaIds',
]

/** §8: the fields a `published` marker may name by house, and the two it may name whole. */
const BY_HOUSE = ['lords', 'lordHouse', 'countFromHouse', 'ownHouse', 'lordsOf', 'lordHouseOf', 'exchanges']
const WHOLE = ['lordsOf', 'lordHouseOf']

/** §8's text of each vector: from its bold id to the next vector or heading (the section ends at §9's heading). */
const SECTION_8 = SPEC.slice(SPEC.indexOf('## 8. External vectors'), SPEC.indexOf('## 9. Tests'))
const SPEC_TEXT = new Map(
  [...`${SECTION_8}#`.matchAll(/^\*\*(OV-[A-Z]-[A-Z0-9-]+)\*\*[\s\S]*?(?=^\*\*OV-|^#)/gm)].map((m) => [m[1] ?? '', m[0]] as const),
)

/** `v` truncated to `d` decimals, as the app writes angles. */
const truncated = (v: number, d: number): string => (Math.floor(v * 10 ** d) / 10 ** d).toFixed(d)

/** A decimal not inside a longer number or a clock reading (`05:07:39.29` is a time, `2.10.03` a version). */
const DECIMAL = /(?<![\d.:])(\d+)\.(\d+)(?![\d.])/g
/** Degrees and minutes within a sign (`1°20′`, `27 deg 17 min`). */
const DEG_MIN = /(\d+)(?:°| deg )(\d+)(?:′| min)/g

/**
 * §9 item 1: the decimals of a vector's §8 text and fixture strings that are not longitudes: verse and section
 * numbers, times in seconds and one JD. Every other decimal must be one of the vector's longitudes truncated, or a
 * difference listed below.
 */
const NOT_A_LONGITUDE: Readonly<Record<string, readonly string[]>> = {
  'OV-P-SAN': ['36.5', '3.16'], // BPHS-S note to 36.5–6; Y §3.16
  'OV-D-02': ['4.1', '2447030.770828056', '0.455'], // §4.1; the working instant's JD UT1; UT1 − UTC in seconds
  'OV-D-03': ['4.1'], // §4.1
  'OV-D-04': ['4.1', '7.2', '0.467'], // §4.1; UT §7.2; UT1 − UTC in seconds
  'OV-D-05': ['5.1'], // AC §5.1
  'OV-D-08': ['4.1', '2.5', '16.235', '16.234', '16.237', '0.005'], // §4.1; the speed's noise, 2.5e-8 °/d; the app's ΔT at noon, 00:00 and 24:00 UT, and its excess over SWE's, in seconds
  'OV-T-01': ['34.11', '6.32'], // BPHS-S 34.11–12; PD 6.32
  'OV-T-02': ['1.2'], // vargas §1.2
  'OV-T-03': ['15.4', '15.5', '15.20', '24.21'], // PD 15.4, 15.5, 15.20; BPHS-G 24.21
  'OV-T-04': ['24.78'], // BPHS-G 24.78
}

/** §9 item 1: the differences of two longitudes a vector quotes, `[quoted, minuend, subtrahend]` (OV-D-02: Ve − Su). */
const DIFFERENCES: Readonly<Record<string, readonly (readonly [string, PlanetId, PlanetId])[]>> = {
  'OV-D-02': [['0.00102', 'Ve', 'Su']],
}

/** A vector's longitudes: its Lagna and nine grahas (`input`), and those it quotes at other instants. */
const longitudesOf = (v: OvVector): number[] => [
  ...(v.input === undefined ? [] : [v.input.lagna, ...Object.values(v.input.lon)]),
  ...(v.quotedLongitudes ?? []).map((q) => q.lon),
]

/**
 * Every decimal and every degrees-and-minutes figure of `text` (a vector's §8 text or its fixture strings) is one of
 * `v`'s longitudes truncated, a listed difference of two of them truncated, or a figure `NOT_A_LONGITUDE` lists for
 * `v`; any other figure fails, so a mistyped degree cannot pass. Returns how many figures it read.
 */
function expectTruncated(text: string, v: OvVector, label: string): number {
  const values = longitudesOf(v)
  const allowed = NOT_A_LONGITUDE[v.id] ?? []
  const differences = DIFFERENCES[v.id] ?? []
  let n = 0
  for (const m of text.matchAll(DECIMAL)) {
    n++
    if (allowed.includes(m[0])) continue
    const d = (m[2] ?? '').length
    const difference = differences.find(([quoted]) => quoted === m[0])
    if (difference !== undefined) {
      const [, a, b] = difference
      if (v.input === undefined) throw new Error(`${label}: a difference needs the vector's input`)
      expect(truncated(v.input.lon[a] - v.input.lon[b], d), `${label}: ${a} − ${b}`).toBe(m[0])
      continue
    }
    expect(values.map((x) => truncated(x, d)), `${label}: ${m[0]} is no longitude of the vector truncated`).toContain(m[0])
  }
  for (const m of text.matchAll(DEG_MIN)) {
    n++
    const minutes = Number(m[1]) * 60 + Number(m[2])
    expect(values.map((x) => Math.floor((x % 30) * 60)), `${label}: ${m[0]} is no longitude of the vector truncated`).toContain(minutes)
  }
  return n
}

/** The fixture's vector `id`. */
function vector(id: string): OvVector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-OV.json has no ${id}`)
  return v
}

const placed = FIXTURE.vectors.filter((v): v is OvVector & { input: NonNullable<OvVector['input']> } => v.input !== undefined)
const charted = FIXTURE.vectors.filter((v) => v.expectedFromChart !== undefined)

describe('IR-OV.json: the fixture', () => {
  it('holds exactly the vectors of IR-OV §8, each with a provenance, a source and only schema fields', () => {
    const inSpec = [...SECTION_8.matchAll(/^\*\*(OV-[A-Z]-[A-Z0-9-]+)\*\*/gm)].map((m) => m[1])
    expect(inSpec).toHaveLength(21)
    expect(FIXTURE.vectors.map((v) => v.id).sort()).toEqual([...inSpec].sort())
    expect([...SPEC_TEXT.keys()].sort()).toEqual([...inSpec].sort())
    for (const v of FIXTURE.vectors) {
      expect(['published', 'text', 'derived'], v.id).toContain(v.provenance)
      expect(v.source.length, v.id).toBeGreaterThan(0)
      for (const r of Object.keys(v.expected)) expect(['lagna', 'moon'], v.id).toContain(r)
      for (const e of Object.values(v.expected)) for (const k of Object.keys(e)) expect(SCHEMA_FIELDS, `${v.id} ${k}`).toContain(k)
      if (v.provenance === 'published') expect(v.published.length, v.id).toBeGreaterThan(0)
      else expect(v.published, v.id).toEqual([])
    }
  })

  it('marks each published entry by its house; no complete field, occupant list or order is marked whole (§8, §10 Q7)', () => {
    let markers = 0
    for (const v of FIXTURE.vectors) {
      for (const marker of v.published) {
        const label = `${v.id} published ${marker}`
        const m = /^(lagna|moon)\.(\w+)(?::(\d+))?$/.exec(marker)
        if (m === null) throw new Error(`${label}: not '<reference>.<field>' or '<reference>.<field>:<h>'`)
        const ref = m[1] as Reference
        const field = m[2] ?? ''
        const h = m[3]
        const stated = (v.expected[ref] as Record<string, unknown> | undefined)?.[field]
        expect(stated, label).toBeDefined()
        markers++
        if (h === undefined) {
          expect(WHOLE, label).toContain(field)
          continue
        }
        expect(BY_HOUSE, label).toContain(field)
        const house = Number(h)
        expect(house >= 1 && house <= 12, label).toBe(true)
        if (field === 'ownHouse') expect(stated, label).toContain(house)
        else if (field === 'lordsOf' || field === 'lordHouseOf') expect(Object.keys(stated as object), label).toContain(h)
        else if (field === 'exchanges') expect((stated as { a: number; b: number }[]).some((x) => x.a === house || x.b === house), label).toBe(true)
        else expect(stated, label).toHaveLength(12)
      }
    }
    expect(markers).toBeGreaterThan(0)
  })

  it('quotes every degree truncated, in §8 and in its own strings; no other decimal but the listed ones (§8, §9 item 1)', () => {
    let checked = 0
    for (const v of FIXTURE.vectors) {
      const spec = SPEC_TEXT.get(v.id) ?? ''
      const strings = [v.source, v.working ?? '', v.publishedClaim ?? ''].join(' ')
      checked += expectTruncated(spec, v, `${v.id} §8`)
      checked += expectTruncated(strings, v, `${v.id} fixture`)
      // the lists name only figures the vector's text holds
      for (const x of NOT_A_LONGITUDE[v.id] ?? []) expect(`${spec} ${strings}`.match(DECIMAL), `${v.id} lists ${x}`).toContain(x)
      for (const [x] of DIFFERENCES[v.id] ?? []) expect(spec.match(DECIMAL), `${v.id} lists ${x}`).toContain(x)
    }
    expect(Object.keys(NOT_A_LONGITUDE).every((id) => SPEC_TEXT.has(id))).toBe(true)
    expect(checked).toBeGreaterThan(80)
  })

  it('fails a mistyped degree, a mistyped difference and an OV-D-08 degree that matches none of its quoted longitudes', () => {
    // the check before fix round 2 skipped a figure more than one last-digit unit from every longitude, and every
    // figure of a vector without `input`; each line below is one such figure
    expect(expectTruncated('Ma Le 126.40°', vector('OV-D-01'), 'OV-D-01')).toBe(1)
    expect(() => expectTruncated('Ma Le 127.40°', vector('OV-D-01'), 'OV-D-01')).toThrow(/127\.40 is no longitude/)
    expect(expectTruncated('Mars is 1°20′ into Virgo', vector('OV-P-R68'), 'OV-P-R68')).toBe(1)
    expect(() => expectTruncated('Mars is 2°20′ into Virgo', vector('OV-P-R68'), 'OV-P-R68')).toThrow(/2°20′ is no longitude/)
    expect(expectTruncated('Ve − Su = +0.00102°', vector('OV-D-02'), 'OV-D-02')).toBe(1)
    expect(() => expectTruncated('Ve − Su = +0.00103°', vector('OV-D-02'), 'OV-D-02')).toThrow(/0\.00103 is no longitude/)
    expect(expectTruncated('210.04° at 00:00 UT', vector('OV-D-08'), 'OV-D-08')).toBe(1)
    expect(() => expectTruncated('210.05° at 00:00 UT', vector('OV-D-08'), 'OV-D-08')).toThrow(/210\.05 is no longitude/)
  })

  it("quotes, for each published vector, the same words of the author in §8 and in 'publishedClaim' (§8)", () => {
    // OV-P-R10: Raman's sentence placing the yoga ("in Scorpio the 9th from Lagna") is quoted on both sides
    let quotes = 0
    for (const v of FIXTURE.vectors.filter((x) => x.provenance === 'published')) {
      const inSpec = [...(SPEC_TEXT.get(v.id) ?? '').matchAll(/"([^"]+)"/g)].map((m) => (m[1] ?? '').replace(/\s+/g, ' '))
      expect(inSpec.length, v.id).toBeGreaterThan(0)
      for (const q of inSpec) expect(v.publishedClaim ?? '', `${v.id}: "${q}"`).toContain(q)
      quotes += inSpec.length
    }
    expect(vector('OV-P-R10').publishedClaim).toContain('Chandra Mangala Yoga has taken place in Scorpio the 9th from Lagna.')
    expect(quotes).toBeGreaterThan(20)
  })

  it('copies the positions of its E10b vectors exactly', () => {
    for (const v of placed) {
      if (v.input.positionsFrom === undefined) continue
      const src = E10B.vectors.find((x) => x.id === v.input.positionsFrom)?.input
      if (src === undefined || typeof src === 'string') throw new Error(`${v.id}: E10b.json has no placed vector ${v.input.positionsFrom}`)
      expect({ lagna: v.input.lagna, lon: v.input.lon }, v.id).toEqual({ lagna: src.lagna, lon: src.lon })
    }
  })
})

describe('IR-OV.json through bhaveshaFrom (§2, §3, §5)', () => {
  it.each(placed.map((v) => [v.id, v] as const))('%s', (id, v) => {
    const bodies = placedBodies(v.input.lon)
    const yogas = yogasOf({ lagna: v.input.lagna, lon: v.input.lon })
    const keys = new Set(yogas.yogas.map((y) => y.key))
    for (const ref of ['lagna', 'moon'] as const) {
      const e = v.expected[ref]
      if (e === undefined) continue
      const r = bhaveshaFrom(ref, ref === 'lagna' ? Math.floor(v.input.lagna / 30) : bodies.Mo.sign, bodies, keys)
      expect(r.reference, `${id} ${ref}`).toBe(ref)
      expect(r.source, `${id} ${ref}`).toBe(SPEC_SOURCE[ref])
      expectRecord(r, e, `${id} ${ref}`)
      for (const [key, yogaId] of Object.entries(e.yogaIds ?? {})) expect(item(yogas, key).id, `${id} ${key}`).toBe(yogaId)
    }
  })
})

describe('IR-OV.json through computeChart (§4)', () => {
  it.each(charted.map((v) => [v.id, v] as const))('%s', (id, v) => {
    const chart: ChartResult = computeChart(vectorChartInput(v), DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const ind = v.expectedIndeterminate
    for (const k of ind?.includes ?? []) expect(chart.indeterminate, `${id} ${k}`).toContain(k)
    for (const k of ind?.excludes ?? []) expect(chart.indeterminate, `${id} ${k}`).not.toContain(k)
    if (ind?.moonSigns !== undefined) expect(chart.unknownTime?.moonSigns, id).toHaveLength(ind.moonSigns)
    if (v.expectedFromChart === 'absent') {
      expect('bhavesha' in chart, id).toBe(false)
      return
    }
    const ref = v.expectedFromChart as Reference
    const e = v.expected[ref]
    if (e === undefined) throw new Error(`${id}: no expected '${ref}' record`)
    const r = bhaveshaOf(chart, id)
    expect(r.reference, id).toBe(ref)
    expect(r.source, id).toBe(SPEC_SOURCE[ref])
    expectRecord(r, e, `${id} computeChart`)
    for (const [key, yogaId] of Object.entries(e.yogaIds ?? {})) expect(chart.yogas?.yogas.find((y) => y.key === key)?.id, `${id} ${key}`).toBe(yogaId)
  })

})

describe('IR-OV §0, §8: what each source says, and who says it', () => {
  it('§0 and §10 Q1 cite PD 15.4, the verse that counts the 6th, 8th and 12th from each bhāva, with its words', () => {
    const words = '"Mal-fics posited in the 6 th, 8 th and 12 th places counted from the Lagna or other Bhava under'
    const sources = SPEC.slice(SPEC.indexOf('## 0. Sources'), SPEC.indexOf('## 1. Conventions'))
    const q1 = SPEC.split('\n').find((l) => l.startsWith('| Q1 |')) ?? ''
    expect(sources).toContain('ch. 15 ślokas 4–7')
    expect(sources.replace(/\s+/g, ' ')).toContain(`[VERIFIED PD 15.4], the verse before 15.5`)
    expect(sources.replace(/\s+/g, ' ')).toContain(words)
    expect(q1).toContain('[VERIFIED PD 15.4]')
    expect(q1).toContain(words)
  })

  it('§0 and §10 Q1 quote PD 15.3 (a lord in the 8th, no point named) and call PD 15.7 a daśā clause', () => {
    const sources = SPEC.slice(SPEC.indexOf('## 0. Sources'), SPEC.indexOf('## 1. Conventions')).replace(/\s+/g, ' ')
    const q1 = SPEC.split('\n').find((l) => l.startsWith('| Q1 |')) ?? ''
    const words15_3 = '"Of the Lagna and other Bhavas examined in succession, whichever Bhava has its lord occupying the 8 th place"'
    for (const text of [sources, q1]) {
      expect(text).toContain(`[VERIFIED PD 15.3]`)
      expect(text).toContain(words15_3)
      expect(text).toContain('during their Dasa periods')
      expect(text).toContain('"the lord of the 8 th house reckoned from the Bhava"')
    }
    expect(sources).toContain('[VERIFIED PD 15.7] is a daśā clause, not a rule about where a bhāva\'s lord stands')
    expect(q1).toContain('Not about a lord\'s place: [VERIFIED PD 15.7]')
  })

  it("names Chart 21's native as the working's identification, never as Raman's words (§8)", () => {
    const v = vector('OV-P-R21')
    const text = (SPEC_TEXT.get('OV-P-R21') ?? '').replace(/\s+/g, ' ')
    expect(text).toContain("Raman does not name the native; the printed birth data (14-12-1895 at 3-5 a.m.) are King George VI's, an identification of the working's, not Raman's")
    expect(v.source).toContain('Raman does not name the native')
    expect(v.publishedClaim).not.toMatch(/George/)
    expect(text.slice(0, text.indexOf('Raman does not name'))).not.toMatch(/George/)
  })
})

describe('IR-OV §5: the source strings', () => {
  it('carry no non-ASCII character but ā (U+0101) and – (U+2013)', () => {
    for (const s of Object.values(SPEC_SOURCE)) expect([...s].filter((c) => c.charCodeAt(0) > 127 && c !== 'ā' && c !== '–'), s).toEqual([])
  })

  it('cite PD 15.4 and 15.20 for the count from the bhāva and PD 15.5 for the 6th, 8th and 12th only (§0, §10 Q1)', () => {
    // §0: 15.4 ("counted from the Lagna or other Bhava") and 15.20 ("considered as the Lagna") name the bhāva; 15.5
    // names no point; 15.3 names none either and 15.7 is a daśā clause, so neither is cited
    for (const s of Object.values(SPEC_SOURCE)) {
      const clauses = s.split('; ')
      expect(clauses.filter((c) => c.startsWith('count from the bhāva')), s).toEqual(['count from the bhāva PD 15.4, 15.20'])
      expect(clauses.filter((c) => c.includes('15.5')), s).toEqual(['6/8/12 PD 15.5'])
      expect(s, s).not.toMatch(/15\.[37]\b/)
    }
  })
})
