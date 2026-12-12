/** Settings unit `transits`: `transits.*` (ledger, Saturn cycle, gocara; docs/spec/transits.md §9). W1 owner E13a. */
import type { TransitSettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { e, g } from './schema'

export const DEFAULTS: TransitSettingsUnit = {
  transits: {
    sadeSati: { basis: 'sign' }, // transits §4.3 (Drik Panchang, AstroSage); 'degreeWindow' is UNVERIFIED
    kantaka: { reference: 'moon' }, // transits §4.4 (Phaladīpikā 26.1 frame): 4, 7, 10; 'lagna' (1, 4, 7, 10) is UNVERIFIED
    // transits §5.2, DISPUTED: both nodes take the Sun's row (3, 6, 10, 11), Phaladīpikā 26.2 (tigmāṃśuvad bhoginau,
    // the two serpents like the Sun; Sastri tr., Adh. XXVI śl. 2: printed p. 286, p. 321 in wisdomlib's numbering,
    // transits §0.2), per the orchestrator ruling of 2026-12-08 (docs/plan/SCOPE.md, ruling 1), which overrides
    // plan-final E13a. 'asSaturn' (both nodes as Saturn: plan-fixes E13 item 3, NORTH-STAR §2.23 ★) has no verse
    // located and raises UNVERIFIED_RULE when chosen. Epoch 1 has not shipped, so the default needs no DEFAULT_CHANGES
    // entry (§9).
    gochara: { nodes: 'asSun' },
    vedha: { nodes: 'excluded' }, // transits §5.4 (Phaladīpikā 26.3–26.8); 'included' is a [CONVENTION]
  },
}

export const SCHEMA = g({
  transits: g({
    sadeSati: g({ basis: e('sign', 'degreeWindow') }),
    kantaka: g({ reference: e('moon', 'lagna') }),
    gochara: g({ nodes: e('asSun', 'asSaturn') }),
    vedha: g({ nodes: e('excluded', 'included') }),
  }),
})

/**
 * Epoch 1 (C1): group added; nothing computed from it before E13a, and epoch 1 has not shipped, so the new key
 * `transits.gochara.nodes` and the renamed value of `transits.vedha.nodes` ('asSaturn' → 'included') are covered by
 * the group's `added` entry (transits §9).
 */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'transits' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []
