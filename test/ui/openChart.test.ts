/**
 * model/openChart.ts and model/saved.ts (plan E17), DOM-free: the open policy's decisions against a recording fake
 * API (which computation runs, with which input), and the words, numbers and lookups of the saved-chart warnings and
 * chip. End-to-end behaviour against the real engine and library: test/regression/saved-chart-reopen.test.ts.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import type { ComputeChartRequest, JyotishApi, Result, SaveChartRequest } from '@shared/api'
import type { CalcSettings, ChartFingerprint, ChartInput, ChartResult, DashaPeriod, DeepPartial, EngineErrorCode, SavedChartFile, TimeResolution } from '@shared/types'
import { CALC_SETTINGS_SCHEMA, DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS, effectiveCalcSettings, sameValue, schemaLeafPaths } from '@shared/settings'
import { mergeCalcSettings } from '@engine/index'
import { applySavedSettings, computeSaved, openSavedChart, recomputeChart, saveOpenedChart } from '../../src/renderer/src/model/openChart'
import {
  BANNER_CHANGES,
  compareVersions,
  fingerprintChanges,
  inWords,
  keepPinnedResolution,
  newerAppWarning,
  notAppliedText,
  offsetPair,
  patchOf,
  runningText,
  chipActions,
  reresolveCopy,
  savedChip,
  savedContext,
  savedSettingsPatch,
  settingChanges,
  settingsDifferWarning,
  settingValue,
  spanText,
  tabContext,
  timeNote,
  unreadableKeys,
  unreadableSettingsWarning,
  withSavedWarnings,
  type ReresolveSide,
  type SavedChartContext,
  type SavedChip,
} from '../../src/renderer/src/model/saved'
import type { LabelMode } from '../../src/renderer/src/model/names'

// ---------------------------------------------------------------------------------------------------
// A recording fake API: every computation is answered by a script and logged.
// ---------------------------------------------------------------------------------------------------

type Answer = { offsetMinutes: number; jdUt: number } | { error: EngineErrorCode }

function fakeChart(input: ChartInput, settings: CalcSettings, a: { offsetMinutes: number; jdUt: number }): ChartResult {
  const ik = input.timeMode === 'ishtakala' && input.ishtakala
  const time = {
    zone: input.place.tz,
    offsetMinutes: a.offsetMinutes,
    offsetSource: input.pinnedResolution ? input.pinnedResolution.offsetSource : 'iana',
    tzdataVersion: input.pinnedResolution ? input.pinnedResolution.tzdataVersion : '2025b',
    jdUt: a.jdUt,
    jdTt: a.jdUt + 0.0008,
    deltaTSeconds: 69,
    jdConversion: settings.core.time.jdConversion,
    zoneRules: { source: 'runtime-icu', version: '2025b' },
    unpinned: input.pinnedResolution ? { offsetMinutes: 60, offsetSource: 'iana', jdUt: a.jdUt + 0.01, drift: true } : undefined,
    ishtakala: ik ? { input: ik, ghatiUnit: settings.core.time.ishtakalaGhatiUnit, sunriseDefinition: settings.core.sunrise.definition, wall: ECHO } : undefined,
  }
  return { input, settings, time, warnings: [], meta: { appVersion: '1.0.0', tzdataVersion: '2025b', sweVersion: '2.10' } } as unknown as ChartResult
}

/** The wall-clock echo the fake gives an iṣṭakāla (IK-8). */
const ECHO = { year: 1930, month: 7, day: 15, hour: 11, minute: 58, second: 7 }

interface Fake {
  api: JyotishApi
  computed: ChartInput[]
  saved: SaveChartRequest[]
}

function fakeApi(
  answer: (input: ChartInput) => Answer,
  opts: { resolve?: (input: ChartInput, settings: CalcSettings) => Partial<TimeResolution> | { error: EngineErrorCode }; file?: SavedChartFile; calc?: () => CalcSettings } = {},
): Fake {
  const computed: ChartInput[] = []
  const saved: SaveChartRequest[] = []
  const err = <T>(code: EngineErrorCode): Result<T> => ({ ok: false, error: { code, message: `${code} (fake)` } })
  const api = {
    async computeChart(req: ComputeChartRequest): Promise<Result<ChartResult>> {
      computed.push(req.input)
      const a = answer(req.input)
      return 'error' in a ? err(a.error) : { ok: true, value: fakeChart(req.input, req.settings, a) }
    },
    async resolveTime(req: { input: ChartInput; settings: CalcSettings }): Promise<Result<TimeResolution>> {
      const r = opts.resolve?.(req.input, req.settings)
      if (r && 'error' in r) return err(r.error)
      return { ok: true, value: { status: 'ok', candidates: [], ...r } as TimeResolution }
    },
    async loadChart(): Promise<Result<SavedChartFile>> {
      return opts.file ? { ok: true, value: opts.file } : err('NOT_FOUND')
    },
    async saveChart(req: SaveChartRequest): Promise<Result<SavedChartFile>> {
      saved.push(req)
      return { ok: true, value: { ...(opts.file as SavedChartFile), id: req.id ?? 'new-id', input: req.input, resolved: req.resolved, settings: req.settings } }
    },
    async getSettings() {
      return { ok: true, value: { calc: opts.calc?.() ?? DEFAULT_CALC_SETTINGS, display: {} } }
    },
  }
  return { api: api as unknown as JyotishApi, computed, saved }
}

const INPUT: ChartInput = {
  name: 'Test',
  dateTime: { year: 1930, month: 7, day: 15, hour: 12, minute: 0, second: 0 },
  place: { name: 'Amsterdam', lat: 52.37, lon: 4.9, elevation: 0, tz: 'Europe/Amsterdam' },
  timeMode: 'zone',
}
const RESOLVED: SavedChartFile['resolved'] = {
  zone: 'Europe/Amsterdam',
  offsetMinutes: 79.533,
  offsetSource: 'iana',
  tzdataVersion: '2019c',
  jdUt: 2426172.94,
  jdTt: 2426172.9403,
  deltaTSeconds: 24,
  jdConversion: 'utcToJd',
}
const PIN = { offsetMinutes: 79.533, offsetSource: 'iana', tzdataVersion: '2019c' }

function ctxOf(over: Partial<SavedChartContext> = {}, input: ChartInput = INPUT): SavedChartContext {
  return { id: 'id-1', modifiedAtIso: '', settings: DEFAULT_CALC_SETTINGS, resolved: RESOLVED, input, appVersion: '1.0.0', fingerprint: null, issues: [], upgraded: false, instant: 'auto', use: { kind: 'current' }, ...over }
}
const SAVED = { offsetMinutes: RESOLVED.offsetMinutes, jdUt: RESOLVED.jdUt }
const julday = mergeCalcSettings({ core: { time: { jdConversion: 'julday' } } })

