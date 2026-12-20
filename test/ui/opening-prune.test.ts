/**
 * An opening tab lives through the kit's prune (U3 §1 The opening tab; SCOPE C129; InstrumentStatus
 * `useInstrumentTabs`): the kit drops the cache entries and bus records of tabs no longer open whenever the open tabs
 * change, and an opening tab is open. While Expand's chart is computed and saved, held (`hold('the chart')`), a chart
 * tab closed and the boot's chart opened behind (`open` with `behind`) leave the opening tab's `<id>|the chart` entry
 * pending and its bus record (`open.sandhi`, the Sandhi state Expand opened) in place, so the tab still waits and lands
 * on the Sandhi state. Before, the prune read the chart tabs alone: it dropped both, the tab landed at once whatever
 * the hold, and it landed on the plain Overview (the freeze pass's probe, shell-w6-v1-r2-probe).
 */
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createElement, type ReactElement, type ReactNode } from 'react'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { CHART_REQUEST, INITIAL_WORKSPACE, workspaceReducer, type Action, type WorkspaceState } from '../../src/renderer/src/shell/workspaceModel'
import { openPending } from '../../src/renderer/src/shell/opening'
import { ENGINE_CACHE } from '../../src/renderer/src/instruments/kit/cache'
import { pruneTabs, setOpen, tabBus } from '../../src/renderer/src/instruments/kit/bus'
import { installDom, type Dom } from './instruments/kit/fixtures/fakeDom'
import { acted, actNow, renderInto, type Rendered } from './instruments/kit/fixtures/render'

initEphemeris(resolve('resources/ephe'))

type El = ReactElement
/** What this file reads of the workspace's API (shell/workspace `WorkspaceApi`, in a module of JSX). */
interface WorkspaceApi {
  state: WorkspaceState
  dispatch: (a: Action) => void
}
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let WorkspaceProvider: (p: { children: ReactNode; initial?: WorkspaceState }) => El
let useWorkspace: () => WorkspaceApi
let InstrumentStatus: () => El | null
/** The Sandhi state's bus key (instruments/sandhi/open, a module of DOM calls, so loaded as the JSX modules are). */
let SANDHI_OPEN: string

beforeAll(async () => {
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ WorkspaceProvider, useWorkspace } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/workspace' + '.tsx')) as {
    WorkspaceProvider: typeof WorkspaceProvider
    useWorkspace: typeof useWorkspace
  })
  ;({ InstrumentStatus } = (await import(/* @vite-ignore */ '../../src/renderer/src/instruments/ui/InstrumentStatus' + '.tsx')) as { InstrumentStatus: typeof InstrumentStatus })
  ;({ SANDHI_OPEN } = (await import(/* @vite-ignore */ '../../src/renderer/src/instruments/sandhi/open' + '.ts')) as { SANDHI_OPEN: string })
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
const api = { listCharts: async () => ({ ok: true, value: [] }) } as unknown as JyotishApi

/** The workspace as last rendered (a probe beside the status item). */
let ws: WorkspaceApi | null = null
function Probe(): null {
  ws = useWorkspace()
  return null
}

let dom: Dom
let r: Rendered
const mount = (initial: WorkspaceState): void => {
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
/** Lets every settled promise's handlers run (a landing that is not held dispatches within a few microtasks). */
const drain = (): Promise<void> =>
  acted(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve()
  })

beforeEach(() => {
  dom = installDom()
  ws = null
})
afterEach(() => {
  ENGINE_CACHE.hold(null)
  r.unmount()
  dom.uninstall()
  pruneTabs([])
  ENGINE_CACHE.prune(new Set())
})

describe('an opening tab through the kit’s prune (U3 §1, SCOPE C129)', () => {
  it('held, it stays pending with its Sandhi state across a close of another tab and a boot open behind it, and lands on that state at the release', async () => {
    mount(workspaceReducer(INITIAL_WORKSPACE, { t: 'open', chart: { chart: CHART, savedId: 'sv1', calc: CALC, saved: null } }))
    const other = ws!.state.tabs[0]!.id
    const epoch = ws!.state.overlayEpoch
    ENGINE_CACHE.hold(CHART_REQUEST)
    let landing: Promise<void> | null = null
    const failed: unknown[] = []
    await acted(() => {
      landing = openPending(
        // the chart is computed and saved at once; the hold keeps its entry pending
        { input: INPUT, preview: CHART, run: async () => ({ chart: CHART, id: 'sv2' }), then: (id) => setOpen(id, SANDHI_OPEN, true) },
        { cache: ENGINE_CACHE, calc: CALC, dispatch: (a) => ws!.dispatch(a), writeLast: () => undefined, attach: () => undefined, fail: (e) => failed.push(e) },
      )
    })
    const id = ws!.state.openings[0]!.id
    const waits = (): unknown[] => [ws!.state.openings.map((o) => o.id), ws!.state.tabs.some((t) => t.id === id), ENGINE_CACHE.entry(`${id}|${CHART_REQUEST}`)?.status, tabBus(id).open[SANDHI_OPEN]]
    const waiting = [[id], false, 'pending', true]
    await drain()
    expect(waits()).toEqual(waiting)

    // another chart tab closes: the open tabs change, and the prune runs
    actNow(() => ws!.dispatch({ t: 'close', id: other }))
    await drain()
    expect(ws!.state.tabs).toEqual([])
    expect(waits()).toEqual(waiting)

    // the boot's chart opens behind the opening tab, which the user chose meanwhile: the open tabs change again
    actNow(() => ws!.dispatch({ t: 'open', chart: { chart: CHART, savedId: 'sv3', calc: CALC, saved: null }, since: epoch, behind: true }))
    await drain()
    expect(ws!.state.tabs.map((t) => t.savedId)).toEqual(['sv3'])
    expect(ws!.state.active).toBe(id)
    expect(waits()).toEqual(waiting)

    // the release: the tab takes its chart under its own id, its Sandhi state still open
    ENGINE_CACHE.hold(null)
    await acted(() => landing)
    expect(ws!.state.openings).toEqual([])
    expect(ws!.state.tabs.map((t) => [t.id, t.savedId])).toEqual([
      [id, 'sv2'],
      [ws!.state.tabs[1]!.id, 'sv3'],
    ])
    expect(tabBus(id).open[SANDHI_OPEN]).toBe(true)
    expect(failed).toEqual([])
  })
})
