/**
 * MOCK ONLY. The calculation-settings defaults for the renderer running in a plain browser without the preload bridge
 * (the real app always gets settings from `window.jyotish.getSettings()`). The shared defaults themselves
 * (src/shared/settings, composed from the settings units; the engine uses the same object), not a copy.
 */
import type { CalcSettings } from '@shared/types'
import { DEFAULT_CALC_SETTINGS } from '@shared/settings'

export const MOCK_DEFAULT_CALC_SETTINGS: CalcSettings = DEFAULT_CALC_SETTINGS
