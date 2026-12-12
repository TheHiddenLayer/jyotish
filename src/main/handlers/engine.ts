/**
 * Engine channels (owner: C2, then plan E18): validate, then call the engine host (src/main/engineHost.ts). In the app
 * that is the utility hosts (host A for computeChart, resolveTime, dayPanchanga, expandDasha and computeMatch; host B
 * for transitLedger: `CHANNEL_ROLE`), so main only validates, forwards and decodes. A host's own failures arrive as
 * coded errors like the engine's: CANCELLED (a request overtaken by a newer one with the same `coalesceKey`, D35),
 * TIMEOUT, ENGINE_UNAVAILABLE.
 *
 * The eighteen instrument channels (docs/spec/redesign/IC.md §3, added by IC) follow the same pattern; each answers
 * NOT_IMPLEMENTED until its IR package fills in the engine entry (IC §7.1). A request with `prefetch: true` runs on
 * host B (`requestRole`, IC §8).
 *
 * `deps.engine` absent (unit tests that build the handlers alone): the in-process host, on the calling thread (the
 * caller has initialised the Swiss Ephemeris), loaded on first use so that main's bundle never loads the engine.
 */
import { IPC } from '@shared/api'
import type { EngineHost } from '../engineHost'
import * as V from '../validate'
import type { HandlerDeps, HandlerMap } from './index'

export function engineHandlers(deps: Pick<HandlerDeps, 'appVersion' | 'engine'>): HandlerMap {
  let fallback: Promise<EngineHost> | null = null
  const engine = (): EngineHost | Promise<EngineHost> =>
    deps.engine ?? (fallback ??= import('../../engine-host/inProcess').then((m) => m.createInProcessEngineHost({ appVersion: deps.appVersion })))
  return {
    [IPC.computeChart]: async (arg) => {
      const req = V.computeChartRequest(arg)
      return (await engine()).computeChart(req)
    },
    [IPC.resolveTime]: async (arg) => {
      const req = V.resolveTimeRequest(arg)
      return (await engine()).resolveTime(req)
    },
    [IPC.dayPanchanga]: async (arg) => {
      const req = V.dayPanchangaRequest(arg)
      return (await engine()).dayPanchanga(req)
    },
    [IPC.expandDasha]: async (arg) => {
      const req = V.expandDashaRequest(arg)
      return (await engine()).expandDasha(req)
    },
    [IPC.computeMatch]: async (arg) => {
      const req = V.computeMatchRequest(arg)
      return (await engine()).computeMatch(req)
    },
    [IPC.transitLedger]: async (arg) => {
      const req = V.transitLedgerRequest(arg)
      return (await engine()).transitLedger(req)
    },
    [IPC.transitSeries]: async (arg) => {
      const req = V.transitSeriesRequest(arg)
      return (await engine()).transitSeries(req)
    },
    [IPC.sunMoonSeries]: async (arg) => {
      const req = V.sunMoonSeriesRequest(arg)
      return (await engine()).sunMoonSeries(req)
    },
    [IPC.panchangaCycle]: async (arg) => {
      const req = V.panchangaCycleRequest(arg)
      return (await engine()).panchangaCycle(req)
    },
    [IPC.calendarYear]: async (arg) => {
      const req = V.calendarYearRequest(arg)
      return (await engine()).calendarYear(req)
    },
    [IPC.transitSignSpans]: async (arg) => {
      const req = V.transitSignSpansRequest(arg)
      return (await engine()).transitSignSpans(req)
    },
    [IPC.gocaraAspectSpans]: async (arg) => {
      const req = V.gocaraAspectSpansRequest(arg)
      return (await engine()).gocaraAspectSpans(req)
    },
    [IPC.doubleTransitSpans]: async (arg) => {
      const req = V.doubleTransitSpansRequest(arg)
      return (await engine()).doubleTransitSpans(req)
    },
    [IPC.transitContacts]: async (arg) => {
      const req = V.transitContactsRequest(arg)
      return (await engine()).transitContacts(req)
    },
    [IPC.synodicCycle]: async (arg) => {
      const req = V.synodicCycleRequest(arg)
      return (await engine()).synodicCycle(req)
    },
    [IPC.bhavaLinks]: async (arg) => {
      const req = V.bhavaLinksRequest(arg)
      return (await engine()).bhavaLinks(req)
    },
    [IPC.dashaBoundaryEnvelope]: async (arg) => {
      const req = V.dashaBoundaryEnvelopeRequest(arg)
      return (await engine()).dashaBoundaryEnvelope(req)
    },
    [IPC.expandDashaWindow]: async (arg) => {
      const req = V.expandDashaWindowRequest(arg)
      return (await engine()).expandDashaWindow(req)
    },
    [IPC.sensitivityWindow]: async (arg) => {
      const req = V.sensitivityWindowRequest(arg)
      return (await engine()).sensitivityWindow(req)
    },
    [IPC.wallAt]: async (arg) => {
      const req = V.wallAtRequest(arg)
      return (await engine()).wallAt(req)
    },
    [IPC.karakaOrderStability]: async (arg) => {
      const req = V.karakaOrderStabilityRequest(arg)
      return (await engine()).karakaOrderStability(req)
    },
    [IPC.advancementRange]: async (arg) => {
      const req = V.advancementRangeRequest(arg)
      return (await engine()).advancementRange(req)
    },
    [IPC.karakaDay]: async (arg) => {
      const req = V.karakaDayRequest(arg)
      return (await engine()).karakaDay(req)
    },
    [IPC.nextKakshyaBindu]: async (arg) => {
      const req = V.nextKakshyaBinduRequest(arg)
      return (await engine()).nextKakshyaBindu(req)
    },
  }
}
