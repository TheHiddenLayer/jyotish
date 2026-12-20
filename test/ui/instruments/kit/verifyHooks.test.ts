/**
 * The e2e's hooks the app registers (`InstrumentStatus`; IK.md §16, SCOPE C81): `window.__verify.openChart(name,
 * section, sub, subs)` opens a saved chart in a new tab on one view, on its sub-view where named, with other views'
 * sub-views preset where `subs` names them, or says why it did not (a view the view bar has not, a sub-view the view
 * has not, a preset of the view the tab opens on, no saved chart of the name, the library unread, its tab still open);
 * `window.__verify.activeChart()` reads the active tab's chart for T-STATE: its unknown time, the polar warning, its
 * instant and its place. Each reads the workspace as last committed: a tab closed is no longer open to the hook, though
 * no passive effect has run since (review 2 of wave 3: the hook closed over the tabs of the render that registered it).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createElement, type ReactElement, type ReactNode } from 'react'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import type { OpenHook, ChartHook } from '../../../../src/renderer/src/instruments/kit/audit'
import { INITIAL_WORKSPACE, workspaceReducer, type Action, type ChartTab, type WorkspaceState } from '../../../../src/renderer/src/shell/workspaceModel'
import { pruneTabs } from '../../../../src/renderer/src/instruments/kit/bus'
import { installDom, type Dom } from './fixtures/fakeDom'
import { acted, actNow, renderInto, type Rendered } from './fixtures/render'

initEphemeris(resolve('resources/ephe'))

type El = ReactElement
/** What this file reads of the workspace's API (shell/workspace `WorkspaceApi`, in a module of JSX). */
interface WorkspaceApi {
  state: WorkspaceState
  activeTab: ChartTab | null
  dispatch: (a: Action) => void
}
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let WorkspaceProvider: (p: { children: ReactNode; initial?: WorkspaceState }) => El
let useWorkspace: () => WorkspaceApi
let InstrumentStatus: () => El | null

beforeAll(async () => {
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ WorkspaceProvider, useWorkspace } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/shell/workspace' + '.tsx')) as {
    WorkspaceProvider: typeof WorkspaceProvider
    useWorkspace: typeof useWorkspace
  })
  ;({ InstrumentStatus } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentStatus' + '.tsx')) as { InstrumentStatus: typeof InstrumentStatus })
}, 60_000)

const CALC = mergeCalcSettings({})
const INPUT: ChartInput = {
  name: 'Reference',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' },
  timeMode: 'zone',
  offsetChoice: null,
  timeKnown: true,
}
const CHART: ChartResult = computeChart(INPUT, CALC)
/** The saved file of the reference chart, its reading the engine's own. */
const FILE = {
  schemaVersion: 1,
  id: 'sv1',
  createdAtIso: '',
  modifiedAtIso: '',
  app: { name: 'jyotish', version: '1.0.0' },
  input: INPUT,
  resolved: { ...CHART.time },
  settings: CALC,
}

/** The library the fake api answers with (null: it cannot be read), and the charts it was asked to load. */
let library: { id: string; name: string }[] | null = []
let loaded: string[] = []
const api = {
  listCharts: async () => (library === null ? { ok: false, error: { code: 'IO', message: 'the library folder is unreadable' } } : { ok: true, value: library }),
  loadChart: async (id: string) => {
    loaded.push(id)
    return id === FILE.id ? { ok: true, value: FILE } : { ok: false, error: { code: 'NOT_FOUND', message: `no chart ${id}` } }
  },
  computeChart: async (req: { input: ChartInput; settings: typeof CALC }) => ({ ok: true, value: computeChart(req.input, req.settings) }),
} as unknown as JyotishApi

/** The workspace as last rendered (a probe beside the status item). */
let ws: WorkspaceApi | null = null
function Probe(): null {
  ws = useWorkspace()
  return null
}
const hooks = (): { openChart?: OpenHook; activeChart?: ChartHook } => (globalThis as unknown as { window: { __verify?: { openChart?: OpenHook; activeChart?: ChartHook } } }).window.__verify ?? {}

let dom: Dom
let r: Rendered
const mount = (initial: WorkspaceState = INITIAL_WORKSPACE): void => {
  r = renderInto(dom)
  r.render(
    createElement(AppProvider, {
      api,
      mock: true,
      initialSettings: { calc: CALC, display: DEFAULT_DISPLAY_SETTINGS },
      children: createElement(WorkspaceProvider, { initial, children: [createElement(InstrumentStatus, { key: 's' }), createElement(Probe, { key: 'p' })] }),
    }),
  )
}
/** The workspace with the saved reference chart open in a tab, on the Overview. */
const withTab = (): WorkspaceState => workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: { chart: CHART, savedId: FILE.id, calc: CALC, saved: null } })
/** The hook's answer, its open (a dispatch, then the tab's render) settled. */
async function openChart(name: string, section: string, sub?: string, subs?: Readonly<Record<string, string>>): Promise<string | null | undefined> {
  let out: string | null | undefined
  await acted(async () => {
    out = await (subs !== undefined ? hooks().openChart?.(name, section, sub, subs) : sub === undefined ? hooks().openChart?.(name, section) : hooks().openChart?.(name, section, sub))
  })
  return out
}

beforeEach(() => {
  dom = installDom()
  library = [{ id: FILE.id, name: 'Reference' }]
  loaded = []
  ws = null
})
afterEach(() => {
  r.unmount()
  dom.uninstall()
  pruneTabs([])
})

describe('window.__verify.openChart (SCOPE C81)', () => {
  it('names why it opened nothing: a view the view bar has not, no saved chart of the name, the library unread', async () => {
    mount()
    expect(await openChart('Reference', 'nowhere')).toMatch(/^no view is named nowhere \(overview, .*vargas.*\)$/)
    expect(await openChart('Nobody', 'vargas')).toBe('no saved chart is named Nobody')
    library = null
    expect(await openChart('Reference', 'vargas')).toBe('the library could not be read: the library folder is unreadable')
    // nothing was loaded, and no tab opened
    expect(loaded).toEqual([])
    expect(ws!.state.tabs).toEqual([])
  })

  it('opens the saved chart in a new tab on the view named, as the palette opens it', async () => {
    mount()
    expect(await openChart('Reference', 'vargas')).toBeNull()
    expect(loaded).toEqual([FILE.id])
    expect(ws!.state.tabs.map((t) => [t.savedId, t.section, t.visited])).toEqual([[FILE.id, 'vargas', ['vargas']]])
    expect(ws!.activeTab?.savedId).toBe(FILE.id)
  })

  it('refuses while the chart’s tab is open, and opens it once that tab is closed; registered once, it reads the workspace of the last commit (review 2 of wave 3: re-registered by a passive effect, it answered from the tabs of the render before)', async () => {
    mount(withTab())
    const hook = hooks().openChart
    expect(await openChart('Reference', 'vargas')).toBe('the tab of Reference is open: a new tab is opened only once it is closed')
    expect(loaded).toEqual([])
    actNow(() => ws!.dispatch({ t: 'close', id: ws!.state.tabs[0]!.id }))
    expect(ws!.state.tabs).toEqual([])
    // the one function registered at the mount, not one made again after the close
    expect(hooks().openChart).toBe(hook)
    expect(await openChart('Reference', 'dashas')).toBeNull()
    expect(ws!.state.tabs.map((t) => [t.savedId, t.section])).toEqual([[FILE.id, 'dashas']])
    // and refuses again while the new tab is open
    expect(await openChart('Reference', 'vargas')).toBe('the tab of Reference is open: a new tab is opened only once it is closed')
  })

  it('opens the tab on the sub-view named (S16: Strength · Gati), refusing one the view has not', async () => {
    mount()
    expect(await openChart('Reference', 'strength', 'nowhere')).toBe('strength has no sub-view nowhere (strength, ashtakavarga, gati)')
    expect(await openChart('Reference', 'vargas', 'gati')).toBe('vargas has no sub-view gati (none)')
    expect(loaded).toEqual([])
    expect(ws!.state.tabs).toEqual([])
    expect(await openChart('Reference', 'strength', 'gati')).toBeNull()
    expect(ws!.state.tabs.map((t) => [t.savedId, t.section, t.sub])).toEqual([[FILE.id, 'strength', { strength: 'gati' }]])
  })

  it('names a chart that could not be opened (its file unread), and is let go at the unmount', async () => {
    mount()
    library = [{ id: 'gone', name: 'Gone' }]
    expect(await openChart('Gone', 'vargas')).toMatch(/^Gone could not be opened: /)
    expect(ws!.state.tabs).toEqual([])
    r.unmount()
    expect([hooks().openChart, hooks().activeChart]).toEqual([undefined, undefined])
    mount()
  })
})

