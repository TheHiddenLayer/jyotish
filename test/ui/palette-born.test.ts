/**
 * The command palette's chart preview under an unknown birth time (SCOPE C170, C175; U1 Palette: a chart's place and birth
 * time "in the header's Born grammar"). The preview printed `time unknown · working 12:00 EST · UTC−05:00`: the working
 * moment's offset as a field of its own, so on a date the clocks change (New York 2021-11-07, a 25 h day that began on
 * EDT) it read as the chart's one offset, while the chart header reads `working 12:00 EST (UTC−05:00)` for the same
 * chart. The offset now joins the working span, under the header's title, on every date; a known time keeps
 * `· UTC−05:00`.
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

/** The chart header's working title for the same chart (chartHeader-born.test.ts). */
const TITLE = (clock: string): string => `The birth time is unknown: the chart is computed for local noon, ${clock}, as a working assumption.`
const deva = (t: string): string => t.replace(/[0-9]/g, (d) => '०१२३४५६७८९'[Number(d)]!)

/** Each date with the time unknown: the preview's rule as seen, and the working span's title. */
const UNKNOWN = [
  { date: '2021-11-07', rule: 'New York, US · 2021-11-07 · time unknown · working 12:00 EST (UTC−05:00)', title: TITLE('12:00:00 EST') },
  { date: '2021-03-14', rule: 'New York, US · 2021-03-14 · time unknown · working 12:00 EDT (UTC−04:00)', title: TITLE('12:00:00 EDT') },
  { date: '2021-11-08', rule: 'New York, US · 2021-11-08 · time unknown · working 12:00 EST (UTC−05:00)', title: TITLE('12:00:00 EST') },
] as const

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let CommandPalette: (p: Record<string, unknown>) => El
const charts = new Map<string, ChartResult>()

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ CommandPalette } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/CommandPalette' + '.tsx')) as { CommandPalette: typeof CommandPalette })
  for (const c of UNKNOWN) charts.set(c.date, computeChart(input(c.date, false), mergeCalcSettings({})))
  charts.set('known', computeChart(input('2021-11-07', true, 9), mergeCalcSettings({})))
}, 60_000)

/** The text as seen: a screen reader's words left out. */
function seen(n: FakeNode): string {
  if (!(n instanceof FakeElement)) return n.textContent
  if (n.classList.contains('visually-hidden')) return ''
  return n.childNodes.map(seen).join('')
}
const squash = (t: string): string => t.replace(/\s+/g, ' ').trim()

describe('the palette’s chart preview under an unknown birth time (SCOPE C170, C175)', () => {
  let dom: Dom
  let view: Rendered
  afterEach(() => {
    view.unmount()
    delete (FakeElement.prototype as { scrollIntoView?: unknown }).scrollIntoView
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    dom.uninstall()
  })

  /** The palette with one chart row, selected, previewing `chart` under the display's `numerals`: the preview's rule. */
  function rule(chart: ChartResult, numerals: 'latin' | 'devanagari'): FakeElement {
    dom = installDom()
    ;(globalThis as unknown as { window: { matchMedia?: unknown } }).window.matchMedia = () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined })
    // the selected row is scrolled into view, which the fake document does not do
    Object.defineProperty(FakeElement.prototype, 'scrollIntoView', { value: () => undefined, configurable: true })
    view = renderInto(dom)
    const display = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals } }
    const row = { id: 'chart', group: 'Charts', title: chart.input.name, icon: 'user', preview: { kind: 'tab', tabId: 'tab' }, run: () => undefined }
    view.render(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: DEFAULT_CALC_SETTINGS, display },
        children: createElement(CommandPalette, { commands: [row], onClose: () => undefined, previewChart: () => chart, requestPreview: () => undefined, opener: null }),
      }),
    )
    const p = dom.container.querySelector('.pal-prev')?.querySelector('.rule')
    if (!(p instanceof FakeElement)) throw new Error('no preview rule drawn')
    return p
  }

  for (const numerals of ['latin', 'devanagari'] as const) {
    const fig = numerals === 'latin' ? (t: string): string => t : deva
    for (const c of UNKNOWN) {
      it(`${c.date}, ${numerals} numerals: the offset is in the working span, under the header's title, and no field of its own`, () => {
        const p = rule(charts.get(c.date)!, numerals)
        const working = p.querySelectorAll('span').find((s) => s.getAttribute('title')?.startsWith('The birth time is unknown'))
        expect(squash(seen(p))).toBe(fig(c.rule))
        expect(working && squash(seen(working))).toBe(fig(c.rule.slice(c.rule.indexOf('working'))))
        expect(working?.getAttribute('title')).toBe(fig(c.title))
        // the only title in the rule is the working span's
        expect(p.querySelectorAll('span').filter((s) => s.hasAttribute('title')).length).toBe(1)
      })
    }
  }

  it('a known time keeps its offset as a field of its own', () => {
    const p = rule(charts.get('known')!, 'latin')
    expect(squash(seen(p))).toBe('New York, US · 2021-11-07 09:00 EST · UTC−05:00')
    expect(p.querySelectorAll('span').filter((s) => s.classList.contains('num')).map((s) => squash(seen(s)))).toEqual(['2021-11-07 09:00 EST', 'UTC−05:00'])
  })
})
