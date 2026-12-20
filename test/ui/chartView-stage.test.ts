/**
 * ChartView's first frame (U2 §2 sizing; S17's request, IN-bhavesha §10): a chart in a slot narrower than its reference
 * edge lays out at the slot's own edge before the browser first paints it. The stage's width is read in the layout
 * effect, before the ResizeObserver is set up; only the observer's first callback set it, a frame after a paint at the
 * 324 px reference, which moved the Grahas panel beside a narrow D9 for a frame and raised a ResizeObserver loop on every
 * such mount. The fake document's observer never fires, so what the first commit draws is what the layout effect read.
 */
import { resolve } from 'node:path'
import { act, createElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { stageEdges } from '../../src/renderer/src/model/chartScene'
import { FakeElement, installDom, type Dom } from './instruments/kit/fixtures/fakeDom'
import { renderInto } from './instruments/kit/fixtures/render'

initEphemeris(resolve('resources/ephe'))

/** CHART1 of the design (DESIGN §9): Chennai, 23 Aug 1987 04:52 IST. */
const CHART1: ChartInput = {
  name: 'CHART1',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let ChartView: (p: Record<string, unknown>) => El
let chart: ChartResult

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ ChartView } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartView: typeof ChartView })
  chart = computeChart(CHART1, mergeCalcSettings({}))
}, 60_000)

describe('ChartView: the first frame at the stage’s own edge', () => {
  let dom: Dom
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    dom.uninstall()
  })

  /** The drawn svg's width attribute after one mount in a stage `stage` px wide (0: a stage with no box yet). */
  function firstWidth(stage: number): number {
    dom = installDom()
    const own = FakeElement.prototype.getBoundingClientRect
    vi.spyOn(FakeElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: FakeElement) {
      const r = own.call(this)
      return this.getAttribute('class') === 'chart-stage' ? { ...r, width: stage, right: r.left + stage } : r
    })
    vi.stubGlobal('devicePixelRatio', 2)
    ;(globalThis as unknown as { window: { matchMedia?: unknown } }).window.matchMedia ??= () => ({ addEventListener: () => undefined, removeEventListener: () => undefined })
    act(() => {
      renderInto(dom).render(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
          children: createElement(ChartView, { chart, varga: 'D9', chartId: 'stage-D9', title: 'Navāṃśa' }),
        }),
      )
    })
    const svg = dom.container.querySelector('svg')
    if (!svg) throw new Error('no chart drawn')
    return Number(svg.getAttribute('width'))
  }

  it('a slot narrower than 324 px draws its first frame at its own edge, never at 324', () => {
    for (const stage of [262, 300, 214]) {
      const { s } = stageEdges(324, stage, 1, 120)
      expect(s, `stage ${stage}`).toBeLessThan(324)
      expect(firstWidth(stage), `stage ${stage}`).toBe(s + 2)
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
      dom.uninstall()
    }
  })

  it('a stage with no box yet keeps the reference edge until the observer reports one', () => {
    expect(firstWidth(0)).toBe(324 + 2)
  })
})
