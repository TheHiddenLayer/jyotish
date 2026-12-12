/**
 * Regression: opening saved charts safely (plan-fixes E17, plan-final E17; review findings "opening a saved chart
 * discards the stored settings snapshot and resolution", "saved charts that fail to re-resolve cannot be opened",
 * "tzdata drift", "the saved-settings notice is shown only on Overview").
 *
 * End to end through the real IPC handlers (validation, the Result envelope, the in-process engine host, the chart
 * library and settings.json in a temporary folder): the renderer's model/openChart.ts and model/saved.ts run against
 * the same channels the app calls. Expected instants come from the engine's own fixed-offset path (an independent
 * route to the same JD), never from the code under test.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { IPC, type IpcChannel, type JyotishApi } from '@shared/api'
import type { CalcSettings, ChartInput, ChartResult, DeepPartial, SavedChartFile } from '@shared/types'
import { applyKpPreset, DEFAULT_CALC_SETTINGS, DEFAULT_CHANGES, getAt, REMOVED_KEYS, sameValue } from '@shared/settings'
import { initEphemeris, mergeCalcSettings } from '@engine/index'
import { upgradeCalcSettings } from '@engine/settings'
import { createHandlers, invokeHandler } from '../../src/main/handlers'
import { PlaceIndex } from '../../src/main/places'
import { ChartStore, SettingsStore } from '../../src/main/storage'
import { unwrap } from '../../src/renderer/src/api'
import {
  acceptReresolution,
  applySavedSettings,
  FILE_CHANGED,
  NOT_IN_LIBRARY,
  openedAfterSave,
  openSavedChart,
  recomputeChart,
  reresolvedChart,
  saveOpenedChart,
  saveRequestOf,
  saveToLibrary,
  setSavedInstant,
} from '../../src/renderer/src/model/openChart'
import {
  isSavedContext,
  keepPinnedResolution,
  notAppliedText,
  reresolveCopy,
  resolvedOf,
  savedChartWarnings,
  savedChip,
  settingChanges,
  settingChangeText,
  settingsDifferWarning,
  tabContext,
  timeNote,
  unpinnedInput,
  withSavedWarnings,
} from '../../src/renderer/src/model/saved'
import { INITIAL_WORKSPACE, workspaceReducer } from '../../src/renderer/src/shell/workspaceModel'

initEphemeris(resolve('resources/ephe'))

const APP = '1.2.3'

/** A JyotishApi over the main process's real handlers, in a fresh temporary library (and settings.json, when given). */
function freshApi(settingsFile?: unknown): { api: JyotishApi; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'jy-e17-'))
  if (settingsFile !== undefined) writeFileSync(join(dir, 'settings.json'), JSON.stringify(settingsFile))
  const h = createHandlers({
    appVersion: APP,
    places: async () => new PlaceIndex([]),
    charts: new ChartStore(join(dir, 'charts'), { appVersion: APP, remove: (p) => rm(p, { recursive: true, force: true }), allowPlaintext: true }),
    settings: new SettingsStore(join(dir, 'settings.json')),
    appInfo: () => ({ appVersion: APP, sweVersion: 'x', tzdataVersion: 'y', electronVersion: 'z', nodeVersion: 'n', ephePath: 'p' }),
  })
  const api = Object.fromEntries((Object.entries(IPC) as [string, IpcChannel][]).map(([name, ch]) => [name, (arg?: unknown) => invokeHandler(h[ch], arg)]))
  return { api: api as unknown as JyotishApi, dir }
}

const compute = async (api: JyotishApi, input: ChartInput, settings: CalcSettings): Promise<ChartResult> => unwrap(await api.computeChart({ input, settings }))
const save = async (api: JyotishApi, input: ChartInput, resolved: SavedChartFile['resolved'], settings: CalcSettings): Promise<string> =>
  unwrap(await api.saveChart({ input, resolved, settings })).id

/** The resolution a chart computed at `offsetMinutes` (the engine's fixed-offset path) would have saved. */
async function resolvedAt(api: JyotishApi, input: ChartInput, offsetMinutes: number, settings: CalcSettings, tzdataVersion: string, offsetSource: SavedChartFile['resolved']['offsetSource']): Promise<SavedChartFile['resolved']> {
  const c = await compute(api, { ...unpinnedInput(input), timeMode: 'fixedOffset', fixedOffsetMinutes: offsetMinutes, offsetChoice: null }, settings)
  return { ...resolvedOf(c), zone: input.place.tz, offsetSource, tzdataVersion }
}

