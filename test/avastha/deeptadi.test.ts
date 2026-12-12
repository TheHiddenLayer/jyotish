// Dīptādi avasthās (jaimini-misc §11.3): the state tables against the spec text and display §2.5, the external and
// text-clause vectors of test/fixtures/external/E7c.json (one worked example per state per scheme, precedence,
// portion boundaries, nodes), and the §11.3.3 resolution rule as properties. No expected value here comes from the
// engine: the fixture's states were taken from the verses / published examples, and the spec tables are parsed from
// docs/spec/jaimini-misc.md.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CompoundRelation, DeeptadiScheme, DignityKey, NaturalNature, PlanetId, SevenPlanetId, StarPlanetId } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { DEEPTADI_NAMES, EXALTATION, MOOLATRIKONA, OWN_SIGNS, SIGN_LORD } from '@shared/constants'
import {
  BPHS45_STATES,
  DEEPTADI_STATES,
  deeptadiBphs45,
  deeptadiInputs,
  deeptadiPhaladeepika3,
  deeptadiStateDef,
  evaluateDeeptadi,
  PD3_PLACEMENTS,
  PD3_SHADVARGA,
  pd3BeneficVargaWeight,
  pd3VargaLords,
  PHALADEEPIKA3_STATES,
  type DeeptadiChartInputs,
  type DeeptadiEvaluation,
  type DeeptadiGrahaInputs,
  type DeeptadiStateDef,
  type SignPortion,
} from '@engine/deeptadi'
import { compoundRelation, computeRelationships, dignityOf, naturalRelation, temporalRelation, vargaDignity } from '@engine/dignity'
import { splitLongitude } from '@engine/math'
import { computeNatures } from '@engine/natures'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { ITEMS as AVASTHA_META } from '../../src/renderer/src/model/settingsMeta/avastha'
import { ITEMS as JAIMINI_META } from '../../src/renderer/src/model/settingsMeta/jaimini'
import { ITEMS as STRENGTH_META } from '../../src/renderer/src/model/settingsMeta/strength'

const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const
const sg = (a: string): number => {
  const i = SIGNS.indexOf(a as (typeof SIGNS)[number])
  if (i < 0) throw new Error(`bad sign ${a}`)
  return i
}
const SCHEMES: readonly DeeptadiScheme[] = ['bphs45', 'phaladeepika3']

// ---------------------------------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------------------------------

type Flags = { combust?: boolean; retro?: boolean; defeated?: boolean }
interface VInput extends Flags {
  planet?: PlanetId
  lon?: number
  rel?: CompoundRelation | null | Partial<Record<PlanetId, CompoundRelation>>
  malCo?: PlanetId[] | Partial<Record<PlanetId, PlanetId[]>>
  relationshipMode?: 'panchadha' | 'naisargika'
  natures?: Partial<Record<'Mo' | 'Me', NaturalNature>>
  others?: Partial<Record<PlanetId, number>>
  chartBySign?: Partial<Record<PlanetId, string>>
  lonUsedForTests?: Partial<Record<PlanetId, number>>
}
interface VExpect {
  key?: string
  ruleId?: string
  conditions?: string[]
  conditionsInclude?: string[]
  B?: number
  vargaLords?: Record<string, SevenPlanetId>
}
type VExpected = Partial<Record<DeeptadiScheme, VExpect | null | Partial<Record<PlanetId, string | VExpect | null>>>>
interface Vector {
  id: string
  rule: string
  input?: VInput
  commonInput?: VInput
  cases?: { input: VInput; expected: VExpected; note?: string }[]
  expected?: VExpected
  /** §11.3.9 Q3: the bphs45 state under the literal reading of arkasaṃyuta (in the Sun's sign), applied by hand. */
  byKopaReading?: { literal: { sameSignAsSun: boolean; bphs45: VExpect } }
}
interface HandWorked {
  id: string
  instantUT: string
  external: boolean
  only?: SevenPlanetId[]
  positions: Record<PlanetId, number>
  flags: {
    retro: PlanetId[]
    combust: PlanetId[]
    /** astro-core §7.4.5 `YuddhaPair` fields (a before b in STAR order). */
    warPairs: { a: StarPlanetId; b: StarPlanetId; winner: StarPlanetId; loser: StarPlanetId }[]
    natures?: Partial<Record<'Mo' | 'Me', NaturalNature>>
  }
  expected: {
    bphs45: Partial<Record<PlanetId, string | null>>
    phaladeepika3: Partial<Record<PlanetId, string | null>>
    B?: Partial<Record<SevenPlanetId, number>>
    conditions?: Record<string, string[]>
  }
  byMercuryRule?: { cases: { common: { mercuryRule?: string; nodesCountForMercury?: boolean }; Su: { bphs45: string } }[] }
  byMoonNature?: { ashtami: { bphs45: Partial<Record<SevenPlanetId, string>> } }
}
interface Fixture {
  package: string
  vectors: Vector[]
  handWorked: HandWorked[]
}

const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E7c.json'), 'utf8')) as Fixture

/**
 * Natural natures (strength §B0.3) for a vector: Ju, Ve benefic and Su, Ma, Sa malefic always; the Moon and Mercury
 * only as the vector states them. Reading an unstated one throws, so a vector never silently depends on a guess.
 */
function naturesFor(given: Partial<Record<'Mo' | 'Me', NaturalNature>> | undefined, id: string): Record<SevenPlanetId, NaturalNature> {
  const fixed: Partial<Record<SevenPlanetId, NaturalNature>> = { Su: 'malefic', Ma: 'malefic', Ju: 'benefic', Ve: 'benefic', Sa: 'malefic', ...given }
  return new Proxy(fixed as Record<SevenPlanetId, NaturalNature>, {
    get(target, prop: string) {
      const v = target[prop as SevenPlanetId]
      if (v === undefined) throw new Error(`${id}: the nature of ${prop} is needed but the vector does not state it`)
      return v
    },
  })
}

function checkExpect(scheme: DeeptadiScheme, got: DeeptadiEvaluation & { B?: number | null }, exp: VExpect, where: string, lon: number): void {
  if (exp.key !== undefined) expect(got.key, `${where} key`).toBe(exp.key)
  if (exp.ruleId !== undefined) expect(got.ruleId, `${where} ruleId`).toBe(exp.ruleId)
  if (exp.conditions !== undefined) expect(got.conditions, `${where} conditions`).toEqual(exp.conditions)
  if (exp.conditionsInclude !== undefined) expect(got.conditions, `${where} conditions`).toEqual(expect.arrayContaining(exp.conditionsInclude))
  if (exp.B !== undefined) expect(got.B, `${where} B`).toBe(exp.B)
  if (exp.vargaLords !== undefined) expect(pd3VargaLords(lon), `${where} varga lords`).toEqual(exp.vargaLords)
  if (exp.key !== undefined) expect(deeptadiStateDef(scheme, exp.key).ruleId, `${where}: the expected key and ruleId name one state`).toBe(got.ruleId)
}

function evaluate(scheme: DeeptadiScheme, p: SevenPlanetId, x: DeeptadiGrahaInputs, natures: Record<SevenPlanetId, NaturalNature>): DeeptadiEvaluation & { B?: number | null } {
  return scheme === 'bphs45' ? deeptadiBphs45(p, x) : deeptadiPhaladeepika3(p, x, natures)
}

/** §11.3.2 consistency of a vector's stated `rel` / `malCo` with the bodies it lists (jaimini-misc §3). */
function checkStatedInputs(v: Vector, inp: VInput, p: SevenPlanetId, lon: number): void {
  const s = splitLongitude(lon).sign
  const L = SIGN_LORD[s] as SevenPlanetId
  const others = inp.others ?? {}
  const rel = inp.rel
  if (typeof rel === 'string') {
    const lonL = others[L]
    if (lonL !== undefined) {
      const nat = naturalRelation(p, L)
      const want = inp.relationshipMode === 'naisargika' ? nat : compoundRelation(nat, temporalRelation(s, splitLongitude(lonL).sign))
      expect(rel, `${v.id}: stated rel of ${p} to ${L}`).toBe(want)
    }
  }
  if (Array.isArray(inp.malCo)) {
    for (const q of inp.malCo) {
      const lq = others[q]
      if (lq !== undefined) expect(splitLongitude(lq).sign, `${v.id}: ${q} shares ${p}'s sign`).toBe(s)
    }
  }
}

function isSeven(p: PlanetId): p is SevenPlanetId {
  return p !== 'Ra' && p !== 'Ke'
}

