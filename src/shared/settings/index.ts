/**
 * Composed settings: the defaults and schema of `AppSettings.calc` and `AppSettings.display`, merged from the units
 * (src/shared/settings/units.ts), and the defaults-epoch API (epochs.ts). DOM-safe (the renderer imports the display
 * defaults through @shared/constants). Validation and merging live in src/engine/settings.ts. Frozen hub in Wave 1.
 */
import type { CalcSettings, DisplaySettings } from '../types'
import type { GroupNode, KeyOrder } from './schema'
import { g, lit, mergeFragments, mergeSchemaFragments, orderKeys, orderSchema } from './schema'
import { CALC_UNITS, DISPLAY_UNITS } from './units'
import { effectiveCalendarAyanamsa } from './panchanga'
import { USER_AYANAMSA_KEYS } from './sky'

export * from './epochs'
export type { DefaultChange, GroupNode, Leaf, RemovedKey, SchemaNode, SettingsScope, SettingsUnit, UpgradeStep, Upgrades } from './schema'
export { getAt, hasAt, isRecord, sameValue, schemaAt, schemaLeafPaths } from './schema'
export { CALC_UNITS, DISPLAY_UNITS } from './units'
export { applyKpPreset, effectiveChalitSystem, SELECTABLE_AYANAMSA_MODES, USER_AYANAMSA_KEYS } from './sky'
export { effectiveCalendarAyanamsa } from './panchanga'
export { dashaYearDays } from './dasha'
export { ALL_VARGA_KEYS } from './vargas'

/**
 * Key order of the composed calculation settings (cosmetic: settings.json reads in spec order whatever the unit
 * order). Keys not listed follow in merge order.
 */
const CALC_KEY_ORDER: KeyOrder = {
  keys: ['schemaVersion', 'core', 'vargas', 'jaimini', 'dasha', 'panchanga', 'strength', 'points', 'yogas', 'matching', 'transits'],
  nested: {
    core: {
      keys: [
        'ayanamsa',
        'nodes',
        'positions',
        'time',
        'houses',
        'kp',
        'sunrise',
        'motion',
        'combustion',
        'declination',
        'grahaYuddha',
        'boundaryWarningArcmin',
        'birthTimeUncertaintySec',
      ],
    },
    jaimini: {
      keys: ['dignity', 'drishti', 'karaka', 'arudha', 'specialLagna', 'varnada', 'pranapada', 'upagraha', 'yuddha', 'avastha'],
    },
    strength: {
      keys: ['ashtakavarga', 'common', 'drishti', 'shadbala', 'ishtaKashta', 'bhavaBala'],
      nested: {
        shadbala: {
          keys: [
            'saptavargaja',
            'kendradi',
            'drekkanaOrder',
            'dig',
            'natonnata',
            'sunMoonCheshta',
            'paksha',
            'abdaMasa',
            'hora',
            'ayana',
            'yuddha',
            'cheshta',
            'drik',
            'required',
          ],
        },
      },
    },
  },
}

const CALC_ROOT = { schemaVersion: 1 }
const CALC_ROOT_SCHEMA: GroupNode = g({ schemaVersion: lit(1) })

/** Calculation-settings defaults (each unit cites its spec's settings table). */
export const DEFAULT_CALC_SETTINGS: CalcSettings = orderKeys(
  mergeFragments([CALC_ROOT, ...CALC_UNITS.map((u) => u.DEFAULTS)], 'calc defaults'),
  CALC_KEY_ORDER,
) as unknown as CalcSettings

export const CALC_SETTINGS_SCHEMA: GroupNode = orderSchema(
  mergeSchemaFragments([CALC_ROOT_SCHEMA, ...CALC_UNITS.map((u) => u.SCHEMA)], 'calc'),
  CALC_KEY_ORDER,
)

/** display §3 defaults (first value of each row). */
export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = mergeFragments(
  DISPLAY_UNITS.map((u) => u.DEFAULTS),
  'display defaults',
) as unknown as DisplaySettings

export const DISPLAY_SETTINGS_SCHEMA: GroupNode = mergeSchemaFragments(
  DISPLAY_UNITS.map((u) => u.SCHEMA),
  'display',
)

/**
 * The calculation settings as they act: a copy in which values that cannot change any result under the rest of the
 * settings take one canonical form, so two settings objects that differ only there compare equal. For comparisons
 * that must list only real differences (a saved chart's snapshot against the settings in use: SAVED_SETTINGS_DIFFER).
 * - `panchanga.calendarAyanamsa`: 'chart' becomes the chart's ayanamsa mode (effectiveCalendarAyanamsa).
 * - The USER-mode parameters (USER_AYANAMSA_KEYS) take their defaults unless the chart or the calendar ayanamsa is USER.
 * An upgraded pre-epoch Lahiri snapshot ('chart', 'mean': D21) is therefore equal, as it acts, to the fresh-install
 * defaults. Never stored: the values a user keeps are their own.
 */
export function effectiveCalcSettings(s: CalcSettings): CalcSettings {
  const out = structuredClone(s)
  out.panchanga.calendarAyanamsa = effectiveCalendarAyanamsa(s)
  if (out.core.ayanamsa.mode !== 'USER' && out.panchanga.calendarAyanamsa !== 'USER') {
    for (const k of USER_AYANAMSA_KEYS) copyKey(out.core.ayanamsa, DEFAULT_CALC_SETTINGS.core.ayanamsa, k)
  }
  return out
}

function copyKey<T, K extends keyof T>(to: T, from: T, k: K): void {
  to[k] = from[k]
}