/** No glyph outside the bundled faces, no settings key path, no raw identifier (e2e verifyNoDevStrings, lib/fonts.mjs). */
function expectWords(text: string): void {
  expect(text).not.toMatch(/[→←≥≤]/)
  expect(text).not.toMatch(/\b[a-z][a-zA-Z]*\.[a-z][a-zA-Z]*\.[a-zA-Z]+\b/)
  expect(text).not.toMatch(/\b(birthplaceLmt|iana-zoneLmt|birthplaceLongitude|zoneLmt|utcToJd|LAHIRI|RAMAN|KP_NEW|USER)\b/)
  expect(text).not.toMatch(/['"]/)
}

const DELHI: ChartInput = {
  name: 'Delhi 1850',
  dateTime: { year: 1850, month: 3, day: 10, hour: 6, minute: 0, second: 0 },
  place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

describe('reopening a saved chart surfaces every difference, in words (SavedChartFile contract)', () => {
  it('same settings, same resolution: no warning, no chip', async () => {
    const { api } = freshApi()
    const id = await save(api, DELHI, resolvedOf(await compute(api, DELHI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    expect(o.chart.warnings.filter((w) => w.code.startsWith('SAVED_'))).toEqual([])
    expect(savedChip(o)).toBeNull()
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'current' })
    expect(withSavedWarnings(o.chart, o.saved, DEFAULT_CALC_SETTINGS)).toBe(o.chart)
  })

  it('other settings that change the resolution: both differences are said in words, with no → (font tolerance) and no key path', async () => {
    const { api } = freshApi()
    const id = await save(api, DELHI, resolvedOf(await compute(api, DELHI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    const now = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' }, ayanamsa: { mode: 'RAMAN' } } })
    const o = await openSavedChart(api, id, now)
    const w = o.chart.warnings
    const settingsW = w.find((x) => x.code === 'SAVED_SETTINGS_DIFFER')
    const resW = w.find((x) => x.code === 'SAVED_RESOLUTION_DIFFERS')
    expect(settingsW?.message).toBe(
      'This chart was saved with other calculation settings and is shown with the current ones: Ayanāṃśa (saved “Lahiri”, now “Raman”); LMT era policy (saved “Birthplace longitude”, now “IANA zone LMT”).',
    )
    expect(resW?.severity).toBe('warning')
    expect(resW?.message).toBe(
      'Resolved with the current settings, the birth time is UTC+05:53:28 (the time zone’s local mean time); this chart was saved with UTC+05:08:50 (the birthplace’s local mean time), so the birth moment is now 44 min 38 s earlier.',
    )
    for (const x of [settingsW, resW]) expectWords(x?.message ?? '')
    expect(Math.abs(o.chart.time.jdUt - (isSavedContext(o.saved) ? o.saved.resolved.jdUt : 0)) * 1440).toBeGreaterThan(40)
    // The chip lists every difference and offers the saved settings and the saved birth moment.
    const chip = savedChip(o)
    expect(chip?.label).toBe('Saved with other settings')
    expect(chip?.count).toBe(2)
    expect(chip?.time?.action).toBe('useSaved')
  })

  it('after a deliberate change of a time setting the current one applies; the saved birth moment is offered and kept until undone (item 3)', async () => {
    const { api } = freshApi()
    const savedChart = await compute(api, DELHI, DEFAULT_CALC_SETTINGS)
    const id = await save(api, DELHI, resolvedOf(savedChart), DEFAULT_CALC_SETTINGS)
    const zoneLmt = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' } } })
    const o = await openSavedChart(api, id, zoneLmt)
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'current' })
    expect(savedChip(o)?.time?.action).toBe('useSaved')
    // "Use the birth moment saved with this chart": the saved offset, pinned; nothing is written.
    const kept = await setSavedInstant(api, o, zoneLmt, 'saved')
    expect(kept.chart.time.jdUt).toBe(savedChart.time.jdUt)
    expect(isSavedContext(kept.saved) && kept.saved.use).toEqual({ kind: 'pinned', why: 'saved' })
    const note = savedChip(kept)?.time
    expect(note?.severity).toBe('info')
    expect(note?.action).toBe('useCurrent')
    expect(note?.text).toBe(
      'Shown at the birth moment saved with this chart, UTC+05:08:50 (the birthplace’s local mean time). The current settings give UTC+05:53:28 (the time zone’s local mean time).',
    )
    expectWords(note?.text ?? '')
    // A later recompute keeps the choice; with the saved time settings back, the policy applies again.
    expect((await recomputeChart(api, kept, structuredClone(zoneLmt))).chart.time.jdUt).toBe(savedChart.time.jdUt)
    const back = await recomputeChart(api, kept, DEFAULT_CALC_SETTINGS)
    expect(back.chart.time.jdUt).toBe(savedChart.time.jdUt)
    expect(isSavedContext(back.saved) && back.saved.use).toEqual({ kind: 'current' })
    expect(savedChip(back)).toBeNull()
    // "Use the birth moment of the current settings".
    expect((await setSavedInstant(api, kept, zoneLmt, 'auto')).chart.time.jdUt).toBe(o.chart.time.jdUt)
    expect(unwrap(await api.loadChart(id)).resolved).toEqual(resolvedOf(savedChart))
  })
})

// plan-fixes E17 tests ------------------------------------------------------------------------------------------------

const AMSTERDAM: ChartInput = {
  name: 'Amsterdam 1930',
  dateTime: { year: 1930, month: 7, day: 15, hour: 12, minute: 0, second: 0 },
  place: { name: 'Amsterdam', lat: 52.3676, lon: 4.9041, elevation: 0, tz: 'Europe/Amsterdam' },
  timeMode: 'zone',
}

describe('Amsterdam 1930, saved at +01:19:32 (79.533 min) with older zone data (tzdata-only drift, item 2)', () => {
  it('reopens with jdUt === file.resolved.jdUt (bit-identical) until re-resolution is accepted; accepting writes the new offset', async () => {
    const { api } = freshApi()
    const resolved = await resolvedAt(api, AMSTERDAM, 79.533, DEFAULT_CALC_SETTINGS, '2019c', 'iana')
    const id = await save(api, AMSTERDAM, resolved, DEFAULT_CALC_SETTINGS)
    // Today's runtime zone data (ICU, no backzone: Amsterdam follows Brussels) gives another offset for this time.
    expect((await compute(api, AMSTERDAM, DEFAULT_CALC_SETTINGS)).time.offsetMinutes).toBe(60)

    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    expect(o.chart.time.jdUt).toBe(resolved.jdUt)
    expect(o.chart.time.offsetMinutes).toBe(79.533)
    expect(o.chart.input.pinnedResolution).toEqual({ offsetMinutes: 79.533, offsetSource: 'iana', tzdataVersion: '2019c' })
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'pinned', why: 'tzdata' })
    const chip = savedChip(o)
    expect(chip?.label).toBe('Time zone data changed')
    expect(chip?.count).toBeNull()
    expect(chip?.time?.action).toBe('reresolve')
    const tz = o.chart.time.zoneRules?.version ?? o.chart.meta.tzdataVersion
    const later = (o.chart.time.unpinned?.jdUt ?? 0) - o.chart.time.jdUt
    expect(later * 86400).toBeCloseTo(19 * 60 + 31.98, 3)
    expect(chip?.time?.text).toBe(
      `Shown with the offset saved with this chart, UTC+01:19:32, from tzdata 2019c. The time zone data in use now, tzdata ${tz} (ICU), gives UTC+01:00:00, which would make the birth moment 19 min 32 s later.`,
    )
    expect(chip?.time?.label).toBe('Re-resolve with the current time zone data…')
    // The dialog says exactly what accepting writes (this file's snapshot is already in this version's form).
    const copy = isSavedContext(o.saved) ? reresolveCopy(o.saved, o.chart) : null
    expect(copy?.title).toBe('Re-resolve with the current time zone data')
    expect(copy?.lead).toBe(`This chart is shown with the offset saved with it, UTC+01:19:32, from tzdata 2019c. The time zone data in use now, tzdata ${tz} (ICU), gives another offset for its birth time.`)
    expect(copy?.writes).toBe('Re-resolving saves the new offset and birth moment in the chart file, with the results they give; the birth data and the settings saved with the chart stay as they are.')
    expectWords(chip?.time?.text ?? '')
    expect(o.chart.warnings.find((w) => w.code === 'SAVED_RESOLUTION_DIFFERS')?.message).toBe(chip?.time?.text)

    // Reopening and recomputing (a settings change elsewhere) keep the saved instant.
    expect((await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)).chart.time.jdUt).toBe(resolved.jdUt)
    expect((await recomputeChart(api, o, structuredClone(DEFAULT_CALC_SETTINGS))).chart.time.jdUt).toBe(resolved.jdUt)
    expect(unwrap(await api.loadChart(id)).resolved).toEqual(resolved)

    // The preview recomputes without the pin; only accepting writes the file.
    const next = await reresolvedChart(api, o, DEFAULT_CALC_SETTINGS)
    expect(next?.time.offsetMinutes).toBe(60)
    expect(next?.input.pinnedResolution).toBeUndefined()
    expect(unwrap(await api.loadChart(id)).resolved).toEqual(resolved)
    const before = unwrap(await api.loadChart(id))
    const after = await acceptReresolution(api, o, DEFAULT_CALC_SETTINGS, next as ChartResult)
    const file = unwrap(await api.loadChart(id))
    expect(file.resolved.offsetMinutes).toBe(60)
    expect(file.resolved.jdUt).toBe(next?.time.jdUt)
    expect(file.input).toEqual(before.input)
    expect(file.settings).toEqual(before.settings)
    expect(file.fingerprint?.lagnaSign).toBe(next?.lagna.sign)
    expect(after.chart.time.jdUt).toBe(next?.time.jdUt)
    expect(after.chart.input.pinnedResolution).toBeUndefined()
    expect(savedChip(after)).toBeNull()
    expect(after.chart.warnings.filter((w) => w.code.startsWith('SAVED_'))).toEqual([])
  })

  it('a rename keeps `resolved` (item 7); a changed birth time drops the pin', async () => {
    const { api } = freshApi()
    const resolved = await resolvedAt(api, AMSTERDAM, 79.533, DEFAULT_CALC_SETTINGS, '2019c', 'iana')
    const o = await openSavedChart(api, await save(api, AMSTERDAM, resolved, DEFAULT_CALC_SETTINGS), DEFAULT_CALC_SETTINGS)
    const renamed = keepPinnedResolution(o.chart.input, { ...unpinnedInput(o.chart.input), name: 'Amsterdam, renamed' })
    const c = await compute(api, renamed, DEFAULT_CALC_SETTINGS)
    expect(resolvedOf(c)).toEqual(resolved)
    const moved = keepPinnedResolution(o.chart.input, { ...unpinnedInput(o.chart.input), dateTime: { ...AMSTERDAM.dateTime, hour: 13 } })
    expect(moved.pinnedResolution).toBeUndefined()
    expect((await compute(api, moved, DEFAULT_CALC_SETTINGS)).time.offsetMinutes).toBe(60)
  })
})

const MUMBAI: ChartInput = {
  name: 'Mumbai 1854',
  dateTime: { year: 1854, month: 6, day: 27, hour: 23, minute: 30, second: 0 },
  place: { name: 'Mumbai', lat: 18.975, lon: 72.8258, elevation: 0, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

describe('Mumbai 1854-06-27 23:30 saved under the zone’s LMT (no lockout, item 1)', () => {
  it('opens under the defaults, where that clock time does not exist, at the saved birth moment (fallback, no toast), and offers the birth data form', async () => {
    const { api } = freshApi()
    const zoneLmt = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' } } })
    const savedChart = await compute(api, MUMBAI, zoneLmt)
    expect([savedChart.time.offsetMinutes, savedChart.time.offsetSource]).toEqual([353 + 28 / 60, 'iana-zoneLmt'])
    const id = await save(api, MUMBAI, resolvedOf(savedChart), zoneLmt)
    // Under the defaults (birthplace longitude) the clocks jumped from Bombay's mean time to the zone's past 23:30.
    await expect(compute(api, MUMBAI, DEFAULT_CALC_SETTINGS)).rejects.toMatchObject({ code: 'TIME_UNRESOLVED' })
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    expect(o.chart.time.jdUt).toBe(savedChart.time.jdUt)
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'unresolved', status: 'nonexistent', reading: 'saved' })
    const res = o.chart.warnings.find((w) => w.code === 'SAVED_RESOLUTION_DIFFERS')
    expect(res?.message).toBe(
      'With the current settings this clock time did not occur (the clocks skipped it), and no reading matches the offset saved with this chart, so it is shown at the saved birth moment, UTC+05:53:28. Edit the birth data to choose a reading.',
    )
    expectWords(res?.message ?? '')
    const chip = savedChip(o)
    expect(chip?.label).toBe('Saved with other settings')
    expect(chip?.changes.map((c) => c.key)).toEqual(['core.time.lmtPolicy'])
    expect(chip?.time?.action).toBe('edit')
    // The edit form starts from the input as stored, with no pin: its resolution prompt chooses the reading.
    expect(o.chart.input).toEqual(unwrap(await api.loadChart(id)).input)
    expect(o.chart.input.pinnedResolution).toBeUndefined()
    // Recomputing under other settings goes through the same policy (never a failed recompute).
    expect((await recomputeChart(api, o, mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } }))).chart.time.jdUt).toBe(savedChart.time.jdUt)
    expect(unwrap(await api.loadChart(id)).resolved).toEqual(resolvedOf(savedChart))
  })
})

