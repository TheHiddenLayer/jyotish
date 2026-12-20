/**
 * The page checks (IK.md §7; ui/domAudit.ts) on a drawn `<svg>` of the fake document: the rendered advance against the
 * layout's (0.25 px), tabular figures on a text with a digit, no text rendered under 10 px, no `font` shorthand, no
 * ellipsis, and every pointer target 24 × 24 px or spaced as WCAG 2.5.8's exception allows (a 24 px circle centred on a
 * smaller target meets no other target and no other undersized target's circle). The card around the drawing, as
 * InstrumentCard and RuleLine render it: no ellipsis (written, or shown by `text-overflow`), no HTML text under 10 px,
 * no box that draws text cut, read on the box whose text may lie in inline children (the rule line's `.inst-rl-what`
 * narrower than its rung); the visually hidden spoken list is not drawn and is checked for the ellipsis only. The
 * e2e's T-AUDIT reads the kit's chrome outside the card (the instant chip, the trial chip, the status item, as they
 * render) by the same rules (test/e2e/lib/instruments.mjs `pageTextProblems`, which runs in the page), and reads the
 * card the same way. A drawn `+N` after a figure on its line, in the card's HTML or the drawing, is named (SCOPE C86).
 */
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createElement, type ReactElement, type ReactNode } from 'react'
import type { JyotishApi } from '@shared/api'
import type { ChartResult } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { pruneTabs, setInstant, setTrialOffset } from '../../../../src/renderer/src/instruments/kit/bus'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'
import { SVG_NS, installDom, type Dom, type FakeElement } from './fixtures/fakeDom'
import { renderInto, type Rendered } from './fixtures/render'

initEphemeris(resolve('resources/ephe'))

const HTML_NS = 'http://www.w3.org/1999/xhtml'

