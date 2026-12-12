/** Settings unit `panchanga`: `panchanga.*` (panchanga §2.1; `calendarAyanamsa` panchanga §2.5). W1 owner E6a. */
import type { AyanamsaMode, CalcSettings, PanchangaSettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, g, num } from './schema'
import { SELECTABLE_AYANAMSA_MODES } from './sky'

export const DEFAULTS: PanchangaSettingsUnit = {
  // spec panchanga §2.1
  panchanga: {
    karana: { fixedOrder: 'shakuniChatushpadaNaga' },
    masa: { display: 'both' },
    year: { startsAtAdhikaChaitra: true },
    samvatsara: { north: 'jovianAtMeshaSankranti' },
    ritu: { system: 'lunar' },
    ayana: { system: 'sidereal' },
    hora: { system: 'unequal' },
    abhijit: { wednesday: 'none' },
    choghadiya: { enabled: true },
    nearBoundarySeconds: 60,
    calendarAyanamsa: 'LAHIRI', // panchanga §2.5.7 (existing settings keep 'chart': UPGRADES[1], DEFAULT_CHANGES)
  },
}

export const SCHEMA = g({
  panchanga: g({
    karana: g({ fixedOrder: e('shakuniChatushpadaNaga', 'suryaSiddhanta') }),
    masa: g({ display: e('both', 'amanta', 'purnimanta') }),
    year: g({ startsAtAdhikaChaitra: bool }),
    samvatsara: g({ north: e('jovianAtMeshaSankranti', 'fixedOffset') }),
    ritu: g({ system: e('lunar', 'solarSidereal', 'solarTropical') }),
    ayana: g({ system: e('sidereal', 'tropical') }),
    hora: g({ system: e('unequal', 'equal60') }),
    abhijit: g({ wednesday: e('none', 'show') }),
    choghadiya: g({ enabled: bool }),
    nearBoundarySeconds: num(0, 3600),
    calendarAyanamsa: e('chart', ...SELECTABLE_AYANAMSA_MODES),
  }),
})

/**
 * Epoch 1 (C1): `calendarAyanamsa` added (panchanga §2.5.7). Before it the calendar elements followed the chart
 * ayanamsa, and 'chart' preserves that (§2.5.3 P4: 'chart' reproduces the earlier outputs exactly), so every existing
 * settings object (and chart snapshot) gets 'chart' (D21: the behaviour-preserving value), whatever its current mode:
 * under LAHIRI it changes nothing today, and a user who later picks another ayanamsa (or the KP preset) still gets the
 * calendar of the earlier releases until the change (DEFAULT_CHANGES) is adopted; the §2.5.5 note says so meanwhile.
 * Fresh installs get 'LAHIRI'.
 */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'panchanga.calendarAyanamsa', legacy: 'chart' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = [
  {
    key: 'panchanga.calendarAyanamsa',
    from: 'chart',
    to: 'LAHIRI',
    epoch: 1,
    rationale:
      'The calendar elements now use Lahiri, the ayanāṃśa of the Rāṣṭrīya Pañcāṅga and Drik Panchang, whatever ayanāṃśa the chart uses: the lunar month, the year and saṃvatsara, the saṃkrāntis, ṛtu and ayana, the day view\'s spans of the Sun sign, nakṣatra, yoga and Moon sign, and the birth yoga. The birth nakṣatra, pāda, Sun sign and Moon sign stay on the chart ayanāṃśa. Nothing changes while the chart ayanāṃśa is Lahiri.',
    source: 'panchanga §2.5',
  },
]

export const REMOVED: readonly RemovedKey[] = []

/**
 * The calendar ayanamsa in effect, calA of panchanga §2.5.1: 'chart' stands for the chart's ayanamsa mode (never
 * returned). The calendar elements are computed geocentrically whatever `core.positions.topocentric` says (panchanga
 * conventions), so 'chart' and the chart's mode named explicitly give the same calendar (§2.5.3 P1).
 */
export function effectiveCalendarAyanamsa(s: CalcSettings): AyanamsaMode {
  const c = s.panchanga.calendarAyanamsa
  return c === 'chart' ? s.core.ayanamsa.mode : c
}
