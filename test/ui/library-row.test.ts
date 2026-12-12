/**
 * One vocabulary for what an unknown birth time decides (shell/identity.ts), across Home's library row (Library
 * `LagnaLine`, `MoonLine`, `RowPorthole`) and the palette's chart preview (CommandPalette `PreviewFacts`,
 * `PositionsGrid`), rendered from the component modules over real engine charts (INT-R w2a f2, cohesion review):
 * - Home wrote `Lagna unknown`, `Puṣya/Āśleṣā` and titled `(pāda unknown: birth time unknown)` in plain grey, where the
 *   header, the tab and the palette write `Lagna varies` and `pāda varies`, the word dotted and titled, and `Puṣya or
 *   Āśleṣā`, a stated day-range, plain and titled `over the birth date` (updated, INT-R residue: one rule for a stated
 *   day-range on every surface, as the inspector's Birth block and the Compare Kuja table write it);
 * - Home's porthole was named `Moon at birth: waning, 63.4 percent lit`, the working moment's fraction, as a birth fact;
 * - the palette's positions wrote `As Sc 2°44′` right under `Lagna varies`;
 * - the palette (and the row) tagged a Devanagari name style beside Latin labels with the label mode's language, and
 *   wrote `Lagna <sign>` where the header writes `<sign> लग्न` in Devanagari.
 * The .tsx modules are loaded at run time by a computed path (the node tsconfig has no JSX), as test/ui/openChart.test.ts
 * loads SavedChartChip.
 */
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { ChartInput, ChartResult, DeepPartial, DisplaySettings, Place } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { lagnaWord } from '../../src/renderer/src/model/library'
import { labelModeOf, labelModePatch, nakshatraName, signAbbr } from '../../src/renderer/src/model/names'
import { vargaTitle } from '../../src/renderer/src/model/vargaNames'
import { LAGNA_VARIES_TITLE, moonOverDayTitle, PADA_VARIES_TITLE, POSITION_VARIES_TITLE, SIGN_VARIES_TITLE } from '../../src/renderer/src/shell/identity'

initEphemeris(resolve('resources/ephe'))

type El = ReturnType<typeof createElement>
interface Mods {
  LagnaLine: (p: { chart: ChartResult }) => El
  MoonLine: (p: { chart: ChartResult; width: number }) => El
  RowPorthole: (p: { chart: ChartResult | null; refused: boolean }) => El
  PreviewFacts: (p: { chart: ChartResult }) => El
  PositionsGrid: (p: { chart: ChartResult }) => El
  BriefCaption: (p: { chart: ChartResult }) => El
  AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
}
let M: Mods
// Updated (Wave 2A close, U7b): the hook and the 200-chart sweep below ran under vitest's defaults (10 s for a hook,
// 60 s for a test) and timed out on a loaded shared machine with no assertion failing (the hook transforms the three
// .tsx module graphs; the sweep computes 200 charts, about 25 s at load 46). Their budgets are stated, as the repo's
// other heavy tests state theirs (compare.test.ts 120 s, planetTable.test.ts 180 s); what they check is unchanged.
beforeAll(async () => {
  const lib = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/Library' + '.tsx')) as Pick<Mods, 'LagnaLine' | 'MoonLine' | 'RowPorthole'>
  const pal = (await import(/* @vite-ignore */ '../../src/renderer/src/shell/CommandPalette' + '.tsx')) as Pick<Mods, 'PreviewFacts' | 'PositionsGrid'>
  const brief = (await import(/* @vite-ignore */ '../../src/renderer/src/components/PrepBrief' + '.tsx')) as Pick<Mods, 'BriefCaption'>
  const state = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as Pick<Mods, 'AppProvider'>
  M = { ...lib, ...pal, ...brief, ...state }
}, 60_000)

const merge = (patch: DeepPartial<DisplaySettings>): DisplaySettings => ({
  ...DEFAULT_DISPLAY_SETTINGS,
  ...patch,
  labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, ...patch.labels },
  nakshatra: { ...DEFAULT_DISPLAY_SETTINGS.nakshatra, ...patch.nakshatra },
} as DisplaySettings)
const IAST = merge(labelModePatch('iast'))
const EN = merge(labelModePatch('en'))
const HI = merge(labelModePatch('hi'))
/** Latin labels with Devanagari nakṣatra names (Settings sets the name style apart from the label script). */
const SPLIT = merge({ labels: { script: 'en' }, nakshatra: { nameStyle: 'devanagari' } })

