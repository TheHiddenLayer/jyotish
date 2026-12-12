/**
 * The kit's mounts in the shell (INSTRUMENTS-PORT §3.3, §4.8; A6, I5): `<InstrumentHeaderChips>` in the chart header
 * and `<InstrumentStatus>` in the status bar render nothing (and give the bars' fits no text) while the bus is empty, so
 * the shell is exactly as it was; with a trial offset in the active tab the header chip reads `Trial +4:12` (in the
 * display's numerals); the time bar's `<InstantChip>` is drawn only while the tab's instant is not now, with `Now` (its
 * `N` cap only with single-key shortcuts on, D29). Copy as text, pressed, puts the spoken list on the clipboard and says
 * `Copied` (its `data-state` `copied`, which the e2e's `copyEqualsSpoken` asserts in the app), or `Could not copy`
 * when the clipboard refuses (as the app's permission handler did: IK.md §14), and returns to idle after 1.2 s.
 */
import { resolve } from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { JyotishApi } from '@shared/api'
import type { ChartResult } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { pruneTabs, setInstant, setTrialOffset } from '../../../../src/renderer/src/instruments/kit/bus'
import { installDom, type Dom, type FakeElement } from './fixtures/fakeDom'
import { acted, actNow, renderInto } from './fixtures/render'

initEphemeris(resolve('resources/ephe'))

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let WorkspaceProvider: (p: { children: ReactNode }) => El
let InstrumentHeaderChips: (p: { tabId: string | null }) => El | null
let useInstrumentHeaderText: (tabId: string | null) => string
let InstrumentStatus: () => El | null
let useInstrumentStatusText: () => string
let InstantChip: (p: { chart: ChartResult; tabId: string }) => El | null
let CopyAsText: (p: { name: string; lines: readonly string[] }) => El

beforeAll(async () => {
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ WorkspaceProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: typeof WorkspaceProvider })
  ;({ InstrumentHeaderChips, useInstrumentHeaderText } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentHeaderChips' + '.tsx')) as {
    InstrumentHeaderChips: typeof InstrumentHeaderChips
    useInstrumentHeaderText: typeof useInstrumentHeaderText
  })
  ;({ InstrumentStatus, useInstrumentStatusText } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentStatus' + '.tsx')) as {
    InstrumentStatus: typeof InstrumentStatus
    useInstrumentStatusText: typeof useInstrumentStatusText
  })
  ;({ InstantChip } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstantChip' + '.tsx')) as { InstantChip: typeof InstantChip })
  ;({ CopyAsText } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/CopyAsText' + '.tsx')) as { CopyAsText: typeof CopyAsText })
}, 60_000)

afterEach(() => pruneTabs([]))

type Display = typeof DEFAULT_DISPLAY_SETTINGS
/** The markup of an element in the app's providers, without the provider's own live region. */
function html(el: El, display: Display = DEFAULT_DISPLAY_SETTINGS): string {
  const live = '<div class="visually-hidden" aria-live="polite" role="status"></div>'
  const m = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: mergeCalcSettings({}), display }, children: createElement(WorkspaceProvider, { children: el }) }))
  expect(m.endsWith(live)).toBe(true)
  return m.slice(0, -live.length)
}
/** A hook's value, rendered. */
function HookText(p: { use: () => string }): El {
  return createElement('i', null, `[${p.use()}]`)
}
const DEVANAGARI: Display = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' } }

describe('the header chip and the status item', () => {
  it('render nothing and give the bars no text while the bus is empty (the shell as it was)', () => {
    expect(html(createElement(InstrumentHeaderChips, { tabId: 'tab-1' }))).toBe('')
    expect(html(createElement(InstrumentHeaderChips, { tabId: null }))).toBe('')
    expect(html(createElement(HookText, { use: () => useInstrumentHeaderText('tab-1') }))).toBe('<i>[]</i>')
    expect(html(createElement(InstrumentStatus))).toBe('')
    expect(html(createElement(HookText, { use: () => useInstrumentStatusText() }))).toBe('<i>[]</i>')
  })

  it('the header chip reads the active tab’s trial offset, in words and an icon (never colour alone), in the display’s numerals', () => {
    setTrialOffset('tab-1', 252_000)
    const m = html(createElement(InstrumentHeaderChips, { tabId: 'tab-1' }))
    expect(m).toMatch(/^<span class="hchip inst-trial" title="A trial birth time, \+4:12 from the recorded time \(Sandhi ladder\)"><svg class="ico"/)
    expect(m).toContain('<span class="hchip-t">Trial</span> <b class="num">+4:12</b>')
    expect(html(createElement(HookText, { use: () => useInstrumentHeaderText('tab-1') }))).toBe('<i>[Trial +4:12]</i>')
    expect(html(createElement(HookText, { use: () => useInstrumentHeaderText('tab-1') }), DEVANAGARI)).toBe('<i>[Trial +४:१२]</i>')
    // another tab is untouched
    expect(html(createElement(InstrumentHeaderChips, { tabId: 'tab-2' }))).toBe('')
  })

  it('the status item draws nothing without an active tab, whatever a tab holds', () => {
    setTrialOffset('tab-1', 252_000)
    expect(html(createElement(InstrumentStatus))).toBe('')
  })
})

