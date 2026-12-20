/**
 * Natal Kuja dosha (spec docs/spec/compatibility.md §4). W1 owner E11.
 *
 * Mars's house counted from each configured reference point (Lagna, Moon, Venus), tested against a house set, with
 * every enabled cancellation listed as a sourced rule (VER-010; the UI shows each as "variant (source: …)"). There is
 * deliberately no single yes/no "Manglik" field (§4.5).
 *
 * Pure: reads the chart's sidereal D1 longitudes, its bhāva chalit placement, for an unknown birth time the signs each
 * planet takes over the birth day (§4.3), and `settings.matching.kuja`.
 */
import type {
  CalcSettings,
  ChartResult,
  KujaCancellation,
  KujaCancellationExtent,
  KujaCancellationValue,
  KujaReference,
  KujaReferenceResult,
  KujaResult,
  MatchingSettings,
  UnknownTimeResult,
} from '@shared/types'
import { KUJA_REFERENCE_VALUES } from '@shared/settings/matching'
import { houseFrom } from '@shared/astro/houseFrom'
import type { BaseChart, ChartContext } from './chart'
import { aspectsSign } from './dignity'
import { mod, signIndex } from './math'

// Sign indices (compatibility §0.2: Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi = 0..11).
const AR = 0
const TA = 1
const GE = 2
const CN = 3
const LE = 4
const VI = 5
const LI = 6
const SC = 7
const SG = 8
const CP = 9
const AQ = 10
const PI = 11

/** compatibility §4.1: the house sets, ascending. */
export const KUJA_HOUSE_SETS: Readonly<Record<MatchingSettings['kuja']['houseSet'], readonly number[]>> = {
  lagneVyaye: [1, 4, 7, 8, 12],
  dhaneVyaye: [2, 4, 7, 8, 12],
  union: [1, 2, 4, 7, 8, 12],
}

/** The facts one cancellation predicate reads for one in-set reference (compatibility §4.4). */
export interface KujaRuleFacts {
  /** The reference's house (§4.2), 1..12. */
  h: number
  /** Mars's D1 sign (under both bases, §4.2). */
  s: number
  /** D1 signs of Jupiter, the Moon and Mercury. */
  ju: number
  mo: number
  me: number
  settings: CalcSettings
}

interface KujaRule {
  value: KujaCancellationValue
  ruleId: string
  source: string
  holds: (f: KujaRuleFacts) => boolean
}

const among = (s: number, set: readonly number[]): boolean => set.includes(s)

/** compatibility §4.4, in catalog order (= KUJA_CANCELLATION_VALUES). Source strings are emitted verbatim. */
export const KUJA_CANCELLATION_RULES: readonly KujaRule[] = [
  {
    value: 'houseSign',
    ruleId: 'KUJA-X-HOUSE-SIGN',
    source: 'B. V. Raman, Muhurtha (1948) pp. 99-100',
    holds: ({ h, s }) =>
      (h === 2 && among(s, [GE, VI])) ||
      (h === 4 && among(s, [AR, SC])) ||
      (h === 7 && among(s, [CN, CP])) ||
      (h === 8 && among(s, [SG, PI])) ||
      (h === 12 && among(s, [TA, LI])),
  },
  {
    value: 'leoAquarius',
    ruleId: 'KUJA-X-LEO-AQ',
    source: 'B. V. Raman, Muhurtha (1948) p. 100',
    holds: ({ s }) => among(s, [LE, AQ]),
  },
  {
    value: 'ownExalt',
    ruleId: 'KUJA-X-OWN-EXALT',
    source: 'Trivedi, An Insight into Kuja Dosha p. 103',
    // Mars's own signs Ar, Sc and its exaltation sign Cp.
    holds: ({ s }) => among(s, [AR, SC, CP]),
  },
  {
    value: 'yutiJupiterMoon',
    ruleId: 'KUJA-X-YUTI-JU-MO',
    source: 'B. V. Raman, Muhurtha (1948) p. 100',
    holds: ({ s, ju, mo }) => ju === s || mo === s,
  },
  {
    value: 'jupiterMercury',
    ruleId: 'KUJA-X-JU-ME',
    source: 'Jataka Chandrika (Kalidasa) in Trivedi p. 104',
    // Whole-sign conjunction, or full graha drishti of jaimini-misc §4.1 (Jupiter +4, +6, +8; Mercury +6).
    holds: ({ s, ju, me, settings }) => ju === s || me === s || aspectsSign('Ju', ju, s, settings) || aspectsSign('Me', me, s, settings),
  },
  {
    value: 'cancerLeo',
    ruleId: 'KUJA-X-CN-LE',
    source: 'Trivedi, An Insight into Kuja Dosha p. 103',
    holds: ({ s }) => among(s, [CN, LE]),
  },
  {
    value: 'parijata',
    ruleId: 'KUJA-X-PARIJATA',
    source: 'Muhurta Parijata in Trivedi p. 104',
    holds: ({ h, s }) => (h === 1 && s === AR) || (h === 4 && s === SC) || (h === 7 && s === CP) || (h === 8 && s === CN) || (h === 12 && s === SG),
  },
  {
    value: 'pisAqMc',
    ruleId: 'KUJA-X-7PI-8AQ',
    source: 'Trivedi p. 104 (attributed to Muhurta Chintamani; not found there)',
    holds: ({ h, s }) => (h === 7 && s === PI) || (h === 8 && s === AQ),
  },
]