const NEW_YORK_OVERLAP: ChartInput = {
  name: 'New York, clocks back',
  dateTime: { year: 2021, month: 11, day: 7, hour: 1, minute: 30, second: 0 },
  place: { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 0, tz: 'America/New_York' },
  timeMode: 'zone',
}

describe('a clock time the current settings cannot resolve never locks the chart (item 1)', () => {
  const earlier = mergeCalcSettings({ core: { time: { ambiguityResolution: 'earlier' } } })

  it('the saved offset names a candidate: the chart opens with that reading', async () => {
    const { api } = freshApi()
    const savedChart = await compute(api, NEW_YORK_OVERLAP, earlier)
    expect(savedChart.time.offsetMinutes).toBe(-240)
    const id = await save(api, NEW_YORK_OVERLAP, resolvedOf(savedChart), earlier)
    await expect(compute(api, NEW_YORK_OVERLAP, DEFAULT_CALC_SETTINGS)).rejects.toMatchObject({ code: 'TIME_UNRESOLVED' })
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    expect(o.chart.time.jdUt).toBe(savedChart.time.jdUt)
    // The reading is the open policy's, not the file's: the tab (and an edit from it) keeps the input as stored.
    expect(o.chart.input).toEqual(unwrap(await api.loadChart(id)).input)
    expect(o.chart.input.offsetChoice).toBeUndefined()
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'unresolved', status: 'ambiguous', reading: 'choice' })
    const note = savedChip(o)?.time
    expect(note?.text).toBe('With the current settings this clock time occurred twice (the clocks went back); the reading saved with this chart, UTC−04:00, is used.')
    expect(note?.action).toBeNull()
    expect(unwrap(await api.loadChart(id)).input.offsetChoice).toBeUndefined()
  })

  it('no candidate matches the saved offset: the saved birth moment, pinned, and the birth data form is offered', async () => {
    const { api } = freshApi()
    const resolved = await resolvedAt(api, NEW_YORK_OVERLAP, -270, earlier, '2019c', 'iana')
    const id = await save(api, NEW_YORK_OVERLAP, resolved, earlier)
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    expect(o.chart.time.jdUt).toBe(resolved.jdUt)
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'unresolved', status: 'ambiguous', reading: 'saved' })
    const note = savedChip(o)?.time
    expect(note?.action).toBe('edit')
    expect(note?.text).toBe(
      'With the current settings this clock time occurred twice (the clocks went back), and no reading matches the offset saved with this chart, so it is shown at the saved birth moment, UTC−04:30. Edit the birth data to choose a reading.',
    )
  })
})

const CHENNAI: ChartInput = {
  name: 'Chennai 1985',
  dateTime: { year: 1985, month: 8, day: 20, hour: 7, minute: 15, second: 0 },
  place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 0, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

describe('Chennai 1985 saved under the KP preset (items 4 and 5)', () => {
  it('the chip and the banner show on every section, not only Overview; applying the saved settings clears them, with an undo', async () => {
    const { api } = freshApi()
    const kp = applyKpPreset(DEFAULT_CALC_SETTINGS)
    const id = await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, kp)), kp)
    const calc = unwrap(await api.getSettings()).calc
    const o = await openSavedChart(api, id, calc)
    // The workspace tab, moved to the Daśā section: the chip is the tab's, whatever the section shows.
    let ws = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: o })
    const tabId = ws.active
    ws = workspaceReducer(ws, { t: 'section', id: tabId, section: 'dashas' })
    const tab = ws.tabs.find((t) => t.id === tabId)
    expect(tab?.section).toBe('dashas')
    const chip = tab ? savedChip(tab) : null
    expect(chip?.label).toBe('Saved with other settings')
    expect(chip?.count).toBe(settingChanges(kp, calc).length)
    expect(chip?.changes.map((c) => c.key)).toContain('core.ayanamsa.mode')
    expect(tab?.chart.warnings.some((w) => w.code === 'SAVED_SETTINGS_DIFFER' && w.severity === 'warning')).toBe(true)
    for (const c of chip?.changes ?? []) expectWords(`${c.label} ${c.saved ?? ''} ${c.now ?? ''}`)

    const setCalc = async (patch: DeepPartial<CalcSettings>): Promise<void> => void unwrap(await api.saveSettings({ calc: patch }))
    const done = await applySavedSettings(api, { settings: kp, issues: [] }, calc, setCalc)
    expect(done?.count).toBe(chip?.count)
    const applied = unwrap(await api.getSettings()).calc
    expect(settingChanges(kp, applied)).toEqual([])
    const re = await recomputeChart(api, o, applied)
    expect(savedChip(re)).toBeNull()
    expect(re.chart.warnings.filter((w) => w.code.startsWith('SAVED_'))).toEqual([])
    // Undo restores the settings in use before.
    await setCalc(done?.undo ?? {})
    expect(sameValue(unwrap(await api.getSettings()).calc, calc)).toBe(true)
  })
})

// C1 Request #1: the snapshot is compared as the settings act ----------------------------------------------------------