describe('the open policy (computeSaved): which computation runs', () => {
  it('step 1: today’s resolution is the saved one: one computation, unpinned', async () => {
    const f = fakeApi(() => SAVED)
    const r = await computeSaved(f.api, ctxOf(), DEFAULT_CALC_SETTINGS)
    expect(f.computed).toEqual([INPUT])
    expect(r.saved.use).toEqual({ kind: 'current' })
  })

  it('step 2: same time settings, another offset (zone data): recomputed with the saved offset pinned', async () => {
    const f = fakeApi((i) => (i.pinnedResolution ? SAVED : { offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }))
    const r = await computeSaved(f.api, ctxOf(), DEFAULT_CALC_SETTINGS)
    expect(f.computed).toEqual([INPUT, { ...INPUT, pinnedResolution: PIN }])
    expect(r.saved.use).toEqual({ kind: 'pinned', why: 'tzdata' })
    expect(r.chart.time.jdUt).toBe(RESOLVED.jdUt)
  })

  it('step 2: same time settings, a clock time today’s data cannot resolve: pinned', async () => {
    const f = fakeApi((i) => (i.pinnedResolution ? SAVED : { error: 'TIME_UNRESOLVED' }))
    const r = await computeSaved(f.api, ctxOf(), DEFAULT_CALC_SETTINGS)
    expect(f.computed.map((i) => i.pinnedResolution ?? null)).toEqual([null, PIN])
    expect(r.saved.use).toEqual({ kind: 'pinned', why: 'tzdata' })
  })

  it('step 3: other time settings and another offset: the current settings apply (no pin)', async () => {
    const f = fakeApi(() => ({ offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }))
    const r = await computeSaved(f.api, ctxOf(), julday)
    expect(f.computed).toEqual([INPUT])
    expect(r.saved.use).toEqual({ kind: 'current' })
  })

  it('step 3: the saved birth moment kept by the user: one pinned computation while the time settings differ, the policy again once they match', async () => {
    const f = fakeApi(() => SAVED)
    expect((await computeSaved(f.api, ctxOf({ instant: 'saved' }), julday)).saved.use).toEqual({ kind: 'pinned', why: 'saved' })
    expect(f.computed).toEqual([{ ...INPUT, pinnedResolution: PIN }])
    expect((await computeSaved(f.api, ctxOf({ instant: 'saved' }), DEFAULT_CALC_SETTINGS)).saved.use).toEqual({ kind: 'current' })
  })

  it('step 4: other time settings, unresolved: a stale choice dropped when the time now resolves on its own', async () => {
    const withChoice = { ...INPUT, offsetChoice: { offsetMinutes: 120 } }
    const f = fakeApi((i) => (i.offsetChoice ? { error: 'TIME_UNRESOLVED' } : SAVED))
    const r = await computeSaved(f.api, ctxOf({}, withChoice), julday)
    expect(f.computed).toEqual([withChoice, INPUT])
    expect(r.saved.use).toEqual({ kind: 'current' })
  })

  it('step 4: other time settings, unresolved: the candidate matching the saved offset, by its own exact value', async () => {
    const exact = 79.533 + 1e-10
    const f = fakeApi((i) => (i.offsetChoice ? SAVED : { error: 'TIME_UNRESOLVED' }), {
      resolve: () => ({ status: 'ambiguous', candidates: [{ offsetMinutes: 19.533 }, { offsetMinutes: exact }] as TimeResolution['candidates'] }),
    })
    const r = await computeSaved(f.api, ctxOf(), julday)
    expect(f.computed[1]).toEqual({ ...INPUT, offsetChoice: { offsetMinutes: exact } })
    expect(r.saved.use).toEqual({ kind: 'unresolved', status: 'ambiguous', reading: 'choice' })
  })

  it('step 4: no candidate matches: pinned, and the chip offers the birth data form', async () => {
    const f = fakeApi((i) => (i.pinnedResolution ? SAVED : { error: 'TIME_UNRESOLVED' }), {
      resolve: () => ({ status: 'nonexistent', candidates: [{ offsetMinutes: 0 }, { offsetMinutes: 60 }] as TimeResolution['candidates'] }),
    })
    const r = await computeSaved(f.api, ctxOf(), julday)
    expect(f.computed[1]).toEqual({ ...INPUT, pinnedResolution: PIN })
    expect(r.saved.use).toEqual({ kind: 'unresolved', status: 'nonexistent', reading: 'saved' })
    expect(savedChip({ chart: r.chart, saved: r.saved, savedId: 'id-1', calc: julday })?.time?.action).toBe('edit')
  })

  const IK: ChartInput = { ...INPUT, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1930, month: 7, day: 15 }, ghati: 70, vighati: 0 } }
  const IK_CLOCK: ChartInput = { ...INPUT, timeMode: 'fixedOffset', fixedOffsetMinutes: 79.533 }

  it('an iṣṭakāla the current settings cannot place: the engine’s echo under the saved settings, at the saved offset; the chart keeps the iṣṭakāla input', async () => {
    for (const code of ['TIME_ISHTAKALA_RANGE', 'TIME_ISHTAKALA_POLAR'] as const) {
      const seen: CalcSettings[] = []
      const f = fakeApi((i) => (i.timeMode === 'ishtakala' ? { error: code } : { offsetMinutes: 79.533, jdUt: RESOLVED.jdUt - 0.4 / 86400 }), {
        resolve: (_i, settings) => {
          seen.push(settings)
          return { status: 'ok', jdUt: RESOLVED.jdUt, offsetMinutes: 79.533, ishtakala: { wall: ECHO } as TimeResolution['ishtakala'] }
        },
      })
      const saved = mergeCalcSettings({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } })
      const r = await computeSaved(f.api, ctxOf({ settings: saved }, IK), DEFAULT_CALC_SETTINGS)
      expect(seen).toEqual([saved])
      expect(f.computed[1]).toEqual({ ...IK_CLOCK, dateTime: ECHO })
      expect(r.saved.use).toEqual({ kind: 'ishtakala', wall: ECHO })
      // The tab's input is the stored iṣṭakāla, its dateTime the clock time shown (an edit keeps the iṣṭakāla).
      expect(r.chart.input).toEqual({ ...IK, dateTime: ECHO })
      const note = timeNote(r.saved, r.chart)
      expect(note?.text).toBe(
        'With the current settings this iṣṭakāla cannot be placed in its Vedic day (from one sunrise to the next), so the chart is shown at the clock time of the birth moment saved with it, 15 July 1930, 11:58:07 at UTC+01:19:32 (to the second: 0.4 s earlier).',
      )
      expect([note?.action, note?.label]).toEqual(['edit', 'Edit the birth data…'])
    }
  })

  it('an iṣṭakāla the saved settings cannot place either: the saved moment’s clock reading; further than 2 s from it, no chart', async () => {
    const f = fakeApi((i) => (i.timeMode === 'ishtakala' ? { error: 'TIME_ISHTAKALA_RANGE' } : SAVED), { resolve: () => ({ error: 'TIME_ISHTAKALA_RANGE' }) })
    const r = await computeSaved(f.api, ctxOf({}, IK), DEFAULT_CALC_SETTINGS)
    // 2426172.94 is 10:33:36 UT; at +01:19:31.98 the clock read 11:53:07.98, shown to the whole second.
    const wall = { year: 1930, month: 7, day: 15, hour: 11, minute: 53, second: 7 }
    expect(f.computed[1]).toEqual({ ...IK_CLOCK, dateTime: wall })
    expect(r.saved.use).toEqual({ kind: 'ishtakala', wall })
    expect(timeNote(r.saved, r.chart)?.text).toMatch(/, 15 July 1930, 11:53:07 at UTC\+01:19:32\.$/)
    const far = fakeApi((i) => (i.timeMode === 'ishtakala' ? { error: 'TIME_ISHTAKALA_RANGE' } : { offsetMinutes: 79.533, jdUt: RESOLVED.jdUt + 2.5 / 86400 }), {
      resolve: () => ({ error: 'TIME_ISHTAKALA_RANGE' }),
    })
    await expect(computeSaved(far.api, ctxOf({}, IK), DEFAULT_CALC_SETTINGS)).rejects.toMatchObject({ code: 'TIME_ISHTAKALA_RANGE' })
  })

  it('the chart’s input is the file’s input in every use kind; only a pin for zone data alone stays on it (item 7)', async () => {
    const withChoice = { ...INPUT, offsetChoice: { offsetMinutes: 120 } }
    const cases: [string, Fake, SavedChartContext, CalcSettings, ChartInput][] = [
      ['current', fakeApi(() => SAVED), ctxOf(), DEFAULT_CALC_SETTINGS, INPUT],
      ['pinned tzdata', fakeApi((i) => (i.pinnedResolution ? SAVED : { offsetMinutes: 60, jdUt: 1 })), ctxOf(), DEFAULT_CALC_SETTINGS, { ...INPUT, pinnedResolution: PIN as ChartInput['pinnedResolution'] }],
      ['pinned saved', fakeApi(() => SAVED), ctxOf({ instant: 'saved' }), julday, INPUT],
      ['stale choice dropped', fakeApi((i) => (i.offsetChoice ? { error: 'TIME_UNRESOLVED' } : SAVED)), ctxOf({}, withChoice), julday, withChoice],
      [
        'unresolved choice',
        fakeApi((i) => (i.offsetChoice ? SAVED : { error: 'TIME_UNRESOLVED' }), { resolve: () => ({ status: 'ambiguous', candidates: [{ offsetMinutes: 79.533 }] as TimeResolution['candidates'] }) }),
        ctxOf(),
        julday,
        INPUT,
      ],
      [
        'unresolved saved',
        fakeApi((i) => (i.pinnedResolution ? SAVED : { error: 'TIME_UNRESOLVED' }), { resolve: () => ({ status: 'nonexistent', candidates: [{ offsetMinutes: 0 }] as TimeResolution['candidates'] }) }),
        ctxOf(),
        julday,
        INPUT,
      ],
    ]
    for (const [what, f, ctx, calc, expected] of cases) {
      const r = await computeSaved(f.api, ctx, calc)
      expect(r.chart.input, what).toEqual(expected)
    }
  })

  it('only zone-mode clock times are pinned: a fixed offset, LMT or an unknown birth time is never', async () => {
    for (const input of [
      { ...INPUT, timeMode: 'fixedOffset', fixedOffsetMinutes: 60 },
      { ...INPUT, timeMode: 'lmt' },
      { ...INPUT, timeKnown: false },
    ] as ChartInput[]) {
      const f = fakeApi(() => ({ offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }))
      expect((await computeSaved(f.api, ctxOf({}, input), DEFAULT_CALC_SETTINGS)).saved.use).toEqual({ kind: 'current' })
      expect(f.computed).toHaveLength(1)
    }
  })

  it('any other error is the input’s own and propagates; a pin stored in the file is never sent as is', async () => {
    const bad = fakeApi(() => ({ error: 'INVALID_INPUT' }))
    await expect(computeSaved(bad.api, ctxOf(), DEFAULT_CALC_SETTINGS)).rejects.toMatchObject({ code: 'INVALID_INPUT' })
    const stale = { ...INPUT, pinnedResolution: { offsetMinutes: 1, offsetSource: 'iana' as const, tzdataVersion: 'old' } }
    const f = fakeApi(() => SAVED, { file: { ...fileOf(), input: stale } })
    const o = await openSavedChart(f.api, 'id-1', DEFAULT_CALC_SETTINGS)
    expect(f.computed).toEqual([INPUT])
    expect(o.saved && 'input' in o.saved ? o.saved.input : null).toEqual(INPUT)
  })

  it('a recompute of a saved chart goes through the policy again; an unsaved chart is recomputed from its input as entered', async () => {
    const f = fakeApi((i) => (i.pinnedResolution ? SAVED : { offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }), { file: fileOf() })
    const o = await openSavedChart(f.api, 'id-1', DEFAULT_CALC_SETTINGS)
    f.computed.length = 0
    const re = await recomputeChart(f.api, o, structuredClone(DEFAULT_CALC_SETTINGS))
    expect(f.computed.map((i) => i.pinnedResolution ?? null)).toEqual([null, PIN])
    expect(re.chart.time.jdUt).toBe(RESOLVED.jdUt)
    f.computed.length = 0
    const plain = await recomputeChart(f.api, { chart: o.chart, savedId: null, calc: DEFAULT_CALC_SETTINGS, saved: null }, DEFAULT_CALC_SETTINGS)
    expect(f.computed).toHaveLength(1)
    expect(plain.saved).toBeNull()
    // The pin of a file the workspace forgot (its tab's `saved` dropped with it) goes: an unsaved chart has no saved offset.
    expect(o.chart.input.pinnedResolution).toEqual(PIN)
    expect(f.computed).toEqual([INPUT])
  })

  it('a context is the tab’s only while the tab shows its file; one left from a deleted file is dropped with its pin at the next recompute', async () => {
    const ctx = ctxOf({ use: { kind: 'pinned', why: 'tzdata' } })
    expect(tabContext({ saved: ctx, savedId: 'id-1' })).toBe(ctx)
    expect(tabContext({ saved: ctx, savedId: null })).toBeNull()
    expect(tabContext({ saved: ctx, savedId: 'id-2' })).toBeNull()
    expect(tabContext({ saved: { settings: julday, resolved: RESOLVED }, savedId: 'id-1' })).toBeNull()
    expect(savedContext(fileOf())).toMatchObject({ id: 'id-1', modifiedAtIso: '' })
    // The deleted file's tab (the workspace cleared `savedId`): one computation of the input as stored, no pin.
    const f = fakeApi(() => ({ offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }))
    const chart = { ...fakeChart({ ...INPUT, pinnedResolution: PIN as ChartInput['pinnedResolution'] }, DEFAULT_CALC_SETTINGS, SAVED), warnings: [{ code: 'SAVED_SETTINGS_DIFFER', severity: 'warning', message: 'old', source: 's' }] } as ChartResult
    const r = await recomputeChart(f.api, { chart, savedId: null, calc: DEFAULT_CALC_SETTINGS, saved: ctx }, DEFAULT_CALC_SETTINGS)
    expect(f.computed).toEqual([INPUT])
    expect([r.saved, r.savedId, r.chart.warnings]).toEqual([null, null, []])
  })
})

