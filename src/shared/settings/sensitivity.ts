/**
 * Settings unit `sensitivity` (astro-core §1.4.9; W1 owner E12): `core.birthTimeUncertaintySec`, the birth-time
 * uncertainty U of the stability windows (astro-core §1.4.2).
 *
 * Defaults epoch 1 (D21, D37): `core.birthTimeUncertaintySec` is added (C1) and `core.boundaryWarningArcmin` (the former
 * arc test, default 2′) is REMOVED with no `mapTo`: an arc has no time equivalent (2′ is about 8 s of Lagna motion and
 * about 4 min of Moon motion). The one carried-over choice is "off": the `migrate` step below turns a stored 0 into
 * `birthTimeUncertaintySec = 0`, so a user who had switched the warnings off keeps them off.
 */
import type { SensitivitySettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, UpgradeContext, Upgrades } from './schema'
import { g, getAt, hasAt, num, setAt } from './schema'

export const DEFAULTS: SensitivitySettingsUnit = {
  core: {
    birthTimeUncertaintySec: 300, // astro-core §1.4.2 (PF E12 item 2; the smallest non-exact intake preset, ±5 min)
  },
}

export const SCHEMA = g({
  core: g({
    // astro-core §1.4.9: whole seconds 0 .. 6 h (the Lagna horizon H of §1.4.3).
    birthTimeUncertaintySec: num(0, 21600, true),
  }),
})

const ARC_KEY = 'core.boundaryWarningArcmin'
const U_KEY = 'core.birthTimeUncertaintySec'

/**
 * astro-core §1.4.9 `UPGRADES[1].migrate` (idempotent; runs before epoch 1's REMOVED and `added`): a stored arc
 * threshold of exactly 0 (the arc warnings switched off) and no stored uncertainty give `birthTimeUncertaintySec = 0`.
 * Any other arc value is dropped silently by REMOVED, and `added` then fills the default.
 */
export function migrateBoundaryWarningOff(raw: Record<string, unknown>, ctx: UpgradeContext): void {
  if (getAt(raw, ARC_KEY) !== 0 || hasAt(raw, U_KEY)) return
  if (setAt(raw, U_KEY, 0)) ctx.note(`${ARC_KEY} = 0 (boundary warnings off) kept as ${U_KEY} = 0`)
}

/** Epoch 1: `birthTimeUncertaintySec` added (C1); the arc threshold's "off" carried over, then the key removed (E12). */
export const UPGRADES: Upgrades = {
  1: { migrate: migrateBoundaryWarningOff, added: [{ key: U_KEY }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

/** astro-core §1.4.9 (D37): dropped silently; no `mapTo` (no time equivalent of an arc). */
export const REMOVED: readonly RemovedKey[] = [{ key: ARC_KEY, epoch: 1 }]
