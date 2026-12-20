/**
 * The Transit view's SAV strip (views/Transits.tsx `SavStrip`; detail-QA round 1, transits-45 and -46): its accessible
 * name gives the total in the Numerals setting's digits, as its cells do (display §4.4: every spoken text); and on an
 * unknown-time chart a marked cell's own title says what its mark says, `varies with birth time` where the engine
 * lists the sign, `may change with the birth time` only where it judges the record as a whole (model/ashtakavarga
 * `AV_WHOLE_SR`), as the gocara table words them.
 */
import { resolve } from 'node:path'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartInput, ChartResult, DisplaySettings } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { savStrip } from '../../src/renderer/src/model/gochara'

type El = ReactElement
let SavStrip: (p: { cells: ReturnType<typeof savStrip>; natal: ChartResult }) => El
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El

/** Chennai as the gazetteer gives it, the place of the probe's chart (24 August 1987, time unknown). */
const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
let unknown: ChartResult

beforeAll(async () => {
  initEphemeris(resolve('resources/ephe'))
  unknown = computeChart({ name: 'x', dateTime: { year: 1987, month: 8, day: 24, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))
  ;({ SavStrip } = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Transits' + '.tsx')) as { SavStrip: typeof SavStrip })
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
}, 60_000)

const render = (natal: ChartResult, numerals: DisplaySettings['format']['numerals'] = 'latin'): string =>
  renderToStaticMarkup(
    createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals } } }, children: createElement(SavStrip, { cells: savStrip(natal, null), natal }) }),
  )
const unescape = (x: string): string => x.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
/** Per sign cell: its own title, and its mark's title and spoken words (null where unmarked). */
const cellsOf = (h: string): { title: string; mark: string | null; sr: string | null }[] =>
  h
    .split('<div role="cell" class="sav-c"')
    .slice(1)
    .map((c) => ({
      title: unescape(/^ title="([^"]*)"/.exec(c)?.[1] ?? ''),
      mark: /<span class="vy" title="([^"]*)"/.exec(c)?.[1] ?? null,
      sr: /<span class="visually-hidden sr-text">(.*?)<\/span><\/span>/.exec(c)?.[1]?.replace(/<[^>]+>/g, '') ?? null,
    }))

describe('the Transit view’s SAV strip', () => {
  it('names the total in the Numerals setting’s digits, as its cells write it', () => {
    const name = (h: string): string => /<div class="sav" role="table" aria-label="([^"]*)"/.exec(h)?.[1] ?? ''
    const total = unknown.ashtakavarga.sav.reduce((a, v) => a + v, 0)
    expect(total).toBe(337)
    expect(name(render(unknown))).toMatch(/^Natal SAV by sign, total 337, /)
    const deva = render(unknown, 'devanagari')
    expect(name(deva)).toMatch(/^Natal SAV by sign, total ३३७, /)
    expect(name(deva)).not.toMatch(/[0-9]/)
    expect(deva).toContain('<b class="v num">३३७</b>')
  })

  it('titles a marked cell with its mark’s claim: `varies with birth time` for a listed sign, `may change` only for the whole record', () => {
    // every sign is listed on this chart (the probe's `data-varies=1` on all twelve)
    const listed = (unknown.indeterminate ?? []).filter((k) => k.startsWith('ashtakavarga.sav.'))
    expect(listed).toHaveLength(12)
    const cells = cellsOf(render(unknown))
    expect(cells).toHaveLength(12)
    for (const c of cells) {
      expect(c.mark, c.title).toMatch(/ changes within the birth day \(the unknown birth time\)\.$/)
      expect(c.sr, c.title).toBe(', varies with birth time')
      expect(c.title, c.title).toMatch(/^\S+: SAV \d+, varies with birth time$/)
    }
    // the record judged only as a whole: the cell's title, its mark's and its spoken words all say `may change`
    const whole = { ...unknown, indeterminate: [...(unknown.indeterminate ?? []).filter((k) => !k.startsWith('ashtakavarga.')), 'ashtakavarga'] }
    for (const c of cellsOf(render(whole))) {
      expect(c.mark, c.title).toMatch(/ may change within the birth day: the engine judges the aṣṭakavarga for the day as a whole, not sign by sign\.$/)
      expect(c.sr, c.title).toBe(', may change with the birth time')
      expect(c.title, c.title).toMatch(/^\S+: SAV \d+, may change with the birth time$/)
    }
  })
})
