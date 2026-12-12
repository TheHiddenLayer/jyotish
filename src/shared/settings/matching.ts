/**
 * Settings unit `matching`: `matching.*` (natal Kuja dosha, Aṣṭakūṭa and the doṣa exceptions; spec
 * docs/spec/compatibility.md §0.4; D12). W1 owner E11.
 *
 * The whole group was added at defaults epoch 1 (`UPGRADES[1].added = [{key: 'matching'}]`), so every key here is
 * covered by that entry and needs no further UPGRADES, DEFAULT_CHANGES or REMOVED entry (compatibility §0.4). Enum
 * arrays are sets: their order is ignored (the engine lists rules in catalog order), and a duplicate entry is rejected
 * by the schema (`enumArray`: "duplicate entries"), as the oracle rejects it too.
 */
import type {
  BhakootExceptionValue,
  GanaExceptionValue,
  KujaCancellationValue,
  KujaReference,
  MatchingSettingsUnit,
  NadiExceptionValue,
} from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { e, enumArray, g } from './schema'

/** compatibility §4.3: Lagna, Moon, Venus (catalog order). */
export const KUJA_REFERENCE_VALUES: readonly KujaReference[] = ['As', 'Mo', 'Ve']

/** compatibility §4.4 catalog order. */
export const KUJA_CANCELLATION_VALUES: readonly KujaCancellationValue[] = [
  'houseSign',
  'leoAquarius',
  'ownExalt',
  'yutiJupiterMoon',
  'jupiterMercury',
  'cancerLeo',
  'parijata',
  'pisAqMc',
]

/** compatibility §3.1 catalog order. */
export const NADI_EXCEPTION_VALUES: readonly NadiExceptionValue[] = ['rashiAikya', 'nakshatraAikya', 'padaBheda']

/** compatibility §3.2 catalog order. */
export const BHAKOOT_EXCEPTION_VALUES: readonly BhakootExceptionValue[] = [
  'ekadhipatya',
  'rashishaMaitri',
  'amsheshaMaitri',
  'amsheshaBalaMaitri',
  'taraShuddhi',
  'rashiVashya',
  'mitraShadashtaka',
  'shubhaDvirdvadasha',
]

/** compatibility §3.3 catalog order. */
export const GANA_EXCEPTION_VALUES: readonly GanaExceptionValue[] = ['lordsMaitri', 'garga', 'rashiAikya']

export const DEFAULTS: MatchingSettingsUnit = {
  matching: {
    kuja: {
      houseSet: 'lagneVyaye', // compatibility §4.1 (D12)
      houseBasis: 'wholeSign', // §4.2 (D12)
      references: ['As', 'Mo', 'Ve'], // §4.3
      // §4.4: the five rules on by default; cancerLeo, parijata and pisAqMc are off (§10 items 17, 18).
      cancellations: ['houseSign', 'leoAquarius', 'ownExalt', 'yutiJupiterMoon', 'jupiterMercury'],
    },
    ashtakoota: {
      varnaSame: 'full', // §2.1 (DM: 1 for equal varṇas)
      taraDirection: 'both', // §2.3 (MC 6.24)
      ganaTable: 'pitambara', // §2.6 (Pītāmbarā cakra; §10 item 1)
    },
    doshas: {
      nadiExceptions: [...NADI_EXCEPTION_VALUES], // §3.1
      bhakootExceptions: [...BHAKOOT_EXCEPTION_VALUES], // §3.2
      ganaExceptions: [...GANA_EXCEPTION_VALUES], // §3.3
    },
  },
}

export const SCHEMA = g({
  matching: g({
    kuja: g({
      houseSet: e('lagneVyaye', 'dhaneVyaye', 'union'),
      houseBasis: e('wholeSign', 'chalit'),
      references: enumArray(KUJA_REFERENCE_VALUES, 1),
      cancellations: enumArray(KUJA_CANCELLATION_VALUES, 0),
    }),
    ashtakoota: g({
      varnaSame: e('full', 'half'),
      taraDirection: e('both', 'brideToGroom'),
      ganaTable: e('pitambara', 'daivajnaManohara', 'transposed'),
    }),
    doshas: g({
      nadiExceptions: enumArray(NADI_EXCEPTION_VALUES, 0),
      bhakootExceptions: enumArray(BHAKOOT_EXCEPTION_VALUES, 0),
      ganaExceptions: enumArray(GANA_EXCEPTION_VALUES, 0),
    }),
  }),
})

/** Epoch 1 (C1): group added whole; no behaviour existed before, so existing settings take the defaults. */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'matching' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []
