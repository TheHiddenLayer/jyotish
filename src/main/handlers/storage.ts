/**
 * Chart library channels (plan E1; the library is src/main/storage.ts, its Electron side src/main/vault.ts).
 * `listCharts` keeps its shape (D32): the readable charts; `libraryStatus` says what it could not show and whether
 * saving works. `vaultAction` retries (relaunch), quits or starts a new library; `exportLibrary` / `importLibrary`
 * write and read backups through dialogs in main. Every request is validated first.
 */
import { IPC } from '@shared/api'
import * as V from '../validate'
import type { HandlerDeps, HandlerMap } from './index'

export function storageHandlers(deps: Pick<HandlerDeps, 'charts'>): HandlerMap {
  const charts = async (): Promise<Awaited<HandlerDeps['charts']>> => deps.charts
  return {
    [IPC.listCharts]: async (arg) => {
      V.noArgs(arg)
      return (await charts()).list()
    },
    [IPC.saveChart]: async (arg) => {
      const req = V.saveChartRequest(arg)
      return (await charts()).save(req)
    },
    [IPC.loadChart]: async (arg) => {
      const id = V.chartId(arg)
      return (await charts()).load(id)
    },
    [IPC.deleteChart]: async (arg) => {
      const id = V.chartId(arg)
      await (await charts()).delete(id)
      return undefined
    },
    [IPC.libraryStatus]: async (arg) => {
      V.noArgs(arg)
      return (await charts()).status()
    },
    [IPC.vaultAction]: async (arg) => {
      const req = V.vaultActionRequest(arg)
      return (await charts()).vaultAction(req.action)
    },
    [IPC.exportLibrary]: async (arg) => {
      const req = V.exportLibraryRequest(arg)
      return (await charts()).exportLibrary(req)
    },
    [IPC.importLibrary]: async (arg) => {
      const req = V.importLibraryRequest(arg)
      return (await charts()).importLibrary(req)
    },
  }
}
