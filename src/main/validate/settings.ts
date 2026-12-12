/** Settings payloads (settings.json: src/main/settingsStore.ts). Frozen with validate/index.ts (plan C2). */
import type { AcceptDefaultChangesRequest } from '@shared/api'
import type { CalcSettings, DeepPartial, DisplaySettings } from '@shared/types'
import { fail, list, record, str } from './core'

export interface SettingsPatch {
  calc?: DeepPartial<CalcSettings>
  display?: DeepPartial<DisplaySettings>
}

/** Shape check only; leaf values and unknown keys are validated by mergeCalcSettings / mergeDisplaySettings. */
export function settingsPatch(v: unknown): SettingsPatch {
  const r = record(v, 'patch')
  for (const k of Object.keys(r)) if (k !== 'calc' && k !== 'display') fail(`patch.${k}`, 'unknown key')
  const out: SettingsPatch = {}
  if (r['calc'] !== undefined) out.calc = record(r['calc'], 'patch.calc') as DeepPartial<CalcSettings>
  if (r['display'] !== undefined) out.display = record(r['display'], 'patch.display') as DeepPartial<DisplaySettings>
  return out
}

/** D21: ids of pending default changes (`<scope>.<dotted key>`); ids that are not pending are reported, not fatal. */
export function acceptDefaultChangesRequest(v: unknown): AcceptDefaultChangesRequest {
  const r = record(v, 'request')
  return { ids: list(r['ids'], 'request.ids', 500, (x, p) => str(x, p, 200)) }
}
