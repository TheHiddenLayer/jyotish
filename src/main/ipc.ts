/**
 * Registers the IPC handlers (src/shared/api.ts contract) with ipcMain.handle. Every channel:
 * 1. rejects messages from any frame other than the app's own top-level renderer page;
 * 2. validates and executes via ./handlers (Result envelope, no exception crosses the bridge);
 * 3. logs unexpected failures (INTERNAL / IO_ERROR / EPHEMERIS_* / TIMEOUT / ENGINE_UNAVAILABLE) at error level and
 *    invalid requests at warn level. Expected outcomes (QUIET: TIME_UNRESOLVED, NOT_FOUND, a channel whose package
 *    has not landed yet answering NOT_IMPLEMENTED, a superseded request answering CANCELLED, ...) are not logged.
 */
import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { IpcChannel } from '@shared/api'
import type { EngineErrorInfo } from '@shared/types'
import { type Handler, invokeHandler } from './handlers'

const QUIET: ReadonlySet<EngineErrorInfo['code']> = new Set([
  'TIME_UNRESOLVED',
  'TIME_ISHTAKALA_RANGE',
  'TIME_ISHTAKALA_POLAR',
  'NOT_FOUND',
  'DATE_OUT_OF_RANGE',
  'VAULT_LOCKED',
  'NOT_IMPLEMENTED',
  'CANCELLED',
])
const WARN: ReadonlySet<EngineErrorInfo['code']> = new Set(['INVALID_INPUT', 'INVALID_SETTINGS'])

export function registerIpc(handlers: Record<IpcChannel, Handler>, isTrustedUrl: (url: string) => boolean): void {
  for (const [channel, h] of Object.entries(handlers) as [IpcChannel, Handler][]) {
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, arg: unknown) => {
      const frame = event.senderFrame
      if (frame === null || frame.parent !== null || !isTrustedUrl(frame.url)) {
        console.warn(`[ipc] ${channel}: rejected message from untrusted frame ${frame?.url ?? '(gone)'}`)
        return { ok: false, error: { code: 'INTERNAL', message: 'untrusted sender' } }
      }
      return invokeHandler(h, arg, (info, e) => {
        if (QUIET.has(info.code)) return
        if (WARN.has(info.code)) console.warn(`[ipc] ${channel}: ${info.code}: ${info.message}`)
        else console.error(`[ipc] ${channel}: ${info.code}:`, e)
      })
    })
  }
}

export function unregisterIpc(channels: readonly IpcChannel[]): void {
  for (const c of channels) ipcMain.removeHandler(c)
}