/** A truth value of Kleene's three-valued logic: null = unknown (compatibility §3.4). */
export type Tri = boolean | null

/** compatibility §4.3: the signs each planet takes over the birth day (S_P), ascending and distinct. */
export interface KujaDaySigns {
  Mo: readonly number[]
  Ma: readonly number[]
  Ve: readonly number[]
  Ju: readonly number[]
  Me: readonly number[]
}

/** What `computeKuja` reads (compatibility §4.2–§4.4). */
export interface KujaInput {
  /** D1 sign indices, `signIndex(λ)` of the sidereal longitudes (As = the Lagna). Read for a known birth time. */
  signs: { As: number; Mo: number; Ve: number; Ma: number; Ju: number; Me: number }
  /** Bhāva chalit numbers 1..12 (`houses.chalit.bhavaOf`); read only under `houseBasis = 'chalit'` with a known time. */
  chalit: { Ma: number; Mo: number; Ve: number }
  /** False when the birth time is unknown (`ChartInput.timeKnown === false`, §4.3). */
  timeKnown: boolean
  /**
   * Unknown birth time only (§4.3): the signs of the Moon, Mars, Venus, Jupiter and Mercury over the birth day, from
   * the chart's `unknownTime`; null when the chart has none (then every sign is possible).
   */
  daySigns: KujaDaySigns | null
}

/** compatibility §4.6: the natal result and the two partner-level values the match reads (§3.4). */
export interface KujaAssessment {
  result: KujaResult
  /** has(P): Mars in the set from some configured reference in every possibility (true), in none (false), else null. */
  has: Tri
  /** cancelled(P): every in-set reference cancelled in every possibility (vacuously true), in none (false), else null. */
  cancelled: Tri
}

/** Catalog-ordered subset of a stored enum-array setting (compatibility §0.4: a set; order and duplicates ignored). */
function inCatalogOrder<T>(catalog: readonly T[], stored: readonly T[]): T[] {
  return catalog.filter((v) => stored.includes(v))
}

/** compatibility §4.3: does reference R need the birth time (unavailable)? */
function unavailableRef(r: KujaReference, basis: MatchingSettings['kuja']['houseBasis'], input: KujaInput): boolean {
  if (input.timeKnown) return false
  // Unknown birth time: the Lagna and the bhāvas are not known; without day signs nothing is.
  return input.daySigns === null || basis === 'chalit' || r === 'As'
}

/** compatibility §4.2: Mars's house from reference R, 1..12, from one possibility's signs (known-time chalit: bhāvas). */
export function kujaHouse(r: KujaReference, input: KujaInput, basis: MatchingSettings['kuja']['houseBasis']): number {
  if (basis === 'wholeSign') return houseFrom(input.signs.Ma, input.signs[r])
  // chalit: bhava(As) = 1 [IMPL].
  const from = r === 'As' ? 1 : input.chalit[r]
  return houseFrom(input.chalit.Ma - 1, from - 1)
}

/** compatibility §4.3 S_P of an arc [lo, hi]: k mod 12 for every integer k in floor(lo/30)..floor(hi/30), ascending. */
export function signsOfArc(lo: number, hi: number): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) throw new RangeError(`kuja: invalid arc [${lo}, ${hi}]`)
  const out = new Set<number>()
  for (let k = Math.floor(lo / 30); k <= Math.floor(hi / 30); k++) out.add(mod(k, 12))
  return [...out].sort((a, b) => a - b)
}