describe('window.__verify.openChart with other views’ sub-views preset (S16’s key 5 from the Overview)', () => {
  it('takes four parameters, as freshTab asks of a preset (review 2 of wave 4: it took three, so freshTab threw)', () => {
    mount()
    expect(hooks().openChart?.length).toBe(4)
  })

  it('refuses, in words and before it reads the library, a preset view the view bar has not, a sub-view that view has not, and the view the tab opens on', async () => {
    mount()
    let asked = 0
    const listCharts = api.listCharts
    api.listCharts = async () => {
      asked += 1
      return listCharts()
    }
    try {
      expect(await openChart('Reference', 'overview', undefined, { nowhere: 'gati' })).toMatch(/^no view is named nowhere \(overview, .*strength.*\)$/)
      expect(await openChart('Reference', 'overview', undefined, { strength: 'nowhere' })).toBe('strength has no sub-view nowhere (strength, ashtakavarga, gati)')
      expect(await openChart('Reference', 'overview', undefined, { vargas: 'gati' })).toBe('vargas has no sub-view gati (none)')
      expect(await openChart('Reference', 'strength', 'gati', { strength: 'ashtakavarga' })).toBe('strength is the view the tab opens on: its sub-view is the third argument, not a preset')
    } finally {
      api.listCharts = listCharts
    }
    expect([asked, loaded]).toEqual([0, []])
    expect(ws!.state.tabs).toEqual([])
  })

  it('opens the tab on the view named, Strength’s sub-view preset and Strength not shown, so its first show is the press (the tab’s own sub-view as named too)', async () => {
    mount()
    expect(await openChart('Reference', 'overview', undefined, { strength: 'gati' })).toBeNull()
    expect(ws!.state.tabs.map((t) => [t.savedId, t.section, t.sub, t.visited])).toEqual([[FILE.id, 'overview', { strength: 'gati' }, ['overview']]])
    actNow(() => ws!.dispatch({ t: 'close', id: ws!.state.tabs[0]!.id }))
    expect(await openChart('Reference', 'dashas', undefined, { strength: 'ashtakavarga' })).toBeNull()
    expect(ws!.state.tabs.map((t) => [t.section, t.sub, t.visited])).toEqual([['dashas', { strength: 'ashtakavarga' }, ['dashas']]])
    actNow(() => ws!.dispatch({ t: 'close', id: ws!.state.tabs[0]!.id }))
    // a preset beside the opened view's own sub-view; a chart that could not be opened leaves no preset behind
    library = [{ id: 'gone', name: 'Gone' }, { id: FILE.id, name: 'Reference' }]
    expect(await openChart('Gone', 'overview', undefined, { strength: 'gati' })).toMatch(/^Gone could not be opened: /)
    expect(await openChart('Reference', 'strength', 'ashtakavarga', {})).toBeNull()
    expect(ws!.state.tabs.map((t) => [t.section, t.sub])).toEqual([['strength', { strength: 'ashtakavarga' }]])
  })
})

/** The second chart T-STATE covers (IC.md §16, test/fixtures/instrument-states.json): its input and the engine's instant. */
const SECOND_STATE = (JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as { secondChart: { input: ChartInput; engine: { jdUt: number } } }).secondChart
const SECOND: ChartResult = computeChart(SECOND_STATE.input, CALC)

describe('window.__verify.activeChart (T-STATE)', () => {
  it('reads the active tab’s chart: its unknown time, the polar warning, its instant and its place; null on Home', () => {
    mount()
    expect(hooks().activeChart?.()).toBeNull()
    r.unmount()
    mount(withTab())
    expect(hooks().activeChart?.()).toEqual({ unknownTime: false, polar: false, jdUt: CHART.time.jdUt, place: { lat: 13.0878, lon: 80.2785 } })
  })

  it('reads the second chart at the fixture’s instant exactly and its place, in the tab made active, and the first again when it is (review 2 of wave 4: the facts held no instant or place, so every second chart failed `the state holds`)', () => {
    const both = workspaceReducer(withTab(), { t: 'open', chart: { chart: SECOND, savedId: 'sv2', calc: CALC, saved: null } })
    mount(both)
    const second = { unknownTime: false, polar: false, jdUt: SECOND_STATE.engine.jdUt, place: { lat: SECOND_STATE.input.place.lat, lon: SECOND_STATE.input.place.lon } }
    expect(hooks().activeChart?.()).toEqual(second)
    // the e2e compares the instant exactly (test/e2e/lib stateHolds): the engine's own figure, not one near it
    expect(hooks().activeChart?.()?.jdUt).toBe(SECOND.time.jdUt)
    actNow(() => ws!.dispatch({ t: 'activate', id: ws!.state.tabs[0]!.id }))
    expect(hooks().activeChart?.()).toEqual({ unknownTime: false, polar: false, jdUt: CHART.time.jdUt, place: { lat: INPUT.place.lat, lon: INPUT.place.lon } })
    actNow(() => ws!.dispatch({ t: 'activate', id: ws!.state.tabs[1]!.id }))
    expect(hooks().activeChart?.()).toEqual(second)
  })
})