describe('the view instant (time bar)', () => {
  const chart = computeChart(
    {
      name: 'Reference',
      dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
      place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' },
      timeMode: 'zone',
      offsetChoice: null,
      timeKnown: true,
    },
    mergeCalcSettings({}),
  )

  it('is drawn only while the tab’s instant is not now', () => {
    expect(html(createElement(InstantChip, { chart, tabId: 'tab-1' }))).toBe('')
    setInstant('tab-1', 2461480.5)
    const m = html(createElement(InstantChip, { chart, tabId: 'tab-1' }))
    // JD 2461480.5 is 2027-03-16 00:00 UT: 05:30 on the chart's clock (IST)
    expect(m).toMatch(/^<span class="inst-instant"><span>at 2027-03-16 05:30<\/span><span class="inst-instant-sep" aria-hidden="true">·<\/span><button type="button" class="linklike"/)
    expect(m).toContain('>Now')
    expect(html(createElement(InstantChip, { chart, tabId: 'tab-2' }))).toBe('')
  })

  it('shows the N cap and its shortcut only with single-key shortcuts on (D29)', () => {
    setInstant('tab-1', 2461480.5)
    const on: Display = { ...DEFAULT_DISPLAY_SETTINGS, ui: { ...DEFAULT_DISPLAY_SETTINGS.ui, singleKeyShortcuts: true } }
    const off: Display = { ...DEFAULT_DISPLAY_SETTINGS, ui: { ...DEFAULT_DISPLAY_SETTINGS.ui, singleKeyShortcuts: false } }
    expect(html(createElement(InstantChip, { chart, tabId: 'tab-1' }), on)).toContain('aria-keyshortcuts="N" title="Back to now (N)"')
    expect(html(createElement(InstantChip, { chart, tabId: 'tab-1' }), off)).not.toContain('aria-keyshortcuts')
  })
})

describe('Copy as text', () => {
  let dom: Dom
  afterEach(() => {
    dom.uninstall()
    vi.useRealTimers()
  })
  const LINES = ['Wheel: 9 grahas', 'Mahādaśā lane: 9 periods']

  /** Mounts the button with a clipboard that answers `answer`; returns the button and what was written. */
  function mount(answer: () => Promise<void>): { button: () => FakeElement; written: string[]; unmount: () => void } {
    vi.useFakeTimers()
    dom = installDom()
    const written: string[] = []
    ;(globalThis.navigator as unknown as { clipboard: { writeText: (t: string) => Promise<void> } }).clipboard.writeText = (t) => {
      written.push(t)
      return answer()
    }
    const r = renderInto(dom)
    r.render(createElement(CopyAsText, { name: 'Kit demo', lines: LINES }))
    return { button: () => dom.container.children[0]!, written, unmount: r.unmount }
  }

  it('a press the clipboard takes: the spoken list, a line per item, then Copied (data-state copied) for 1.2 s', async () => {
    const m = mount(() => Promise.resolve())
    expect(m.button().getAttribute('data-state')).toBe('idle')
    expect(m.button().getAttribute('title')).toBe('Copy as text')
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    expect(m.written).toEqual(['Wheel: 9 grahas\nMahādaśā lane: 9 periods'])
    expect(m.button().getAttribute('data-state')).toBe('copied')
    expect(m.button().getAttribute('title')).toBe('Copied')
    actNow(() => vi.advanceTimersByTime(1199))
    expect(m.button().getAttribute('data-state')).toBe('copied')
    actNow(() => vi.advanceTimersByTime(1))
    expect(m.button().getAttribute('data-state')).toBe('idle')
    m.unmount()
  })

  it('a press the clipboard refuses (the permission denied): Could not copy (data-state failed), never Copied', async () => {
    const m = mount(() => Promise.reject(new Error('NotAllowedError: Write permission denied.')))
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    expect(m.written).toHaveLength(1)
    expect(m.button().getAttribute('data-state')).toBe('failed')
    expect(m.button().getAttribute('title')).toBe('Could not copy')
    actNow(() => vi.advanceTimersByTime(1200))
    expect(m.button().getAttribute('data-state')).toBe('idle')
    m.unmount()
  })
})
