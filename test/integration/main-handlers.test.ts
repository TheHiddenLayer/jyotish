/**
 * IPC handler layer (src/main/handlers/*): Result envelope, error codes, end to end through the engine host and
 * storage; validation before anything runs; D21 pending / accept; the engine host's pass-through of request options
 * (D36, observed at the sensitivity seam) and of `coalesceKey` (D35), with the in-process host and with a utility host
 * (plan E18: the real supervisor behind an in-memory process, the engine on this thread so the seam stays observable);
 * the `resolveTime` and `computeChart` channels resolving every input through the same engine entry. Each channel's
 * own behaviour is tested by its package (storage E1, places E16, matching E11, transits E13a, ...).
 */
import { copyFileSync, mkdirSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { IPC, type IpcChannel, type Result } from '@shared/api'
import {
  ENGINE_ERROR_CODES,
  type AppSettings,
  type ChartInput,
  type ChartResult,
  type ChartSummary,
  type DashaPeriod,
  type DayPanchanga,
  type PendingDefaultChange,
  type Place,
  type SavedChartFile,
  type TimeResolution,
} from '@shared/types'
import { initEphemeris, TimeError, type ChartContext } from '@engine/index'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { chartSensitivity } from '@engine/sensitivity'
import { createInProcessEngineHost } from '../../src/engine-host/inProcess'
import { createInProcessEngineHost as onDemandInProcessHost, startUtilityEngineHost, type EngineHost } from '../../src/main/engineHost'
import { createHandlers, invokeHandler, toErrorInfo, type HandlerDeps } from '../../src/main/handlers'
import { PlaceIndex } from '../../src/main/places'
import { ChartStore, SettingsStore } from '../../src/main/storage'
import { inlineExecutor, memoryFork, removeTempDirs, tempDir } from './engine-host-harness'

// The sensitivity seam (plan E12) is observed, not replaced: every chart's ChartContext reaches it (D36 opts).
vi.mock('@engine/sensitivity', async (importOriginal) => {
  const m = await importOriginal<typeof import('@engine/sensitivity')>()
  return { ...m, chartSensitivity: vi.fn(m.chartSensitivity) }
})
const sensitivitySeam = vi.mocked(chartSensitivity)
/** `ctx.opts.sensitivity` of every chart computed since the last `mockClear`, in order. */
const seenSensitivity = (): boolean[] => sensitivitySeam.mock.calls.map(([ctx]: [ChartContext, unknown]) => ctx.opts.sensitivity)

initEphemeris(resolve('resources/ephe'))
const dir = tempDir('ipc')
afterAll(removeTempDirs)
const APP_INFO = { appVersion: '1.2.3', sweVersion: 'x', tzdataVersion: 'y', electronVersion: 'z', nodeVersion: 'n', ephePath: 'p' }
const savedThemes: string[] = []
const H = createHandlers({
  appVersion: '1.2.3',
  places: async () =>
    new PlaceIndex([{ i: 1, cc: 'IN', n: 'Ujjain', a: 'Ujjain', r: 'Madhya Pradesh', c: 'India', lat: 23.18239, lon: 75.77643, tz: 'Asia/Kolkata', p: 515215, e: 494 }]),
  charts: new ChartStore(join(dir, 'charts'), { appVersion: '1.2.3', remove: (p) => rm(p), allowPlaintext: true }),
  settings: new SettingsStore(join(dir, 'settings.json')),
  appInfo: () => APP_INFO,
  onSettingsSaved: (s) => savedThemes.push(s.display.theme),
})
async function callOn<T>(h: Record<IpcChannel, (arg: unknown) => unknown>, ch: keyof typeof IPC, arg?: unknown): Promise<Result<T>> {
  return (await invokeHandler(h[IPC[ch]], arg)) as Result<T>
}
const call = <T>(ch: keyof typeof IPC, arg?: unknown): Promise<Result<T>> => callOn<T>(H, ch, arg)
function value<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`)
  return r.value
}

const PLACE = { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 0, tz: 'Asia/Kolkata' }
const INPUT: ChartInput = { name: 'x', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place: PLACE, timeMode: 'zone' }
const INPUT2: ChartInput = { ...INPUT, name: 'y', dateTime: { ...INPUT.dateTime, year: 1992 } }

describe('IPC handlers', () => {
  it('a handler exists for every channel', () => {
    expect(Object.keys(H).sort()).toEqual(Object.values(IPC).sort())
  })

  it('end to end: search → resolve → compute → save → list → load → expand → delete', async () => {
    const place = value(await call<Place[]>('searchPlaces', { query: 'ujj', limit: 5 }))[0] as Place
    const input = { name: 'E2E', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place, timeMode: 'zone' }
    const settings = value(await call<AppSettings>('getSettings')).calc
    const tr = value(await call<TimeResolution>('resolveTime', { input, settings }))
    expect(tr.status).toBe('ok')
    const chart = value(await call<ChartResult>('computeChart', { input, settings }))
    expect(chart.meta.appVersion).toBe('1.2.3')
    const t = chart.time
    const saved = value(await call<SavedChartFile>('saveChart', {
      input, settings,
      resolved: { zone: t.zone, offsetMinutes: t.offsetMinutes, offsetSource: t.offsetSource, tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds, jdConversion: t.jdConversion },
    }))
    expect(value(await call<ChartSummary[]>('listCharts')).map((s) => s.id)).toEqual([saved.id])
    // The stored input is what was sent, after the documented normalization (types/place.ts, validate/places.ts): a
    // stored place keeps name, lat, lon, elevation, tz, countryCode, admin1 and geonameId, and drops the search hit's
    // annotations. This hit carries two of them, so the normalization is seen to drop something.
    const { country, population, ...storedPlace } = place
    expect([country, population]).toEqual(['India', 515215])
    expect(saved.input).toStrictEqual({ ...input, place: storedPlace })
    expect(Object.keys(saved.input.place).sort()).toEqual(['admin1', 'countryCode', 'elevation', 'geonameId', 'lat', 'lon', 'name', 'tz'])
    expect(value(await call<SavedChartFile>('loadChart', saved.id)).input).toStrictEqual(saved.input)
    // dashas §2.4: lazy expansion of an MD equals the eager level-2 children
    const md = chart.dashas.vimshottari.periods[1] as DashaPeriod
    const kids = value(await call<DashaPeriod[]>('expandDasha', { parent: md, depth: 1, jdBirthUt: t.jdUt, settings }))
    expect(kids.map((k) => [k.key, k.startJdUt, k.endJdUt])).toEqual((md.children ?? []).map((k) => [k.key, k.startJdUt, k.endJdUt]))
    expect((await call<void>('deleteChart', saved.id)).ok).toBe(true)
    expect(value(await call<ChartSummary[]>('listCharts'))).toEqual([])
  })

  it('dayPanchanga', async () => {
    const d = value(await call<DayPanchanga>('dayPanchanga', { date: '2024-01-15', place: PLACE, settings: DEFAULT_CALC_SETTINGS }))
    expect(d.sun.sunrise).not.toBeNull()
    expect(d.tithi.length).toBeGreaterThan(0)
  })

  it('errors come back as coded Result values, never as exceptions', async () => {
    const r1 = await call('computeChart', { input: { name: 'x' }, settings: DEFAULT_CALC_SETTINGS })
    expect(r1).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    const r2 = await call('saveSettings', { calc: { core: { ayanamsa: { mode: 'XX' } } } })
    expect(r2).toMatchObject({ ok: false, error: { code: 'INVALID_SETTINGS' } })
    if (!r2.ok) expect(r2.error.details?.['issues']).toMatch(/ayanamsa\.mode/)
    expect(await call('loadChart', '3f2b8c1e-9a4d-4c2e-8f1a-0b2c3d4e5f60')).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } })
    expect(await call('loadChart', '../../etc/passwd')).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    const gap = {
      input: { name: 'g', dateTime: { year: 2021, month: 3, day: 14, hour: 2, minute: 30, second: 0 }, place: { name: 'NY', lat: 40.7, lon: -74, elevation: 0, tz: 'America/New_York' }, timeMode: 'zone' },
      settings: DEFAULT_CALC_SETTINGS,
    }
    expect(await call('computeChart', gap)).toMatchObject({ ok: false, error: { code: 'TIME_UNRESOLVED' } })
    expect(value(await call<TimeResolution>('resolveTime', gap)).status).toBe('nonexistent')
    expect(await call('computeChart', { ...gap, input: { ...gap.input, dateTime: { ...gap.input.dateTime, year: 1700 } } })).toMatchObject({ ok: false, error: { code: 'DATE_OUT_OF_RANGE' } })
    expect(await call('getAppInfo', { x: 1 })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
  })

  it('toErrorInfo maps .code, falls back to INTERNAL', () => {
    expect(toErrorInfo(new TimeError('TIME_UNRESOLVED', 'm'))).toEqual({ code: 'TIME_UNRESOLVED', message: 'm' })
    expect(toErrorInfo(new TypeError('boom'))).toEqual({ code: 'INTERNAL', message: 'boom' })
    expect(toErrorInfo(Object.assign(new Error('e'), { code: 'ENOENT' })).code).toBe('INTERNAL')
    for (const code of ENGINE_ERROR_CODES) expect(toErrorInfo(Object.assign(new Error('e'), { code })).code).toBe(code)
  })

  it('settings round trip and defaults; every write is reported (window background)', async () => {
    savedThemes.length = 0
    const s = value(await call<AppSettings>('saveSettings', { display: { chartStyle: 'east', theme: 'hc-dark' } }))
    expect(s.display.chartStyle).toBe('east')
    expect(value(await call<AppSettings>('getSettings')).display.chartStyle).toBe('east')
    expect(value(await call<AppSettings>('getDefaultSettings')).display.chartStyle).toBe('south')
    expect(savedThemes).toEqual(['hc-dark'])
    expect(await call('saveSettings', { display: { theme: 'neon' } })).toMatchObject({ ok: false, error: { code: 'INVALID_SETTINGS' } })
    expect(savedThemes).toEqual(['hc-dark'])
  })

  it('getAppInfo answers from deps.appInfo (sync or async)', async () => {
    expect(value(await call('getAppInfo'))).toEqual(APP_INFO)
    const h = createHandlers({ ...baseDeps(), appInfo: async () => ({ ...APP_INFO, sweVersion: 'async' }) })
    expect(value(await callOn<{ sweVersion: string }>(h, 'getAppInfo')).sweVersion).toBe('async')
  })
})

function baseDeps(): HandlerDeps {
  const d = tempDir('ipc-deps')
  return {
    appVersion: '9.9.9',
    places: () => Promise.reject(new Error('unused')),
    charts: new ChartStore(join(d, 'charts'), { appVersion: '9.9.9', remove: (p) => rm(p), allowPlaintext: true }),
    settings: new SettingsStore(join(d, 'settings.json')),
    appInfo: () => APP_INFO,
  }
}

describe('validation comes first; D21 channels', () => {
  const settings = DEFAULT_CALC_SETTINGS
  /** Invalid requests on the engine and D21 channels: INVALID_INPUT before the engine or the settings store runs. */
  const INVALID: [keyof typeof IPC, unknown][] = [
    ['computeChart', { input: INPUT, settings, opts: { sensitivity: 1 } }],
    ['resolveTime', { input: { ...INPUT, timeMode: 'sundial' }, settings }],
    ['dayPanchanga', { date: '2024-1-15', place: PLACE, settings }],
    ['expandDasha', { parent: { system: 'vimshottari', level: 1 }, depth: 1, jdBirthUt: 2448000, settings }],
    ['computeMatch', { bride: INPUT, groom: { ...INPUT2, place: { ...PLACE, lat: 91 } }, settings }],
    ['transitLedger', { input: INPUT, settings, startJdUt: 2460365.5, endJdUt: 2460000.5 }],
    ['transitLedger', { input: INPUT, settings, startJdUt: 2460000.5, endJdUt: 2460000.5 + 121 * 365.25 }],
    ['transitLedger', { input: INPUT, settings, startJdUt: 2460000.5, endJdUt: 2460365.5, bodies: ['Sa', 'Sa'] }],
    ['acceptDefaultChanges', { ids: 'calc.x' }],
    ['acceptDefaultChanges', { ids: [5] }],
    ['pendingDefaultChanges', { x: 1 }],
  ]

  it('every channel of the contract has a handler', () => {
    for (const ch of Object.keys(IPC) as (keyof typeof IPC)[]) expect(H[IPC[ch]], ch).toBeTypeOf('function')
  })

  it.each(INVALID)('%s validates its request first (INVALID_INPUT)', async (ch, arg) => {
    expect(await call(ch, arg)).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
  })

  it('computeMatch computes both charts first: an unresolved birth time is reported as such', async () => {
    const gap = { ...INPUT2, dateTime: { year: 2021, month: 3, day: 14, hour: 2, minute: 30, second: 0 }, place: { name: 'NY', lat: 40.7, lon: -74, elevation: 0, tz: 'America/New_York' } }
    expect(await call('computeMatch', { bride: INPUT, groom: gap, settings })).toMatchObject({ ok: false, error: { code: 'TIME_UNRESOLVED' } })
  })

  it('pendingDefaultChanges / acceptDefaultChanges are implemented (D21)', async () => {
    const d = tempDir('ipc-d21')
    mkdirSync(d, { recursive: true })
    copyFileSync(resolve('test/fixtures/settings-epoch0-custom.json'), join(d, 'settings.json'))
    const saved: AppSettings[] = []
    const h = createHandlers({ ...baseDeps(), settings: new SettingsStore(join(d, 'settings.json')), onSettingsSaved: (s) => saved.push(s) })
    const pending = value(await callOn<PendingDefaultChange[]>(h, 'pendingDefaultChanges')).map((p) => p.id)
    expect(pending).toEqual(expect.arrayContaining(['calc.panchanga.calendarAyanamsa', 'calc.core.ayanamsa.userAyanT0Kind']))
    const s = value(await callOn<AppSettings>(h, 'acceptDefaultChanges', { ids: ['calc.panchanga.calendarAyanamsa'] }))
    expect(s.calc.panchanga.calendarAyanamsa).toBe('LAHIRI')
    expect(saved).toHaveLength(1)
    expect(value(await callOn<PendingDefaultChange[]>(h, 'pendingDefaultChanges'))).toEqual([])
    // a fresh install has nothing pending
    expect(value(await call<PendingDefaultChange[]>('pendingDefaultChanges'))).toEqual([])
  })
})

describe('deferred dependencies (main order: window, vault, engine host)', () => {
  it('storage and engine channels wait for the vault and the engine host', async () => {
    const deps = baseDeps()
    let openVault!: () => void
    let startEngine!: () => void
    const vault = new Promise<ChartStore>((res) => (openVault = () => res(deps.charts as ChartStore)))
    const engine = new Promise<EngineHost>((res) => (startEngine = () => res(createInProcessEngineHost({ appVersion: 'host' }))))
    const h = createHandlers({ ...deps, charts: vault, engine })
    const listed = callOn<ChartSummary[]>(h, 'listCharts')
    const chart = callOn<ChartResult>(h, 'computeChart', { input: INPUT, settings: DEFAULT_CALC_SETTINGS })
    openVault()
    startEngine()
    expect(value(await listed)).toEqual([])
    expect(value(await chart).meta.appVersion).toBe('host')
  })

  it('a vault that failed to open answers with its error; other channels keep working', async () => {
    const deps = baseDeps()
    const failed = Promise.reject(Object.assign(new Error('Keychain gone'), { code: 'IO_ERROR' }))
    failed.catch(() => undefined)
    const h = createHandlers({ ...deps, charts: failed })
    expect(await callOn(h, 'listCharts')).toEqual({ ok: false, error: { code: 'IO_ERROR', message: 'Keychain gone' } })
    expect((await callOn(h, 'getSettings')).ok).toBe(true)
  })

  it('without an engine host the handlers use an in-process host (appVersion from deps)', async () => {
    const h = createHandlers(baseDeps())
    expect(value(await callOn<ChartResult>(h, 'computeChart', { input: INPUT, settings: DEFAULT_CALC_SETTINGS })).meta.appVersion).toBe('9.9.9')
  })

  it('the in-process host reports versions and refuses requests once disposed', async () => {
    const host = createInProcessEngineHost({ appVersion: 'a' })
    expect(host.kind).toBe('in-process')
    expect(host.versions().sweVersion).toMatch(/^\d+\.\d+/)
    await host.dispose()
    await expect(host.resolveTime({ input: INPUT, settings: DEFAULT_CALC_SETTINGS })).rejects.toThrow(/disposed/)
    await expect(host.computeChart({ input: INPUT, settings: DEFAULT_CALC_SETTINGS })).rejects.toThrow(/disposed/)
  })

  it('src/main/engineHost.ts keeps an on-demand in-process host (other packages\' tests): same results, the engine loaded on its first request', async () => {
    const lazy = onDemandInProcessHost({ appVersion: 'lazy' })
    const eager = createInProcessEngineHost({ appVersion: 'lazy' })
    expect(lazy.kind).toBe('in-process')
    expect(() => lazy.versions()).toThrow(/after its first request/)
    expect(await lazy.computeChart({ input: INPUT, settings: DEFAULT_CALC_SETTINGS })).toStrictEqual(await eager.computeChart({ input: INPUT, settings: DEFAULT_CALC_SETTINGS }))
    expect(lazy.versions()).toEqual(eager.versions())
    await lazy.dispose()
    await expect(lazy.resolveTime({ input: INPUT, settings: DEFAULT_CALC_SETTINGS })).rejects.toThrow(/disposed/)
  })
})

describe('request options reach the chart context (D36)', () => {
  beforeEach(() => {
    sensitivitySeam.mockClear()
  })
  const settings = DEFAULT_CALC_SETTINGS

  it('natal chart: sensitivity true by default, as requested otherwise (host and IPC channel)', async () => {
    const host = createInProcessEngineHost({ appVersion: 'a' })
    await host.computeChart({ input: INPUT, settings })
    await host.computeChart({ input: INPUT, settings, opts: {} })
    await host.computeChart({ input: INPUT, settings, opts: { sensitivity: false } })
    await host.computeChart({ input: INPUT, settings, opts: { sensitivity: true } })
    expect(seenSensitivity()).toEqual([true, true, false, true])
    sensitivitySeam.mockClear()
    value(await call<ChartResult>('computeChart', { input: INPUT, settings, opts: { sensitivity: false } }))
    value(await call<ChartResult>('computeChart', { input: INPUT, settings }))
    expect(seenSensitivity()).toEqual([false, true])
    expect(await call('computeChart', { input: INPUT, settings, opts: { sensitivity: 'yes' } })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
  })

  it('computeMatch computes both sub-charts without sensitivity', async () => {
    await call('computeMatch', { bride: INPUT, groom: INPUT2, settings })
    expect(seenSensitivity()).toEqual([false, false])
  })

  it('the same through a utility host (plan E18): the options cross the process boundary unchanged', async () => {
    const forks = memoryFork(async () => ({ executor: inlineExecutor('u'), versions: { sweVersion: 's', tzdataVersion: 't' } }))
    const host = await startUtilityEngineHost({ fork: forks.fork, ephePath: resolve('resources/ephe'), appVersion: 'u', log: { info: () => undefined, error: () => undefined } })
    const h = createHandlers({ ...baseDeps(), engine: host })
    value(await callOn<ChartResult>(h, 'computeChart', { input: INPUT, settings }))
    value(await callOn<ChartResult>(h, 'computeChart', { input: INPUT, settings, opts: { sensitivity: false } }))
    await callOn(h, 'computeMatch', { bride: INPUT, groom: INPUT2, settings })
    expect(seenSensitivity()).toEqual([true, false, false, false])
    await host.dispose()
  })

  it('the context carries the request input, settings, resolved time and the Vedic day in the contract shape', async () => {
    const chart = value(await call<ChartResult>('computeChart', { input: INPUT, settings }))
    const [ctx] = sensitivitySeam.mock.calls[0] as [ChartContext, unknown]
    expect(ctx.input).toEqual(INPUT)
    expect(ctx.settings).toEqual(settings)
    expect(ctx.jdUt).toBe(chart.time.jdUt)
    // the same Vedic day as the birth panchanga's (panchanga §7, §8)
    expect([ctx.day.sunrise, ctx.day.sunset, ctx.day.nextSunrise]).toEqual([chart.panchanga.sun.sunrise, chart.panchanga.sun.sunset, chart.panchanga.sun.nextSunrise])
    expect(ctx.day.vara).toEqual({ index: chart.panchanga.vara?.index, lord: chart.panchanga.vara?.lord })
    expect(ctx.day.flags).toEqual({ dayParts: true, ishta: true, night: true })
    expect(ctx.day.missing).toEqual([])
  })
})

describe('resolveTime and computeChart resolve through one engine entry (resolveChartTime)', () => {
  const settings = DEFAULT_CALC_SETTINGS
  const both = async (input: ChartInput): Promise<[Result<TimeResolution>, Result<ChartResult>]> => [
    await call<TimeResolution>('resolveTime', { input, settings }),
    await call<ChartResult>('computeChart', { input, settings }),
  ]

  it('a clock time: the preview equals the chart time', async () => {
    for (const input of [INPUT, { ...INPUT, timeKnown: true }, { ...INPUT, timeMode: 'lmt' as const }, { ...INPUT, timeMode: 'fixedOffset' as const, fixedOffsetMinutes: 353 + 1 / 3 }]) {
      const [tr, chart] = await both(input)
      expect(value(tr)).toEqual(value(chart).time)
    }
  })

  it.each([
    ['timeKnown false (E15)', { ...INPUT, timeKnown: false }],
    ['ishtakala (E4c)', { ...INPUT, timeMode: 'ishtakala' as const, ishtakala: { vedicDayDate: { year: 1990, month: 5, day: 14 }, ghati: 10, vighati: 30.5 } }],
    ['pinnedResolution (E4b)', { ...INPUT, pinnedResolution: { offsetMinutes: 330, offsetSource: 'iana' as const, tzdataVersion: '2025b' } }],
  ])('%s: both channels give the same instant or the same error', async (_label, input) => {
    const [tr, chart] = await both(input)
    if (tr.ok) expect(value(chart).time).toEqual(tr.value)
    else expect(chart).toEqual(tr)
  })
})

describe('coalesceKey (D35) is accepted on the engine requests and passed to the host', () => {
  const settings = DEFAULT_CALC_SETTINGS
  it('reaches the host unchanged (the in-process host answers every request)', async () => {
    const seen: unknown[] = []
    const inner = createInProcessEngineHost({ appVersion: 'k' })
    const host: EngineHost = {
      ...inner,
      computeChart: (req) => (seen.push(req.coalesceKey), inner.computeChart(req)),
      resolveTime: (req) => (seen.push(req.coalesceKey), inner.resolveTime(req)),
      dayPanchanga: (req) => (seen.push(req.coalesceKey), inner.dayPanchanga(req)),
      transitLedger: (req) => (seen.push(req.coalesceKey), inner.transitLedger(req)),
    }
    const h = createHandlers({ ...baseDeps(), engine: Promise.resolve(host) })
    expect(value(await callOn<TimeResolution>(h, 'resolveTime', { input: INPUT, settings, coalesceKey: 'intake-offset' })).status).toBe('ok')
    expect(value(await callOn<ChartResult>(h, 'computeChart', { input: INPUT, settings, coalesceKey: 'transit-scrub' })).meta.appVersion).toBe('k')
    expect(value(await callOn<DayPanchanga>(h, 'dayPanchanga', { date: '2024-01-15', place: PLACE, settings, coalesceKey: 'day' })).tithi.length).toBeGreaterThan(0)
    await callOn(h, 'transitLedger', { input: INPUT, settings, startJdUt: 2460000.5, endJdUt: 2460030.5, coalesceKey: 'ledger' })
    value(await callOn<ChartResult>(h, 'computeChart', { input: INPUT, settings }))
    expect(seen).toEqual(['intake-offset', 'transit-scrub', 'day', 'ledger', undefined])
  })
  it('an invalid key is INVALID_INPUT before the engine runs', async () => {
    for (const coalesceKey of ['', '  ', 'x'.repeat(65), 5, null]) {
      expect(await call('resolveTime', { input: INPUT, settings, coalesceKey })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    }
  })
})
