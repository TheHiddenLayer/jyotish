/** IPC handler layer (src/main/handlers.ts): Result envelope, error codes, end-to-end through engine and storage. */
import { mkdtempSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { IPC, type Result } from '@shared/api'
import type { AppSettings, ChartResult, ChartSummary, DashaPeriod, DayPanchanga, Place, SavedChartFile, TimeResolution } from '@shared/types'
import { initEphemeris, TimeError } from '@engine/index'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { createHandlers, invokeHandler, toErrorInfo } from '../../src/main/handlers'
import { PlaceIndex } from '../../src/main/places'
import { ChartStore, SettingsStore } from '../../src/main/storage'

initEphemeris(resolve('resources/ephe'))
const dir = mkdtempSync(join(tmpdir(), 'jy-ipc-'))
const H = createHandlers({
  appVersion: '1.2.3',
  places: async () =>
    new PlaceIndex([{ i: 1, cc: 'IN', n: 'Ujjain', a: 'Ujjain', r: 'Madhya Pradesh', c: 'India', lat: 23.18239, lon: 75.77643, tz: 'Asia/Kolkata', p: 515215, e: 494 }]),
  charts: new ChartStore(join(dir, 'charts'), { appVersion: '1.2.3', remove: (p) => rm(p) }),
  settings: new SettingsStore(join(dir, 'settings.json')),
  appInfo: () => ({ appVersion: '1.2.3', sweVersion: 'x', tzdataVersion: 'y', electronVersion: 'z', nodeVersion: 'n', ephePath: 'p' }),
})
async function call<T>(ch: keyof typeof IPC, arg?: unknown): Promise<Result<T>> {
  return (await invokeHandler(H[IPC[ch]], arg)) as Result<T>
}
function value<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`)
  return r.value
}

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
    expect(value(await call<SavedChartFile>('loadChart', saved.id)).input).toEqual(input)
    // dashas §2.4: lazy expansion of an MD equals the eager level-2 children
    const md = chart.dashas.vimshottari.periods[1] as DashaPeriod
    const kids = value(await call<DashaPeriod[]>('expandDasha', { parent: md, depth: 1, jdBirthUt: t.jdUt, settings }))
    expect(kids.map((k) => [k.key, k.startJdUt, k.endJdUt])).toEqual((md.children ?? []).map((k) => [k.key, k.startJdUt, k.endJdUt]))
    expect((await call<void>('deleteChart', saved.id)).ok).toBe(true)
    expect(value(await call<ChartSummary[]>('listCharts'))).toEqual([])
  })

  it('dayPanchanga', async () => {
    const place = { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 0, tz: 'Asia/Kolkata' }
    const d = value(await call<DayPanchanga>('dayPanchanga', { date: '2024-01-15', place, settings: DEFAULT_CALC_SETTINGS }))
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
  })

  it('settings round trip and defaults', async () => {
    const s = value(await call<AppSettings>('saveSettings', { display: { chartStyle: 'east' } }))
    expect(s.display.chartStyle).toBe('east')
    expect(value(await call<AppSettings>('getSettings')).display.chartStyle).toBe('east')
    expect(value(await call<AppSettings>('getDefaultSettings')).display.chartStyle).toBe('south')
  })
})
