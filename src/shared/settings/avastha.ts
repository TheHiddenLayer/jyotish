/** Settings unit `avastha`: `jaimini.avastha.*` (Dīptādi avasthās, jaimini-misc §11.3; plan E7 item 6). W1 owner E7c. */
import type { AvasthaSettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { e, g } from './schema'

export const DEFAULTS: AvasthaSettingsUnit = {
  jaimini: {
    avastha: { deeptadiScheme: 'bphs45' }, // jaimini-misc §11.3.1 (BPHS 45.7–9, nine states)
  },
}

export const SCHEMA = g({
  jaimini: g({
    avastha: g({ deeptadiScheme: e('bphs45', 'phaladeepika3') }),
  }),
})

/**
 * Epoch 1 (C1): group added; existing settings take the default. Dīptādi states did not exist before epoch 1, so the
 * default changes no value an upgraded profile already showed (jaimini-misc §11.3.1: no upgrade step).
 */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'jaimini.avastha' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []
