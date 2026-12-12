/**
 * Yogas of the `core@1` catalog (docs/spec/yogas.md; plan E10 item 3). W1 owner E10b.
 *
 * `chartYogas` is the chart seam: it reads the chart's upstream facts (`yogaFactsFromChart`) and evaluates the catalog
 * (`evaluateYogas`). The output is conditions with pass/fail, listed cancellations and participants, and for each
 * condition what it refers to and, in words built from fixed templates, the condition and the value found (IR-YO §2–§4).
 * There is no score and no interpretive prose (NS §2.22; IR-YO §9 D16).
 */
import type {
  CalcSettings,
  DignityKey,
  GeoPosition,
  JdUt,
  NaturalNature,
  PlanetId,
  SevenPlanetId,
  SignIndex,
  YogaApplicabilityReason,
  YogaResultItem,
  YogasResult,
  YogaSettings,
} from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import type { BaseChart, ChartContext } from '../chart'
import { dignityOf, grahaAspects } from '../dignity'
import { bodyPositions, combustion, lagnaAndMc } from '../ephemeris'
import { splitLongitude } from '../math'
import { computeNatures } from '../natures'
import { vargaSign } from '../vargas'
import { CATALOG, CORE_1, type YogaInstance } from './catalog'
import { evaluateRule, flagsOf, participantsOf, ruleKeysRead, ruleReadsLagna, validateRule } from './dsl'
import type { YogaFacts } from './facts'
import { describeConditions, figureTemplate, type DescribedItem } from './figures'

export type { YogaFacts } from './facts'
export { CORE_1_IDS } from './catalog'

/** yogas §4: the reason of an item whose applicability is undetermined. */
export function applicabilityReasonOf(inst: Pick<YogaInstance, 'rule' | 'cancellations'>): YogaApplicabilityReason {
  const lagna = ruleReadsLagna(inst.rule) || inst.cancellations.some((c) => ruleReadsLagna(c.rule))
  return lagna ? 'birth-time-unknown' : 'positions-vary-in-window'
}

/** yogas §4: the unknown-time keys (UT-7.2) an item reads, those of its rule and of its listed cancellations. */
export function instanceKeysRead(inst: Pick<YogaInstance, 'rule' | 'cancellations'>): Set<string> {
  const out = ruleKeysRead(inst.rule)
  for (const c of inst.cancellations) for (const k of ruleKeysRead(c.rule)) out.add(k)
  return out
}

/**
 * yogas §4: whether an item's facts all hold over the birth day. A known time: always. An unknown time: when none of
 * the keys it reads is in the chart's `indeterminate` list; without that list (`undefined`), never.
 */
function itemDetermined(inst: YogaInstance, timeKnown: boolean, indeterminate: ReadonlySet<string> | undefined): boolean {
  if (timeKnown) return true
  if (indeterminate === undefined) return false
  for (const k of instanceKeysRead(inst)) if (indeterminate.has(k)) return false
  return true
}

/**
 * One item at the working moment, with every condition's `refs`, `label` and `fact` and the item's figure template
 * (IR-YO §2–§4). The §4.1 window (`windowRecords`) evaluates rules without them (IR-YO §9 D13).
 */
function evaluateInstance(inst: YogaInstance, facts: YogaFacts, timeKnown: boolean, indeterminate: ReadonlySet<string> | undefined): YogaResultItem {
  validateRule(inst.rule, inst.key)
  const described: DescribedItem = { key: inst.key, template: figureTemplate(inst.id), pairSets: inst.pairSets }
  const main = evaluateRule(inst.rule, facts)
  const cancellations = inst.cancellations.map((c) => {
    validateRule(c.rule, `${inst.key} ${c.ruleId}`)
    const r = evaluateRule(c.rule, facts)
    return { ruleId: c.ruleId, applies: r.holds, conditions: describeConditions(c.rule, r.conditions, facts, described, true) }
  })
  const determined = itemDetermined(inst, timeKnown, indeterminate)
  const item: YogaResultItem = {
    key: inst.key,
    id: inst.id,
    catalog: CATALOG,
    ruleVariant: inst.ruleVariant,
    present: main.holds,
    applicable: determined ? true : 'undetermined',
    minor: inst.minor,
    participants: main.holds ? participantsOf(inst.participants, main.conditions) : [],
    conditions: describeConditions(inst.rule, main.conditions, facts, described, false),
    cancellations,
    modifiers: [],
    source: { text: inst.source.text, ref: inst.source.ref },
    flags: flagsOf(inst.flags, main.conditions),
    figure: { template: described.template },
  }
  if (!determined) item.applicabilityReason = applicabilityReasonOf(inst)
  return item
}

/**
 * yogas §4.1: the facts of the catalog over an unknown-time window, one entry per segment between consecutive changes
 * of a fact (built by unknown-time, `UnknownTimeExtension.yogaWindow`), with the conservative alternatives.
 */
export interface YogaWindow {
  /** The facts of each segment (at its midpoint); where Mercury's nature came from the nearest-tie rule, both natures. */
  facts: readonly YogaFacts[]
  /** The Lagna is not stable (astro-core §1.4.4): every Lagna sign is taken in every segment (conservative). */
  lagnaFree: boolean
  /** `measure: 'kalamsha'`: the grahas whose combust flag takes both values in every segment (conservative). */
  combustFree: readonly SevenPlanetId[]
}

type WindowRecord = { outcomes: Set<string>; participants: Set<string> }

/** The alternatives of one segment's facts: every Lagna sign when it is free, both combust values where they are free and read. */
function alternativesOf(base: YogaFacts, window: YogaWindow, combustRead: ReadonlySet<SevenPlanetId>): YogaFacts[] {
  let out: YogaFacts[] = [base]
  if (window.lagnaFree) out = out.flatMap((f) => Array.from({ length: 12 }, (_, s) => ({ ...f, lagnaSign: s })))
  for (const x of window.combustFree) {
    if (combustRead.has(x)) out = out.flatMap((f) => [false, true].map((v) => ({ ...f, combust: { ...f.combust, [x]: v } })))
  }
  return out
}

/**
 * yogas §4.1: for each item key in `keys`, the outcomes (`absent`, or `present|id|cancelled`) and the participant
 * lists it takes over the window's segments, the catalog evaluated on each segment's facts (an item the catalog does
 * not emit there is absent, with no participants).
 */
function windowRecords(window: YogaWindow, settings: Pick<YogaSettings, 'gajakesari' | 'kemadruma'>, keys: ReadonlySet<string>): Map<string, WindowRecord> {
  const out = new Map<string, WindowRecord>()
  for (const k of keys) out.set(k, { outcomes: new Set(), participants: new Set() })
  for (const base of window.facts) {
    const insts0 = CORE_1.flatMap((entry) => entry.instances(base, settings))
    const combustRead = new Set<SevenPlanetId>()
    for (const inst of insts0) for (const k of instanceKeysRead(inst)) if (k.startsWith('dignity.combustion.')) combustRead.add(k.slice('dignity.combustion.'.length) as SevenPlanetId)
    for (const facts of alternativesOf(base, window, combustRead)) {
      const emitted = new Map<string, YogaInstance>()
      for (const inst of facts === base ? insts0 : CORE_1.flatMap((entry) => entry.instances(facts, settings))) if (keys.has(inst.key)) emitted.set(inst.key, inst)
      for (const [k, rec] of out) {
        const inst = emitted.get(k)
        const main = inst === undefined ? null : evaluateRule(inst.rule, facts)
        if (inst === undefined || main === null || !main.holds) {
          rec.outcomes.add('absent')
          rec.participants.add('[]')
          continue
        }
        const cancelled = inst.cancellations.some((c) => evaluateRule(c.rule, facts).holds)
        rec.outcomes.add(`present|${inst.id}|${String(cancelled)}`)
        rec.participants.add(JSON.stringify(participantsOf(inst.participants, main.conditions)))
      }
    }
  }
  return out
}

