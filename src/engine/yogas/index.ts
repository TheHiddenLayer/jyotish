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
  YogaCondition,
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
import { evaluateRule, flagsOf, participantsOf, ruleKeysRead, ruleReadsLagna, validateRule, walkRule, type Rule } from './dsl'
import type { YogaFacts } from './facts'
import { describeConditions, figureTemplate, statedValue, type DescribedItem } from './figures'

export type { YogaFacts } from './facts'
export { COMBUST_READ, CORE_1_IDS } from './catalog'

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
}

/** IR-YO §4.4: what one condition of a working-moment rule states (`statedValue`) and passes, per alternative. */
type ConditionRecord = { stated: Set<string>; pass: Set<boolean> }

/** IR-YO §4.4: one working-moment rule over the window: its conditions by id, and whether it holds. */
type RuleRecord = { rule: Rule; conditions: Map<string, ConditionRecord>; holds: Set<boolean> }

/**
 * yogas §4.1 and IR-YO §4.4 for one undetermined item: the outcomes and participant lists of the item the catalog emits
 * on each alternative, and what its working-moment rule (`own`) and cancellation rules take there.
 */
type WindowRecord = { outcomes: Set<string>; participants: Set<string>; own: RuleRecord; cancellations: RuleRecord[] }

const ruleRecord = (rule: Rule): RuleRecord => ({
  rule,
  conditions: new Map(rule.flatMap((g) => g.any.map((c) => [c.id, { stated: new Set<string>(), pass: new Set<boolean>() }] as const))),
  holds: new Set(),
})

/**
 * IR-YO §4.4: evaluates a working-moment rule on one alternative's facts into its record, by the same walk as
 * `evaluateRule` (`walkRule`) but with no fact key or condition built.
 */
function recordRule(rec: RuleRecord, facts: YogaFacts): void {
  const holds = walkRule(rec.rule, facts, (c, value, pass) => {
    const r = rec.conditions.get(c.id)
    if (r === undefined) throw new Error(`yogas: condition "${c.id}" has no window record`)
    r.stated.add(statedValue(c.check, value, facts))
    r.pass.add(pass)
  })
  rec.holds.add(holds)
}

/**
 * IR-YO §4.4: sets `valueVaries` and `passVaries` on the conditions of one working-moment rule of an undetermined item
 * and returns whether its outcome (`applies`) varies. Without a window (`rec` undefined) each is true, except where
 * §4.4's consequences decide it whatever the window: a null value, and the pass of a test `always`.
 */
function markRule(rule: Rule, conditions: readonly YogaCondition[], rec: RuleRecord | undefined): boolean {
  const checks = rule.flatMap((g) => g.any)
  conditions.forEach((c, i) => {
    const r = rec?.conditions.get(c.id)
    if (rec !== undefined && r === undefined) throw new Error(`yogas: condition "${c.id}" has no window record`)
    c.valueVaries = r === undefined ? c.value !== null : r.stated.size > 1
    c.passVaries = r === undefined ? c.value !== null && checks[i]?.check.test.op !== 'always' : r.pass.size > 1
  })
  return rec === undefined || rec.holds.size > 1
}

/** The alternatives of one segment's facts: every Lagna sign when it is free. */
function alternativesOf(base: YogaFacts, window: YogaWindow): YogaFacts[] {
  return window.lagnaFree ? Array.from({ length: 12 }, (_, s) => ({ ...base, lagnaSign: s })) : [base]
}

/**
 * yogas §4.1: for each undetermined item of `open` (by key, its working-moment instance), the outcomes (`absent`, or
 * `present|id|cancelled`) and the participant lists it takes over the window's segments, the catalog evaluated on each
 * segment's facts (an item the catalog does not emit there is absent, with no participants). IR-YO §4.4: on the same
 * alternatives, what the item's working-moment rule and cancellation rules take, wherever the catalog emits it or not.
 */
function windowRecords(window: YogaWindow, settings: Pick<YogaSettings, 'gajakesari' | 'kemadruma'>, open: ReadonlyMap<string, YogaInstance>): Map<string, WindowRecord> {
  const out = new Map<string, WindowRecord>()
  for (const [k, inst] of open) out.set(k, { outcomes: new Set(), participants: new Set(), own: ruleRecord(inst.rule), cancellations: inst.cancellations.map((c) => ruleRecord(c.rule)) })
  for (const base of window.facts) {
    const insts0 = CORE_1.flatMap((entry) => entry.instances(base, settings))
    for (const facts of alternativesOf(base, window)) {
      const emitted = new Map<string, YogaInstance>()
      for (const inst of facts === base ? insts0 : CORE_1.flatMap((entry) => entry.instances(facts, settings))) if (open.has(inst.key)) emitted.set(inst.key, inst)
      for (const [k, rec] of out) {
        recordRule(rec.own, facts)
        for (const c of rec.cancellations) recordRule(c, facts)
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
 * undetermined item's `presenceVaries` and `participantsVary` are both true, and IR-YO §4.4's per-condition fields
 * true but where a null value or a test `always` decides them.
 */
export function evaluateYogas(
  facts: YogaFacts,
  settings: Pick<YogaSettings, 'catalog' | 'gajakesari' | 'kemadruma'>,
  timeKnown: boolean,
  indeterminate?: ReadonlySet<string>,
  window?: () => YogaWindow,
): YogasResult {
  if (settings.catalog !== CATALOG) throw new Error(`yogas: unknown catalog "${String(settings.catalog)}"`)
  const insts = CORE_1.flatMap((entry) => entry.instances(facts, settings))
  const yogas = insts.map((inst) => evaluateInstance(inst, facts, timeKnown, indeterminate))
  // §4.1 and IR-YO §4.4: the decisions of each undetermined item over the window (true without a window)
  const open = new Map<string, YogaInstance>()
  insts.forEach((inst, i) => {
    if (yogas[i]?.applicable === 'undetermined') open.set(inst.key, inst)
  })
  const records = window === undefined || open.size === 0 ? null : windowRecords(window(), settings, open)
  insts.forEach((inst, i) => {
    const y = yogas[i]
    if (y?.applicable !== 'undetermined') return
    const r = records?.get(y.key)
    y.presenceVaries = r === undefined ? true : r.outcomes.size > 1
    y.participantsVary = r === undefined ? true : r.participants.size > 1
    markRule(inst.rule, y.conditions, r?.own)
    inst.cancellations.forEach((c, j) => {
      const check = y.cancellations[j]
      if (check === undefined || check.ruleId !== c.ruleId) throw new Error(`yogas: ${y.key}: cancellation "${c.ruleId}" is out of order`)
      check.appliesVaries = markRule(c.rule, check.conditions, r?.cancellations[j])
    })
  })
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
