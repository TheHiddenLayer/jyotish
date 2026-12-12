/**
 * Running-period lookup `dashaAt` (docs/spec/dashas.md §2.5; plan E14; D24: the engine's single implementation of
 * "which periods run at instant t", for every system). The renderer never searches a tree itself.
 */
import type { CalcSettings, DashaAtResult, DashaAtSide, DashaPeriod, DashaTree, JdUt } from '@shared/types'
import { type DashaEphemeris, DashaError } from './common'
import { expandDasha } from './expand'

export interface DashaAtOptions {
  /** Levels to return; DEFAULT min(3, tree.maxLevels) (MD / AD / PD); clamped to 1 … tree.maxLevels. */
  depth?: number
  /** 'right' (DEFAULT): start ≤ t < end, the period running at t. 'left': start < t ≤ end, the period just before t. */
  side?: DashaAtSide
  /** The settings the tree was built with (lazy expansion below the eager levels, §2.4). */
  settings: CalcSettings
  /** Needed for lazy levels under `trueSolarSidereal` and `balanceMethod = "time"` (as `expandDasha`). */
  eph?: DashaEphemeris
}

function matches(p: DashaPeriod, t: JdUt, side: DashaAtSide): boolean {
  // §2.5: half-open on the chosen side; a zero-length period (start = end, §5.4) never matches either way.
  return side === 'right' ? p.startJdUt <= t && t < p.endJdUt : p.startJdUt < t && t <= p.endJdUt
}

/** The period without its children (all other §0.5 fields kept). */
function bare(p: DashaPeriod): DashaPeriod {
  const out: DashaPeriod = { ...p }
  delete out.children
  return out
}

/**
 * spec dashas §2.5 `dashaAt(tree, t, {depth, side})`: the chain MD → AD → PD … running at `t`. Each level's
 * children come from the tree when it has them, else from the system's child rule through lazy expansion (§2.4),
 * bit-identical to an eager tree. Outside the timeline the chain is empty and `status` says which side.
 */
export function dashaAt(tree: DashaTree, t: JdUt, opts: DashaAtOptions): DashaAtResult {
  if (!Number.isFinite(t)) throw new DashaError('INVALID_INPUT', `dashaAt: instant must be finite, got ${t}`)
  const side: DashaAtSide = opts.side ?? 'right'
  if (side !== 'right' && side !== 'left') throw new DashaError('INVALID_INPUT', `dashaAt: side must be 'right' or 'left'`)
  const requested = opts.depth ?? Math.min(3, tree.maxLevels)
  if (!Number.isInteger(requested)) throw new DashaError('INVALID_INPUT', `dashaAt: depth must be an integer, got ${requested}`)
  const depth = Math.max(1, Math.min(requested, tree.maxLevels))
  const chain: DashaPeriod[] = []
  let list: DashaPeriod[] = tree.periods
  for (let level = 1; level <= depth; level++) {
    const p = list.find((x) => matches(x, t, side)) // at most one: siblings tile their parent exactly (§1.1, §5.6)
    if (p === undefined) break
    chain.push(bare(p))
    if (level < depth) {
      list =
        p.children ??
        expandDasha({ parent: p, depth: 1, jdBirthUt: tree.jdBirthUt, settings: opts.settings, calendarZone: tree.calendarZone }, opts.eph)
    }
  }
  let status: DashaAtResult['status']
  const first = tree.periods[0]
  if (first === undefined) status = 'noTimeline'
  else if (chain.length > 0) status = 'running'
  else if (side === 'right' ? t < first.startJdUt : t <= first.startJdUt) status = 'beforeTimeline'
  else status = 'afterTimeline'
  return { system: tree.system, jdUt: t, side, depth, status, chain }
}

/**
 * spec dashas §2.5 next change after `t` at levels ≤ depth: `chain[last].endJdUt` of `dashaAt(t, right)` (every
 * ancestor ends at or after its child's end). `null` outside the timeline.
 */
export function nextDashaChange(tree: DashaTree, t: JdUt, opts: DashaAtOptions): JdUt | null {
  const r = dashaAt(tree, t, { ...opts, side: 'right' })
  return r.chain.at(-1)?.endJdUt ?? null
}

/**
 * spec dashas §2.5 previous change strictly before `t` at levels ≤ depth: `chain[last].startJdUt` if it is < t,
 * else `dashaAt(t, left).chain[last].startJdUt`. `null` when there is none inside the timeline.
 */
export function previousDashaChange(tree: DashaTree, t: JdUt, opts: DashaAtOptions): JdUt | null {
  const r = dashaAt(tree, t, { ...opts, side: 'right' })
  const last = r.chain.at(-1)
  if (last !== undefined && last.startJdUt < t) return last.startJdUt
  return dashaAt(tree, t, { ...opts, side: 'left' }).chain.at(-1)?.startJdUt ?? null
}
