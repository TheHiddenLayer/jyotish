/** Settings unit `time`: `core.time.*` (astro-core §4). W1 owner E4b (E4c and E15 consume their keys). */
import type { TimeSettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, g } from './schema'

export const DEFAULTS: TimeSettingsUnit = {
  core: {
    time: {
      mode: 'zone', // astro-core §4.1
      lmtPolicy: 'birthplaceLongitude', // astro-core §4.4 LM-5
      ambiguityResolution: 'ask', // astro-core §4.3
      jdConversion: 'utcToJd', // astro-core §4.1
      indiaHistoricalWarning: true, // astro-core §4.5
      historicalZoneWarning: true, // astro-core §4.7 ZR-2 (runtime ICU zone data; the pinned tzdb of plan E4a is deferred)
      ishtakalaGhatiUnit: 'mean24min', // plan E4 item 6
      unknownAnchor: 'localNoon', // D14
    },
  },
}

export const SCHEMA = g({
  core: g({
    time: g({
      mode: e('zone', 'fixedOffset', 'lmt'),
      lmtPolicy: e('birthplaceLongitude', 'zoneLmt'),
      ambiguityResolution: e('ask', 'earlier', 'later'),
      jdConversion: e('utcToJd', 'julday'),
      indiaHistoricalWarning: bool,
      historicalZoneWarning: bool,
      ishtakalaGhatiUnit: e('mean24min', 'dayFraction'),
      unknownAnchor: e('localNoon', 'sunrise'),
    }),
  }),
})

/** Epoch 1 (C1): keys added; none changes a computed value, so existing settings take the defaults. */
export const UPGRADES: Upgrades = {
  1: {
    added: [{ key: 'core.time.historicalZoneWarning' }, { key: 'core.time.ishtakalaGhatiUnit' }, { key: 'core.time.unknownAnchor' }],
  },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []
