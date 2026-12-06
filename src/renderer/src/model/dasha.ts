/**
 * Dasha display helpers (display §8.2, §9.6). The display never computes dasha dates; it only finds the running
 * period with the half-open rule start ≤ now < end.
 */
import type { DashaKey, DashaPeriod, DashaSystem, PointId, YoginiName } from '@shared/types'

/** display §8.2: current period is start ≤ now < end. */
export function isCurrentPeriod(p: Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>, now: number): boolean {
  return p.startJdUt <= now && now < p.endJdUt
}

export function findCurrent<T extends Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>>(periods: readonly T[], now: number): T | null {
  for (const p of periods) if (isCurrentPeriod(p, now)) return p
  return null
}

/** Running path from MD down to the deepest loaded level. */
export function currentPath(periods: readonly DashaPeriod[], now: number): DashaPeriod[] {
  const out: DashaPeriod[] = []
  let level: readonly DashaPeriod[] | undefined = periods
  while (level && level.length) {
    const c: DashaPeriod | null = findCurrent(level, now)
    if (!c) break
    out.push(c)
    level = c.children
  }
  return out
}

/** Stable id of a period inside its tree. */
export function periodId(p: Pick<DashaPeriod, 'path' | 'startJdUt'>): string {
  return `${p.path.join('/')}@${p.startJdUt}`
}

export const PLANET_KEYS = new Set<string>(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
export const YOGINI_KEYS = new Set<string>(['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata'])

export type DashaRuler =
  | { kind: 'planet'; id: PointId }
  | { kind: 'yogini'; name: YoginiName }
  | { kind: 'sign'; sign0: number }

export function dashaRuler(system: DashaSystem, key: DashaKey): DashaRuler {
  if (typeof key === 'number') return { kind: 'sign', sign0: key }
  if (system === 'yogini' && YOGINI_KEYS.has(key)) return { kind: 'yogini', name: key as YoginiName }
  return { kind: 'planet', id: key as PointId }
}

/** Visible window for the timeline: whole tree span, or the given period. */
export function treeSpan(periods: readonly DashaPeriod[]): { jd0: number; jd1: number } | null {
  const first = periods[0]
  const last = periods[periods.length - 1]
  if (!first || !last) return null
  return { jd0: first.startJdUt, jd1: last.endJdUt }
}
