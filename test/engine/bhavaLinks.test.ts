/**
 * DA1 `bhavaLinks` (docs/spec/redesign/IR-DA.md §2, §5, §8.1–§8.2, §9 item 1): every external vector of
 * test/fixtures/external/IR-DA.json field by field, the published charts through `bhavaLinksFrom` on a chart computed
 * from their printed birth data and the instrument states through `bhavaLinks`; the dṛṣṭi lists against
 * `dignity.grahaAspects` on 50 seeded charts; the §5 reason texts and sources byte for byte; the single-valued
 * dusthana rule; and the refusal of an unknown birth time.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AyanamsaMode, BhavaLinkLord, BhavaLinks, BhavaLinkX, CalcSettings, ChartInput, ChartResult, DeepPartial, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris, sweDeltaTSeconds } from '@engine/index'
import { bhavaLinks, bhavaLinksFrom } from '@engine/bhavaLinks'
import { fullAspectOffsets, grahaAspects } from '@engine/dignity'
import { mergeCalcSettings } from '@engine/settings'
import { mulberry32, RANDOM_JD_SPAN } from '../bhavesha/helpers'

initEphemeris(resolve('resources/ephe'))

type Reference = BhavaLinks['reference']
type Flag = 'rules' | 'occupies' | 'nodeWithLord' | 'aspects' | 'conjunctLx' | 'aspectsLx'
interface Row {
  sign: number
  lord: PlanetId
  lordSign: number
  lordHouse: number
  houseFromLagna: number
  occupants: PlanetId[]
  fullDrishti: PlanetId[]
  partialDrishti: PlanetId[]
  lords: Record<string, string[]>
  matterVarga?: { varga: string; refSign: number; xSign: number; lord: PlanetId; lordSign: number; house: number } | null
}
interface Da1Vector {
  id: string
  provenance: 'published' | 'text' | 'derived'
  positionsFrom?: string
  chart?: string
  reference?: Reference
  rows?: Record<string, Row>
  byReference?: Partial<Record<Reference, Record<string, Row>>>
  lordsOf?: Record<string, Record<string, string[]>>
  signsOf?: Record<string, number>
  moonEqualsLagna?: boolean
  reasonExamples?: Record<string, string[]>
  published: string[]
  refused?: string
}
interface E10bVector {
  id: string
  input: { lagna: number; lon: Record<PlanetId, number>; signs: Record<string, string> } | string
  birth?: { jdUt: number; lat: number; lon: number; ayanamsa: string }
}

const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-DA.json'), 'utf8')) as { da1: Da1Vector[] }
const E10B = JSON.parse(readFileSync(resolve('test/fixtures/external/E10b.json'), 'utf8')) as { vectors: E10bVector[] }
const STATES = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput } | null>
/** docs/spec/redesign/IR-DA.md, read at test time: the strings are compared with its text, never restated here. */
const SPEC = readFileSync(resolve('docs/spec/redesign/IR-DA.md'), 'utf8')