const fixtureCalc = (name: string): Record<string, unknown> => JSON.parse(readFileSync(resolve(`test/fixtures/settings-epoch0-${name}.json`), 'utf8')).calc

describe('SAVED_SETTINGS_DIFFER compares effectiveCalcSettings of both sides (C1, D21)', () => {
  /** C1's added keys: a value only in form while the chart's ayanāṃśa is not USER (effectiveCalcSettings). */
  const C1_KEYS = ['core.ayanamsa.userAyanT0Kind', 'core.ayanamsa.userAyanT0Deg', 'panchanga.calendarAyanamsa']

  it('a pre-epoch Lahiri snapshot: no difference from C1’s keys against the fresh-install defaults, none at all against the same settings in use', async () => {
    const snapshot = upgradeCalcSettings(fixtureCalc('defaults')).settings
    // In form the snapshot differs from the defaults in every C1 key; as the settings act it does not.
    expect([snapshot.panchanga.calendarAyanamsa, snapshot.core.ayanamsa.userAyanT0Kind]).toEqual(['chart', 'mean'])
    for (const k of C1_KEYS) expect(sameValue(getAt(snapshot, k), getAt(DEFAULT_CALC_SETTINGS, k)), k).toBe(false)
    const keys = settingChanges(snapshot, DEFAULT_CALC_SETTINGS).map((c) => c.key)
    expect(keys.filter((k) => C1_KEYS.includes(k))).toEqual([])
    // What remains are the epoch's real default changes (D21), each of which changes a result.
    expect(keys).toEqual(DEFAULT_CHANGES.filter((c) => c.scope === 'calc' && !C1_KEYS.includes(c.key)).map((c) => c.key))
    // The same release's settings in use (a user who kept the old values): no difference, no warning.
    const { api } = freshApi(JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8')))
    const calc = unwrap(await api.getSettings()).calc
    expect(settingChanges(snapshot, calc)).toEqual([])
    const chart = await compute(api, DELHI, calc)
    expect(savedChartWarnings({ settings: snapshot, resolved: resolvedOf(chart) }, chart, calc)).toEqual([])
  })

  it('real differences stay: a RAMAN snapshot and a USER snapshot', () => {
    const theme = fixtureCalc('theme') as { core: { ayanamsa: Record<string, unknown> } }
    const raman = upgradeCalcSettings({ ...theme, core: { ...theme.core, ayanamsa: { ...theme.core.ayanamsa, mode: 'RAMAN' } } }).settings
    const lahiri = upgradeCalcSettings(fixtureCalc('theme')).settings
    // The calendar ayanāṃśa “Same as the chart” acts as Raman in one and Lahiri in the other, but its stored value is
    // the same: it differs only through the ayanāṃśa, which is listed (never “saved X, now X”).
    expect(settingChanges(raman, lahiri).map((c) => c.key)).toEqual(['core.ayanamsa.mode'])
    expect(settingsDifferWarning(settingChanges(raman, lahiri))?.message).toBe(
      'This chart was saved with other calculation settings and is shown with the current ones: Ayanāṃśa (saved “Raman”, now “Lahiri”).',
    )
    const user = upgradeCalcSettings(fixtureCalc('custom')).settings
    const changes = settingChanges(user, lahiri)
    expect(changes.map((c) => c.key)).toEqual(expect.arrayContaining(['core.ayanamsa.mode', 'core.ayanamsa.userAyanT0Deg']))
    for (const c of changes) expect(c.saved === null || c.saved !== c.now, c.key).toBe(true)
    const mode = changes.find((c) => c.key === 'core.ayanamsa.mode')
    expect([mode?.saved, mode?.now]).toEqual(['“User-defined”', '“Lahiri”'])
    const t0 = changes.find((c) => c.key === 'core.ayanamsa.userAyanT0Deg')
    // the label is “User-defined ayanāṃśa: …” since the U8a copy pass (brief item 1: no USER)
    expect(settingChangeText(t0 ?? changes[0]!)).toMatch(/^User-defined ayanāṃśa: .+ \(saved .+, now .+\)$/)
    expect(t0?.saved).not.toBe(t0?.now)
    // A user who tried USER and went back to Lahiri with the same value: only the ayanāṃśa is said.
    const tried = mergeCalcSettings({ core: { ayanamsa: { userAyanT0Deg: 23.5 } } })
    const triedUser = mergeCalcSettings({ core: { ayanamsa: { mode: 'USER', userAyanT0Deg: 23.5 } } })
    expect(settingsDifferWarning(settingChanges(triedUser, tried))?.message).toBe(
      'This chart was saved with other calculation settings and is shown with the current ones: Ayanāṃśa (saved “User-defined”, now “Lahiri”).',
    )
  })
})

// plan-final E17: an epoch-0 chart shows no chip from removed keys ----------------------------------------------------

describe('an epoch-0 chart file (removed and moved keys in its snapshot, D37)', () => {
  it('opens with no chip, no SAVED_SETTINGS_UNREADABLE and no difference against the upgraded settings in use', async () => {
    const { api, dir } = freshApi(JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8')))
    const raw = fixtureCalc('defaults')
    expect((raw['core'] as Record<string, unknown>)['boundaryWarningArcmin']).toBe(2)
    expect(REMOVED_KEYS.some((r) => r.key === 'core.boundaryWarningArcmin')).toBe(true)
    // The library folder exists once something was saved; the epoch-0 file is written as that release wrote it.
    const chart = await compute(api, DELHI, DEFAULT_CALC_SETTINGS)
    await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    const id = '6f1c2a4e-3b5d-4c7e-8f90-1a2b3c4d5e6f'
    const old = { schemaVersion: 1, id, createdAtIso: '2025-01-01T00:00:00.000Z', modifiedAtIso: '2025-01-01T00:00:00.000Z', app: { name: 'jyotish', version: '0.1.0' }, input: DELHI, resolved: resolvedOf(chart), settings: raw }
    writeFileSync(join(dir, 'charts', `${id}.json`), JSON.stringify(old, null, 2))
    const file = unwrap(await api.loadChart(id))
    expect(file.settingsIssues ?? []).toEqual([])
    const calc = unwrap(await api.getSettings()).calc
    const o = await openSavedChart(api, id, calc)
    expect(savedChip(o)).toBeNull()
    expect(o.chart.warnings.filter((w) => w.code.startsWith('SAVED_'))).toEqual([])
  })

  it('an invalid value is said by its name (SAVED_SETTINGS_UNREADABLE); an unknown key alone is not', async () => {
    const { api, dir } = freshApi()
    await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    const chart = await compute(api, DELHI, DEFAULT_CALC_SETTINGS)
    const write = (id: string, settings: unknown, version = APP): void =>
      writeFileSync(
        join(dir, 'charts', `${id}.json`),
        JSON.stringify({ schemaVersion: 1, id, createdAtIso: '2025-01-01T00:00:00.000Z', modifiedAtIso: '2025-01-01T00:00:00.000Z', app: { name: 'jyotish', version }, input: DELHI, resolved: resolvedOf(chart), settings }),
      )
    const base = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, Record<string, Record<string, unknown>>>
    const bad = structuredClone(base)
    bad['core']!['nodes']!['type'] = 'wobbly'
    write('11111111-2222-4333-8444-555555555555', bad)
    const o = await openSavedChart(api, '11111111-2222-4333-8444-555555555555', DEFAULT_CALC_SETTINGS)
    const w = o.chart.warnings.find((x) => x.code === 'SAVED_SETTINGS_UNREADABLE')
    expect(w?.message).toBe('This chart’s saved settings hold 1 value this version cannot read: Lunar nodes. The chart is shown with the current value, which may differ from the saved one.')
    expectWords(w?.message ?? '')
    const unknown = structuredClone(base)
    unknown['core']!['futureKey'] = { a: 1 }
    write('22222222-2222-4333-8444-555555555555', unknown, '9.0.0')
    const n = await openSavedChart(api, '22222222-2222-4333-8444-555555555555', DEFAULT_CALC_SETTINGS)
    expect(n.chart.warnings.map((x) => x.code).filter((c) => c.startsWith('SAVED_'))).toEqual(['SAVED_BY_NEWER_APP'])
    expect(n.chart.warnings[0]?.message).toBe(
      `This chart was saved by Jyotish 9.0.0, a newer version than this one (${APP}): settings or data that version stored and this one does not know are not used.`,
    )
  })
})

// Review E17 fix round 1 ------------------------------------------------------------------------------------------------

const BELFAST: ChartInput = {
  name: 'Belfast 1850',
  dateTime: { year: 1850, month: 6, day: 15, hour: 12, minute: 0, second: 0 },
  place: { name: 'Belfast', lat: 54.5973, lon: -5.9301, elevation: 0, tz: 'Europe/London' },
  timeMode: 'zone',
}

describe('a pin under the same zone data: this version reads the clock time by other rules (astro-core E4b, Ireland 1847–1880)', () => {
  it('Belfast 1850 saved at +00:00 with the runtime’s own tzdata: “Birth time resolution changed”, never “Time zone data changed”', async () => {
    const { api } = freshApi()
    const now = await compute(api, BELFAST, DEFAULT_CALC_SETTINGS)
    // E4b F2-1: births inside Ireland under Europe/London before the 1880 Act take the birthplace's mean time.
    expect([now.time.offsetSource, Math.round(now.time.offsetMinutes! * 60)]).toEqual(['birthplaceLmt', -1423])
    const tz = now.time.zoneRules?.version ?? ''
    // What an earlier version saved: London's GMT line, with the same zone data.
    const resolved = await resolvedAt(api, BELFAST, 0, DEFAULT_CALC_SETTINGS, tz, 'iana')
    const id = await save(api, BELFAST, resolved, DEFAULT_CALC_SETTINGS)
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    expect(o.chart.time.jdUt).toBe(resolved.jdUt)
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'pinned', why: 'tzdata' })
    const chip = savedChip(o)
    expect(chip?.label).toBe('Birth time resolution changed')
    expect(chip?.time?.text).toBe(
      `Shown with the offset saved with this chart, UTC+00:00:00 (the time zone’s rules). With the same time zone data, tzdata ${tz} (ICU), this version of Jyotish reads this clock time as UTC−00:23:43 (the birthplace’s local mean time), which would make the birth moment 23 min 43 s later.`,
    )
    expectWords(chip?.time?.text ?? '')
    expect(chip?.time?.label).toBe('Re-resolve with this version’s rules…')
    const copy = isSavedContext(o.saved) ? reresolveCopy(o.saved, o.chart) : null
    expect(copy?.title).toBe('Re-resolve with this version’s rules')
    expect(copy?.lead).toBe(`This chart is shown with the offset saved with it, UTC+00:00. With the same time zone data, tzdata ${tz} (ICU), this version of Jyotish reads its birth time with another offset.`)
    expect(copy?.done).toBe(' with this version’s rules and saved it.')
  })
})