function fileOf(): SavedChartFile {
  return { schemaVersion: 1, id: 'id-1', createdAtIso: '', modifiedAtIso: '', app: { name: 'jyotish', version: '1.0.0' }, input: INPUT, resolved: RESOLVED, settings: DEFAULT_CALC_SETTINGS }
}

describe('saving and applying', () => {
  it('⌘S records the chart’s results with it (fingerprint, item 6), looked up from the engine output', async () => {
    const f = fakeApi(() => SAVED)
    const base = (await computeSaved(f.api, ctxOf(), DEFAULT_CALC_SETTINGS)).chart
    const jd = base.time.jdUt
    const period = (key: string, level: number, start: number, end: number, children?: unknown[]): unknown => ({ key, level, startJdUt: start, endJdUt: end, children })
    const chart = {
      ...base,
      lagna: { sign: 7, degInSign: 12.5 },
      bodies: { Mo: { nakshatra: { index: 11, pada: 3 } } },
      vargas: { charts: { D9: { lagnaSign: 4 } } },
      dashas: {
        vimshottari: {
          periods: [
            period('Ra', 1, jd - 4000, jd + 1000.3, [period('Ra', 2, jd - 4000, jd - 3000), period('Ju', 2, jd - 3000, jd + 200)]),
            period('Ju', 1, jd + 1000.3, jd + 6844.7),
            period('Sa', 1, jd + 6844.7, jd + 13784.2),
            period('Me', 1, jd + 13784.2, jd + 20000),
          ],
        },
      },
    } as unknown as ChartResult
    await saveOpenedChart(f.api, { chart, savedId: null, calc: DEFAULT_CALC_SETTINGS, saved: null })
    const sent = f.saved[0]!
    expect(sent.resolved.offsetMinutes).toBe(79.533)
    const day = (x: number): number => Math.floor(x + 0.5) - 0.5
    expect(sent.fingerprint).toEqual({
      lagnaSign: 7,
      d9LagnaSign: 4,
      moonNakshatra: 11,
      moonPada: 3,
      vimshottariAtBirth: { md: 'Ra', ad: 'Ju' },
      mdBoundaries: [day(jd + 1000.3), day(jd + 6844.7), day(jd + 13784.2)],
      appVersion: '1.0.0',
      sweVersion: '2.10',
      tzdbVersion: '2025b',
    })
  })

  it('“Apply this chart’s saved settings”: success only when the settings in use then act as the snapshot; what changed, as read back', async () => {
    const saved = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    let calc = DEFAULT_CALC_SETTINGS
    const f = fakeApi(() => SAVED, { calc: () => calc })
    const patches: DeepPartial<CalcSettings>[] = []
    const accept = async (p: DeepPartial<CalcSettings>): Promise<void> => {
      patches.push(p)
      calc = mergeCalcSettings(p, calc)
    }
    const done = await applySavedSettings(f.api, { settings: saved, issues: [] }, DEFAULT_CALC_SETTINGS, accept)
    expect(patches).toEqual([savedSettingsPatch(saved, DEFAULT_CALC_SETTINGS).patch])
    expect(done).toEqual({ count: 1, undo: { core: { ayanamsa: { mode: 'LAHIRI' } } }, remaining: [], skipped: [] })
    expect(settingChanges(saved, calc)).toEqual([])
    // A rejected save (setCalc reports it itself): nothing changed, no success claimed.
    calc = DEFAULT_CALC_SETTINGS
    expect(await applySavedSettings(f.api, { settings: saved, issues: [] }, DEFAULT_CALC_SETTINGS, async () => undefined)).toBeNull()
    // Nothing to apply: setCalc is not called.
    let called = false
    expect(await applySavedSettings(f.api, { settings: DEFAULT_CALC_SETTINGS, issues: [] }, DEFAULT_CALC_SETTINGS, async () => void (called = true))).toBeNull()
    expect(called).toBe(false)
  })

  it('a store that changes more or less than the patch: the undo restores everything that changed, and what still differs is said', async () => {
    const saved = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' }, nodes: { type: 'true' } } })
    let calc = DEFAULT_CALC_SETTINGS
    const f = fakeApi(() => SAVED, { calc: () => calc })
    // The store takes the ayanāṃśa only and adds a change of its own (the bhāva system).
    const store = async (): Promise<void> => void (calc = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' }, houses: { bhavaSystem: 'placidus' } } }, calc))
    const done = await applySavedSettings(f.api, { settings: saved, issues: [] }, DEFAULT_CALC_SETTINGS, store)
    expect(done?.count).toBe(2)
    expect(done?.remaining.map((c) => c.key).sort()).toEqual(['core.houses.bhavaSystem', 'core.nodes.type'])
    expect(sameValue(mergeCalcSettings(done?.undo, calc), DEFAULT_CALC_SETTINGS)).toBe(true)
  })

  it('savedSettingsPatch sets the keys that act differently and those that act once they are set; its undo restores the settings in use', () => {
    const saved = mergeCalcSettings({ core: { ayanamsa: { mode: 'USER', userAyanT0Deg: 23.5 }, time: { lmtPolicy: 'zoneLmt' } } })
    const current = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    const { patch, undo, count } = savedSettingsPatch(saved, current)
    expect(count).toBe(settingChanges(saved, current).length)
    const applied = mergeCalcSettings(patch, current)
    expect(sameValue(effectiveCalcSettings(applied), effectiveCalcSettings(saved))).toBe(true)
    expect(sameValue(mergeCalcSettings(undo, applied), current)).toBe(true)
    // A user-defined value equal to the default it reads while unused is no listed difference, but is set with USER.
    const d = DEFAULT_CALC_SETTINGS.core.ayanamsa.userAyanT0Deg
    const user = mergeCalcSettings({ core: { ayanamsa: { mode: 'USER', userAyanT0Deg: d } } })
    const other = mergeCalcSettings({ core: { ayanamsa: { userAyanT0Deg: d + 1 } } })
    expect(settingChanges(user, other).map((c) => c.key)).toEqual(['core.ayanamsa.mode'])
    const p = savedSettingsPatch(user, other)
    expect(p.keys).toEqual(['core.ayanamsa.mode', 'core.ayanamsa.userAyanT0Deg'])
    expect(sameValue(effectiveCalcSettings(mergeCalcSettings(p.patch, other)), effectiveCalcSettings(user))).toBe(true)
  })

  it('a patch or undo that sets KP sets the ayanāṃśa and the bhāva system too, so the store’s KP preset cannot replace them', () => {
    const kpLahiri = mergeCalcSettings({ core: { kp: { enabled: true } } })
    const { patch, undo, count } = savedSettingsPatch(kpLahiri, DEFAULT_CALC_SETTINGS)
    expect(count).toBe(1)
    expect(patch).toEqual({ core: { kp: { enabled: true }, ayanamsa: { mode: 'LAHIRI' }, houses: { bhavaSystem: 'sripati' } } })
    expect(undo).toEqual({ core: { kp: { enabled: false }, ayanamsa: { mode: 'LAHIRI' }, houses: { bhavaSystem: 'sripati' } } })
    expect(patchOf(DEFAULT_CALC_SETTINGS, ['core.nodes.type'])).toEqual({ core: { nodes: { type: 'mean' } } })
  })
})

// ---------------------------------------------------------------------------------------------------
// Words and numbers
// ---------------------------------------------------------------------------------------------------

describe('words and numbers', () => {
  it('spans read to the second (as the offsets beside them), below a minute to the millisecond', () => {
    expect(spanText(0.466)).toBe('0.466 s')
    expect(spanText(-0.466)).toBe('0.466 s')
    expect(spanText(1171.98)).toBe('19 min 32 s')
    expect(spanText(3730)).toBe('1 h 2 min 10 s')
    expect(spanText(3600)).toBe('1 h')
    expect(spanText(59.9996)).toBe('1 min')
  })

  it('offsets side by side: both to the second when either has seconds (±HH:MM:SS, item 5)', () => {
    expect(offsetPair(330, 60)).toEqual(['UTC+05:30', 'UTC+01:00'])
    expect(offsetPair(79.533, 60)).toEqual(['UTC+01:19:32', 'UTC+01:00:00'])
    expect(offsetPair(-270, -240)).toEqual(['UTC−04:30', 'UTC−04:00'])
  })

  it('versions compare part by part; a newer file is said, an older or equal one is not', () => {
    expect(compareVersions('0.10.0', '0.9.2')).toBe(1)
    expect(compareVersions('1.2.3-beta.1', '1.2.3')).toBe(0)
    expect(compareVersions('1.2', '1.2.0')).toBe(0)
    expect(newerAppWarning('1.0.0', '1.0.0')).toBeNull()
    expect(newerAppWarning('0.9.0', '1.0.0')).toBeNull()
    expect(newerAppWarning('', '1.0.0')).toBeNull()
    expect(newerAppWarning('1.1.0', '1.0.0')?.code).toBe('SAVED_BY_NEWER_APP')
  })

  it('glyphs no bundled face has become words', () => {
    expect(inWords('UTC → JD conversion')).toBe('UTC to JD conversion')
    expect(inWords('Empty→0')).toBe('Empty to 0')
    expect(inWords('orb ≥ 2°, ≤ 5°')).toBe('orb at least 2°, at most 5°')
  })

  it('a value is said in words, never by an identifier', () => {
    // Updated (U8a brief item 1): the catalogue named this value by its Swiss Ephemeris function (julday), so the notice
    // left it out; the option is now named in words, and the notice says them, aside included, as for the other value.
    expect(settingValue('core.time.jdConversion', 'julday')).toBe('“Older (clock read as universal time)”')
    expect(settingValue('core.time.jdConversion', 'utcToJd')).toBe('“Exact (with leap seconds)”')
    expect(settingValue('core.ayanamsa.mode', 'RAMAN')).toBe('“Raman”')
  })

  it('the banner names the first three differences and counts the rest', () => {
    const changes = settingChanges(
      mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' }, nodes: { type: 'true' }, time: { lmtPolicy: 'zoneLmt' }, houses: { bhavaSystem: 'placidus' } } }),
      DEFAULT_CALC_SETTINGS,
    )
    expect(changes.length).toBeGreaterThan(BANNER_CHANGES)
    const w = settingsDifferWarning(changes)
    expect(w?.message).toMatch(new RegExp(`; and ${changes.length - BANNER_CHANGES} more\\.$`))
    expect(w?.message).not.toMatch(/[→'"]|core\./)
    expect(settingsDifferWarning([])).toBeNull()
  })

  it('SAVED_SETTINGS_UNREADABLE only for invalid values (D37), each named once', () => {
    expect(unreadableSettingsWarning([{ kind: 'unknown', path: 'core.futureKey' }, { kind: 'missing', path: 'core.ayanamsa.mode' }])).toBeNull()
    const w = unreadableSettingsWarning([
      { kind: 'invalid', path: 'core.ayanamsa.mode' },
      { kind: 'invalid', path: 'core.ayanamsa.mode' },
      { kind: 'invalid', path: 'core.nodes.type' },
      { kind: 'unknown', path: 'core.futureKey' },
    ])
    expect(w?.message).toBe(
      'This chart’s saved settings hold 2 values this version cannot read: Ayanāṃśa; Lunar nodes. The chart is shown with the current values, which may differ from the saved ones.',
    )
  })

  it('unreadable values: invalid ones only, each setting once; a group or the whole snapshot stands for every setting in it', () => {
    expect(unreadableKeys([{ kind: 'unknown', path: 'core.futureKey' }, { kind: 'missing', path: 'core.ayanamsa.mode' }])).toEqual([])
    expect(unreadableKeys([{ kind: 'invalid', path: 'core.nodes.type' }, { kind: 'invalid', path: 'core.ayanamsa.mode' }, { kind: 'invalid', path: 'core.ayanamsa.mode' }])).toEqual([
      'core.ayanamsa.mode',
      'core.nodes.type',
    ])
    const leaves = schemaLeafPaths(CALC_SETTINGS_SCHEMA)
    const group = unreadableKeys([{ kind: 'invalid', path: 'core.ayanamsa' }])
    expect(group).toEqual(leaves.filter((p) => p.startsWith('core.ayanamsa.')))
    expect(group).toContain('core.ayanamsa.mode')
    expect(unreadableKeys([{ kind: 'invalid', path: '(root)' }])).toEqual(leaves)
    // A group is named by its settings, never by its key.
    const w = unreadableSettingsWarning([{ kind: 'invalid', path: 'core.ayanamsa' }])
    expect(w?.message).toMatch(new RegExp(`^This chart’s saved settings hold ${group.length} values this version cannot read: Ayanāṃśa; .+; and ${group.length - BANNER_CHANGES} more\\. The chart is shown with the current values, which may differ from the saved ones\\.$`))
    expect(w?.message).not.toMatch(/Ayanamsa|core\./)
  })

  it('a value this version cannot read is never listed as saved and never patched; with KP the setting in use is set explicitly', () => {
    // The library put the default (Lahiri) in place of the stored ayanāṃśa; the settings in use are Raman.
    const saved = mergeCalcSettings({ core: { kp: { enabled: true }, ayanamsa: { mode: 'LAHIRI' }, nodes: { type: 'true' } } })
    const current = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    const unreadable = ['core.ayanamsa.mode']
    expect(settingChanges(saved, current).map((c) => c.key)).toContain('core.ayanamsa.mode')
    expect(settingChanges(saved, current, unreadable).map((c) => c.key)).toEqual(['core.nodes.type', 'core.kp.enabled'])
    expect(settingsDifferWarning(settingChanges(saved, current, unreadable))?.message).not.toMatch(/Lahiri/)
    const p = savedSettingsPatch(saved, current, unreadable)
    expect([p.keys, p.count]).toEqual([['core.nodes.type', 'core.kp.enabled'], 2])
    // Setting KP sets the ayanāṃśa and the bhāva system too (the store's KP preset would replace them): the ayanāṃśa
    // in use, Raman, since what was saved for it is unknown.
    expect(p.patch).toEqual({ core: { kp: { enabled: true }, ayanamsa: { mode: 'RAMAN' }, houses: { bhavaSystem: 'sripati' }, nodes: { type: 'true' } } })
    expect(p.undo).toEqual({ core: { kp: { enabled: false }, ayanamsa: { mode: 'RAMAN' }, houses: { bhavaSystem: 'sripati' }, nodes: { type: 'mean' } } })
    // Only the unreadable value differs: nothing to list, nothing to patch.
    expect(settingChanges(DEFAULT_CALC_SETTINGS, current, unreadable)).toEqual([])
    expect(savedSettingsPatch(DEFAULT_CALC_SETTINGS, current, unreadable).count).toBe(0)
    // The toast says what it left as it is, and why.
    expect(notAppliedText([])).toBe('')
    expect(notAppliedText(['core.ayanamsa.mode'])).toBe('Left as it is, because this version cannot read the value saved with the chart: Ayanāṃśa.')
    expect(notAppliedText(['core.ayanamsa.mode', 'core.nodes.type', 'core.houses.bhavaSystem'])).toBe(
      'Left as they are, because this version cannot read the values saved with the chart: Ayanāṃśa; Lunar nodes; and 1 more.',
    )
  })

  it('“Apply” with a value this version cannot read: never set, and returned as left as it is', async () => {
    let calc = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    const before = calc
    const f = fakeApi(() => SAVED, { calc: () => calc })
    const patches: DeepPartial<CalcSettings>[] = []
    const store = async (p: DeepPartial<CalcSettings>): Promise<void> => {
      patches.push(p)
      calc = mergeCalcSettings(p, calc)
    }
    const saved = mergeCalcSettings({ core: { nodes: { type: 'true' } } })
    const done = await applySavedSettings(f.api, { settings: saved, issues: [{ kind: 'invalid', path: 'core.ayanamsa.mode' }] }, before, store)
    expect(patches).toEqual([{ core: { nodes: { type: 'true' } } }])
    expect(done).toEqual({ count: 1, undo: { core: { nodes: { type: 'mean' } } }, remaining: [], skipped: ['core.ayanamsa.mode'] })
    expect(calc.core.ayanamsa.mode).toBe('RAMAN')
  })

  it('a chart compared again sheds the notes of its earlier comparison (a chart saved anew, or no longer saved)', () => {
    const own = { code: 'TIME_HISTORICAL_ZONE', severity: 'info', message: 'engine', source: 'e' } as ChartResult['warnings'][number]
    const old = { code: 'SAVED_SETTINGS_DIFFER', severity: 'warning', message: 'old file', source: 's' } as ChartResult['warnings'][number]
    const chart = { ...fakeChart(INPUT, DEFAULT_CALC_SETTINGS, SAVED), warnings: [old, own] } as ChartResult
    expect(withSavedWarnings(chart, null, DEFAULT_CALC_SETTINGS).warnings).toEqual([own])
    const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    const again = withSavedWarnings(chart, ctxOf({ settings: raman }), DEFAULT_CALC_SETTINGS).warnings
    expect(again.map((w) => w.code)).toEqual(['SAVED_SETTINGS_DIFFER', 'TIME_HISTORICAL_ZONE'])
    expect(again[0]?.message).toBe('This chart was saved with other calculation settings and is shown with the current ones: Ayanāṃśa (saved “Raman”, now “Lahiri”).')
    const clean = { ...chart, warnings: [own] } as ChartResult
    expect(withSavedWarnings(clean, ctxOf(), DEFAULT_CALC_SETTINGS)).toBe(clean)
  })

  it('fingerprint differences in words: the nakṣatra before its pada', () => {
    const fp: ChartFingerprint = {
      lagnaSign: 0,
      d9LagnaSign: 3,
      moonNakshatra: 5,
      moonPada: 2,
      vimshottariAtBirth: { md: 'Ra', ad: 'Ju' },
      mdBoundaries: [2440000.5],
      appVersion: '1',
      sweVersion: '2',
      tzdbVersion: '3',
    }
    expect(fingerprintChanges(fp, fp)).toEqual([])
    expect(fingerprintChanges(fp, { ...fp, moonNakshatra: 6, moonPada: 3 })).toEqual(['the Moon’s nakṣatra'])
    expect(fingerprintChanges(fp, { ...fp, moonPada: 3, lagnaSign: 1, d9LagnaSign: 4, mdBoundaries: [2440001.5] })).toEqual([
      'the Lagna sign',
      'the Navāṃśa Lagna sign',
      'the Moon’s pada',
      'the dates of the first Viṃśottarī mahādaśās',
    ])
  })

  it('a birth moment that moved at the same offset names the cause, each setting by its Settings name', () => {
    const at = (jdConversion: 'utcToJd' | 'julday', input: ChartInput = INPUT, settings: CalcSettings = julday): ChartResult => {
      const c = fakeChart(input, settings, { offsetMinutes: 79.533, jdUt: RESOLVED.jdUt + 0.6 / 86400 })
      return { ...c, time: { ...c.time, jdConversion } }
    }
    const lead = 'Resolved with the current settings, the birth moment is 0.6 s later than the one saved with this chart, at the same offset (UTC+01:19:32): '
    expect(timeNote(ctxOf(), at('julday'))?.text).toBe(`${lead}the UTC to JD conversion differs.`)
    expect(timeNote(ctxOf(), at('utcToJd'))?.text).toBe(`${lead}the conversion from UTC to Universal Time differs in this version.`)
    expect(timeNote(ctxOf(), at('utcToJd', { ...INPUT, timeKnown: false }))?.text).toBe(`${lead}the moment used for an unknown birth time differs.`)
    const ik: ChartInput = { ...INPUT, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1930, month: 7, day: 15 }, ghati: 5, vighati: 0 } }
    expect(timeNote(ctxOf(), at('utcToJd', ik, DEFAULT_CALC_SETTINGS))?.text).toBe(`${lead}the sunrise the iṣṭakāla is counted from differs.`)
    const dayFraction = mergeCalcSettings({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } })
    expect(timeNote(ctxOf(), at('utcToJd', ik, dayFraction))?.text).toBe(`${lead}the length of a ghaṭī differs.`)
    // Below a millisecond it is the saved moment.
    const same = fakeChart(INPUT, DEFAULT_CALC_SETTINGS, { offsetMinutes: 79.533, jdUt: RESOLVED.jdUt + 0.0009 / 86400 })
    expect(timeNote(ctxOf(), same)).toBeNull()
  })

  it('pinned for zone data: the zone data named as the status bar does; the engine’s drift flag decides; same data, this version’s rules', () => {
    const pinned = (tzdataVersion: string, drift = true): ChartResult => {
      const c = fakeChart({ ...INPUT, pinnedResolution: PIN as ChartInput['pinnedResolution'] }, DEFAULT_CALC_SETTINGS, SAVED)
      return { ...c, time: { ...c.time, unpinned: { offsetMinutes: 60, offsetSource: 'iana', jdUt: RESOLVED.jdUt + 1171.98 / 86400, drift }, zoneRules: { source: 'runtime-icu', version: tzdataVersion } } }
    }
    const ctx = ctxOf({ use: { kind: 'pinned', why: 'tzdata' } })
    const other = timeNote(ctx, pinned('2026a'))
    expect(other?.text).toBe(
      'Shown with the offset saved with this chart, UTC+01:19:32, from tzdata 2019c. The time zone data in use now, tzdata 2026a (ICU), gives UTC+01:00:00, which would make the birth moment 19 min 32 s later.',
    )
    expect([other?.action, other?.label]).toEqual(['reresolve', 'Re-resolve with the current time zone data…'])
    const same = timeNote(ctx, pinned('2019c'))
    expect(same?.text).toBe(
      'Shown with the offset saved with this chart, UTC+01:19:32 (the time zone’s rules). With the same time zone data, tzdata 2019c (ICU), this version of Jyotish reads this clock time as UTC+01:00:00 (the time zone’s rules), which would make the birth moment 19 min 32 s later.',
    )
    expect(same?.label).toBe('Re-resolve with this version’s rules…')
    expect(savedChip({ chart: pinned('2019c'), saved: ctx, savedId: 'id-1', calc: DEFAULT_CALC_SETTINGS })?.label).toBe('Birth time resolution changed')
    expect(savedChip({ chart: pinned('2026a'), saved: ctx, savedId: 'id-1', calc: DEFAULT_CALC_SETTINGS })?.label).toBe('Time zone data changed')
    expect(reresolveCopy({ ...ctx }, pinned('2019c')).title).toBe('Re-resolve with this version’s rules')
    expect(reresolveCopy({ ...ctx }, pinned('2026a')).title).toBe('Re-resolve with the current time zone data')
    // No drift (the engine’s flag): nothing to say.
    expect(timeNote(ctx, pinned('2026a', false))).toBeNull()
  })

  it('re-resolving is withheld, and the note says why, for a file this version would lose data of', () => {
    const c = fakeChart({ ...INPUT, pinnedResolution: PIN as ChartInput['pinnedResolution'] }, DEFAULT_CALC_SETTINGS, SAVED)
    const ctx = ctxOf({ use: { kind: 'pinned', why: 'tzdata' } })
    const lead = 'Shown with the offset saved with this chart, UTC+01:19:32, from tzdata 2019c. The time zone data in use now, tzdata 2025b (ICU), gives UTC+01:00:00, which would make the birth moment 14 min 24 s later. '
    const newer = timeNote({ ...ctx, appVersion: '9.0.0' }, c)
    expect(newer?.text).toBe(`${lead}Re-resolving is not offered: saving the chart here would drop what Jyotish 9.0.0 stored in it.`)
    expect(newer?.action).toBeNull()
    const bad = timeNote({ ...ctx, issues: [{ kind: 'invalid', path: 'core.nodes.type' }] }, c)
    expect(bad?.text).toBe(`${lead}Re-resolving is not offered: saving the chart here would write defaults for the settings this version cannot read.`)
    expect(bad?.action).toBeNull()
    expect(timeNote({ ...ctx, issues: [{ kind: 'unknown', path: 'core.futureKey' }] }, c)?.action).toBe('reresolve')
    // What accepting writes, said exactly: the snapshot in this version's form when the upgrade changed it.
    expect(reresolveCopy(ctx, c).writes).toBe(
      'Re-resolving saves the new offset and birth moment in the chart file, with the results they give; the birth data and the settings saved with the chart stay as they are.',
    )
    expect(reresolveCopy({ ...ctx, upgraded: true }, c).writes).toBe(
      'Re-resolving saves the new offset and birth moment in the chart file, with the results they give. The birth data stays as entered, and the settings saved with the chart are written in this version’s form, which acts the same.',
    )
  })

  it('the saved offset under another UTC to JD conversion: offered as the offset, and the moment shown is not claimed as the saved one', () => {
    const lmt = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt', jdConversion: 'julday' } } })
    const now = { ...fakeChart(INPUT, lmt, { offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }) }
    expect(timeNote(ctxOf(), now)?.label).toBe('Use the offset saved with this chart')
    expect(timeNote(ctxOf(), fakeChart(INPUT, mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' } } }), { offsetMinutes: 60, jdUt: RESOLVED.jdUt + 0.0136 }))?.label).toBe(
      'Use the birth moment saved with this chart',
    )
    const kept = fakeChart({ ...INPUT, pinnedResolution: PIN as ChartInput['pinnedResolution'] }, lmt, { offsetMinutes: 79.533, jdUt: RESOLVED.jdUt + 0.466 / 86400 })
    const note = timeNote(ctxOf({ use: { kind: 'pinned', why: 'saved' } }), kept)
    expect(note?.text).toBe(
      'Shown with the offset saved with this chart, UTC+01:19:32 (the time zone’s rules), 0.466 s later than the birth moment saved with it: the UTC to JD conversion differs. The current settings give UTC+01:00:00 (the time zone’s rules).',
    )
    expect([note?.action, note?.label]).toEqual(['useCurrent', 'Use the birth moment of the current settings'])
  })

  it('the chip’s menu: the saved settings first, then the time note’s action, by its own words', () => {
    const time = { severity: 'warning' as const, text: 't', action: 'edit' as const, label: 'Edit the birth data…' }
    const change = settingChanges(mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } }), DEFAULT_CALC_SETTINGS)
    expect(chipActions({ label: 'x', count: 1, changes: change, time })).toEqual([
      { id: 'apply', label: 'Apply this chart’s saved settings' },
      { id: 'edit', label: 'Edit the birth data…' },
    ])
    expect(chipActions({ label: 'x', count: null, changes: [], time: { ...time, action: null, label: null } })).toEqual([])
  })

  it('a setting whose stored value is the same on both sides is never listed as “saved X, now X”', () => {
    const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { calendarAyanamsa: 'chart' } })
    const lahiri = mergeCalcSettings({ panchanga: { calendarAyanamsa: 'chart' } })
    expect(settingsDifferWarning(settingChanges(raman, lahiri))?.message).toBe(
      'This chart was saved with other calculation settings and is shown with the current ones: Ayanāṃśa (saved “Raman”, now “Lahiri”).',
    )
    const d = DEFAULT_CALC_SETTINGS.core.ayanamsa.userAyanT0Deg + 0.5
    const user = mergeCalcSettings({ core: { ayanamsa: { mode: 'USER', userAyanT0Deg: d } } })
    const back = mergeCalcSettings({ core: { ayanamsa: { userAyanT0Deg: d } } })
    expect(settingsDifferWarning(settingChanges(user, back))?.message).toBe(
      'This chart was saved with other calculation settings and is shown with the current ones: Ayanāṃśa (saved “User-defined”, now “Lahiri”).',
    )
  })

  it('a rename keeps the pin (item 7); any change to the birth data drops it', () => {
    const pinned = { ...INPUT, pinnedResolution: PIN as ChartInput['pinnedResolution'] }
    expect(keepPinnedResolution(pinned, { ...INPUT, name: 'Renamed' }).pinnedResolution).toEqual(PIN)
    for (const next of [
      { ...INPUT, dateTime: { ...INPUT.dateTime, minute: 1 } },
      { ...INPUT, place: { ...INPUT.place, lat: 52.38 } },
      { ...INPUT, timeMode: 'lmt' as const },
      { ...INPUT, offsetChoice: { offsetMinutes: 60 } },
    ]) {
      expect(keepPinnedResolution(pinned, next)).not.toHaveProperty('pinnedResolution')
    }
    expect(keepPinnedResolution(INPUT, { ...INPUT, name: 'x' })).not.toHaveProperty('pinnedResolution')
  })

  it('no chip for an unsaved chart or a bare snapshot; the running periods read as a chain', () => {
    const chart = fakeChart(INPUT, DEFAULT_CALC_SETTINGS, SAVED)
    expect(savedChip({ chart, saved: null, savedId: null, calc: DEFAULT_CALC_SETTINGS })).toBeNull()
    expect(savedChip({ chart, saved: { settings: julday, resolved: RESOLVED }, savedId: 'id-1', calc: DEFAULT_CALC_SETTINGS })).toBeNull()
    expect(savedChip({ chart, saved: savedContext(fileOf()), savedId: 'id-1', calc: DEFAULT_CALC_SETTINGS })).toBeNull()
    expect(runningText([], 'en')).toBe('—')
  })
})

