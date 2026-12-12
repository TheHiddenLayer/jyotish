/**
 * The engine call behind each engine channel (plan E18 item 2: the channel → engine function map). One table for both
 * places the engine runs: the host's engine thread (./engineThread.ts) and the in-process host (./inProcess.ts: vitest
 * and the diagnostic JYOTISH_ENGINE_HOST=in-process). So a request means the same thing wherever it is computed.
 *
 * Each entry takes an already validated request (src/main/validate/engine.ts) and is synchronous: the caller decides
 * on which thread it blocks.
 * - `computeChart` and `resolveTime` resolve the birth moment through one engine entry (`resolveChartTime`), so the
 *   intake's resolution preview (D35) always equals the chart's time.
 * - `ComputeChartRequest.opts.sensitivity` (D36) is passed through (absent = the natal default, true); match
 *   sub-charts are computed without sensitivity.
 * - `expandDasha` builds the daśā ephemeris exactly as computeChart does (chart.ts), with the chart's observer, so
 *   lazily expanded boundaries are bit-identical to eager ones (dashas §1.2, §1.3; seDashaEphemeris ignores `geo`
 *   unless `core.positions.topocentric` is on).
 * - `dayPanchanga` with `instant` serves the record of the Hindu day containing it (panchanga §15.14), else the record
 *   of `date`.
 * - `transitLedger` reads `ctx.signal` (transits §1.4): the host flips it when the request is superseded or main stops
 *   waiting, and the ledger stops with CANCELLED.
 * - Each instrument channel (docs/spec/redesign/IC.md §3) calls the engine entry of the same name with the request and
 *   `{ signal: ctx.signal }`; an entry that runs long polls the signal as the ledger does (IC §7.2). Until its IR
 *   package lands, the entry throws NOT_IMPLEMENTED.
 */
import {
  advancementRange,
  bhavaLinks,
  calendarYear,
  computeChart,
  computeMatch,
  dashaBoundaryEnvelope,
  dayPanchanga,
  doubleTransitSpans,
  expandDasha,
  expandDashaWindow,
  gocaraAspectSpans,
  karakaDay,
  karakaOrderStability,
  nextKakshyaBindu,
  panchangaCycle,
  resolveChartTime,
  seDashaEphemeris,
  sensitivityWindow,
  sunMoonSeries,
  synodicCycle,
  transitContacts,
  transitLedger,
  transitSeries,
  transitSignSpans,
  vedicDayPanchanga,
  wallAt,
} from '@engine/index'
import type { EngineChannel, EngineRequestMap, EngineResultMap } from './protocol'

/** An AbortSignal-like flag (transits §1.4 `CancelSignal`): true once the request is no longer wanted. */
export interface HostSignal {
  readonly aborted: boolean
}

/** A signal that never fires (the in-process host answers every request). */
export const NEVER_ABORTED: HostSignal = Object.freeze({ aborted: false })

export interface ChannelContext {
  /** Stamped into ChartResult.meta.appVersion. */
  appVersion: string
  signal: HostSignal
}

export type ChannelHandler<C extends EngineChannel> = (req: EngineRequestMap[C], ctx: ChannelContext) => EngineResultMap[C]

export const CHANNEL_HANDLERS: { readonly [C in EngineChannel]: ChannelHandler<C> } = {
  computeChart: (req, ctx) => computeChart(req.input, req.settings, { ...req.opts, appVersion: ctx.appVersion }),
  resolveTime: (req) => resolveChartTime(req.input, req.settings),
  // panchanga §15.14: with `instant`, the record of the Hindu day that contains it (its W holds the instant)
  dayPanchanga: (req) => (req.instant === undefined ? dayPanchanga(req.date, req.place, req.settings) : vedicDayPanchanga(req.instant, req.place, req.settings)),
  expandDasha: (req) => expandDasha(req, seDashaEphemeris(req.settings, req.geo ?? null)),
  computeMatch: (req, ctx) => {
    // D36: sub-charts of a match are computed without sensitivity analysis.
    const sub = { appVersion: ctx.appVersion, sensitivity: false }
    const bride = computeChart(req.bride, req.settings, sub)
    const groom = computeChart(req.groom, req.settings, sub)
    return computeMatch(bride, groom, req.settings)
  },
  transitLedger: (req, ctx) => transitLedger(req.input, req.settings, req.startJdUt, req.endJdUt, req.bodies, { signal: ctx.signal }),
  transitSeries: (req, ctx) => transitSeries(req, { signal: ctx.signal }),
  sunMoonSeries: (req, ctx) => sunMoonSeries(req, { signal: ctx.signal }),
  panchangaCycle: (req, ctx) => panchangaCycle(req, { signal: ctx.signal }),
  calendarYear: (req, ctx) => calendarYear(req, { signal: ctx.signal }),
  transitSignSpans: (req, ctx) => transitSignSpans(req, { signal: ctx.signal }),
  gocaraAspectSpans: (req, ctx) => gocaraAspectSpans(req, { signal: ctx.signal }),
  doubleTransitSpans: (req, ctx) => doubleTransitSpans(req, { signal: ctx.signal }),
  transitContacts: (req, ctx) => transitContacts(req, { signal: ctx.signal }),
  synodicCycle: (req, ctx) => synodicCycle(req, { signal: ctx.signal }),
  bhavaLinks: (req, ctx) => bhavaLinks(req, { signal: ctx.signal }),
  dashaBoundaryEnvelope: (req, ctx) => dashaBoundaryEnvelope(req, { signal: ctx.signal }),
  expandDashaWindow: (req, ctx) => expandDashaWindow(req, { signal: ctx.signal }),
  sensitivityWindow: (req, ctx) => sensitivityWindow(req, { signal: ctx.signal }),
  wallAt: (req, ctx) => wallAt(req, { signal: ctx.signal }),
  karakaOrderStability: (req, ctx) => karakaOrderStability(req, { signal: ctx.signal }),
  advancementRange: (req, ctx) => advancementRange(req, { signal: ctx.signal }),
  karakaDay: (req, ctx) => karakaDay(req, { signal: ctx.signal }),
  nextKakshyaBindu: (req, ctx) => nextKakshyaBindu(req, { signal: ctx.signal }),
}

/** Runs one channel's engine call (the request was validated by main). */
export function runChannel<C extends EngineChannel>(channel: C, req: EngineRequestMap[C], ctx: ChannelContext): EngineResultMap[C] {
  return (CHANNEL_HANDLERS[channel] as ChannelHandler<C>)(req, ctx)
}

/**
 * Runs a channel whose request crossed a process boundary as a plain value (the engine thread): main validated it for
 * this channel (src/main/validate/engine.ts) before sending it. An unknown channel is an INTERNAL error.
 */
export function dispatchChannel(channel: string, arg: unknown, ctx: ChannelContext): unknown {
  if (!Object.hasOwn(CHANNEL_HANDLERS, channel)) throw Object.assign(new Error(`unknown engine channel "${channel}"`), { code: 'INTERNAL' })
  const handler = CHANNEL_HANDLERS[channel as EngineChannel] as (req: unknown, ctx: ChannelContext) => unknown
  return handler(arg, ctx)
}
