/**
 * Cross-check extension "yogas-ext" (docs/ARCHITECTURE.md "Extension registry"; spec yogas §8, extended by
 * docs/spec/redesign/IR-YO.md §6): the items of the `core@1` catalog. W1 owner E10b; the refs, labels, facts and figure
 * templates IR-YO. Oracle: oracle/py/yogas.py `yogas_ext`.
 *
 * Items in yogas §5.1 order, conditions and cancellations in the order of yogas §3; `applicabilityReason` is null when
 * absent; `flags` as yogas §5.4; every condition's `refs`, `label` and `fact` and every item's `figure` as IR-YO §2–§4,
 * copied from `ChartResult.yogas` (a missing one is an error of the section, never null). Every leaf is an integer, a
 * string, a boolean, null or an array of them, compared exactly: no TOLERANCE hook.
 */
import type { PlanetId, YogaCondition, YogaFactValue, YogaFlag, YogaRuleCheck } from '@shared/types'
import type { DumpExtContext } from './context'

export interface DumpYogaRefs {
  grahas: PlanetId[]
  houses: number[]
  signs: number[]
  from: PlanetId | 'As' | null
  count: number | null
  role: string | null
  veto: boolean
}

export interface DumpYogaCondition {
  id: string
  group: string
  factKey: string
  value: YogaFactValue
  pass: boolean
  refs: DumpYogaRefs
  label: string
  fact: string
}

export interface DumpYogaRuleCheck {
  ruleId: string
  applies: boolean
  conditions: DumpYogaCondition[]
}

export interface DumpYogaItem {
  key: string
  id: string
  catalog: string
  ruleVariant: string
  present: boolean
  applicable: boolean | 'undetermined'
  applicabilityReason: string | null
  minor: boolean
  participants: PlanetId[]
  conditions: DumpYogaCondition[]
  cancellations: DumpYogaRuleCheck[]
  modifiers: DumpYogaRuleCheck[]
  source: { text: string; ref: string }
  flags: YogaFlag[]
  figure: { template: string }
}

/** Output shape of "yogas-ext" (yogas §8). */
export interface DumpYogasExt {
  catalog: string
  ruleVariants: { gajakesari: string; kemadruma: string }
  /** null when the birth time is unknown (yogas §5.3). */
  presentCount: number | null
  items: DumpYogaItem[]
}

function condition(c: YogaCondition): DumpYogaCondition {
  const { refs, label, fact } = c
  if (refs === undefined || label === undefined || fact === undefined) throw new Error(`yogas-ext: condition "${c.id}" has no refs, label or fact (IR-YO §6)`)
  return {
    id: c.id,
    group: c.group,
    factKey: c.factKey,
    value: Array.isArray(c.value) ? ([...c.value] as YogaFactValue) : c.value,
    pass: c.pass,
    refs: {
      grahas: [...refs.grahas],
      houses: [...refs.houses],
      signs: [...refs.signs],
      from: refs.from,
      count: refs.count,
      role: refs.role,
      veto: refs.veto,
    },
    label,
    fact,
  }
}

const ruleCheck = (r: YogaRuleCheck): DumpYogaRuleCheck => ({ ruleId: r.ruleId, applies: r.applies, conditions: r.conditions.map(condition) })

export function yogasExtDump(ctx: DumpExtContext): DumpYogasExt {
  const { yogas, settings } = ctx.chart
  if (yogas === undefined) throw new Error('yogas-ext: ChartResult.yogas was not computed')
  return {
    catalog: yogas.catalog,
    ruleVariants: { gajakesari: settings.yogas.gajakesari, kemadruma: settings.yogas.kemadruma },
    presentCount: yogas.presentCount,
    items: yogas.yogas.map((y) => {
      if (y.figure === undefined) throw new Error(`yogas-ext: item "${y.key}" has no figure template (IR-YO §6)`)
      return {
        key: y.key,
        id: y.id,
        catalog: y.catalog,
        ruleVariant: y.ruleVariant,
        present: y.present,
        applicable: y.applicable,
        applicabilityReason: y.applicabilityReason ?? null,
        minor: y.minor,
        participants: [...y.participants],
        conditions: y.conditions.map(condition),
        cancellations: y.cancellations.map(ruleCheck),
        modifiers: y.modifiers.map(ruleCheck),
        source: { text: y.source.text, ref: y.source.ref },
        flags: [...y.flags],
        figure: { template: y.figure.template },
      }
    }),
  }
}