const LONDON_IK: ChartInput = {
  name: 'London iṣṭakāla',
  // As views/BirthForm.tsx builds it: the date of the sunrise and a 12:00:00 the iṣṭakāla does not read (IK-7).
  dateTime: { year: 2000, month: 3, day: 20, hour: 12, minute: 0, second: 0 },
  place: { name: 'London', lat: 51.5, lon: -0.12, elevation: 0, tz: 'Europe/London' },
  timeMode: 'ishtakala',
  offsetChoice: null,
  ishtakala: { vedicDayDate: { year: 2000, month: 3, day: 20 }, ghati: 59, vighati: 58 },
}

describe('an iṣṭakāla the current settings cannot place (no lockout, never a moment hours away)', () => {
  const dayFraction = mergeCalcSettings({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } })

  it('saved under 1/60-of-the-day ghaṭīs, reopened under 24-minute ones: the saved moment to the second, at the clock time the form showed', async () => {
    const { api } = freshApi()
    const saved = await compute(api, LONDON_IK, dayFraction)
    const echo = saved.time.ishtakala?.wall
    expect(echo).toEqual({ year: 2000, month: 3, day: 21, hour: 6, minute: 4, second: 57 })
    // Saved as the birth data form saves it (its input, the engine's resolution, its settings). The engine gives an
    // iṣṭakāla chart's input the clock time of its moment as `dateTime` (engine/chart.ts, IK-8 echo), which the
    // iṣṭakāla does not read (IK-7); the file keeps the iṣṭakāla as entered.
    const file = unwrap(await api.saveChart(saveRequestOf(saved)))
    expect(file.input).toEqual({ ...LONDON_IK, dateTime: echo })
    await expect(compute(api, LONDON_IK, DEFAULT_CALC_SETTINGS)).rejects.toMatchObject({ code: 'TIME_ISHTAKALA_RANGE' })
    const o = await openSavedChart(api, file.id, DEFAULT_CALC_SETTINGS)
    // The saved moment, earlier by the fraction of a second the clock reading drops (IK-8 truncates), never hours away.
    const shift = (o.chart.time.jdUt - file.resolved.jdUt) * 86400
    expect(shift).toBeLessThanOrEqual(0)
    expect(shift).toBeGreaterThan(-1)
    expect(o.chart.time.offsetMinutes).toBe(file.resolved.offsetMinutes)
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'ishtakala', wall: echo })
    // The tab keeps the iṣṭakāla (an edit rewrites it as entered), with the clock time shown as its dateTime.
    expect(o.chart.input).toEqual({ ...file.input, dateTime: echo })
    const chip = savedChip(o)
    expect(chip?.changes.map((c) => c.key)).toEqual(['core.time.ishtakalaGhatiUnit'])
    expect(chip?.time?.text).toBe(
      `With the current settings this iṣṭakāla cannot be placed in its Vedic day (from one sunrise to the next), so the chart is shown at the clock time of the birth moment saved with it, 21 March 2000, 06:04:57 at UTC+00:00 (to the second: ${(-shift).toFixed(3).replace(/0+$/, '')} s earlier).`,
    )
    expectWords(chip?.time?.text ?? '')
    expect([chip?.time?.action, chip?.time?.label]).toEqual(['edit', 'Edit the birth data…'])
    // With the saved settings back it is the saved chart again, bit for bit.
    const back = await recomputeChart(api, o, dayFraction)
    expect(back.chart.time.jdUt).toBe(file.resolved.jdUt)
    expect(savedChip(back)).toBeNull()
  })

  it('when the saved settings cannot place it either (another version’s file), the saved moment’s clock reading, within 2 s, and said', async () => {
    const { api, dir } = freshApi()
    const placed = await compute(api, LONDON_IK, dayFraction)
    await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    // A file whose snapshot (24-minute ghaṭīs) no longer places the moment it recorded.
    const id = '33333333-2222-4333-8444-555555555555'
    const raw = { schemaVersion: 1, id, createdAtIso: '2025-01-01T00:00:00.000Z', modifiedAtIso: '2025-01-01T00:00:00.000Z', app: { name: 'jyotish', version: APP }, input: LONDON_IK, resolved: resolvedOf(placed), settings: DEFAULT_CALC_SETTINGS }
    writeFileSync(join(dir, 'charts', `${id}.json`), JSON.stringify(raw))
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    expect(Math.abs(o.chart.time.jdUt - placed.time.jdUt) * 86400).toBeLessThan(2)
    expect(isSavedContext(o.saved) && o.saved.use.kind).toBe('ishtakala')
    expect(savedChip(o)?.time?.text).toMatch(/so the chart is shown at the clock time of the birth moment saved with it, 21 March 2000, 06:04:5\d at UTC\+00:00( \(to the second: 0\.\d+ s (earlier|later)\))?\.$/)
  })
})

