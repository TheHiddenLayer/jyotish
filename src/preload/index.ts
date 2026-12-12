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
  libraryStatus: () => ipcRenderer.invoke(IPC.libraryStatus),
  vaultAction: (req) => ipcRenderer.invoke(IPC.vaultAction, req),
  exportLibrary: (req) => ipcRenderer.invoke(IPC.exportLibrary, req),
  importLibrary: (req) => ipcRenderer.invoke(IPC.importLibrary, req),
  nearestPlaces: (req) => ipcRenderer.invoke(IPC.nearestPlaces, req),
  computeMatch: (req) => ipcRenderer.invoke(IPC.computeMatch, req),
  transitLedger: (req) => ipcRenderer.invoke(IPC.transitLedger, req),
  pendingDefaultChanges: () => ipcRenderer.invoke(IPC.pendingDefaultChanges),
  acceptDefaultChanges: (req) => ipcRenderer.invoke(IPC.acceptDefaultChanges, req),
  transitSeries: (req) => ipcRenderer.invoke(IPC.transitSeries, req),
  sunMoonSeries: (req) => ipcRenderer.invoke(IPC.sunMoonSeries, req),
  panchangaCycle: (req) => ipcRenderer.invoke(IPC.panchangaCycle, req),
  calendarYear: (req) => ipcRenderer.invoke(IPC.calendarYear, req),
  transitSignSpans: (req) => ipcRenderer.invoke(IPC.transitSignSpans, req),
  gocaraAspectSpans: (req) => ipcRenderer.invoke(IPC.gocaraAspectSpans, req),
  doubleTransitSpans: (req) => ipcRenderer.invoke(IPC.doubleTransitSpans, req),
  transitContacts: (req) => ipcRenderer.invoke(IPC.transitContacts, req),
  synodicCycle: (req) => ipcRenderer.invoke(IPC.synodicCycle, req),
  bhavaLinks: (req) => ipcRenderer.invoke(IPC.bhavaLinks, req),
  dashaBoundaryEnvelope: (req) => ipcRenderer.invoke(IPC.dashaBoundaryEnvelope, req),
  expandDashaWindow: (req) => ipcRenderer.invoke(IPC.expandDashaWindow, req),
  sensitivityWindow: (req) => ipcRenderer.invoke(IPC.sensitivityWindow, req),
  wallAt: (req) => ipcRenderer.invoke(IPC.wallAt, req),
  karakaOrderStability: (req) => ipcRenderer.invoke(IPC.karakaOrderStability, req),
  advancementRange: (req) => ipcRenderer.invoke(IPC.advancementRange, req),
  karakaDay: (req) => ipcRenderer.invoke(IPC.karakaDay, req),
  nextKakshyaBindu: (req) => ipcRenderer.invoke(IPC.nextKakshyaBindu, req),
}

contextBridge.exposeInMainWorld('jyotish', Object.freeze(api))
