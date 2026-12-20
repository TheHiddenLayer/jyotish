/**
 * UT-13 T15, the readers (docs/spec/unknown-time.md UT-8.1, SCOPE ruling C149; U1 §10 "The chart's ayanāṃśa under an
 * unknown birth time"): under an unknown birth time the status bar's ayanāṃśa item, its "+n" list entry, the header's
 * ayanāṃśa chip (its full and its bare form) and the inspector's birth Pañcāṅga print the working moment's value. Where
 * the engine's `unknownTime.ayanamsaRange` prints two values at the arcsecond, each takes the shared Varies mark (`.vy`)
 * with a title naming the two, and is heard with `, varies with birth time`; where it prints one, or the time is known,
 * each is plain, as it was.
 * - Chennai 1974-08-23, unknown: 23°30′27″ to 23°30′28″ (the value passes 23°30′28″ at about 11:14:32 IST), marked.
 * - Chennai 1990-10-04, unknown: both ends print 23°43′54″, but a turn of the rate inside the day takes it to
 *   23°43′53″ (09:10 to 22:56 IST, noon included): marked by the turn alone.
 * - Chennai 1980-03-16 (the e2e chart's date), unknown: 23°34′41″ over the whole day, plain.
 * - Chennai 1974-08-23 at 06:00 IST, known: plain.
 * Before C149 every surface printed the noon value plain, so the two marked charts fail every marked case.
 */
import { resolve } from 'node:path'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { ChartResult } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { chartZone } from '../../src/renderer/src/model/time'
import { FakeElement, FakeNode, installDom, type Dom } from './instruments/kit/fixtures/fakeDom'
import { actNow, renderInto, type Rendered } from './instruments/kit/fixtures/render'
import { unknownInput, type FixturePlace } from '../unknown-time/helpers'

initEphemeris(resolve('resources/ephe'))

/** The §8.1 vectors' place: Chennai (13.08784° N, 80.27847° E), on India's clock. */
const CHENNAI: FixturePlace = { lat: 13.08784, lon: 80.27847, elevation: 6, tz: 'Asia/Kolkata' }

/** The mark's title (U1 §10), naming the two printed ends of the range. */
const TITLE = (lo: string, hi: string): string => `The birth time is unknown: this is the working chart’s value, and it changes with the birth time; over the birth date it is between ${lo} and ${hi}.`
const HEARD = ', varies with birth time'

interface Case {
  label: string
  /** The working moment's printed value. */
  value: string
  /** The mark's printed ends, or null where the value is plain. */
  range: readonly [string, string] | null
  chart: () => ChartResult
}