describe('“Re-resolve and save” never writes away what this version cannot read', () => {
  const write = (dir: string, id: string, file: Record<string, unknown>): void => writeFileSync(join(dir, 'charts', `${id}.json`), JSON.stringify(file))
  const amsterdamFile = async (api: JyotishApi, id: string, over: Record<string, unknown>): Promise<Record<string, unknown>> => ({
    schemaVersion: 1,
    id,
    createdAtIso: '2025-01-01T00:00:00.000Z',
    modifiedAtIso: '2025-01-01T00:00:00.000Z',
    app: { name: 'jyotish', version: APP },
    input: AMSTERDAM,
    resolved: await resolvedAt(api, AMSTERDAM, 79.533, DEFAULT_CALC_SETTINGS, '2019c', 'iana'),
    settings: DEFAULT_CALC_SETTINGS,
    ...over,
  })

  it('a file from a newer app, or with values this version cannot read: not offered, and refused if asked', async () => {
    const { api, dir } = freshApi()
    await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    const bad = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, Record<string, Record<string, unknown>>>
    bad['core']!['nodes']!['type'] = 'wobbly'
    const cases: [string, Record<string, unknown>, string][] = [
      ['44444444-2222-4333-8444-555555555555', { app: { name: 'jyotish', version: '9.0.0' }, futureTopLevel: { a: 1 } }, 'Re-resolving is not offered: saving the chart here would drop what Jyotish 9.0.0 stored in it.'],
      ['55555555-2222-4333-8444-555555555555', { settings: bad }, 'Re-resolving is not offered: saving the chart here would write defaults for the settings this version cannot read.'],
    ]
    for (const [id, over, why] of cases) {
      write(dir, id, await amsterdamFile(api, id, over))
      const before = readFileSync(join(dir, 'charts', `${id}.json`))
      const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
      const note = savedChip(o)?.time
      expect(note?.text.endsWith(why), note?.text).toBe(true)
      expect(note?.action).toBeNull()
      const next = await reresolvedChart(api, o, DEFAULT_CALC_SETTINGS)
      await expect(acceptReresolution(api, o, DEFAULT_CALC_SETTINGS, next as ChartResult)).rejects.toThrow('Saving this chart here would lose data this version cannot read.')
      expect(readFileSync(join(dir, 'charts', `${id}.json`)).equals(before)).toBe(true)
    }
  })

  it('an epoch-0 snapshot (upgraded in form only): offered, the dialog says the settings are written in this version’s form, and they act as before', async () => {
    const { api, dir } = freshApi(JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8')))
    await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    const id = '66666666-2222-4333-8444-555555555555'
    const raw = fixtureCalc('defaults')
    write(dir, id, await amsterdamFile(api, id, { app: { name: 'jyotish', version: '0.1.0' }, settings: raw }))
    const calc = unwrap(await api.getSettings()).calc
    const o = await openSavedChart(api, id, calc)
    expect(isSavedContext(o.saved) && [o.saved.upgraded, o.saved.use]).toEqual([true, { kind: 'pinned', why: 'tzdata' }])
    expect(savedChip(o)?.time?.action).toBe('reresolve')
    expect(isSavedContext(o.saved) && reresolveCopy(o.saved, o.chart).writes).toBe(
      'Re-resolving saves the new offset and birth moment in the chart file, with the results they give. The birth data stays as entered, and the settings saved with the chart are written in this version’s form, which acts the same.',
    )
    const next = await reresolvedChart(api, o, calc)
    const after = await acceptReresolution(api, o, calc, next as ChartResult)
    const file = unwrap(await api.loadChart(id))
    expect(file.resolved.offsetMinutes).toBe(60)
    expect(file.settings).toEqual(upgradeCalcSettings(raw).settings)
    expect(file.rawSettings).toBeUndefined()
    expect(file.fingerprint?.lagnaSign).toBe(next?.lagna.sign)
    expect(savedChip(after)).toBeNull()
  })
})

describe('“Apply this chart’s saved settings” through the settings store’s KP preset (astro-core §5.3)', () => {
  const setCalcOf =
    (api: JyotishApi) =>
    async (patch: DeepPartial<CalcSettings>): Promise<void> =>
      void unwrap(await api.saveSettings({ calc: patch }))

  it('a KP snapshot whose user kept Lahiri and Śrīpati: applied as saved (the preset does not replace them), and undone exactly', async () => {
    const { api } = freshApi()
    const snapshot = mergeCalcSettings({ core: { kp: { enabled: true } } })
    const id = await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, snapshot)), snapshot)
    const calc = unwrap(await api.getSettings()).calc
    const o = await openSavedChart(api, id, calc)
    expect(savedChip(o)?.changes.map((c) => c.key)).toEqual(['core.kp.enabled'])
    const setCalc = setCalcOf(api)
    const done = await applySavedSettings(api, { settings: snapshot, issues: [] }, calc, setCalc)
    expect(done?.remaining).toEqual([])
    expect(done?.count).toBe(1)
    const applied = unwrap(await api.getSettings()).calc
    expect([applied.core.kp.enabled, applied.core.ayanamsa.mode, applied.core.houses.bhavaSystem]).toEqual([true, 'LAHIRI', 'sripati'])
    expect(savedChip(await recomputeChart(api, o, applied))).toBeNull()
    await setCalc(done?.undo ?? {})
    expect(sameValue(unwrap(await api.getSettings()).calc, calc)).toBe(true)
  })

  it('the undo that turns KP back on restores the bhāva system the user had chosen, not the preset’s', async () => {
    const { api } = freshApi()
    const setCalc = setCalcOf(api)
    // KP on with the user's own bhāva system (the store applies the preset's ayanāṃśa, keeps the bhāva system given).
    await setCalc({ core: { kp: { enabled: true }, houses: { bhavaSystem: 'sripati' } } })
    const calc = unwrap(await api.getSettings()).calc
    expect([calc.core.kp.enabled, calc.core.ayanamsa.mode, calc.core.houses.bhavaSystem]).toEqual([true, 'KRISHNAMURTI', 'sripati'])
    const done = await applySavedSettings(api, { settings: DEFAULT_CALC_SETTINGS, issues: [] }, calc, setCalc)
    expect(done?.remaining).toEqual([])
    expect(sameValue(unwrap(await api.getSettings()).calc, DEFAULT_CALC_SETTINGS)).toBe(true)
    await setCalc(done?.undo ?? {})
    expect(sameValue(unwrap(await api.getSettings()).calc, calc)).toBe(true)
  })
})

