/**
 * The state fixtures of ruling I7 (docs/spec/redesign/IC.md §16, `test/fixtures/instrument-states.json`): the inputs of
 * the states every instrument gate covers besides the reference chart. Each chart input is the prototypes' (CHART1,
 * CHART2 in `docs/plan/design/prototype/data.js`; the polar place from the app gazetteer by GeoNames id), passes the IPC
 * validator unchanged, and every engine value the fixture records is the engine's (ruling I3: nothing typed). Each
 * display patch saves through the settings store with 0 issues.
 */
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, DisplaySettings, JdUt, SignIndex } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris } from '@engine/index'
import { SettingsStore } from '../../src/main/storage'
import * as V from '../../src/main/validate'
import { SAMPLE_INPUT } from '../../src/renderer/src/model/sample'

initEphemeris(resolve('resources/ephe'))

interface ChartEngine {
  jdUt: JdUt
  warningCodes: string[]
}
interface ChartState<E extends ChartEngine = ChartEngine> {
  input: ChartInput
  engine: E
}
interface DisplayState {
  display: Record<string, unknown>
}
interface States {
  reference: ChartState
  secondChart: ChartState
  unknownTime: ChartState<ChartEngine & { window: { start: JdUt; end: JdUt }; moonSigns: SignIndex[] }>
  polar: ChartState<ChartEngine & { vara: null }> & { geonameId: number }
  devanagariLabels: DisplayState
  reducedMotion: DisplayState & { emulateMedia: { reducedMotion: 'reduce' } }
}
const S = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as States

/** CHART1 and CHART2 of the prototypes (frozen design data, engine output; read, never edited). */
const PROTO: Record<string, { input: ChartInput }> = {}
runInNewContext(readFileSync(resolve('docs/plan/design/prototype/data.js'), 'utf8'), { window: PROTO })
const proto = (key: 'CHART1' | 'CHART2'): ChartInput => {
  const c = PROTO[key]
  if (c === undefined) throw new Error(`data.js has no ${key}`)
  return c.input
}

/** One row of the app gazetteer (resources/geo/places.json). */
interface GazetteerRow {
  i: number
  n: string
  lat: number
  lon: number
  e: number | null
  tz: string
  cc: string
  r: string
}

const CHARTS = ['reference', 'secondChart', 'unknownTime', 'polar'] as const
const engineOf = (input: ChartInput): ChartResult => computeChart(input, DEFAULT_CALC_SETTINGS)
const baseOf = (c: ChartResult): ChartEngine => ({ jdUt: c.time.jdUt, warningCodes: [...new Set(c.warnings.map((w) => w.code))].sort() })

describe('the I7 state fixtures (IC §16)', () => {
  it('holds the reference chart and the five states, no more', () => {
    expect(Object.keys(S).filter((k) => k !== '$comment')).toEqual(['reference', 'secondChart', 'unknownTime', 'polar', 'devanagariLabels', 'reducedMotion'])
  })

  it('the reference is CHART1 (only its name is the e2e’s); the second chart is CHART2, the app’s sample', () => {
    expect({ ...S.reference.input, name: proto('CHART1').name }).toEqual(proto('CHART1'))
    expect(S.reference.input.name).toBe('E2E Chennai 1987')
    expect(S.secondChart.input).toEqual(proto('CHART2'))
    expect(S.secondChart.input).toEqual(SAMPLE_INPUT)
  })

  it('the unknown-time state is the reference with timeKnown false', () => {
    expect(S.unknownTime.input).toEqual({ ...S.reference.input, name: 'E2E Chennai 1987, time unknown', timeKnown: false })
  })

  it('the polar place is the gazetteer’s row for its GeoNames id, read field for field', () => {
    const rows = JSON.parse(readFileSync(resolve('resources/geo/places.json'), 'utf8')) as GazetteerRow[]
    const found = rows.filter((r) => r.i === S.polar.geonameId)
    expect(found).toHaveLength(1)
    const g = found[0] as GazetteerRow
    expect(S.polar.input.place).toEqual({ name: g.n, lat: g.lat, lon: g.lon, elevation: g.e, tz: g.tz, countryCode: g.cc, admin1: g.r })
    expect(S.polar.input).toMatchObject({ dateTime: { year: 1995, month: 6, day: 21, hour: 3, minute: 30, second: 0 }, timeMode: 'zone' })
  })

  it.each(CHARTS)('%s: the input passes the IPC validator unchanged', (k) => {
    expect(V.chartInput(S[k].input)).toEqual(S[k].input)
  })

  it.each(CHARTS)('%s: jdUt and the warning codes are the engine’s', (k) => {
    expect({ jdUt: S[k].engine.jdUt, warningCodes: S[k].engine.warningCodes }).toEqual(baseOf(engineOf(S[k].input)))
  })

  it('unknown time: the window and the Moon’s signs over it are the engine’s', () => {
    const u = engineOf(S.unknownTime.input).unknownTime
    if (u === undefined) throw new Error('no unknownTime record')
    expect(S.unknownTime.engine.window).toEqual(u.window)
    expect(S.unknownTime.engine.moonSigns).toEqual(u.moonSigns.map((a) => a.value))
    expect(S.unknownTime.engine.warningCodes).toContain('TIME_UNKNOWN')
  })

  it('polar: the birth’s Vedic day has no sunrise, so the engine computes no vāra and says why', () => {
    expect(engineOf(S.polar.input).panchanga.vara).toBeNull()
    expect(S.polar.engine.vara).toBeNull()
    expect(S.polar.engine.warningCodes).toEqual(expect.arrayContaining(['SUNRISE_POLAR', 'SENSITIVITY_LAGNA_POLAR']))
  })

  it.each(['devanagariLabels', 'reducedMotion'] as const)('%s: the display patch saves with 0 issues and reads back', async (k) => {
    const warnings: string[] = []
    const st = new SettingsStore(join(mkdtempSync(join(tmpdir(), 'jy-states-')), 'settings.json'), { warn: (m) => warnings.push(m) })
    const saved = await st.save({ display: S[k].display as Partial<DisplaySettings> })
    expect(saved.display).toMatchObject(S[k].display)
    expect((await st.get()).display).toMatchObject(S[k].display)
    expect(warnings).toEqual([])
  })

  it('the patches are the states they name, and reduced motion also has its media emulation', () => {
    expect(S.devanagariLabels.display).toEqual({ labels: { script: 'hi' } })
    expect(S.reducedMotion.display).toEqual({ a11y: { reducedMotion: 'on' } })
    expect(S.reducedMotion.emulateMedia).toEqual({ reducedMotion: 'reduce' })
  })
})
