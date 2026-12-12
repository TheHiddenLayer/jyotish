/** Settings unit `yogas`: `yogas.*` (natures, functional natures and yogas, plan E10; D7, D8). W1 owners E10a/E10b. */
import type { YogaSettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { e, g } from './schema'

export const DEFAULTS: YogaSettingsUnit = {
  yogas: {
    catalog: 'core@1', // plan E10 item 3
    gajakesari: 'bphs-36.3', // D7
    kemadruma: 'bphs-37.11', // D7
    functional: { basis: 'bphs34-table' }, // D8
  },
}

export const SCHEMA = g({
  yogas: g({
    catalog: e('core@1'),
    gajakesari: e('bphs-36.3', 'moon-kendra'),
    kemadruma: e('bphs-37.11', 'bj-13.3'),
    functional: g({ basis: e('bphs34-table', 'derived') }),
  }),
})

/** Epoch 1 (C1): group added; nothing computes from it yet, so existing settings take the defaults. */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'yogas' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []
