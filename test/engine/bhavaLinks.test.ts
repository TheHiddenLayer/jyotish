/**
 * DA1 `bhavaLinks` (docs/spec/redesign/IR-DA.md §2, §5, §8.1–§8.2, §9 item 1): every external vector of
 * test/fixtures/external/IR-DA.json field by field, the published charts through `bhavaLinksFrom` on a chart computed
 * from their printed birth data and the instrument states through `bhavaLinks`; the dṛṣṭi lists against
 * `dignity.grahaAspects` on 50 seeded charts; the §5 reason texts and sources byte for byte on every row of the vectors
 * and of the 50 charts, both references; the order of the `dusthana` reason's sources (string 7 in its two forms by the
 * entry's `rules`, ruling C54); the single-valued `rulesDusthanaFromX`; and the refusal of an unknown birth time.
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
type Reason = BhavaLinkLord['reasons'][number]
type ReasonKind = Reason['kind']
type Qualifier = Extract<Reason, { kind: 'dusthana' }>['qualifier']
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
const REASON_ROWS: ReadonlyMap<ReasonKind, [string, string]> = (() => {
  const out = new Map<ReasonKind, [string, string]>()
  for (const m of SPEC.matchAll(/^\| `(rules|occupies|nodeWithLord|aspects|conjunctLx|aspectsLx|dusthana)` \| `([^`]+)` \| (.+) \|$/gm)) {
    const kind = m[1] as ReasonKind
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
/** IR-DA §5 `aspects` row: the nodes' source, `<value>` standing for the `drishti.nodes` setting. */
const NODE_ASPECT_SOURCE: string = (() => {
  const m = /^\| `aspects` \| `[^`]+` \| `[^`]+` for the seven; `([^`]+)` for Ra and Ke, `<value>` the setting/m.exec(SPEC)
  if (m?.[1]?.includes('<value>') !== true) throw new Error('IR-DA §5: expected the nodes\' aspect source')
  return m[1]
})()
/** IR-DA §5's eight `dusthana` steps, in order: the first that applies gives the source. */
const DUSTHANA_STEPS = ['sunOrMoon', 'kona', 'konaInBhava', 'inBhava', 'sixthKona', 'sixth', 'eighth', 'alone'] as const
type DusthanaBranch = (typeof DUSTHANA_STEPS)[number]
/**
 * IR-DA §5: the source and the qualifier of each step, read from the spec: the `dusthana` row's seven numbered strings
 * (BPHS 34.2–7's exceptions for the Sun or the Moon and for an 8th lord that also rules the 1st, 5th or 9th from the
 * bhāva; PD 15.5; BPHS 34.2–7's 6th lord and 8th lord; lordship alone; string 7 in its form with `rules`, PD 15.1
 * against PD 15.5 for the bhāva's own lord in the bhāva), the string number each of the eight steps below the table
 * names, and the qualifier of each string (ruling C5); and string 7's form without `rules`, BPHS 34.2–7 against PD 15.5
 * for a lord of the bhāva's 5th or 9th in the bhāva (ruling C54).
 */
const [DUSTHANA_SOURCE, DUSTHANA_QUALIFIER, KONA_LORD_SOURCE]: [Readonly<Record<DusthanaBranch, string>>, Readonly<Record<DusthanaBranch, Qualifier>>, string] = (() => {
  const row = /^\| `dusthana` \| `[^`]+` \| one of seven, by the order below the table: (.+) \|$/m.exec(SPEC)?.[1] ?? ''
  const found = [...row.matchAll(/(\d)\. `([^`]+)`/g)].map((m) => [Number(m[1]), m[2] ?? ''] as const)
  const withoutRules = /7\. `[^`]+` with `rules`, `([^`]+)` without it$/.exec(row)?.[1]
  if (withoutRules === undefined) throw new Error('IR-DA §5: expected string 7 with `rules` and without it')
  if (found.map(([n]) => n).join() !== '1,2,3,4,5,6,7') throw new Error('IR-DA §5: expected the `dusthana` row\'s seven numbered sources')
  const block = /^The source is the first step that applies, in this order[^\n]*\n(?:[^\n]*\n)??((?:\d\. [^\n]*\n){8})/m.exec(SPEC)?.[1] ?? ''
  const steps = [...block.matchAll(/^(\d)\. [^\n]*?: (\d), /gm)].map((m) => [Number(m[1]), Number(m[2])] as const)
  if (steps.map(([n]) => n).join() !== '1,2,3,4,5,6,7,8') throw new Error('IR-DA §5: expected the eight numbered steps of the `dusthana` source')
  const line = /The `dusthana` reason has a fourth field, `qualifier` \(ruling C5\), set by its string: ([^.]+)\./.exec(SPEC.replaceAll('\n', ' '))?.[1] ?? ''
  const quals = [...line.matchAll(/(\d) `('excepted'|'disputed'|null)`/g)].map((m) => [Number(m[1]), JSON.parse((m[2] ?? '').replaceAll("'", '"')) as Qualifier] as const)
  if (quals.map(([n]) => n).join() !== '1,2,3,4,5,6,7') throw new Error('IR-DA §5: expected the qualifier of each of the seven strings')
  const source = {} as Record<DusthanaBranch, string>
  const qualifier = {} as Record<DusthanaBranch, Qualifier>
  DUSTHANA_STEPS.forEach((branch, i) => {
    const n = steps[i]?.[1] ?? 0
    const src = found[n - 1]?.[1]
    const q = quals[n - 1]
    if (src === undefined || q === undefined) throw new Error(`IR-DA §5: step ${i + 1} names no string`)
    source[branch] = src
    qualifier[branch] = q[1]
  })
  return [source, qualifier, withoutRules]
})()
/** IR-DA §5: the source of a step for an entry; step 3's string 7 takes its form from the entry's `rules` (ruling C54). */
const sourceOf = (branch: DusthanaBranch, rules: boolean): string => (branch === 'konaInBhava' && !rules ? KONA_LORD_SOURCE : DUSTHANA_SOURCE[branch])
/**
 * Ruling C75 (IR-DA §9 item 1): does s spell duḥsthāna (दुःस्थान) other than in the ruled form? Read in NFC, so a
 * decomposed spelling counts as its composed one. In Latin, a word that starts, in any case, with d, then u or ū, then
 * optionally ḥ, h, s, ṣ or sh followed by a hyphen, a space or neither, then s or ṣ once or twice, an optional h (so
 * that sh stands for ṣ), t or ṭ, an optional h, a or ā once or twice and n or ṇ. In Devanagari, a word that starts with
 * द, then ु or ू, then optionally the visarga or an ASCII colon for it followed by a hyphen, a space or neither, then स्
 * or ष् once or twice and थ or ठ. A word that starts with the ruled `duḥsthāna` or दुःस्थ is not one, nor is Hindustan
 * in either script, where d or द is inside the word.
 */
const otherDuhsthana = (s: string): boolean =>
  /(?<!\p{L})(?!duḥsthāna)d[uū](?:(?:[hḥsṣ]|sh)[-\s]?)?[sṣ]{1,2}h?[tṭ]h?[aā]{1,2}[nṇ]|(?<![\p{L}\p{M}])(?!दुःस्थ)द[ुू](?:[ः:][-\s]?)?(?:स्|ष्){1,2}[थठ]/iu.test(
    s.normalize('NFC'),
  )
/**
 * Every string value of v and of the objects and arrays within it, but a `kind`'s: ruling C75's check walks the whole
 * table, and C75 keeps `dusthana` as the reason's kind, a contract identifier.
 */
const stringValues = (v: unknown): string[] =>
  typeof v === 'string'
    ? [v]
    : typeof v === 'object' && v !== null
      ? Object.entries(v).flatMap(([k, w]) => (k === 'kind' ? [] : stringValues(w)))
      : []

/** IR-DA §5: does g rule the 1st, 5th or 9th sign counted from xSign? */
const rulesKona = (g: PlanetId, xSign: number): boolean => [1, 5, 9].some((j) => LORD[(xSign + j - 1) % 12] === g)

/** IR-DA §5's order of the `dusthana` steps, written here from the spec: the first that applies. */
function dusthanaBranchOf(g: PlanetId, k: number, xSign: number, occupies: boolean): DusthanaBranch {
  if (k === 8 && (g === 'Su' || g === 'Mo')) return 'sunOrMoon'
  if (k === 8 && rulesKona(g, xSign)) return 'kona'
  // step 3: a 6th or 12th lord in the bhāva that also rules its 1st, 5th or 9th: string 7, PD 15.1 (with `rules`) or
  // BPHS 34.2–7 (without it) against PD 15.5
  if ((k === 6 || k === 12) && occupies && rulesKona(g, xSign)) return 'konaInBhava'
  if (occupies) return 'inBhava'
  if (k === 6) return rulesKona(g, xSign) ? 'sixthKona' : 'sixth'
  return k === 8 ? 'eighth' : 'alone'
}

const REASON_ORDER: readonly ReasonKind[] = ['rules', 'occupies', 'nodeWithLord', 'aspects', 'conjunctLx', 'aspectsLx', 'dusthana']

/**
 * IR-DA §5, §2.4: every graha's reasons on every row of `t` equal §5's templates and sources, in §2.4's order, and
 * `indirect` is empty. Adds to `seen` each kind met (a node's `aspects` and `aspectsLx` marked `(node)`).
 */
function expectReasons(t: BhavaLinks, settings: CalcSettings, label: string, seen: Set<string>): void {
  const R = t.reference === 'lagna' ? 'the Lagna' : 'the Moon'
  for (const h of t.houses) {
    for (const [g, l] of Object.entries(h.lords) as [PlanetId, BhavaLinkLord][]) {
      const node = g === 'Ra' || g === 'Ke'
      const want: Reason[] = []
      for (const kind of REASON_ORDER) {
        if (!(kind === 'dusthana' ? l.rulesDusthanaFromX !== null : l[kind])) continue
        const row = REASON_ROWS.get(kind)
        if (row === undefined) throw new Error(`IR-DA §5: no ${kind} row`)
        const text = row[0]
          .replace('{G}', NAMES[g])
          .replace('{L}', NAMES[h.lord])
          .replace('{x}', String(h.x))
          .replace('{R}', R)
          .replace('{k}', `${l.rulesDusthanaFromX ?? ''}th`)
        const nodeAspect = node && (kind === 'aspects' || kind === 'aspectsLx')
        if (kind === 'dusthana') {
          // §5: the source and qualifier of the first step that applies; only this kind has a qualifier (ruling C5)
          const branch = dusthanaBranchOf(g, l.rulesDusthanaFromX ?? 0, h.sign, l.occupies)
          want.push({ kind, text, source: sourceOf(branch, l.rules), qualifier: DUSTHANA_QUALIFIER[branch] })
        } else want.push({ kind, text, source: nodeAspect ? NODE_ASPECT_SOURCE.replace('<value>', settings.jaimini.drishti.nodes) : row[1] })
        seen.add(nodeAspect ? `${kind} (node)` : kind)
      }
      expect(l.reasons, `${label} x=${h.x} reasons of ${g}`).toStrictEqual(want)
      expect(l.indirect, `${label} x=${h.x} indirect of ${g}`).toEqual([])
    }
  }
}

/** The kinds `expectReasons` must meet on a set of tables: the seven, and a node's `aspects` and `aspectsLx`. */
const EVERY_KIND = [...REASON_ORDER, 'aspects (node)', 'aspectsLx (node)']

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
      expectReasons(t, settings, id, new Set())
      // every [P] marker names a row and a field the vector states
      for (const p of v.published) {
        const [x, field] = p.split('.')
        expect(v.rows[x ?? ''], `${id} ${p}`).toBeDefined()
        expect(field === 'lords' || field === 'occupants' || field === 'lord' || field === 'lordSign' || field === 'lordHouse', `${id} ${p}`).toBe(true)
      }
    })
  }

  it('§8.1\'s step-3 reasons: a 6th or 12th lord in the bhāva that also rules its 1st, 5th or 9th cites PD 15.1 against PD 15.5 as the bhāva\'s own lord (R10 x = 9 Mars) and BPHS 34.2–7 against PD 15.5 as the lord of its 5th or 9th (R11 x = 7 Jupiter, SAN x = 12 Venus), disputed (ruling C54)', () => {
    // [id, reference, x, graha, its flags (rules, occupies, rulesDusthanaFromX), the published entries that place it,
    // the source §8.1 states: string 7 with `rules` (PD 15.1) or without it (BPHS 34.2–7)]
    const cases: [string, Reference, number, PlanetId, [boolean, boolean, number], string[], string][] = [
      // "Mars is in his own house" [P]: Scorpio's own lord in Scorpio, lord of Aries, the 6th from it
      ['DA1-P-R10', 'lagna', 9, 'Ma', [true, true, 6], ['9.lordSign', '9.lords.Ma.rules', '9.lords.Ma.occupies'], DUSTHANA_SOURCE.konaInBhava],
      // "Jupiter is exalted in the 7th" [P] from the Moon: in Cancer, lord of Sagittarius (the 6th) and Pisces (the 9th)
      ['DA1-P-R11', 'moon', 7, 'Ju', [false, true, 6], ['7.occupants', '7.lords.Ju.occupies'], KONA_LORD_SOURCE],
      // in Gemini, lord of Taurus (the 12th) and Libra (the 5th); Mars, lord of the 6th and the 11th, stays PD 15.5
      ['DA1-P-SAN', 'lagna', 12, 'Ve', [false, true, 12], [], KONA_LORD_SOURCE],
    ]
    expect(DUSTHANA_SOURCE.konaInBhava.startsWith('PD 15.1 against PD 15.5: ')).toBe(true)
    expect(KONA_LORD_SOURCE.startsWith('BPHS 34.2–7 against PD 15.5: ')).toBe(true)
    for (const [id, ref, x, g, flags, published, source] of cases) {
      const v = vector(id)
      expect(v.published, id).toEqual(expect.arrayContaining(published))
      const { chart, settings } = publishedChart(v.positionsFrom ?? '')
      const h = houseOf(bhavaLinksFrom(chart, ref, settings), x)
      const lord = h.lords[g]
      expect([lord?.rules, lord?.occupies, lord?.rulesDusthanaFromX], `${id} ${g}`).toEqual(flags)
      expect(lord?.reasons.find((r) => r.kind === 'dusthana'), `${id} ${g}`).toMatchObject({ source, qualifier: 'disputed' })
      if (id === 'DA1-P-SAN') expect(h.lords.Ma?.reasons.find((r) => r.kind === 'dusthana'), `${id} Ma`).toMatchObject({ source: DUSTHANA_SOURCE.inBhava, qualifier: null })
    }
  })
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

  it('DA1-D-01: the reason texts and sources equal §5 byte for byte, in §2.4 order, and §5\'s examples', () => {
    const v = vector('DA1-D-01')
    const t = bhavaLinks(req('reference', 'lagna'))
    const moon = bhavaLinks(req('reference', 'moon'))
    expectReasons(t, DEFAULT_CALC_SETTINGS, 'DA1-D-01 lagna', new Set())
    expectReasons(moon, DEFAULT_CALC_SETTINGS, 'DA1-D-01 moon', new Set())
    // a 6th lord that also rules a koṇa cites lordship alone, never BPHS 34.2–7's 6th lord (§10 Q3)
    expect(DUSTHANA_SOURCE.sixthKona).toBe(DUSTHANA_SOURCE.alone)
    expect(houseOf(t, 1).lords.Ju?.reasons.find((r) => r.kind === 'dusthana')?.source).not.toBe(DUSTHANA_SOURCE.sixth)
    const texts = t.houses.flatMap((h) => Object.values(h.lords).flatMap((l) => (l?.reasons ?? []).map((r) => r.text)))
    for (const s of v.reasonExamples?.['10'] ?? []) expect(texts, s).toContain(s)
    // no degree, strength or verdict in a text (§5)
    for (const s of texts) expect(s).not.toMatch(/°|harm|strong|weak|good|bad/)
    // ruling C75: no string value of either table spells duḥsthāna another way (none names it; `dusthana` is the
    // reason's kind). The guard tells the ruled form and Hindustan, in both scripts, from the other spellings, in NFC.
    for (const s of ['duḥsthāna', 'Duḥsthāna', 'the duḥsthānas', 'दुःस्थान', 'duḥsthāna'.normalize('NFD'), 'Hindustan', 'हिन्दुस्थान', 'हिंदुस्थान']) {
      expect(otherDuhsthana(s), s).toBe(false)
    }
    for (const s of [
      ...['dusthana', 'dusthāna', 'duhsthana', 'duḥsthana', 'dushthana', 'duṣṭhāna', 'duṣsthāna', 'duṣthāna', 'dushtana', 'dustana', 'dūsthāna', 'duḥsthāṇa'],
      ...['dushsthana', 'duḥ-sthāna', 'duh-sthana', 'dus-sthana', 'duḥ sthāna', 'dusthaana', 'duhsthaana'],
      'duṣṭhāna'.normalize('NFD'),
      'duḥ-sthāna'.normalize('NFD'),
      ...['दुस्थान', 'दुष्ठान', 'दुष्स्थान', 'दूस्थान', 'दुःष्ठान', 'दु:स्थान', 'दुः-स्थान', 'दुः स्थान'],
    ]) {
      expect(otherDuhsthana(s), s).toBe(true)
    }
    for (const table of [t, moon]) {
      const all = stringValues(table)
      // the walk reaches every string field: the table's source, `coLordVariant`, the matter-varga sources (x = 7 and
      // x = 10) and the reasons' texts and sources
      const mv = table.houses.flatMap((h) => (h.matterVarga === null ? [] : [h.matterVarga.source]))
      expect(mv, table.reference).toHaveLength(2)
      const reasons = table.houses.flatMap((h) => Object.values(h.lords).flatMap((l) => (l?.reasons ?? []).flatMap((r) => [r.text, r.source])))
      expect(all).toEqual(expect.arrayContaining([table.source, table.coLordVariant, ...mv, ...reasons]))
      for (const s of all) expect(otherDuhsthana(s), `${table.reference}: ${s}`).toBe(false)
    }
  })

  it('§5\'s `dusthana` examples (DA1-D-01; DA1-D-03 for steps 3 and 4): each step\'s source and the qualifier §5 states, every step covered', () => {
    // §5's examples, one or more per step. DA1-D-01, 'lagna': on x = 10 (Aries) Jupiter, in it, lord of the 12th
    // (Pisces) and of the 9th (Sagittarius) from it, BPHS 34.2–7 against PD 15.5 (C54); Mars, lord of Aries and of the 8th
    // from it, the koṇa exception; Mercury, lord of the 6th (Virgo) and the 3rd (Gemini) and in Leo, BPHS 34.2–7's 6th
    // lord. On x = 7 (Capricorn) the Sun as 8th lord its own exception, and Jupiter, lord of the 12th (Sagittarius) and
    // in Aries, lordship alone; on x = 2 (Leo) Jupiter, lord of the 8th and the 5th from it, the koṇa exception; on
    // x = 5 (Scorpio) Mars, lord of the 6th (Aries) and of Scorpio itself and in Leo, lordship alone (a 6th lord that
    // also rules a koṇa); on x = 1 (Cancer) Saturn, lord of the 8th (Aquarius) and of the 7th (Capricorn), in Scorpio,
    // BPHS 34.2–7's 8th lord, and Jupiter, lord of the 6th (Sagittarius) and of the 9th (Pisces) and in Aries, lordship
    // alone. DA1-D-03 (polar), 'lagna' x = 11 (Taurus) and 'moon' x = 3, the same bhāva: Venus, Taurus's own lord, in
    // Taurus and lord of the 6th (Libra), PD 15.1 against PD 15.5 (step 3); 'lagna' x = 9 (Pisces) and 'moon' x = 1:
    // Saturn, in Pisces, lord of the 12th (Aquarius) and of the 11th (Capricorn), so of no koṇa, PD 15.5 (step 4). A
    // step-3 row names string 7's form §5 states: with `rules` (the bhāva's own lord) or without it (ruling C54).
    const examples: [string, Reference, number, PlanetId, DusthanaBranch, Qualifier, ('with rules' | 'without rules')?][] = [
      ['reference', 'lagna', 10, 'Ju', 'konaInBhava', 'disputed', 'without rules'],
      ['reference', 'lagna', 10, 'Ma', 'kona', 'excepted'],
      ['reference', 'lagna', 10, 'Me', 'sixth', null],
      ['reference', 'lagna', 7, 'Su', 'sunOrMoon', 'excepted'],
      ['reference', 'lagna', 7, 'Ju', 'alone', 'disputed'],
      ['reference', 'lagna', 2, 'Ju', 'kona', 'excepted'],
      ['reference', 'lagna', 5, 'Ma', 'sixthKona', 'disputed'],
      ['reference', 'lagna', 1, 'Sa', 'eighth', null],
      ['reference', 'lagna', 1, 'Ju', 'sixthKona', 'disputed'],
      ['polar', 'lagna', 11, 'Ve', 'konaInBhava', 'disputed', 'with rules'],
      ['polar', 'moon', 3, 'Ve', 'konaInBhava', 'disputed', 'with rules'],
      ['polar', 'lagna', 9, 'Sa', 'inBhava', null],
      ['polar', 'moon', 1, 'Sa', 'inBhava', null],
    ]
    const tables = new Map<string, BhavaLinks>()
    for (const [key, ref, x, g, branch, q, form] of examples) {
      const t = tables.get(`${key} ${ref}`) ?? bhavaLinks(req(key, ref))
      tables.set(`${key} ${ref}`, t)
      const lord = houseOf(t, x).lords[g]
      const r = lord?.reasons.find((y) => y.kind === 'dusthana')
      const label = `${key} ${ref} x = ${x} ${g}`
      expect(form !== undefined, `${label}: a step-3 row names its form`).toBe(branch === 'konaInBhava')
      if (form !== undefined) expect(lord?.rules, `${label}: the entry's rules`).toBe(form === 'with rules')
      expect(r?.source, label).toBe(form === 'without rules' ? KONA_LORD_SOURCE : DUSTHANA_SOURCE[branch])
      expect(DUSTHANA_QUALIFIER[branch], `${label}: the step's qualifier`).toBe(q)
      expect(r?.qualifier, `${label} qualifier`).toBe(q)
    }
    expect(new Set(examples.map(([, , , , b]) => b)).size, 'every step has an example').toBe(DUSTHANA_STEPS.length)
    // §5's sentence 'In the examples above: on x = 10 Jupiter disputed, …; on DA1-D-03's x = 9 Saturn null.' states
    // the same qualifiers ('lagna' rows; the Sun is "the Sun")
    const stated = /In the examples above: ([^.]+)\./.exec(SPEC.replaceAll('\n', ' '))?.[1]
    const groups = new Map<string, string[]>()
    for (const [key, ref, x, g, , q] of examples) {
      if (ref !== 'lagna') continue
      const head = `on ${key === 'polar' ? "DA1-D-03's " : ''}x = ${x}`
      groups.set(head, [...(groups.get(head) ?? []), `${g === 'Su' ? 'the Sun' : NAMES[g]} ${q ?? 'null'}`])
    }
    expect(stated).toBe([...groups].map(([head, items]) => `${head} ${items.join(', ')}`).join('; '))
  })

  it('every row of the §8.1 and §8.2 vectors, both references: every reason kind occurs, each equal to §5', () => {
    const seen = new Set<string>()
    for (const id of ['DA1-P-R20', 'DA1-P-SAN', 'DA1-P-R10', 'DA1-P-R11']) {
      const v = vector(id)
      const { chart, settings } = publishedChart(v.positionsFrom ?? '')
      for (const ref of ['lagna', 'moon'] as const) expectReasons(bhavaLinksFrom(chart, ref, settings), settings, `${id} ${ref}`, seen)
    }
    for (const key of ['reference', 'secondChart', 'polar']) {
      for (const ref of ['lagna', 'moon'] as const) expectReasons(bhavaLinks(req(key, ref)), DEFAULT_CALC_SETTINGS, `${key} ${ref}`, seen)
    }
    // DA1-P-R10 x = 9 holds Rāhu's aspects and Ketu's nodeWithLord; DA1-D-02 'moon' x = 10 Ketu's aspects
    expect([...seen].sort()).toEqual([...EVERY_KIND].sort())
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
    if (v.chart === undefined || v.byReference?.lagna === undefined || v.byReference.moon === undefined) throw new Error('DA1-D-03: incomplete')
    const lagna = bhavaLinks(req(v.chart, 'lagna'))
    for (const [x, row] of Object.entries(v.byReference.lagna)) expectRow(lagna, x, row, `${v.id} lagna`)
    const moon = bhavaLinks(req(v.chart, 'moon'))
    for (const [x, row] of Object.entries(v.byReference.moon)) expectRow(moon, x, row, `${v.id} moon`)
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

  it('the reason texts and sources equal §5 on every row of the 50 charts, both references, every kind occurring', () => {
    const seen = new Set<string>()
    charts.forEach((c, i) => {
      for (const ref of ['lagna', 'moon'] as const) expectReasons(bhavaLinksFrom(c, ref, DEFAULT_CALC_SETTINGS), DEFAULT_CALC_SETTINGS, `chart ${i} ${ref}`, seen)
    })
    expect([...seen].sort()).toEqual([...EVERY_KIND].sort())
  })

  it('the `dusthana` reason cites §5\'s first step that applies: BPHS 34\'s 8th-lord exceptions, PD 15.1 against PD 15.5 (its own lord) or BPHS 34.2–7 against PD 15.5 (the lord of its 5th or 9th) for a 6th or 12th lord in the bhāva that also rules its 1st, 5th or 9th, PD 15.5 when the graha occupies the bhāva and rules no koṇa from it, lordship alone for a 6th lord that also rules a koṇa, BPHS 34.2–7\'s 6th and 8th lords, lordship alone for the 12th (§10 Q3; 50 seeded charts); its qualifier marks the exceptions and the disputes (ruling C5)', () => {
    const seen: Record<DusthanaBranch | 'exceptionInBhava' | 'ownEighthInBhava' | 'ownLordInBhava' | 'sixthKonaInBhava' | 'twelfthKonaInBhava' | 'sixthInBhava' | 'eighthInBhava' | 'twelfthInBhava', number> = {
      sunOrMoon: 0,
      kona: 0,
      konaInBhava: 0,
      inBhava: 0,
      sixthKona: 0,
      sixth: 0,
      eighth: 0,
      alone: 0,
      exceptionInBhava: 0,
      ownEighthInBhava: 0,
      ownLordInBhava: 0,
      sixthKonaInBhava: 0,
      twelfthKonaInBhava: 0,
      sixthInBhava: 0,
      eighthInBhava: 0,
      twelfthInBhava: 0,
    }
    const qualifiers = new Map<Qualifier, number>()
    for (const c of charts) {
      for (const ref of ['lagna', 'moon'] as const) {
        for (const h of bhavaLinksFrom(c, ref, DEFAULT_CALC_SETTINGS).houses) {
          for (const [g, l] of Object.entries(h.lords) as [PlanetId, BhavaLinkLord][]) {
            // only the `dusthana` reason has a qualifier (ruling C5)
            for (const r of l.reasons) expect('qualifier' in r, `${g} on ${h.x} ${r.kind}`).toBe(r.kind === 'dusthana')
            const r = l.reasons.find((x) => x.kind === 'dusthana')
            const k = l.rulesDusthanaFromX
            if (r === undefined || k === null) continue
            const branch = dusthanaBranchOf(g, k, h.sign, l.occupies)
            expect(r.source, `${g} on ${h.x}`).toBe(sourceOf(branch, l.rules))
            const excepted = branch === 'sunOrMoon' || branch === 'kona'
            // §5 step 3: a 6th or 12th lord in the bhāva (`occupies`) that also rules its 1st, 5th or 9th (the lord table);
            // string 7 names PD 15.1 for the bhāva's own lord and BPHS 34.2–7 for the lord of its 5th or 9th (C54)
            const konaInBhava = (k === 6 || k === 12) && l.occupies && rulesKona(g, h.sign)
            const ownLord = LORD[h.sign] === g
            expect(l.rules, `${g} on ${h.x}`).toBe(ownLord)
            expect(branch === 'konaInBhava', `${g} on ${h.x}`).toBe(konaInBhava)
            expect(r.source.startsWith('PD 15.1 against PD 15.5'), `${g} on ${h.x}`).toBe(konaInBhava && ownLord)
            expect(r.source.startsWith('BPHS 34.2–7 against PD 15.5'), `${g} on ${h.x}`).toBe(konaInBhava && !ownLord)
            expect(r.source.startsWith('PD 15.5'), `${g} on ${h.x}`).toBe(l.occupies && !excepted && !konaInBhava)
            // §5: 'excepted' exactly with an 8th-lord exception, 'disputed' exactly with string 7 (PD 15.1 or BPHS
            // 34.2–7 against PD 15.5) or lordship alone, else null
            const lordshipAlone = branch === 'sixthKona' || branch === 'alone'
            expect(r.qualifier, `${g} on ${h.x} qualifier`).toBe(excepted ? 'excepted' : konaInBhava || lordshipAlone ? 'disputed' : null)
            expect(r.source.startsWith('lordship alone'), `${g} on ${h.x}`).toBe(lordshipAlone)
            qualifiers.set(r.qualifier, (qualifiers.get(r.qualifier) ?? 0) + 1)
            // BPHS 34.2–7 is cited for a 6th lord that rules no koṇa and for an 8th lord, lordship alone for a 6th lord
            // that rules a koṇa and for the 12th
            if (branch === 'sixth') expect([k, rulesKona(g, h.sign)], `${g} on ${h.x}`).toEqual([6, false])
            if (branch === 'sixthKona') expect([k, rulesKona(g, h.sign)], `${g} on ${h.x}`).toEqual([6, true])
            if (branch === 'eighth') expect([3, 7, 11].some((j) => LORD[(h.sign + j - 1) % 12] === g), `${g} on ${h.x}`).toBe(true)
            if (branch === 'alone') expect(k).toBe(12)
            if (branch === 'inBhava') expect([l.occupies, rulesKona(g, h.sign)], `${g} on ${h.x}`).toEqual([true, false])
            seen[branch]++
            if (excepted && l.occupies) seen.exceptionInBhava++
            // the 8th-lord twins of step 3 (an 8th lord that rules a koṇa, Mars in Ar, Venus in Li as the own lord) stay
            // step 2's exception
            if (k === 8 && l.rules && l.occupies) {
              expect(branch, `${g} on ${h.x}`).toBe('kona')
              seen.ownEighthInBhava++
            }
            // step 3 as the bhāva's own lord, and as the lord of its 5th or 9th, both as a 6th and as a 12th lord
            if (konaInBhava && l.rules) seen.ownLordInBhava++
            if (konaInBhava && !l.rules) seen[k === 6 ? 'sixthKonaInBhava' : 'twelfthKonaInBhava']++
            // step 4 (PD 15.5) with a 6th, an 8th and a 12th lord
            if (branch === 'inBhava') seen[k === 6 ? 'sixthInBhava' : k === 8 ? 'eighthInBhava' : 'twelfthInBhava']++
          }
        }
      }
    }
    // every step occurs; an 8th lord's exception takes precedence over PD 15.5 where the graha also occupies the bhāva
    // (the bhāva's own lord too), and string 7 (PD 15.1 or BPHS 34.2–7 against PD 15.5) over PD 15.5 for a 6th or 12th
    // lord that also rules a koṇa from the bhāva
    for (const [branch, n] of Object.entries(seen)) expect(n, branch).toBeGreaterThan(0)
    // all three qualifiers occur
    expect(new Set(qualifiers.keys())).toEqual(new Set<Qualifier>(['excepted', 'disputed', null]))
  })

  it('every 8th lord from a sign that is neither the Sun nor the Moon also rules the 1st, 5th or 9th or the 3rd, 7th or 11th from it (§5, all 12 signs)', () => {
    const byClass = { luminary: [] as number[], kona: [] as number[], harmful: [] as number[] }
    for (let s = 0; s < 12; s++) {
      const g = LORD[(s + 7) % 12] as PlanetId
      if (g === 'Su' || g === 'Mo') {
        byClass.luminary.push(s)
        continue
      }
      // the lord's other sign, counted from s (each of Ma, Me, Ju, Ve and Sa rules exactly two signs)
      const others = LORD.flatMap((lord, o) => (lord === g && o !== (s + 7) % 12 ? [((o - s + 12) % 12) + 1] : []))
      expect(others, `sign ${s}`).toHaveLength(1)
      const j = others[0] as number
      if ([1, 5, 9].includes(j)) byClass.kona.push(s)
      else {
        expect([3, 7, 11], `sign ${s}`).toContain(j)
        byClass.harmful.push(s)
      }
    }
    // §5's table: Sg and Cp; Ar, Ge, Le, Li, Aq; Ta, Cn, Vi, Sc, Pi
    expect(byClass).toEqual({ luminary: [8, 9], kona: [0, 2, 4, 6, 10], harmful: [1, 3, 5, 7, 11] })
  })

  it('the 6th lord from a sign also rules the 1st, 5th or 9th from it exactly for Ta, Cn, Vi, Sc and Cp (§5 step 5, all 12 signs)', () => {
    const konaOf: Record<number, number> = {}
    for (let s = 0; s < 12; s++) {
      const g = LORD[(s + 5) % 12] as PlanetId
      if (!rulesKona(g, s)) continue
      konaOf[s] = [1, 5, 9].find((j) => LORD[(s + j - 1) % 12] === g) ?? 0
    }
    // §5: Venus and the 1st for Ta, Jupiter and the 9th for Cn, Saturn and the 5th for Vi, Mars and the 1st for Sc,
    // Mercury and the 9th for Cp
    expect(konaOf).toEqual({ 1: 1, 3: 9, 5: 5, 7: 1, 9: 9 })
    expect([1, 3, 5, 7, 9].map((s) => LORD[(s + 5) % 12])).toEqual(['Ve', 'Ju', 'Sa', 'Ma', 'Me'])
  })

  it('the bhāva\'s own lord also rules the 6th or the 12th from it exactly for Ta, Sc and Aq, and the 8th exactly for Ar and Li (§5 step 3, all 12 signs)', () => {
    const own: Record<number, number> = {}
    for (let s = 0; s < 12; s++) {
      const g = LORD[s]
      const k = [6, 8, 12].find((n) => LORD[(s + n - 1) % 12] === g)
      if (k !== undefined) own[s] = k
    }
    // §5: Venus (Ta and Li, the 6th) for Ta, Mars (Sc and Ar, the 6th) for Sc, Saturn (Aq and Cp, the 12th) for Aq; the
    // 8th for Ar (Mars) and Li (Venus), step 2's exception
    expect(own).toEqual({ 0: 8, 1: 6, 6: 8, 7: 6, 10: 12 })
  })

  it('a 6th or 12th lord from a sign also rules the 1st, 5th or 9th from it for every sign but Le and Pi, one graha each (§5 step 3, all 12 signs)', () => {
    const step3: Record<number, string> = {}
    for (let s = 0; s < 12; s++) {
      const lords = [6, 12].flatMap((k) => {
        const g = LORD[(s + k - 1) % 12] as PlanetId
        return rulesKona(g, s) ? [`${g} ${k}`] : []
      })
      expect(lords.length, `sign ${s}`).toBeLessThanOrEqual(1)
      if (lords[0] !== undefined) step3[s] = lords[0]
    }
    // §5: the own lord Venus for Ta, Mars for Sc, Saturn for Aq; the lord of the 5th or 9th Jupiter for Ar and Cn, Venus
    // for Ge, Saturn for Vi, Mercury for Li and Cp, Mars for Sg; none for Le (4) and Pi (11)
    expect(step3).toEqual({ 0: 'Ju 12', 1: 'Ve 6', 2: 'Ve 12', 3: 'Ju 6', 5: 'Sa 6', 6: 'Me 12', 7: 'Ma 6', 8: 'Ma 12', 9: 'Me 6', 10: 'Sa 12' })
  })

  it('a \'disputed\' reason never has k = 8; it cites string 7 exactly when its graha occupies the bhāva, PD 15.1 against PD 15.5 for the bhāva\'s own lord and BPHS 34.2–7 against PD 15.5 for the lord of its 5th or 9th, and lordship alone exactly when it does not (§5, rulings C31 and C54; the engine on all 12 bhāva signs × the seven grahas × in the bhāva or not)', () => {
    // one seeded chart with graha g moved to each sign in turn: its 12 rows cover every bhāva sign, g in the bhāva on
    // one row and outside it on the other eleven (the `dusthana` reason reads g's sign and the bhāva's, §5)
    const base = charts[0]
    if (base === undefined) throw new Error('no seeded chart')
    const covered = new Set<string>()
    const disputed = { inBhava: new Set<string>(), sixthOutside: new Set<string>(), twelfthOutside: new Set<string>() }
    // step 3's lords by the book their source sets against PD 15.5 (string 7's two forms, ruling C54)
    const byBook = { 'PD 15.1': new Set<string>(), 'BPHS 34.2–7': new Set<string>() }
    for (const g of PLANET_IDS.slice(0, 7)) {
      for (let s = 0; s < 12; s++) {
        const chart: ChartResult = { ...base, bodies: { ...base.bodies, [g]: { ...base.bodies[g], sign: s } } }
        for (const h of bhavaLinksFrom(chart, 'lagna', DEFAULT_CALC_SETTINGS).houses) {
          const l = h.lords[g]
          const k = l?.rulesDusthanaFromX ?? null
          if (l === undefined || k === null) continue
          const label = `${g} in ${SIGN_ABBR[s]}, bhāva ${SIGN_ABBR[h.sign]}`
          expect(l.occupies, label).toBe(s === h.sign)
          covered.add(`${h.sign} ${g} ${l.occupies}`)
          const r = l.reasons.find((x) => x.kind === 'dusthana')
          if (r?.qualifier !== 'disputed') continue
          expect(k, label).not.toBe(8)
          expect(r.source, label).toBe(l.occupies ? sourceOf('konaInBhava', l.rules) : DUSTHANA_SOURCE.alone)
          disputed[l.occupies ? 'inBhava' : k === 6 ? 'sixthOutside' : 'twelfthOutside'].add(`${SIGN_ABBR[h.sign]} ${g} ${k}`)
          if (l.occupies) {
            const book = r.source.startsWith('PD 15.1 against PD 15.5: ') ? 'PD 15.1' : r.source.startsWith('BPHS 34.2–7 against PD 15.5: ') ? 'BPHS 34.2–7' : null
            if (book === null) throw new Error(`${label}: step 3 cites ${r.source}`)
            byBook[book].add(`${SIGN_ABBR[h.sign]} ${g} ${k}`)
          }
        }
      }
    }
    // every (bhāva sign, its 6th, 8th or 12th lord, in the bhāva or not): 12 × 3 × 2
    expect(covered.size).toBe(72)
    // §5 step 3's ten signs, one graha each; step 5's five; step 8 for every sign's 12th lord
    expect([...disputed.inBhava].sort()).toEqual(['Ar Ju 12', 'Ta Ve 6', 'Ge Ve 12', 'Cn Ju 6', 'Vi Sa 6', 'Li Me 12', 'Sc Ma 6', 'Sg Ma 12', 'Cp Me 6', 'Aq Sa 12'].sort())
    // §5 (C54): PD 15.1 names the bhāva's own lord (Ta, Sc, Aq); BPHS 34.2–7 the lord of its 5th or 9th (the other seven)
    expect([...byBook['PD 15.1']].sort()).toEqual(['Ta Ve 6', 'Sc Ma 6', 'Aq Sa 12'].sort())
    expect([...byBook['BPHS 34.2–7']].sort()).toEqual(['Ar Ju 12', 'Ge Ve 12', 'Cn Ju 6', 'Vi Sa 6', 'Li Me 12', 'Sg Ma 12', 'Cp Me 6'].sort())
    expect([...disputed.sixthOutside].sort()).toEqual(['Ta Ve 6', 'Cn Ju 6', 'Vi Sa 6', 'Sc Ma 6', 'Cp Me 6'].sort())
    expect([...disputed.twelfthOutside].sort()).toEqual(SIGN_ABBR.map((a, s) => `${a} ${LORD[(s + 11) % 12]} 12`).sort())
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