/**
 * yogas §3–§5: every item of `core@1` for one chart's facts, in §5.1 order. `timeKnown` is
 * `ChartInput.timeKnown !== false` (§4). `indeterminate` (an unknown time only): the chart's unknown-time keys of the
 * facts the catalog reads (`ChartResult.indeterminate`, UT-7); an item none of whose keys is listed is applicable.
 * Without it every item of an unknown-time chart is `undetermined` (a chart with no window, e.g. a placed one).
 * `window` (an unknown time only): the §4.1 segments' facts, read only when some item is undetermined; without it an
 * undetermined item's `presenceVaries` and `participantsVary` are both true.
 */
export function evaluateYogas(
  facts: YogaFacts,
  settings: Pick<YogaSettings, 'catalog' | 'gajakesari' | 'kemadruma'>,
  timeKnown: boolean,
  indeterminate?: ReadonlySet<string>,
  window?: () => YogaWindow,
): YogasResult {
  if (settings.catalog !== CATALOG) throw new Error(`yogas: unknown catalog "${String(settings.catalog)}"`)
  const yogas = CORE_1.flatMap((entry) => entry.instances(facts, settings)).map((inst) => evaluateInstance(inst, facts, timeKnown, indeterminate))
  // §4.1: the presence-level decision of each undetermined item over the window (both true without a window)
  const open = new Set(yogas.filter((y) => y.applicable === 'undetermined').map((y) => y.key))
  const records = window === undefined || open.size === 0 ? null : windowRecords(window(), settings, open)
  for (const y of yogas) {
    if (y.applicable !== 'undetermined') continue
    const r = records?.get(y.key)
    y.presenceVaries = r === undefined ? true : r.outcomes.size > 1
    y.participantsVary = r === undefined ? true : r.participants.size > 1
  }
  const keys = new Set<string>()
  for (const y of yogas) {
    if (keys.has(y.key)) throw new Error(`yogas: duplicate item key "${y.key}"`)
    keys.add(y.key)
  }
  // §5.3: present, applicable, not minor, and no listed cancellation applies; no count when the birth time is unknown
  // (the items that read the Lagna are then undetermined, so the count cannot be stated)
  const presentCount = timeKnown ? yogas.filter((y) => y.present && y.applicable === true && !y.minor && !y.cancellations.some((c) => c.applies)).length : null
  return { catalog: CATALOG, presentCount, yogas }
}

/** The pieces of a chart the yoga facts are read from (yogas §2 "Upstream"). */
export interface YogaFactSources {
  lagnaLon: number
  lons: Readonly<Record<PlanetId, number>>
  dignity: Pick<BaseChart['dignity'], 'dignity' | 'combustion' | 'grahaAspects'>
  /** `ChartResult.natures` (E10a); computed with natures.ts from `lons` when the chart has none. */
  natures: BaseChart['natures']
  vargas: Pick<BaseChart['vargas'], 'charts'>
  settings: Pick<CalcSettings, 'strength'>
}

/** yogas §2: the facts of one chart. Natures of all nine grahas come from `ChartResult.natures` (Ra, Ke `node-malefic`). */
export function yogaFactsFrom(src: YogaFactSources): YogaFacts {
  const sign = {} as Record<PlanetId, SignIndex>
  const nature = {} as Record<PlanetId, NaturalNature>
  for (const p of PLANET_IDS) sign[p] = splitLongitude(src.lons[p]).sign
  const natures = src.natures ?? computeNatures(src.lons, src.settings.strength.common).result
  const d9 = src.vargas.charts.D9
  if (d9 === undefined) throw new Error('yogas: the D9 chart was not computed')
  const dignity = {} as Record<SevenPlanetId, DignityKey>
  const combust = {} as Record<SevenPlanetId, boolean>
  const d9Sign = {} as Record<SevenPlanetId, SignIndex>
  const fullAspectSigns = {} as Record<SevenPlanetId, SignIndex[]>
  for (const p of SEVEN_PLANET_IDS) {
    dignity[p] = src.dignity.dignity[p]
    combust[p] = src.dignity.combustion[p].combust
    const pos = d9.positions[p]
    if (pos === undefined) throw new Error(`yogas: no D9 position for ${p}`)
    d9Sign[p] = pos.sign
    fullAspectSigns[p] = src.dignity.grahaAspects.filter((a) => a.from === p && a.grade === 1).map((a) => a.toSign)
  }
  for (const p of PLANET_IDS) nature[p] = natures.byPlanet[p].nature
  return { lagnaSign: splitLongitude(src.lagnaLon).sign, sign, dignity, combust, nature, d9Sign, fullAspectSigns }
}