/** Runs one single-graha vector (or one of its cases) against its expectations for each scheme it names. */
function runSingle(v: Vector, inp: VInput, expected: VExpected, label: string): void {
  const p = inp.planet
  const lon = inp.lon
  if (p === undefined || lon === undefined) throw new Error(`${label}: planet and lon are required`)
  for (const scheme of SCHEMES) {
    const exp = expected[scheme]
    if (exp === undefined) continue
    if (!isSeven(p)) {
      expect(exp, `${label} ${scheme}: a node expects null`).toBeNull()
      // A node gets no state whatever the chart (§11.3.6): every graha in the node's sign, all retrograde.
      const lons = Object.fromEntries(PLANET_IDS.map((q) => [q, lon])) as Record<PlanetId, number>
      lons[p === 'Ra' ? 'Ke' : 'Ra'] = lon + 180
      const c: DeeptadiChartInputs = {
        lons,
        natures: { Su: 'malefic', Mo: 'benefic', Ma: 'malefic', Me: 'benefic', Ju: 'benefic', Ve: 'benefic', Sa: 'malefic' },
        relationshipMode: 'panchadha',
        relationships: computeRelationships(Object.fromEntries(SEVEN_PLANET_IDS.map((q) => [q, splitLongitude(lon).sign])) as Record<SevenPlanetId, number>),
        combust: Object.fromEntries(PLANET_IDS.map((q) => [q, false])) as Record<PlanetId, boolean>,
        retrograde: Object.fromEntries(PLANET_IDS.map((q) => [q, true])) as Record<PlanetId, boolean>,
        yuddha: [],
      }
      expect(evaluateDeeptadi(scheme, p, c), `${label} ${scheme}`).toBeNull()
      continue
    }
    if (exp === null) throw new Error(`${label}: a graha cannot expect null`)
    const x: DeeptadiGrahaInputs = {
      lon,
      rel: (typeof inp.rel === 'string' ? inp.rel : null) as CompoundRelation | null,
      malCo: Array.isArray(inp.malCo) ? inp.malCo : [],
      combust: inp.combust ?? false,
      retro: inp.retro ?? false,
      defeated: inp.defeated ?? false,
    }
    checkStatedInputs(v, inp, p, lon)
    const got = evaluate(scheme, p, x, naturesFor(inp.natures, label))
    checkExpect(scheme, got, exp as VExpect, `${label} ${scheme}`, lon)
  }
}

/** A vector stated sign-by-sign for several grahas (chartBySign). */
function runChartBySign(v: Vector): void {
  const inp = v.input ?? {}
  const lonOf = inp.lonUsedForTests ?? {}
  const signs = inp.chartBySign ?? {}
  for (const scheme of SCHEMES) {
    const exp = v.expected?.[scheme] as Partial<Record<PlanetId, string | VExpect | null>> | undefined
    if (exp === undefined) continue
    for (const [p, e] of Object.entries(exp) as [PlanetId, string | VExpect | null][]) {
      if (!isSeven(p)) {
        expect(e, `${v.id} ${scheme} ${p}`).toBeNull()
        continue
      }
      const lon = lonOf[p]
      if (lon === undefined) throw new Error(`${v.id}: no test longitude for ${p}`)
      const stated = signs[p]
      if (stated !== undefined) expect(splitLongitude(lon).sign, `${v.id}: ${p}'s test longitude is in the stated sign`).toBe(sg(stated))
      const relMap = (typeof inp.rel === 'object' && inp.rel !== null ? inp.rel : {}) as Partial<Record<PlanetId, CompoundRelation>>
      const malMap = (Array.isArray(inp.malCo) ? {} : (inp.malCo ?? {})) as Partial<Record<PlanetId, PlanetId[]>>
      const flag = (k: 'combust' | 'retro' | 'defeated'): boolean => {
        const m = (inp as Record<string, unknown>)[k] as Partial<Record<PlanetId, boolean>> | undefined
        const f = m?.[p]
        if (f === undefined) throw new Error(`${v.id}: ${k} of ${p} is not stated`)
        return f
      }
      const malCo = malMap[p]
      if (malCo === undefined) throw new Error(`${v.id}: malCo of ${p} is not stated`)
      for (const q of malCo) {
        const ls = signs[q]
        if (ls !== undefined) expect(ls, `${v.id}: ${q} shares ${p}'s sign`).toBe(stated)
      }
      const x: DeeptadiGrahaInputs = { lon, rel: relMap[p] ?? null, malCo, combust: flag('combust'), retro: flag('retro'), defeated: flag('defeated') }
      const got = evaluate(scheme, p, x, naturesFor(inp.natures, v.id))
      if (e === null) throw new Error(`${v.id}: ${p} cannot expect null`)
      const ex: VExpect = typeof e === 'string' ? { key: e } : e
      checkExpect(scheme, got, ex, `${v.id} ${scheme} ${p}`, lon)
    }
  }
}

