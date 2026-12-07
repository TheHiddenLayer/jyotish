/**
 * Regressions for persisted settings and chart files (src/main/storage.ts).
 *
 * 1. KP preset (astro-core §5.3): turning core.kp.enabled on stored only the flag; applyKpPreset was never called, so
 *    charts kept Lahiri and Sripati. Fix: the save that turns KP on applies the preset (values in the same patch and
 *    later individual changes override it).
 * 2. Overlapping saves: both merged onto the same cached base, and the save that finished last wiped out the other
 *    patch on disk and in the cache. Fix: saves are serialized.
 * 3. Migration: a settings file or chart file written by a version with one key fewer was rejected wholesale
 *    (settings reset to defaults; the chart vanished from the library and could not be deleted). Fix: tolerant load.
 */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { SavedChartFile } from '@shared/types'
import { computeChart, initEphemeris } from '@engine/index'
import { defaultCalcSettings } from '@engine/settings'
import { ChartStore, SettingsStore } from '../../src/main/storage'

initEphemeris(resolve('resources/ephe'))
const fresh = (): string => mkdtempSync(join(tmpdir(), 'jy-settings-'))

describe('KP preset on enabling kp (astro-core §5.3)', () => {
  it('turning KP on sets KRISHNAMURTI + Placidus, and the computed chart uses them', async () => {
    const st = new SettingsStore(join(fresh(), 'settings.json'))
    const s = await st.save({ calc: { core: { kp: { enabled: true } } } })
    expect(s.calc.core.kp.enabled).toBe(true)
    expect(s.calc.core.ayanamsa.mode).toBe('KRISHNAMURTI')
    expect(s.calc.core.houses.bhavaSystem).toBe('placidus')
    const input = {
      name: 'x',
      dateTime: { year: 1990, month: 5, day: 10, hour: 9, minute: 0, second: 0 },
      place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
      timeMode: 'zone' as const,
    }
    const kp = computeChart(input, s.calc)
    const def = computeChart(input, defaultCalcSettings())
    expect(kp.ayanamsa.mode).toBe('KRISHNAMURTI')
    expect(kp.bodies.Su.lon).not.toBe(def.bodies.Su.lon)
  })
  it('later individual overrides stand; the preset is not re-applied while KP stays on', async () => {
    const st = new SettingsStore(join(fresh(), 'settings.json'))
    await st.save({ calc: { core: { kp: { enabled: true } } } })
    const a = await st.save({ calc: { core: { ayanamsa: { mode: 'LAHIRI' } } } })
    expect(a.calc.core.ayanamsa.mode).toBe('LAHIRI')
    expect(a.calc.core.houses.bhavaSystem).toBe('placidus')
    const b = await st.save({ display: { chartStyle: 'north' } })
    expect(b.calc.core.ayanamsa.mode).toBe('LAHIRI')
  })
  it('a value given in the same patch wins over the preset', async () => {
    const st = new SettingsStore(join(fresh(), 'settings.json'))
    const s = await st.save({ calc: { core: { kp: { enabled: true }, houses: { bhavaSystem: 'porphyry' } } } })
    expect(s.calc.core.ayanamsa.mode).toBe('KRISHNAMURTI')
    expect(s.calc.core.houses.bhavaSystem).toBe('porphyry')
  })
})

describe('overlapping saves are serialized', () => {
  it('a display save and a calc save started together both persist', async () => {
    const file = join(fresh(), 'settings.json')
    const st = new SettingsStore(file)
    const [, last] = await Promise.all([st.save({ display: { chartStyle: 'north' } }), st.save({ calc: { core: { nodes: { type: 'true' } } } })])
    expect(last.display.chartStyle).toBe('north')
    expect(last.calc.core.nodes.type).toBe('true')
    const reloaded = await new SettingsStore(file).get()
    expect(reloaded.display.chartStyle).toBe('north')
    expect(reloaded.calc.core.nodes.type).toBe('true')
  })
  it('a rejected patch does not block later saves', async () => {
    const st = new SettingsStore(join(fresh(), 'settings.json'))
    await expect(st.save({ calc: { core: { nodes: { type: 'bogus' as never } } } })).rejects.toThrow()
    const s = await st.save({ display: { chartStyle: 'east' } })
    expect(s.display.chartStyle).toBe('east')
  })
})

describe('persisted data from another app version is upgraded, not discarded', () => {
  it('settings file with a missing key and an unknown key keeps every other preference', async () => {
    const dir = fresh()
    const file = join(dir, 'settings.json')
    const st = new SettingsStore(file)
    await st.save({ calc: { core: { ayanamsa: { mode: 'RAMAN' } } }, display: { chartStyle: 'north' } })
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { calc: { panchanga: Record<string, unknown>; extra?: number } }
    delete raw.calc.panchanga['nearBoundarySeconds']
    raw.calc.extra = 1
    writeFileSync(file, JSON.stringify(raw))
    const warnings: string[] = []
    const s = await new SettingsStore(file, { warn: (m) => warnings.push(m) }).get()
    expect(s.calc.core.ayanamsa.mode).toBe('RAMAN')
    expect(s.display.chartStyle).toBe('north')
    expect(s.calc.panchanga.nearBoundarySeconds).toBe(defaultCalcSettings().panchanga.nearBoundarySeconds)
    expect(warnings.join(' ')).toMatch(/calc\.panchanga\.nearBoundarySeconds: missing/)
    expect(warnings.join(' ')).toMatch(/calc\.extra: unknown key/)
    expect(readdirSync(dir).some((n) => n.startsWith('settings.pre-upgrade-'))).toBe(true)
  })

  it('a chart file whose settings snapshot lacks a key is listed, loadable and deletable', async () => {
    const dir = join(fresh(), 'charts')
    const warnings: string[] = []
    const store = new ChartStore(dir, { appVersion: 't', remove: (p) => rm(p), warn: (m) => warnings.push(m) })
    const saved: SavedChartFile = await store.save({
      input: {
        name: 'Old',
        dateTime: { year: 1990, month: 5, day: 10, hour: 9, minute: 0, second: 0 },
        place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
      },
      resolved: { zone: 'Asia/Kolkata', offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: 'x', jdUt: 2448021.6, jdTt: 2448021.6007, deltaTSeconds: 57, jdConversion: 'utcToJd' },
      settings: { ...defaultCalcSettings(), core: { ...defaultCalcSettings().core, ayanamsa: { ...defaultCalcSettings().core.ayanamsa, mode: 'RAMAN' } } },
    })
    const path = join(dir, `${saved.id}.json`)
    const raw = JSON.parse(readFileSync(path, 'utf8')) as { settings: { panchanga: Record<string, unknown> } }
    delete raw.settings.panchanga['nearBoundarySeconds']
    writeFileSync(path, JSON.stringify(raw))
    expect((await store.list()).map((c) => c.id)).toEqual([saved.id])
    const loaded = await store.load(saved.id)
    expect(loaded.settings.core.ayanamsa.mode).toBe('RAMAN')
    expect(loaded.settings.panchanga.nearBoundarySeconds).toBe(defaultCalcSettings().panchanga.nearBoundarySeconds)
    expect(warnings.join(' ')).toMatch(/nearBoundarySeconds: missing/)
    await store.delete(saved.id)
    expect(await store.list()).toEqual([])
  })

  it('a chart file from a newer format is still refused', async () => {
    const { parseSavedChart } = await import('../../src/main/storage')
    expect(() => parseSavedChart({ schemaVersion: 99 })).toThrow(/unsupported schemaVersion/)
  })
})
