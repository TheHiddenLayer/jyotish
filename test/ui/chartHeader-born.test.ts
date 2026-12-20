/**
 * The chart header's Born line under an unknown birth time (SCOPE C170; U1 Chart header; unknown-time §4.2). The line
 * printed `time unknown · working 12:00 EST · UTC−05:00`: the working moment's offset as a field of its own, titled
 * with the zone id alone, so on a date the clocks change (New York 2021-11-07, a 25 h day that began on EDT) it read as
 * the chart's one offset, while the intake's Resolved panel prints both (C164). The offset now joins the working span,
 * under its title, on every date: `working 12:00 EST (UTC−05:00)`; a known time keeps `· UTC−05:00`.
 *
 * US daylight time in 2021 (15 U.S.C. §260a; tzdb northamerica, rule US 2007 onwards) ended on Sunday 7 November at
 * 02:00 EDT, the clocks going back to 01:00 EST, and began on Sunday 14 March at 02:00 EST, the clocks going on to
 * 03:00 EDT. So 2021-11-07 ran 25 h from UTC−04:00 to UTC−05:00, its noon on EST; 2021-03-14 ran 23 h from UTC−05:00
 * to UTC−04:00, its noon on EDT; 2021-11-08 ran 24 h on EST.
 */
import { resolve } from 'node:path'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { FakeElement, type FakeNode, installDom, type Dom } from './instruments/kit/fixtures/fakeDom'
import { renderInto, type Rendered } from './instruments/kit/fixtures/render'

initEphemeris(resolve('resources/ephe'))

/** The gazetteer's New York. */
const NY = { name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 10, tz: 'America/New_York', countryCode: 'US' }
const input = (date: string, timeKnown: boolean, hour = 12): ChartInput => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return { name: `New York ${date}`, dateTime: { year, month, day, hour, minute: 0, second: 0 }, place: NY, timeMode: 'zone', timeKnown }
}

const TITLE = (clock: string): string => `The birth time is unknown: the chart is computed for local noon, ${clock}, as a working assumption.`
const deva = (t: string): string => t.replace(/[0-9]/g, (d) => '०१२३४५६७८९'[Number(d)]!)

/** Each date with the time unknown: the line as seen, and the working span's title. */
const UNKNOWN = [
  { date: '2021-11-07', born: 'Sun 2021-11-07 · time unknown · working 12:00 EST (UTC−05:00)', title: TITLE('12:00:00 EST') },
  { date: '2021-03-14', born: 'Sun 2021-03-14 · time unknown · working 12:00 EDT (UTC−04:00)', title: TITLE('12:00:00 EDT') },
  { date: '2021-11-08', born: 'Mon 2021-11-08 · time unknown · working 12:00 EST (UTC−05:00)', title: TITLE('12:00:00 EST') },
] as const

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let WorkspaceProvider: (p: { children: El }) => El
let ChartHeader: (p: Record<string, unknown>) => El
const charts = new Map<string, ChartResult>()

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ WorkspaceProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: typeof WorkspaceProvider })
  ;({ ChartHeader } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/ChartHeader' + '.tsx')) as { ChartHeader: typeof ChartHeader })
  for (const c of UNKNOWN) charts.set(c.date, computeChart(input(c.date, false), mergeCalcSettings({})))
  charts.set('known', computeChart(input('2021-11-07', true, 9), mergeCalcSettings({})))
}, 60_000)

/** The text as seen: a screen reader's words left out, each `.sep` (a margin, no space in the DOM) as ` · `. */
function seen(n: FakeNode): string {
  if (!(n instanceof FakeElement)) return n.textContent
  if (n.classList.contains('visually-hidden')) return ''
  if (n.classList.contains('sep')) return ' · '
  return n.childNodes.map(seen).join('')
}
const squash = (t: string): string => t.replace(/\s+/g, ' ').trim()

describe('the Born line under an unknown birth time (SCOPE C170)', () => {
  let dom: Dom
  let view: Rendered
  afterEach(() => {
    view.unmount()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    dom.uninstall()
  })

  /** The header of `chart` under the display's `numerals`: the Born line's `dd`. */
  function born(chart: ChartResult, numerals: 'latin' | 'devanagari'): FakeElement {
    dom = installDom()
    vi.stubGlobal('IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} })
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
    // a selector with a combinator (the chips' observers and whole-pixel widths, which this test does not read) matches
    // nothing in the fake document, which parses compounds alone
    const ownAll = FakeElement.prototype.querySelectorAll
    vi.spyOn(FakeElement.prototype, 'querySelectorAll').mockImplementation(function (this: FakeElement, sel: string) {
      return sel.split(',').some((part) => /[\s>]/.test(part.trim())) ? [] : ownAll.call(this, sel)
    })
    view = renderInto(dom)
    const display = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals } }
    view.render(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: DEFAULT_CALC_SETTINGS, display },
        children: createElement(WorkspaceProvider, {
          children: createElement(ChartHeader, { chart, profile: 'Default calculation', profileShort: 'Default', onEdit: () => undefined, onSettings: () => undefined, onShortcuts: () => undefined, onHelp: () => undefined }),
        }),
      }),
    )
    const dd = dom.container.querySelector('dd')
    if (!(dd instanceof FakeElement)) throw new Error('no Born line drawn')
    return dd
  }

  for (const numerals of ['latin', 'devanagari'] as const) {
    const fig = numerals === 'latin' ? (t: string): string => t : deva
    for (const c of UNKNOWN) {
      it(`${c.date}, ${numerals} numerals: the offset is in the working span, under its title, and no field of its own`, () => {
        const chart = charts.get(c.date)!
        const dd = born(chart, numerals)
        const working = dd.querySelectorAll('span').find((s) => s.getAttribute('title')?.startsWith('The birth time is unknown'))
        expect(squash(seen(dd))).toBe(fig(c.born))
        expect(working && squash(seen(working))).toBe(fig(c.born.slice(c.born.indexOf('working'))))
        expect(working?.getAttribute('title')).toBe(fig(c.title))
        // the zone id no longer titles an offset field of its own: the only title in the line is the working span's
        expect(dd.querySelectorAll('span').filter((s) => s.hasAttribute('title')).length).toBe(1)
      })
    }
  }

  it('a known time keeps its offset as a field of its own, titled with the zone id', () => {
    const dd = born(charts.get('known')!, 'latin')
    expect(squash(seen(dd))).toMatch(/^Sun 2021-11-07 · 09:00:00 EST · UTC−05:00 · /)
    const offset = dd.querySelectorAll('span').find((s) => squash(seen(s)) === 'UTC−05:00')
    expect(offset?.getAttribute('title')).toBe('America/New_York')
  })
})
