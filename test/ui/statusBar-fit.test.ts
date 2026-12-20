/**
 * The status bar's fit (U1 §1.3, StatusBar `useFit`): a commit that brings new items settles which of them give way
 * before the paint. Only the ResizeObserver's callback measured the bar, and its update rendered a frame later, so
 * every switch from Home to a chart tab at 1280 × 900 painted one frame of the bar with every item drawn: `Profile
 * Default calculation` still there and the versions cut off at the window's edge (`… tzdata 2026e (I`), the `+1` only
 * in the next frame (detail-QA round 1, G1). The fake document's observer never calls back, so what one render leaves
 * is what the commit settled.
 *
 * `renderInto` runs each render inside `act`, which also runs the passive effects before it returns, so what a render
 * leaves cannot tell a measure in a layout effect from one in a passive effect. A measure in a passive effect paints
 * one frame unfitted for a change of the bar's content that is not discrete (detail-QA verify 2). So a component drawn
 * just before the bar logs its own passive effect, each width read of an item logs too, and the fit's first width read
 * of every commit must come before that passive effect: passive effects run after every layout effect of their commit,
 * in tree order, so one drawn before the bar runs ahead of any passive effect of the bar.
 *
 * Each item is as wide as its text at `PX` px a character, in a bar of `ROOM` px.
 */
import { resolve } from 'node:path'
import { createElement, Fragment, useEffect, type ReactElement, type ReactNode } from 'react'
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

/**
 * The bar's content box, and each item's width a character: the items of `Profile Default` (148 characters, 888 px)
 * fit; those of the long profile name (177, 1062 px) do not, and fit once the profile (44, 264 px) gives way, with
 * 40 px for the "+n" button before it shows (838 px).
 */
const ROOM = 900
const PX = 6

/** What one render did, in order: `measure` for each width read of an item, `passive` for the effect of `Passive`. */
const log: string[] = []

/** Drawn just before the bar: its passive effect runs after every layout effect of the commit, ahead of the bar's. */
function Passive(): null {
  useEffect(() => {
    log.push('passive')
  })
  return null
}

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let WorkspaceProvider: (p: { children: El }) => El
let StatusBar: (p: Record<string, unknown>) => El
let chart: ChartResult

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ WorkspaceProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: typeof WorkspaceProvider })
  ;({ StatusBar } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/StatusBar' + '.tsx')) as { StatusBar: typeof StatusBar })
  chart = computeChart(CHART1, mergeCalcSettings({}))
}, 60_000)

describe('the status bar settles which items give way in the commit that brings them', () => {
  let dom: Dom
  let view: Rendered
  afterEach(() => {
    view.unmount()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    dom.uninstall()
  })

  const bar = (profile: string): El =>
    createElement(AppProvider, {
      api: {} as JyotishApi,
      mock: false,
      initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
      children: createElement(WorkspaceProvider, {
        children: createElement(
          Fragment,
          null,
          createElement(Passive),
          createElement(StatusBar, {
            chart,
            opening: false,
            save: null,
            profile,
            restated: { profile: true, ayanamsa: false },
            vault: null,
            info: null,
            todayAt: null,
          }),
        ),
      }),
    })

  /**
   * Shows the bar with the profile `profile` and returns the items it left drawn, its "+n" button's text, and when the
   * fit first read an item's width: before the passive effects of the commit, after one, or never.
   */
  const show = (profile: string): { drawn: string[]; more: string | null; measured: 'before the passive effects' | 'after a passive effect' | 'never' } => {
    log.length = 0
    view.render(bar(profile))
    const items = dom.container.querySelectorAll('[data-st]') as unknown as FakeElement[]
    if (!items.length) throw new Error('no status items drawn')
    const m = log.indexOf('measure')
    const p = log.indexOf('passive')
    return {
      drawn: items
        .filter((e) => !e.classList.contains('st-out'))
        .map((e) => e.dataset.st ?? '')
        .sort(),
      more: (dom.container.querySelector('.st-more') as unknown as FakeElement | null)?.textContent ?? null,
      measured: m < 0 ? 'never' : p >= 0 && p < m ? 'after a passive effect' : 'before the passive effects',
    }
  }

  function mount(): void {
    dom = installDom()
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
    // the bar: a box of ROOM px; each item: as wide as its text
    const own = FakeElement.prototype.setAttribute
    vi.spyOn(FakeElement.prototype, 'setAttribute').mockImplementation(function (this: FakeElement, k: string, v: unknown) {
      own.call(this, k, v)
      if (k === 'class' && String(v).split(' ').includes('status-bar')) this.clientWidth = ROOM
      if (k === 'data-st' && this.box === null)
        this.box = Object.defineProperty({ x: 0, y: 0, width: 0, height: 16 }, 'width', {
          get: () => {
            log.push('measure')
            return this.textContent.length * PX
          },
        })
    })
    dom.styleOf((e): Record<string, string> => (e.classList.contains('status-bar') ? { paddingLeft: '0px', paddingRight: '0px' } : {}))
    view = renderInto(dom)
  }

  it('a bar whose items overflow is drawn first with the profile given way and "+1", with no observer callback', () => {
    mount()
    const r = show('Default calculation with a long name')
    expect(r.drawn).not.toContain('profile')
    expect(r.drawn).toEqual(['ayanamsa', 'dasha', 'houses', 'nodes'])
    expect(r.more).toBe('+1')
    expect(r.measured).toBe('before the passive effects')
  })

  it('new items settle in the same commit, both ways', () => {
    mount()
    const seq = ['Default', 'Default calculation with a long name', 'Default', 'Default calculation with a long name'].map(show)
    expect(seq.map((r) => r.more)).toEqual([null, '+1', null, '+1'])
    expect(seq.map((r) => r.drawn.includes('profile'))).toEqual([true, false, true, false])
    expect(seq.map((r) => r.measured)).toEqual(Array(4).fill('before the passive effects'))
  })
})