const vector = (id: string): Da1Vector => {
  const v = FIXTURE.da1.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-DA.json has no ${id}`)
  return v
}

function stateInput(key: string): ChartInput {
  const s = STATES[key]
  if (s === undefined || s === null) throw new Error(`instrument-states.json has no input "${key}"`)
  return s.input
}

const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const arc = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180)

/** A published chart from its printed birth data (E10b: birth.jdUt, place, ayanamsa; mean nodes), checked against E10b's positions. */
function publishedChart(id: string): { chart: ChartResult; settings: CalcSettings } {
  const v = E10B.vectors.find((x) => x.id === id)
  const b = v?.birth
  if (v === undefined || b === undefined || typeof v.input === 'string') throw new Error(`E10b.json has no placed vector with birth data ${id}`)
  const settings = mergeCalcSettings({ core: { ayanamsa: { mode: b.ayanamsa as AyanamsaMode } } } as DeepPartial<CalcSettings>)
  const chart = computeChartForInstant({ id, jd_ut: b.jdUt, lat: b.lat, lon: b.lon, alt: 0, tz_offset_hours: Math.round(b.lon / 7.5) / 2 }, settings, sweDeltaTSeconds, { sensitivity: false })
  // the engine reproduces E10b's independent recomputation: same signs, longitudes within 0.01°
  expect(SIGN_ABBR[chart.lagna.sign], `${id} La`).toBe(v.input.signs['La'])
  expect(arc(chart.lagna.lon, v.input.lagna), `${id} La lon`).toBeLessThan(0.01)
  for (const p of PLANET_IDS) {
    expect(SIGN_ABBR[chart.bodies[p].sign], `${id} ${p}`).toBe(v.input.signs[p])
    expect(arc(chart.bodies[p].lon, v.input.lon[p]), `${id} ${p} lon`).toBeLessThan(0.01)
  }
  return { chart, settings }
}

const FLAGS: readonly Flag[] = ['rules', 'occupies', 'nodeWithLord', 'aspects', 'conjunctLx', 'aspectsLx']

/** The fixture's flag list as the record's flags (every flag not listed false; no dusthana unless 'd6' | 'd8' | 'd12'). */
function flagsOf(tags: string[], label: string): Omit<BhavaLinkLord, 'reasons' | 'indirect'> {
  for (const t of tags) if (!(FLAGS as readonly string[]).includes(t) && !['d6', 'd8', 'd12'].includes(t)) throw new Error(`${label}: unknown flag ${t}`)
  const d = tags.find((t) => t.startsWith('d'))
  return {
    rules: tags.includes('rules'),
    occupies: tags.includes('occupies'),
    nodeWithLord: tags.includes('nodeWithLord'),
    aspects: tags.includes('aspects'),
    conjunctLx: tags.includes('conjunctLx'),
    aspectsLx: tags.includes('aspectsLx'),
    rulesDusthanaFromX: d === undefined ? null : (Number(d.slice(1)) as 6 | 8 | 12),
  }
}

const strip = (l: BhavaLinkLord): Omit<BhavaLinkLord, 'reasons' | 'indirect'> => {
  const { reasons: _r, indirect: _i, ...flags } = l
  return flags
}

function houseOf(t: BhavaLinks, x: number | string): BhavaLinkX {
  const h = t.houses[Number(x) - 1]
  if (h === undefined) throw new Error(`no house ${x}`)
  return h
}

/** Every field of a fixture row against the record's row x (the lords map complete). */
function expectRow(t: BhavaLinks, x: string, e: Row, label: string): void {
  const h = houseOf(t, x)
  const l = `${label} x=${x}`
  expect(h.x, l).toBe(Number(x))
  expect({ sign: h.sign, lord: h.lord, lordSign: h.lordSign, lordHouse: h.lordHouse, houseFromLagna: h.houseFromLagna }, l).toEqual({
    sign: e.sign,
    lord: e.lord,
    lordSign: e.lordSign,
    lordHouse: e.lordHouse,
    houseFromLagna: e.houseFromLagna,
  })
  expect(h.occupants, `${l} occupants`).toEqual(e.occupants)
  expect(h.fullDrishti, `${l} fullDrishti`).toEqual(e.fullDrishti)
  expect(h.partialDrishti, `${l} partialDrishti`).toEqual(e.partialDrishti)
  const got = Object.fromEntries(Object.entries(h.lords).map(([g, f]) => [g, strip(f)]))
  const want = Object.fromEntries(Object.entries(e.lords).map(([g, tags]) => [g, flagsOf(tags, `${l} ${g}`)]))
  expect(got, `${l} lords`).toEqual(want)
  // the lords keys in CANON order (§2.3)
  expect(Object.keys(h.lords), `${l} lords order`).toEqual(PLANET_IDS.filter((g) => g in e.lords))
  if (e.matterVarga !== undefined) {
    if (e.matterVarga === null) expect(h.matterVarga, `${l} matterVarga`).toBeNull()
    else expect(h.matterVarga, `${l} matterVarga`).toMatchObject(e.matterVarga)
  }
}

/** IR-DA §5: the two `source` strings and the two matter-varga sources, as the spec writes them. */
const SPEC_SOURCE: Readonly<Record<Reference, string>> = (() => {
  const found = new Map<string, string>()
  for (const m of SPEC.matchAll(/^- `reference = '(lagna|moon)'`: `([^`]+)`$/gm)) found.set(m[1] ?? '', m[2] ?? '')
  const lagna = found.get('lagna')
  const moon = found.get('moon')
  if (found.size !== 2 || lagna === undefined || moon === undefined) throw new Error('IR-DA §5: expected the two source strings')
  return { lagna, moon }
})()
const MATTER_SOURCE: Readonly<Record<number, string>> = (() => {
  const out: Record<number, string> = {}
  for (const m of SPEC.matchAll(/^\| (7|10) \| `'(D9|D10)'` \| `([^`]+)` \|$/gm)) out[Number(m[1])] = m[3] ?? ''
  if (Object.keys(out).length !== 2) throw new Error('IR-DA §2.5: expected the two matter-varga source strings')
  return out
})()
/** IR-DA §5 reason table: kind → [text template, source of the seven] (for `dusthana`, its first source). */
const REASON_ROWS: ReadonlyMap<string, [string, string]> = (() => {
  const out = new Map<string, [string, string]>()
  for (const m of SPEC.matchAll(/^\| `(rules|occupies|nodeWithLord|aspects|conjunctLx|aspectsLx|dusthana)` \| `([^`]+)` \| (.+) \|$/gm)) {
    const kind = m[1] ?? ''
    const src = /`([^`]+)`/.exec(m[3] ?? '')?.[1]
    out.set(kind, [m[2] ?? '', kind === 'aspectsLx' ? '' : (src ?? '')])
  }
  if (out.size !== 7) throw new Error(`IR-DA §5: expected 7 reason rows, found ${out.size}`)
  const aspects = out.get('aspects')
  const alx = out.get('aspectsLx')
  if (aspects === undefined || alx === undefined) throw new Error('IR-DA §5: no aspects rows')
  out.set('aspectsLx', [alx[0], aspects[1]]) // "as `aspects`"
  return out
})()
/** IR-DA §5 `dusthana` row's two sources: lordship alone, and with `occupies` also holding (§10 Q3: PD 15.5 only then). */
const DUSTHANA_SOURCE: { alone: string; inBhava: string } = (() => {
  const m = /^\| `dusthana` \| `[^`]+` \| `([^`]+)`; when `occupies` also holds, `([^`]+)` \|$/m.exec(SPEC)
  if (m?.[1] === undefined || m[2] === undefined) throw new Error('IR-DA §5: expected the dusthana row\'s two sources')
  return { alone: m[1], inBhava: m[2] }
})()