describe('a chart saved in the session is a saved chart from then on (openedAfterSave)', () => {
  it('⌘S: the tab compares with its file on the next recompute, and records the results', async () => {
    const { api } = freshApi()
    const chart = await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)
    const o = await saveToLibrary(api, { chart, savedId: null, calc: DEFAULT_CALC_SETTINGS, saved: null, sample: true })
    expect(o.sample).toBe(false)
    expect(isSavedContext(o.saved) && o.saved.use).toEqual({ kind: 'current' })
    expect(savedChip(o)).toBeNull()
    expect(unwrap(await api.loadChart(o.savedId ?? '')).fingerprint?.lagnaSign).toBe(chart.lagna.sign)
    const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    const re = await recomputeChart(api, o, raman)
    expect(re.chart.warnings.find((w) => w.code === 'SAVED_SETTINGS_DIFFER')?.message).toBe(
      'This chart was saved with other calculation settings and is shown with the current ones: Ayanāṃśa (saved “Lahiri”, now “Raman”).',
    )
  })

  it('a rename of a chart pinned for zone data (the birth data form keeps the pin): still pinned, still said', async () => {
    const { api } = freshApi()
    const resolved = await resolvedAt(api, AMSTERDAM, 79.533, DEFAULT_CALC_SETTINGS, '2019c', 'iana')
    const o = await openSavedChart(api, await save(api, AMSTERDAM, resolved, DEFAULT_CALC_SETTINGS), DEFAULT_CALC_SETTINGS)
    const renamed = { ...o.chart.input, name: 'Amsterdam, renamed' }
    const c = await compute(api, renamed, DEFAULT_CALC_SETTINGS)
    const file = unwrap(await api.saveChart(saveRequestOf(c, renamed, o.savedId ?? undefined)))
    expect(file.resolved).toEqual(resolved)
    expect(file.input.pinnedResolution).toBeUndefined()
    const after = openedAfterSave(file, c, DEFAULT_CALC_SETTINGS)
    expect(isSavedContext(after.saved) && after.saved.use).toEqual({ kind: 'pinned', why: 'tzdata' })
    expect(savedChip(after)?.label).toBe('Time zone data changed')
    // The context made from the save's answer is the file as read: re-resolving it is not refused as written since.
    const next = await reresolvedChart(api, after, DEFAULT_CALC_SETTINGS)
    const done = await acceptReresolution(api, after, DEFAULT_CALC_SETTINGS, next as ChartResult)
    expect(unwrap(await api.loadChart(file.id)).resolved.offsetMinutes).toBe(60)
    expect(done.chart.input.name).toBe('Amsterdam, renamed')
  })
})


describe('fingerprint (item 6)', () => {
  it('saving records the key results; a reopen that gives others says so (info), only while the chart is computed as saved', async () => {
    const { api, dir } = freshApi()
    const chart = await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)
    const id = await saveOpenedChart(api, { chart, savedId: null, calc: DEFAULT_CALC_SETTINGS, saved: null })
    const file = unwrap(await api.loadChart(id))
    expect(file.fingerprint).toMatchObject({ lagnaSign: chart.lagna.sign, moonNakshatra: chart.bodies.Mo.nakshatra.index, appVersion: APP })
    expect((await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)).chart.warnings.filter((w) => w.code.startsWith('SAVED_'))).toEqual([])
    // A file whose recorded Lagna differs (another app version computed it).
    const path = join(dir, 'charts', `${id}.json`)
    const stored = JSON.parse(readFileSync(path, 'utf8'))
    stored.fingerprint = { ...stored.fingerprint, lagnaSign: (chart.lagna.sign + 1) % 12, appVersion: '1.0.0' }
    writeFileSync(path, JSON.stringify(stored))
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    const w = o.chart.warnings.find((x) => x.code === 'SAVED_RESULTS_CHANGED')
    expect(w?.severity).toBe('info')
    expect(w?.message).toBe(`Results changed since this chart was saved: the Lagna sign. It was saved with Jyotish 1.0.0; this is Jyotish ${APP}.`)
    // With other settings in use the results differ for that reason, which SAVED_SETTINGS_DIFFER says.
    const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    expect((await openSavedChart(api, id, raman)).chart.warnings.map((x) => x.code)).not.toContain('SAVED_RESULTS_CHANGED')
    // The fingerprint note is not a time difference: the birth moment is the saved one.
    expect(isSavedContext(o.saved) && timeNote(o.saved, o.chart)).toBeNull()
  })
})

// Review E17 fix round 2 ------------------------------------------------------------------------------------------------

/** The saved-file notes of a chart's banner, in order. */
const savedNotes = (c: ChartResult): string[] => c.warnings.filter((w) => w.code.startsWith('SAVED_')).map((w) => w.message)

describe('a tab compares with, offers and writes only the file it shows (SavedChartContext.id, tabContext)', () => {
  const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })

  /** Amsterdam saved under Raman at +01:19:32 with older zone data, opened in a tab under the defaults. */
  async function openPinned(api: JyotishApi): Promise<{ id: string; s: ReturnType<typeof workspaceReducer>; tabId: string }> {
    const resolved = await resolvedAt(api, AMSTERDAM, 79.533, raman, '2019c', 'iana')
    const id = await save(api, AMSTERDAM, resolved, raman)
    const s = workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: await openSavedChart(api, id, DEFAULT_CALC_SETTINGS) })
    const chip = savedChip(s.tabs[0]!)
    expect([chip?.label, chip?.time?.action]).toEqual(['Saved with other settings', 'reresolve'])
    return { id, s, tabId: s.tabs[0]!.id }
  }

  it('deleted from the library: the chip goes at once, the actions refuse in words, and the next recompute is the input as entered, with no note of the deleted file', async () => {
    const { api } = freshApi()
    const { id, s } = await openPinned(api)
    const opened = s.tabs[0]!
    unwrap(await api.deleteChart(id))
    // What AppShell dispatches after a delete: the workspace clears `savedId`, the context stays on the tab.
    const tab = workspaceReducer(s, { t: 'forgetSaved', savedId: id }).tabs[0]!
    expect([tab.savedId, isSavedContext(tab.saved)]).toEqual([null, true])
    expect(tabContext(tab)).toBeNull()
    expect(savedChip(tab)).toBeNull()
    expect(NOT_IN_LIBRARY).toBe('This chart is not saved in the library.')
    await expect(setSavedInstant(api, tab, DEFAULT_CALC_SETTINGS, 'saved')).rejects.toThrow(NOT_IN_LIBRARY)
    await expect(reresolvedChart(api, tab, DEFAULT_CALC_SETTINGS)).rejects.toThrow(NOT_IN_LIBRARY)
    await expect(acceptReresolution(api, tab, DEFAULT_CALC_SETTINGS, opened.chart)).rejects.toThrow(NOT_IN_LIBRARY)
    // The next recompute: an unsaved chart from the input as stored (no pin), today's zone data, nothing compared.
    const r = await recomputeChart(api, tab, structuredClone(DEFAULT_CALC_SETTINGS))
    expect([r.savedId, r.saved]).toEqual([null, null])
    expect(r.chart.input).toEqual(isSavedContext(opened.saved) ? opened.saved.input : null)
    expect(r.chart.input.pinnedResolution).toBeUndefined()
    expect(r.chart.time.offsetMinutes).toBe(60)
    expect(savedNotes(r.chart)).toEqual([])
    expect(savedChip(r)).toBeNull()
    expect((await api.loadChart(id)).ok).toBe(false)
  })

  it('deleted, then saved again as AppShell’s ⌘S does it (the tab with the new id): the new file’s own comparison, never the deleted one’s; its snapshot is never rewritten', async () => {
    const { api, dir } = freshApi()
    const { id, s: s0, tabId } = await openPinned(api)
    unwrap(await api.deleteChart(id))
    const s1 = workspaceReducer(s0, { t: 'forgetSaved', savedId: id })
    const t1 = s1.tabs[0]!
    const nid = await saveOpenedChart(api, t1)
    const tab = workspaceReducer(s1, { t: 'replace', id: tabId, chart: { ...t1, savedId: nid, sample: false } }).tabs[0]!
    const fileN = unwrap(await api.loadChart(nid))
    expect(fileN.settings.core.ayanamsa.mode).toBe('LAHIRI')
    // The tab holds the deleted file's context: no chip, and nothing is offered or written from it.
    expect(savedChip(tab)).toBeNull()
    const path = join(dir, 'charts', `${nid}.json`)
    const bytes = readFileSync(path)
    expect(FILE_CHANGED).toBe('The chart file changed after this chart was opened; open the chart from the library again.')
    await expect(setSavedInstant(api, tab, DEFAULT_CALC_SETTINGS, 'saved')).rejects.toThrow(FILE_CHANGED)
    await expect(acceptReresolution(api, tab, DEFAULT_CALC_SETTINGS, tab.chart)).rejects.toThrow(FILE_CHANGED)
    expect(readFileSync(path).equals(bytes)).toBe(true)
    // The next recompute compares the tab with its own file, read again: exactly what reopening it gives.
    const r = await recomputeChart(api, tab, structuredClone(DEFAULT_CALC_SETTINGS))
    const reopened = await openSavedChart(api, nid, DEFAULT_CALC_SETTINGS)
    expect(tabContext(r)?.id).toBe(nid)
    expect(r.chart.warnings.map((w) => w.code)).not.toContain('SAVED_SETTINGS_DIFFER')
    for (const n of savedNotes(r.chart)) expect(n).not.toMatch(/Raman/)
    expect(savedNotes(r.chart)).toEqual(savedNotes(reopened.chart))
    expect(r.chart.time.jdUt).toBe(reopened.chart.time.jdUt)
    expect(savedChip(r)).toEqual(savedChip(reopened))
    // Re-resolving it then writes the new file's own snapshot back, never the deleted file's.
    const next = await reresolvedChart(api, r, DEFAULT_CALC_SETTINGS)
    await acceptReresolution(api, r, DEFAULT_CALC_SETTINGS, next as ChartResult)
    const after = unwrap(await api.loadChart(nid))
    expect(after.settings).toEqual(fileN.settings)
    expect(after.input).toEqual(fileN.input)
    expect(after.resolved.offsetMinutes).toBe(60)
  })

  it('“Re-resolve and save” writes the file only as it was read: written since, or deleted, it is refused and left as it is', async () => {
    const { api, dir } = freshApi()
    const resolved = await resolvedAt(api, AMSTERDAM, 79.533, DEFAULT_CALC_SETTINGS, '2019c', 'iana')
    const id = await save(api, AMSTERDAM, resolved, DEFAULT_CALC_SETTINGS)
    const o = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    const next = (await reresolvedChart(api, o, DEFAULT_CALC_SETTINGS)) as ChartResult
    const path = join(dir, 'charts', `${id}.json`)
    // Written since it was read with the same data (another save of it): only its write time differs.
    writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), modifiedAtIso: '2030-01-01T00:00:00.000Z' }))
    const touched = readFileSync(path)
    await expect(acceptReresolution(api, o, DEFAULT_CALC_SETTINGS, next)).rejects.toThrow(FILE_CHANGED)
    expect(readFileSync(path).equals(touched)).toBe(true)
    // Renamed and saved under Raman elsewhere: the tab as read would write the old name and snapshot back.
    unwrap(await api.saveChart({ id, input: { ...AMSTERDAM, name: 'Amsterdam, renamed' }, resolved, settings: raman }))
    const edited = readFileSync(path)
    await expect(acceptReresolution(api, o, DEFAULT_CALC_SETTINGS, next)).rejects.toThrow(FILE_CHANGED)
    expect(readFileSync(path).equals(edited)).toBe(true)
    // Opened again, it is read as it is now, and re-resolving keeps the new name and snapshot.
    const again = await openSavedChart(api, id, DEFAULT_CALC_SETTINGS)
    const done = await acceptReresolution(api, again, DEFAULT_CALC_SETTINGS, (await reresolvedChart(api, again, DEFAULT_CALC_SETTINGS)) as ChartResult)
    const file = unwrap(await api.loadChart(id))
    expect([file.input.name, file.settings.core.ayanamsa.mode, file.resolved.offsetMinutes]).toEqual(['Amsterdam, renamed', 'RAMAN', 60])
    // Deleted after it was read: refused in words.
    unwrap(await api.deleteChart(id))
    await expect(acceptReresolution(api, done, DEFAULT_CALC_SETTINGS, next)).rejects.toThrow(NOT_IN_LIBRARY)
  })
})