interface TargetBox {
  key: string
  x0: number
  y0: number
  x1: number
  y1: number
}
type El = ReactElement
let domAudit: (svg: unknown, card?: unknown) => string[]
let targetProblems: (targets: readonly TargetBox[]) => string[]
let pageTextProblems: (selectors: readonly string[]) => string[]
let KIT_CHROME: readonly string[]
let InstrumentCard: (p: Record<string, unknown>) => El
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let InstrumentHeaderChips: (p: { tabId: string | null }) => El | null
let InstantChip: (p: { chart: ChartResult; tabId: string }) => El | null
beforeAll(async () => {
  ;({ pageTextProblems, KIT_CHROME } = (await import(/* @vite-ignore */ '../../../e2e/lib/instruments' + '.mjs')) as { pageTextProblems: typeof pageTextProblems; KIT_CHROME: typeof KIT_CHROME })
  ;({ domAudit, targetProblems } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/domAudit' + '.ts')) as { domAudit: typeof domAudit; targetProblems: typeof targetProblems })
  ;({ InstrumentCard } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { InstrumentCard: typeof InstrumentCard })
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ InstrumentHeaderChips } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentHeaderChips' + '.tsx')) as { InstrumentHeaderChips: typeof InstrumentHeaderChips })
  ;({ InstantChip } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstantChip' + '.tsx')) as { InstantChip: typeof InstantChip })
}, 60_000)

const box = (key: string, x0: number, y0: number, w: number, h: number): TargetBox => ({ key, x0, y0, x1: x0 + w, y1: y0 + h })

describe('target size (WCAG 2.5.8)', () => {
  it('24 × 24 or more passes wherever it stands', () => {
    expect(targetProblems([box('a', 0, 0, 24, 24), box('b', 24, 0, 30, 24)])).toEqual([])
  })

  it('a smaller target passes by the spacing exception: its 24 px circle meets no other target', () => {
    // a 10 × 10 target centred at (17, 17): its circle reaches 12 px; the next target starts 12 px right of the centre
    expect(targetProblems([box('small', 12, 12, 10, 10), box('big', 29, 0, 24, 24)])).toEqual([])
  })

  it('fails where the circle meets another target', () => {
    const p = targetProblems([box('small', 12, 12, 10, 10), box('big', 28.9, 0, 24, 24)])
    expect(p).toEqual(['target: small is 10.0 × 10.0 px (≥ 24) and its 24 px circle meets big'])
  })

  it('two undersized targets pass with their centres 24 px apart, fail nearer (their circles meet)', () => {
    expect(targetProblems([box('a', 0, 0, 8, 8), box('b', 24, 0, 8, 8)])).toEqual([])
    const p = targetProblems([box('a', 0, 0, 8, 8), box('b', 23.5, 0, 8, 8)])
    expect(p).toHaveLength(2)
    expect(p[0]).toContain('a is 8.0 × 8.0 px')
    expect(p[1]).toContain('b is 8.0 × 8.0 px')
  })
})

describe('domAudit on a drawn svg', () => {
  let dom: Dom
  beforeEach(() => {
    dom = installDom()
  })
  afterEach(() => {
    dom.uninstall()
  })

  const el = (tag: string, attrs: Record<string, string>, parent: FakeElement, text?: string): FakeElement => {
    const e = dom.document.createElementNS(SVG_NS, tag)
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
    if (text !== undefined) e.textContent = text
    parent.appendChild(e)
    return e
  }

  it('passes a drawing as the kit draws it; names each page problem', () => {
    const svg = el('svg', { class: 'inst-svg', width: '200', height: '100' }, dom.container)
    const ok = el('text', { 'data-w': String(testTextWidth('Sa 12°', 10, 400)), style: 'font-size:10px;font-weight:400' }, svg, 'Sa 12°')
    el('rect', { 'data-hit': 'Sa', x: '0', y: '0', width: '24', height: '24' }, svg)
    // the style attribute alone does not set the inline size the fake reads: set it as React does
    ok.style.fontSize = '10px'
    expect(domAudit(svg)).toEqual([])
    const wide = el('text', { 'data-w': '10' }, svg, 'Ju 3°')
    wide.style.fontSize = '9px'
    el('g', { style: 'font: 10px Inter' }, svg)
    el('rect', { 'data-hit': 'tiny', x: '20', y: '0', width: '10', height: '10' }, svg)
    dom.styleOf((e): Record<string, string> => (e === wide ? { fontVariantNumeric: 'normal' } : {}))
    const p = domAudit(svg)
    expect(p).toEqual([
      `advance: “Ju 3°” renders ${testTextWidth('Ju 3°', 9, 400).toFixed(2)} px, laid out at 10.00 px`,
      'tnum: “Ju 3°” is not set in tabular figures',
      'small: “Ju 3°” renders at 9px',
      'font shorthand on <g>',
      'target: tiny is 10.0 × 10.0 px (≥ 24) and its 24 px circle meets Sa',
    ])
  })

  it('no ellipsis in the drawing: a text or a title written with U+2026 fails', () => {
    const svg = el('svg', { class: 'inst-svg', width: '200', height: '100' }, dom.container)
    const t = el('text', { 'data-w': String(testTextWidth('Mahādaśā', 10, 400)) }, svg, 'Mahādaśā')
    t.style.fontSize = '10px'
    expect(domAudit(svg)).toEqual([])
    const cut = el('text', { 'data-w': String(testTextWidth('Antard…', 10, 400)) }, svg, 'Antard…')
    cut.style.fontSize = '10px'
    el('title', {}, el('rect', { x: '0', y: '0', width: '30', height: '30' }, svg), 'Ve 12°… Sa')
    expect(domAudit(svg)).toEqual(['ellipsis: “Antard…” is written with an ellipsis', 'ellipsis: “Ve 12°… Sa” is written with an ellipsis'])
  })

  describe('the card around the drawing, as InstrumentCard and RuleLine render it', () => {
    const html = (tag: string, attrs: Record<string, string>, parent: FakeElement, text?: string): FakeElement => {
      const e = dom.document.createElementNS(HTML_NS, tag)
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
      if (text !== undefined) e.textContent = text
      parent.appendChild(e)
      return e
    }
    let r: Rendered | null = null
    afterEach(() => {
      r?.unmount()
      r = null
    })
    const RULE = 'Rule · Kit primitives · INSTRUMENTS §1.3'
    /**
     * The kit demo's card rendered (React's client renderer on the fake document): the title row with a note, the
     * drawing (an `<svg class="inst-svg">`), the spoken list and the rule line, whose `.inst-rl-what` clips (instruments.css:
     * `overflow: hidden`) the inline spans its rung is written in.
     */
    function card(): { card: FakeElement; svg: FakeElement; note: FakeElement; what: FakeElement; item: FakeElement } {
      r = renderInto(dom)
      r.render(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS },
          children: createElement(InstrumentCard, {
            id: 'demo',
            surface: 'test',
            title: 'Kit demo',
            note: 'Moon over the day',
            spoken: ['Wheel: 9 grahas'],
            rule: { what: 'Kit primitives', source: 'INSTRUMENTS §1.3', checks: [] },
            minW: 200,
            children: createElement('svg', { className: 'inst-svg', width: 200, height: 100 }),
          }),
        }),
      )
      const q = (sel: string): FakeElement => dom.container.querySelector(sel)!
      return { card: q('[data-inst="demo"]'), svg: q('svg.inst-svg'), note: q('.inst-note'), what: q('.inst-rl-what'), item: q('.inst-spoken').children[0]! }
    }

    it('passes a card as the kit renders it; its rule line draws the whole rule in inline spans, none its own text', () => {
      const c = card()
      expect(c.svg.namespaceURI).toBe(SVG_NS)
      // the clipping box holds no text of its own: the rung is in the aria-hidden span's children
      expect(c.what.childNodes.every((n) => n.nodeType === 1)).toBe(true)
      expect(c.what.children[0]!.textContent).toBe(RULE)
      expect(domAudit(c.svg, c.card)).toEqual([])
    })

    it('the rule line narrower than its rung is cut, read on its box (its text is in inline spans)', () => {
      const c = card()
      // instruments.css sets `.inst-rl-what` to `overflow: hidden; text-overflow: clip`: 120 px of rung in 100 px
      dom.styleOf((e): Record<string, string> => (e === c.what ? { overflowX: 'hidden', textOverflow: 'clip' } : {}))
      expect(domAudit(c.svg, c.card)).toEqual([])
      c.what.scrollWidth = 120
      c.what.clientWidth = 100
      const want = [`clipped: “${RULE}” is cut by its box (120 px of text in 100 px)`]
      expect(domAudit(c.svg, c.card)).toEqual(want)
      // the e2e reads the card by the same rules
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual(want)
    })

    it('fails an HTML text under 10 px, a text cut by its box, and an ellipsis written or shown', () => {
      const c = card()
      c.what.scrollWidth = 120
      c.what.clientWidth = 100
      c.note.scrollWidth = 130
      c.note.clientWidth = 100
      dom.styleOf((e): Record<string, string> => (e === c.note ? { fontSize: '9px', overflowX: 'hidden', textOverflow: 'ellipsis' } : e === c.what ? { overflowX: 'hidden' } : {}))
      html('p', { class: 'inst-withheld' }, c.card, 'Instrument withheld…')
      const want = [
        'small: “Moon over the day” renders at 9px',
        'ellipsis: “Moon over the day” is cut with text-overflow: ellipsis',
        'clipped: “Moon over the day” is cut by its box (130 px of text in 100 px)',
        `clipped: “${RULE}” is cut by its box (120 px of text in 100 px)`,
        'ellipsis: “Instrument withheld…” is written with an ellipsis',
      ]
      expect(domAudit(c.svg, c.card)).toEqual(want)
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual(want)
    })

    it('a text that overflows a box that shows its overflow is not cut; the drawing is checked by its own rules', () => {
      const c = card()
      c.note.scrollWidth = 130
      c.note.clientWidth = 100
      // a text in the drawing with no data-w is the drawing's (its overlay), never read as card HTML
      el('text', {}, c.svg, 'small')
      dom.styleOf((e): Record<string, string> => (e.namespaceURI === SVG_NS ? { fontSize: '8px' } : {}))
      expect(domAudit(c.svg, c.card)).toEqual([])
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual([])
    })

    it('the visually hidden spoken list is not drawn: not checked for size or cut, but never written with an ellipsis', () => {
      const c = card()
      c.item.scrollWidth = 1000
      c.item.clientWidth = 1
      dom.styleOf((e): Record<string, string> => (e === c.item ? { fontSize: '1px', overflowX: 'hidden' } : {}))
      expect(domAudit(c.svg, c.card)).toEqual([])
      c.item.textContent = 'Wheel: 9 grahas…'
      expect(domAudit(c.svg, c.card)).toEqual(['ellipsis: “Wheel: 9 grahas…” is written with an ellipsis'])
    })

    it('a box that scrolls its drawing holds a `[hidden]` description: its words are not drawn, so not read as cut (S15)', () => {
      const c = card()
      const body = c.svg.parentNode as FakeElement
      html('p', { hidden: '', id: 'desc' }, body, 'The dial: 9 grahas on the day')
      body.scrollHeight = 900
      body.clientHeight = 600
      dom.styleOf((e): Record<string, string> => (e === body ? { overflowY: 'auto' } : {}))
      expect(domAudit(c.svg, c.card)).toEqual([])
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual([])
      // the same words not hidden are drawn, and cut by the scrolling box
      body.children.find((e) => e.getAttribute('id') === 'desc')!.removeAttribute('hidden')
      const want = ['clipped: “The dial: 9 grahas on the day” is cut by its box below (900 px of text in 600 px)']
      expect(domAudit(c.svg, c.card)).toEqual(want)
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual(want)
    })

    it('a drawn +N after a figure on its line is named, in the card’s HTML and in the drawing (SCOPE C86)', () => {
      const c = card()
      const said = (plus: string, before: string): string => `plus: “${plus}” follows “${before}” on its line, read as an addend (end the rung in a word, or N not drawn; SCOPE C86)`
      // the note's words, then `+1` in an element of its own 6 px on (10 px type: 2 em is 20 px)
      c.note.textContent = '3 ⇄ 12'
      c.note.box = { x: 0, y: 0, width: 36, height: 12 }
      const plus = html('span', {}, c.note.parentNode as FakeElement, '+1')
      plus.box = { x: 42, y: 0, width: 12, height: 12 }
      expect(domAudit(c.svg, c.card)).toEqual([said('+1', '3 ⇄ 12')])
      // a rung that ends in a word passes
      c.note.textContent = 'lead there'
      expect(domAudit(c.svg, c.card)).toEqual([])
      // a `+N` that is not drawn (visually hidden, or with no box) is not read
      c.note.textContent = '3 ⇄ 12'
      plus.setAttribute('class', 'visually-hidden')
      expect(domAudit(c.svg, c.card)).toEqual([])
      plus.removeAttribute('class')
      plus.box = null
      expect(domAudit(c.svg, c.card)).toEqual([])
      // in the drawing: a `<text>` read at its box, its `<title>` not drawn
      const t = el('text', {}, c.svg, '12 · +1')
      expect(domAudit(c.svg, c.card)).toEqual([])
      t.box = { x: 0, y: 40, width: 42, height: 12 }
      expect(domAudit(c.svg, c.card)).toEqual([said('+1', '12')])
      t.textContent = 'all 12 bhāvas lead there · +1'
      el('title', {}, t, 'Not drawn for want of room: 7')
      expect(domAudit(c.svg, c.card)).toEqual([])
    })

    it('a cut box’s words are what it draws: the rule line’s visually hidden whole rule is left out of them', () => {
      const c = card()
      const r2 = c.what.children[1]!
      expect(r2.getAttribute('class')).toBe('visually-hidden sr-text')
      expect(r2.textContent).toBe(RULE)
      c.what.scrollWidth = 101
      c.what.clientWidth = 100
      dom.styleOf((e): Record<string, string> => (e === c.what ? { overflowX: 'hidden' } : {}))
      // once, not twice: the hidden copy is spoken, not drawn
      expect(domAudit(c.svg, c.card)).toEqual([`clipped: “${RULE}” is cut by its box (101 px of text in 100 px)`])
    })

    it('a text cut below by its box is cut too (a line wrapped past a box of fixed height); one that shows its overflow down is not', () => {
      const c = card()
      c.note.scrollHeight = 32
      c.note.clientHeight = 16
      // its overflow shown: the words are drawn, so nothing is cut
      expect(domAudit(c.svg, c.card)).toEqual([])
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual([])
      dom.styleOf((e): Record<string, string> => (e === c.note ? { overflowY: 'hidden' } : {}))
      const want = ['clipped: “Moon over the day” is cut by its box below (32 px of text in 16 px)']
      expect(domAudit(c.svg, c.card)).toEqual(want)
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual(want)
      // at the bound it fits; cut both ways it is named both ways
      c.note.scrollHeight = 16
      expect(domAudit(c.svg, c.card)).toEqual([])
      c.note.scrollHeight = 17
      c.note.scrollWidth = 130
      c.note.clientWidth = 100
      dom.styleOf((e): Record<string, string> => (e === c.note ? { overflowX: 'hidden', overflowY: 'clip' } : {}))
      const both = ['clipped: “Moon over the day” is cut by its box (130 px of text in 100 px)', 'clipped: “Moon over the day” is cut by its box below (17 px of text in 16 px)']
      expect(domAudit(c.svg, c.card)).toEqual(both)
      expect(pageTextProblems(['[data-inst="demo"]'])).toEqual(both)
    })
  })
})

describe("the kit's chrome outside the card (the e2e's T-AUDIT, pageTextProblems)", () => {
  let dom: Dom
  let r: Rendered | null = null
  beforeEach(() => {
    dom = installDom()
  })
  afterEach(() => {
    r?.unmount()
    r = null
    pruneTabs([])
    dom.uninstall()
  })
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
  /**
   * The instant chip and the trial chip rendered in the app's provider (React's client renderer); the status item as
   * InstrumentStatus writes it (it needs an open chart tab in the workspace): its icon, then its words in a span.
   */
  function chrome(): { when: FakeElement; trial: FakeElement; status: FakeElement; words: FakeElement } {
    setInstant('tab-1', 2461480.5)
    setTrialOffset('tab-1', 252_000)
    r = renderInto(dom)
    r.render(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: mergeCalcSettings({}), display: DEFAULT_DISPLAY_SETTINGS },
        children: [createElement(InstantChip, { key: 'i', chart, tabId: 'tab-1' }), createElement(InstrumentHeaderChips, { key: 't', tabId: 'tab-1' })],
      }),
    )
    const status = dom.document.createElementNS(HTML_NS, 'span')
    status.setAttribute('data-st', 'instrument')
    status.setAttribute('class', 'st inst-status')
    const ico = dom.document.createElementNS(SVG_NS, 'svg')
    ico.setAttribute('class', 'ico')
    status.appendChild(ico)
    const words = dom.document.createElementNS(HTML_NS, 'span')
    words.textContent = 'Trial +4:12 · not the recorded time'
    status.appendChild(words)
    dom.container.appendChild(status)
    const q = (sel: string): FakeElement => dom.container.querySelector(sel)!
    return { when: q('.inst-instant').children[0]!, trial: q('.inst-trial'), status, words }
  }

  it('the instant chip, the trial chip and the status item: none under 10 px, none with an ellipsis, none cut', () => {
    expect(KIT_CHROME).toEqual(['.inst-instant', '.inst-trial', '.inst-status'])
    const c = chrome()
    expect(c.when.textContent).toBe('at 2027-03-16 05:30')
    // the trial chip draws its words in children (its own text is the space between them)
    expect(c.trial.textContent).toBe('Trial +4:12')
    // a text outside the kit's chrome is not the kit's to check
    const other = dom.document.createElementNS(HTML_NS, 'span')
    other.setAttribute('class', 'other')
    other.textContent = 'elsewhere…'
    dom.container.appendChild(other)
    expect(pageTextProblems(KIT_CHROME)).toEqual([])
    dom.styleOf((e): Record<string, string> => (e === c.when ? { fontSize: '9.5px' } : e === c.status ? { overflowX: 'hidden', textOverflow: 'ellipsis' } : {}))
    // the status item cut, though its words are in a child span
    c.status.scrollWidth = 240
    c.status.clientWidth = 200
    c.trial.querySelector('b')!.textContent = '+4:1…'
    expect(pageTextProblems(KIT_CHROME)).toEqual([
      'small: “at 2027-03-16 05:30” renders at 9.5px',
      'ellipsis: “+4:1…” is written with an ellipsis',
      'ellipsis: “Trial +4:12 · not the recorded time” is cut with text-overflow: ellipsis',
      'clipped: “Trial +4:12 · not the recorded time” is cut by its box (240 px of text in 200 px)',
    ])
  })

  it('the trial chip cut by its box is found, though it holds no text of its own', () => {
    const c = chrome()
    dom.styleOf((e): Record<string, string> => (e === c.trial ? { overflowX: 'hidden' } : {}))
    c.trial.scrollWidth = 80
    c.trial.clientWidth = 64
    expect(pageTextProblems(KIT_CHROME)).toEqual(['clipped: “Trial +4:12” is cut by its box (80 px of text in 64 px)'])
  })

  it('the status item cut below by its box is found (its words wrapped under a bar of one line)', () => {
    const c = chrome()
    dom.styleOf((e): Record<string, string> => (e === c.status ? { overflowY: 'hidden' } : {}))
    c.status.scrollHeight = 36
    c.status.clientHeight = 18
    expect(pageTextProblems(KIT_CHROME)).toEqual(['clipped: “Trial +4:12 · not the recorded time” is cut by its box below (36 px of text in 18 px)'])
  })
})
