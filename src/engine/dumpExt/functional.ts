/**
 * Cross-check extension "functional-ext" (docs/ARCHITECTURE.md "Extension registry"; spec functional §3): natural and
 * functional natures. W1 owner E10a. Oracle: oracle/py/functional.py `functional_ext`.
 *
 * - `natures`: `ChartResult.natures` for the nine grahas (functional §1), with the record's basis flattened.
 * - `natureWarnings`: the chart's `NATURE_TIE_BREAK` warnings (§1.4; none or one), without the message.
 * - `functional`: `ChartResult.functional` (§2) for Su..Sa.
 *
 * Every value is discrete and compared exactly: no TOLERANCE hook.
 */
import type { FunctionalPlanet, FunctionalVerdict, NaturalNature, PlanetId, SevenPlanetId } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import type { DumpExtContext } from './context'

export interface DumpNature {
  nature: NaturalNature
  ruleId: string
  coTenants: PlanetId[]
  tieBreakUsed: boolean
}

export interface DumpNatureWarning {
  code: 'NATURE_TIE_BREAK'
  severity: 'info'
  data: { ruleId: string; decidedBy: PlanetId | null }
}

export interface DumpFunctionalPlanet {
  verdict: FunctionalVerdict
  ref: string
  housesRuled: number[]
  flags: FunctionalPlanet['flags']
  trace: string[]
  conflict: boolean
}

/** Output shape of "functional-ext" (functional §3). */
export interface DumpFunctionalExt {
  natures: Record<PlanetId, DumpNature>
  natureWarnings: DumpNatureWarning[]
  functional: {
    lagnaSign: number
    basis: string
    byPlanet: Record<SevenPlanetId, DumpFunctionalPlanet>
  }
}

const isPlanetId = (x: unknown): x is PlanetId => typeof x === 'string' && (PLANET_IDS as readonly string[]).includes(x)

export function functionalExtDump(ctx: DumpExtContext): DumpFunctionalExt {
  const { natures, functional, warnings } = ctx.chart
  if (natures === undefined) throw new Error('functional-ext: ChartResult.natures was not computed')
  if (functional === undefined) throw new Error('functional-ext: ChartResult.functional was not computed')

  const nat = {} as Record<PlanetId, DumpNature>
  for (const p of PLANET_IDS) {
    const r = natures.byPlanet[p]
    nat[p] = { nature: r.nature, ruleId: r.ruleId, coTenants: [...r.basis.coTenants], tieBreakUsed: r.basis.tieBreakUsed }
  }

  const natureWarnings: DumpNatureWarning[] = []
  for (const w of warnings) {
    if (w.code !== 'NATURE_TIE_BREAK') continue
    const ruleId = w.data?.ruleId
    const decidedBy = w.data?.decidedBy
    if (w.severity !== 'info' || typeof ruleId !== 'string' || !(decidedBy === null || isPlanetId(decidedBy))) {
      throw new Error('functional-ext: malformed NATURE_TIE_BREAK warning (functional §1.4)')
    }
    natureWarnings.push({ code: 'NATURE_TIE_BREAK', severity: 'info', data: { ruleId, decidedBy } })
  }

  const byPlanet = {} as Record<SevenPlanetId, DumpFunctionalPlanet>
  for (const p of SEVEN_PLANET_IDS) {
    const r = functional.byPlanet[p]
    if (r === undefined) throw new Error(`functional-ext: no functional record for ${p}`)
    byPlanet[p] = {
      verdict: r.verdict,
      ref: r.ref,
      housesRuled: [...r.housesRuled],
      flags: {
        yogakaraka: r.flags.yogakaraka,
        rajayogaKaraka: r.flags.rajayogaKaraka,
        maraka: r.flags.maraka,
        badhaka: r.flags.badhaka,
        kendradhipati: r.flags.kendradhipati,
      },
      trace: [...r.trace],
      conflict: r.conflict,
    }
  }

  return {
    natures: nat,
    natureWarnings,
    functional: { lagnaSign: functional.lagnaSign, basis: functional.basis, byPlanet },
  }
}
