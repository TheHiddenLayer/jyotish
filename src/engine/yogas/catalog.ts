/**
 * The yoga catalog `core@1` (docs/spec/yogas.md §3.2–§3.16), exactly as plan E10 item 3 lists it. W1 owner E10b.
 * Nabhāsa yogas are deferred (`core@2`): no ids or stubs exist for them here. Additions need a spec change first.
 *
 * Each entry turns the chart's facts into its instances (a single-instance yoga always has one; pair yogas one per
 * candidate pair or exchange; neecha-bhanga one per debilitated graha) and gives each instance its rule, its listed
 * cancellations and its participant terms, all as DSL data (dsl.ts). Entries are in the item order of yogas §5.1.
 */
import type { PlanetId, SevenPlanetId, YogaSettings } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { EXALTATION } from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'
import { signLord } from '../dignity'
import {
  all,
  any,
  aspects,
  beneficsAspecting,
  beneficsConjunct,
  combust,
  cond,
  conjunct,
  dignityIn,
  empty,
  emptyKendra,
  exchange,
  hemmed,
  housesRuled,
  inHouseFrom,
  lordOf,
  mutualAspects,
  natureIs,
  not,
  occupied,
  occupiedKendra,
  onlyNature,
  type FlagTerm,
  type ParticipantTerm,
  type Rule,
} from './dsl'
import {
  DUSTHANA,
  isExchange,
  KENDRA,
  lordOfHouse,
  TRIKONA,
  type YogaFacts,
} from './facts'

/** The only catalog (yogas §3.2). */
export const CATALOG = 'core@1' as const

/** A listed cancellation (yogas §3.0): never changes `present`. */
export interface CancellationRule {
  ruleId: string
  rule: Rule
}

/** The two house sets (P, Q) whose lords a Rāja or Dhana pair joins, counted from the Lagna (yogas §3.12–3.13). */
export type PairSets = readonly [readonly number[], readonly number[]]

/** One instance of a catalog yoga, before evaluation. */
export interface YogaInstance {
  key: string
  id: string
  ruleVariant: string
  minor: boolean
  source: { text: string; ref: string }
  rule: Rule
  cancellations: readonly CancellationRule[]
  participants: readonly ParticipantTerm[]
  /** yogas §5.4: `unverified:<component>` markers, read from the evaluated conditions. */
  flags: readonly FlagTerm[]
  /** Rāja and Dhana only: the sets the pair joins, read by the refs of its lordship conditions (IR-YO §2.3). */
  pairSets?: PairSets
}

/** A catalog entry: its ids (for documentation and tests) and its instances in a chart. */
export interface CatalogEntry {
  ids: readonly string[]
  instances(facts: YogaFacts, settings: Pick<YogaSettings, 'gajakesari' | 'kemadruma'>): YogaInstance[]
}

const BPHS = 'BPHS'
const PD = 'Phaladeepika'
const RAMAN = 'Three Hundred Important Combinations'
const BJ = 'Brihat Jataka'

/** A single-instance yoga: key = id (yogas §5.2), not minor unless stated. */
function single(
  id: string,
  ruleVariant: string,
  source: { text: string; ref: string },
  rule: Rule,
  participants: readonly ParticipantTerm[],
  extra: { minor?: boolean; cancellations?: readonly CancellationRule[] } = {},
): YogaInstance {
  return { key: id, id, ruleVariant, minor: extra.minor ?? false, source, rule, cancellations: extra.cancellations ?? [], participants, flags: [] }
}

const g = (graha: PlanetId, opts: { ifPass?: string; ifFail?: string } = {}): ParticipantTerm => ({ graha, ...opts })
const membersOf = (id: string): ParticipantTerm => ({ membersOf: id })

// ---------------------------------------------------------------------------------------------------
// §3.3 Pañca Mahāpuruṣa
// ---------------------------------------------------------------------------------------------------

/** yogas §3.3: the five grahas and their yogas, in catalog order. */
export const MAHAPURUSHA: readonly (readonly [SevenPlanetId, string])[] = [
  ['Ma', 'mahapurusha.ruchaka'],
  ['Me', 'mahapurusha.bhadra'],
  ['Ju', 'mahapurusha.hamsa'],
  ['Ve', 'mahapurusha.malavya'],
  ['Sa', 'mahapurusha.sasa'],
]

const mahapurusha: CatalogEntry = {
  ids: MAHAPURUSHA.map(([, id]) => id),
  instances: () =>
    MAHAPURUSHA.map(([x, id]) =>
      single(
        id,
        'bphs-75.1',
        { text: BPHS, ref: '75.1-2' },
        all(
          any('dignity', cond('dignity', dignityIn(x, 'D1', ['exalted', 'moolatrikona', 'own']))),
          any('kendra', cond('kendraFromLagna', inHouseFrom(x, 'La', KENDRA))),
        ),
        [g(x)],
      ),
    ),
}

// ---------------------------------------------------------------------------------------------------
// §3.4 Gajakesari
// ---------------------------------------------------------------------------------------------------

const gajakesari: CatalogEntry = {
  ids: ['gajakesari'],
  instances: (_facts, s) => {
    if (s.gajakesari === 'moon-kendra') {
      return [
        single(
          'gajakesari',
          'moon-kendra',
          { text: RAMAN, ref: 'yoga 1' },
          all(any('kendra', cond('kendraFromMoon', inHouseFrom('Ju', 'Mo', KENDRA)))),
          [g('Mo'), g('Ju')],
        ),
      ]
    }
    return [
      single(
        'gajakesari',
        'bphs-36.3',
        { text: BPHS, ref: '36.3-4' },
        all(
          any('kendra', cond('kendraFromLagna', inHouseFrom('Ju', 'La', KENDRA)), cond('kendraFromMoon', inHouseFrom('Ju', 'Mo', KENDRA))),
          any('benefic', cond('beneficConjunct', beneficsConjunct('Ju')), cond('beneficAspect', beneficsAspecting('Ju'))),
          any('notDebilitated', cond('notDebilitated', not(dignityIn('Ju', 'D1', ['debilitated'])))),
          any('notCombust', cond('notCombust', not(combust('Ju')))),
          any('notEnemySign', cond('notEnemySign', not(dignityIn('Ju', 'D1', ['enemy', 'greatEnemy'])))),
        ),
        [g('Ju'), g('Mo', { ifPass: 'kendraFromMoon' }), membersOf('beneficConjunct'), membersOf('beneficAspect')],
      ),
    ]
  },
}

// ---------------------------------------------------------------------------------------------------
// §3.5 Sunaphā, Anaphā, Durudharā; §3.7 Veśi, Vāśi, Ubhayacarī (mutually exclusive by construction)
// ---------------------------------------------------------------------------------------------------

function flankingYogas(ref: 'Mo' | 'Su', ids: readonly [string, string, string], ruleVariant: string, sourceRef: string): YogaInstance[] {
  const src = { text: BPHS, ref: sourceRef }
  const [second, twelfth, both] = ids
  return [
    single(second, ruleVariant, src, all(any('second', cond('second', occupied(2, ref, 'TARA'))), any('twelfth', cond('twelfthEmpty', empty(12, ref, 'TARA')))), [g(ref), membersOf('second')]),
    single(twelfth, ruleVariant, src, all(any('twelfth', cond('twelfth', occupied(12, ref, 'TARA'))), any('second', cond('secondEmpty', empty(2, ref, 'TARA')))), [g(ref), membersOf('twelfth')]),
    single(both, ruleVariant, src, hemmed(ref, 'TARA'), [g(ref), membersOf('second'), membersOf('twelfth')]),
  ]
}

const moonFlanks: CatalogEntry = {
  ids: ['sunapha', 'anapha', 'durudhara'],
  instances: () => flankingYogas('Mo', ['sunapha', 'anapha', 'durudhara'], 'bphs-37.7', '37.7-10'),
}

// ---------------------------------------------------------------------------------------------------
// §3.6 Kemadruma
// ---------------------------------------------------------------------------------------------------

/** yogas §3.6 cancellations, both variants, in this order; each one condition whose group is its id. */
const KEMADRUMA_CANCELLATIONS: readonly CancellationRule[] = [
  { ruleId: 'kemadruma.cancel.moonConjunct', rule: all(any('moonConjunct', cond('moonConjunct', occupied(1, 'Mo', 'TARA')))) },
  { ruleId: 'kemadruma.cancel.kendraFromLagna', rule: all(any('kendraFromLagna', cond('kendraFromLagna', occupiedKendra('La', 'TARA')))) },
  { ruleId: 'kemadruma.cancel.kendraFromMoon', rule: all(any('kendraFromMoon', cond('kendraFromMoon', occupiedKendra('Mo', 'TARA')))) },
]

const kemadruma: CatalogEntry = {
  ids: ['kemadruma'],
  instances: (_facts, s) => {
    const second = any('second', cond('secondEmpty', empty(2, 'Mo', 'TARA')))
    const twelfth = any('twelfth', cond('twelfthEmpty', empty(12, 'Mo', 'TARA')))
    if (s.kemadruma === 'bj-13.3') {
      return [single('kemadruma', 'bj-13.3', { text: BJ, ref: '13.3' }, all(second, twelfth), [g('Mo')], { cancellations: KEMADRUMA_CANCELLATIONS })]
    }
    return [
      single(
        'kemadruma',
        'bphs-37.11',
        { text: BPHS, ref: '37.11-13' },
        all(
          any('moonSign', cond('moonSignEmpty', empty(1, 'Mo', 'TARA'))),
          second,
          twelfth,
          any('kendraLagna', cond('kendraFromLagnaEmpty', emptyKendra('La', 'SEVEN_NOT_MO'))),
        ),
        [g('Mo')],
        { cancellations: KEMADRUMA_CANCELLATIONS },
      ),
    ]
  },
}

const sunFlanks: CatalogEntry = {
  ids: ['vesi', 'vasi', 'ubhayachari'],
  instances: () => flankingYogas('Su', ['vesi', 'vasi', 'ubhayachari'], 'bphs-38.1', '38.1-4'),
}

// ---------------------------------------------------------------------------------------------------
// §3.8 Adhi, §3.9 Amala, §3.10 Śakaṭa, §3.11 Chandra-Maṅgala and Budhāditya
// ---------------------------------------------------------------------------------------------------

const SIX_SEVEN_EIGHT = [6, 7, 8]

const adhi: CatalogEntry = {
  ids: ['adhi'],
  instances: () => [
    single(
      'adhi',
      'adhi.all-benefics-in-6-7-8',
      { text: BPHS, ref: '37.5' },
      all(
        any('Ju', cond('jupiter', inHouseFrom('Ju', 'Mo', SIX_SEVEN_EIGHT))),
        any('Ve', cond('venus', inHouseFrom('Ve', 'Mo', SIX_SEVEN_EIGHT))),
        // ORC-B1: a malefic Mercury is not a benefic, so it is not required
        any('Me', cond('mercuryMalefic', natureIs('Me', 'malefic')), cond('mercury', inHouseFrom('Me', 'Mo', SIX_SEVEN_EIGHT))),
      ),
      [g('Mo'), g('Ju'), g('Ve'), g('Me', { ifFail: 'mercuryMalefic' })],
    ),
  ],
}

const amala: CatalogEntry = {
  ids: ['amala'],
  instances: () => [
    single(
      'amala',
      'bphs-36.5',
      { text: BPHS, ref: '36.5-6' },
      all(any('tenth', cond('tenthFromLagna', onlyNature(10, 'La', 'ALL', 'benefic')), cond('tenthFromMoon', onlyNature(10, 'Mo', 'ALL', 'benefic')))),
      [membersOf('tenthFromLagna'), membersOf('tenthFromMoon')],
    ),
  ],
}

const sakata: CatalogEntry = {
  ids: ['sakata'],
  instances: () => [
    single(
      'sakata',
      'pd-6.14',
      { text: PD, ref: '6.14' },
      all(any('moonFromJupiter', cond('moonFromJupiter', inHouseFrom('Mo', 'Ju', [6, 8, 12])))),
      [g('Mo'), g('Ju')],
      {
        cancellations: [
          { ruleId: 'sakata.cancel.moonKendraFromLagna', rule: all(any('moonKendraFromLagna', cond('moonKendraFromLagna', inHouseFrom('Mo', 'La', KENDRA)))) },
        ],
      },
    ),
  ],
}

const chandraMangala: CatalogEntry = {
  ids: ['chandraMangala'],
  instances: () => [single('chandraMangala', 'raman-6', { text: RAMAN, ref: 'yoga 6' }, all(any('conjunct', cond('conjunct', conjunct('Mo', 'Ma')))), [g('Mo'), g('Ma')])],
}

const budhaditya: CatalogEntry = {
  ids: ['budhaditya'],
  instances: () => [
    single('budhaditya', 'raman-24', { text: RAMAN, ref: 'yoga 24' }, all(any('conjunct', cond('conjunct', conjunct('Su', 'Me')))), [g('Su'), g('Me')], { minor: true }),
  ],
}

// ---------------------------------------------------------------------------------------------------
// §3.12 Rāja, §3.13 Dhana: candidate pairs of lords
// ---------------------------------------------------------------------------------------------------

/**
 * Unordered pairs {A, B} of distinct grahas of SEVEN, A before B in CANON, with one in `left` and the other in
 * `right` (yogas §3.12–3.13). A graha in both sets is never paired with itself.
 */
export function lordPairs(left: ReadonlySet<PlanetId>, right: ReadonlySet<PlanetId>): [SevenPlanetId, SevenPlanetId][] {
  const out: [SevenPlanetId, SevenPlanetId][] = []
  SEVEN_PLANET_IDS.forEach((a, i) => {
    for (const b of SEVEN_PLANET_IDS.slice(i + 1)) {
      if ((left.has(a) && right.has(b)) || (right.has(a) && left.has(b))) out.push([a, b])
    }
  })
  return out
}

function lordsOf(facts: YogaFacts, houses: readonly number[]): Set<PlanetId> {
  return new Set(houses.map((h) => lordOfHouse(facts, h)))
}

/** The five association conditions of yogas §3.12 for the pair (A, B). */
function associationRule(a: SevenPlanetId, b: SevenPlanetId): Rule {
  return all(
    any('lordshipA', cond('lordshipA', housesRuled(a))),
    any('lordshipB', cond('lordshipB', housesRuled(b))),
    any('association', cond('conjunct', conjunct(a, b)), cond('mutualAspect', mutualAspects(a, b)), cond('exchange', exchange(a, b))),
  )
}

interface PairOptions {
  ruleVariant: string
  source: { text: string; ref: string }
  flags: readonly FlagTerm[]
  sets: PairSets
}

/** yogas §3.12: a kendra lord and a trikona lord. */
const RAJA_SETS: PairSets = [KENDRA, TRIKONA]
/** yogas §3.13: a lord of the 2nd or 11th and a lord of the 1st, 5th or 9th. */
const DHANA_SETS: PairSets = [[2, 11], [1, 5, 9]]

/** yogas §3.12, §3.13: one item per candidate pair of lords of the two sets, with the association rule and no cancellation. */
function pairInstances(prefix: 'raja' | 'dhana', facts: YogaFacts, o: PairOptions): YogaInstance[] {
  const [left, right] = o.sets
  return lordPairs(lordsOf(facts, left), lordsOf(facts, right)).map(([a, b]) => ({
    key: `${prefix}:${a}-${b}`,
    id: prefix,
    ruleVariant: o.ruleVariant,
    minor: false,
    source: o.source,
    rule: associationRule(a, b),
    cancellations: [],
    participants: [g(a), g(b)],
    flags: o.flags,
    pairSets: o.sets,
  }))
}

/**
 * yogas §3.12, §11 Q1: a kendra lord and a trikona lord in association (conjunction, mutual full aspect or exchange)
 * in any house, with no cancellation (BPHS 41.28 with Santhanam's notes; BPHS 39.37; PVR §11.7.1; RAMAN-300 Charts
 * 67, 68). The narrower BPHS 34.11–12 (the joining only in an angle or a trine) is a recorded reading, not applied.
 */
const raja: CatalogEntry = {
  ids: ['raja'],
  instances: (facts) => pairInstances('raja', facts, { ruleVariant: 'kt-association', source: { text: BPHS, ref: '41.28' }, flags: [], sets: RAJA_SETS }),
}

/**
 * yogas §3.13: the pair table is a project rule (UNVERIFIED as a classical verse, §11 Q2). `source` names it so, with
 * the verse that supports it in part, and every item carries the §5.4 flag.
 */