const html = (display: DisplaySettings, el: El): string =>
  renderToStaticMarkup(createElement(M.AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display }, children: el }))
    // the provider's live region
    .replace(/<div class="visually-hidden" aria-live="polite" role="status"><\/div>$/, '')
/** The words a reader sees: tags dropped, screen-reader-only words left out, spaces collapsed. */
const text = (h: string): string =>
  h
    .replace(/<span class="visually-hidden sr-text">.*?<\/span>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, '’')
    .replace(/\s+/g, ' ')
    .trim()
const titlesOf = (h: string, cls: string): string[] => [...h.matchAll(new RegExp(`class="${cls}" title="([^"]*)"`, 'g'))].map((m) => (m[1] ?? '').replace(/&#x27;/g, "'"))

const CHENNAI: Place = { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' }
const LONDON: Place = { name: 'London', lat: 51.5074, lon: -0.1278, elevation: null, tz: 'Europe/London', countryCode: 'GB' }
const input = (y: number, m: number, d: number, place: Place, timeKnown = false): ChartInput => ({
  name: 'Unknown time',
  dateTime: { year: y, month: m, day: d, hour: timeKnown ? 4 : 12, minute: timeKnown ? 52 : 0, second: 0 },
  place,
  timeMode: 'zone',
  offsetChoice: null,
  timeKnown,
})
const calc = mergeCalcSettings({})
/** The e2e's two unknown-time charts: the header's (two nakṣatras over the day) and Home's seed (one, its pāda varies). */
const twoNaks = computeChart(input(1987, 8, 23, CHENNAI), calc)
const oneNak = computeChart(input(1975, 4, 2, LONDON), calc)
const known = computeChart(input(1987, 8, 23, CHENNAI, true), calc)
const W = 400

describe('Home’s Lagna · Moon cell writes the header’s words and mark', () => {
  it('preconditions: the engine marks the lagna, the nakṣatra or the pāda indeterminate', () => {
    expect(twoNaks.indeterminate).toEqual(expect.arrayContaining(['lagna', 'bodies.Mo.nakshatra', 'bodies.Mo.pada']))
    expect(twoNaks.unknownTime?.moonNakshatras.map((a) => a.value)).toEqual([7, 8])
    expect(oneNak.indeterminate).toEqual(expect.arrayContaining(['lagna', 'bodies.Mo.pada']))
    expect(oneNak.indeterminate).not.toContain('bodies.Mo.nakshatra')
    expect(oneNak.bodies.Mo.nakshatra.index).toBe(18)
  })

  it('the lagna: `Lagna varies` (`लग्न varies` in Devanagari), the word dotted and titled, never `unknown`', () => {
    for (const [d, want] of [
      [IAST, 'Lagna varies'],
      [EN, 'Lagna varies'],
      [HI, 'लग्न varies'],
    ] as const) {
      const h = html(d, createElement(M.LagnaLine, { chart: twoNaks }))
      expect(text(h)).toBe(want)
      expect(titlesOf(h, 'vy')).toEqual([LAGNA_VARIES_TITLE])
      expect(text(h)).not.toMatch(/unknown/)
    }
    // a known time keeps its key, name and word
    // Updated (Wave 2A close, U7b): the pattern ended in the lower-case `lagna`, the row's old word; the row writes
    // `lagnaWord` (`Lagna`, capitalised in prose on every surface, cohesion #23, as the chart header and Home show it:
    // `Cn Karka Lagna`), which test/ui/library.test.ts pins.
    expect(text(html(IAST, createElement(M.LagnaLine, { chart: known })))).toMatch(/^[A-Z][a-z] \S+ Lagna$/)
  })

  // Updated (INT-R residue, W8): the birth date's nakṣatras were dotted here and in the header, the palette and the brief,
  // while the inspector's Birth block (`Puṣya until … · Āśleṣā from …`) and the Compare Kuja table (`11th or 12th`)
  // wrote the same kind of statement plain. A stated day-range names every value the birth time can give, so it is true
  // at every birth time and cannot vary: one rule on every surface, plain, its title saying `over the birth date`.
  it('the Moon: the birth date’s nakṣatras joined by ` or `, a stated day-range, plain and titled as the header titles them', () => {
    const h = html(IAST, createElement(M.MoonLine, { chart: twoNaks, width: W }))
    expect(text(h)).toBe('Moon Puṣya or Āśleṣā')
    expect(titlesOf(h, 'vy')).toEqual([])
    expect(h).not.toContain('class="vy"')
    expect(h).toContain(`<span title="${moonOverDayTitle(['Puṣya', 'Āśleṣā'])}">`)
    expect(text(h)).not.toMatch(/\//)
    // too narrow for the names: the word goes, then the short forms, still joined by ` or `
    const narrow = text(html(IAST, createElement(M.MoonLine, { chart: twoNaks, width: 60 })))
    expect(narrow).toMatch(/^\S+ or \S+$/)
    expect(narrow).not.toMatch(/^Moon |\//)
  })

  it('the Moon: one nakṣatra and `, pāda varies`, dotted and titled; the title never says `pāda unknown`', () => {
    const h = html(IAST, createElement(M.MoonLine, { chart: oneNak, width: W }))
    expect(text(h)).toBe('Moon Mūla, pāda varies')
    expect(titlesOf(h, 'vy')).toEqual([PADA_VARIES_TITLE])
    expect(h).toContain('title="Moon in Mūla"')
    expect(h).not.toMatch(/pāda unknown/)
    // a known time: the pāda figure, titled `, pāda N`
    const k = html(IAST, createElement(M.MoonLine, { chart: known, width: W }))
    expect(text(k)).toBe(`Moon ${nakshatraName(known.bodies.Mo.nakshatra.index, IAST)} ${known.bodies.Mo.nakshatra.pada}`)
    expect(k).not.toContain('class="vy"')
  })

  it('a Devanagari name style beside Latin labels: the names are tagged sa-Deva and set in their face (`.deva`)', () => {
    for (const chart of [twoNaks, oneNak, known]) {
      const h = html(SPLIT, createElement(M.MoonLine, { chart, width: W }))
      const names = [...h.matchAll(/<span lang="([^"]*)"(?: class="([^"]*)")?>([^<]*)<\/span>/g)]
      expect(names.length).toBeGreaterThan(0)
      for (const n of names) {
        expect(n[1]).toBe('sa-Deva')
        expect(n[2]).toBe('deva')
        expect(n[3]).toMatch(/^[ऀ-ॿ]+$/)
      }
    }
    // IAST names under Devanagari labels with an IAST name style are tagged sa-Latn, never set as Devanagari
    const iastUnderHi = merge({ labels: { script: 'hi' }, nakshatra: { nameStyle: 'iast' } })
    const h = html(iastUnderHi, createElement(M.MoonLine, { chart: known, width: W }))
    expect(h).toMatch(/<span lang="sa-Latn">[^<]+<\/span>/)
    expect(h).not.toContain('deva')
  })
})

describe('Home’s porthole on an unknown birth time names no lit fraction', () => {
  it('is named by the direction over the birth date, the disc decorative', () => {
    for (const chart of [twoNaks, oneNak]) {
      const phase = chart.bodies.Mo.phase
      expect(phase && !chart.indeterminate?.includes('bodies.Mo.phase')).toBeTruthy()
      const h = html(IAST, createElement(M.RowPorthole, { chart, refused: false }))
      expect(h).toMatch(new RegExp(`^<span class="orb-c" role="img" aria-label="Moon ${phase?.waxing ? 'waxing' : 'waning'} over the birth date"><svg class="orb"[^>]* aria-hidden="true"`))
      expect(h).not.toMatch(/percent|Moon at birth/)
    }
  })

  it('a known time keeps the disc’s own name, with its lit fraction; a phase that varies is the titled dashed ring', () => {
    const h = html(IAST, createElement(M.RowPorthole, { chart: known, refused: false }))
    expect(h).toMatch(/^<span class="orb-c"><svg class="orb"[^>]* role="img" aria-label="Moon at birth: (waxing|waning), \d+\.\d percent lit"/)
    const varies = { ...twoNaks, indeterminate: [...(twoNaks.indeterminate ?? []), 'bodies.Mo.phase'] } as ChartResult
    expect(html(IAST, createElement(M.RowPorthole, { chart: varies, refused: false }))).toBe(
      '<span class="orb-c"><span class="orb-ph varies" role="img" aria-label="Moon phase depends on the birth time" title="Moon phase depends on the birth time"></span></span>',
    )
  })
})

/**
 * The prep brief's caption (PrepBrief `BriefCaption`) writes the term as the row does (`LagnaWord`): `लग्न मी 8°38′` in
 * Devanagari. Wave 2A close (U7b): it hard-coded the Latin `Lagna` in every mode, `Lagna मी 8°38′` some 300 px under
 * the row's `मीन लग्न`, the one Home surface writing the term in Latin beside a Devanagari key.
 */
describe('the prep brief’s caption writes the row’s term in the label mode’s script', () => {
  /** The caption's words, its two lines joined by ` | `, its separators spaced as drawn (library.css `.sep`). */
  const caption = (d: DisplaySettings, chart: ChartResult): { h: string; t: string } => {
    const h = html(d, createElement(M.BriefCaption, { chart }))
    return { h, t: text(h.replace(/<\/span><span class="bl">/g, ' | ').replace(/<span class="sep">·<\/span>/g, ' · ')) }
  }
  const DEG = '[0-9]+°[0-9]{2}′'
  /** The display's chart style as the caption names it (`D1 Rāśi, South`). */
  const style = (d: DisplaySettings): string => `${d.chartStyle.charAt(0).toUpperCase()}${d.chartStyle.slice(1)}`

  it('Devanagari: `लग्न <key> <degree>`, the row’s word in the name’s face, and no Latin `Lagna` beside a Devanagari key', () => {
    const { h, t } = caption(HI, known)
    expect(t).toMatch(new RegExp(`^लग्न [ऀ-ॿ]+ ${DEG} · Moon [ऀ-ॿ]+ ${DEG} \\| Sun [ऀ-ॿ]+ ${DEG} · D1 Rāśi, ${style(HI)}$`))
    expect(t).not.toMatch(/Lagna|lagna/)
    expect(h).toContain('<span lang="sa-Deva" class="deva">लग्न</span>')
    // the same word the row writes after the sign (`मीन लग्न`), in the same face
    const row = html(HI, createElement(M.LagnaLine, { chart: known }))
    expect(text(row)).toMatch(/^[ऀ-ॿ]+(?: [ऀ-ॿ]+)? लग्न$/)
    expect(row).toContain('<span lang="sa-Deva" class="deva">लग्न</span>')
  })

  it('IAST and English: `Lagna <key> <degree>`, tagged sa-Latn, as before', () => {
    for (const d of [IAST, EN]) {
      const { h, t } = caption(d, known)
      expect(t).toMatch(new RegExp(`^Lagna [A-Z][a-z] ${DEG} · Moon [A-Z][a-z] ${DEG} \\| Sun [A-Z][a-z] ${DEG} · D1 Rāśi, ${style(d)}$`))
      expect(h).toContain('<span lang="sa-Latn">Lagna</span>')
      expect(h).not.toMatch(/लग्न|deva/)
    }
  })

  it('an unknown birth time names no lagna in any mode (the engine marks it indeterminate)', () => {
    for (const d of [IAST, EN, HI]) {
      const { t } = caption(d, twoNaks)
      expect(t).not.toMatch(/Lagna|लग्न/)
      expect(t).toMatch(/^Moon \S+ \| Sun \S+ · birth time unknown$/)
    }
  })
})

/**
 * Polish (w2r #29, finalFix): in Devanagari the caption reads `लग्न मी 8°38′ · Moon कुं 6°28′ | Sun मी 1°02′ · D1 Rāśi,
 * North`, three registers on one line. They are the app's convention, written down in BriefCaption's doc comment: the
 * term in the label mode's script (`lagnaWord`), the keys `Moon` and `Sun` in English in every mode (the chart header's
 * `Moon`) with the label script's sign keys after them, and the chart's name in IAST (`vargaTitle`, as panel titles keep
 * theirs). Held here across the caption, the library row and the palette's preview in each label mode, so a later
 * change of any register moves all three surfaces together.
 */
describe('the caption, the library row and the palette’s preview write the same words in each label mode', () => {
  const MODES = [IAST, EN, HI, SPLIT] as const
  /** Every occurrence of the Lagna term, in any script or case, as a whole word. */
  const termsIn = (t: string): string[] => [...t.matchAll(/(?<![\p{L}\p{M}])(Lagna|lagna|लग्न)(?![\p{L}\p{M}])/gu)].map((m) => m[1] ?? '')
  /** The caption's parts: its term and the Lagna's position, the Moon's key and position, the Sun's, the chart's name. */
  const captionParts = (d: DisplaySettings, chart: ChartResult): { term: string; lagna: string; moonKey: string; moon: string; sunKey: string; sun: string; name: string } => {
    const t = text(html(d, createElement(M.BriefCaption, { chart })).replace(/<\/span><span class="bl">/g, ' | ').replace(/<span class="sep">·<\/span>/g, ' · '))
    const m = /^(\S+) (\S+ \S+) · (\S+) (\S+ \S+) \| (\S+) (\S+ \S+) · (.+), \S+$/.exec(t)
    expect(m, `the caption “${t}”`).not.toBeNull()
    const [, term = '', lagna = '', moonKey = '', moon = '', sunKey = '', sun = '', name = ''] = m ?? []
    return { term, lagna, moonKey, moon, sunKey, sun, name }
  }
  /** The Devanagari text a surface draws outside an element tagged sa-Deva in its face (`.deva`); attributes left out. */
  const untaggedDeva = (h: string): string => {
    const inside: boolean[] = [false]
    let out = ''
    for (const [tok] of h.matchAll(/<\/?[a-z][^>]*>|[^<]+/g)) {
      if (tok.startsWith('</')) inside.pop()
      else if (tok.startsWith('<')) {
        if (!tok.endsWith('/>')) inside.push((inside.at(-1) ?? false) || (/ lang="sa-Deva"/.test(tok) && /class="[^"]*\bdeva\b/.test(tok)))
      } else if (!inside.at(-1)) out += tok.replace(/[^ऀ-ॿ]/g, '')
    }
    return out
  }
  /** The palette preview's position cells (`<key> <sign> <degree>`), by point. */
  const gridCells = (d: DisplaySettings, chart: ChartResult): Record<string, string> => {
    // each cell is a span that opens on its key (`<span><b …>As</b> Pi 8°38′</span>`)
    const cells = html(d, createElement(M.PositionsGrid, { chart }))
      .split(/(?=<span(?: title="[^"]*")?><b[ >])/)
      .slice(1)
      .map((c) => text(c).split(' '))
    const points = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    expect(cells.map((c) => c.length)).toEqual(points.map(() => 3))
    return Object.fromEntries(points.map((p, i) => [p, (cells[i] ?? []).slice(1).join(' ')]))
  }

  it('a known time: one term, the `Moon` key, the sign keys and degrees, the chart’s IAST name', () => {
    for (const d of MODES) {
      const mode = labelModeOf(d)
      const at = `${d.labels.script} labels, ${d.nakshatra.nameStyle} names`
      const cap = captionParts(d, known)
      const row = `${text(html(d, createElement(M.LagnaLine, { chart: known })))} · ${text(html(d, createElement(M.MoonLine, { chart: known, width: W })))}`
      const facts = text(html(d, createElement(M.PreviewFacts, { chart: known })))
      // the term: the same word, once, on each surface, in the label mode's script
      expect([termsIn(cap.term), termsIn(row), termsIn(facts)], at).toEqual([[lagnaWord(mode)], [lagnaWord(mode)], [lagnaWord(mode)]])
      // the keys: `Moon` (and the caption's `Sun`) in English in every mode, as the chart header writes it
      expect([cap.moonKey, cap.sunKey, row.split(' · ')[1]?.split(' ')[0], facts.split(' · ')[1]?.split(' ')[0]], at).toEqual(['Moon', 'Sun', 'Moon', 'Moon'])
      // the sign keys and degrees after them: the label script's, as the preview's positions write them
      const grid = gridCells(d, known)
      expect([cap.lagna, cap.moon, cap.sun], at).toEqual([grid.As, grid.Mo, grid.Su])
      expect(cap.lagna.split(' ')[0], at).toBe(signAbbr(known.lagna.sign, d.labels.script === 'hi' ? 'hi' : 'en'))
      // the chart's name: IAST in every mode, the palette preview's chart title
      expect(cap.name, at).toBe(vargaTitle('D1'))
      expect(cap.name, at).toBe('D1 Rāśi')
      // and in the same tags: every Devanagari word on the three surfaces is a sa-Deva run in its face (the caption's
      // sign keys and the row's key were untagged text beside the tagged term)
      for (const el of [M.BriefCaption, M.LagnaLine, M.PreviewFacts, M.PositionsGrid]) {
        const h = html(d, createElement(el as (p: { chart: ChartResult }) => El, { chart: known }))
        expect(untaggedDeva(h), at).toBe('')
      }
      expect(untaggedDeva(html(d, createElement(M.MoonLine, { chart: known, width: W }))), at).toBe('')
    }
  })

  it('an unknown time: the row and the preview write one term and `varies`, the caption names no Lagna; `Moon` on all three', () => {
    for (const d of MODES) {
      for (const chart of [twoNaks, oneNak]) {
        const mode = labelModeOf(d)
        const at = `${d.labels.script} labels, ${d.nakshatra.nameStyle} names, ${chart.input.dateTime.year}`
        const capT = text(html(d, createElement(M.BriefCaption, { chart })).replace(/<\/span><span class="bl">/g, ' | ').replace(/<span class="sep">·<\/span>/g, ' · '))
        const lagnaRow = text(html(d, createElement(M.LagnaLine, { chart })))
        const moonRow = text(html(d, createElement(M.MoonLine, { chart, width: W })))
        const facts = text(html(d, createElement(M.PreviewFacts, { chart })))
        expect([lagnaRow, facts.split(' · ')[0]], at).toEqual([`${lagnaWord(mode)} varies`, `${lagnaWord(mode)} varies`])
        expect(termsIn(capT), at).toEqual([])
        expect([capT.split(' ')[0], moonRow.split(' ')[0], facts.split(' · ')[1]?.split(' ')[0]], at).toEqual(['Moon', 'Moon', 'Moon'])
        expect(capT, at).toMatch(/ \| Sun \S+ · birth time unknown$/)
        // two lines, each its own block (library.css `.bcap .bl`, which gives a Devanagari mark's rule its room, W18)
        expect(html(d, createElement(M.BriefCaption, { chart })).match(/<span class="bl">/g), at).toHaveLength(2)
      }
    }
  })
})

describe('the palette’s preview builds its facts and positions as the header does', () => {
  it('writes the row’s words: `Lagna varies · Moon Puṣya or Āśleṣā`, `Lagna varies · Moon Mūla, pāda varies`', () => {
    for (const chart of [twoNaks, oneNak]) {
      const row = `${text(html(IAST, createElement(M.LagnaLine, { chart })))} · ${text(html(IAST, createElement(M.MoonLine, { chart, width: W })))}`
      const facts = html(IAST, createElement(M.PreviewFacts, { chart }))
      expect(text(facts)).toBe(row)
      expect(titlesOf(facts, 'vy')).toEqual(titlesOf(html(IAST, createElement(M.LagnaLine, { chart })) + html(IAST, createElement(M.MoonLine, { chart, width: W })), 'vy'))
    }
  })

  it('tags a Devanagari name style beside Latin labels sa-Deva (`.deva`), as the header', () => {
    const h = html(SPLIT, createElement(M.PreviewFacts, { chart: known }))
    const nak = nakshatraName(known.bodies.Mo.nakshatra.index, SPLIT)
    expect(h).toContain(`<span lang="sa-Deva" class="deva">${nak}</span>`)
    // the birth date's nakṣatras, a stated day-range: plain, titled, each name tagged (updated, INT-R residue: dotted before)
    expect(html(SPLIT, createElement(M.PreviewFacts, { chart: twoNaks }))).toMatch(/<span title="Moon in [^"]* over the birth date \(birth time unknown\)"><span lang="sa-Deva" class="deva">[^<]+<\/span> or <span lang="sa-Deva" class="deva">[^<]+<\/span><\/span>/)
  })

  it('in Devanagari labels writes the header’s `<sign> लग्न` and `लग्न varies`', () => {
    const k = text(html(HI, createElement(M.PreviewFacts, { chart: known })))
    // the degree in the display's numerals (Latin by default)
    expect(k).toMatch(/^[ऀ-ॿ]+ लग्न [0-9]+°[0-9]+′ · Moon /)
    expect(k).not.toMatch(/Lagna/)
    expect(text(html(HI, createElement(M.PreviewFacts, { chart: twoNaks })))).toMatch(/^लग्न varies · Moon /)
  })

  it('positions: `As varies` where the lagna varies, the sign alone where it holds all day, sign and degree when known', () => {
    // Updated (INT-R residue, W14 per shown fact): a cell is a plain `<span>` that opens on its key; each PART of it that
    // can read otherwise over the birth date is the shared varies mark on its own (`<span class="vy" title=…>`): the
    // lagna's `varies`, a graha's sign by `bodies.<P>.sign`, its degrees by the day's range. The key is never marked.
    const cells = (chart: ChartResult): string[] =>
      html(IAST, createElement(M.PositionsGrid, { chart }))
        .split(/(?=<span><b[ >])/)
        .slice(1)
        .map((c) => text(c))
    const u = html(IAST, createElement(M.PositionsGrid, { chart: twoNaks }))
    expect(u).toMatch(/^<div class="pgrid vy-line">/)
    // the open lagna's key in the text ink (no lagna hue), `varies` the mark
    expect(u).toContain(`<span><b>As</b> <span class="vy" title="${LAGNA_VARIES_TITLE}">varies</span></span>`)
    expect(cells(twoNaks)[0]).toBe('As varies')
    const holds = { ...twoNaks, indeterminate: (twoNaks.indeterminate ?? []).filter((k) => k !== 'lagna') } as ChartResult
    expect(cells(holds)[0]).toMatch(/^As [A-Z][a-z]$/)
    expect(html(IAST, createElement(M.PositionsGrid, { chart: holds }))).toContain('<span><b class="lg">As</b> ')
    expect(cells(known)[0]).toMatch(/^As [A-Z][a-z] \d+°\d\d′$/)
    // the grahas keep their working positions, each part dotted and titled only where its own text can change (W14)
    expect(cells(twoNaks)).toHaveLength(10)
    expect(cells(twoNaks).slice(1).every((c) => /^\S+ [A-Z][a-z] \d+°\d\d′$/.test(c))).toBe(true)
    // no key inside a mark, ever
    expect(u).not.toMatch(/<span class="vy"[^>]*><b/)
    expect(html(IAST, createElement(M.PositionsGrid, { chart: known }))).not.toContain('vy"')
  })

  // Added (INT-R residue, W14; QA final 1150): one mark over a whole cell dotted the graha's key, its sign and its degrees
  // (`गु सिं 9°15′`, `सू मी 1°15′`, `मं सिं 5°24′`, `रा सिं 4°23′`), though Jupiter, the Sun, Mars and Rāhu keep their sign
  // all day; the engine lists only Saturn's (29°58′ Leo retrograde on 15 Mar 1980, Virgo before dawn). Each part is now
  // decided by its own fact, as the Overview's Rāśi and Longitude cells and the inspector's position split them.
  it('positions on 15 Mar 1980, Chennai, time unknown: a sign is marked by its own key, the degrees by their range, the key never', () => {
    const c = computeChart(input(1980, 3, 15, CHENNAI), calc)
    const ind = new Set(c.indeterminate ?? [])
    // preconditions from the engine: Saturn's sign varies, Jupiter's, the Sun's, Mars's and Rāhu's do not
    expect(ind.has('bodies.Sa.sign')).toBe(true)
    for (const p of ['Su', 'Ma', 'Ju', 'Ra']) expect(ind.has(`bodies.${p}.sign`), p).toBe(false)
    for (const d of [IAST, HI]) {
      const h = html(d, createElement(M.PositionsGrid, { chart: c }))
      const parts = h
        .split(/(?=<span><b[ >])/)
        .slice(1)
        .map((cell) => {
          const key = text(/^<span><b[^>]*>(.*?)<\/b>/.exec(cell)?.[1] ?? '')
          const marks = [...cell.matchAll(/<span class="vy" title="([^"]*)">(.*?)<span class="visually-hidden sr-text">, varies with birth time<\/span><\/span>/g)].map((m) => ({ title: m[1] ?? '', text: text(m[2] ?? '') }))
          return { key, marks }
        })
      const at = d.labels.script
      expect(parts.map((p) => p.key), at).toEqual(['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'].map((p) => (d === HI ? ({ As: 'ल', Su: 'सू', Mo: 'चं', Ma: 'मं', Me: 'बु', Ju: 'गु', Ve: 'शु', Sa: 'श', Ra: 'रा', Ke: 'के' } as Record<string, string>)[p] : p)))
      const byKey = Object.fromEntries(parts.map((p, i) => [['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'][i] as string, p.marks]))
      // Saturn: its sign (the working moment's Siṃha) and its degrees, two marks, each titled for what it states
      expect(byKey.Sa?.map((m) => m.title), at).toEqual([SIGN_VARIES_TITLE, POSITION_VARIES_TITLE])
      expect(byKey.Sa?.[0]?.text, at).toBe(signAbbr(c.bodies.Sa.sign, d === HI ? 'hi' : 'en'))
      // Jupiter, the Sun, Mars and Rāhu: the sign plain, the degrees alone marked (their minutes move over the day)
      for (const p of ['Su', 'Ma', 'Ju', 'Ra']) expect(byKey[p]?.map((m) => m.title), `${at} ${p}`).toEqual([POSITION_VARIES_TITLE])
      for (const p of ['Su', 'Ma', 'Ju', 'Ra']) expect(byKey[p]?.[0]?.text, `${at} ${p}`).toMatch(/^\d+°\d\d′$/)
    }
  })
})

/**
 * Property (seeded, 200 unknown-time charts, 1950–2040 at six places): Home's row and the palette's preview write the
 * same words for what the birth time decides; neither states the lagna's sign or degree where it varies, a pāda where it
 * varies, or a lit fraction; the nakṣatras are joined by ` or `, never `/`.
 */
describe('over 200 seeded unknown-time charts', () => {
  it('the row and the preview say the same, and neither states what the birth time decides', () => {
    const places: Place[] = [
      CHENNAI,
      LONDON,
      { name: 'New York', lat: 40.7128, lon: -74.006, elevation: null, tz: 'America/New_York', countryCode: 'US' },
      { name: 'Sydney', lat: -33.8688, lon: 151.2093, elevation: null, tz: 'Australia/Sydney', countryCode: 'AU' },
      { name: 'Kathmandu', lat: 27.7172, lon: 85.324, elevation: null, tz: 'Asia/Kathmandu', countryCode: 'NP' },
      { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: null, tz: 'Europe/Oslo', countryCode: 'NO' },
    ]
    let seed = 0x1ab7a7e
    const rnd = (): number => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const from = Date.UTC(1950, 0, 1)
    const to = Date.UTC(2040, 11, 31)
    const bad: string[] = []
    const seen = { multi: 0, padaVaries: 0, lagnaHolds: 0, phaseVaries: 0 }
    for (let i = 0; i < 200; i++) {
      const day = new Date(from + Math.floor(rnd() * ((to - from) / 86_400_000)) * 86_400_000)
      const place = places[i % places.length] as Place
      const chart = computeChart(input(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), place), calc)
      const at = `${place.name} ${day.toISOString().slice(0, 10)}`
      const ind = new Set(chart.indeterminate ?? [])
      const lagna = text(html(IAST, createElement(M.LagnaLine, { chart })))
      const moonH = html(IAST, createElement(M.MoonLine, { chart, width: W }))
      const moon = text(moonH)
      const facts = text(html(IAST, createElement(M.PreviewFacts, { chart })))
      const grid0 = text(html(IAST, createElement(M.PositionsGrid, { chart })).match(/<div[^>]*>(<span.*?<\/span>)<span/)?.[1] ?? '')
      const orb = html(IAST, createElement(M.RowPorthole, { chart, refused: false }))
      const naks = (chart.unknownTime?.moonNakshatras ?? []).map((a) => nakshatraName(a.value, IAST))
      if (facts !== `${lagna} · ${moon}`) bad.push(`${at}: row “${lagna} · ${moon}”, preview “${facts}”`)
      if (ind.has('lagna') ? lagna !== 'Lagna varies' || grid0 !== 'As varies' : !/^As [A-Z][a-z]$/.test(grid0)) bad.push(`${at}: lagna “${lagna}”, As cell “${grid0}”`)
      if (ind.has('bodies.Mo.nakshatra')) {
        seen.multi += 1
        if (moon !== `Moon ${[...new Set(naks)].join(' or ')}`) bad.push(`${at}: Moon “${moon}” for ${naks.join(', ')}`)
      } else if (ind.has('bodies.Mo.pada')) {
        seen.padaVaries += 1
        if (moon !== `Moon ${nakshatraName(chart.bodies.Mo.nakshatra.index, IAST)}, pāda varies` || !titlesOf(moonH, 'vy').includes(PADA_VARIES_TITLE)) bad.push(`${at}: Moon “${moon}”`)
      } else if (/\d$/.test(moon) === false) bad.push(`${at}: a pāda the engine holds all day is left out (“${moon}”)`)
      if (!ind.has('lagna')) seen.lagnaHolds += 1
      if (ind.has('bodies.Mo.phase')) seen.phaseVaries += 1
      if (/percent|Moon at birth/.test(orb) || /\/|unknown/.test(lagna + moon)) bad.push(`${at}: “${lagna}”, “${moon}”, porthole ${orb.slice(0, 120)}`)
    }
    expect(bad).toEqual([])
    // the sweep sees every case it checks (two nakṣatras over the day are the common case; one whose pāda varies about
    // one chart in twenty)
    expect(seen.multi).toBeGreaterThan(100)
    expect(seen.padaVaries).toBeGreaterThan(5)
    expect(seen.phaseVaries).toBeGreaterThan(0)
  }, 180_000)
})