const charts = new Map<string, ChartResult>()
const CASES: readonly Case[] = [
  { label: 'Chennai 1974-08-23, unknown', value: '23°30′28″', range: ['23°30′27″', '23°30′28″'], chart: () => charts.get('1974')! },
  { label: 'Chennai 1990-10-04, unknown (a turn inside the day)', value: '23°43′53″', range: ['23°43′53″', '23°43′54″'], chart: () => charts.get('1990')! },
  { label: 'Chennai 1980-03-16, unknown', value: '23°34′41″', range: null, chart: () => charts.get('1980')! },
  { label: 'Chennai 1974-08-23 06:00 IST, known', value: '23°30′27″', range: null, chart: () => charts.get('known')! },
]

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let WorkspaceProvider: (p: { children: El }) => El
let StatusBar: (p: Record<string, unknown>) => El
let ChartHeader: (p: Record<string, unknown>) => El
let PanchangaBlock: (p: Record<string, unknown>) => El

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ WorkspaceProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/workspace' + '.tsx')) as { WorkspaceProvider: typeof WorkspaceProvider })
  ;({ StatusBar } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/StatusBar' + '.tsx')) as { StatusBar: typeof StatusBar })
  ;({ ChartHeader } = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/ChartHeader' + '.tsx')) as { ChartHeader: typeof ChartHeader })
  ;({ PanchangaBlock } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/PanchangaBlock' + '.tsx')) as { PanchangaBlock: typeof PanchangaBlock })
  const settings = mergeCalcSettings({})
  charts.set('1974', computeChart(unknownInput(CHENNAI, '1974-08-23'), settings))
  charts.set('1990', computeChart(unknownInput(CHENNAI, '1990-10-04'), settings))
  charts.set('1980', computeChart(unknownInput(CHENNAI, '1980-03-16'), settings))
  const known = unknownInput(CHENNAI, '1974-08-23', 'known time')
  charts.set('known', computeChart({ ...known, dateTime: { ...known.dateTime, hour: 6 }, timeKnown: true }, settings))
}, 60_000)

/** The text as seen: what a `.visually-hidden` element holds left out. */
function seen(n: FakeNode): string {
  if (n instanceof FakeElement && n.classList.contains('visually-hidden')) return ''
  return n instanceof FakeElement ? n.childNodes.map(seen).join('') : n.textContent
}

/** The text as heard: what an `aria-hidden` element holds left out. */
function heard(n: FakeNode): string {
  if (n instanceof FakeElement && n.getAttribute('aria-hidden') === 'true') return ''
  return n instanceof FakeElement ? n.childNodes.map(heard).join('') : n.textContent
}

const squash = (s: string): string => s.replace(/\s+/g, ' ').trim()

/** The Varies marks in or on `el`. */
const marks = (el: FakeElement): FakeElement[] => [...(el.classList.contains('vy') ? [el] : []), ...el.querySelectorAll('.vy')]

describe('the chart ayanāṃśa under an unknown birth time (UT-8.1, C149)', () => {
  let dom: Dom
  let view: Rendered
  afterEach(() => {
    view.unmount()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    dom.uninstall()
  })

  const providers = (children: El): El =>
    createElement(AppProvider, {
      api: {} as JyotishApi,
      mock: true,
      initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
      children: createElement(WorkspaceProvider, { children }),
    })

  /** Mounts the fake document; `room` is the status bar's width (each item as wide as its text at 6 px a character). */
  function mount(room: number, rowNeeds: (form: string) => number = () => 0): void {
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
    // a selector with a combinator (the header chips' observers and whole-pixel widths) matches nothing here: the fake
    // document parses compounds alone
    const ownAll = FakeElement.prototype.querySelectorAll
    vi.spyOn(FakeElement.prototype, 'querySelectorAll').mockImplementation(function (this: FakeElement, sel: string) {
      return sel.split(',').some((part) => /[\s>]/.test(part.trim())) ? [] : ownAll.call(this, sel)
    })
    const own = FakeElement.prototype.setAttribute
    vi.spyOn(FakeElement.prototype, 'setAttribute').mockImplementation(function (this: FakeElement, k: string, v: unknown) {
      own.call(this, k, v)
      const cls = String(v).split(' ')
      if (k === 'class' && cls.includes('status-bar')) this.clientWidth = room
      if (k === 'data-st' && this.box === null) this.box = Object.defineProperty({ x: 0, y: 0, width: 0, height: 16 }, 'width', { get: () => this.textContent.length * 6 })
      // the identity row: 1000 px, its content as wide as its form needs
      if (k === 'class' && cls.includes('idrow') && !Object.prototype.hasOwnProperty.call(this, 'clientLeft'))
        Object.defineProperties(this, {
          clientLeft: { value: 0 },
          clientWidth: { value: 1000 },
          scrollWidth: { get: () => Math.max(1000, rowNeeds(['stacked', 'bare', 'terse', 'lean', 'brief', 'tight', 'folded', 'compact'].find((f) => this.className.split(' ').includes(f)) ?? 'full')) },
        })
    })
    dom.styleOf((e): Record<string, string> => (e.classList.contains('status-bar') || e.classList.contains('idrow') ? { paddingLeft: '0px', paddingRight: '0px' } : {}))
    view = renderInto(dom)
  }

  const bar = (chart: ChartResult): El =>
    providers(
      createElement(StatusBar, {
        chart,
        opening: false,
        save: null,
        profile: 'Default calculation',
        // the header restates the ayanāṃśa: in a bar too narrow for it, it gives way first
        restated: { profile: false, ayanamsa: true },
        vault: null,
        info: null,
        todayAt: null,
      }),
    )

  const header = (chart: ChartResult): El =>
    providers(
      createElement(ChartHeader, {
        chart,
        profile: 'Default calculation',
        profileShort: 'Default',
        onEdit: () => undefined,
        onSettings: () => undefined,
        onShortcuts: () => undefined,
        onHelp: () => undefined,
      }),
    )

  for (const c of CASES) {
    const marked = c.range !== null
    describe(`${c.label}: ${marked ? 'marked' : 'plain'}`, () => {
      it(`the status bar's item ${marked ? 'is marked, titled with the two values and heard as varying' : 'is plain'}`, () => {
        mount(2000)
        view.render(bar(c.chart()))
        const item = dom.container.querySelector('[data-st="ayanamsa"]')
        if (!item) throw new Error('no ayanāṃśa item')
        expect(item.classList.contains('st-out')).toBe(false)
        expect(squash(seen(item))).toBe(`Ayanāṃśa Lahiri ${c.value} true`)
        const m = marks(item)
        if (c.range) {
          expect(m.map((e) => [squash(seen(e)), e.getAttribute('title')])).toEqual([[c.value, TITLE(...c.range)]])
          expect(squash(heard(item))).toMatch(new RegExp(`^Ayanāṃśa Lahiri \\d+ degrees \\d+ minutes \\d+ seconds true${HEARD}$`))
        } else {
          expect(m).toEqual([])
          expect(heard(item)).not.toContain('varies')
        }
      })

      it(`its "+n" list entry ${marked ? 'is marked and heard as varying' : 'is plain'}`, () => {
        mount(0)
        view.render(bar(c.chart()))
        const item = dom.container.querySelector('[data-st="ayanamsa"]')
        expect(item?.classList.contains('st-out')).toBe(true)
        const more = dom.container.querySelector('.st-more')
        if (!more) throw new Error('no "+n" button')
        actNow(() => dom.click(more))
        const entry = (dom.container.querySelectorAll('li') as FakeElement[]).find((li) => seen(li).startsWith('Ayanāṃśa'))
        if (!entry) throw new Error('no ayanāṃśa entry in the "+n" list')
        expect(squash(seen(entry))).toBe(`Ayanāṃśa Lahiri ${c.value} true`)
        const m = marks(entry)
        if (c.range) {
          expect(m.map((e) => [squash(seen(e)), e.getAttribute('title')])).toEqual([[c.value, TITLE(...c.range)]])
          expect(squash(heard(entry))).toMatch(new RegExp(`seconds true${HEARD}$`))
        } else {
          expect(m).toEqual([])
          expect(heard(entry)).not.toContain('varies')
        }
      })

      it(`the header chip, in its full form, ${marked ? 'is marked and heard as varying, its tooltip naming the two values' : 'is plain'}`, () => {
        mount(2000)
        view.render(header(c.chart()))
        expect(dom.container.querySelector('.idrow')?.className.split(' ')).not.toContain('bare')
        const chip = dom.container.querySelector('.ayan')
        if (!chip) throw new Error('no ayanāṃśa chip')
        expect(squash(seen(chip))).toBe(`Lahiri ${c.value}`)
        const m = marks(chip)
        if (c.range) {
          expect(m.map((e) => [squash(seen(e)), e.getAttribute('title'), e.classList.contains('visually-hidden')])).toEqual([[c.value, TITLE(...c.range), false]])
          expect(chip.getAttribute('title')).toBe(`Ayanāṃśa, true (with nutation). ${TITLE(...c.range)}`)
          expect(squash(heard(chip))).toMatch(new RegExp(`^Lahiri \\d+ degrees \\d+ minutes \\d+ seconds${HEARD}$`))
        } else {
          expect(m).toEqual([])
          expect(chip.getAttribute('title')).toBe('Ayanāṃśa, true (with nutation)')
          expect(heard(chip)).not.toContain('varies')
        }
      })

      it(`the header chip, in a bare row (its value in the tooltip), ${marked ? 'keeps the mark in what is heard and in its tooltip' : 'is plain'}`, () => {
        // every form wider than `bare` overflows the row
        mount(2000, (form) => (['full', 'compact', 'folded', 'tight', 'brief', 'lean', 'terse'].includes(form) ? 1100 : 900))
        view.render(header(c.chart()))
        expect(dom.container.querySelector('.idrow')?.className.split(' ')).toContain('bare')
        const chip = dom.container.querySelector('.ayan')
        if (!chip) throw new Error('no ayanāṃśa chip')
        expect(squash(seen(chip))).toBe('Lahiri')
        const m = marks(chip)
        if (c.range) {
          expect(m.map((e) => [e.getAttribute('title'), e.classList.contains('visually-hidden')])).toEqual([[TITLE(...c.range), true]])
          expect(chip.getAttribute('title')).toBe(`Ayanāṃśa Lahiri ${c.value}, true (with nutation). ${TITLE(...c.range)}`)
          expect(squash(heard(chip))).toMatch(new RegExp(`^Lahiri \\d+ degrees \\d+ minutes \\d+ seconds${HEARD}$`))
        } else {
          expect(m).toEqual([])
          expect(chip.getAttribute('title')).toBe(`Ayanāṃśa Lahiri ${c.value}, true (with nutation)`)
          expect(heard(chip)).not.toContain('varies')
        }
      })

      it(`the inspector's birth Pañcāṅga ${marked ? 'marks its Ayanāṃśa value' : 'leaves its Ayanāṃśa value plain'}`, () => {
        mount(2000)
        const chart = c.chart()
        view.render(providers(createElement(PanchangaBlock, { chart, zone: chartZone(chart.input, chart.time) })))
        const dt = (dom.container.querySelectorAll('dt') as FakeElement[]).find((e) => seen(e).trim() === 'Ayanāṃśa')
        const dd = dt?.nextSibling
        if (!(dd instanceof FakeElement) || dd.localName !== 'dd') throw new Error('no Ayanāṃśa row')
        expect(squash(seen(dd))).toMatch(new RegExp(`^Lahiri ${c.value}`))
        const m = marks(dd)
        if (c.range) {
          expect(m.map((e) => [squash(seen(e)), e.getAttribute('title')])).toEqual([[c.value, TITLE(...c.range)]])
          // U1 C149: the Varies words follow the Facts item `true`, outside the dotted mark
          expect(squash(heard(dd))).toMatch(new RegExp(`^Lahiri \\d+ degrees \\d+ minutes \\d+ seconds true${HEARD}$`))
        } else {
          expect(m).toEqual([])
          expect(heard(dd)).not.toContain('varies')
        }
      })
    })
  }
})
