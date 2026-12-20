/**
 * The identity row's form (U1 Zoom, `ChartHeader` `useRowFit`): a commit of new content settles its one-line form
 * before the paint, each form measured in layout and the next one drawn before the frame. Only the ResizeObserver's
 * callbacks measured the row, a frame after each form was painted, so a new chart drew its row in every form it passed
 * through (S12's R-R report, Port-C wave 4: `div.id-chips` 813,54 467 × 24 then 786,54 478 × 24 on Expand at
 * 1280 × 900). The fake document's observer never calls back, so what one render leaves is what the commit settled.
 *
 * The row's line is modelled from its form: a test gives each chart the width each one-line form needs, and the row
 * reports that width as its content (`scrollWidth`) in a box of `ROOM` px.
 */
import { resolve } from 'node:path'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { FakeElement, installDom, type Dom } from './instruments/kit/fixtures/fakeDom'
import { renderInto, type Rendered } from './instruments/kit/fixtures/render'

initEphemeris(resolve('resources/ephe'))

/** CHART1 of the design (DESIGN §9): Chennai, 23 Aug 1987 04:52 IST. */
const CHART1: ChartInput = {
  name: 'CHART1',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

/** The row's content box. */
const ROOM = 1000

/** The row's forms, as its classes name them, narrowest first (ChartHeader `ROW_CLASS`). */
const FORMS = ['stacked', 'bare', 'terse', 'lean', 'brief', 'tight', 'folded', 'compact'] as const
type Form = (typeof FORMS)[number] | 'full'
const formOf = (cls: string): Form => FORMS.find((f) => cls.split(' ').includes(f)) ?? 'full'

/** The width each one-line form needs for each chart's name (a form not listed needs no more than `ROOM`). */
const NEEDS: Record<string, Partial<Record<Form, number>>> = {
  'a long-named chart': { full: 1180, compact: 1120, folded: 990 },
  'a short-named chart': { full: 960 },
}
let showing = ''

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let WorkspaceProvider: (p: { children: El }) => El
let ChartHeader: (p: Record<string, unknown>) => El
let chart: ChartResult

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ WorkspaceProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: typeof WorkspaceProvider })
  ;({ ChartHeader } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/ChartHeader' + '.tsx')) as { ChartHeader: typeof ChartHeader })
  chart = computeChart(CHART1, mergeCalcSettings({}))
}, 60_000)

describe('the identity row settles its form in the commit that brings new content', () => {
  let dom: Dom
  let view: Rendered
  afterEach(() => {
    view.unmount()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    dom.uninstall()
  })

  const header = (name: string): El =>
    createElement(AppProvider, {
      api: {} as JyotishApi,
      mock: true,
      initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
      children: createElement(WorkspaceProvider, {
        children: createElement(ChartHeader, {
          chart: { ...chart, input: { ...chart.input, name } },
          profile: 'Default calculation',
          profileShort: 'Default',
          onEdit: () => undefined,
          onSettings: () => undefined,
          onShortcuts: () => undefined,
          onHelp: () => undefined,
        }),
      }),
    })

  /** Shows the chart `name` and returns the form its row was left in. */
  const show = (name: string): Form => {
    showing = name
    view.render(header(name))
    const row = dom.container.querySelector('.idrow')
    if (!row) throw new Error('no identity row drawn')
    return formOf(row.className)
  }

  function mount(): void {
    dom = installDom()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      },
    )
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
    // a selector with a combinator (the chips' observers and whole-pixel widths, which this test does not read) matches
    // nothing in the fake document, which parses compounds alone
    const ownAll = FakeElement.prototype.querySelectorAll
    vi.spyOn(FakeElement.prototype, 'querySelectorAll').mockImplementation(function (this: FakeElement, sel: string) {
      return sel.split(',').some((part) => /[\s>]/.test(part.trim())) ? [] : ownAll.call(this, sel)
    })
    // the row: a box of ROOM px whose content is the width its form needs for the chart shown
    const own = FakeElement.prototype.setAttribute
    vi.spyOn(FakeElement.prototype, 'setAttribute').mockImplementation(function (this: FakeElement, k: string, v: unknown) {
      own.call(this, k, v)
      if (k !== 'class' || !String(v).split(' ').includes('idrow') || Object.prototype.hasOwnProperty.call(this, 'clientLeft')) return
      Object.defineProperties(this, {
        clientLeft: { value: 0 },
        clientWidth: { value: ROOM },
        scrollWidth: { get: () => Math.max(ROOM, NEEDS[showing]?.[formOf(this.className)] ?? ROOM) },
      })
    })
    dom.styleOf((e): Record<string, string> => (e.classList.contains('idrow') ? { paddingRight: '0px' } : {}))
    view = renderInto(dom)
  }

  it('a chart whose full line overflows is drawn first in the widest form that fits, with no observer callback', () => {
    mount()
    expect(show('a long-named chart')).toBe('folded')
  })

  it('a switch of chart starts again from the full line and settles in the same commit, both ways', () => {
    mount()
    expect(['a long-named chart', 'a short-named chart', 'a long-named chart', 'a short-named chart'].map(show)).toEqual(['folded', 'full', 'folded', 'full'])
  })
})