/** compatibility §4.3: the day signs of a chart's `unknownTime` record (Moon from `moonSigns`, the others from `arcs`). */
export function daySignsOf(u: Pick<UnknownTimeResult, 'moonSigns' | 'arcs'>): KujaDaySigns {
  const arc = (p: 'Ma' | 'Ve' | 'Ju' | 'Me'): number[] => signsOfArc(u.arcs[p].lo, u.arcs[p].hi)
  return { Mo: [...new Set(u.moonSigns.map((a) => a.value))].sort((a, b) => a - b), Ma: arc('Ma'), Ve: arc('Ve'), Ju: arc('Ju'), Me: arc('Me') }
}

const ALL_HOUSES: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

/** Per-reference accumulator over the pairs (possibility, house) of compatibility §4.5. */
interface RefAcc {
  houses: Set<number>
  anyIn: boolean
  anyOut: boolean
  /** Per enabled rule: held in every in-set pair so far. */
  allHold: boolean[]
  anyCovered: boolean
  anyUncovered: boolean
}

/** Kleene "agreement" of a value over possibilities: true if all true, false if all false, else null. */
function agree(all: boolean, none: boolean): Tri {
  return all ? true : none ? false : null
}

/**
 * Natal Kuja dosha (compatibility §4) over the possibilities of the birth day (§4.3), with the partner-level has(P)
 * and cancelled(P) of §3.4, computed as §4.6 says.
 */
export function assessKuja(input: KujaInput, settings: CalcSettings): KujaAssessment {
  const k = settings.matching.kuja
  const houses = [...KUJA_HOUSE_SETS[k.houseSet]]
  const inSetOf = (h: number): boolean => houses.includes(h)
  const references = inCatalogOrder(KUJA_REFERENCE_VALUES, k.references)
  const enabled = new Set(k.cancellations)
  const rules = KUJA_CANCELLATION_RULES.filter((r) => enabled.has(r.value))
  const unavailable = references.filter((r) => unavailableRef(r, k.houseBasis, input))
  const byReference: Partial<Record<KujaReference, KujaReferenceResult>> = {}

  if (!input.timeKnown && input.daySigns === null) {
    // §4.6 closed form: no day signs, every reference unavailable and every sign possible.
    for (const r of references) byReference[r] = { houses: [...ALL_HOUSES], inSet: null, cancelledBy: [], cancelled: rules.length > 0 ? null : false }
    // `holds` 'sometimes': every rule holds for some in-set house and signs, and from no reference in all of them (§4.6).
    const cancellations = rules.map((rule) => ({ ruleId: rule.ruleId, source: rule.source, applies: false, references: [], holds: 'sometimes' as const }))
    return { result: { houseSet: k.houseSet, houseBasis: k.houseBasis, houses, references, unavailable, byReference, cancellations }, has: null, cancelled: null }
  }

  // S_P (§4.3): one sign each for a known time.
  const sg = input.signs
  const S: KujaDaySigns =
    input.timeKnown || input.daySigns === null ? { Mo: [sg.Mo], Ma: [sg.Ma], Ve: [sg.Ve], Ju: [sg.Ju], Me: [sg.Me] } : input.daySigns
  const acc = new Map<KujaReference, RefAcc>(
    references.map((r) => [r, { houses: new Set(), anyIn: false, anyOut: false, allHold: rules.map(() => true), anyCovered: false, anyUncovered: false }]),
  )
  // Per enabled rule: held in some in-set pair of some reference (§4.5 `holds`).
  const anyHold = rules.map(() => false)
  let hasAll = true
  let hasNone = true
  let failAll = true
  let failNone = true
  for (const mo of S.Mo)
    for (const ma of S.Ma)
      for (const ve of S.Ve)
        for (const ju of S.Ju)
          for (const me of S.Me) {
            const pi: KujaInput = { ...input, signs: { As: sg.As, Mo: mo, Ve: ve, Ma: ma, Ju: ju, Me: me } }
            let canHas = false
            let mustHas = false
            let canFail = false
            let mustFail = false
            for (const r of references) {
              const a = acc.get(r) as RefAcc
              const H = unavailable.includes(r) ? ALL_HOUSES : [kujaHouse(r, pi, k.houseBasis)]
              let allIn = true
              let allInUncovered = true
              for (const h of H) {
                a.houses.add(h)
                if (!inSetOf(h)) {
                  a.anyOut = true
                  allIn = false
                  allInUncovered = false
                  continue
                }
                a.anyIn = true
                canHas = true
                const facts: KujaRuleFacts = { h, s: ma, ju, mo, me, settings }
                let covered = false
                rules.forEach((rule, i) => {
                  if (rule.holds(facts)) {
                    covered = true
                    anyHold[i] = true
                  } else a.allHold[i] = false
                })
                if (covered) {
                  a.anyCovered = true
                  allInUncovered = false
                } else {
                  a.anyUncovered = true
                  canFail = true
                }
              }
              if (allIn) mustHas = true
              if (allInUncovered) mustFail = true
            }
            if (!mustHas) hasAll = false
            if (canHas) hasNone = false
            if (!mustFail) failAll = false
            if (canFail) failNone = false
          }

  for (const r of references) {
    const a = acc.get(r) as RefAcc
    const cancelledBy = a.anyIn ? rules.filter((_, i) => a.allHold[i]).map((rule) => rule.ruleId) : []
    byReference[r] = {
      houses: [...a.houses].sort((x, y) => x - y),
      inSet: agree(a.anyIn && !a.anyOut, !a.anyIn),
      cancelledBy,
      cancelled: agree(a.anyCovered && !a.anyUncovered, !a.anyCovered),
    }
  }
  const cancellations: KujaCancellation[] = rules.map((rule, i) => {
    const refs = references.filter((r) => byReference[r]?.cancelledBy.includes(rule.ruleId) === true)
    const holds: KujaCancellationExtent = refs.length > 0 ? 'always' : anyHold[i] === true ? 'sometimes' : 'never'
    return { ruleId: rule.ruleId, source: rule.source, applies: refs.length > 0, references: refs, holds }
  })
  return {
    result: { houseSet: k.houseSet, houseBasis: k.houseBasis, houses, references, unavailable, byReference, cancellations },
    has: agree(hasAll, hasNone),
    cancelled: agree(failNone, failAll),
  }
}