// ---------------------------------------------------------------------------------------------------
// The chip's and the dialog's content, rendered (components/SavedChartChip.tsx)
// ---------------------------------------------------------------------------------------------------

/**
 * The popover's menu and the re-resolution table, rendered from the component module itself. It is .tsx, which vitest
 * transforms but the node tsconfig (no JSX) does not compile, so it is loaded at run time by a computed path with its
 * prop types here (as test/ui/planetTable.test.ts loads PlanetTable). Opening the popover, focus and the toasts need a
 * DOM and run in the e2e step (test/e2e/steps/saved-chart.mjs) once the chart header mounts the chip.
 */
describe('SavedChartChip: the popover lists each difference, then the actions in order; the preview table', () => {
  type ChipModule = {
    SavedChipMenu: (p: { chip: SavedChip; onRun: (a: string) => void }) => ReturnType<typeof createElement>
    ReresolveTable: (p: { saved: ReresolveSide; fresh: ReresolveSide; savedOffset: number; mode: LabelMode }) => ReturnType<typeof createElement>
  }
  const CHIP = '../../src/renderer/src/components/SavedChartChip' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const load = async (): Promise<{ m: ChipModule; wrap: (el: ReturnType<typeof createElement>) => string }> => {
    const m = (await import(/* @vite-ignore */ CHIP)) as ChipModule
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as {
      AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: unknown }) => ReturnType<typeof createElement>
    }
    const settings = { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }
    const wrap = (el: ReturnType<typeof createElement>): string => renderToStaticMarkup(createElement(AppProvider, { api: fakeApi(() => SAVED).api, mock: false, initialSettings: settings, children: el }))
    return { m, wrap }
  }
  /** The text a reader gets: tags dropped, the screen-reader-only words of degree values left out. */
  const text = (html: string): string =>
    html
      .replace(/<span class="visually-hidden sr-text">.*?<\/span>/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

  // Updated (INT-R w2a f2): the time note was a bullet of the settings list, so `Saved with other settings 2` showed
  // three bullets; the list now holds exactly the counted settings, and the note follows it, unbulleted, under a rule.
  it('the menu: settings (exactly the counted ones), the time note under them, then “Apply…” and the time action, in that order', async () => {
    const { m, wrap } = await load()
    const c = fakeChart({ ...INPUT, pinnedResolution: PIN as ChartInput['pinnedResolution'] }, julday, SAVED)
    const o = { chart: c, saved: ctxOf({ use: { kind: 'pinned', why: 'tzdata' } }), savedId: 'id-1', calc: mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } }) }
    const chip = savedChip(o)
    expect(chip?.label).toBe('Saved with other settings')
    const html = wrap(createElement(m.SavedChipMenu, { chip: chip as SavedChip, onRun: () => undefined }))
    const items = [...html.matchAll(/<li>(.*?)<\/li>/g)].map((x) => text(x[1] ?? ''))
    expect(items).toEqual(['Ayanāṃśa (saved “Lahiri”, now “Raman”)'])
    expect(items.length).toBe(chip?.count)
    const notes = [...html.matchAll(/<p class="([^"]*)">(.*?)<\/p>/g)].map((x) => [x[1], text(x[2] ?? '')])
    expect(notes).toEqual([
      [
        'pop-note after',
        'Shown with the offset saved with this chart, UTC+01:19:32, from tzdata 2019c. The time zone data in use now, tzdata 2025b (ICU), gives UTC+01:00:00, which would make the birth moment 14 min 24 s later.',
      ],
    ])
    expect(html.indexOf('</ul>')).toBeLessThan(html.indexOf('class="pop-note after"'))
    expect(html).toContain('<span lang="sa-Latn">Ayanāṃśa</span>')
    const buttons = [...html.matchAll(/<button type="button" class="menu-i">(.*?)<\/button>/g)].map((x) => text(x[1] ?? ''))
    expect(buttons).toEqual(['Apply this chart’s saved settings', 'Re-resolve with the current time zone data…'])
    // No action, no menu; no setting differs, so no list: the note alone, without a bullet or a rule.
    const quiet = wrap(createElement(m.SavedChipMenu, { chip: { label: 'x', count: null, changes: [], time: { severity: 'warning', text: 'Note.', action: null, label: null } }, onRun: () => undefined }))
    expect(quiet).not.toContain('class="menu"')
    expect(quiet).not.toContain('<ul')
    expect(quiet.startsWith('<p class="pop-note">Note.</p>')).toBe(true)
  })

  it('the preview: the offset to the second, the Lagna and the Viṃśottarī periods now, as saved and as re-resolved', async () => {
    const { m, wrap } = await load()
    const period = (key: string, level: number): DashaPeriod => ({ key, level, startJdUt: 0, endJdUt: 1 }) as unknown as DashaPeriod
    const saved: ReresolveSide = { offsetMinutes: 79.533, lagna: { sign: 3, degInSign: 12.5 }, running: [period('Ve', 1), period('Ma', 2)] }
    const fresh: ReresolveSide = { offsetMinutes: 60, lagna: { sign: 3, degInSign: 7.25 }, running: [period('Ve', 1), period('Ra', 2)] }
    const html = wrap(createElement(m.ReresolveTable, { saved, fresh, savedOffset: 79.533, mode: 'en' }))
    const rows = [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map((x) => text(x[1] ?? ''))
    expect(rows).toEqual(['Saved Re-resolved', 'Offset UTC+01:19:32 UTC+01:00:00', 'Lagna Cancer 12°30′ Cancer 7°15′', 'Viṃśottarī now Venus › Mars Venus › Rāhu'])
    expect(html).toContain('<th scope="col">Saved</th>')
    expect(html).toContain('<th scope="row">Offset</th>')
    // A degree value is read out in words (ui.tsx Deg).
    expect(html).toContain('<span class="visually-hidden sr-text">12 degrees 30 minutes</span>')
  })
})

