/** Settings unit `vargas`: `vargas.*` (vargas §3–§8). W1 owner E7a. */
import type { VargaKey, VargaSettingsUnit } from '../types'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS } from '../types/vargas'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, enumArray, g } from './schema'

/** Every varga key: the Shodashavarga then the extras (the order of `VargaKey`). */
export const ALL_VARGA_KEYS: readonly VargaKey[] = [...SHODASHAVARGA_KEYS, ...EXTRA_VARGA_KEYS]

export const DEFAULTS: VargaSettingsUnit = {
  // spec vargas §3–§8
  vargas: {
    d2: { method: 'parashara' },
    d3: { method: 'parashara' },
    parivrittiOverride: [],
    d60: { countFrom: 'sign' },
    d108: { method: 'd9ThenD12' },
    d144: { method: 'd12ThenD12' },
    d150: { method: 'ownSignForward' },
    experimental: false,
    vargottama: { charts: ['D9'] },
    vimshopaka: {
      saptavargaWeights: 'santhanamTable', // DISPUTED, vargas §7.1
      dignityMode: 'ownOrRelationship',
      includeNodes: false,
      horaSpecial: false,
      grading: 'bphs4',
    },
    amsa: { goodVarga: 'ownExaltMt' },
    shashtiamsa: { natureSource: 'santhanam' },
  },
}

export const SCHEMA = g({
  vargas: g({
    d2: g({ method: e('parashara', 'parivritti', 'pvrEvenReverse', 'kashinatha', 'suprajarama') }),
    d3: g({ method: e('parashara', 'jagannatha', 'parivritti', 'somanatha') }),
    parivrittiOverride: enumArray(ALL_VARGA_KEYS, 0),
    d60: g({ countFrom: e('sign', 'aries') }),
    d108: g({ method: e('d9ThenD12', 'd12ThenD9', 'parivritti') }),
    d144: g({ method: e('d12ThenD12', 'parivritti') }),
    d150: g({ method: e('ownSignForward') }),
    experimental: bool,
    vargottama: g({ charts: enumArray(ALL_VARGA_KEYS, 0) }),
    vimshopaka: g({
      saptavargaWeights: e('santhanamTable', 'chapter6Order'),
      dignityMode: e('ownOrRelationship', 'exaltMtOwnFull'),
      includeNodes: bool,
      horaSpecial: bool,
      grading: e('bphs4', 'santhanam8'),
    }),
    amsa: g({ goodVarga: e('ownExaltMt', 'bphsWithArudha') }),
    shashtiamsa: g({ natureSource: e('santhanam', 'phaladeepika') }),
  }),
})

export const UPGRADES: Upgrades = {}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []
