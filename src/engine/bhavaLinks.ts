/**
 * DA1: the bhāva link table from the Lagna or the Moon (docs/spec/redesign/IR-DA.md §2, §5; contract
 * docs/spec/redesign/IC.md §4). Owner: IR-DA.
 *
 * For each bhāva x counted from the reference sign: its sign, its single Parāśarī lord and where that lord sits, the
 * grahas in it, the grahas that aspect it (full and partial, `dignity.grahaAspects`), its SAV, the matter varga of the
 * 7th and the 10th, and per graha the link flags T1-02 draws (§2.3). Every flag reads the grahas' D1 signs at the
 * chart's instant; no degree, speed, strength or dignity decides anything (§2.6). An unknown birth time is refused
 * (§2.1 item 1); a polar chart is computed (§2.1 item 2).
 */
import type {
  BhavaLinkLord,
  BhavaLinks,
  BhavaLinksRequest,
  BhavaLinkX,
  CalcSettings,
  ChartResult,
  GrahaAspect,
  PlanetId,
  SevenPlanetId,
  VargaKey,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { POINT_NAMES, SIGN_LORD } from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'
import { computeChart } from './chart'
import { fullAspectOffsets, grahaAspects } from './dignity'
import { kthSign, mod } from './math'
import { TimeError } from './time'
import { type CancelSignal, TransitError } from './transits'

type Reference = BhavaLinks['reference']
type Reason = BhavaLinkLord['reasons'][number]
type DusthanaReason = Extract<Reason, { kind: 'dusthana' }>
/** §5: the number of a `dusthana` source string in the table's cell. */
export type DusthanaString = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** §5: the rule line of the table, one fixed string per reference. */
const SOURCE: Readonly<Record<Reference, string>> = {
  lagna: "lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, 15.7, 15.20, with the graha in it PD 15.5, the 6th and 8th lords and the 8th lord's exceptions BPHS 34.2–7; matter varga BPHS 7.1–8",
  moon: "BPHS 74.5–9 (from the Candra lagna); lords BPHS 4.6–4.24; dṛṣṭi BPHS 26.2–5; nodes BPHS 34.16; 6/8/12 counted from the bhāva PD 15.4, 15.7, 15.20, with the graha in it PD 15.5, the 6th and 8th lords and the 8th lord's exceptions BPHS 34.2–7; matter varga BPHS 7.1–8",
}

/**
 * §5, §10 Q3: the `dusthana` reason's seven sources, keyed by their number in §5's table, each with the qualifier that
 * marks the rail (ruling C5); string 7 here is its form with `rules`, and `KONA_LORD_IN_BHAVA` its form without. The
 * count from the bhāva is PD 15.4, 15.7 and 15.20's. BPHS 34.2–7 excepts the Sun's and the Moon's 8th lordship and an
 * 8th lord that also owns a koṇa (`'excepted'`). PD 15.5 states harm only when such a lord occupies the bhāva, so it is
 * cited exactly then, outside the exceptions and one case: a 6th or 12th lord in the bhāva that also owns a koṇa from it
 * is named by PD 15.5 for the bhāva's annihilation and stands against it (`'disputed'`), cited by the book that names it
 * in its own words (ruling C54): PD 15.1 for the bhāva's own lord, BPHS 34.2–7 ("The Lord of a Kon will give auspicious
 * results", applied from the bhāva) for the lord of its 5th or 9th. Otherwise BPHS 34.2–7 states the harm of the 6th
 * lord and of the 8th lord (one that also owns the 3rd, 7th or 11th) by lordship alone. Lordship alone is the rail's own
 * design (`'disputed'`) for a 6th lord that also owns a koṇa, on which BPHS 34's per-Lagna lines disagree, and for the
 * 12th, whose lord's effects BPHS 34.2–7 makes depend on association.
 */
const DUSTHANA_CITATIONS = {
  1: { source: 'BPHS 34.2–7: the exception for the Sun or the Moon as 8th lord; counted from the bhāva PD 15.4, 15.7, 15.20', qualifier: 'excepted' },
  2: { source: 'BPHS 34.2–7: the exception for an 8th lord that also rules the 1st, 5th or 9th from the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20', qualifier: 'excepted' },
  3: { source: 'PD 15.5: with the graha in the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20', qualifier: null },
  4: { source: 'BPHS 34.2–7: the lord of the 6th; counted from the bhāva PD 15.4, 15.7, 15.20', qualifier: null },
  5: { source: 'BPHS 34.2–7: an 8th lord that also rules the 3rd, 7th or 11th from the bhāva; counted from the bhāva PD 15.4, 15.7, 15.20', qualifier: null },
  6: { source: 'lordship alone (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20', qualifier: 'disputed' },
  7: { source: "PD 15.1 against PD 15.5: the bhāva's own lord in the bhāva (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20", qualifier: 'disputed' },
} as const satisfies Record<DusthanaString, Pick<DusthanaReason, 'source' | 'qualifier'>>

/** §5: string 7 without `rules`, a lord of the bhāva's 5th or 9th in it, the lord of a koṇa BPHS 34.2–7 names (ruling C54). */
const KONA_LORD_IN_BHAVA = {
  source: 'BPHS 34.2–7 against PD 15.5: a lord of the 5th or 9th from the bhāva in the bhāva (IR-DA §10 Q3); counted from the bhāva PD 15.4, 15.7, 15.20',
  qualifier: 'disputed',
} as const satisfies Pick<DusthanaReason, 'source' | 'qualifier'>

/**
 * §5: the number (1 to 7) of the string a `dusthana` reason's source is, for the dump's `dusthana_source` (§7.1); both
 * forms of string 7 are 7 (the entry's `rules` names the form).
 */
export function dusthanaSourceNumber(source: string): DusthanaString {
  if (source === KONA_LORD_IN_BHAVA.source) return 7
  for (const n of [1, 2, 3, 4, 5, 6, 7] as const) if (DUSTHANA_CITATIONS[n].source === source) return n
  throw new RangeError(`bhavaLinks: not one of IR-DA §5's duḥsthāna sources: ${source}`)
}

/**
 * §5: the koṇas counted from the bhāva (the 1st, 5th and 9th). Their lordship excepts an 8th lord (BPHS 34.2–7), sets PD
 * 15.1 (the 1st) or BPHS 34.2–7 (the 5th or 9th) against PD 15.5 for a 6th or 12th lord in the bhāva, and makes a 6th
 * lord's source outside it lordship alone (§10 Q3).
 */
const KONAS = [1, 5, 9] as const

/** §2.5: the matter varga of the 7th and of the 10th (BPHS 7.1–8); every other bhāva has none. */
const MATTER_VARGA: Readonly<Partial<Record<number, { varga: VargaKey; source: string }>>> = {
  7: { varga: 'D9', source: 'BPHS 7.1–8: spouse from the Navāṃśa' },
  10: { varga: 'D10', source: 'BPHS 7.1–8: power and position from the Daśāṃśa' },
}

/** §5: `{R}` of the reason texts. */
const REFERENCE_WORDS: Readonly<Record<Reference, string>> = { lagna: 'the Lagna', moon: 'the Moon' }

/** §2.3: the counts from the bhāva whose lord the negation rail names (counted as PD 15.4, 15.7, 15.20 count). */
const DUSTHANAS = [6, 8, 12] as const

const NODES: readonly PlanetId[] = ['Ra', 'Ke']

const isNode = (g: PlanetId): boolean => NODES.includes(g)

/** §1: the single Parāśarī lord of a sign (JM §1, BPHS 4.6–4.24). */
function lordOf(sign: number): SevenPlanetId {
  const lord = SIGN_LORD[sign]
  if (lord === undefined) throw new RangeError(`bhavaLinks: no lord for sign ${sign}`)
  return lord
}

const canon = (p: PlanetId): number => PLANET_IDS.indexOf(p)

const nameOf = (p: PlanetId): string => POINT_NAMES[p].english

/** §1 `fullAspectOffsets(g)`: does g in `fromSign` fully aspect `toSign` (an offset of 0 is never an aspect)? */
function aspects(g: PlanetId, fromSign: number, toSign: number, settings: CalcSettings): boolean {
  return fullAspectOffsets(g, settings).includes(mod(toSign - fromSign, 12))
}

/** §5: the source of an `aspects` or `aspectsLx` reason: BPHS for the seven, the setting for the nodes. */
function aspectSource(g: PlanetId, settings: CalcSettings): string {
  return isNode(g) ? `drishti.nodes: ${settings.jaimini.drishti.nodes} (jaimini-misc §4.1)` : 'BPHS 26.2–5'
}

/** §2.3: the k ∈ {6, 8, 12} whose sign, counted from the bhāva's sign, g rules; null if none (single-valued, §2.3). */
function rulesDusthanaFrom(g: PlanetId, xSign: number): 6 | 8 | 12 | null {
  for (const k of DUSTHANAS) if (SIGN_LORD[kthSign(xSign, k)] === g) return k
  return null
}

/**
 * §5: the `dusthana` reason's source and qualifier, the string (by its §5 number) of the first of §5's eight steps that
 * applies: BPHS 34.2–7's exceptions for an 8th lord; for a 6th or 12th lord in the bhāva that also rules a koṇa from it,
 * PD 15.1 against PD 15.5 as the bhāva's own lord and BPHS 34.2–7 against PD 15.5 as the lord of its 5th or 9th (string
 * 7's two forms, ruling C54); PD 15.5; lordship alone for a 6th lord that also rules a koṇa; BPHS 34.2–7's 6th and 8th
 * lords; lordship alone for the 12th. An 8th lord past the exceptions always rules the 3rd, 7th or 11th from the bhāva
 * as its other sign (§5's table of the twelve signs).
 */
function dusthanaCitation(g: PlanetId, k: 6 | 8 | 12, xSign: number, occupies: boolean): Pick<DusthanaReason, 'source' | 'qualifier'> {
  const rulesKona = KONAS.some((j) => SIGN_LORD[kthSign(xSign, j)] === g)
  if (k === 8 && (g === 'Su' || g === 'Mo')) return DUSTHANA_CITATIONS[1]
  if (k === 8 && rulesKona) return DUSTHANA_CITATIONS[2]
  // k is 6 or 12 here (an 8th lord that rules a koṇa is step 2's); the koṇa is the 1st exactly when g rules the bhāva
  if (occupies && rulesKona) return lordOf(xSign) === g ? DUSTHANA_CITATIONS[7] : KONA_LORD_IN_BHAVA
  if (occupies) return DUSTHANA_CITATIONS[3]
  if (k === 6) return DUSTHANA_CITATIONS[rulesKona ? 6 : 4]
  return DUSTHANA_CITATIONS[k === 8 ? 5 : 6]
}

/** §2.5: the varga sign of a point in the chart's own `vargas` (D9 and D10 are always charted). */
function vargaSign(chart: ChartResult, varga: VargaKey, point: PlanetId | 'As'): number {
  const sign = chart.vargas.charts[varga]?.positions[point]?.sign
  if (sign === undefined) throw new Error(`bhavaLinks: the chart has no ${varga} sign of ${point}`)
  return sign
}

/** §2.5: the matter varga of bhāva x, counted in the varga from the varga sign of the reference point. */
function matterVarga(chart: ChartResult, reference: Reference, x: number): BhavaLinkX['matterVarga'] {
  const mv = MATTER_VARGA[x]
  if (mv === undefined) return null
  const refSign = vargaSign(chart, mv.varga, reference === 'lagna' ? 'As' : 'Mo')
  const xSign = kthSign(refSign, x)
  const lord = lordOf(xSign)
  const lordSign = vargaSign(chart, mv.varga, lord)
  return { varga: mv.varga, refSign, xSign, lord, lordSign, house: houseFrom(lordSign, refSign), source: mv.source }
}

/**
 * §2.2–§2.5: the table of `chart` counted from its Lagna (`'lagna'`) or from its Moon's sign (`'moon'`). Pure: reads the
 * chart's `bodies`, `lagna`, `ashtakavarga.sav` and the D9 and D10 signs of its `vargas`, and `settings` for the nodes'
 * dṛṣṭi (`jaimini.drishti.nodes`).
 */
export function bhavaLinksFrom(chart: ChartResult, reference: Reference, settings: CalcSettings): BhavaLinks {
  const signOf = {} as Record<PlanetId, number>
  for (const g of PLANET_IDS) signOf[g] = chart.bodies[g].sign
  const lagnaSign = chart.lagna.sign
  const R = reference === 'lagna' ? lagnaSign : signOf.Mo
  const words = REFERENCE_WORDS[reference]
  // §2.2: occupants by ascending longitude, ties (equal doubles) in CANON order (OV §2.4)
  const byLon = [...PLANET_IDS].sort((a, b) => chart.bodies[a].lon - chart.bodies[b].lon || canon(a) - canon(b))
  const drishti: GrahaAspect[] = grahaAspects(signOf, settings)
  const houses: BhavaLinkX[] = []
  for (let x = 1; x <= 12; x++) {
    const Xs = kthSign(R, x)
    const L = lordOf(Xs)
    const lSign = signOf[L]
    const onX = drishti.filter((a) => a.toSign === Xs)
    // §2.2: the dṛṣṭi lists in CANON order (grahaAspects lists by graha in CANON order, one entry per graha and sign)
    const fullDrishti = PLANET_IDS.filter((g) => onX.some((a) => a.from === g && a.grade === 1))
    const partialDrishti = PLANET_IDS.filter((g) => onX.some((a) => a.from === g && a.grade < 1))
    const lords: BhavaLinkX['lords'] = {}
    for (const g of PLANET_IDS) {
      const gSign = signOf[g]
      const rules = L === g
      const occupies = gSign === Xs
      const nodeWithLord = isNode(g) && gSign === lSign // BPHS 34.16
      const aspectsX = aspects(g, gSign, Xs, settings)
      const conjunctLx = !isNode(g) && g !== L && gSign === lSign
      const aspectsLx = g !== L && aspects(g, gSign, lSign, settings)
      const dusthana = rulesDusthanaFrom(g, Xs)
      if (!(rules || occupies || nodeWithLord || aspectsX || conjunctLx || aspectsLx || dusthana !== null)) continue
      // §2.4, §5: one reason per true flag, then the `dusthana` reason, in this order
      const reasons: Reason[] = []
      const add = (kind: Exclude<Reason, DusthanaReason>['kind'], text: string, source: string): void => {
        reasons.push({ kind, text, source })
      }
      const G = nameOf(g)
      if (rules) add('rules', `${G} rules house ${x} from ${words}`, 'BPHS 4.6–4.24')
      if (occupies) add('occupies', `${G} occupies house ${x} from ${words}`, 'whole sign (astro-core §5.2)')
      if (nodeWithLord) add('nodeWithLord', `${G} is with ${nameOf(L)}, lord of house ${x} from ${words}`, 'BPHS 34.16')
      if (aspectsX) add('aspects', `${G} aspects house ${x} from ${words}`, aspectSource(g, settings))
      if (conjunctLx) add('conjunctLx', `${G} is with ${nameOf(L)}, lord of house ${x} from ${words}`, 'conjunct, same sign (astro-core §5.2)')
      if (aspectsLx) add('aspectsLx', `${G} aspects ${nameOf(L)}, lord of house ${x} from ${words}`, aspectSource(g, settings))
      if (dusthana !== null) reasons.push({ kind: 'dusthana', text: `${G} rules the ${dusthana}th from house ${x}`, ...dusthanaCitation(g, dusthana, Xs, occupies) })
      // §2.3: `indirect` stays empty until a source names the star-lord and dispositor links (§10 Q5)
      lords[g] = { rules, occupies, nodeWithLord, aspects: aspectsX, conjunctLx, aspectsLx, rulesDusthanaFromX: dusthana, reasons, indirect: [] }
    }
    houses.push({
      x,
      sign: Xs,
      lord: L,
      lordSign: lSign,
      lordHouse: houseFrom(lSign, R),
      houseFromLagna: houseFrom(Xs, lagnaSign),
      occupants: byLon.filter((g) => signOf[g] === Xs),
      fullDrishti,
      partialDrishti,
      sav: savOf(chart, Xs),
      matterVarga: matterVarga(chart, reference, x),
      lords,
    })
  }
  return { reference, houses, coLordVariant: 'parashariSingle', source: SOURCE[reference] }
}

function savOf(chart: ChartResult, sign: number): number {
  const v = chart.ashtakavarga.sav[sign]
  if (v === undefined) throw new RangeError(`bhavaLinks: no SAV for sign ${sign}`)
  return v
}

/**
 * DA1 (§2.1): computes the chart of `req.input` with `req.settings` (no sensitivity windows) and returns its table from
 * `req.reference`. INVALID_INPUT for an unknown birth time; CANCELLED when `opts.signal` is aborted before the chart.
 */
export function bhavaLinks(req: BhavaLinksRequest, opts: { signal?: CancelSignal } = {}): BhavaLinks {
  if (req.input.timeKnown === false) throw new TimeError('INVALID_INPUT', 'bhavaLinks: the birth time is unknown')
  if (opts.signal?.aborted === true) throw new TransitError('CANCELLED', 'The bhāva link table was cancelled')
  const chart = computeChart(req.input, req.settings, { sensitivity: false })
  return bhavaLinksFrom(chart, req.reference, req.settings)
}
