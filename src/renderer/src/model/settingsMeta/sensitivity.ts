/** Settings catalogue unit `sensitivity`: `core.birthTimeUncertaintySec` (astro-core §1.4.2, §1.4.9). W1 owner E12. */
import { nm, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  nm(
    'core.birthTimeUncertaintySec',
    'Birth-time uncertainty (s)',
    'astro-core §1.4.2',
    'How far the recorded birth time may be off, in seconds. Facts that change within this window are flagged. A chart’s own time accuracy takes precedence.',
    0,
    21600,
    1,
    { integer: true },
  ),
]
