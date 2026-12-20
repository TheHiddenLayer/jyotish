/**
 * The intake's Indian historical clocks (views/BirthForm `HistoricalChoices`; astro-core §4.5, SCOPE C87, C123): the War
 * time choice carries tzdb's own doubt about its dates as its title and as its accessible description, both exactly
 * `Dates from tzdb, which calls its only source for 1941–1945 dubious` (U+2013 in 1941–1945); the Madras time choice
 * carries its use and source the same way, both exactly `The railway and telegraph clock across India, 1870–1905; dates
 * from tzdb` (U+2013 in 1870–1905); no other choice carries either. The setting's help names the clocks C87 and C123
 * offer, each with its period and place, as §4.5's table does.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { HistoricalOffsetAlternative } from '@shared/types'
import { indiaClocksOffered } from '@shared/constants'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/time'

type El = ReactElement
const STATE = '../../src/renderer/src/state' + '.tsx'
const FORM = '../../src/renderer/src/views/BirthForm' + '.tsx'

const WAR_TITLE = 'Dates from tzdb, which calls its only source for 1941–1945 dubious'
const MADRAS_TITLE = 'The railway and telegraph clock across India, 1870–1905; dates from tzdb'
/** Kolkata, the gazetteer's point (GeoNames 1275004), as astro-core §4.5's vectors place it. */
const KOLKATA = { lat: 22.56263, lon: 88.36304 }

let html: (list: readonly HistoricalOffsetAlternative[]) => string

beforeAll(async () => {
  const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
  const { HistoricalChoices } = (await import(/* @vite-ignore */ FORM)) as { HistoricalChoices: (p: { list: readonly HistoricalOffsetAlternative[]; onFixed: () => void }) => El }
  html = (list) =>
    renderToStaticMarkup(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
        children: createElement(HistoricalChoices, { list, onFixed: () => undefined }),
      }),
    )
}, 60_000)

/** Each choice button's label and its title and aria-description attributes (null where absent). */
function choices(markup: string): { label: string; title: string | null; description: string | null }[] {
  return [...markup.matchAll(/<button\b([^>]*)><strong>([^<]*)<\/strong>/g)].map(([, attrs, label]) => ({
    label: label!,
    title: /\btitle="([^"]*)"/.exec(attrs!)?.[1] ?? null,
    description: /\baria-description="([^"]*)"/.exec(attrs!)?.[1] ?? null,
  }))
}

describe('the Indian historical clocks (astro-core §4.5, C87, C123)', () => {
  it('War time carries tzdb’s doubt as its title and its accessible description; no other clock carries either (Kolkata 1943-06-01 12:00)', () => {
    const list = indiaClocksOffered({ year: 1943, month: 6, day: 1, hour: 12, minute: 0, second: 0 }, KOLKATA)
    // not Bombay time: its point lies 1,654 km away (astro-core §4.5 "The place test", 50 km); not Madras time: 1943 lies
    // after its period, [1870-01-01, 1906-01-01) (astro-core §4.5 "Madras time's period", C123)
    expect(list.map((a) => a.label)).toEqual(['Calcutta', 'IST', 'WarTime', 'LMT'])
    const got = choices(html(list))
    expect(got.map((c) => c.label)).toEqual(['Calcutta time', 'Indian Standard Time', 'War time (IST + 1 h)', 'Local Mean Time of birthplace'])
    const war = got.find((c) => c.label.startsWith('War time'))!
    expect(war.title).toBe(WAR_TITLE)
    expect(war.description).toBe(WAR_TITLE)
    expect(WAR_TITLE).toContain('1941–1945')
    for (const c of got.filter((x) => x !== war)) expect([c.label, c.title, c.description]).toEqual([c.label, null, null])
  })

  it('Madras time carries its use and source as its title and its accessible description; no other clock carries either (Kolkata 1900-06-01 12:00)', () => {
    const list = indiaClocksOffered({ year: 1900, month: 6, day: 1, hour: 12, minute: 0, second: 0 }, KOLKATA)
    expect(list.map((a) => a.label)).toEqual(['Calcutta', 'Madras', 'IST', 'LMT'])
    const got = choices(html(list))
    expect(got.map((c) => c.label)).toEqual(['Calcutta time', 'Madras time', 'Indian Standard Time', 'Local Mean Time of birthplace'])
    const madras = got.find((c) => c.label === 'Madras time')!
    expect(madras.title).toBe(MADRAS_TITLE)
    expect(madras.description).toBe(MADRAS_TITLE)
    expect(MADRAS_TITLE).toContain('1870–1905')
    for (const c of got.filter((x) => x !== madras)) expect([c.label, c.title, c.description]).toEqual([c.label, null, null])
  })

  it('Madras time is offered for readings in [1870-01-01 00:00, 1906-01-01 00:00) at Kolkata (astro-core §4.5 "Madras time’s period"; the vectors C123-01..04)', () => {
    const madras = (y: number, mo: number, d: number, h: number, mi: number, s: number): boolean =>
      indiaClocksOffered({ year: y, month: mo, day: d, hour: h, minute: mi, second: s }, KOLKATA).some((a) => a.label === 'Madras')
    expect([madras(1869, 12, 31, 23, 59, 59), madras(1870, 1, 1, 0, 0, 0), madras(1905, 12, 31, 23, 59, 59), madras(1906, 1, 1, 0, 0, 0)]).toEqual([false, true, true, false])
  })

  it('outside the war-time spans no choice carries the title (Kolkata 1942-06-01 12:00, between the two spans)', () => {
    const list = indiaClocksOffered({ year: 1942, month: 6, day: 1, hour: 12, minute: 0, second: 0 }, KOLKATA)
    expect(list.map((a) => a.label)).not.toContain('WarTime')
    const markup = html(list)
    expect(markup).not.toContain(WAR_TITLE)
    expect(markup).not.toMatch(/title=|aria-description=/)
  })

  it('the setting’s help names the clocks C87 and C123 offer, each with its period and place (it named Calcutta and Bombay time, then Madras time, for every place and date)', () => {
    const help = ITEMS.find((i) => i.technical.key === 'core.time.indiaHistoricalWarning')!.help
    expect(help).toContain('Indian Standard Time and the birthplace’s local mean time for every such birth')
    expect(help).toContain('Madras time (1870–1905) at any place')
    expect(help).toContain('Calcutta time (1884–1948) and Bombay time (1884–1955) within 50 km of the city')
    // war time's half-open spans, each by its first and last day (the reading before 1942-05-15 00:00 and 1945-10-15 00:00)
    expect(help).toContain('war time (IST + 1 h) from 1941-10-01 to 1942-05-14 and from 1942-09-01 to 1945-10-14')
    const at = (y: number, m: number, d: number, h: number): string[] => indiaClocksOffered({ year: y, month: m, day: d, hour: h, minute: 59, second: 59 }, KOLKATA).map((a) => a.label)
    expect([at(1942, 5, 14, 23), at(1942, 5, 15, 0), at(1945, 10, 14, 23), at(1945, 10, 15, 0)].map((l) => l.includes('WarTime'))).toEqual([true, false, true, false])
  })
})