describe('DA1 published charts (IR-DA §8.1), through bhavaLinksFrom on the chart of the printed birth data', () => {
  for (const id of ['DA1-P-R20', 'DA1-P-SAN', 'DA1-P-R10', 'DA1-P-R11']) {
    it(id, () => {
      const v = vector(id)
      if (v.positionsFrom === undefined || v.rows === undefined || v.reference === undefined) throw new Error(`${id}: incomplete`)
      expect(v.provenance).toBe('published')
      expect(v.published.length, `${id} has published entries`).toBeGreaterThan(0)
      const { chart, settings } = publishedChart(v.positionsFrom)
      const t = bhavaLinksFrom(chart, v.reference, settings)
      expect(t.reference).toBe(v.reference)
      for (const [x, row] of Object.entries(v.rows)) expectRow(t, x, row, id)
      // every [P] marker names a row and a field the vector states
      for (const p of v.published) {
        const [x, field] = p.split('.')
        expect(v.rows[x ?? ''], `${id} ${p}`).toBeDefined()
        expect(field === 'lords' || field === 'occupants' || field === 'lord' || field === 'lordSign' || field === 'lordHouse', `${id} ${p}`).toBe(true)
      }
    })
  }
})

describe('DA1 instrument states (IR-DA §8.2), through bhavaLinks', () => {
  const req = (key: string, reference: Reference, settings: CalcSettings = DEFAULT_CALC_SETTINGS) => ({ input: stateInput(key), settings, reference })

  it('DA1-D-01 reference: rows 10 and 7, Mars on 5, Jupiter on 2; the Moon table is the Lagna table', () => {
    const v = vector('DA1-D-01')
    if (v.chart === undefined || v.rows === undefined || v.lordsOf === undefined || v.signsOf === undefined) throw new Error('DA1-D-01: incomplete')
    const lagna = bhavaLinks(req(v.chart, 'lagna'))
    for (const [x, row] of Object.entries(v.rows)) expectRow(lagna, x, row, v.id)
    for (const [x, entries] of Object.entries(v.lordsOf)) {
      expect(houseOf(lagna, x).sign, `${v.id} x=${x} sign`).toBe(v.signsOf[x])
      for (const [g, tags] of Object.entries(entries)) {
        const f = houseOf(lagna, x).lords[g as PlanetId]
        if (f === undefined) throw new Error(`${v.id} x=${x}: no entry for ${g}`)
        expect(strip(f), `${v.id} x=${x} ${g}`).toEqual(flagsOf(tags, `${v.id} ${g}`))
      }
    }
    expect(lagna.source).toBe(SPEC_SOURCE.lagna)
    expect(lagna.coLordVariant).toBe('parashariSingle')
    expect(houseOf(lagna, 7).matterVarga?.source).toBe(MATTER_SOURCE[7])
    expect(houseOf(lagna, 10).matterVarga?.source).toBe(MATTER_SOURCE[10])
    expect(lagna.houses.filter((h) => h.matterVarga !== null).map((h) => h.x)).toEqual([7, 10])
    // §8.2: the Moon is in Cancer, the Lagna sign
    expect(v.moonEqualsLagna).toBe(true)
    const moon = bhavaLinks(req(v.chart, 'moon'))
    expect(moon.source).toBe(SPEC_SOURCE.moon)
    const words = (t: BhavaLinks): BhavaLinks => JSON.parse(JSON.stringify({ ...t, reference: 'x', source: 'x' }).replaceAll('the Moon', 'the Lagna')) as BhavaLinks
    expect(words(moon)).toEqual(words(lagna))
  })

  it('DA1-D-01 x = 10: the reason texts and sources equal §5 byte for byte, in §2.4 order', () => {
    const v = vector('DA1-D-01')
    const t = bhavaLinks(req('reference', 'lagna'))
    const h = houseOf(t, 10)
    const fill = (tpl: string, g: PlanetId, k?: number): string =>
      tpl
        .replace('{G}', NAMES[g])
        .replace('{L}', NAMES[h.lord])
        .replace('{x}', '10')
        .replace('{R}', 'the Lagna')
        .replace('{k}', k === undefined ? '' : `${k}th`)
    const ORDER: readonly string[] = ['rules', 'occupies', 'nodeWithLord', 'aspects', 'conjunctLx', 'aspectsLx', 'dusthana']
    for (const [g, l] of Object.entries(h.lords) as [PlanetId, BhavaLinkLord][]) {
      const want: BhavaLinkLord['reasons'] = []
      for (const kind of ORDER) {
        const on = kind === 'dusthana' ? l.rulesDusthanaFromX !== null : l[kind as Flag]
        if (!on) continue
        const [tpl, source] = REASON_ROWS.get(kind) ?? ['', '']
        const src = kind === 'dusthana' && l.occupies ? DUSTHANA_SOURCE.inBhava : source
        want.push({ kind: kind as BhavaLinkLord['reasons'][number]['kind'], text: fill(tpl, g, l.rulesDusthanaFromX ?? undefined), source: src })
      }
      expect(l.reasons, `reasons of ${g}`).toEqual(want)
      expect(l.indirect, `indirect of ${g}`).toEqual([])
    }
    // §5's example: Jupiter, in the 10th and lord of the 12th from it, cites PD 15.5; Mars (in Leo) has lordship alone
    const dusthanaSource = (g: PlanetId): string | undefined => h.lords[g]?.reasons.find((r) => r.kind === 'dusthana')?.source
    expect(dusthanaSource('Ju')).toBe('PD 15.5: with the graha in the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20')
    expect(dusthanaSource('Ma')).toBe('lordship alone (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20')
    const texts = Object.values(h.lords).flatMap((l) => (l?.reasons ?? []).map((r) => r.text))
    for (const s of v.reasonExamples?.['10'] ?? []) expect(texts, s).toContain(s)
    // no degree, strength or verdict in a text (§5)
    for (const s of texts) expect(s).not.toMatch(/°|harm|strong|weak|good|bad/)
  })

  it('DA1-D-02 secondChart: the Moon table (node occupies, node aspects, lord alone) and the Lagna table', () => {
    const v = vector('DA1-D-02')
    if (v.chart === undefined || v.byReference === undefined) throw new Error('DA1-D-02: incomplete')
    for (const [ref, rows] of Object.entries(v.byReference) as [Reference, Record<string, Row>][]) {
      const t = bhavaLinks(req(v.chart, ref))
      for (const [x, row] of Object.entries(rows)) expectRow(t, x, row, `${v.id} ${ref}`)
    }
  })

  it('DA1-D-03 polar: computed under both references', () => {
    const v = vector('DA1-D-03')
    if (v.chart === undefined || v.byReference?.lagna === undefined) throw new Error('DA1-D-03: incomplete')
    const lagna = bhavaLinks(req(v.chart, 'lagna'))
    for (const [x, row] of Object.entries(v.byReference.lagna)) expectRow(lagna, x, row, v.id)
    const moon = bhavaLinks(req(v.chart, 'moon'))
    expect(moon.houses.map((h) => h.x)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    const chart = computeChart(stateInput(v.chart), DEFAULT_CALC_SETTINGS, { sensitivity: false })
    expect(moon.houses[0]?.sign).toBe(chart.bodies.Mo.sign)
    expect(moon).toEqual(bhavaLinksFrom(chart, 'moon', DEFAULT_CALC_SETTINGS))
  })

  it('DA1-D-04 unknownTime: INVALID_INPUT under both references', () => {
    const v = vector('DA1-D-04')
    for (const ref of ['lagna', 'moon'] as const) {
      expect(() => bhavaLinks(req(v.chart ?? '', ref))).toThrow(expect.objectContaining({ code: v.refused, message: 'bhavaLinks: the birth time is unknown' }))
    }
  })

  it('a cancelled signal stops before the chart', () => {
    expect(() => bhavaLinks(req('reference', 'lagna'), { signal: { aborted: true } })).toThrow(expect.objectContaining({ code: 'CANCELLED' }))
  })
})

const NAMES: Readonly<Record<PlanetId, string>> = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn', Ra: 'Rāhu', Ke: 'Ketu' }

/** IR-DA §1 lord table, written here from the spec (JM §1); nothing is read from the engine's tables. */
const LORD: readonly PlanetId[] = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju']

function randomCharts(n: number, seed: number): ChartResult[] {
  const rnd = mulberry32(seed)
  const out: ChartResult[] = []
  for (let i = 0; i < n; i++) {
    const jd = RANDOM_JD_SPAN.start + rnd() * (RANDOM_JD_SPAN.end - RANDOM_JD_SPAN.start)
    const lat = -60 + rnd() * 126
    const lon = -180 + rnd() * 360
    out.push(computeChartForInstant({ id: `r${i}`, jd_ut: jd, lat, lon, alt: 0, tz_offset_hours: Math.round(lon / 15) }, DEFAULT_CALC_SETTINGS, sweDeltaTSeconds, { sensitivity: false }))
  }
  return out
}

describe('DA1 properties (IR-DA §9 item 1)', () => {
  const charts = randomCharts(50, 0x1da1)
  const nodeSettings = (nodes: 'seventhOnly' | 'none' | 'jupiterLike'): CalcSettings => mergeCalcSettings({ jaimini: { drishti: { nodes } } } as DeepPartial<CalcSettings>)

  it('fullDrishti and partialDrishti are a filter of dignity.grahaAspects, under every drishti.nodes value (50 seeded charts)', () => {
    for (const nodes of ['seventhOnly', 'none', 'jupiterLike'] as const) {
      const settings = nodeSettings(nodes)
      for (const c of charts) {
        const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, c.bodies[p].sign])) as Record<PlanetId, number>
        const asp = grahaAspects(signs, settings)
        for (const ref of ['lagna', 'moon'] as const) {
          const t = bhavaLinksFrom(c, ref, settings)
          for (const h of t.houses) {
            const on = asp.filter((a) => a.toSign === h.sign)
            expect(h.fullDrishti).toEqual(PLANET_IDS.filter((g) => on.some((a) => a.from === g && a.grade === 1)))
            expect(h.partialDrishti).toEqual(PLANET_IDS.filter((g) => on.some((a) => a.from === g && a.grade < 1)))
            expect(h.partialDrishti.every((g) => g !== 'Ra' && g !== 'Ke')).toBe(true)
          }
        }
      }
    }
  })

  it('rows read the chart: sign, lord, lordHouse, houseFromLagna, occupants by longitude, the SAV; lords holds no graha without a link', () => {
    for (const c of charts) {
      for (const ref of ['lagna', 'moon'] as const) {
        const t = bhavaLinksFrom(c, ref, DEFAULT_CALC_SETTINGS)
        const R = ref === 'lagna' ? c.lagna.sign : c.bodies.Mo.sign
        expect(t.reference).toBe(ref)
        expect(t.coLordVariant).toBe('parashariSingle')
        expect(t.source).toBe(SPEC_SOURCE[ref])
        for (const h of t.houses) {
          expect(h.sign).toBe((R + h.x - 1) % 12)
          expect(h.lord).toBe(LORD[h.sign])
          expect(h.lordSign).toBe(c.bodies[h.lord].sign)
          expect(h.lordHouse).toBe(((h.lordSign - R + 12) % 12) + 1)
          expect(h.houseFromLagna).toBe(((h.sign - c.lagna.sign + 12) % 12) + 1)
          const occ = PLANET_IDS.filter((g) => c.bodies[g].sign === h.sign)
          expect([...h.occupants].sort()).toEqual([...occ].sort())
          for (let i = 1; i < h.occupants.length; i++) {
            expect(c.bodies[h.occupants[i - 1] as PlanetId].lon).toBeLessThanOrEqual(c.bodies[h.occupants[i] as PlanetId].lon)
          }
          expect(h.sav).toBe(c.ashtakavarga.sav[h.sign])
          for (const [g, l] of Object.entries(h.lords) as [PlanetId, BhavaLinkLord][]) {
            const any = FLAGS.some((f) => l[f]) || l.rulesDusthanaFromX !== null
            expect(any, `${g} on ${h.x} has an entry without a link`).toBe(true)
            expect(l.reasons.length).toBe(FLAGS.filter((f) => l[f]).length + (l.rulesDusthanaFromX === null ? 0 : 1))
            expect(l.conjunctLx && l.rules).toBe(false)
            expect(l.aspectsLx && l.rules).toBe(false)
            expect(l.nodeWithLord && g !== 'Ra' && g !== 'Ke').toBe(false)
            expect(l.conjunctLx && (g === 'Ra' || g === 'Ke')).toBe(false)
          }
          for (const g of PLANET_IDS) {
            const linked = h.lord === g || c.bodies[g].sign === h.sign || ((g === 'Ra' || g === 'Ke') && c.bodies[g].sign === h.lordSign)
            if (linked) expect(h.lords[g], `${g} on ${h.x}`).toBeDefined()
          }
        }
      }
    }
  })

  it('rulesDusthanaFromX is single-valued for all 12 × 12 (sign, x) pairs; the nodes rule nothing', () => {
    for (let s = 0; s < 12; s++) {
      for (const g of PLANET_IDS) {
        const hits = [6, 8, 12].filter((k) => LORD[(s + k - 1) % 12] === g)
        expect(hits.length, `sign ${s} ${g}`).toBeLessThanOrEqual(1)
      }
    }
    // on the table itself: every x of both references of 50 charts carries exactly the k the lord table gives
    for (const c of charts) {
      for (const ref of ['lagna', 'moon'] as const) {
        for (const h of bhavaLinksFrom(c, ref, DEFAULT_CALC_SETTINGS).houses) {
          for (const g of PLANET_IDS) {
            const k = [6, 8, 12].find((n) => LORD[(h.sign + n - 1) % 12] === g) ?? null
            expect(h.lords[g]?.rulesDusthanaFromX ?? null).toBe(k)
          }
        }
      }
    }
  })

  it('the dusthana reason cites PD 15.5 exactly when the graha also occupies the bhāva (§5, §10 Q3; 50 seeded charts)', () => {
    let alone = 0
    let inBhava = 0
    for (const c of charts) {
      for (const ref of ['lagna', 'moon'] as const) {
        for (const h of bhavaLinksFrom(c, ref, DEFAULT_CALC_SETTINGS).houses) {
          for (const [g, l] of Object.entries(h.lords) as [PlanetId, BhavaLinkLord][]) {
            const r = l.reasons.find((x) => x.kind === 'dusthana')
            if (r === undefined) continue
            expect(r.source, `${g} on ${h.x}`).toBe(l.occupies ? DUSTHANA_SOURCE.inBhava : DUSTHANA_SOURCE.alone)
            expect(r.source.includes('PD 15.5'), `${g} on ${h.x}`).toBe(l.occupies)
            if (l.occupies) inBhava++
            else alone++
          }
        }
      }
    }
    // both branches occur
    expect(alone).toBeGreaterThan(0)
    expect(inBhava).toBeGreaterThan(0)
  })
})

