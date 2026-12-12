/**
 * Settings unit `jaimini`: `jaimini.*` (jaimini-misc §0.3) except `jaimini.yuddha` (unit `yuddha`) and
 * `jaimini.avastha` (unit `avastha`). W1 owner E8.
 */
import type { CalcSettings, JaiminiSettingsUnit, UpagrahaPreset } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { e, g } from './schema'

export const DEFAULTS: JaiminiSettingsUnit = {
  // spec jaimini-misc §0.3
  jaimini: {
    dignity: { exaltationScope: 'bphsSplit', nodeScheme: 'bphs47', relationshipMode: 'panchadha' },
    drishti: { nodes: 'seventhOnly' },
    karaka: { scheme: 'eight', tiePrecision: 'full' },
    arudha: { exceptions: 'bphs', coLord: 'pvrStrength', upapadaHouse: 'twelfth' },
    specialLagna: { ghatiUnit: 'civil24min' },
    varnada: { addSubBy: 'signParity', finalCountBy: 'lagnaParity' }, // finalCountBy DISPUTED
    pranapada: { sunAt: 'birth' },
    // mandiPoint 'middle' = preset jhora (§9.3.3); settings written before epoch 1 keep 'start' (DEFAULT_CHANGES)
    upagraha: { portionLordless: 'bphsEighth', gulikaPoint: 'start', mandiPoint: 'middle', kalaVelaPoint: 'middle' },
  },
}

export const SCHEMA = g({
  jaimini: g({
    dignity: g({
      exaltationScope: e('bphsSplit', 'wholeSign'),
      nodeScheme: e('bphs47', 'bphs47AltOwn', 'pvr', 'none'),
      relationshipMode: e('panchadha', 'naisargika'),
    }),
    drishti: g({ nodes: e('seventhOnly', 'none', 'jupiterLike') }),
    karaka: g({ scheme: e('eight', 'sevenNoPitri', 'sevenMatruPutraSame'), tiePrecision: e('full', 'arcsecond') }),
    arudha: g({
      exceptions: e('bphs', 'none'),
      coLord: e('pvrStrength', 'parashariSingle'),
      upapadaHouse: e('twelfth', 'byLagnaParity'),
    }),
    specialLagna: g({ ghatiUnit: e('civil24min', 'vedicDay') }),
    varnada: g({ addSubBy: e('signParity', 'countParity'), finalCountBy: e('lagnaParity', 'resultParity') }),
    pranapada: g({ sunAt: e('birth', 'sunrise') }),
    upagraha: g({
      portionLordless: e('bphsEighth', 'afterSaturn'),
      gulikaPoint: e('start', 'middle', 'end'),
      mandiPoint: e('middle', 'start', 'end', 'keralaGhatiTable'),
      kalaVelaPoint: e('middle', 'start', 'end'),
    }),
  }),
})

/** No key was added or removed: the new `mandiPoint` value `keralaGhatiTable` needs no upgrade step (§9.3.3). */
export const UPGRADES: Upgrades = {}

/**
 * jaimini-misc §9.3.3 (D2′ through D21): Māndi moves from the start to the middle of Saturn's part for fresh installs;
 * existing settings keep 'start' until the user adopts the change in the one-time notice.
 *
 * The registry cannot yet make an entry depend on another key, so every stored `mandiPoint = start` is offered this
 * change whatever its `gulikaPoint` (§9.3.3 "Who is offered it"). The rationale is therefore true for each recipient:
 * it does not assume where the user's Gulika is, and tells a Gulika-middle user (PVR's textbook pair) to keep the
 * current value, since adopting would put Māndi on Gulika. Intended rule, once C1's registry supports it (E8 Request): offer
 * the change only when `jaimini.upagraha.gulikaPoint = start`.
 */
export const DEFAULT_CHANGES: readonly DefaultChange[] = [
  {
    key: 'jaimini.upagraha.mandiPoint',
    from: 'start',
    to: 'middle',
    epoch: 1,
    rationale:
      "Māndi moves from the start to the middle of Saturn's part of the day or night (Jagannātha Horā convention, per secondary sources); Gulika does not move. With Gulika at the start of the part, the default, Māndi no longer repeats Gulika. With Gulika at the middle, as in PVR's textbook, keep the current value: adopting would put Māndi on Gulika.",
    source: 'jaimini-misc §9.3',
  },
]

export const REMOVED: readonly RemovedKey[] = []

// ---------------------------------------------------------------------------------------------------
// Gulika / Māndi presets (jaimini-misc §9.3.3)
// ---------------------------------------------------------------------------------------------------

type UpagrahaPair = Pick<CalcSettings['jaimini']['upagraha'], 'gulikaPoint' | 'mandiPoint'>

/** The (`gulikaPoint`, `mandiPoint`) pair of each preset, in display order (jaimini-misc §9.3.3 table). */
export const UPAGRAHA_PRESETS: Readonly<Record<UpagrahaPreset, Readonly<UpagrahaPair>>> = {
  jhora: { gulikaPoint: 'start', mandiPoint: 'middle' }, // Jagannātha Horā convention, per secondary sources (default; §15 item 1)
  pvrBook: { gulikaPoint: 'middle', mandiPoint: 'start' }, // PVR textbook §4.3
  bphsSynonym: { gulikaPoint: 'start', mandiPoint: 'start' }, // one point, as in BPHS 3.70
}

/** Preset names in display order. */
export const UPAGRAHA_PRESET_NAMES: readonly UpagrahaPreset[] = ['jhora', 'pvrBook', 'bphsSynonym']

/**
 * A copy of `s` with exactly the preset's `gulikaPoint` and `mandiPoint` (jaimini-misc §9.3.3). Nothing else changes:
 * `portionLordless` and `kalaVelaPoint` stay separate choices (they never move Gulika or Māndi).
 */
export function applyUpagrahaPreset(s: CalcSettings, name: UpagrahaPreset): CalcSettings {
  const pair = UPAGRAHA_PRESETS[name]
  const out = structuredClone(s)
  out.jaimini.upagraha.gulikaPoint = pair.gulikaPoint
  out.jaimini.upagraha.mandiPoint = pair.mandiPoint
  return out
}

/** The preset whose pair equals the current (`gulikaPoint`, `mandiPoint`), else null ("Custom"; jaimini-misc §9.3.3). */
export function upagrahaPresetOf(s: CalcSettings): UpagrahaPreset | null {
  const { gulikaPoint, mandiPoint } = s.jaimini.upagraha
  for (const name of UPAGRAHA_PRESET_NAMES) {
    const p = UPAGRAHA_PRESETS[name]
    if (p.gulikaPoint === gulikaPoint && p.mandiPoint === mandiPoint) return name
  }
  return null
}
