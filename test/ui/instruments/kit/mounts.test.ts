/**
 * The kit's mounts in the shell (INSTRUMENTS-PORT §3.3, §4.8; A6, I5): `<InstrumentHeaderChips>` in the chart header
 * and `<InstrumentStatus>` in the status bar render nothing (and give the bars' fits no text) while the bus is empty, so
 * the shell is exactly as it was; with a trial offset in the active tab the header chip reads `Trial +4:12` (in the
 * display's numerals); the time bar's `<InstantChip>`, mounted after its MD/AD/PD chain, is drawn only while the tab's
 * instant is not now, with `Now` (its
 * `N` cap only with single-key shortcuts on, D29). Copy as text, pressed, puts the spoken list on the clipboard and says
 * `Copied` (its `data-state` `copied`, which the e2e's `copyEqualsSpoken` asserts in the app), or `Could not copy`
 * when the clipboard refuses (as the app's permission handler did: IK.md §14), and returns to idle after 1.2 s; the
 * app's live region announces the result (`Copied Kit demo as text`), as a title is not heard. The key-cap button draws
 * its key in the cap and its action as its name, and a cap that cannot act is aria-disabled and still pressed.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Activity, createElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { JyotishApi } from '@shared/api'
import type { ChartResult } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { INSTANT_END, INSTANT_MIN, pruneTabs, setInstant, setTrialOffset, tabBus } from '../../../../src/renderer/src/instruments/kit/bus'
import { DATE_RANGE_MESSAGE } from '../../../../src/renderer/src/model/parseInput'
import { installDom, type Dom, type FakeElement } from './fixtures/fakeDom'
import { acted, actNow, renderInto } from './fixtures/render'

initEphemeris(resolve('resources/ephe'))

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let useApp: () => { announce: (msg: string) => void }
let WorkspaceProvider: (p: { children: ReactNode }) => El
let InstrumentHeaderChips: (p: { tabId: string | null }) => El | null
let useInstrumentHeaderText: (tabId: string | null) => string
let InstrumentStatus: () => El | null
let useInstrumentStatusText: () => string
let InstantChip: (p: { chart: ChartResult; tabId: string }) => El | null
let TimeBar: (p: { chart: ChartResult; tabId: string; selected: null; onSelect: () => void; onOpenDashas: () => void }) => El
let CopyAsText: (p: { name: string; lines: readonly string[] }) => El
let CapButton: (p: { cap: string; label: string; keys?: string; side: 'l' | 'r'; disabled?: boolean; onClick: () => void }) => El
let ICON_PATHS: Readonly<Record<string, string>>

beforeAll(async () => {
  ;({ AppProvider, useApp } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider; useApp: typeof useApp })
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
  ;({ TimeBar } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/shell/TimeBar' + '.tsx')) as { TimeBar: typeof TimeBar })
  ;({ CopyAsText } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/CopyAsText' + '.tsx')) as { CopyAsText: typeof CopyAsText })
  ;({ CapButton } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/CapButton' + '.tsx')) as { CapButton: typeof CapButton })
  ;({ ICON_PATHS } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/components/Icon' + '.tsx')) as { ICON_PATHS: typeof ICON_PATHS })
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

  it('the time bar holds it right after the MD/AD/PD chain, for its own tab, only while that tab’s instant is not now', () => {
    const bar = (tabId: string): string => html(createElement(TimeBar, { chart, tabId, selected: null, onSelect: () => undefined, onOpenDashas: () => undefined }))
    expect(bar('tab-1')).not.toContain('inst-instant')
    setInstant('tab-1', 2461480.5)
    const m = bar('tab-1')
    const chain = m.indexOf('<div class="chain"')
    const chip = m.indexOf('<span class="inst-instant">')
    expect(chain).toBeGreaterThan(0)
    // the chip is the bar's next item after the chain: nothing of the bar's own between the chain's end and it
    expect(chip).toBeGreaterThan(chain)
    expect(m.slice(0, chip).endsWith('</div>')).toBe(true)
    expect(m.indexOf('<div class="chain"', chain + 1)).toBe(-1)
    expect(m.slice(chip)).toMatch(/^<span class="inst-instant"><span>at 2027-03-16 05:30<\/span>/)
    expect(bar('tab-2')).not.toContain('inst-instant')
  })

  it('shows the N cap and its shortcut only with single-key shortcuts on (D29)', () => {
    setInstant('tab-1', 2461480.5)
    const on: Display = { ...DEFAULT_DISPLAY_SETTINGS, ui: { ...DEFAULT_DISPLAY_SETTINGS.ui, singleKeyShortcuts: true } }
    const off: Display = { ...DEFAULT_DISPLAY_SETTINGS, ui: { ...DEFAULT_DISPLAY_SETTINGS.ui, singleKeyShortcuts: false } }
    expect(html(createElement(InstantChip, { chart, tabId: 'tab-1' }), on)).toContain('aria-keyshortcuts="N" title="Back to now (N)"')
    expect(html(createElement(InstantChip, { chart, tabId: 'tab-1' }), off)).not.toContain('aria-keyshortcuts')
  })

  it('`Now` is a 24 px pointer target with its N cap 4 px after the word (DESIGN §6; the shell’s 42.8 × 17 report)', () => {
    setInstant('tab-1', 2461480.5)
    const on: Display = { ...DEFAULT_DISPLAY_SETTINGS, ui: { ...DEFAULT_DISPLAY_SETTINGS.ui, singleKeyShortcuts: true } }
    // the button is the chip's own child, the word then the cap inside it
    expect(html(createElement(InstantChip, { chart, tabId: 'tab-1' }), on)).toMatch(/<button type="button" class="linklike"[^>]*>Now<span class="kbds" aria-hidden="true"><kbd>N<\/kbd><\/span><\/button><\/span>$/)
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const rule = /\n\.inst-instant > \.linklike \{([^}]*)\}/.exec(css)?.[1] ?? ''
    for (const d of ['display: inline-flex;', 'align-items: center;', 'gap: 4px;', 'min-height: 24px;']) expect(rule).toContain(d)
  })
})

describe('Copy as text', () => {
  let dom: Dom
  afterEach(() => {
    dom.uninstall()
    vi.useRealTimers()
  })
  const LINES = ['Wheel: 9 grahas', 'Mahādaśā lane: 9 periods']

  /**
   * Mounts the button, in an `<Activity>` as a host view holds it, with a clipboard that answers `answer`; returns the
   * button, what was written, and `show`, which hides or shows the view.
   */
  function mount(answer: () => Promise<void>): { button: () => FakeElement; written: string[]; unmount: () => void; show: (on: boolean) => void } {
    vi.useFakeTimers()
    dom = installDom()
    const written: string[] = []
    ;(globalThis.navigator as unknown as { clipboard: { writeText: (t: string) => Promise<void> } }).clipboard.writeText = (t) => {
      written.push(t)
      return answer()
    }
    const r = renderInto(dom)
    const show = (on: boolean): void =>
      r.render(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS },
          children: createElement(Activity, { mode: on ? 'visible' : 'hidden', children: createElement(CopyAsText, { name: 'Kit demo', lines: LINES }) }),
        }),
      )
    show(true)
    return { button: () => dom.container.children[0]!, written, unmount: r.unmount, show }
  }
  /** The path the button's icon draws (its one `<path>`'s `d`). */
  const iconOf = (b: FakeElement): string | null => {
    const find = (e: FakeElement): FakeElement | null => (e.localName === 'path' ? e : e.children.map(find).find((x) => x !== null) ?? null)
    return find(b)?.getAttribute('d') ?? null
  }
  /** What the app's live region says once its 250 ms debounce and the frame after it have passed. */
  const heard = (): string => {
    actNow(() => vi.advanceTimersByTime(250))
    actNow(() => dom.frame())
    return dom.container.children.find((c) => c.getAttribute('aria-live') === 'polite')?.textContent ?? ''
  }

  it('a press the clipboard takes: the spoken list, a line per item, then Copied (data-state copied) for 1.2 s', async () => {
    const m = mount(() => Promise.resolve())
    expect(m.button().getAttribute('data-state')).toBe('idle')
    expect(m.button().getAttribute('title')).toBe('Copy as text')
    expect(iconOf(m.button())).toBe(ICON_PATHS.note)
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    expect(m.written).toEqual(['Wheel: 9 grahas\nMahādaśā lane: 9 periods'])
    expect(m.button().getAttribute('data-state')).toBe('copied')
    expect(m.button().getAttribute('title')).toBe('Copied')
    expect(iconOf(m.button())).toBe(ICON_PATHS.check)
    expect(heard()).toBe('Copied Kit demo as text')
    actNow(() => vi.advanceTimersByTime(1199 - 250))
    expect(m.button().getAttribute('data-state')).toBe('copied')
    actNow(() => vi.advanceTimersByTime(1))
    expect(m.button().getAttribute('data-state')).toBe('idle')
    expect(iconOf(m.button())).toBe(ICON_PATHS.note)
    m.unmount()
  })

  it('a view hidden within 1.2 s of a press and shown again says Copied only for what is left of the 1.2 s from the press, none left: idle at once (review 2: Copied for good; S14, S17 wave 3: a full 1.2 s more)', async () => {
    const m = mount(() => Promise.resolve())
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    expect(m.button().getAttribute('data-state')).toBe('copied')
    // the timers and the page clock (`performance.now()`, the fake document's) move together
    const wait = (ms: number): void =>
      actNow(() => {
        dom.advance(ms)
        vi.advanceTimersByTime(ms)
      })
    // the view hidden 0.5 s after the press (Settings opened), and shown 0.5 s later: 0.2 s are left
    wait(500)
    actNow(() => m.show(false))
    wait(500)
    actNow(() => m.show(true))
    expect(m.button().getAttribute('data-state')).toBe('copied')
    wait(199)
    expect(m.button().getAttribute('data-state')).toBe('copied')
    wait(1)
    expect(m.button().getAttribute('data-state')).toBe('idle')
    // hidden 0.5 s after a press and shown 5 s later: none is left, so it is idle at once (its 0 ms timer, no frame)
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    wait(500)
    actNow(() => m.show(false))
    wait(5000)
    actNow(() => m.show(true))
    wait(0)
    expect(m.button().getAttribute('data-state')).toBe('idle')
    expect(iconOf(m.button())).toBe(ICON_PATHS.note)
    // a second press while the first still says Copied keeps it for 1.2 s from the second
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    wait(1000)
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    wait(1199)
    expect(m.button().getAttribute('data-state')).toBe('copied')
    wait(1)
    expect(m.button().getAttribute('data-state')).toBe('idle')
    m.unmount()
  })

  it('a press the clipboard refuses (the permission denied): Could not copy (data-state failed), never Copied, its cross seen in --negative without a hover (review 1: the note stayed)', async () => {
    const m = mount(() => Promise.reject(new Error('NotAllowedError: Write permission denied.')))
    await acted(async () => {
      dom.click(m.button())
      await Promise.resolve()
    })
    expect(m.written).toHaveLength(1)
    expect(m.button().getAttribute('data-state')).toBe('failed')
    expect(m.button().getAttribute('title')).toBe('Could not copy')
    expect(iconOf(m.button())).toBe(ICON_PATHS.x)
    expect(heard()).toBe('Could not copy Kit demo')
    actNow(() => vi.advanceTimersByTime(1200 - 250))
    expect(m.button().getAttribute('data-state')).toBe('idle')
    expect(iconOf(m.button())).toBe(ICON_PATHS.note)
    m.unmount()
    // the cross's ink: the button's colour (the icon strokes currentColor), set after its hover rule so a hover keeps it
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const at = css.indexOf("\n.inst-btn[data-state='failed'] {\n  color: var(--negative);\n}")
    expect(at).toBeGreaterThan(css.indexOf('\n.inst-btn:hover {'))
  })
})

describe('a refused move of the view instant (InstrumentStatus; SCOPE C90, IK.md §10)', () => {
  let dom: Dom
  afterEach(() => {
    dom.uninstall()
    vi.useRealTimers()
  })
  /** The app's announce as a host view holds it (a probe beside the status item). */
  let say: (msg: string) => void = () => undefined
  function Host(): null {
    say = useApp().announce
    return null
  }
  /** Mounts the status item beside the host in the app's providers; `show(false)` unmounts the status item alone. */
  function mount(): { show: (status: boolean) => void; unmount: () => void } {
    vi.useFakeTimers()
    dom = installDom()
    const r = renderInto(dom)
    const show = (status: boolean): void =>
      r.render(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS },
          children: createElement(WorkspaceProvider, { children: [status ? createElement(InstrumentStatus, { key: 's' }) : null, createElement(Host, { key: 'h' })] }),
        }),
      )
    show(true)
    return { show, unmount: r.unmount }
  }
  /** What the app's live region says once its 250 ms debounce and the frame after it have passed. */
  const heard = (): string => {
    actNow(() => vi.advanceTimersByTime(250))
    actNow(() => dom.frame())
    return dom.container.children.find((c) => c.getAttribute('aria-live') === 'polite')?.textContent ?? ''
  }

  it('says DATE_RANGE_MESSAGE, never replaced by the words a writer announces in the same task, and the instant stays; an accepted move says nothing (review 1 of wave 4: the River, the dial, the Strands and the Pañcāṅga view each announced the refused instant)', () => {
    const m = mount()
    actNow(() => {
      expect(setInstant('tab-1', 2450000.5)).toBe(true)
    })
    expect(heard()).toBe('')
    // the span's end (excluded), a moment before its start, and no instant at all
    for (const out of [INSTANT_END, INSTANT_MIN - 1e-6, Number.NaN]) {
      actNow(() => {
        expect(setInstant('tab-1', out)).toBe(false)
        // a writer that ignores the return says its own words in the same task
        say('Instant 1800-01-31, where the mahādaśā begins')
      })
      expect(heard()).toBe(DATE_RANGE_MESSAGE)
      expect(tabBus('tab-1').instant).toBe(2450000.5)
    }
    // the span's start is in it: accepted, and the kit says nothing
    actNow(() => {
      expect(setInstant('tab-1', INSTANT_MIN)).toBe(true)
      say('Instant 1800-02-01')
    })
    expect(heard()).toBe('Instant 1800-02-01')
    m.unmount()
  })

  it('a status item unmounted hears no refusal, and a message it had not yet said is not said', () => {
    const m = mount()
    actNow(() => {
      expect(setInstant('tab-1', INSTANT_END)).toBe(false)
    })
    // unmounted in the task that refused, before its message went out
    m.show(false)
    actNow(() => say('Moved'))
    expect(heard()).toBe('Moved')
    actNow(() => {
      expect(setInstant('tab-1', INSTANT_END)).toBe(false)
      say('Moved again')
    })
    expect(heard()).toBe('Moved again')
    m.unmount()
  })
})

describe('the key-cap button (CapButton; IK.md §11)', () => {
  it('draws its key in the cap, hidden from a screen reader, and its action as its name and title; the key named only where given', () => {
    const noop = (): void => undefined
    expect(html(createElement(CapButton, { cap: '+', label: 'Zoom in', keys: '+', side: 'r', onClick: noop }))).toBe(
      '<button type="button" class="kcap-btn r" aria-label="Zoom in" aria-keyshortcuts="Plus" title="Zoom in"><kbd aria-hidden="true">+</kbd></button>',
    )
    // single-key shortcuts off: no key named; a cap of two characters is wide
    expect(html(createElement(CapButton, { cap: '⇧A', label: 'Last span', side: 'l', onClick: noop }))).toBe(
      '<button type="button" class="kcap-btn l wide" aria-label="Last span" title="Last span"><kbd aria-hidden="true">⇧A</kbd></button>',
    )
  })

  it('names the plus key `Plus` in aria-keyshortcuts (WAI-ARIA: `+` is its delimiter), whether the host passes `+` or `Plus`, so the River’s and the Strands’ Zoom in say one key (review 2 of wave 4: the River wrote `+`)', () => {
    const noop = (): void => undefined
    const shortcut = (keys: string): string | null => {
      const m = /aria-keyshortcuts="([^"]*)"/.exec(html(createElement(CapButton, { cap: '+', label: 'Zoom in', keys, side: 'r', onClick: noop })))
      return m ? m[1]! : null
    }
    expect([shortcut('+'), shortcut('Plus'), shortcut('Shift++'), shortcut('Shift+A'), shortcut('['), shortcut('-'), shortcut('+ Plus')]).toEqual(['Plus', 'Plus', 'Shift+Plus', 'Shift+A', '[', '-', 'Plus Plus'])
  })

  it('a cap that cannot act is aria-disabled, never disabled, and its press still reaches the host (which says why)', () => {
    const dom = installDom()
    try {
      const r = renderInto(dom)
      let pressed = 0
      actNow(() => r.render(createElement(CapButton, { cap: '−', label: 'Zoom out', keys: '-', side: 'l', disabled: true, onClick: () => pressed++ })))
      const b = dom.container.children[0]!
      expect(b.getAttribute('aria-disabled')).toBe('true')
      expect(b.hasAttribute('disabled')).toBe(false)
      actNow(() => dom.click(b))
      expect(pressed).toBe(1)
      r.unmount()
    } finally {
      dom.uninstall()
    }
  })

  it('instruments.css draws the one idiom: a 24 px hit area, the cap centred, a pair 2 px apart, the disabled cap muted with its ring, the ring on the cap', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const rule = (sel: string): string => {
      const at = css.indexOf(`\n${sel} {\n`)
      expect(at, sel).toBeGreaterThan(0)
      return css.slice(at + sel.length + 4, css.indexOf('\n}', at))
    }
    expect(rule('.kcap-btn')).toContain('width: 24px;\n  height: 24px;')
    expect(rule('.kcap-btn')).toContain('justify-content: center;')
    // 17 px caps centred in 24 px areas: 3.5 px of air each side; the second area 11 px back over the first, so 2 px between the caps
    expect(rule('.kcap-btn.r')).toContain('margin-left: -11px;')
    expect(rule(".kcap-btn[aria-disabled='true'] kbd")).toContain('background: transparent;')
    expect(rule(".kcap-btn[aria-disabled='true'] kbd")).not.toContain('box-shadow')
    expect(rule('.kcap-btn:focus-visible kbd')).toContain('outline: 2px solid var(--accent);')
    expect(rule(".kcap-btn:not([aria-disabled='true']):hover kbd")).toContain('background: var(--bg-hover);')
  })
})