/** The facts of a computed chart (the seam's input). */
export function yogaFactsFromChart(ctx: ChartContext, chart: BaseChart): YogaFacts {
  return yogaFactsFrom({
    lagnaLon: ctx.lagna.lon,
    lons: ctx.lons,
    dignity: chart.dignity,
    natures: chart.natures,
    vargas: chart.vargas,
    settings: ctx.settings,
  })
}

/**
 * yogas §2 facts at instant `t`, from the same upstream functions as a chart's (`bodyPositions`, the astro-core §5.1
 * Lagna, `dignityOf`, `combustion`, `computeNatures`, the D9 `vargaSign`, `grahaAspects`), for the §4.1 window
 * segments; `mercuryTie`: Mercury's nature came from the nearest-tie rule (functional §1.3 step 4).
 */
export function yogaFactsAt(t: JdUt, geo: GeoPosition, settings: CalcSettings): { facts: YogaFacts; mercuryTie: boolean } {
  const bodies = bodyPositions(t, geo, settings)
  const lons = {} as Record<PlanetId, number>
  const signs = {} as Record<PlanetId, SignIndex>
  for (const p of PLANET_IDS) {
    lons[p] = bodies[p].lon
    signs[p] = splitLongitude(lons[p]).sign
  }
  const comb = combustion(t, geo, bodies, settings, [])
  const natures = computeNatures(lons, settings.strength.common).result
  const aspects = grahaAspects(signs, settings)
  const dignity = {} as Record<SevenPlanetId, DignityKey>
  const combust = {} as Record<SevenPlanetId, boolean>
  const d9Sign = {} as Record<SevenPlanetId, SignIndex>
  const fullAspectSigns = {} as Record<SevenPlanetId, SignIndex[]>
  for (const p of SEVEN_PLANET_IDS) {
    dignity[p] = dignityOf(p, lons[p], signs, settings)
    combust[p] = comb[p].combust
    d9Sign[p] = vargaSign(lons[p], 'D9', settings)
    fullAspectSigns[p] = aspects.filter((a) => a.from === p && a.grade === 1).map((a) => a.toSign)
  }
  const nature = {} as Record<PlanetId, NaturalNature>
  for (const p of PLANET_IDS) nature[p] = natures.byPlanet[p].nature
  const me = natures.byPlanet.Me.ruleId
  return {
    facts: { lagnaSign: splitLongitude(lagnaAndMc(t, geo, settings).lagna).sign, sign: signs, dignity, combust, nature, d9Sign, fullAspectSigns },
    mercuryTie: me === 'mercury-tie-nearest' || me === 'mercury-tie-nearest-equidistant',
  }
}

/**
 * `ChartResult.yogas` (yogas §3.1): always computed for a chart. `indeterminate`: for an unknown birth time, the
 * unknown-time keys of the base chart and natures (unknown-time UT-10.6, `UnknownTimeExtension.varying`); `window`:
 * the §4.1 segments' facts (`UnknownTimeExtension.yogaWindow`).
 */
export function chartYogas(ctx: ChartContext, chart: BaseChart, indeterminate?: ReadonlySet<string>, window?: () => YogaWindow): YogasResult {
  const timeKnown = ctx.input.timeKnown !== false
  if (!timeKnown && indeterminate === undefined) throw new Error('yogas: an unknown-time chart needs its indeterminate keys (unknown-time UT-10.6)')
  return evaluateYogas(yogaFactsFromChart(ctx, chart), ctx.settings.yogas, timeKnown, indeterminate, window)
}