/** Natal Kuja dosha (compatibility §4.5) from the facts it reads and the settings (`settings.matching.kuja`). */
export function computeKuja(input: KujaInput, settings: CalcSettings): KujaResult {
  return assessKuja(input, settings).result
}

type KujaChartFacts = Pick<ChartResult, 'input' | 'bodies' | 'lagna' | 'houses'> & { unknownTime?: Pick<UnknownTimeResult, 'moonSigns' | 'arcs'> | null }

/** The `KujaInput` of a computed chart (signs from the stored sidereal longitudes, §4.2; day signs from `unknownTime`, §4.3). */
export function kujaInputOf(chart: KujaChartFacts): KujaInput {
  const b = chart.bodies
  const bhava = chart.houses.chalit.bhavaOf
  const timeKnown = chart.input.timeKnown !== false
  const u = chart.unknownTime
  return {
    signs: {
      As: signIndex(chart.lagna.lon),
      Mo: signIndex(b.Mo.lon),
      Ve: signIndex(b.Ve.lon),
      Ma: signIndex(b.Ma.lon),
      Ju: signIndex(b.Ju.lon),
      Me: signIndex(b.Me.lon),
    },
    chalit: { Ma: bhava.Ma, Mo: bhava.Mo, Ve: bhava.Ve },
    timeKnown,
    daySigns: timeKnown || u === undefined || u === null ? null : daySignsOf(u),
  }
}

/**
 * compatibility §4.6 of a computed chart's stored facts under `settings.matching.kuja` (the match reads has(P) and
 * cancelled(P) from here). Nothing is recomputed: the longitudes, bhāvas and `unknownTime` are the chart's (§6).
 */
export function assessKujaOfChart(chart: KujaChartFacts, settings: CalcSettings): KujaAssessment {
  return assessKuja(kujaInputOf(chart), settings)
}

/** Natal Kuja of a computed chart under `settings` (compatibility §4.5). */
export function kujaOfChart(chart: KujaChartFacts, settings: CalcSettings): KujaResult {
  return assessKujaOfChart(chart, settings).result
}

/**
 * `ChartResult.kuja` (compatibility §4.5): always computed. The chart's `unknownTime` seam runs first (unknown-time
 * UT-10.6), so for an unknown birth time this reads the day signs from `chart.unknownTime` (§4.3, §4.6), exactly as
 * `computeMatch` does.
 */
export function chartKuja(ctx: ChartContext, chart: BaseChart): KujaResult {
  return kujaOfChart(chart, ctx.settings)
}