describe('DA1 settings and references', () => {
  it('the nodes aspect per drishti.nodes, with the setting named as the reason source', () => {
    const input = stateInput('reference')
    // jaimini-misc §4.1: the sign offsets each node aspects under each setting (the 7th; the 5th, 7th and 9th)
    const OFFSETS = { seventhOnly: [6], jupiterLike: [4, 6, 8] } as const
    for (const nodes of ['seventhOnly', 'jupiterLike'] as const) {
      const settings = mergeCalcSettings({ jaimini: { drishti: { nodes } } } as DeepPartial<CalcSettings>)
      const t = bhavaLinks({ input, settings, reference: 'lagna' })
      const chart = computeChart(input, settings, { sensitivity: false })
      for (const g of ['Ra', 'Ke'] as const) {
        expect(fullAspectOffsets(g, settings)).toEqual(OFFSETS[nodes])
        // exactly the houses whose sign lies at one of those offsets from the node's sign carry an 'aspects' reason
        const want = t.houses.filter((h) => (OFFSETS[nodes] as readonly number[]).includes((h.sign - chart.bodies[g].sign + 12) % 12)).map((h) => h.x)
        const got = t.houses.filter((h) => h.lords[g]?.reasons.some((x) => x.kind === 'aspects') === true).map((h) => h.x)
        expect(got, `${nodes} ${g}`).toEqual(want)
        expect(got.length, `${nodes} ${g}`).toBe(OFFSETS[nodes].length)
        for (const x of got) {
          const r = t.houses[x - 1]?.lords[g]?.reasons.find((y) => y.kind === 'aspects')
          expect(r?.source, `${nodes} ${g} on ${x}`).toBe(`drishti.nodes: ${nodes} (jaimini-misc §4.1)`)
        }
      }
    }
    const none = bhavaLinks({ input, settings: mergeCalcSettings({ jaimini: { drishti: { nodes: 'none' } } } as DeepPartial<CalcSettings>), reference: 'lagna' })
    for (const h of none.houses) for (const g of ['Ra', 'Ke'] as const) expect(h.lords[g]?.aspects ?? false).toBe(false)
  })

  it('the request echoes its reference and matches bhavaLinksFrom on the same chart', () => {
    const input = stateInput('secondChart')
    const chart = computeChart(input, DEFAULT_CALC_SETTINGS, { sensitivity: false })
    for (const reference of ['lagna', 'moon'] as const) {
      expect(bhavaLinks({ input, settings: DEFAULT_CALC_SETTINGS, reference })).toEqual(bhavaLinksFrom(chart, reference, DEFAULT_CALC_SETTINGS))
    }
  })
})
