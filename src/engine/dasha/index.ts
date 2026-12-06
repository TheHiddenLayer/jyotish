/**
 * Dasha systems (docs/spec/dashas.md): Vimshottari (§2), Yogini (§3), Ashtottari (§4), Chara (§5).
 * All instants are JD UT. Deeper levels are generated lazily (§2.4) with `expandDasha`; `runningPath` returns the
 * running period at every level (§2.5, half-open intervals §0.2).
 */
import type {
  CalcSettings,
  DashaPeriod,
  DashaSystem,
  DashaTree,
  DashasResult,
  ExpandDashaRequest,
  JdUt,
  PlanetId,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { splitLongitude } from '@engine/math'
import { type ChildSpec, type DashaEphemeris, DashaError, expandRecursive, makeContext } from './common'
import { vimshottari, vimshottariChildren } from './vimshottari'
import { yogini, yoginiChildrenFor } from './yogini'
import { ashtottari, ashtottariChildrenFor } from './ashtottari'
import { chara, charaChartFromLongitudes, charaChildren } from './chara'

export * from './common'
export * from './balance'
export * from './vimshottari'
export * from './yogini'
export * from './ashtottari'
export * from './chara'
export { seDashaEphemeris } from './ephemerisProvider'

/** Chart quantities the dashas need (spec dashas preamble). */
export interface DashaChartInput {
  jdBirthUt: JdUt
  /** Sidereal Lagna longitude (Chara seed, Ashtottari applicability, Vimshottari lagna seed). */
  lagnaLon: number
  /** Sidereal D1 longitudes of the nine grahas (Moon = λ_MO; Ketu = Rahu + 180°, node type per settings). */
  lons: Readonly<Record<PlanetId, number>>
  /** Panchanga paksha at birth (Ashtottari `pakshaDayNight` only). */
  paksha?: 'shukla' | 'krishna' | null
  /** Day/night birth (Ashtottari `pakshaDayNight` only); null when polar. */
  dayNight?: 'day' | 'night' | null
}

/**
 * Computes all four dasha trees, eagerly to `min(2, levels)` levels each. `eph` is required only for
 * `balanceMethod = "time"` or `yearLength = "trueSolarSidereal"` (use `seDashaEphemeris(settings, geo)`).
 */
export function computeDashas(input: DashaChartInput, settings: CalcSettings, eph?: DashaEphemeris): DashasResult {
  for (const p of PLANET_IDS) {
    if (!Number.isFinite(input.lons[p])) throw new DashaError('INVALID_INPUT', `longitude of ${p} is not finite`)
  }
  if (!Number.isFinite(input.lagnaLon)) throw new DashaError('INVALID_INPUT', 'lagna longitude is not finite')
  const moonLon = input.lons.Mo
  const signs = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) signs[p] = splitLongitude(input.lons[p]).sign
  const lagnaSign = splitLongitude(input.lagnaLon).sign
  return {
    vimshottari: vimshottari({ jdBirthUt: input.jdBirthUt, moonLon, lagnaLon: input.lagnaLon }, settings, eph),
    yogini: yogini({ jdBirthUt: input.jdBirthUt, moonLon }, settings, eph),
    ashtottari: ashtottari(
      { jdBirthUt: input.jdBirthUt, moonLon, lagnaSign, signs, paksha: input.paksha ?? null, dayNight: input.dayNight ?? null },
      settings,
      eph,
    ),
    chara: chara(
      { jdBirthUt: input.jdBirthUt, lagnaLon: input.lagnaLon, chart: charaChartFromLongitudes(input.lagnaLon, input.lons) },
      settings,
      eph,
    ),
  }
}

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
 * to an eager computation because each child depends only on its parent's start/end (spec dashas §1.1).
 */
export function expandDasha(req: ExpandDashaRequest, eph?: DashaEphemeris): DashaPeriod[] {
  if (!Number.isInteger(req.depth) || req.depth < 1) throw new DashaError('INVALID_INPUT', `expandDasha: depth must be ≥ 1, got ${req.depth}`)
  const ctx = makeContext(req.parent.system, req.jdBirthUt, req.settings, eph)
  const copy: DashaPeriod = { ...req.parent }
  delete copy.children
  expandRecursive(ctx, [copy], req.depth, childRuleFor(req.parent.system, req.settings))
  return copy.children ?? []
}

/**
 * spec dashas §2.5 running(jd): descends from level 1, picking at each level the child with start ≤ jd < end
 * (half-open, §0.2). Missing levels are generated lazily (the tree is not mutated). Returns one period per level,
 * down to `levels` (default: the tree's configured maximum); empty if jd is outside the timeline.
 */
export function runningPath(
  tree: DashaTree,
  jd: JdUt,
  settings: CalcSettings,
  eph?: DashaEphemeris,
  levels: number = tree.maxLevels,
): DashaPeriod[] {
  const out: DashaPeriod[] = []
  let list: DashaPeriod[] = tree.periods
  for (let level = 1; level <= Math.min(levels, tree.maxLevels); level++) {
    const p = list.find((x) => x.startJdUt <= jd && jd < x.endJdUt)
    if (p === undefined) break
    out.push(p)
    if (level === Math.min(levels, tree.maxLevels)) break
    list = p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: tree.jdBirthUt, settings }, eph)
  }
  return out
}