describe('a saved value this version cannot read is never shown, compared or applied as the chart’s (D37 invalid)', () => {
  it('under settings in use other than the default: no “saved <default>”, no chip from it, and “Apply” leaves it as it is and says so', async () => {
    const { api, dir } = freshApi()
    await save(api, CHENNAI, resolvedOf(await compute(api, CHENNAI, DEFAULT_CALC_SETTINGS)), DEFAULT_CALC_SETTINGS)
    const chart = await compute(api, DELHI, DEFAULT_CALC_SETTINGS)
    // A file whose ayanāṃśa is an option this version does not have (as a newer version that added one writes it).
    const stored = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, Record<string, Record<string, unknown>>>
    stored['core']!['ayanamsa']!['mode'] = 'FUTURE_MODE'
    stored['core']!['nodes']!['type'] = 'true'
    const id = '77777777-2222-4333-8444-555555555555'
    const raw = { schemaVersion: 1, id, createdAtIso: '2025-01-01T00:00:00.000Z', modifiedAtIso: '2025-01-01T00:00:00.000Z', app: { name: 'jyotish', version: APP }, input: DELHI, resolved: resolvedOf(chart), settings: stored }
    writeFileSync(join(dir, 'charts', `${id}.json`), JSON.stringify(raw))
    expect(unwrap(await api.loadChart(id)).settingsIssues?.map((i) => [i.kind, i.path])).toEqual([['invalid', 'core.ayanamsa.mode']])
    const setCalc = async (patch: DeepPartial<CalcSettings>): Promise<void> => void unwrap(await api.saveSettings({ calc: patch }))
    await setCalc({ core: { ayanamsa: { mode: 'RAMAN' } } })
    const calc = unwrap(await api.getSettings()).calc
    const o = await openSavedChart(api, id, calc)
    const notes = savedNotes(o.chart)
    expect(notes).toEqual([
      'This chart’s saved settings hold 1 value this version cannot read: Ayanāṃśa. The chart is shown with the current value, which may differ from the saved one.',
      'This chart was saved with other calculation settings and is shown with the current ones: Lunar nodes (saved “True”, now “Mean”).',
    ])
    for (const n of notes) expectWords(n)
    const chip = savedChip(o)
    expect([chip?.count, chip?.changes.map((c) => c.key)]).toEqual([1, ['core.nodes.type']])
    // “Apply”: the nodes as saved; the ayanāṃśa stays Raman (the snapshot’s Lahiri is a default, not what was saved).
    const ctx = tabContext(o)
    if (!ctx) throw new Error('the tab’s own context')
    const done = await applySavedSettings(api, ctx, calc, setCalc)
    expect([done?.count, done?.remaining, done?.skipped]).toEqual([1, [], ['core.ayanamsa.mode']])
    const applied = unwrap(await api.getSettings()).calc
    expect([applied.core.ayanamsa.mode, applied.core.nodes.type]).toEqual(['RAMAN', 'true'])
    expect(notAppliedText(done?.skipped ?? [])).toBe('Left as it is, because this version cannot read the value saved with the chart: Ayanāṃśa.')
    // Under them nothing is left that the chip can name; the banner still says what cannot be read.
    const re = await recomputeChart(api, o, applied)
    expect(savedChip(re)).toBeNull()
    expect(savedNotes(re.chart)).toEqual([notes[0]])
    await setCalc(done?.undo ?? {})
    expect(sameValue(unwrap(await api.getSettings()).calc, calc)).toBe(true)
    // The same file with nothing else differing: the unreadable value alone gives no chip and nothing to apply.
    writeFileSync(join(dir, 'charts', `${id}.json`), JSON.stringify({ ...raw, settings: { ...stored, core: { ...stored['core'], nodes: DEFAULT_CALC_SETTINGS.core.nodes } } }))
    const alone = await openSavedChart(api, id, calc)
    expect(savedChip(alone)).toBeNull()
    expect(savedNotes(alone.chart)).toEqual([notes[0]])
  })
})