describe('jaimini-misc §11.3 vectors (test/fixtures/external/E7c.json)', () => {
  it('the fixture is the E7c vector set', () => {
    expect(FIX.package).toBe('E7c')
    expect(FIX.vectors.length).toBeGreaterThanOrEqual(28)
    expect(new Set(FIX.vectors.map((v) => v.id)).size).toBe(FIX.vectors.length)
  })

  for (const v of FIX.vectors) {
    it(`${v.id}: ${v.rule}`, () => {
      if (v.input?.chartBySign !== undefined) runChartBySign(v)
      else if (v.cases !== undefined) {
        for (const [i, c] of v.cases.entries()) runSingle(v, { ...v.commonInput, ...c.input }, c.expected, `${v.id}#${i}`)
      } else if (v.input !== undefined && v.expected !== undefined) runSingle(v, v.input, v.expected, v.id)
      else throw new Error(`${v.id}: unrecognised vector shape`)
    })
  }

  it('E7c-B18: under the §11.3.3 grade rule the Sun with Mars and Rahu is Vikala (the article lists Dīpta as well)', () => {
    // fixture "disagreements": Dīpta is among the conditions, the primary state is Vikala (Q7).
    const got = deeptadiBphs45('Su', { lon: 11, rel: null, malCo: ['Ma', 'Ra'], combust: false, retro: false, defeated: false })
    expect(got).toEqual({ key: 'vikala', grade: 7, ruleId: 'BPHS45.9/papa-samyuta', conditions: ['BPHS45.8/svocca', 'BPHS45.9/papa-samyuta'] })
  })

  it('one worked example per state per scheme (plan E7 tests)', () => {
    const seen: Record<DeeptadiScheme, Set<string>> = { bphs45: new Set(), phaladeepika3: new Set() }
    // an expectation is a state key, an object with `key`, or a map from graha to either
    const add = (scheme: DeeptadiScheme, e: unknown): void => {
      if (typeof e === 'string') seen[scheme].add(e)
      else if (e !== null && typeof e === 'object') {
        const k = (e as VExpect).key
        if (typeof k === 'string') seen[scheme].add(k)
        else if (Object.keys(e).every((q) => (PLANET_IDS as readonly string[]).includes(q))) {
          for (const sub of Object.values(e as Record<string, unknown>)) add(scheme, sub)
        }
      }
    }
    for (const v of FIX.vectors) {
      for (const exp of [v.expected, ...(v.cases ?? []).map((c) => c.expected)]) {
        for (const scheme of SCHEMES) add(scheme, exp?.[scheme])
      }
    }
    for (const scheme of SCHEMES) {
      expect([...seen[scheme]].sort(), scheme).toEqual(DEEPTADI_STATES[scheme].map((d) => d.key).sort())
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Hand-worked charts, from their positions and flags (§11.3.10; not external)
// ---------------------------------------------------------------------------------------------------

function handInputs(h: HandWorked): DeeptadiChartInputs {
  const signs = Object.fromEntries(SEVEN_PLANET_IDS.map((p) => [p, splitLongitude(h.positions[p]).sign])) as Record<SevenPlanetId, number>
  return {
    lons: h.positions,
    // an unstated Moon or Mercury nature throws if read: H3's listed grahas must not depend on them
    natures: naturesFor(h.flags.natures, h.id),
    relationshipMode: 'panchadha',
    relationships: computeRelationships(signs),
    combust: Object.fromEntries(PLANET_IDS.map((p) => [p, h.flags.combust.includes(p)])) as Record<PlanetId, boolean>,
    retrograde: Object.fromEntries(PLANET_IDS.map((p) => [p, h.flags.retro.includes(p)])) as Record<PlanetId, boolean>,
    yuddha: h.flags.warPairs,
  }
}

describe('jaimini-misc §11.3.10 hand-worked charts, from the stated positions and flags', () => {
  for (const h of FIX.handWorked) {
    it(`${h.id} ${h.instantUT}`, () => {
      expect(h.external).toBe(false)
      // the fixture's wars have the astro-core §7.4.5 shape: a before b in STAR order, {winner, loser} = {a, b}
      const STAR: readonly PlanetId[] = ['Ma', 'Me', 'Ju', 'Ve', 'Sa']
      for (const w of h.flags.warPairs) {
        expect(STAR.indexOf(w.a), `${h.id} ${w.a}/${w.b} order`).toBeLessThan(STAR.indexOf(w.b))
        expect([w.winner, w.loser].sort(), `${h.id} ${w.a}/${w.b} winner and loser`).toEqual([w.a, w.b].sort())
      }
      const c = handInputs(h)
      for (const scheme of SCHEMES) {
        const listed = Object.entries(h.expected[scheme]) as [PlanetId, string | null][]
        expect(listed.map(([p]) => p).sort(), `${h.id} ${scheme}`).toEqual([...(h.only ?? PLANET_IDS)].sort())
        for (const [p, want] of listed) expect(evaluateDeeptadi(scheme, p, c)?.key ?? null, `${h.id} ${scheme} ${p}`).toBe(want)
      }
      for (const [p, B] of Object.entries(h.expected.B ?? {}) as [SevenPlanetId, number][]) {
        const got = evaluateDeeptadi('phaladeepika3', p, c) as { B: number | null }
        expect(got.B, `${h.id} B ${p}`).toBe(B)
      }
      for (const [path, list] of Object.entries(h.expected.conditions ?? {})) {
        const [scheme, p] = path.split('.') as [DeeptadiScheme, SevenPlanetId]
        expect(evaluateDeeptadi(scheme, p, c)?.conditions, `${h.id} ${path}`).toEqual(list)
      }
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// Tables against the spec text and display §2.5
// ---------------------------------------------------------------------------------------------------

const SPEC = readFileSync(resolve('docs/spec/jaimini-misc.md'), 'utf8')

function specSection(start: string, end: string): string {
  const a = SPEC.indexOf(start)
  const b = SPEC.indexOf(end, a + 1)
  if (a < 0 || b < 0) throw new Error(`spec section ${start} not found`)
  return SPEC.slice(a, b)
}

interface SpecStateRow {
  grade: number
  key: string
  iast: string
  devanagari: string
  kind: string
  ruleId: string
}

function specStateRows(section: string): SpecStateRow[] {
  const rows: SpecStateRow[] = []
  for (const line of section.split('\n')) {
    const m = /^\| (\d+) \| `([a-z]+)` \| ([^|]+) \| ([^|]+) \|.*\| (placement|raising|lowering) \| `([^`]+)` \|$/.exec(line.trim())
    if (m) rows.push({ grade: Number(m[1]), key: m[2] ?? '', iast: (m[3] ?? '').trim(), devanagari: (m[4] ?? '').trim(), kind: m[5] ?? '', ruleId: m[6] ?? '' })
  }
  return rows
}

/** "Ar [12, 30) **[IMPL]**, Sc whole" → portions; anything else left in the cell is an error. */
function parsePortions(cell: string): SignPortion[] {
  const re = /([A-Z][a-z]) (?:whole|\[(\d+), (\d+)\))/g
  const out = [...cell.matchAll(re)].map((m) => ({ sign: sg(m[1] ?? ''), lo: m[2] === undefined ? 0 : Number(m[2]), hi: m[3] === undefined ? 30 : Number(m[3]) }))
  const rest = cell.replace(re, '').replace(/\*\*\[IMPL\]\*\*/g, '').replace(/[,\s]/g, '')
  if (out.length === 0 || rest !== '') throw new Error(`bad portion cell '${cell}'`)
  return out
}

describe('jaimini-misc §11.3.4 / §11.3.5 tables', () => {
  it('the bphs45 table equals the spec table (grade, key, names, kind, ruleId)', () => {
    const rows = specStateRows(specSection('#### 11.3.4', '#### 11.3.5'))
    expect(rows).toHaveLength(9)
    expect(BPHS45_STATES.map(({ grade, key, iast, devanagari, kind, ruleId }) => ({ grade, key, iast, devanagari, kind, ruleId }))).toEqual(rows)
  })

  it('the phaladeepika3 table equals the spec table (grade, key, names, kind, ruleId)', () => {
    const rows = specStateRows(specSection('#### 11.3.5', '#### 11.3.6'))
    expect(rows).toHaveLength(11)
    expect(PHALADEEPIKA3_STATES.map(({ grade, key, iast, devanagari, kind, ruleId }) => ({ grade, key, iast, devanagari, kind, ruleId }))).toEqual(rows)
  })

  it('the Phaladīpikā portion table equals the spec table', () => {
    const sec = specSection('#### 11.3.5', '#### 11.3.6')
    for (const p of SEVEN_PLANET_IDS) {
      const line = sec.split('\n').find((l) => l.startsWith(`| ${p} |`))
      if (line === undefined) throw new Error(`no portion row for ${p}`)
      const [, , exalt, mt, own, debil] = line.split('|').map((c) => c.trim())
      const t = PD3_PLACEMENTS[p]
      expect(t.exalt, `${p} exaltation`).toEqual(parsePortions(exalt ?? ''))
      expect(t.mt, `${p} MT`).toEqual(parsePortions(mt ?? ''))
      expect(t.own, `${p} own`).toEqual(parsePortions(own ?? ''))
      expect([{ sign: t.debil, lo: 0, hi: 30 }], `${p} debilitation`).toEqual(parsePortions(debil ?? ''))
    }
  })

  it('grades are 1..n in order, keys and ruleIds unique within a scheme; every key looks up its own state', () => {
    for (const scheme of SCHEMES) {
      const t = DEEPTADI_STATES[scheme]
      expect(t.map((d) => d.grade)).toEqual(t.map((_, i) => i + 1))
      expect(new Set(t.map((d) => d.key)).size).toBe(t.length)
      expect(new Set(t.map((d) => d.ruleId)).size).toBe(t.length)
      for (const d of t) expect(deeptadiStateDef(scheme, d.key)).toBe(d)
      expect(() => deeptadiStateDef(scheme, 'nope')).toThrow()
    }
    // §11.3.7: the same key means different things in the two schemes
    expect(deeptadiStateDef('bphs45', 'vikala').ruleId).toBe('BPHS45.9/papa-samyuta')
    expect(deeptadiStateDef('phaladeepika3', 'vikala').ruleId).toBe('PD3.19/asta')
    expect(deeptadiStateDef('bphs45', 'khala').ruleId).toBe('BPHS45.9/khala-griha')
    expect(deeptadiStateDef('phaladeepika3', 'khala').ruleId).toBe('PD3.19/papa-varga')
  })

  it('bphs45 names equal display §2.5 DEEPTADI_NAMES (looked up by key)', () => {
    for (const d of BPHS45_STATES) expect({ iast: d.iast, devanagari: d.devanagari }, d.key).toEqual(DEEPTADI_NAMES[d.key])
    expect(Object.keys(DEEPTADI_NAMES).sort()).toEqual(BPHS45_STATES.map((d) => d.key).sort())
  })

  it('the PD portions agree with §2.1–§2.2 signs and partition every exaltation, MT and own sign', () => {
    for (const p of SEVEN_PLANET_IDS) {
      const t = PD3_PLACEMENTS[p]
      expect(t.exalt.map((q) => q.sign), p).toEqual([EXALTATION[p].sign])
      expect(t.debil, p).toBe(EXALTATION[p].debilSign)
      expect(t.mt.map((q) => q.sign), p).toEqual([MOOLATRIKONA[p].sign])
      const covered = new Set([...t.exalt, ...t.mt, ...t.own].map((q) => q.sign))
      expect([...covered].sort((a, b) => a - b), p).toEqual([...new Set([EXALTATION[p].sign, MOOLATRIKONA[p].sign, ...OWN_SIGNS[p]])].sort((a, b) => a - b))
      // every degree of those signs falls in exactly one portion (half-open; sample every 0.25° and each endpoint)
      const all = [...t.exalt, ...t.mt, ...t.own]
      for (const s of covered) {
        const ds = [...Array.from({ length: 120 }, (_, i) => i / 4), ...all.filter((q) => q.sign === s).flatMap((q) => [q.lo, Math.max(0, q.hi - 1e-9)])]
        for (const d of ds) expect(all.filter((q) => q.sign === s && q.lo <= d && d < q.hi).length, `${p} ${SIGNS[s]} ${d}`).toBe(1)
      }
    }
    // PD 1.7 differs from BPHS 3.53 (§2.2) only for Venus: Li [0, 5) against [0, 15)
    for (const p of SEVEN_PLANET_IDS) {
      const mt = PD3_PLACEMENTS[p].mt[0]
      const b = MOOLATRIKONA[p]
      if (p === 'Ve') expect([mt?.lo, mt?.hi, b.from, b.to]).toEqual([0, 5, 0, 15])
      else expect([mt?.lo, mt?.hi], p).toEqual([b.from, b.to])
    }
  })

  it('PD ṣaḍvarga weights (PD 3.2–3.3): D1 1, D2 D3 D9 D12 D30 ½', () => {
    expect(PD3_SHADVARGA).toEqual([
      { varga: 'D1', weight: 1 },
      { varga: 'D2', weight: 0.5 },
      { varga: 'D3', weight: 0.5 },
      { varga: 'D9', weight: 0.5 },
      { varga: 'D12', weight: 0.5 },
      { varga: 'D30', weight: 0.5 },
    ])
  })
})

// ---------------------------------------------------------------------------------------------------
// The resolution rule (§11.3.3) as properties, over every graha, sign, relation and flag combination
// ---------------------------------------------------------------------------------------------------

describe('jaimini-misc §11.3.3 resolution rule (properties)', () => {
  const RELS: CompoundRelation[] = ['greatFriend', 'friend', 'neutral', 'enemy', 'greatEnemy']
  const ALL_BENEFIC: Record<SevenPlanetId, NaturalNature> = { Su: 'benefic', Mo: 'benefic', Ma: 'benefic', Me: 'benefic', Ju: 'benefic', Ve: 'benefic', Sa: 'benefic' }
  const ALL_MALEFIC: Record<SevenPlanetId, NaturalNature> = { Su: 'malefic', Mo: 'malefic', Ma: 'malefic', Me: 'malefic', Ju: 'malefic', Ve: 'malefic', Sa: 'malefic' }

  function* cases(): Generator<{ p: SevenPlanetId; x: DeeptadiGrahaInputs }> {
    for (const p of SEVEN_PLANET_IDS) {
      for (let s = 0; s < 12; s++) {
        for (const d of [0, 2.999, 3, 4.999, 5, 9.999, 10, 11.999, 12, 14.999, 15, 19.999, 20, 29.999]) {
          const own = SIGN_LORD[s] === p
          for (const rel of own ? [null] : RELS) {
            for (let f = 0; f < 16; f++) {
              yield {
                p,
                x: { lon: s * 30 + d, rel, malCo: f & 1 ? ['Ra'] : [], combust: (f & 2) !== 0, retro: (f & 4) !== 0, defeated: (f & 8) !== 0 },
              }
            }
          }
        }
      }
    }
  }

  it('the state is a clause that held; conditions are sorted by grade; combustion always decides', () => {
    // Violations are collected and asserted once (an expect per case would dominate the run time).
    const bad: string[] = []
    const check = (ok: boolean, what: string, p: SevenPlanetId, x: DeeptadiGrahaInputs, scheme: DeeptadiScheme): void => {
      if (!ok && bad.length < 20) bad.push(`${scheme} ${p} ${JSON.stringify(x)}: ${what}`)
    }
    const gradeOf = (scheme: DeeptadiScheme, r: string): DeeptadiStateDef | undefined => DEEPTADI_STATES[scheme].find((d) => d.ruleId === r)
    let n = 0
    for (const { p, x } of cases()) {
      for (const natures of [ALL_BENEFIC, ALL_MALEFIC]) {
        for (const scheme of SCHEMES) {
          const ev = scheme === 'bphs45' ? deeptadiBphs45(p, x) : deeptadiPhaladeepika3(p, x, natures)
          const grades = ev.conditions.map((r) => gradeOf(scheme, r)?.grade ?? -1)
          check(grades.every((g, i) => g > 0 && (i === 0 || (grades[i - 1] ?? 0) < g)), 'conditions sorted by grade', p, x, scheme)
          check(ev.conditions.includes(ev.ruleId), 'the state is a clause that held', p, x, scheme)
          check(deeptadiStateDef(scheme, ev.key).grade === ev.grade && deeptadiStateDef(scheme, ev.key).ruleId === ev.ruleId, 'key, grade, ruleId agree', p, x, scheme)
          // exactly one placement clause held (§11.3.3 rule 1)
          check(ev.conditions.filter((r) => gradeOf(scheme, r)?.kind === 'placement').length === 1, 'one placement clause', p, x, scheme)
          const last = DEEPTADI_STATES[scheme].length
          check(x.combust ? ev.grade === last : ev.grade < last, 'combustion decides, and only combustion gives the last state', p, x, scheme)
          if (scheme === 'bphs45') {
            // BPHS 45 has no retrogression or war clause
            check(JSON.stringify(deeptadiBphs45(p, { ...x, retro: !x.retro, defeated: !x.defeated })) === JSON.stringify(ev), 'retro / war ignored', p, x, scheme)
            if (!x.combust && x.malCo.length > 0) check(ev.grade >= 7, 'malefic company lowers to Vikala or worse', p, x, scheme)
          } else {
            const pd = ev as ReturnType<typeof deeptadiPhaladeepika3>
            // PD has no malefic-company clause
            const flipped = deeptadiPhaladeepika3(p, { ...x, malCo: x.malCo.length > 0 ? [] : ['Sa'] }, natures)
            check(JSON.stringify(flipped) === JSON.stringify(pd), 'malefic company ignored', p, x, scheme)
            if (!x.combust && !x.defeated && x.retro) check(pd.grade <= 6, 'Śakta raises to 6 or better', p, x, scheme)
            if (!x.combust && x.defeated) check(pd.grade >= 7, 'defeat lowers to 7 or worse', p, x, scheme)
            // B only in a neutral's sign; then all-benefic vargas give Śānta and all-malefic Khala
            if (pd.B !== null) {
              check(x.rel === 'neutral', 'B only for a neutral relation', p, x, scheme)
              check(pd.B === (natures === ALL_BENEFIC ? 3.5 : 0), 'B extremes', p, x, scheme)
              check(pd.conditions.includes(natures === ALL_BENEFIC ? 'PD3.18/saumya-varga' : 'PD3.19/papa-varga'), 'B decides Śānta / Khala', p, x, scheme)
            }
          }
          n++
        }
      }
    }
    expect(bad).toEqual([])
    expect(n).toBeGreaterThan(30000)
  })

  it('a relation clause with no relation is an error, never a silent default', () => {
    // Mars in Taurus (lord Venus): both schemes need the relation
    const x: DeeptadiGrahaInputs = { lon: 45, rel: null, malCo: [], combust: false, retro: false, defeated: false }
    expect(() => deeptadiBphs45('Ma', x)).toThrow(/relation/)
    expect(() => deeptadiPhaladeepika3('Ma', x, ALL_BENEFIC)).toThrow(/relation/)
  })

  it('§11.3.1 restsOnVargaTest: set iff B was evaluated and the other verdict resolves to another grade', () => {
    // The §11.3.3 rule worked by hand for the two verdicts of the neutral case (Śānta 5, Khala 8): the flag is false
    // exactly when combust (11 either way) or retrograde and defeated (7 either way), true otherwise.
    const handFlag = (x: DeeptadiGrahaInputs): boolean => !x.combust && !(x.retro && x.defeated)
    const bad: string[] = []
    let flagged = 0
    let neutral = 0
    for (const { p, x } of cases()) {
      for (const natures of [ALL_BENEFIC, ALL_MALEFIC]) {
        const pd = deeptadiPhaladeepika3(p, x, natures)
        const want = pd.B !== null && handFlag(x)
        if (pd.restsOnVargaTest !== want && bad.length < 20) bad.push(`${p} ${JSON.stringify(x)}: ${String(pd.restsOnVargaTest)}`)
        if (pd.B !== null) neutral++
        if (pd.restsOnVargaTest) flagged++
      }
    }
    expect(bad).toEqual([])
    expect(neutral).toBeGreaterThan(0)
    expect(flagged).toBeGreaterThan(0)
    expect(flagged).toBeLessThan(neutral)
    // the four condition sets of a neutral Mars in Taurus (lord Venus), by hand
    const base: DeeptadiGrahaInputs = { lon: 45, rel: 'neutral', malCo: [], combust: false, retro: false, defeated: false }
    const row = (patch: Partial<DeeptadiGrahaInputs>): [string, string, boolean] => {
      const b = deeptadiPhaladeepika3('Ma', { ...base, ...patch }, ALL_BENEFIC)
      const m = deeptadiPhaladeepika3('Ma', { ...base, ...patch }, ALL_MALEFIC)
      expect(b.restsOnVargaTest).toBe(m.restsOnVargaTest)
      return [b.key, m.key, b.restsOnVargaTest]
    }
    expect(row({})).toEqual(['shanta', 'khala', true])
    expect(row({ retro: true })).toEqual(['shanta', 'shakta', true])
    expect(row({ defeated: true })).toEqual(['nipidita', 'khala', true])
    expect(row({ retro: true, defeated: true })).toEqual(['nipidita', 'nipidita', false])
    expect(row({ combust: true })).toEqual(['vikala', 'vikala', false])
    // a friend's sign never reaches the test
    expect(deeptadiPhaladeepika3('Ma', { ...base, rel: 'friend' }, ALL_BENEFIC).restsOnVargaTest).toBe(false)
  })
})

// ---------------------------------------------------------------------------------------------------
// Inputs (§11.3.2) and the benefic-varga weight (§11.3.5)
// ---------------------------------------------------------------------------------------------------

describe('jaimini-misc §11.3.2 inputs', () => {
  const base = (lons: Record<PlanetId, number>, over: Partial<DeeptadiChartInputs> = {}): DeeptadiChartInputs => {
    const signs = Object.fromEntries(SEVEN_PLANET_IDS.map((p) => [p, splitLongitude(lons[p]).sign])) as Record<SevenPlanetId, number>
    return {
      lons,
      natures: { Su: 'malefic', Mo: 'benefic', Ma: 'malefic', Me: 'benefic', Ju: 'benefic', Ve: 'benefic', Sa: 'malefic' },
      relationshipMode: 'panchadha',
      relationships: computeRelationships(signs),
      combust: Object.fromEntries(PLANET_IDS.map((p) => [p, false])) as Record<PlanetId, boolean>,
      retrograde: Object.fromEntries(PLANET_IDS.map((p) => [p, false])) as Record<PlanetId, boolean>,
      yuddha: [],
      ...over,
    }
  }
  // Ju Pi 15 with Ra Pi 20, Mo Pi 2 (benefic) and Sa Pi 28; Ke Vi 20; Su Ar 10; Ma Cn 15; Me Ar 20; Ve Ta 5
  const LONS: Record<PlanetId, number> = { Su: 10, Mo: 332, Ma: 105, Me: 20, Ju: 345, Ve: 35, Sa: 358, Ra: 350, Ke: 170 }

  it('malCo: same D1 sign, natural malefics only, Rahu and Ketu always, in the order Su … Ke', () => {
    const x = deeptadiInputs('Ju', base(LONS))
    expect(x.malCo).toEqual(['Sa', 'Ra'])
    // a waning (malefic) Moon counts
    const y = deeptadiInputs('Ju', base(LONS, { natures: { Su: 'malefic', Mo: 'malefic', Ma: 'malefic', Me: 'benefic', Ju: 'benefic', Ve: 'benefic', Sa: 'malefic' } }))
    expect(y.malCo).toEqual(['Mo', 'Sa', 'Ra'])
    // the Sun counts as a malefic co-tenant (Mercury with the Sun in Aries)
    expect(deeptadiInputs('Me', base(LONS)).malCo).toEqual(['Su'])
  })

  it('malCo with the engine natures at the functional §4 edge: a Moon one ulp behind the Sun is waxing, not a malefic', () => {
    // functional.md §4 "Moon within rounding behind the Sun": Su 100, Mo 100 − 2^−46 → e = norm360(−2^−46) = 0 (§0, the
    // astro-core §1.4 norm) → Moon benefic; the bare x − 360·floor(x/360) would give e = 360 and a malefic Moon
    const lons: Record<PlanetId, number> = { Su: 100, Mo: 100 - 2 ** -46, Ma: 10, Me: 250, Ju: 105, Ve: 70, Sa: 130, Ra: 160, Ke: 340 }
    const n = computeNatures(lons, DEFAULT_CALC_SETTINGS.strength.common).result.byPlanet
    expect(n.Mo.nature).toBe('benefic')
    const natures = Object.fromEntries(SEVEN_PLANET_IDS.map((p) => [p, n[p].nature])) as Record<SevenPlanetId, NaturalNature>
    expect(deeptadiInputs('Ju', base(lons, { natures })).malCo).toEqual(['Su'])
  })

  it('rel: compound grade by default, natural relation in naisargika mode; null when the graha owns its sign', () => {
    // Mars in Cancer, Moon (its lord) in Pisces: natural friend, 9th from Cn → temporal enemy → neutral
    expect(deeptadiInputs('Ma', base(LONS)).rel).toBe('neutral')
    expect(deeptadiInputs('Ma', base(LONS, { relationshipMode: 'naisargika' })).rel).toBe('friend')
    expect(deeptadiInputs('Ju', base(LONS)).rel).toBeNull()
  })

  it('retro: only Ma, Me, Ju, Ve, Sa; defeated: the loser of any war pair, never the winner', () => {
    const all = Object.fromEntries(PLANET_IDS.map((p) => [p, true])) as Record<PlanetId, boolean>
    // astro-core §7.4.5: only `loser` is read (Ju loses to Sa, Ve loses to Me)
    const c = base(LONS, { retrograde: all, yuddha: [{ loser: 'Ju' }, { loser: 'Ve' }] })
    expect(SEVEN_PLANET_IDS.map((p) => deeptadiInputs(p, c).retro)).toEqual([false, false, true, true, true, true, true])
    expect(SEVEN_PLANET_IDS.map((p) => deeptadiInputs(p, c).defeated)).toEqual([false, false, false, false, true, true, false])
  })

  it('combust comes straight from the combustion result', () => {
    const combust = Object.fromEntries(PLANET_IDS.map((p) => [p, p === 'Me'])) as Record<PlanetId, boolean>
    expect(SEVEN_PLANET_IDS.map((p) => deeptadiInputs(p, base(LONS, { combust })).combust)).toEqual([false, false, false, true, false, false, false])
  })

  it('Rahu and Ketu get no state in either scheme', () => {
    for (const scheme of SCHEMES) {
      expect(evaluateDeeptadi(scheme, 'Ra', base(LONS))).toBeNull()
      expect(evaluateDeeptadi(scheme, 'Ke', base(LONS))).toBeNull()
    }
  })
})

describe('jaimini-misc §11.3.5 benefic-varga weight B', () => {
  // vargas.md §2 by hand: Jupiter at Ta 15° → D1 Ta (Ve), D2 Ta 2nd half = Sun's hora (Su), D3 part 1 → Vi (Me),
  // D9 Ta (fixed: from Cp) part 4 → Ta (Ve), D12 part 6 → Sc (Ma), D30 even [12, 20) → Pi (Ju) (= E7c-B09)
  it('lords of the ṣaḍvarga signs (vargas §2 default rules)', () => {
    expect(pd3VargaLords(45)).toEqual({ D1: 'Ve', D2: 'Su', D3: 'Me', D9: 'Ve', D12: 'Ma', D30: 'Ju' })
    // boundaries are half-open (vargas §1.3, §2.1): Ar 5° is D30 Saturn, Ar 15° the Moon's hora, Ar 10° D3 Leo
    expect(pd3VargaLords(5).D30).toBe('Sa')
    expect(pd3VargaLords(4.999999).D30).toBe('Ma')
    expect(pd3VargaLords(15).D2).toBe('Mo')
    expect(pd3VargaLords(14.999999).D2).toBe('Su')
    expect(pd3VargaLords(10).D3).toBe('Su')
  })

  // §11.3.5 "B uses exactly the float64 forms of vargas.md": λ = 93.33333333333333 splits to Cn d = 3.3333333333333286,
  // partIndex(d, 9) = floor(29.99999999999996 / 30) = 0 → D9 Cancer (Moon). The 108-form floor(λ·108/360) = 28 would give
  // Leo (Sun). Likewise λ = 123.33333333333333 (Le d = 3.3333333333333286): part 0 from Aries → D9 Aries (Mars), where
  // the 108-form gives 37 mod 12 = Taurus (Venus). Same values as oracle/tests/test_avastha.py "B varga forms".
  it('D9 at a float boundary follows vargas §1.3 partIndex, not the 108-form', () => {
    expect(Math.floor((93.33333333333333 * 108) / 360) % 12).toBe(4) // the rejected form really differs here
    expect(pd3VargaLords(93.33333333333333).D9).toBe('Mo')
    expect(Math.floor((123.33333333333333 * 108) / 360) % 12).toBe(1)
    expect(pd3VargaLords(123.33333333333333).D9).toBe('Ma')
  })

  it('B weights D1 by 1 and the other five by ½; a multiple of ½', () => {
    const n = (benefic: SevenPlanetId[]): Record<SevenPlanetId, NaturalNature> =>
      Object.fromEntries(SEVEN_PLANET_IDS.map((p) => [p, benefic.includes(p) ? 'benefic' : 'malefic'])) as Record<SevenPlanetId, NaturalNature>
    expect(pd3BeneficVargaWeight(45, n(['Ve']))).toBe(1.5) // D1 (1) + D9 (½)
    expect(pd3BeneficVargaWeight(45, n(['Su', 'Me', 'Ma', 'Ju']))).toBe(2) // D2 D3 D12 D30
    expect(pd3BeneficVargaWeight(45, n([]))).toBe(0)
    expect(pd3BeneficVargaWeight(45, n([...SEVEN_PLANET_IDS]))).toBe(3.5)
    for (let lon = 0; lon < 360; lon += 0.37) expect(Number.isInteger(pd3BeneficVargaWeight(lon, n(['Ju', 'Ve', 'Me'])) * 2)).toBe(true)
  })
})

// ---------------------------------------------------------------------------------------------------
// E7a integration: the §11.3.2 relation and each scheme's placement clause against E7a's D1 dignity (jaimini-misc §2.4,
// vargas §1.5). No state is computed here as an expectation: the relation must equal E7a's, and the placement clause
// must fall in the class the §11.3.4 / §11.3.5 tables assign to E7a's label.
// ---------------------------------------------------------------------------------------------------

describe('E7a dignity labels and the §11.3 placement clauses agree', () => {
  /** mulberry32: a fixed, seedable sequence (the cases are reproducible). */
  const rng = (seed: number): (() => number) => {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  // every portion edge of §2.2 and §11.3.5, and the float just below each one
  const EDGES = [0, 3, 5, 10, 12, 15, 20, 27, 29.999999999999996].flatMap((d) => (d > 0 && d < 29 ? [d, d - 1e-9] : [d]))
  const NATURES: Record<SevenPlanetId, NaturalNature> = { Su: 'malefic', Mo: 'benefic', Ma: 'malefic', Me: 'benefic', Ju: 'benefic', Ve: 'benefic', Sa: 'malefic' }
  const BPHS_BY_REL: Record<CompoundRelation, string> = { greatFriend: 'pramudita', friend: 'shanta', neutral: 'dina', enemy: 'duhkhita', greatEnemy: 'khala' }
  const PD_BY_REL: Record<CompoundRelation, readonly string[]> = {
    greatFriend: ['mudita'],
    friend: ['mudita'],
    neutral: ['shanta', 'khala'],
    enemy: ['suduhkhita'],
    greatEnemy: ['suduhkhita'],
  }
  const RELATION_LABELS: readonly DignityKey[] = ['greatFriend', 'friend', 'neutral', 'enemy', 'greatEnemy']
  /** The one placement clause that held (§11.3.3 rule 1). */
  const placementOf = (scheme: DeeptadiScheme, ev: DeeptadiEvaluation): string => {
    const held = ev.conditions.map((r) => deeptadiStateDefByRule(scheme, r)).filter((d) => d.kind === 'placement')
    const first = held[0]
    if (held.length !== 1 || first === undefined) throw new Error(`${scheme}: ${held.length} placement clauses held`)
    return first.key
  }
  const deeptadiStateDefByRule = (scheme: DeeptadiScheme, ruleId: string): DeeptadiStateDef => {
    const d = DEEPTADI_STATES[scheme].find((x) => x.ruleId === ruleId)
    if (d === undefined) throw new Error(`${scheme}: unknown ruleId ${ruleId}`)
    return d
  }

  for (const relationshipMode of ['panchadha', 'naisargika'] as const) {
    for (const exaltationScope of ['bphsSplit', 'wholeSign'] as const) {
      it(`relationshipMode ${relationshipMode}, exaltationScope ${exaltationScope}: 1500 charts`, () => {
        const settings = mergeCalcSettings({ jaimini: { dignity: { relationshipMode, exaltationScope } } })
        const next = rng(4242)
        let checked = 0
        const seen = new Set<string>()
        for (let n = 0; n < 1500; n++) {
          const lons = {} as Record<PlanetId, number>
          for (const p of PLANET_IDS) {
            const sign = Math.floor(next() * 12)
            const edge = EDGES[Math.floor(next() * EDGES.length)]
            lons[p] = sign * 30 + (n % 2 === 0 || edge === undefined ? next() * 30 : edge)
          }
          const signs = {} as Record<PlanetId, number>
          for (const p of PLANET_IDS) signs[p] = splitLongitude(lons[p]).sign
          const signs7 = {} as Record<SevenPlanetId, number>
          for (const p of SEVEN_PLANET_IDS) signs7[p] = signs[p]
          const c: DeeptadiChartInputs = {
            lons,
            natures: NATURES,
            relationshipMode,
            relationships: computeRelationships(signs7),
            combust: Object.fromEntries(PLANET_IDS.map((q) => [q, false])) as Record<PlanetId, boolean>,
            retrograde: Object.fromEntries(PLANET_IDS.map((q) => [q, false])) as Record<PlanetId, boolean>,
            yuddha: [],
          }
          for (const p of SEVEN_PLANET_IDS) {
            const { sign, deg } = splitLongitude(lons[p])
            const label = dignityOf(p, lons[p], signs, settings)
            const vd = vargaDignity(p, sign, signs7, settings, lons[p])
            const x = deeptadiInputs(p, c)
            const at = `${p} at ${lons[p]} (${label})`
            // §11.3.2: rel is E7a's D1 relation to the sign lord (vargaDignity exposes it for the debilitation sign too)
            expect(x.rel, at).toBe(relationshipMode === 'naisargika' ? vd.naisargika : vd.compound)
            expect(vd.display, `${at}: vargaDignity D1 display equals dignityOf`).toBe(label)
            const bp = placementOf('bphs45', deeptadiBphs45(p, x))
            const pd = placementOf('phaladeepika3', deeptadiPhaladeepika3(p, x, NATURES))
            seen.add(`${label}/${bp}/${pd}`)
            if (label === 'exalted' || label === 'moolatrikona' || label === 'own') {
              // every MT sign is an exaltation or own sign: grades 1–2 of bphs45, 1–3 of the PD list
              expect(bp, at).toBe(sign === EXALTATION[p].sign ? 'dipta' : 'svastha')
              expect(['pradipta', 'sukhita', 'svastha'], at).toContain(pd)
              if (exaltationScope === 'bphsSplit') {
                // same exaltation portions (Mo Ta [0,3), Me Vi [0,15)); PD 1.7 gives Venus's MT as Li [0,5) only
                const want = label === 'exalted' ? 'pradipta' : label === 'own' || (p === 'Ve' && deg >= 5) ? 'svastha' : 'sukhita'
                expect(pd, at).toBe(want)
              }
            } else if (label === 'debilitated') {
              expect(pd, at).toBe('atibhita') // PD 3.19 nīca: the whole debilitation sign
              if (x.rel === null) throw new Error(`${at}: no relation in the debilitation sign`)
              expect(bp, at).toBe(BPHS_BY_REL[x.rel]) // §11.3.9 Q2: the relation decides
            } else {
              expect(RELATION_LABELS, at).toContain(label)
              expect(x.rel, at).toBe(label) // §11.3.2: "exactly as §2.4 would read it"
              const rel = label as CompoundRelation
              expect(bp, at).toBe(BPHS_BY_REL[rel])
              expect(PD_BY_REL[rel], at).toContain(pd)
            }
            checked++
          }
        }
        expect(checked).toBe(1500 * 7)
        // the sample reaches every E7a label class the mode allows
        const labels = new Set([...seen].map((s) => s.split('/')[0]))
        const want = relationshipMode === 'naisargika' ? ['exalted', 'moolatrikona', 'own', 'debilitated', 'friend', 'neutral', 'enemy'] : ['exalted', 'moolatrikona', 'own', 'debilitated', ...RELATION_LABELS]
        expect([...labels].sort()).toEqual([...want].sort())
      })
    }
  }
})

// ---------------------------------------------------------------------------------------------------
// §11.3.7 shared keys, §11.3.9 Q3 readings, the §11.3.10 table against the fixture, and the settings help text
// ---------------------------------------------------------------------------------------------------

const vectorById = (id: string): Vector => {
  const v = FIX.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`${id} missing`)
  return v
}
const keyOf = (v: Vector, scheme: DeeptadiScheme): string => {
  const e = v.expected?.[scheme] as VExpect | undefined
  if (e?.key === undefined) throw new Error(`${v.id} ${scheme}: no key`)
  return e.key
}

describe('jaimini-misc §11.3.7: keys that occur in both schemes', () => {
  it('exactly svastha, shanta, khala and vikala occur in both lists, and §11.3.7 names each of them', () => {
    // BPHS 45.7 (dīptaḥ svasthaḥ pramuditaḥ śānto dīno 'tha duḥkhitaḥ / vikalaś ca khalaḥ kopī) and PD 3.18–19
    // (pradīptaḥ sukhitaḥ svasthaḥ muditaḥ śāntaḥ śaktaḥ / nipīḍitaḥ khalaḥ suduḥkhitaḥ atibhītaḥ vikalaḥ) share four names
    const shared = ['khala', 'shanta', 'svastha', 'vikala']
    const bphs = new Set<string>(BPHS45_STATES.map((d) => d.key))
    expect(PHALADEEPIKA3_STATES.map((d) => d.key).filter((k) => bphs.has(k)).sort()).toEqual(shared)
    const sec = specSection('#### 11.3.7', '#### 11.3.8')
    for (const k of shared) expect(sec, k).toContain(`\`${k}\``)
    for (const k of shared) expect(deeptadiStateDef('bphs45', k).ruleId, k).not.toBe(deeptadiStateDef('phaladeepika3', k).ruleId)
  })

  it('the same placement gets the shared key in one scheme and another key in the other (fixture text-clause vectors)', () => {
    // [vector, the shared key, the scheme that gives it]: the other scheme gives a different key for the same input
    const cases: [string, string, DeeptadiScheme][] = [
      ['E7c-B08', 'shanta', 'bphs45'], // friend's sign: BPHS Śānta, PD Mudita
      ['E7c-B09', 'shanta', 'phaladeepika3'], // neutral's sign, benefic vargas: BPHS Dīna, PD Śānta
      ['E7c-B12', 'khala', 'bphs45'], // great enemy's sign: BPHS Khala, PD Suduḥkhita
      ['E7c-P09', 'khala', 'phaladeepika3'], // neutral's sign, malefic vargas: BPHS Dīna, PD Khala
      ['E7c-B11', 'vikala', 'bphs45'], // malefic company: BPHS Vikala, PD Svastha
      ['E7c-B14', 'vikala', 'phaladeepika3'], // combust: BPHS Kopa, PD Vikala
      ['E7c-P01', 'svastha', 'bphs45'], // Sun at Le 10°: BPHS Svastha (own sign), PD Sukhita (MT portion)
    ]
    for (const [id, key, scheme] of cases) {
      const v = vectorById(id)
      const other: DeeptadiScheme = scheme === 'bphs45' ? 'phaladeepika3' : 'bphs45'
      expect(keyOf(v, scheme), id).toBe(key)
      expect(keyOf(v, other), id).not.toBe(key)
    }
  })
})

describe('jaimini-misc §11.3.9 Q3: Kopa as combustion (default) or as the Sun\'s sign (literal; no setting)', () => {
  const withReading = FIX.vectors.filter((v) => v.byKopaReading !== undefined)

  /** A Q3 vector's stated §11.3.2 inputs (combust = the default reading) and its literal-reading record. */
  const q3Inputs = (v: Vector): { p: SevenPlanetId; x: DeeptadiGrahaInputs; sunLon: number; literal: { sameSignAsSun: boolean; bphs45: VExpect } } => {
    const inp = v.input
    const literal = v.byKopaReading?.literal
    if (inp === undefined || literal === undefined || inp.planet === undefined || inp.lon === undefined) throw new Error(`${v.id} shape`)
    const sunLon = inp.others?.Su
    if (sunLon === undefined) throw new Error(`${v.id}: no Sun`)
    const x: DeeptadiGrahaInputs = {
      lon: inp.lon,
      rel: (typeof inp.rel === 'string' ? inp.rel : null) as CompoundRelation | null,
      malCo: Array.isArray(inp.malCo) ? inp.malCo : [],
      combust: inp.combust ?? false,
      retro: inp.retro ?? false,
      defeated: inp.defeated ?? false,
    }
    return { p: inp.planet as SevenPlanetId, x, sunLon, literal }
  }

  it('the fixture records both kinds, twice each: combust outside the Sun\'s sign, and in it outside the orb', () => {
    expect(withReading.map((v) => v.id)).toEqual(['E7c-B20', 'E7c-B21', 'E7c-B22', 'E7c-B23'])
    const kinds = withReading.map((v) => [v.input?.combust, v.byKopaReading?.literal.sameSignAsSun])
    expect(kinds).toEqual([
      [true, false],
      [false, true],
      [false, true],
      [true, false],
    ])
  })

  for (const v of withReading) {
    it(`${v.id}: the default and the literal reading give different states`, () => {
      const { p, x, sunLon, literal: rec } = q3Inputs(v)
      // 'in the Sun's sign' from the stated longitudes (whole sign, vargas §1.2)
      expect(splitLongitude(x.lon).sign === splitLongitude(sunLon).sign, `${v.id} same sign`).toBe(rec.sameSignAsSun)
      // the literal reading: the bphs45 Kopa clause holds for the Sun's sign instead of the orb
      const literal = deeptadiBphs45(p, { ...x, combust: rec.sameSignAsSun })
      expect({ key: literal.key, ruleId: literal.ruleId, conditions: literal.conditions }).toEqual(rec.bphs45)
      expect(deeptadiBphs45(p, x).key).not.toBe(literal.key)
    })
  }

  it('§11.3.4: a graha in the Sun\'s sign outside the orb is at least Vikala, and Khala in a great enemy\'s sign (E7c-B21, E7c-B22)', () => {
    const same = withReading.filter((v) => v.byKopaReading?.literal.sameSignAsSun === true)
    // the fixture's states come from the verse clauses (B22: Khala 8 over Vikala 7), not from the engine
    expect(same.map((v) => [v.id, v.input?.rel, keyOf(v, 'bphs45')])).toEqual([
      ['E7c-B21', 'friend', 'vikala'],
      ['E7c-B22', 'greatEnemy', 'khala'],
    ])
    for (const v of same) {
      const { p, x } = q3Inputs(v)
      expect(x.combust, v.id).toBe(false)
      expect(x.malCo, `${v.id}: the Sun is a malefic co-tenant`).toContain('Su')
      const got = deeptadiBphs45(p, x)
      expect(got.conditions, `${v.id}: the Vikala clause holds`).toContain('BPHS45.9/papa-samyuta')
      expect(got.grade, v.id).toBeGreaterThanOrEqual(7)
      expect(got.key, v.id).toBe(x.rel === 'greatEnemy' ? 'khala' : 'vikala')
    }
  })

  it('§11.3.4: combustion across a sign boundary gives Kopa without the Sun\'s Vikala; another malefic co-tenant still meets the clause (E7c-B20, E7c-B23)', () => {
    const cross = withReading.filter((v) => v.byKopaReading?.literal.sameSignAsSun === false)
    expect(cross.map((v) => [v.id, v.input?.malCo])).toEqual([
      ['E7c-B20', []],
      ['E7c-B23', ['Ke']],
    ])
    for (const v of cross) {
      const { p, x, literal } = q3Inputs(v)
      expect(x.combust, v.id).toBe(true)
      expect(x.malCo, `${v.id}: the Sun is in another sign`).not.toContain('Su')
      const got = deeptadiBphs45(p, x)
      expect(got.key, v.id).toBe('kopa')
      expect(got.conditions.includes('BPHS45.9/papa-samyuta'), `${v.id}: Vikala clause iff another malefic co-tenant`).toBe(x.malCo.length > 0)
      expect(literal.bphs45.conditions?.includes('BPHS45.9/papa-samyuta'), `${v.id} literal`).toBe(x.malCo.length > 0)
    }
  })

  it('the settings source and the §11.3.4 Kopa bullet say "at least Vikala": Khala in a great enemy\'s sign', () => {
    const sources = AVASTHA_META.find((i) => i.technical.key === 'jaimini.avastha.deeptadiScheme')?.disputed?.sources ?? []
    const literal = sources.filter((s) => s.startsWith('BPHS Kopa when in the Sun’s sign'))
    expect(literal).toHaveLength(1)
    expect(literal[0]).toMatch(/a graha in the Sun’s sign but outside its orb is Vikala \(or Khala, in a great enemy’s sign\) instead$/)
    const bullet = specSection('- **Kopa = combust: DISPUTED**', '- `relationshipMode = naisargika`').replace(/\s+/g, ' ')
    expect(bullet).toContain("a same-sign, not-combust graha is at least Vikala (Khala in a great enemy's sign")
    expect(bullet).toContain("gives Kopa without the Sun's Vikala (other malefic co-tenants still meet the Vikala clause")
    expect(bullet).not.toMatch(/not-combust graha is Vikala/)
    expect(bullet).not.toMatch(/Kopa without Vikala/)
  })
})

describe('jaimini-misc §11.3.10: the hand-worked table equals the fixture records', () => {
  const COLS: readonly SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
  const sec = specSection('#### 11.3.10', '## 12. Graha yuddha')
  const cellsOf = (line: string): string[] => line.split('|').slice(1, -1).map((c) => c.trim())
  interface Group {
    instant: string
    listed: SevenPlanetId[]
    pos: string[]
    rows: { label: string; cells: string[] }[]
  }
  const groups: Group[] = []
  for (const line of sec.split('\n')) {
    if (!line.startsWith('| ') || line.startsWith('| Instant (UT)')) continue
    const c = cellsOf(line)
    const m = /^(\d{4}-\d\d-\d\d \d\d:\d\d(?::\d\d)?) — (?:positions|(.+) only)$/.exec(c[0] ?? '')
    if (m) {
      const only = m[2]?.split(', ') as SevenPlanetId[] | undefined
      groups.push({ instant: m[1] ?? '', listed: only ?? [...COLS], pos: c.slice(1), rows: [] })
      continue
    }
    const g = groups[groups.length - 1]
    if (g === undefined) throw new Error(`state row before any chart: ${line}`)
    g.rows.push({ label: c[0] ?? '', cells: c.slice(1) })
  }
  const first = (cell: string): string => cell.split(' ')[0] ?? ''

  it('one table chart per fixture chart, same instant, same grahas', () => {
    expect(groups.map((g) => Date.parse(`${g.instant.replace(' ', 'T')}Z`))).toEqual(FIX.handWorked.map((h) => Date.parse(h.instantUT)))
    for (const [i, h] of FIX.handWorked.entries()) {
      const g = groups[i]
      if (g === undefined) throw new Error(`no table chart for ${h.id}`)
      expect([...g.listed].sort(), h.id).toEqual([...(h.only ?? COLS)].sort())
    }
  })

  for (const [i, h] of FIX.handWorked.entries()) {
    it(`${h.id}: positions, flags, default states and B as the fixture has them`, () => {
      const g = groups[i]
      if (g === undefined) throw new Error(`no table chart for ${h.id}`)
      for (const [k, p] of COLS.entries()) {
        const cell = g.pos[k] ?? ''
        if (!g.listed.includes(p)) {
          expect(cell, `${h.id} ${p}`).toBe('—')
          continue
        }
        const m = /^([A-Z][a-z]) (\d+\.\d{4})(.*)$/.exec(cell)
        if (m === null) throw new Error(`${h.id} ${p}: bad position cell '${cell}'`)
        const { sign, deg } = splitLongitude(h.positions[p])
        expect(sg(m[1] ?? ''), `${h.id} ${p} sign`).toBe(sign)
        // the table rounds to 1e-4, the fixture to 1e-6
        expect(Math.abs(Number(m[2]) - deg), `${h.id} ${p} degree`).toBeLessThanOrEqual(5.1e-5)
        const rest = m[3] ?? ''
        expect(/^ R(,|$)/.test(rest), `${h.id} ${p} R`).toBe(h.flags.retro.includes(p))
        expect(/\bcomb\b/.test(rest), `${h.id} ${p} comb`).toBe(h.flags.combust.includes(p))
        const lost = /lost war to ([A-Z][a-z])/.exec(rest)?.[1]
        expect(lost, `${h.id} ${p} war`).toBe(h.flags.warPairs.find((w) => w.loser === p)?.winner)
      }
      const defaults = g.rows.filter((r) => r.label === 'bphs45' || r.label.startsWith('phaladeepika3'))
      expect(defaults.map((r) => r.label.split(' ')[0]), h.id).toEqual(['bphs45', 'phaladeepika3'])
      const tableB: Partial<Record<SevenPlanetId, number>> = {}
      for (const r of defaults) {
        const scheme = r.label.split(' ')[0] as DeeptadiScheme
        for (const [k, p] of COLS.entries()) {
          const cell = r.cells[k] ?? ''
          if (!g.listed.includes(p)) {
            expect(cell, `${h.id} ${scheme} ${p}`).toBe('')
            continue
          }
          expect(first(cell), `${h.id} ${scheme} ${p}`).toBe(h.expected[scheme][p])
          const b = /\(B = ([\d.]+)\)/.exec(cell)?.[1]
          if (b !== undefined) tableB[p] = Number(b)
        }
      }
      expect(tableB, `${h.id} B`).toEqual(h.expected.B ?? {})
    })
  }

  it('the variant rows equal the fixture\'s byMercuryRule (anyMalefic) and byMoonNature (Aṣṭamī) records', () => {
    let n = 0
    for (const [i, h] of FIX.handWorked.entries()) {
      const g = groups[i]
      if (g === undefined) throw new Error(`no table chart for ${h.id}`)
      for (const r of g.rows.filter((x) => x.label.startsWith('bphs45,'))) {
        const want: Partial<Record<PlanetId, string | null>> = { ...h.expected.bphs45 }
        if (/Mercury by BPHS 3\.11/.test(r.label)) {
          const k = h.byMercuryRule?.cases.find((c) => c.common.mercuryRule === 'anyMalefic' && c.common.nodesCountForMercury === undefined)
          if (k === undefined) throw new Error(`${h.id}: no anyMalefic record`)
          want.Su = k.Su.bphs45
        } else if (/Moon by the Aṣṭamī rule/.test(r.label)) {
          const rec = h.byMoonNature?.ashtami
          if (rec === undefined) throw new Error(`${h.id}: no byMoonNature record`)
          Object.assign(want, rec.bphs45)
        } else throw new Error(`${h.id}: unknown variant row '${r.label}'`)
        for (const [k, p] of COLS.entries()) expect(first(r.cells[k] ?? ''), `${h.id} '${r.label}' ${p}`).toBe(want[p])
        n++
      }
    }
    expect(n).toBe(2)
  })
})

describe('settings help for jaimini.avastha.deeptadiScheme (settingsMeta/avastha.ts)', () => {
  const item = AVASTHA_META.find((i) => i.technical.key === 'jaimini.avastha.deeptadiScheme')
  if (item === undefined) throw new Error('no deeptadiScheme item')
  const labelOf = (list: readonly { technical: { key: string }; label: string }[], key: string): string => {
    const i = list.find((x) => x.technical.key === key)
    if (i === undefined) throw new Error(`no settings item ${key}`)
    return i.label
  }

  it('names every setting that decides an input: the relation, and all three Mercury settings (§11.3.1, Q10)', () => {
    expect(item.help).toContain(`the ${labelOf(JAIMINI_META, 'jaimini.dignity.relationshipMode')} setting`)
    // strength §B0.3: the rule, the tie rule (it alone decides the Sun's state in E7c-H4) and the node switch
    for (const key of ['strength.common.mercuryRule', 'strength.common.mercuryTieRule', 'strength.common.nodesCountForMercury']) {
      expect(item.help, key).toContain(`“${labelOf(STRENGTH_META, key)}”`)
    }
    expect(item.help).toContain('the Moon by pakṣa') // Q11: the pakṣa split, no setting
  })

  it('DISPUTED: two positions for each disputed reading, exactly one of them the default; cross-references resolve', () => {
    const sources = item.disputed?.sources ?? []
    const topics = ['BPHS Khala', 'BPHS Kopa', 'Mercury’s nature', 'The Moon’s nature', 'Phaladīpikā Śakta', 'Phaladīpikā relations']
    for (const t of topics) {
      const list = sources.filter((x) => x.startsWith(t))
      expect(list.length, t).toBeGreaterThanOrEqual(2)
      // '(the default)' or '(<setting>: <option>, the default)'
      expect(list.filter((x) => x.endsWith('the default)')).length, t).toBe(1)
    }
    expect(sources.every((x) => topics.some((t) => x.startsWith(t)))).toBe(true)
    // the option and setting labels the sources quote exist
    const optionLabels = (list: readonly { technical: { key: string }; options?: { label: string }[] }[], key: string): string[] =>
      list.find((x) => x.technical.key === key)?.options?.map((o) => o.label) ?? []
    const mercury = optionLabels(STRENGTH_META, 'strength.common.mercuryRule')
    const relation = optionLabels(JAIMINI_META, 'jaimini.dignity.relationshipMode')
    for (const [quoted, labels] of [
      ['Mercury: Majority of co-tenants', mercury],
      ['Mercury: Any malefic co-tenant', mercury],
      ['Relationship: Pañcadhā (compound)', relation],
      ['Relationship: Naisargika (natural)', relation],
    ] as const) {
      expect(sources.some((x) => x.includes(`(${quoted}`)), quoted).toBe(true)
      expect(labels, quoted).toContain(quoted.split(': ')[1])
    }
    const moonMode = labelOf(STRENGTH_META, 'strength.shadbala.paksha.moonMode')
    expect(sources.some((x) => x.startsWith('The Moon’s nature') && x.includes(`“${moonMode}”`))).toBe(true)
  })
})
