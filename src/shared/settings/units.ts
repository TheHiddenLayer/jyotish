/**
 * Registry of the settings units, in composition order (frozen hub in Wave 1: a new unit is added here by INT).
 * The order fixes how `DEFAULTS`/`SCHEMA` fragments merge and the order in which `UPGRADES` steps run within an epoch.
 */
import * as avastha from './avastha'
import * as dasha from './dasha'
import * as display from './display'
import * as jaimini from './jaimini'
import * as matching from './matching'
import * as panchanga from './panchanga'
import * as points from './points'
import type { SettingsUnit } from './schema'
import * as sensitivity from './sensitivity'
import * as sky from './sky'
import * as strength from './strength'
import * as time from './time'
import * as transits from './transits'
import * as vargas from './vargas'
import * as yogas from './yogas'
import * as yuddha from './yuddha'

type UnitModule = Pick<SettingsUnit, 'DEFAULTS' | 'SCHEMA' | 'UPGRADES' | 'DEFAULT_CHANGES' | 'REMOVED'>

const unit = (name: string, scope: SettingsUnit['scope'], m: UnitModule): SettingsUnit => ({
  name,
  scope,
  DEFAULTS: m.DEFAULTS,
  SCHEMA: m.SCHEMA,
  UPGRADES: m.UPGRADES,
  DEFAULT_CHANGES: m.DEFAULT_CHANGES,
  REMOVED: m.REMOVED,
})

/** Units of `AppSettings.calc`. */
export const CALC_UNITS: readonly SettingsUnit[] = [
  unit('sky', 'calc', sky),
  unit('time', 'calc', time),
  unit('yuddha', 'calc', yuddha),
  unit('sensitivity', 'calc', sensitivity),
  unit('vargas', 'calc', vargas),
  unit('jaimini', 'calc', jaimini),
  unit('avastha', 'calc', avastha),
  unit('dasha', 'calc', dasha),
  unit('panchanga', 'calc', panchanga),
  unit('strength', 'calc', strength),
  unit('points', 'calc', points),
  unit('yogas', 'calc', yogas),
  unit('matching', 'calc', matching),
  unit('transits', 'calc', transits),
]

/** Units of `AppSettings.display`. */
export const DISPLAY_UNITS: readonly SettingsUnit[] = [unit('display', 'display', display)]
