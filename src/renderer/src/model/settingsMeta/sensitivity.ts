/** Settings catalogue unit `sensitivity`: `core.birthTimeUncertaintySec` (astro-core §1.4.2, §1.4.9). W1 owner E12. */
import { UNCERTAINTY_SEC_MAX } from '@shared/types'
import { nm, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  nm(
    'core.birthTimeUncertaintySec',
    'Birth-time uncertainty (s)',
    'astro-core §1.4.2',
    'How far the recorded birth time may be off, in seconds. Facts that change within this window are flagged. A chart’s own time accuracy takes precedence.',
    0,
    UNCERTAINTY_SEC_MAX,
    1,
    { integer: true },
  ),
]