// ---------------------------------------------------------------------------------------------------
// Source checks of the E17 files
// ---------------------------------------------------------------------------------------------------

/**
 * User-visible strings use typographic quotes (as test/ui/shell.test.ts checks the U1b files), and no string carries a
 * glyph outside the bundled faces (e2e lib/fonts.mjs NOT_IN_CMAP; tolerated only in Settings).
 */
describe('E17 sources: typographic quotes, no glyph outside the bundled faces', () => {
  const NOT_IN_CMAP = /[→←≥≤│℞◆★□○●△▲▼]/
  const files = ['model/saved.ts', 'model/openChart.ts', 'components/SavedChartChip.tsx']
  it.each(files)('%s', (f) => {
    const src = readFileSync(resolve('src/renderer/src', f), 'utf8')
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const bad: string[] = []
    const visit = (n: ts.Node): void => {
      const text =
        ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)
          ? n.text
          : null
      const selector = ts.isStringLiteral(n) && ts.isCallExpression(n.parent) && ts.isPropertyAccessExpression(n.parent.expression) && n.parent.expression.name.text === 'querySelector'
      if (text !== null && !ts.isImportDeclaration(n.parent) && !selector && (/['"]/.test(text) || NOT_IN_CMAP.test(text))) {
        bad.push(`${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${text.slice(0, 80)}`)
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
    expect(bad).toEqual([])
  })
})
