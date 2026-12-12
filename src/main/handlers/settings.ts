/**
 * Settings channels (owner: C2 with C1's SettingsStore). `pendingDefaultChanges` / `acceptDefaultChanges` are the D21
 * defaults-epoch notice, implemented by SettingsStore (src/main/settingsStore.ts).
 */
import { IPC } from '@shared/api'
import type { AppSettings } from '@shared/types'
import { defaultAppSettings } from '../storage'
import * as V from '../validate'
import type { HandlerDeps, HandlerMap } from './index'

export function settingsHandlers(deps: Pick<HandlerDeps, 'settings' | 'onSettingsSaved'>): HandlerMap {
  const saved = (s: AppSettings): AppSettings => {
    deps.onSettingsSaved?.(s)
    return s
  }
  return {
    [IPC.getSettings]: (arg) => {
      V.noArgs(arg)
      return deps.settings.get()
    },
    [IPC.saveSettings]: async (arg) => saved(await deps.settings.save(V.settingsPatch(arg))),
    [IPC.getDefaultSettings]: (arg) => {
      V.noArgs(arg)
      return defaultAppSettings()
    },
    [IPC.pendingDefaultChanges]: (arg) => {
      V.noArgs(arg)
      return deps.settings.pendingDefaultChanges()
    },
    [IPC.acceptDefaultChanges]: async (arg) => {
      const req = V.acceptDefaultChangesRequest(arg)
      return saved(await deps.settings.acceptDefaultChanges(req.ids))
    },
  }
}
