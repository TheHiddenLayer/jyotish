/**
 * Regression (review findings "expandDasha IPC with topocentric positions"). The expandDasha handler built its dasha
 * ephemeris with geo = null. With core.positions.topocentric = true and dasha.yearLength = trueSolarSidereal, the
 * Sun function threw INTERNAL ("topocentric positions need a geographic position"), so no period below the eager
 * levels could be opened. A geocentric fallback would also have been wrong: boundaries must be bit-identical to an
 * eager computation with the chart's (topocentric) Sun. Fix: ExpandDashaRequest carries the chart's GeoPosition.
 */
import { mkdtempSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { IPC, type Result } from '@shared/api'
import type { ChartResult, DashaPeriod } from '@shared/types'
import { initEphemeris } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { expandDasha, seDashaEphemeris } from '@engine/dasha'
import { createHandlers, invokeHandler } from '../../src/main/handlers'
import { ChartStore, SettingsStore } from '../../src/main/storage'

initEphemeris(resolve('resources/ephe'))
const dir = mkdtempSync(join(tmpdir(), 'jy-topo-'))
const H = createHandlers({
  appVersion: 't',
  places: () => Promise.reject(new Error('unused')),
  charts: new ChartStore(join(dir, 'charts'), { appVersion: 't', remove: (p) => rm(p) }),
  settings: new SettingsStore(join(dir, 'settings.json')),
  appInfo: () => ({ appVersion: 't', sweVersion: 'x', tzdataVersion: 'y', electronVersion: 'z', nodeVersion: 'n', ephePath: 'p' }),
})
async function call<T>(ch: keyof typeof IPC, arg: unknown): Promise<Result<T>> {
  return (await invokeHandler(H[IPC[ch]], arg)) as Result<T>
}

const place = { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 216, tz: 'Asia/Kolkata' }
const geo = { lat: place.lat, lon: place.lon, elevation: place.elevation }
const input = { name: 'x', dateTime: { year: 1990, month: 5, day: 10, hour: 9, minute: 0, second: 0 }, place, timeMode: 'zone' }

describe('expandDasha over IPC with topocentric + trueSolarSidereal (dashas §1.2, astro-core §2.1)', () => {
  const settings = mergeCalcSettings({ core: { positions: { topocentric: true } }, dasha: { dasha: { yearLength: 'trueSolarSidereal' } } })

  it('expands an antardasha; the children equal the eager (topocentric) computation bit for bit', async () => {
    const c = await call<ChartResult>('computeChart', { input, settings })
    if (!c.ok) throw new Error(c.error.message)
    const md = c.value.dashas.vimshottari.periods[1] as DashaPeriod
    const ad = { ...(md.children?.[0] as DashaPeriod) }
    delete ad.children
    const r = await call<DashaPeriod[]>('expandDasha', { parent: ad, depth: 1, jdBirthUt: c.value.time.jdUt, settings, geo })
    if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`)
    expect(r.value.length).toBe(9)
    const eager = expandDasha({ parent: ad, depth: 1, jdBirthUt: c.value.time.jdUt, settings }, seDashaEphemeris(settings, geo))
    expect(r.value.map((k) => [k.startJdUt, k.endJdUt])).toEqual(eager.map((k) => [k.startJdUt, k.endJdUt]))
    // The MD's own eager AD list (computed by computeChart) is reproduced by the IPC expansion of the MD.
    const mdCopy = { ...md }
    delete mdCopy.children
    const again = await call<DashaPeriod[]>('expandDasha', { parent: mdCopy, depth: 1, jdBirthUt: c.value.time.jdUt, settings, geo })
    if (!again.ok) throw new Error(again.error.message)
    expect(again.value.map((k) => [k.startJdUt, k.endJdUt])).toEqual((md.children ?? []).map((k) => [k.startJdUt, k.endJdUt]))
  })

  it('a topocentric request without geo is rejected as INVALID_INPUT, not an INTERNAL failure', async () => {
    const c = await call<ChartResult>('computeChart', { input, settings })
    if (!c.ok) throw new Error(c.error.message)
    const md = { ...(c.value.dashas.vimshottari.periods[1] as DashaPeriod) }
    delete md.children
    const r = await call<DashaPeriod[]>('expandDasha', { parent: md, depth: 1, jdBirthUt: c.value.time.jdUt, settings })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.code).toBe('INVALID_INPUT')
  })
})
