/**
 * Lazy expansion of deeper dasha levels (docs/spec/dashas.md §2.4) and the child rule of each system. Kept apart from
 * `index.ts` so that the running-period lookup (`at.ts`, §2.5) can use it without an import cycle.
 */
import type { CalcSettings, DashaPeriod, DashaSystem, ExpandDashaRequest } from '@shared/types'
import { type ChildSpec, type DashaEphemeris, DashaError, expandRecursive, makeContext } from './common'
import { vimshottariChildren } from './vimshottari'
import { yoginiChildrenFor } from './yogini'
import { ashtottariChildrenFor } from './ashtottari'
import { charaChildren } from './chara'

/** The child rule of each system (spec dashas §2.3, §3, §4.3, §5.6). */
export function childRuleFor(
  system: DashaSystem,
  settings: CalcSettings,
): (parent: DashaPeriod) => { children: ChildSpec[]; total: number } | null {
  switch (system) {
    case 'vimshottari':
      return vimshottariChildren
    case 'yogini':
      return yoginiChildrenFor(settings)
    case 'ashtottari':
      return ashtottariChildrenFor(settings)
    case 'chara':
      return charaChildren
  }
}

/**
 * Lazy expansion (spec dashas §2.4): returns the children of `req.parent`, nested `req.depth` levels deep, bounded
 * by the system's configured maximum level. Pure; the request's parent is not mutated. Boundaries are bit-identical
 * to an eager computation because each child depends only on its parent's start/end year offsets and the tree's year
 * model (spec dashas §1.1, §1.2): `req.calendarZone` must be the tree's own under `calendarYear` (§1.2.2).
 */
export function expandDasha(req: ExpandDashaRequest, eph?: DashaEphemeris): DashaPeriod[] {
  if (!Number.isInteger(req.depth) || req.depth < 1) throw new DashaError('INVALID_INPUT', `expandDasha: depth must be ≥ 1, got ${req.depth}`)
  const ctx = makeContext(req.parent.system, req.jdBirthUt, req.settings, eph, req.calendarZone)
  const copy: DashaPeriod = { ...req.parent }
  delete copy.children
  expandRecursive(ctx, [copy], req.depth, childRuleFor(req.parent.system, req.settings))
  return copy.children ?? []
}