const dhana: CatalogEntry = {
  ids: ['dhana'],
  instances: (facts) =>
    pairInstances('dhana', facts, {
      ruleVariant: 'dhana.2-11x1-5-9',
      source: { text: 'core@1 pair table', ref: 'cf. BPHS 41.16' },
      flags: [{ flag: 'unverified:yogas.dhana.pairTable' }],
      sets: DHANA_SETS,
    }),
}

// ---------------------------------------------------------------------------------------------------
// §3.14 Viparīta
// ---------------------------------------------------------------------------------------------------

/** yogas §3.14: the duḥsthāna whose lord forms each yoga. */
export const VIPARITA: readonly (readonly [number, string])[] = [
  [6, 'viparita.harsha'],
  [8, 'viparita.sarala'],
  [12, 'viparita.vimala'],
]

const viparita: CatalogEntry = {
  ids: VIPARITA.map(([, id]) => id),
  instances: (facts) =>
    VIPARITA.map(([h, id]) => {
      const lord = lordOfHouse(facts, h)
      return single(
        id,
        'pd-6.57',
        // yogas §3.14, §11 Q18: the lord clause of PD 6.57 only
        { text: PD, ref: '6.57 (first clause)' },
        all(any('lord', cond('lord', lordOf(h))), any('dusthana', cond('lordInDusthana', inHouseFrom(lord, 'La', DUSTHANA)))),
        [g(lord)],
      )
    }),
}

// ---------------------------------------------------------------------------------------------------
// §3.15 Neecha-bhanga
// ---------------------------------------------------------------------------------------------------

/** yogas §1.2: D (dispositor in the debilitation sign), E (lord of the exaltation sign), X (graha exalted there). */
export interface NeechaLords {
  D: SevenPlanetId
  E: SevenPlanetId
  X: SevenPlanetId | null
}

/** yogas §1.2 table, from the exaltation table (jaimini-misc §2.1) and the single sign lords (§1). */
export function neechaLords(p: SevenPlanetId): NeechaLords {
  const debil = EXALTATION[p].debilSign
  return {
    D: signLord(debil),
    E: signLord(EXALTATION[p].sign),
    X: SEVEN_PLANET_IDS.find((q) => EXALTATION[q].sign === debil) ?? null,
  }
}

const neechabhanga: CatalogEntry = {
  ids: ['neechabhanga'],
  instances: (facts) =>
    SEVEN_PLANET_IDS.filter((p) => facts.dignity[p] === 'debilitated').map((p) => {
      const { D, E, X } = neechaLords(p)
      const participants: ParticipantTerm[] = [
        g(p),
        g(D, { ifPass: 'a.lagna' }),
        g(D, { ifPass: 'a.moon' }),
        g(E, { ifPass: 'b.lagna' }),
        g(E, { ifPass: 'b.moon' }),
        ...(X === null ? [] : [g(X, { ifPass: 'c.lagna' }), g(X, { ifPass: 'c.moon' })]),
        g(D, { ifPass: 'd' }),
        g(D, { ifPass: 'f' }),
      ]
      return {
        key: `neechabhanga:${p}`,
        id: 'neechabhanga',
        ruleVariant: 'nb.a-f',
        minor: false,
        // yogas §3.15, §11 Q19: PD 7.27 (D and E in mutual kendras) is not implemented; 7.29 restates 7.26
        source: { text: PD, ref: '7.26, 7.28-29' },
        rule: all(
          any('debilitated', cond('debilitated', dignityIn(p, 'D1', ['debilitated']))),
          any(
            'bhanga',
            cond('a.lagna', inHouseFrom(D, 'La', KENDRA)),
            cond('a.moon', inHouseFrom(D, 'Mo', KENDRA)),
            cond('b.lagna', inHouseFrom(E, 'La', KENDRA)),
            cond('b.moon', inHouseFrom(E, 'Mo', KENDRA)),
            cond('c.lagna', inHouseFrom(X, 'La', KENDRA)),
            cond('c.moon', inHouseFrom(X, 'Mo', KENDRA)),
            cond('d', aspects(D, p)),
            cond('e', dignityIn(p, 'D9', 'exalted')),
            cond('f', exchange(p, D)),
          ),
        ),
        cancellations: [],
        participants,
        // yogas §5.4, §11 Q16: condition f (exchange with the dispositor) has no classical source
        flags: [{ flag: 'unverified:yogas.neechabhanga.f', ifPass: 'f' }],
      }
    }),
}

