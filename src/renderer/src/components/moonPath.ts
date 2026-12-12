/**
 * The Moon porthole's geometry (MoonDisc; kept in a .ts module so test/ui can test it without JSX). It draws the
 * engine's lit fraction (`bodies.Mo.phase`, astro-core §2.8) and computes no astrology (D24).
 *
 * A crescent, or a gibbous Moon's dark limb, never draws thinner than MIN_SLIVER px (k is raised to MIN_SLIVER / 2r),
 * so a 2 % Moon still reads as "a sliver lit" at 16 px; exact new and full Moons stay exact.
 */
import type { MoonPhase } from '@shared/types'

export const MIN_SLIVER = 1.5

const r1 = (v: number): number => Math.round(v * 10) / 10

/** The unlit disc's radius in a porthole of `size` px (a 1 px rim inside the box). */
export function moonDiscRadius(size: number): number {
  return r1(size / 2 - 1)
}

/** The lit part's path for a disc of `size` px. */
export function moonLitPath(phase: Pick<MoonPhase, 'illuminatedFraction' | 'waxing'>, size: number): string {
  const k = phase.illuminatedFraction
  const r = size / 2 - 1
  const c = size / 2
  const kMin = MIN_SLIVER / (2 * r)
  // The sliver is 2kr wide (a crescent) or 2(1 − k)r (a gibbous Moon's dark limb).
  const kd = k > 0.0005 && k < kMin ? kMin : k < 0.9995 && k > 1 - kMin ? 1 - kMin : k
  const rx = Math.abs(1 - 2 * kd) * r
  const s1 = phase.waxing ? 1 : 0
  const term = k < 0.5 ? (phase.waxing ? 0 : 1) : phase.waxing ? 1 : 0
  return `M${c} ${r1(c - r)}A${r1(r)} ${r1(r)} 0 0 ${s1} ${c} ${r1(c + r)}A${r1(rx)} ${r1(r)} 0 0 ${term} ${c} ${r1(c - r)}Z`
}
