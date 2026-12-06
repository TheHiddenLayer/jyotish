/**
 * Preload bridge: exposes exactly the `JyotishApi` (src/shared/api.ts) on `window.jyotish`, invoke-only. Each method
 * forwards its single argument to `ipcRenderer.invoke(<channel>)` and returns the main process's Result envelope. No
 * ipcRenderer object, event listener or Node API reaches the page (contextIsolation + sandbox).
 */
import { contextBridge, ipcRenderer } from 'electron'
import type { JyotishApi } from '../shared/api'
import { IPC } from '../shared/api'

const api: JyotishApi = {
  computeChart: (req) => ipcRenderer.invoke(IPC.computeChart, req),
  resolveTime: (req) => ipcRenderer.invoke(IPC.resolveTime, req),
  searchPlaces: (req) => ipcRenderer.invoke(IPC.searchPlaces, req),
  dayPanchanga: (req) => ipcRenderer.invoke(IPC.dayPanchanga, req),
  expandDasha: (req) => ipcRenderer.invoke(IPC.expandDasha, req),
  listCharts: () => ipcRenderer.invoke(IPC.listCharts),
  saveChart: (req) => ipcRenderer.invoke(IPC.saveChart, req),
  loadChart: (id) => ipcRenderer.invoke(IPC.loadChart, id),
  deleteChart: (id) => ipcRenderer.invoke(IPC.deleteChart, id),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  saveSettings: (patch) => ipcRenderer.invoke(IPC.saveSettings, patch),
  getDefaultSettings: () => ipcRenderer.invoke(IPC.getDefaultSettings),
  getAppInfo: () => ipcRenderer.invoke(IPC.getAppInfo),
}

contextBridge.exposeInMainWorld('jyotish', Object.freeze(api))
