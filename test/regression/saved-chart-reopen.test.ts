/**
 * Regression (review finding "opening a saved chart discards the stored settings snapshot and resolution"). The
 * renderer recomputed `file.input` with the app's current settings and never compared the result with
 * `file.resolved` / `file.settings`, contrary to the SavedChartFile contract ("a different re-resolution must be
 * surfaced, not silently replaced"). Delhi 1850-03-10 06:00 saved under defaults (birthplace LMT) and reopened after
 * switching to lmtPolicy = zoneLmt moved by 44.55 min with no warning. Fix: model/saved.ts compares both and the App
 * puts the warnings on the chart.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput, SavedChartFile } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings } from '@engine/index'
import { savedChartWarnings, settingsDiff, withSavedWarnings } from '../../src/renderer/src/model/saved'

initEphemeris(resolve('resources/ephe'))

const input: ChartInput = {
  name: 'Delhi 1850',
  dateTime: { year: 1850, month: 3, day: 10, hour: 6, minute: 0, second: 0 },
  place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

function saveUnder(settings = DEFAULT_CALC_SETTINGS): Pick<SavedChartFile, 'settings' | 'resolved'> {
  const t = computeChart(input, settings).time
  return {
    settings,
    resolved: {
      zone: t.zone,
      offsetMinutes: t.offsetMinutes as number,
      offsetSource: t.offsetSource as NonNullable<typeof t.offsetSource>,
      tzdataVersion: t.tzdataVersion,
      jdUt: t.jdUt,
      jdTt: t.jdTt,
      deltaTSeconds: t.deltaTSeconds as number,
      jdConversion: t.jdConversion,
    },
  }
}

describe('reopening a saved chart surfaces differences (SavedChartFile contract)', () => {
  it('same settings, same resolution: no warning', () => {
    const file = saveUnder()
    const chart = computeChart(input, DEFAULT_CALC_SETTINGS)
    expect(savedChartWarnings(file, chart, DEFAULT_CALC_SETTINGS)).toEqual([])
    expect(withSavedWarnings(chart, file, DEFAULT_CALC_SETTINGS)).toBe(chart)
  })

  it('other settings that change the resolution: both differences are reported', () => {
    const file = saveUnder()
    const now = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' }, ayanamsa: { mode: 'RAMAN' } } })
    const chart = computeChart(input, now)
    const w = withSavedWarnings(chart, file, now).warnings
    const settingsW = w.find((x) => x.code === 'SAVED_SETTINGS_DIFFER')
    const resW = w.find((x) => x.code === 'SAVED_RESOLUTION_DIFFERS')
    expect(settingsW?.message).toContain('core.ayanamsa.mode: LAHIRI → RAMAN')
    expect(settingsW?.message).toContain('core.time.lmtPolicy: birthplaceLongitude → zoneLmt')
    expect(resW?.message).toContain('birthplaceLmt')
    expect(resW?.message).toContain('iana-zoneLmt')
    expect(Math.abs(chart.time.jdUt - file.resolved.jdUt) * 1440).toBeGreaterThan(40)
  })

  it('settingsDiff lists leaf paths only', () => {
    expect(settingsDiff({ a: { b: 1, c: [1, 2] } }, { a: { b: 1, c: [1, 3] } })).toEqual(['a.c'])
  })
})