// ---------------------------------------------------------------------------------------------------
// §3.16 Parivartana
// ---------------------------------------------------------------------------------------------------

export type ParivartanaClass = 'maha' | 'khala' | 'dainya'

/**
 * yogas §3.16 (PD 6.32): the class of an exchange between the occupants of houses hA and hB (counted from the Lagna).
 * Dainya if either is a duḥsthāna; else Khala if either is the 3rd; else Mahā. The two exchanged houses alone decide:
 * a graha's other lordship does not count (yogas §11 Q24).
 */
export function parivartanaClass(hA: number, hB: number): ParivartanaClass {
  if (DUSTHANA.includes(hA) || DUSTHANA.includes(hB)) return 'dainya'
  if (hA === 3 || hB === 3) return 'khala'
  return 'maha'
}

function parivartanaRule(a: SevenPlanetId, b: SevenPlanetId, cls: ParivartanaClass): Rule {
  const ex = any('exchange', cond('exchange', exchange(a, b)))
  switch (cls) {
    case 'dainya':
      return all(ex, any('dusthana', cond('dusthanaA', inHouseFrom(a, 'La', DUSTHANA)), cond('dusthanaB', inHouseFrom(b, 'La', DUSTHANA))))
    case 'khala':
      return all(
        ex,
        any('noDusthanaA', cond('noDusthanaA', not(inHouseFrom(a, 'La', DUSTHANA)))),
        any('noDusthanaB', cond('noDusthanaB', not(inHouseFrom(b, 'La', DUSTHANA)))),
        any('third', cond('thirdA', inHouseFrom(a, 'La', [3])), cond('thirdB', inHouseFrom(b, 'La', [3]))),
      )
    case 'maha':
      return all(
        ex,
        any('mahaA', cond('mahaA', not(inHouseFrom(a, 'La', [3, 6, 8, 12])))),
        any('mahaB', cond('mahaB', not(inHouseFrom(b, 'La', [3, 6, 8, 12])))),
      )
  }
}

const parivartana: CatalogEntry = {
  ids: ['parivartana.maha', 'parivartana.khala', 'parivartana.dainya'],
  instances: (facts) => {
    const out: YogaInstance[] = []
    SEVEN_PLANET_IDS.forEach((a, i) => {
      for (const b of SEVEN_PLANET_IDS.slice(i + 1)) {
        if (!isExchange(facts, a, b)) continue
        const cls = parivartanaClass(houseFrom(facts.sign[a], facts.lagnaSign), houseFrom(facts.sign[b], facts.lagnaSign))
        out.push({
          key: `parivartana:${a}-${b}`,
          id: `parivartana.${cls}`,
          ruleVariant: 'pd-6.32',
          minor: false,
          source: { text: PD, ref: '6.32' },
          rule: parivartanaRule(a, b, cls),
          cancellations: [],
          participants: [g(a), g(b)],
          flags: [],
        })
      }
    })
    return out
  },
}

// ---------------------------------------------------------------------------------------------------
// The catalog, in the item order of yogas §5.1
// ---------------------------------------------------------------------------------------------------

export const CORE_1: readonly CatalogEntry[] = [
  mahapurusha,
  gajakesari,
  moonFlanks,
  kemadruma,
  sunFlanks,
  adhi,
  amala,
  sakata,
  chandraMangala,
  budhaditya,
  raja,
  dhana,
  viparita,
  neechabhanga,
  parivartana,
]

/** Every catalog id of `core@1`, in §5.1 order. */
export const CORE_1_IDS: readonly string[] = CORE_1.flatMap((e) => e.ids)

/**
 * The grahas whose combust flag a `core@1` rule reads: Jupiter, Gajakesari's `notCombust` (§3.4, `bphs-36.3`). The
 * unknown-time window is cut where these flags change, and only there (yogas §4.1 Decision).
 */
export const COMBUST_READ: readonly Exclude<SevenPlanetId, 'Su'>[] = ['Ju']
