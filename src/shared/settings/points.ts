/** Settings unit `points`: `points.*` (special points and argalā, spec points §0.4). W1 owner E9. */
import type { PointsSettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, g } from './schema'

export const DEFAULTS: PointsSettingsUnit = {
  points: {
    avayogi: 'plus186d40', // points §3.3 (JHora)
    // points §7.4 (no reversal; rahuReversal acts only together with ketuReversal) and §7.5 (counts decide)
    argala: { ketuReversal: false, rahuReversal: false, tieBreak: 'none' },
  },
}

export const SCHEMA = g({
  points: g({
    avayogi: e('plus186d40', 'sixthNakshatra'),
    argala: g({ ketuReversal: bool, rahuReversal: bool, tieBreak: e('none') }),
  }),
})

/**
 * Epoch 1 (C1): group added whole. Nothing has shipped with it, so `argala.rahuReversal` (added by E9, points §0.4) is
 * inside the group added at epoch 1 and needs no entry of its own: existing settings take the defaults.
 */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'points' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []
