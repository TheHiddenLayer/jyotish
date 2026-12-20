/**
 * Home · library (U7b): the DOM-free parts in model/library.ts over real engine daśā trees (D24: every instant the
 * lanes, the brief and Coming up show is an engine `startJdUt`), and the vault notices of components/LibraryStatus.tsx.
 *
 * - Summaries: the wall time as entered, the place line (`Chennai, Tamil Nadu`), the lane name.
 * - Sidebar views: All charts, Recent (30 days, newest first), Pinned, With notes, one per tag; a vanished tag falls
 *   back to All.
 * - Search: free words over name, place and tags (diacritics folded); `md:` `ad:` `lagna:` `moon:` `tag:` filters over
 *   the engine's own results in every form the screen shows them (IAST, simple, Devanagari, short); a chart not
 *   computed yet fails an engine filter rather than passing it.
 * - What the engine cannot say: an unknown birth time (indeterminate lagna, pāda and daśā; the seed candidates), now past
 *   the computed timeline (periods are computed until age `dasha.maxAgeYears`: 120, and 60), a chart cast for a moment
 *   still to come.
 * - Levels the tree does not have (`vimshottari.levels` 1 and 2): a shorter chain is complete, not waiting; only a load
 *   in flight is pending.
 * - Prep brief "Next changes" (over the rest of the timeline; at its end, the end instead of a second change) and the
 *   cross-chart "Coming up".
 * - The Daśā activity lanes: month labels dropped rather than clipped, clear of `today` and of each other, the year on
 *   the first month with room for it when January's label is dropped (a property over 360 seeded days and widths; QA
 *   f2: `Oct Nov today Feb Mar` at 1280 × 800 on 9 December); labels never on a diamond or each other;
 *   every label anchored to its own marker (final check #2: `Ma AD` set left of its ◆ after a ◇, `Su PD` between two
 *   ◇, a bare MD ◆): right of it on the markers' line where it ends before the next marker, else on the lane's callout
 *   line under it, hung from a leader that starts under its diamond and leans 12 px at most, never on its left; one
 *   form for the whole panel (the key and the level, `Ma AD`, else the PDs' key alone), an MD's and an AD's label
 *   always whole on every day of a year (QA round 1: a third form, every key alone, wrote a Rāhu MD `Ra`); a marker
 *   left bare only when it is a PD and even its key finds no room, the fewest that let the rest hang (QA round 1: not
 *   simply the farthest from now), one Coming up lists last; off the now line, but for an MD or AD label the now line alone leaves no room, which crosses it at its own
 *   marker while the line breaks around it; the axis's tail, which keeps a whole label's room for a change on the
 *   window's last day; the month gridlines and the now line stopping at every label's knock-out (QA round 1: a
 *   gridline between `Ma` and `AD`); the spare height of a stretched panel spread into the lanes' pitch; the gutter
 *   sized to the names; the key (only the levels the trees have, "stacked = several" only when one is drawn, "not
 *   computed" only when an end cap is) wrapped inside the panel; a lane with no change saying its running period's
 *   end.
 * - Home: which charts get a lane (the soonest next change first, the selected chart always), Coming up's note when it
 *   shows only some of the changes, the brief's empty picture on the drawn chart's frame (202 px at every scale).
 * - The brief's time left and Home's countdowns in the shared forms the Daśā view prints (`1m 10d left` as its
 *   Remaining, `in 41 d` as its Next changes; the cohesion review's `1 mo 10 d` against `1m 10d`); the lagna word in the
 *   label mode's script (`मीन लग्न`); the porthole's phase absent when indeterminate.
 * - LibraryStatus: the notice for each vault state (a damaged file said for the user, the folder with `~`), the import
 *   summary, and the empty state's guard (never "No saved charts yet" while chart files exist).
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, ChartSummary, DashaKey, DashaPeriod, LibraryStatus } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, expandDasha, initEphemeris, mergeCalcSettings } from '@engine/index'
import {
  ACT,
  ACT_END_KEY,
  actHeight,
  actPitch,
  actTail,
  briefChanges,
  briefNext,
  briefStates,
  byName,
  chainPending,
  changeKey,
  comingUp,
  comingUpNote,
  DASHA_DEPENDS,
  emptyFramePath,
  facetsFor,
  fitText,
  changeCountdown,
  elapsedPercent,
  isIndeterminate,
  isRecent,
  labelKnockout,
  labelWidth,
  lagnaWord,
  lanesWindowNote,
  linePieces,
  laneName,
  layoutActivity,
  LIMB_VARIES_TEXT,
  limbOverDayTitle,
  liveView,
  matchesQuery,
  monthTick,
  monthTickLabel,
  moonFacts,
  moonPhaseOf,
  moreLanesNote,
  nakshatraForms,
  padaClause,
  parseQuery,
  parseWallTime,
  pickLanes,
  placeLine,
  planetForms,
  queryIsEmpty,
  sameView,
  signForms,
  SUN_SIGN_VARIES_TITLE,
  sunOverDayTitle,
  sunSigns,
  tagCounts,
  timeLeft,
  unknownTimeDashaNote,
  viewCounts,
  viewItems,
  vimshottariState,
  type ActLane,
  type ActLayout,
  type ActTick,
  type SearchFacts,
} from '../../src/renderer/src/model/library'
import { changesBetween, chainAt, LVL_RANK, MK_SIZE, r1, STACK_DX, type DashaChange, type Measure } from '../../src/renderer/src/shell/timeline'
import { snapStroke } from '../../src/renderer/src/model/chartScene'
import { nakshatraName } from '../../src/renderer/src/model/names'
import { moonOverDayTitle } from '../../src/renderer/src/shell/identity'
import { lordYearsText } from '../../src/renderer/src/model/dasha'
import { formatCountdown, formatLeft, formatPercent } from '../../src/shared/format'

initEphemeris(resolve('resources/ephe'))

const SRC = join(__dirname, '../../src/renderer/src')
/** The status helpers live beside their React parts; the node tsconfig (no JSX) loads the file at run time. */
const LIBRARY_STATUS = '../../src/renderer/src/components/LibraryStatus' + '.tsx'
interface StatusModule {
  libraryNotices: (s: LibraryStatus) => { kind: string; title: string; body: string; files: readonly { id: string }[] }[]
  importSummary: (r: { imported: number; renamed: number; skipped: number; invalid: number }) => string
  libraryEmpty: (count: number, s: { status: LibraryStatus | null; settled: boolean }) => boolean
  libraryStatusText: (s: LibraryStatus) => string
  fileSentence: (message: string) => string
  folderText: (folder: string) => string
}

const NOW_MS = Date.UTC(2026, 11, 7, 12)
const day = (d: number): string => new Date(NOW_MS - d * 86_400_000).toISOString()
const S = (id: string, name: string, extra: Partial<ChartSummary> = {}): ChartSummary => ({ id, name, wallTime: '1987-08-23 04:52:00', placeName: 'Chennai', modifiedAtIso: day(100), ...extra })

describe('summaries', () => {
  it('parses the wall time as entered, astronomical years and a T separator included', () => {
    expect(parseWallTime('1987-08-23 04:52:00')).toEqual({ year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 })
    expect(parseWallTime('2000-01-01T17:30')).toEqual({ year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 })
    expect(parseWallTime('-0044-03-15 12:00:07.5')).toEqual({ year: -44, month: 3, day: 15, hour: 12, minute: 0, second: 7 })
    expect(parseWallTime('23 Aug 1987')).toBeNull()
    expect(parseWallTime('')).toBeNull()
  })

  it('adds the admin area to the place unless the name carries it, and never the country', () => {
    expect(placeLine({ name: 'Chennai', admin1: 'Tamil Nadu' })).toBe('Chennai, Tamil Nadu')
    expect(placeLine({ name: 'Ujjain, Madhya Pradesh', admin1: 'Madhya Pradesh' })).toBe('Ujjain, Madhya Pradesh')
    expect(placeLine({ name: 'New York City' })).toBe('New York City')
    expect(placeLine({ name: 'Paris', admin1: null })).toBe('Paris')
  })

  it('drops the sample suffix in a lane gutter only', () => {
    expect(laneName('Delhi 2000 (sample)')).toBe('Delhi 2000')
    expect(laneName('Ananya Rao')).toBe('Ananya Rao')
    expect(laneName('(sample) first')).toBe('(sample) first')
  })
})

describe('sidebar views', () => {
  const list = [
    S('c', 'chart 10', { modifiedAtIso: day(2), tags: ['family'] }),
    S('a', 'Chart 9', { modifiedAtIso: day(40), hasNotes: true, notesSnippet: 'Asked about work' }),
    S('b', 'Ánanya', { modifiedAtIso: day(1), tags: ['family', 'client'], hasNotes: false }),
    S('d', 'Bhanu', { modifiedAtIso: 'not a date' }),
  ]
  const pins = new Set(['a', 'zz-gone'])

  it('orders by name with numeric runs and accents folded; Recent is the last 30 days, newest first', () => {
    expect(viewItems(list, { kind: 'all' }, pins, NOW_MS).map((s) => s.id)).toEqual(['b', 'd', 'a', 'c'])
    expect(viewItems(list, { kind: 'recent' }, pins, NOW_MS).map((s) => s.id)).toEqual(['b', 'c'])
    expect(viewItems(list, { kind: 'pinned' }, pins, NOW_MS).map((s) => s.id)).toEqual(['a'])
    expect(viewItems(list, { kind: 'tag', tag: 'family' }, pins, NOW_MS).map((s) => s.id)).toEqual(['b', 'c'])
    // With notes: the vault's own flag (the birth form's Notes), by name.
    expect(viewItems(list, { kind: 'notes' }, pins, NOW_MS).map((s) => s.id)).toEqual(['a'])
    expect(isRecent({ modifiedAtIso: day(30) }, NOW_MS)).toBe(true)
    expect(isRecent({ modifiedAtIso: day(30.01) }, NOW_MS)).toBe(false)
    expect(isRecent({ modifiedAtIso: 'garbage' }, NOW_MS)).toBe(false)
    // A total order: equal names fall back to the id.
    expect(byName({ name: 'X', id: '2' }, { name: 'x', id: '1' })).toBeGreaterThan(0)
  })

  it('counts each view; a pin of a deleted chart counts for nothing', () => {
    expect(viewCounts(list, pins, NOW_MS)).toEqual({ all: 4, recent: 2, pinned: 1, notes: 1 })
  })

  it('lists tags only when charts have them; a vanished tag view falls back to All charts', () => {
    expect(tagCounts(list)).toEqual([
      { tag: 'client', n: 1 },
      { tag: 'family', n: 2 },
    ])
    expect(tagCounts([S('x', 'X'), S('y', 'Y', { tags: [] })])).toEqual([])
    expect(tagCounts([S('x', 'X', { tags: ['a', 'a'] })])).toEqual([{ tag: 'a', n: 1 }])
    expect(liveView({ kind: 'tag', tag: 'family' }, list)).toEqual({ kind: 'tag', tag: 'family' })
    expect(liveView({ kind: 'tag', tag: 'gone' }, list)).toEqual({ kind: 'all' })
    expect(liveView({ kind: 'pinned' }, [])).toEqual({ kind: 'pinned' })
    expect(sameView({ kind: 'tag', tag: 'a' }, { kind: 'tag', tag: 'b' })).toBe(false)
    expect(sameView({ kind: 'recent' }, { kind: 'recent' })).toBe(true)
    expect(sameView({ kind: 'notes' }, { kind: 'notes' })).toBe(true)
  })
})

describe('search and filter', () => {
  const facts: SearchFacts = { md: ['Ve', 'Venus', 'Śukra'], ad: ['Ra', 'Rahu', 'Rāhu'], lagna: ['Cn', 'Cancer', 'Karka'], moon: ['Āśleṣā', 'Aslesha'], place: 'Chennai, Tamil Nadu' }
  const s = S('a', 'Ananya Rao', { tags: ['client'] })

  it('parses words and filters; an unknown key is a word, an empty value is ignored', () => {
    expect(parseQuery('  md:Ve   ana ')).toEqual({ words: ['ana'], filters: [{ key: 'md', value: 've' }] })
    expect(parseQuery('MD:Śu moon:')).toEqual({ words: [], filters: [{ key: 'md', value: 'su' }] })
    expect(parseQuery('foo:bar')).toEqual({ words: ['foo:bar'], filters: [] })
    expect(parseQuery(':x')).toEqual({ words: [':x'], filters: [] })
    expect(queryIsEmpty(parseQuery('   '))).toBe(true)
    expect(queryIsEmpty(parseQuery('moon:'))).toBe(true)
  })

  it('matches words in the name, the place (with its admin area) and tags, folding case and diacritics', () => {
    expect(matchesQuery(s, facts, parseQuery('ANANYA chen'))).toBe(true)
    expect(matchesQuery(s, facts, parseQuery('tamil'))).toBe(true)
    expect(matchesQuery(s, null, parseQuery('tamil'))).toBe(false)
    expect(matchesQuery(s, null, parseQuery('client'))).toBe(true)
    // Added (QA U7b f2): the summary carries the saved place's admin area (E1 `ChartSummary.admin1`), so the row reads
    // `Chennai, Tamil Nadu` before its chart computes; the search finds it by the same words then.
    expect(matchesQuery(S('b', 'Ananya Rao', { admin1: 'Tamil Nadu' }), null, parseQuery('tamil nadu'))).toBe(true)
    expect(placeLine({ name: 'Chennai', admin1: 'Tamil Nadu' })).toBe('Chennai, Tamil Nadu')
    expect(matchesQuery(s, facts, parseQuery('ananya delhi'))).toBe(false)
  })

  it('filters by prefix over each form of the engine result; an uncomputed chart fails an engine filter', () => {
    expect(matchesQuery(s, facts, parseQuery('md:ve'))).toBe(true)
    expect(matchesQuery(s, facts, parseQuery('md:sukra'))).toBe(true)
    expect(matchesQuery(s, facts, parseQuery('ad:rahu lagna:karka'))).toBe(true)
    expect(matchesQuery(s, facts, parseQuery('moon:aslesa'))).toBe(true)
    expect(matchesQuery(s, facts, parseQuery('md:sa'))).toBe(false)
    expect(matchesQuery(s, null, parseQuery('md:ve'))).toBe(false)
    expect(matchesQuery(s, null, parseQuery('tag:cli'))).toBe(true)
    expect(matchesQuery(s, null, parseQuery('tag:family'))).toBe(false)
  })

  it('knows every form a name is shown in: IAST, simple, Devanagari and short nakṣatras, Hindi signs, Devanagari grahas', () => {
    const labels = DEFAULT_DISPLAY_SETTINGS.labels
    expect(planetForms('Ve', labels)).toEqual(expect.arrayContaining(['Ve', 'Venus', 'Śukra', 'शुक्र']))
    expect(planetForms('Ve', labels).length).toBe(5)
    expect(signForms(3)).toEqual(expect.arrayContaining(['Cn', 'Cancer', 'Karka', 'कर्क']))
    // Every form the screens write, each once (names: the simple style now writes a nakṣatra's IAST name, as English mode
    // writes every Sanskrit proper name; it was `Uttara Bhadrapada`, so the list is checked by its members and for
    // duplicates rather than as a fixed five).
    const uBha = nakshatraForms(25, labels)
    expect(uBha).toEqual(expect.arrayContaining(['Uttarabhādrapadā', 'उत्तरभाद्रपदा', nakshatraName(25, { nakshatra: { nameStyle: 'simple' }, labels })]))
    expect(uBha).toEqual(expect.arrayContaining([nakshatraName(25, { nakshatra: { nameStyle: 'short' }, labels: { ...labels, script: 'en' } }), nakshatraName(25, { nakshatra: { nameStyle: 'short' }, labels: { ...labels, script: 'hi' } })]))
    expect(new Set(uBha).size).toBe(uBha.length)
    const f: SearchFacts = { md: planetForms('Ve', labels), ad: planetForms('Ju', { ...labels, hiJupiter: 'बृ' }), lagna: signForms(3), moon: [...nakshatraForms(25, labels), ...signForms(11)], place: 'Kathmandu' }
    for (const q of ['md:sukra', 'md:शु', 'md:शुक्र', 'md:venus', 'ad:बृ', 'lagna:karka', 'lagna:कर्क', 'moon:uttarabhadra', 'moon:ubha', 'moon:उत्तरभाद्र', 'moon:उ.भा', 'moon:pisces', 'moon:mina'])
      expect(matchesQuery(S('k', 'K'), f, parseQuery(q)), q).toBe(true)
    // The ASCII spellings people type (final check: the simple style became IAST, so `shravana` and `purvaashadha` no
    // longer matched Śravaṇā and Pūrvāṣāḍhā; `fold` drops diacritics but does not turn ś into sh): the constants'
    // `simple` names, with and without their space.
    const moonIn = (i: number): SearchFacts => ({ md: [], ad: [], lagna: [], moon: nakshatraForms(i, labels), place: '' })
    for (const [i, q] of [[21, 'shravana'], [0, 'ashwini'], [19, 'purvaashadha'], [19, 'purva'], [8, 'ashlesha'], [25, 'uttarabhadrapada'], [13, 'chitra'], [13, 'citra']] as const)
      expect(matchesQuery(S('k', 'K'), moonIn(i), parseQuery(`moon:${q}`)), q).toBe(true)
    expect(matchesQuery(S('k', 'K'), moonIn(21), parseQuery('moon:ashwini'))).toBe(false)
    for (let i = 0; i < 27; i++) expect(new Set(nakshatraForms(i, labels)).size, `${i}`).toBe(nakshatraForms(i, labels).length)
  })

  it('offers the running MD and the lagna as chips', () => {
    expect(facetsFor(facts)).toEqual(['md:ve', 'lagna:cn'])
    expect(facetsFor(null)).toEqual([])
  })
})

describe('daśā: prep brief, Coming up and the activity lanes over engine trees', () => {
  const settings = mergeCalcSettings({})
  const inputs: ChartInput[] = [
    {
      name: 'Delhi 2000 (sample)',
      dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
      place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    },
    {
      name: 'Ananya Rao',
      dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
      place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    },
    {
      name: 'A chart with a long name that cannot fit',
      dateTime: { year: 1964, month: 11, day: 2, hour: 23, minute: 10, second: 0 },
      place: { name: 'New York City', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' },
      timeMode: 'zone',
    },
  ]
  // 2026-12-07 12:00 UT
  const NOW = 2461382.0
  const charts: ChartResult[] = []
  const loaded = new Map<string, DashaPeriod[]>()
  const childrenOf =
    (c: ChartResult) =>
    (p: DashaPeriod): readonly DashaPeriod[] | undefined =>
      p.children ?? loaded.get(`${c.input.name}|${p.path.join('/')}`)
  /** What Home's DashaFeed does: the PDs of every AD that overlaps the lanes' window. */
  const feed = (c: ChartResult): void => {
    const jdBirthUt = c.dashas.vimshottari.jdBirthUt
    for (const md of c.dashas.vimshottari.periods)
      for (const ad of md.children ?? [])
        if (ad.endJdUt > NOW - ACT.back && ad.startJdUt < NOW + ACT.ahead + 1) loaded.set(`${c.input.name}|${ad.path.join('/')}`, expandDasha({ parent: ad, depth: 1, jdBirthUt, settings }))
  }
  /** Proportional widths near the app's (Inter at these sizes averages 0.55–0.6 em). */
  const measure: Measure = (t, px, w) => [...t].length * px * (w === 600 ? 0.6 : 0.56)
  const keyText = (k: DashaKey): string => String(k)
  const lanesOf = (): { id: string; name: string; changes: DashaChange[] }[] =>
    charts.map((c, i) => ({ id: `c${i}`, name: c.input.name, changes: changesBetween(c.dashas.vimshottari.periods, NOW - ACT.back, NOW + ACT.ahead, childrenOf(c)) }))
  /** The month starts (00:00 UT) after `a` and before `b`, ticked as Home's axis ticks them (`monthTick`). */
  const monthStarts = (a: number, b: number, numerals: 'latin' | 'devanagari' = 'latin'): ActTick[] => {
    const out: ActTick[] = []
    const d = new Date((a - 2440587.5) * 86_400_000)
    for (let y = d.getUTCFullYear(), m = d.getUTCMonth() + 2; ; m++) {
      if (m > 12) {
        m = 1
        y += 1
      }
      const jd = Date.UTC(y, m - 1, 1) / 86_400_000 + 2440587.5
      if (jd >= b) return out
      if (jd > a) out.push(monthTick(jd, y, m, numerals))
    }
  }
  // Oct 2026 … Jun 2027 (January's label the year, `2027`)
  const ticks = monthStarts(NOW - ACT.back, NOW + ACT.ahead)

  beforeAll(() => {
    for (const i of inputs) charts.push(computeChart(i, settings))
    for (const c of charts) feed(c)
  })

  it('Next changes: the very next change of any level, then the next MD or AD change', () => {
    for (const c of charts) {
      const all = changesBetween(c.dashas.vimshottari.periods, NOW, NOW + 366 * 25, childrenOf(c))
      const next = briefChanges(all)
      expect(next).toHaveLength(2)
      expect(next[0]).toBe(all[0])
      expect(next[1]!.lvl).not.toBe('PD')
      expect(next[1]!.jd).toBeGreaterThan(next[0]!.jd)
      // Every instant is an engine boundary and the key is the changing lord.
      expect(next[0]!.jd).toBe(next[0]!.period.startJdUt)
      expect(changeKey(next[1]!)).toBe(next[1]!.period.key)
      // The running chain is a lookup with start ≤ now < end at each level.
      const chain = chainAt(c.dashas.vimshottari.periods, NOW, childrenOf(c))
      expect(chain).toHaveLength(3)
      for (const p of chain) expect(p.startJdUt <= NOW && NOW < p.endJdUt).toBe(true)
    }
    expect(briefChanges([])).toEqual([])
  })

  it('Coming up merges every chart by instant and keeps a chart’s own order on a tie', () => {
    const per = charts.map((c) => changesBetween(c.dashas.vimshottari.periods, NOW, NOW + ACT.ahead, childrenOf(c)))
    const up = comingUp(per, 3)
    expect(up).toHaveLength(3)
    const flat = per.flat().sort((a, b) => a.jd - b.jd)
    expect(up.map((e) => e.jd)).toEqual(flat.slice(0, 3).map((e) => e.jd))
    expect(
      comingUp(
        [
          [{ jd: 2, n: 'a' }],
          [
            { jd: 1, n: 'b' },
            { jd: 2, n: 'c' },
          ],
        ],
        5,
      ).map((e) => e.n),
    ).toEqual(['b', 'a', 'c'])
    expect(comingUp([], 3)).toEqual([])
  })

  /** A label's text and width as laid out: the key and the level, or the key alone in a panel that writes it so. */
  const textOf = (l: { key: string; lvl: string; full: boolean }): string => (l.full ? `${l.key} ${l.lvl}` : l.key)
  const widthOf = (l: { key: string; lvl: string; full: boolean }): number => labelWidth(textOf(l), measure)
  /** A leader's x at its marker: the half-pixel nearest it (a leader that does not lean is drawn sharp). */
  const snapX = (x: number): number => Math.floor(x) + 0.5
  type Label = ActLayout['rows'][number]['labels'][number]
  /** Points along a callout's leader, every half pixel. */
  const along = (l: Label): [number, number][] => {
    const d = l.lead!
    const n = Math.max(2, Math.ceil(Math.hypot(d.x2 - d.x1, d.y2 - d.y1) / 0.5))
    return Array.from({ length: n + 1 }, (_, k): [number, number] => [d.x1 + ((d.x2 - d.x1) * k) / n, d.y1 + ((d.y2 - d.y1) * k) / n])
  }
  /**
   * The lanes' rules, written out again (final check #2: a bare Rāhu MD, `Su PD` between two ◇, `Ma AD` left of its ◆
   * after a ◇): every marker one label, anchored to it, or none and then reported (only in a panel that writes the key
   * alone); a label right of its own marker on the markers' line, ending well before the next marker, or under it on the
   * lane's callout line, hung from a leader that leans `slant` at most, crosses no other leader and no now line, and
   * keeps 1.5 px from every other diamond and label; never left of its own marker; nothing on a diamond, the now line,
   * the timeline's end or another label; inside its own lane; one form for the whole panel.
   */
  const audit = (L: ActLayout, now = NOW): void => {
    const { G } = L
    expect(G).toBeGreaterThanOrEqual(ACT.G)
    expect(G).toBeLessThanOrEqual(ACT.Gmax)
    expect(L.touching).toEqual([])
    for (const t of L.ticks) {
      if (!t.label) continue
      expect(t.x + 3 + measure(t.label, ACT.tickFs, 400)).toBeLessThanOrEqual(L.W - 4)
      expect(Math.abs(t.x - L.nowX)).toBeGreaterThan(23)
    }
    const bare: string[] = []
    let callouts = false
    for (const r of L.rows) {
      expect(measure(r.name, ACT.laneFs, 500)).toBeLessThanOrEqual(G - 10)
      // Two lines from the lane's top when the panel has callouts (the spare height shared above and below), else the
      // markers' line centred.
      expect(r.cy).toBe(L.callouts ? r.y + ACT.mY + Math.floor((L.pitch - ACT.LH) / 2) : r.y + L.pitch / 2)
      const diamonds = r.marks.flatMap((m) => [[m.cl.x, MK_SIZE[m.cl.top.lvl]] as const, ...(m.stack ? [[m.cl.x + STACK_DX, MK_SIZE[m.cl.top.lvl]] as const] : [])])
      for (const m of r.marks) expect(m.past).toBe(m.cl.top.jd < now)
      // Each label's box: its advance + 2 px, Devanagari marks over the headline and under the baseline included.
      const boxes = r.labels.map((l) => ({ l, a: l.x, b: l.x + widthOf(l), top: l.y - 10.5, bottom: l.y + 3.5 }))
      for (const { l, a, b, top, bottom } of boxes) {
        const m = r.marks.find((k) => r1(k.cl.x) === l.of)
        expect(m, `${r.full}: the label ${l.key} names a marker of its lane`).toBeDefined()
        if (!m) continue
        // Its own marker's lord and level, by the panel's one rule: every label whole, else the PDs' key alone (◇ says
        // PD); an MD's and an AD's always whole (QA round 1: the old third form wrote a Rāhu MD `Ra`, like an AD).
        expect(keyText(changeKey(m.cl.top)!)).toBe(l.key)
        expect(m.cl.top.lvl).toBe(l.lvl)
        expect(l.full).toBe(L.form === 'all' || l.lvl !== 'PD')
        if (l.lvl !== 'PD') expect(textOf(l), `${r.full}: an ${l.lvl} label`).toBe(`${l.key} ${l.lvl}`)
        expect(l.w).toBeCloseTo(widthOf(l), 1)
        // Inside the timeline and its own lane, off every diamond, before the timeline's end; off the now line, but for an
        // MD or AD label the now line alone left no room (it crosses it at its own marker, and the line breaks around it).
        expect(a).toBeGreaterThan(G - 0.1)
        expect(b).toBeLessThan(L.W + 0.1)
        const onNow = a < L.nowX + 2 - 0.1 && b > L.nowX - 2 + 0.1
        expect(l.cross, `${r.full}: ${textOf(l)} crosses the now line`).toBe(onNow)
        if (onNow) {
          expect(l.lvl, `${r.full}: only an MD or AD label crosses the now line`).not.toBe('PD')
          // Only where it could not go to either side of it: its marker less than its own label's width before today.
          expect(m.cl.x).toBeLessThan(L.nowX)
          expect(m.cl.x).toBeGreaterThan(L.nowX - widthOf(l) - 2 * ACT.slant)
        }
        if (r.endX !== null) expect(b).toBeLessThan(r.endX - ACT.capH / 2 + 0.1)
        expect(top).toBeGreaterThan(r.y)
        expect(bottom).toBeLessThan(r.y + L.pitch)
        for (const [dx, s] of diamonds) expect(a > dx + s + 2 - 0.1 || b < dx - s - 2 + 0.1 || top > r.cy + s + 1).toBe(true)
        if (l.side === 'right') {
          // On the markers' line, right of its own marker, ending well before the next marker (whose it would read as).
          expect(l.y).toBe(r.cy + 4)
          expect(l.lead).toBeNull()
          expect(l.x).toBeCloseTo(m.cl.x + m.cl.s + 3, 1)
          for (const o of r.marks) if (o.cl.x > m.cl.x) expect(o.cl.x - o.cl.s).toBeGreaterThanOrEqual(b + ACT.after - 0.1)
          continue
        }
        callouts = true
        // On the callout line under it, hung from a leader: from under its marker's lower point to over the label's first
        // letter, leaning `slant` at most, on the marker's side of the now line.
        expect(l.side).toBe('below')
        expect(l.y).toBe(r.cy + ACT.cDy)
        const d = l.lead!
        expect(d.x1).toBe(snapX(m.cl.x))
        expect(d.y1).toBeCloseTo(r.cy + MK_SIZE[m.cl.top.lvl] + ACT.lead, 1)
        expect(d.x2).toBeCloseTo(l.x + 2, 1)
        expect(d.y2).toBeLessThan(l.y - 7.7)
        expect(d.y2 - d.y1).toBeGreaterThan(4)
        expect(Math.abs(d.x2 - d.x1)).toBeLessThanOrEqual(ACT.slant + 0.1)
        // Never across the now line: neither end on its far side. A leader whose marker stands in the now line's pixel
        // starts on the line and leans away (U7, ruling C69), so a product of 0 holds; the label lies on its marker's side.
        expect((d.x1 - L.nowX) * (d.x2 - L.nowX)).toBeGreaterThanOrEqual(0)
        expect((m.cl.x - L.nowX) * (a - L.nowX)).toBeGreaterThanOrEqual(0)
        // Clear of every other diamond and every other label by 1.5 px.
        for (const [px, py] of along(l)) {
          for (const [dx, s] of diamonds) if (dx !== m.cl.x && dx !== m.cl.x + STACK_DX) expect(Math.abs(px - dx) + Math.abs(py - r.cy), `${r.full}: ${l.key}'s leader`).toBeGreaterThanOrEqual(s + 1.5 - 0.15)
          for (const o of boxes) if (o.l !== l) expect(px <= o.a - 1.5 + 0.15 || px >= o.b + 1.5 - 0.15 || py <= o.top - 1.5 + 0.15 || py >= o.bottom + 1.5 - 0.15, `${r.full}: ${l.key}'s leader on ${o.l.key}`).toBe(true)
        }
      }
      // Each line in x order, every label 4 px from the next; the callouts in their markers' order (no two leaders cross).
      for (const side of ['right', 'below'] as const) {
        const on = boxes.filter((x) => x.l.side === side)
        expect(on.map((x) => x.a)).toEqual([...on.map((x) => x.a)].sort((p, q) => p - q))
        for (let i = 1; i < on.length; i++) expect(on[i]!.a).toBeGreaterThan(on[i - 1]!.b + ACT.gap - 0.1)
        if (side === 'below') expect(on.map((x) => x.l.of)).toEqual([...on.map((x) => x.l.of)].sort((p, q) => p - q))
      }
      // Each marker: one label, or none and then reported.
      for (const m of r.marks) {
        const own = r.labels.filter((l) => l.of === r1(m.cl.x))
        expect(own.length).toBeLessThanOrEqual(1)
        expect(m.bare, `${r.full}: the ${m.cl.top.lvl} at ${m.cl.x.toFixed(1)} is bare exactly when it has no label`).toBe(own.length === 0)
        if (m.bare) bare.push(`${r.full}: ${m.cl.top.lvl} ${r1(m.cl.x)}`)
      }
    }
    expect(L.callouts).toBe(callouts)
    // The whole label only where every marker of the panel has one; a marker is left bare only under the PDs' key alone,
    // and only a PD (an MD or AD always keeps its whole label).
    expect(L.full).toBe(L.form === 'all')
    expect(['all', 'md-ad']).toContain(L.form)
    if (bare.length) expect(L.form).toBe('md-ad')
    for (const x of bare) expect(x, 'only a PD is left to its tooltip').toMatch(/: PD [\d.]+$/)
    // The month gridlines and the now line stop at every label's knock-out (its box 2 px wider each side, ascender to
    // descender), and only there (QA round 1: a gridline ran between `Ma` and `AD`, past the halo around their ink).
    const kos = L.rows.flatMap((r) => [...r.labels.map((l) => labelKnockout(l.x, l.y, widthOf(l))), ...(r.thru ? [labelKnockout(r.thru.x, r.cy + 4, r.thru.w)] : [])])
    // A piece shorter than `ACT.minPiece` between knock-outs (or a knock-out and the line's end) is left out: a speck.
    const checkLine = (what: string, x: number, top: number, bottom: number, ys: readonly (readonly [number, number])[], boxes = kos): void => {
      const at = boxes.filter(([kx, , kw]) => kx < x + 0.5 && kx + kw > x - 0.5)
      const ry: number[] = []
      for (let y = top + 0.25; y < bottom; y += 0.5) ry.push(y)
      const drawn = ry.map((y) => ys.some(([y1, y2]) => y >= y1 && y <= y2))
      const under = ry.map((y) => at.some(([, ky, , kh]) => y > ky && y < ky + kh))
      for (const [k, y] of ry.entries()) {
        if (under[k]) expect(drawn[k], `${what} at ${y}: runs through a label`).toBe(false)
        if (under[k] || drawn[k]) continue
        // Left out: only a speck, a run under `minPiece` with a knock-out or the line's end on either side.
        let a = k
        let b = k
        while (a > 0 && !under[a - 1] && !drawn[a - 1]) a -= 1
        while (b < ry.length - 1 && !under[b + 1] && !drawn[b + 1]) b += 1
        expect((b - a + 1) * 0.5, `${what} at ${y}: broken with no label there`).toBeLessThan(ACT.minPiece + 0.01)
      }
      for (const [y1, y2] of ys) expect(y2 - y1, `${what}: a speck ${y1}…${y2}`).toBeGreaterThanOrEqual(ACT.minPiece)
    }
    for (const t of L.ticks) checkLine(`the gridline at ${t.x}`, t.x, ACT.y0, L.yb, t.ys)
    // The now line breaks only around a label that crosses it (an MD's or an AD's, checked above).
    checkLine('the now line', L.nowX, ACT.y0 - 2, L.yb + 2, L.now, L.rows.flatMap((r) => r.labels.filter((l) => l.cross).map((l) => labelKnockout(l.x, l.y, widthOf(l)))))
    // The layout reports the same bare markers (the page checks the drawing against it); those Coming up lists among them.
    expect([...L.bare].sort()).toEqual([...bare].sort())
    for (const x of L.soonBare) expect(L.bare).toContain(x)
    // The key stays inside the panel: it wraps to a new line rather than overrun.
    expect(L.keyOverrun).toBe(0)
    for (const k of L.key) expect(k.tx + measure(k.text, ACT.keyFs, 400)).toBeLessThanOrEqual(L.W + 0.1)
  }

  it('lays out the lanes at the 1440 and 1280 widths, the split’s and a zoomed window’s: every marker labelled, nothing touching, clipped or overrunning', () => {
    const lanes = lanesOf()
    for (const W of [952, 812, 640, 512, 456]) {
      const L = layoutActivity({ W, now: NOW, lanes, ticks, keyText, measure })
      audit(L)
      // Every marker has its label at every width (final check #2: Delhi's AD two days into the window was left bare).
      expect(L.bare, `W ${W}`).toEqual([])
      expect(L.rows).toHaveLength(3)
      expect(L.H).toBe(ACT.y0 + 3 * ACT.LH + 34 + (L.key.at(-1)?.y ?? 0))
      // Every marker in the window is drawn; each label names a lord the lane really changes to.
      for (const [i, r] of L.rows.entries()) {
        const inWin = lanes[i]!.changes.filter((e) => e.jd > NOW - ACT.back && e.jd <= NOW + ACT.ahead)
        expect(r.marks.flatMap((m) => m.cl.items)).toEqual(inWin)
        expect(r.labels.length).toBe(r.marks.length)
      }
      // The window runs from the gutter to `tail` px before the panel's edge (room for a whole `Me MD` hung under a change
      // on its last day, its leader leaning 12 px: 33.5 − 12 → 22 px here), now a third of the way in.
      expect(L.tail).toBe(actTail(keyText, measure))
      expect(L.tail).toBe(Math.ceil(labelWidth('Me MD', measure) - ACT.slant))
      // the now line on the half-pixel of today's x, as a leader is on its marker's (ruling C69)
      expect(L.nowX).toBeCloseTo(snapX(L.G + (ACT.back / (ACT.back + ACT.ahead)) * (W - L.G - L.tail)), 5)
    }
  })

  it('sizes the gutter to the names (84 to 160 px), cutting only a name longer than that, the full name kept for its title', () => {
    const L = layoutActivity({ W: 952, now: NOW, lanes: lanesOf(), ticks, keyText, measure })
    expect(L.G).toBe(ACT.Gmax)
    expect(L.rows[0]!.name).toBe('Delhi 2000')
    expect(L.rows[0]!.full).toBe('Delhi 2000')
    expect(L.rows[2]!.name.endsWith('…')).toBe(true)
    expect(L.rows[2]!.full).toBe('A chart with a long name that cannot fit')
    for (const r of L.rows) expect(measure(r.name, ACT.laneFs, 500)).toBeLessThanOrEqual(L.G - 10)
    // Short names keep the prototype's 84; a 107.5 px name widens the gutter to 118 and is drawn whole.
    const short = layoutActivity({ W: 952, now: NOW, lanes: lanesOf().slice(0, 2), ticks, keyText, measure })
    expect(short.G).toBe(ACT.G)
    const mid = 'Kathmandu Uttara' // 16 × 12 × 0.56 = 107.5 px (ACT.laneFs, the scale's 12 px)
    const M = layoutActivity({ W: 952, now: NOW, lanes: [{ ...lanesOf()[0]!, name: mid }], ticks, keyText, measure })
    expect(M.G).toBe(Math.ceil(measure(mid, ACT.laneFs, 500)) + 10)
    expect(M.rows[0]!.name).toBe(mid)
    // A narrow panel gives a name it cuts a third of it at most (never under 84).
    expect(layoutActivity({ W: 420, now: NOW, lanes: lanesOf(), ticks, keyText, measure }).G).toBe(140)
    expect(layoutActivity({ W: 300, now: NOW, lanes: lanesOf(), ticks, keyText, measure }).G).toBe(100)
    expect(layoutActivity({ W: 240, now: NOW, lanes: lanesOf(), ticks, keyText, measure }).G).toBe(ACT.G)
    // Past a third, up to two fifths of the panel, the gutter widens only for a name it then draws whole. Added (QA U7b
    // f2): beside Coming up the lanes are 452 px at the narrowest (1440 × 900; 457 at 1280 × 800: e2e `lanesInShot`),
    // where a third, 150 px, cut the 22-character name the rule promised whole (`E2E Cleared new person` → `E2E Cleared
    // new pers…`).
    const name22 = 'E2E Cleared new person' // 22 × 12 × 0.56 = 147.8 px: a gutter of 158
    const lane = (name: string, i = 0): ActLane => ({ ...lanesOf()[i]!, name })
    for (const W of [452, 457, 520]) {
      const S = layoutActivity({ W, now: NOW, lanes: [lane(name22)], ticks, keyText, measure })
      expect(S.rows[0]!.name, `W ${W}`).toBe(name22)
      expect(S.G, `W ${W}`).toBe(Math.ceil(measure(name22, ACT.laneFs, 500)) + 10)
      // Beside a name no gutter can hold, the 22-character one stays whole and the long one is cut there.
      const both = layoutActivity({ W, now: NOW, lanes: [lane(name22), lane('A chart with a long name that cannot fit', 2)], ticks, keyText, measure })
      expect(both.G, `W ${W}`).toBe(Math.max(S.G, Math.min(ACT.Gmax, Math.floor(W / 3))))
      expect(both.rows.map((r) => r.name.endsWith('…')), `W ${W}`).toEqual([false, true])
      // A name cut anyway takes no more than a third: the plot keeps its room.
      expect(layoutActivity({ W, now: NOW, lanes: lanesOf(), ticks, keyText, measure }).G, `W ${W}`).toBe(Math.min(ACT.Gmax, Math.floor(W / 3)))
    }
    // Where two fifths of the panel cannot hold it either, the 22-character name is cut at a third.
    const narrow = layoutActivity({ W: 360, now: NOW, lanes: [lane(name22)], ticks, keyText, measure })
    expect(narrow.G).toBe(120)
    expect(narrow.rows[0]!.name.endsWith('…')).toBe(true)
  })

  /** A change `d` days from now at `lvl` (path as the engine writes it), for constructed lanes. */
  const per = (lvl: 'MD' | 'AD' | 'PD', d: number, path: DashaKey[]): DashaChange => {
    const jd = NOW + d
    return { jd, lvl, path, period: { system: 'vimshottari', level: path.length, key: path.at(-1)!, path, startJdUt: jd, endJdUt: jd + 20, beforeBirth: false, startYearsFromBirth: 0, endYearsFromBirth: 0 } }
  }
  /**
   * W 658, names short (G 84), the axis's tail 22 px: 2.044 px a day, x = 84 + (d + 90) × 2.044 (the window's last day at
   * 636, as at W 640 before the tail: these lanes keep the geometry their cases were built on).
   */
  const PANEL = 658
  const lay = (changes: DashaChange[], W = PANEL): ActLayout => layoutActivity({ W, now: NOW, lanes: [{ id: 'x', name: 'Ananya', changes }], ticks, keyText, measure })
  const adOf = (L: ActLayout) => L.rows[0]!.labels.find((l) => l.lvl === 'AD')

  it('hangs a label with no room on its right under its marker, from a leader, never on its left (final check #2: `Ma AD` read as the ◇ before it)', () => {
    // PD (+40 d, x 350), AD (+74.2 d, x 420), PD (+88.9 d, x 450): the AD's label does not end before the PD after it,
    // so it hangs under the AD, its leader straight down; the PDs keep theirs on the markers' line.
    const L = lay([per('PD', 40.1, ['Ve', 'Me', 'Ke']), per('AD', 74.25, ['Ve', 'Ke']), per('PD', 88.95, ['Ve', 'Ke', 'Ve'])])
    audit(L)
    expect(L.full).toBe(true)
    expect(L.rows[0]!.labels.map((l) => `${l.key} ${l.lvl} ${l.side}`)).toEqual(['Ke PD right', 'Ke AD below', 'Ve PD right'])
    expect(adOf(L)!.lead!.x2).toBe(adOf(L)!.lead!.x1)
    // A PD 32 px before the AD as well: both hang on the callout line and share its room, each leader leaning a little.
    const T = lay([per('PD', 58.6, ['Ve', 'Me', 'Ke']), per('AD', 74.25, ['Ve', 'Ke']), per('PD', 89.9, ['Ve', 'Ke', 'Ve'])])
    audit(T)
    expect(T.rows[0]!.labels.map((l) => `${l.key} ${l.lvl} ${l.side}`)).toEqual(['Ke PD below', 'Ke AD below', 'Ve PD right'])
    expect(T.bare).toEqual([])
    // An AD with a PD 11.8 px after it, between two PDs, a day into the window (the gutter just before it): each one
    // labelled, under it (these were set on their left, or left bare).
    for (const changes of [
      [per('AD', 74.25, ['Ve', 'Ke']), per('PD', 80, ['Ve', 'Ke', 'Ke'])],
      [per('PD', 48.9, ['Ve', 'Me', 'Ke']), per('AD', 74.25, ['Ve', 'Ke']), per('PD', 80, ['Ve', 'Ke', 'Ke'])],
      [per('PD', 60.5, ['Ve', 'Me', 'Ke']), per('AD', 74.25, ['Ve', 'Ke']), per('PD', 80, ['Ve', 'Ke', 'Ke'])],
      [per('AD', -76.3, ['Ve', 'Ke']), per('PD', -70.4, ['Ve', 'Ke', 'Ke'])],
      [per('AD', -89, ['Ve', 'Ke']), per('PD', -76, ['Ve', 'Ke', 'Ke'])],
    ]) {
      const C = lay(changes)
      audit(C)
      expect(adOf(C)).toMatchObject({ side: 'below' })
      expect(C.bare).toEqual([])
    }
    // A PD 30 px before another: its label hangs under it; the second keeps the markers' line.
    const next = lay([per('PD', 40, ['Ve', 'Me', 'Ra']), per('PD', 54.7, ['Ve', 'Me', 'Ju'])])
    audit(next)
    expect(next.rows[0]!.labels.map((l) => `${l.key} ${l.side}`)).toEqual(['Ra below', 'Ju right'])
  })

  /** Two lanes, one roomy: three PDs 30 days apart. */
  const roomyPds = [per('PD', 10, ['Ve', 'Me', 'Ke']), per('PD', 40, ['Ve', 'Me', 'Ve']), per('PD', 70, ['Ve', 'Me', 'Su'])]

  it('writes one rule for the whole panel: the key and the level where every label fits so, else the PDs’ key alone (◇ says PD), else every key alone', () => {
    const roomy = lay(roomyPds)
    audit(roomy)
    expect(roomy.full).toBe(true)
    expect(roomy.callouts).toBe(false)
    expect(roomy.rows[0]!.labels.map((l) => `${l.key} ${l.lvl} ${l.side}`)).toEqual(['Ke PD right', 'Ve PD right', 'Su PD right'])
    // PDs 16 days (33 px) apart: no room on the markers' line but the last's, so the others hang under their markers,
    // whole; the roomy lane keeps its markers' line.
    const both = layoutActivity({
      W: PANEL,
      now: NOW,
      lanes: [
        { id: 'a', name: 'Roomy', changes: [per('PD', 10, ['Ve', 'Me', 'Ke']), per('PD', 40, ['Ve', 'Me', 'Ve']), per('AD', 100, ['Ve', 'Ke'])] },
        { id: 'b', name: 'Crowded', changes: [per('PD', 100, ['Ve', 'Me', 'Ke']), per('PD', 116, ['Ve', 'Me', 'Ve']), per('PD', 132, ['Ve', 'Me', 'Su']), per('PD', 148, ['Ve', 'Me', 'Mo'])] },
      ],
      ticks,
      keyText,
      measure,
    })
    audit(both)
    expect(both.full).toBe(true)
    expect(both.rows[0]!.labels.map((l) => `${l.key} ${l.lvl} ${l.side}`)).toEqual(['Ke PD right', 'Ve PD right', 'Ke AD right'])
    expect(both.rows[1]!.labels.map((l) => `${l.key} ${l.lvl} ${l.side}`)).toEqual(['Ke PD below', 'Ve PD below', 'Su PD below', 'Mo PD right'])
    // PDs 4 days (8.2 px) apart: their whole labels do not fit even on the callout line (the leaders would lean 30 px),
    // so every PD label of the panel is the key alone, the roomy lane's too (one rule, never `Ra` beside `Ve PD`); its
    // AD stays whole (◆ AD and ◆ MD differ only in size).
    const tight = [per('PD', 36, ['Ve', 'Me', 'Sa']), per('PD', 40, ['Ve', 'Me', 'Ra']), per('PD', 44, ['Ve', 'Me', 'Ju'])]
    const shut = layoutActivity({
      W: PANEL,
      now: NOW,
      lanes: [
        { id: 'x', name: 'Ananya', changes: tight },
        { id: 'y', name: 'Roomy', changes: [...roomyPds, per('AD', 100, ['Ve', 'Ke'])] },
      ],
      ticks,
      keyText,
      measure,
    })
    audit(shut)
    expect(shut.form).toBe('md-ad')
    expect(shut.bare).toEqual([])
    expect(shut.rows[0]!.labels.map((l) => `${l.key} ${l.side}`)).toEqual(['Sa below', 'Ra below', 'Ju right'])
    expect(shut.rows[1]!.labels.map((l) => `${textOf(l)} ${l.side}`)).toEqual(['Ke right', 'Ve right', 'Su right', 'Ke AD right'])
    // An AD whose whole label has no room beside it (`Mo AD` 6 px past the now line, a PD 10 days on, another 7.5 days
    // after that): it hangs whole under its marker, and the PD in its way gives up its label to its tooltip. There is no
    // third form (QA round 1: every key alone, which made the panel's MD and AD labels `Mo`, `Ra` like any PD's).
    const crowded = lay([per('AD', 3, ['Ve', 'Mo']), per('PD', 13, ['Ve', 'Mo', 'Ma']), per('PD', 20.5, ['Ve', 'Mo', 'Ra'])])
    audit(crowded)
    expect(crowded.form).toBe('md-ad')
    expect(crowded.rows[0]!.labels.map((l) => `${textOf(l)} ${l.side}`)).toEqual(['Mo AD below', 'Ra right'])
    expect(crowded.bare).toEqual([`Ananya: PD ${crowded.rows[0]!.marks[1]!.cl.x.toFixed(1)}`])
  })

  it('leaves a marker to its tooltip only where even its key has no room: a PD before an AD or an MD, one Coming up lists last, the fewest that let the rest hang', () => {
    // Eight PDs 4 days (8.2 px) apart: their keys alone need 145 px on the callout line, their leaders may lean 12 px.
    const keys = ['Ke', 'Ve', 'Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa'] as const
    const run = keys.map((k, i) => per('PD', 30 + 4 * i, ['Ve', 'Me', k]))
    const jdOf = (L: ActLayout, bare: boolean): number[] => L.rows[0]!.marks.filter((m) => m.bare === bare).map((m) => m.cl.top.jd)
    const L = lay(run)
    audit(L)
    expect(L.full).toBe(false)
    expect(L.bare.length).toBeGreaterThan(0)
    expect(L.bare.length).toBeLessThan(run.length)
    // Those left bare: of the run sharing the callout line, each time the one whose label, left out, leaves the fewest
    // crowded (the last one's label fits on its right, on the markers' line, so it never competed for that room). Four
    // of the eight; the rule before (QA round 1), always the farthest from now, left five bare, Su to Ju, and hung only Ke
    // and Ve, as it emptied the start of a real lane while two PDs by the now line crowded each other.
    const keyOf = (m: ActLayout['rows'][number]['marks'][number]): string => String(m.cl.top.path.at(-1))
    expect(L.rows[0]!.marks.filter((m) => m.bare).map(keyOf)).toEqual(['Su', 'Ma', 'Ra', 'Ju'])
    expect(L.rows[0]!.labels.map((l) => `${l.key} ${l.side}`)).toEqual(['Ke below', 'Ve below', 'Mo below', 'Sa right'])
    expect(jdOf(L, true)).toHaveLength(4)
    // One Coming up lists (the farthest of those left bare, +54 d): it keeps its label (an unlisted one gives up its own
    // instead), so Coming up never names a change the lanes leave unlabelled.
    const listed = layoutActivity({ W: PANEL, now: NOW, lanes: [{ id: 'x', name: 'Ananya', changes: run, soon: [NOW + 54] }], ticks, keyText, measure })
    audit(listed)
    const m54 = listed.rows[0]!.marks.find((m) => m.cl.top.jd === NOW + 54)!
    expect(m54.bare).toBe(false)
    expect(listed.rows[0]!.labels.some((l) => l.of === r1(m54.cl.x))).toBe(true)
    expect(listed.soonBare).toEqual([])
    expect(listed.bare.length).toBeGreaterThan(0)
    // An AD there instead: it keeps its label before any PD.
    const withAd = lay([...run.slice(0, 7), per('AD', 58, ['Ve', 'Sa'])])
    audit(withAd)
    expect(adOf(withAd)).toBeDefined()
    expect(withAd.bare.every((x) => / PD /.test(x))).toBe(true)
  })

  it('labels an MD wedged between a PD and the now line whole, at its own diamond (final check #2: the Rāhu MD was left bare; QA round 1: then written `Ra`)', () => {
    // An MD 15 days before now (the 18-year Rāhu MD of the e2e's second chart) with a PD just before it: its right runs
    // into the now line. At 2.044 px a day its whole label hangs under it, left of the now line (the cohesion review
    // found it set above the diamond, at the lane above's height; final check #2 then found it bare).
    const wedged = (W: number): ActLayout => lay([per('PD', -30, ['Ve', 'Su', 'Su']), per('MD', -15, ['Ra']), per('PD', 30, ['Ra', 'Ra', 'Ju'])], W)
    const L = wedged(PANEL)
    audit(L)
    expect(L.rows[0]!.labels.find((l) => l.lvl === 'MD')).toMatchObject({ key: 'Ra', full: true, side: 'below', cross: false })
    expect(L.bare).toEqual([])
    expect(L.now).toEqual([[ACT.y0 - 2, L.yb + 2]])
    // At 1.156 px a day (the 1280 × 800 split's lanes, the MD 17 px before now) the now line leaves `Ra MD` no room on
    // either side of it (its leader would lean 25 px to end it before the line): the label stays beside its diamond and
    // crosses the now line, which breaks around it (QA round 1: the panel had fallen to keys alone, `Ra`, read as an AD).
    // Moved off its marker to clear the line, it would be misplaced in time.
    const N = wedged(418)
    audit(N)
    const ra = N.rows[0]!.labels.find((l) => l.lvl === 'MD')!
    expect(ra).toMatchObject({ key: 'Ra', full: true, side: 'right', cross: true })
    expect(ra.x).toBeLessThan(N.nowX)
    expect(ra.x + ra.w).toBeGreaterThan(N.nowX)
    const [, ky, , kh] = labelKnockout(ra.x, ra.y, ra.w)
    expect(N.now).toEqual([
      [ACT.y0 - 2, ky],
      [ky + kh, N.yb + 2],
    ])
    expect(N.bare).toEqual([])
    // With room past the PD (the MD 40 days before now), the MD is labelled right of its diamond, the now line whole.
    const roomy = lay([per('PD', -60, ['Ve', 'Su', 'Su']), per('MD', -40, ['Ra']), per('PD', 30, ['Ra', 'Ra', 'Ju'])])
    audit(roomy)
    expect(roomy.rows[0]!.labels.find((l) => l.lvl === 'MD')).toMatchObject({ key: 'Ra', side: 'right', cross: false })
    expect(roomy.bare).toEqual([])
    // An AD 3 days after now (6 px past the line), a PD 10 days on (Coming up lists it) and another 7.5 days after that:
    // the AD's whole label hangs under it and takes the room the PD's key would need (its leader would lean 17 px), so
    // that PD is left to its tooltip, reported for the page to check against Coming up (`soonBare`): an AD's level
    // outranks a PD's label, even a listed one's.
    const tight = [per('AD', 3, ['Ve', 'Mo']), per('PD', 13, ['Ve', 'Mo', 'Ma']), per('PD', 20.5, ['Ve', 'Mo', 'Ra'])]
    const T = layoutActivity({ W: PANEL, now: NOW, lanes: [{ id: 'x', name: 'Meera', changes: tight, soon: [NOW + 13] }], ticks, keyText, measure })
    audit(T)
    const ma = `Meera: PD ${T.rows[0]!.marks[1]!.cl.x.toFixed(1)}`
    expect(T.bare).toEqual([ma])
    expect(T.soonBare).toEqual([ma])
    expect(T.full).toBe(false)
    expect(T.rows[0]!.labels.map((l) => `${textOf(l)} ${l.side}`)).toEqual(['Mo AD below', 'Ra right'])
  })

  it('draws the now line on today’s half-pixel, and a leader from a marker in that pixel starts on the line and leans away (U7, ruling C69)', () => {
    // W 660, names short (G 84), the axis's tail 22 px: X(now) = 84 + 554 / 3 = 268.67, so the now line stands at 268.5,
    // the half-pixel of today's x, as a leader stands on its marker's (the old position, round(X) + 0.5 = 269.5, set a
    // leader of a change at now 1 px left of the line). The case is built on the panel's own x, never on the date of the
    // run.
    const at = (changes: DashaChange[]): ActLayout => layoutActivity({ W: 660, now: NOW, lanes: [{ id: 'x', name: 'Meera', changes }], ticks, keyText, measure })
    const L = at([per('AD', 0, ['Ve', 'Mo']), per('PD', 10, ['Ve', 'Mo', 'Ma'])])
    expect(L.nowX).toBe(snapX(84 + 554 / 3))
    expect(L.nowX).toBe(268.5)
    // The Mo AD at now, its marker in the now line's pixel: its whole label has no room before the PD 20 px on, so it
    // hangs under it, its leader from the now line itself to the label right of it; the audit holds the rest.
    audit(L)
    const ad = adOf(L)!
    expect(ad).toMatchObject({ key: 'Mo', side: 'below', cross: false })
    expect(snapX(L.rows[0]!.marks[0]!.cl.x)).toBe(L.nowX)
    expect(ad.lead!.x1).toBe(L.nowX)
    expect(ad.lead!.x2).toBeGreaterThan(L.nowX + 2)
    // the strict side the audits had read sign 0 on one end and 1 on the other, and failed a leader that crosses nothing
    expect(Math.sign(ad.lead!.x1 - L.nowX)).not.toBe(Math.sign(ad.lead!.x2 - L.nowX))
    expect(L.bare).toEqual([])
  })

  it('spreads a taller panel’s spare height into the lanes’ pitch (51 px at most, whole pixels), the rest above and below', () => {
    // Two lanes beside a taller Coming up: 54 px spare. Pitch 34 + 27 capped at 51 (1.5 × 34); 54 − 34 = 20 left, 10 on
    // top.
    expect(actPitch(2, actHeight(2), actHeight(2) + 54)).toEqual({ pitch: 51, top: 10 })
    // Three lanes, 20 px spare: 6 px more each, the 2 left over split (1 on top).
    expect(actPitch(3, actHeight(3), actHeight(3) + 20)).toEqual({ pitch: 40, top: 1 })
    // The lane holds its two lines whatever the labels: a label's box 1.5 px under its lane's top, a callout's 2.5 px over
    // the next lane's, an MD's leader over 4 px long.
    expect(ACT.mY - 6.5).toBe(1.5)
    expect(ACT.LH - (ACT.mY + ACT.cDy + 3.5)).toBe(2.5)
    expect(ACT.cDy - 7.7 - ACT.lead - (5 + ACT.lead)).toBeGreaterThan(4)
    expect(ACT.pitchMax).toBe(1.5 * ACT.LH)
    // No spare, or less than the panel needs (never under the natural pitch).
    expect(actPitch(3, actHeight(3), actHeight(3))).toEqual({ pitch: ACT.LH, top: 0 })
    expect(actPitch(3, actHeight(3), actHeight(3) - 10)).toEqual({ pitch: ACT.LH, top: 0 })
    expect(actPitch(0, actHeight(2), actHeight(2) + 9)).toEqual({ pitch: ACT.LH, top: 4 })
    // The layout at a pitch: the lanes that far apart, the drawing that much taller, every rule on the pixel grid, the
    // two lines of a lane centred in it (audit).
    for (const pitch of [ACT.LH, 41, ACT.pitchMax, 60]) {
      const L = layoutActivity({ W: 812, now: NOW, lanes: lanesOf(), ticks, keyText, measure, pitch })
      const P = Math.min(pitch, ACT.pitchMax)
      audit(L)
      expect(L.pitch).toBe(P)
      expect(L.rows.map((r) => r.y)).toEqual([0, 1, 2].map((i) => ACT.y0 + i * P))
      expect(L.H).toBe(actHeight(3) + 3 * (P - ACT.LH))
      for (const r of L.rows) expect(Number.isInteger(r.y + P)).toBe(true)
    }
  })

  it('the reported lanes (1440 × 900 and the 1280 × 800 split): Chennai’s Ma AD and the Rāhu MD each labelled whole, at its own diamond', () => {
    // The e2e's two charts, at 2026-12-08 14:25 IST (08:55 UT): Chennai 1980 runs Sa › Mo until its Ma AD begins
    // about 2026-10-26; the 1990 Ujjain chart's 18-year Rāhu MD begins about 2026-11-23.
    const now = 2461382.5 + (8 + 55 / 60) / 24
    const e2e: ChartInput[] = [
      { name: 'E2E Chennai 1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
      { name: 'E2E Cleared new person', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place: { name: 'Ujjain', lat: 23.1765, lon: 75.7885, elevation: 494, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
    ]
    const cs = e2e.map((i) => computeChart(i, settings))
    const kids = new Map<string, DashaPeriod[]>()
    const childOf = (c: ChartResult) => (p: DashaPeriod) => p.children ?? kids.get(`${c.input.name}|${p.path.join('/')}`)
    for (const c of cs)
      for (const md of c.dashas.vimshottari.periods) {
        if (md.endJdUt <= now - ACT.back || md.startJdUt > now + ACT.ahead + 1) continue
        const ads = md.children ?? expandDasha({ parent: md, depth: 1, jdBirthUt: c.dashas.vimshottari.jdBirthUt, settings })
        kids.set(`${c.input.name}|${md.path.join('/')}`, ads)
        for (const ad of ads) if (ad.endJdUt > now - ACT.back && ad.startJdUt < now + ACT.ahead + 1) kids.set(`${c.input.name}|${ad.path.join('/')}`, expandDasha({ parent: ad, depth: 1, jdBirthUt: c.dashas.vimshottari.jdBirthUt, settings }))
      }
    const lanes = cs.map((c, i) => ({ id: `e${i}`, name: c.input.name, changes: changesBetween(c.dashas.vimshottari.periods, now - ACT.back, now + ACT.ahead, childOf(c)) }))
    const changeOf = (i: number, lvl: string, key: string) => lanes[i]!.changes.find((e) => e.lvl === lvl && changeKey(e) === key)
    const maAd = changeOf(0, 'AD', 'Ma')
    const raMd = changeOf(1, 'MD', 'Ra')
    expect(maAd && maAd.jd < now && maAd.jd > now - 50).toBe(true)
    expect(raMd && raMd.jd < now && raMd.jd > now - 20).toBe(true)
    // Updated (QA U7b f2): the split's widths are the ones Home draws now, 452 px at 1440 × 900 (its narrowest: side by side
    // needs a 760 px library, 812 there) and 457 at 1280 × 800 (both measured in the e2e, `lanesInShot`), where the gutter
    // draws `E2E Cleared new person` whole; 420, an older split's, is no width Home draws.
    for (const W of [740, 600, 500, 457, 456, 452]) {
      const L = layoutActivity({ W, now, lanes, ticks: [], keyText, measure })
      audit(L, now)
      const own = (i: number, e: DashaChange) => {
        const m = L.rows[i]!.marks.find((k) => k.cl.items.includes(e))!
        return { m, label: L.rows[i]!.labels.find((l) => l.of === r1(m.cl.x)) }
      }
      // Every marker labelled (final check #2: the Rāhu MD was bare, `Ma AD` set on its left after a ◇).
      expect(L.bare, `W ${W}`).toEqual([])
      // The panel's form: the PDs' keys alone at every width (whole, `Su PD` has no room between Su's ◇ and the Rāhu MD's
      // ◆, 23 px on); the MD and AD labels whole at every width (QA round 1: from 500 down the panel had fallen to keys
      // alone, the Rāhu MD written `Ra` like an AD).
      expect(L.form, `W ${W}`).toBe('md-ad')
      // Chennai's Ma AD: a PD lies within its whole label's width on its right, so it hangs under its diamond (never on
      // its left, after the ◇ before it).
      const ma = own(0, maAd!)
      expect(ma.label, `W ${W}`).toMatchObject({ key: 'Ma', full: true, side: 'below', cross: false })
      // The second chart's Rāhu MD, 15 days before now with a PD just before it and the now line close on its right: at
      // 740 under its diamond, on its own lane's callout line, left of the now line (never above it, at the lane above's
      // height, as the cohesion review found it, nor bare, as final check #2 did). Narrower, the room left of the now line
      // would cost the Su PD before it its label (600), then is not there at all (500 down: its leader would lean more
      // than 12 px): `Ra MD` stays beside its diamond and crosses the now line, which breaks around it.
      const ra = own(1, raMd!)
      expect(ra.label, `W ${W}`).toMatchObject({ key: 'Ra', full: true, side: W >= 740 ? 'below' : 'right', cross: W < 740 })
      expect(L.now.length, `W ${W}`).toBe(W >= 740 ? 1 : 2)
      if (W >= 740) expect(ra.label!.y, `W ${W}`).toBeGreaterThan(L.rows[1]!.cy)
    }
  })

  it('keeps every MD and AD label whole on every day of a year, at every width Home draws (QA round 1: keys alone, `Ra`, read as an AD)', () => {
    // The five charts of these tests over 2027, every fourth day, in the panels the e2e shoots (the 1440 and 1280 single
    // column, the split's lanes, zoomed): every rule of the audit holds, no MD or AD is ever left to its tooltip or written
    // without its level, and the now line breaks only around an MD or AD label.
    const e2e: ChartInput[] = [
      { name: 'E2E Chennai 1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
      { name: 'E2E Cleared new person', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place: { name: 'Ujjain', lat: 23.1765, lon: 75.7885, elevation: 494, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
    ]
    const all = [...charts, ...e2e.map((i) => computeChart(i, settings))]
    const t0 = 2461406.5 // 2027-01-01
    const kids = new Map<string, readonly DashaPeriod[]>()
    for (const c of all)
      for (const md of c.dashas.vimshottari.periods) {
        if (md.endJdUt <= t0 - ACT.back || md.startJdUt > t0 + 366 + ACT.ahead) continue
        for (const ad of md.children ?? []) if (ad.endJdUt > t0 - ACT.back && ad.startJdUt < t0 + 366 + ACT.ahead) kids.set(`${c.input.name}|${ad.path.join('/')}`, expandDasha({ parent: ad, depth: 1, jdBirthUt: c.dashas.vimshottari.jdBirthUt, settings }))
      }
    const childOf = (c: ChartResult) => (p: DashaPeriod) => p.children ?? kids.get(`${c.input.name}|${p.path.join('/')}`)
    let mdad = 0
    let crossed = 0
    for (let d = 0; d < 366; d += 4) {
      const now = t0 + d + 0.37
      const lanes = all.map((c, i) => ({ id: `s${i}`, name: c.input.name, changes: changesBetween(c.dashas.vimshottari.periods, now - ACT.back, now + ACT.ahead, childOf(c)) }))
      for (const [W, group] of [
        [952, lanes.slice(0, 3)],
        [740, lanes.slice(3)],
        [600, lanes.slice(1, 4)],
        [456, lanes.slice(2)],
        [420, [lanes[0]!, lanes[4]!]],
      ] as const) {
        const L = layoutActivity({ W, now, lanes: group, ticks, keyText, measure })
        audit(L, now)
        for (const r of L.rows)
          for (const m of r.marks) {
            if (m.cl.top.lvl === 'PD') continue
            mdad += 1
            expect(m.bare, `day ${d}, W ${W}: ${r.full}'s ${m.cl.top.lvl} at ${m.cl.x.toFixed(1)} has its label`).toBe(false)
            const l = r.labels.find((x) => x.of === r1(m.cl.x))!
            expect(l.full).toBe(true)
            if (l.cross) crossed += 1
          }
      }
    }
    // The year holds many MD and AD changes, a few of them within a label's width before today.
    expect(mdad).toBeGreaterThan(300)
    expect(crossed).toBeGreaterThan(0)
    expect(crossed).toBeLessThan(mdad / 10)
  })

  it('gives a change on the window’s last day its whole label: the axis ends `tail` px inside the panel', () => {
    // An AD on the last day, a PD 6 days before it: the AD hangs `Ke AD` under its diamond, its leader leaning 12 px at
    // most, the label inside the panel; the PD's key gives way where it must (QA round 1: an AD in the window's last week
    // had room for its key alone, and the panel fell to keys alone).
    for (const W of [952, PANEL, 456]) {
      for (const pd of [null, 174, 170]) {
        const L = lay([...(pd === null ? [] : [per('PD', pd, ['Ve', 'Me', 'Ra'])]), per('AD', ACT.ahead, ['Ve', 'Ke'])], W)
        audit(L)
        const ad = adOf(L)!
        expect(ad, `W ${W}, PD ${pd}`).toMatchObject({ key: 'Ke', full: true, side: 'below' })
        expect(ad.x + ad.w).toBeLessThanOrEqual(W)
        expect(L.rows[0]!.marks.at(-1)!.cl.x).toBeCloseTo(W - L.tail, 5)
      }
    }
  })

  it('stops the month gridlines and the now line at every label’s knock-out, the space between its words included', () => {
    // QA round 1: the gridline of a month start ran between `Ma` and `AD` (the halo around the glyphs' ink, 2 px, is
    // narrower than the word space). A tick placed in the word space of a label beside its marker, and one under a
    // callout: each stops at the label's box 2 px wider each side, ascender to descender, and resumes past it.
    const changes = [per('AD', 40, ['Ve', 'Ma']), per('PD', 74.25, ['Ve', 'Ma', 'Ra']), per('AD', 80, ['Ve', 'Ra'])]
    const plain = lay(changes)
    const [ma, ra] = [plain.rows[0]!.labels.find((l) => l.key === 'Ma')!, plain.rows[0]!.labels.find((l) => l.key === 'Ra' && l.lvl === 'PD')!]
    expect(ma).toMatchObject({ side: 'right', full: true })
    const jdAt = (x: number): number => NOW - ACT.back + ((x - plain.G) / (PANEL - plain.G - plain.tail)) * (ACT.back + ACT.ahead)
    // The word space of `Ma AD` (the key 12.6 px, then the space), and the middle of the callout under the PD.
    const gapX = ma.x + ma.kw + 1.5
    const L = lay(changes)
    const withTicks = layoutActivity({ W: PANEL, now: NOW, lanes: [{ id: 'x', name: 'Ananya', changes }], ticks: [{ jd: jdAt(gapX), label: 'Jan' }, ...(ra.side === 'below' ? [{ jd: jdAt(ra.x + ra.w / 2), label: 'Feb' }] : [])], keyText, measure })
    audit(withTicks)
    expect(L.rows[0]!.labels).toEqual(withTicks.rows[0]!.labels)
    for (const t of withTicks.ticks) {
      const l = withTicks.rows[0]!.labels.find((x) => x.x - 2 < t.x && x.x + x.w + 2 > t.x)!
      const [, ky, , kh] = labelKnockout(l.x, l.y, l.w)
      // What is left of the gridline over or under the label is drawn where it reads as a line, 3 px at least
      // (`ACT.minPiece`): over a label on the markers' line 1.5 px remain, and under a callout of the last lane 1.5 px.
      const ends = [...(ky - ACT.y0 >= ACT.minPiece ? [[ACT.y0, ky]] : []), ...(withTicks.yb - ky - kh >= ACT.minPiece ? [[ky + kh, withTicks.yb]] : [])]
      expect(ends.length).toBe(1)
      expect(t.ys, `the gridline at ${t.x} under ${textOf(l)}`).toEqual(ends)
    }
    expect(withTicks.ticks).toHaveLength(ra.side === 'below' ? 2 : 1)
    // The pieces of a line: whole where no box lies on it; boxes off its x leave it whole; overlapping boxes cut once.
    expect(linePieces(10.5, 0, 40, [])).toEqual([[0, 40]])
    expect(linePieces(10.5, 0, 40, [[11.2, 5, 20, 10]])).toEqual([[0, 40]])
    expect(linePieces(10.5, 0, 40, [[0, 5, 20, 10], [8, 12, 5, 6], [10, 30, 4, 20]])).toEqual([
      [0, 5],
      [18, 30],
    ])
    // A piece shorter than `min` is left out (a speck between two labels, or over the first lane's).
    expect(linePieces(10.5, 0, 40, [[0, 2, 20, 10], [0, 13, 20, 10]], 3)).toEqual([[23, 40]])
  })

  it('says the running period’s end on a lane with no change in the window, right of today, before a timeline’s end', () => {
    // Updated (Wave 2A close, U7b): `MD through 2033-04-22`; the lane writes the row's `until` (the next MD begins on
    // that date, which `through` would include; one wording per screen). The text is the caller's (ActivityLanes).
    const through = { key: 'Sa', rest: 'MD until 2033-04-22' }
    const L = layoutActivity({ W: 812, now: NOW, lanes: [{ id: 'q', name: 'Quiet', changes: [], through }], ticks, keyText, measure })
    audit(L)
    const r = L.rows[0]!
    expect(r.marks).toEqual([])
    expect(r.thru).toEqual({ x: r1(L.nowX + 8), w: r1(labelWidth(`${through.key} ${through.rest}`, measure)), ...through })
    expect(r.thru!.x + labelWidth(`${through.key} ${through.rest}`, measure)).toBeLessThanOrEqual(L.W - 4)
    // A lane with changes draws them, not the line; a lane without `through` stays empty.
    expect(layoutActivity({ W: 812, now: NOW, lanes: [{ ...lanesOf()[0]!, through }], ticks, keyText, measure }).rows[0]!.thru).toBeNull()
    expect(layoutActivity({ W: 812, now: NOW, lanes: [{ id: 'q', name: 'Quiet', changes: [] }], ticks, keyText, measure }).rows[0]!.thru).toBeNull()
    // The timeline ends 20 days ahead: no room right of today before its cap, so the line goes left of today.
    const E = layoutActivity({ W: 812, now: NOW, lanes: [{ id: 'q', name: 'Quiet', changes: [], through, end: NOW + 20 }], ticks, keyText, measure })
    expect(E.rows[0]!.thru!.x).toBe(r1(E.G + ACT.clear))
    expect(E.rows[0]!.thru!.x + labelWidth(`${through.key} ${through.rest}`, measure)).toBeLessThan(E.nowX - 2)
  })

  it('keys only the levels the trees have, and "stacked = several" only when a stacked marker is drawn', () => {
    // An AD and a PD half a day apart: one marker with a stacked outline behind it.
    const stacked: ActLane[] = [{ id: 's', name: 'Stacked', changes: [per('AD', 30, ['Ve', 'Ke']), per('PD', 30.5, ['Ve', 'Ke', 'Ve'])] }]
    const lay2 = (levels: number, lanes: readonly ActLane[]): ActLayout => layoutActivity({ W: 952, now: NOW, lanes, ticks, keyText, measure, levels })
    const keys = (levels: number, lanes: readonly ActLane[] = []): string[] => lay2(levels, lanes).key.map((k) => k.text)
    expect(lay2(3, stacked).rows[0]!.marks.map((m) => m.stack !== null)).toEqual([true])
    expect(keys(3, stacked)).toEqual(['MD', 'AD', 'PD', 'stacked = several', 'faded = passed'])
    expect(keys(6, stacked)).toEqual(keys(3, stacked))
    expect(keys(3)).toEqual(['MD', 'AD', 'PD', 'faded = passed'])
    expect(keys(2)).toEqual(['MD', 'AD', 'faded = passed'])
    expect(keys(1)).toEqual(['MD', 'faded = passed'])
    // Leaving it out only shortens the line: the key's height is the same either way.
    expect(lay2(3, stacked).keyH).toBe(lay2(3, []).keyH)
    // The plot and the key are two drawings; together the height the column's budget counts on.
    const L = layoutActivity({ W: 952, now: NOW, lanes: lanesOf(), ticks, keyText, measure })
    expect(L.plot).toBe(L.yb + ACT.plotH)
    expect(L.H).toBe(L.plot + L.keyH)
    expect(L.H).toBe(actHeight(3))
  })

  /**
   * The axis's labels, written out again: each inside the panel (4 px), its tick more than 24 px from the now line, its
   * box `ACT.gap` clear of `today` and of every other label; the year written once, on January, else on the first
   * month of that year whose dated form (`Feb 2027`) has room by those rules, and on none only where no month of that
   * year has room for it.
   */
  const axisAudit = (L: ActLayout, T: readonly ActTick[], now: number, W: number, tag: string): void => {
    const box = (x: number, text: string): [number, number] => [x + 3, x + 3 + measure(text, ACT.tickFs, 400)]
    const tw = measure('today', ACT.tickFs, 600)
    // the axis's x of an instant, as the layout places it (the gutter, the window, the tail)
    const X = (jd: number): number => L.G + ((jd - (now - ACT.back)) / (ACT.back + ACT.ahead)) * (W - L.G - L.tail)
    const offNow = (jd: number): boolean => Math.abs(X(jd) - X(now)) > 24
    const boxes: [number, number, string][] = [[L.nowX - tw / 2, L.nowX + tw / 2, 'today']]
    expect(L.ticks).toHaveLength(T.length)
    T.forEach((tick, i) => {
      const t = L.ticks[i]!
      expect(t.x, `${tag}: the tick of ${tick.label}`).toBe(Math.round(X(tick.jd)) + 0.5)
      if (!t.label) return
      const [l, r] = box(t.x, t.label)
      expect(r, `${tag}: ${t.label} inside the panel`).toBeLessThanOrEqual(W - 4)
      expect(offNow(tick.jd), `${tag}: ${t.label} off the now line`).toBe(true)
      for (const [p, q, o] of boxes) expect(r + ACT.gap <= p || l >= q + ACT.gap, `${tag}: ${t.label} [${l.toFixed(1)}, ${r.toFixed(1)}] against ${o} [${p.toFixed(1)}, ${q.toFixed(1)}]`).toBe(true)
      boxes.push([l, r, t.label])
    })
    // The year: the ticks in the window, in order, against the labels drawn.
    const shown = T.map((t, i) => ({ t, d: L.ticks[i]! }))
    const alone = (s: { t: ActTick; d: { x: number } }, text: string): boolean => {
      const [l, r] = box(s.d.x, text)
      return r <= W - 4 && offNow(s.t.jd) && (r + ACT.gap <= L.nowX - tw / 2 || l >= L.nowX + tw / 2 + ACT.gap)
    }
    for (const { t: jan, d: janD } of shown.filter((s) => s.t.jan)) {
      const ofYear = shown.filter((s) => s.t.year === jan.year && s.t.jd >= jan.jd)
      const year = String(jan.year)
      const carriers = ofYear.filter((s) => s.d.label?.includes(year))
      expect(carriers.length, `${tag}: ${year} written at most once`).toBeLessThanOrEqual(1)
      if (janD.label !== null) {
        expect(janD.label, `${tag}: January drawn is the year`).toBe(year)
        continue
      }
      // January dropped: the first later month of the year whose dated form has room (by the rules above) carries it.
      const first = ofYear.find((s) => !s.t.jan && s.t.dated !== undefined && alone(s, s.t.dated))
      if (first) expect(first.d.label, `${tag}: ${year} on the first month with room for it`).toBe(first.t.dated)
      else expect(carriers, `${tag}: no month of ${year} has room for its year`).toEqual([])
    }
  }

  it('writes the year on the first month with room for it when January’s label is dropped beside today: 1280 × 800, 9 December (QA f2)', () => {
    // The 1280 × 800 split's lanes panel (456 px; e2e 34-home-1280x800), the e2e's two lanes, now 2026-12-09 09:26 UT:
    // 1 January lies under 24 px after the now line, so its label `2027` is dropped; February writes the year.
    const now = 2461383.5 + (9 + 26 / 60) / 24
    const W = 456
    const T = monthStarts(now - ACT.back, now + ACT.ahead)
    const lanes = [
      { id: 'a', name: 'E2E Chennai 1980', changes: [] },
      { id: 'b', name: 'E2E Cleared new person', changes: [] },
    ]
    const L = layoutActivity({ W, now, lanes, ticks: T, keyText, measure })
    const jan = L.ticks[T.findIndex((t) => t.jan)]!
    expect(jan.x - L.nowX).toBeGreaterThan(0)
    expect(jan.x - L.nowX).toBeLessThanOrEqual(24)
    expect(jan.label).toBeNull()
    const after = L.ticks.filter((t) => t.x > L.nowX && t.label !== null).map((t) => t.label)
    expect(after[0]).toBe('Feb 2027')
    expect(L.ticks.filter((t) => t.label?.includes('2027'))).toHaveLength(1)
    axisAudit(L, T, now, W, '1280 × 800, 9 December')
    // under Devanagari numerals the year is `२०२७` (as January's own label writes it), the month a word
    const D = monthStarts(now - ACT.back, now + ACT.ahead, 'devanagari')
    const LD = layoutActivity({ W, now, lanes, ticks: D, keyText, measure })
    expect(LD.ticks.filter((t) => t.x > LD.nowX && t.label !== null)[0]!.label).toBe('Feb २०२७')
  })

  it('the axis over 360 seeded days and widths: every label inside, off the now line, clear of today and of each other; the year written wherever a month has room for it', () => {
    // Property over generated (now, width, gutter) triples, not pinned instants: now over two years (every day of the
    // weeks around 1 January among them), the widths Home draws (the split's 380 to the 1440 tier's 1100), the gutter
    // from a short name to a long one.
    let seed = 20261209
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    const names = ['Ana', 'E2E Chennai 1980', 'E2E Cleared new person', 'A chart with a long name that cannot fit']
    let dropped = 0
    let carried = 0
    for (let k = 0; k < 360; k++) {
      // a third of the days within 30 days of 1 January 2027 or 2028, the rest anywhere in 2026-06 … 2028-06
      const near = k % 3 === 0
      const now = near ? (k % 2 ? 2461406.5 : 2461771.5) + (rnd() - 0.5) * 60 : 2461192.5 + rnd() * 730
      const W = Math.round(380 + rnd() * 720)
      const name = names[Math.floor(rnd() * names.length)]!
      const T = monthStarts(now - ACT.back, now + ACT.ahead)
      const L = layoutActivity({ W, now, lanes: [{ id: 'x', name, changes: [] }], ticks: T, keyText, measure })
      const tag = `now ${now.toFixed(2)}, W ${W}, ${name}`
      axisAudit(L, T, now, W, tag)
      const j = T.findIndex((t) => t.jan)
      if (j >= 0 && L.ticks[j]!.label === null) {
        dropped += 1
        if (L.ticks.some((t) => t.label !== null && t.label.includes(String(T[j]!.year)))) carried += 1
      }
    }
    // the property bites: Januaries were dropped, and their years written on a later month
    expect(dropped).toBeGreaterThan(20)
    expect(carried).toBeGreaterThan(20)
  })

  it('drops a month label that would leave the panel or sit on today, never clips it', () => {
    const W = 360
    const L = layoutActivity({ W, now: NOW, lanes: lanesOf(), ticks, keyText, measure })
    audit(L)
    // Dec starts 6.5 days before now: within 24 px of the now line, so it is a tick without a label.
    const dec = L.ticks.find((t) => t.x < L.nowX && L.nowX - t.x < 24)
    expect(dec?.label).toBeNull()
    expect(L.ticks.filter((t) => t.label).length).toBeGreaterThan(3)
  })

  it('wraps the key inside a narrow panel (from the left edge when one line fits there), and reports an overrun only when one item is wider than the line', () => {
    // An AD and a PD half a day apart: a stacked marker at every width, so the whole key is drawn.
    const stacked: ActLane[] = [{ id: 's', name: 'Stacked', changes: [per('AD', 30, ['Ve', 'Ke']), per('PD', 30.5, ['Ve', 'Ke', 'Ve'])] }]
    const wide = layoutActivity({ W: 952, now: NOW, lanes: stacked, ticks, keyText, measure })
    expect(wide.key.every((k) => k.y === 0)).toBe(true)
    // In a 300 px panel: wrapped, every item inside.
    const L = layoutActivity({ W: 300, now: NOW, lanes: stacked, ticks, keyText, measure })
    expect(L.keyOverrun).toBe(0)
    expect(L.key.map((k) => k.text)).toEqual(['MD', 'AD', 'PD', 'stacked = several', 'faded = passed'])
    expect(L.key.at(-1)!.y).toBeGreaterThan(0)
    expect(L.H).toBe(ACT.y0 + ACT.LH + 34 + L.key.at(-1)!.y)
    for (let i = 1; i < L.key.length; i++) {
      const [p, k] = [L.key[i - 1]!, L.key[i]!]
      if (k.y === p.y) expect(k.x).toBeGreaterThan(p.tx)
      else expect(k.x).toBe(L.G)
    }
    expect(layoutActivity({ W: 150, now: NOW, lanes: stacked, ticks, keyText, measure }).keyOverrun).toBeGreaterThan(0)
    // One line from the gutter passes the edge but one line from the panel's left edge fits (the lanes beside Coming up,
    // a long name widening the gutter): the key starts at the left edge, one line, whichever layout drew it last.
    const line = (K: ActLayout): number => K.key.at(-1)!.tx + measure(K.key.at(-1)!.text, ACT.keyFs, 400) - K.key[0]!.x
    const span = line(wide)
    const side = layoutActivity({ W: Math.ceil(span) + 40, now: NOW, lanes: [{ ...stacked[0]!, name: 'Ananya Krishnamurthy' }], ticks, keyText, measure })
    expect(side.G + span).toBeGreaterThan(side.W)
    expect(side.key[0]!.x).toBe(0)
    expect(side.key.every((k) => k.y === 0)).toBe(true)
    expect(side.keyOverrun).toBe(0)
    expect(side.H).toBe(actHeight(1))
  })

  it('fits text by whole code points and labels the months', () => {
    expect(fitText('Short', 100, 10, 400, measure)).toBe('Short')
    const cut = fitText('Āśleṣā Viṃśottarī', 50, 10, 400, measure)
    expect(cut.endsWith('…')).toBe(true)
    expect(measure(cut, 10, 400)).toBeLessThanOrEqual(50)
    expect(fitText('Anything', 1, 10, 400, measure)).toBe('…')
    expect(monthTickLabel(2027, 1, 'latin')).toBe('2027')
    expect(monthTickLabel(2026, 10, 'latin')).toBe('Oct')
    expect(monthTickLabel(2026, 12, 'latin')).toBe('Dec')
    // Under Devanagari numerals the year is written as the time bar's axis writes it (QA: Home's lanes wrote `2027`
    // beside `२०२७-०१-१८`); the month's name is a word.
    expect(monthTickLabel(2027, 1, 'devanagari')).toBe('२०२७')
    expect(monthTickLabel(2026, 10, 'devanagari')).toBe('Oct')
  })

  it('ends a lane whose computed timeline ends in the window: a cap there, no label past it; no cap for an end outside the window', () => {
    const lane = lanesOf()[1]!
    const end = NOW + 100.3
    const W = 952
    const L = layoutActivity({ W, now: NOW, lanes: [{ ...lane, end, changes: lane.changes.filter((e) => e.jd < end) }], ticks, keyText, measure })
    audit(L)
    const r = L.rows[0]!
    const X = (jd: number): number => L.G + ((jd - (NOW - ACT.back)) / (ACT.back + ACT.ahead)) * (W - L.G - L.tail)
    expect(r.endX).toBe(Math.round(X(end)) + 0.5)
    for (const l of r.labels) expect(l.x + widthOf(l)).toBeLessThan(r.endX! - ACT.capH / 2)
    // The cap and the dashed run before it are keyed (final check: two marks the legend did not name), last, on the
    // key's one line; a panel with no end in its window keys neither.
    expect(L.key.at(-1)).toMatchObject({ kind: 'end', text: ACT_END_KEY })
    expect(L.keyH).toBe(layoutActivity({ W, now: NOW, lanes: [lane], ticks, keyText, measure }).keyH)
    expect(layoutActivity({ W, now: NOW, lanes: [lane], ticks, keyText, measure }).key.some((k) => k.text === ACT_END_KEY)).toBe(false)
    // Past the window's right edge, before its left edge, or no end given: nothing to cap.
    for (const e of [NOW + ACT.ahead + 1, NOW - ACT.back - 1, null, undefined]) expect(layoutActivity({ W, now: NOW, lanes: [{ ...lane, end: e }], ticks, keyText, measure }).rows[0]!.endX).toBeNull()
  })

  it('counts down as the Daśā view does (civil days, `in 1y 3m` from a year on): one instant, one string on both screens', () => {
    // Cohesion review (U7b): the Ju PD of 2027-01-18 read `in 1 mo 10 d` on Home and `in 41d` in the Daśā view. Home now
    // makes the Daśā view's own call (its Status column, period inspector and Next changes: the shared formatCountdown
    // with `yearsMonths`, DESIGN §2.2 `in 99 d`), and writes no unit of its own.
    const IST = { kind: 'iana', zone: 'Asia/Kolkata' } as const
    // 2026-12-07 17:30 IST; each target at the same wall time.
    const at = (y: number, m: number, d: number): number => (Date.UTC(y, m - 1, d, 12) - Date.UTC(2026, 11, 7, 12)) / 86_400_000 + NOW
    expect(changeCountdown(NOW, at(2026, 12, 8), IST).text).toBe('in 1 d')
    expect(changeCountdown(NOW, at(2027, 1, 17), IST).text).toBe('in 41 d')
    expect(changeCountdown(NOW, at(2027, 12, 6), IST).text).toBe('in 364 d')
    expect(changeCountdown(NOW, at(2027, 12, 7), IST).text).toBe('in 1y 0m')
    expect(changeCountdown(NOW, at(2028, 2, 6), IST).text).toBe('in 1y 1m')
    expect(changeCountdown(NOW, at(2050, 4, 20), IST).text).toBe('in 23y 4m')
    // Under 24 h of elapsed time the clock form, across midnight too (SCOPE ruling 12: 17:30 to 00:42 the next day is
    // `in 7h 12m`, never `in 1 d`); a moment passed reads `… ago`; numerals follow the setting.
    expect(changeCountdown(NOW, NOW + 0.1, IST).text).toBe('in 2h 24m')
    expect(changeCountdown(NOW, NOW + 0.3, IST).text).toBe('in 7h 12m')
    expect(changeCountdown(NOW, NOW - 3, IST).text).toBe('3 d ago')
    expect(changeCountdown(NOW, at(2027, 1, 17), IST, 'devanagari').text).toBe('in ४१ d')
    expect(changeCountdown(NOW, at(2050, 4, 20), IST).exact).toMatch(/^\d+d \d+h \d\dm \d\ds from now$/)
    // Exactly the Daśā view's string for every instant (components/DashaInspector Next changes, components/Dasha Status).
    for (const d of [0.1, 0.3, 1, 40, 41, 61, 364.4, 400, 4000, -3])
      for (const n of ['latin', 'devanagari'] as const) expect(changeCountdown(NOW, NOW + d, IST, n)).toEqual(formatCountdown(NOW, NOW + d, IST, { yearsMonths: true, numerals: n }))
  })

  it('says the time left as the Daśā view’s Remaining does (`1y 11m 11d left`), the clock form under 24 h', () => {
    const IST = { kind: 'iana', zone: 'Asia/Kolkata' } as const
    const at = (y: number, m: number, d: number): number => (Date.UTC(y, m - 1, d, 12) - Date.UTC(2026, 11, 7, 12)) / 86_400_000 + NOW
    expect(timeLeft(NOW, at(2028, 11, 18), IST)).toBe('1y 11m 11d left')
    expect(timeLeft(NOW, at(2027, 1, 17), IST)).toBe('1m 10d left')
    expect(timeLeft(NOW, at(2027, 3, 1), IST)).toBe('2m 22d left')
    expect(timeLeft(NOW, at(2027, 12, 7), IST)).toBe('1y 0m 0d left')
    expect(timeLeft(NOW, at(2033, 4, 22), IST)).toBe('6y 4m 15d left')
    expect(timeLeft(NOW, at(2026, 12, 16), IST)).toBe('9d left')
    // Under 24 h of elapsed time: hours and minutes, across midnight too (display §9.6.3, SCOPE ruling 12).
    expect(timeLeft(NOW, NOW + 0.1, IST)).toBe('2h 24m left')
    expect(timeLeft(NOW, NOW + 0.3, IST)).toBe('7h 12m left')
    expect(timeLeft(NOW, NOW + 0.01, IST)).toBe('14m left')
    expect(timeLeft(NOW, at(2028, 11, 18), IST, 'devanagari')).toBe('१y ११m ११d left')
    expect(timeLeft(NOW, NOW - 1, IST)).toBeNull()
    // Exactly the Daśā view's Remaining (components/DashaInspector: formatLeft), `left` after it.
    for (const d of [0.1, 0.3, 1, 40, 400, 4000]) expect(timeLeft(NOW, NOW + d, IST)).toBe(`${formatLeft(NOW, NOW + d, IST)!} left`)
  })

  it('writes the lagna word in the label mode’s script, as the chart header does (`मीन लग्न`, never `मीन lagna`)', () => {
    expect(lagnaWord('hi')).toBe('लग्न')
    // Updated (QA U7b f2, cohesion #23): the Latin word was `lagna` (`Pi Mīna lagna`), the app's one lower-case Latin
    // `lagna`, on the screen where the brief's caption writes `Lagna Pi 8°38′`; the earlier comment called `Karka lagna`
    // the chart header's form, but the header writes `Lagna Karka`. The term keeps its capital on every surface.
    expect(lagnaWord('iast')).toBe('Lagna')
    expect(lagnaWord('en')).toBe('Lagna')
    // The chart header's Devanagari gloss writes the same word, and its Latin line the same capital.
    const header = readFileSync(join(SRC, 'shell/ChartHeader.tsx'), 'utf8')
    expect(header).toContain(`लग्न`)
    expect(header).toContain('<span lang="sa-Latn">Lagna</span>')
  })

  it('gives the meters the elapsed share the Daśā view writes for the same instant (truncated, never rounded up)', () => {
    // PD Ra of the e2e chart on 2026-12-08: 33.76 % elapsed; the Daśā view writes `33% elapsed`, Home's meter said 34.
    expect(elapsedPercent(0.3376)).toBe(33)
    expect(elapsedPercent(0.999)).toBe(99)
    expect(elapsedPercent(0.29)).toBe(29)
    expect(elapsedPercent(0)).toBe(0)
    expect(elapsedPercent(1)).toBe(100)
    for (const f of [0.005, 0.1449, 0.5, 0.6651, 0.9999]) expect(`${elapsedPercent(f)}%`).toBe(formatPercent(f))
    // Both meters take it; neither rounds the fraction itself.
    for (const f of ['components/PrepBrief.tsx', 'shell/Library.tsx']) {
      const src = readFileSync(join(SRC, f), 'utf8')
      expect(src).toMatch(/aria-valuenow=\{elapsedPercent\(/)
      expect(src).not.toMatch(/aria-valuenow=\{Math\.round/)
    }
  })

  it('keeps the rank order of the time bar', () => {
    expect(LVL_RANK.MD).toBeLessThan(LVL_RANK.AD)
    expect(LVL_RANK.AD).toBeLessThan(LVL_RANK.PD)
  })
})

describe('what the engine cannot say: an unknown birth time, now past the computed timeline, a moment still to come', () => {
  const settings = mergeCalcSettings({})
  // 2026-12-07 12:00 UT
  const NOW = 2461382.0
  const place = { name: 'Kathmandu', lat: 27.7172, lon: 85.324, elevation: 1400, tz: 'Asia/Kathmandu' }
  const cast = (year: number, month: number, d: number, extra: Partial<ChartInput> = {}): ChartResult =>
    computeChart({ name: 'Case', dateTime: { year, month, day: d, hour: 3, minute: 3, second: 0 }, place, timeMode: 'zone', ...extra }, settings)
  const eager = (p: DashaPeriod): readonly DashaPeriod[] | undefined => p.children

  it('a known birth time: every fact stands, and the Viṃśottarī runs at now', () => {
    const c = cast(1995, 3, 3)
    expect(c.indeterminate ?? []).toEqual([])
    expect(isIndeterminate(c, 'lagna')).toBe(false)
    expect(moonFacts(c)).toEqual({ nakshatras: [c.bodies.Mo.nakshatra.index], pada: c.bodies.Mo.nakshatra.pada, signs: [c.bodies.Mo.sign] })
    // The titles' quarter is `pāda` (पाद), the word the Pañcāṅga, the Grahas table and the inspector use (cohesion
    // review: the row and brief titles wrote `pada`, the ārūḍha's word).
    expect(padaClause(moonFacts(c).pada, 'latin')).toBe(`, pāda ${c.bodies.Mo.nakshatra.pada}`)
    // The title's figure in the display's numerals, as the cell beside it (QA: `Moon Dhaniṣṭhā 4` under Devanagari).
    expect(padaClause(4, 'devanagari')).toBe(', pāda ४')
    const v = vimshottariState(c, NOW, eager)
    expect(v.kind).toBe('running')
    if (v.kind !== 'running') return
    expect(v.chain.length).toBeGreaterThanOrEqual(2)
    for (const p of v.chain) expect(p.startJdUt <= NOW && NOW < p.endJdUt).toBe(true)
  })

  it('an unknown birth time: no lagna, no pāda, no daśā tree; the seed candidates and the day’s nakṣatras instead', () => {
    const c = cast(1995, 3, 3, { timeKnown: false })
    for (const k of ['lagna', 'dashas.vimshottari', 'bodies.Mo.pada']) expect(isIndeterminate(c, k), k).toBe(true)
    const v = vimshottariState(c, NOW, eager)
    expect(v.kind).toBe('unknownTime')
    if (v.kind !== 'unknownTime') return
    const all = (c.unknownTime?.dashaCandidates ?? []).filter((x) => x.system === 'vimshottari')
    expect(v.candidates).toEqual(all)
    expect(v.candidates.length).toBeGreaterThan(0)
    const m = moonFacts(c)
    expect(m.pada).toBeNull()
    // One name for the state (`pāda varies`, as the header, Home's row and the palette write it), never `pāda unknown`.
    expect(padaClause(m.pada, 'latin')).toBe(', pāda varies (birth time unknown)')
    expect(padaClause(m.pada, 'devanagari')).toBe(', pāda varies (birth time unknown)')
    expect(m.nakshatras).toEqual([...new Set(c.unknownTime!.moonNakshatras.map((a) => a.value))])
    // Each candidate's nakṣatras are among the day's.
    for (const k of v.candidates) for (const n of k.nakshatras) expect(m.nakshatras).toContain(n)
    // The Moon's sign stands when the engine does not flag it, else the day's signs.
    expect(m.signs).toEqual(isIndeterminate(c, 'bodies.Mo.sign') ? [...new Set(c.unknownTime!.moonSigns.map((a) => a.value))] : [c.bodies.Mo.sign])
  })

  it('the brief caption’s Sun: its one sign, or on a saṃkrānti day of an unknown birth time the two signs it passes through (W8)', () => {
    // QA U7b f2: the caption wrote `—` under a plain title where the engine flags the Sun's sign (`bodies.Su.sign`), and
    // the Moon's day signs (`Cn/Le`) as a plain fact. Mid-April the Sun passes from Mīna into Meṣa (Meṣa saṃkrānti); on
    // the one day of the week that holds the ingress at this place the sign varies, on every other day it holds.
    const days = [10, 11, 12, 13, 14, 15, 16, 17].map((d) => ({ d, c: cast(1995, 4, d, { timeKnown: false }) }))
    const flagged = days.filter((x) => isIndeterminate(x.c, 'bodies.Su.sign'))
    expect(flagged.map((x) => x.d)).toHaveLength(1)
    const { d, c } = flagged[0]!
    expect(d).toBeGreaterThanOrEqual(13)
    expect(d).toBeLessThanOrEqual(15)
    // The two signs in time order, Mīna (11) then Meṣa (0): the known-time charts of the day before and the day after
    // say the same, independently of the arc.
    expect(sunSigns(c)).toEqual([11, 0])
    expect(cast(1995, 4, d - 1).bodies.Su.sign).toBe(11)
    expect(cast(1995, 4, d + 1).bodies.Su.sign).toBe(0)
    // Every other day, and every known time, states the one sign, never marked (a fact that cannot vary).
    for (const x of days) if (x.d !== d) expect(sunSigns(x.c)).toEqual([x.c.bodies.Su.sign])
    expect(sunSigns(cast(1995, 4, d))).toEqual([cast(1995, 4, d).bodies.Su.sign])
    // No arc that shows two signs: none named (the caption then writes `varies`, titled).
    const flat = { ...c, unknownTime: { ...c.unknownTime!, arcs: { ...c.unknownTime!.arcs, Su: { ...c.unknownTime!.arcs.Su, endLon: c.unknownTime!.arcs.Su.startLon } } } } as ChartResult
    expect(sunSigns(flat)).toEqual([])
    expect(SUN_SIGN_VARIES_TITLE).toBe('The birth time is unknown: the Sun changes sign over the birth date.')
    // The Sun's title in the words of the Moon's (shell/identity `moonOverDayTitle`), one grammar for both.
    expect(sunOverDayTitle(['Mīna', 'Meṣa'])).toBe('Sun in Mīna or Meṣa over the birth date (birth time unknown)')
    expect(sunOverDayTitle(['Karka', 'Siṃha'])).toBe(moonOverDayTitle(['Karka', 'Siṃha']).replace(/^Moon /, 'Sun '))
  })

  it('the brief’s States row: each state decided by its own engine key, never the whole `dignity` record (W14)', () => {
    // QA U7b r1q1: the row gated combustion, graha yuddha and the strong dignities on the coarse `dignity` key, which the
    // engine raises whenever any graha changes sign over the day, so on every such date it dropped states that hold all
    // day and wrote `They depend on the birth time` over them, beside a caption stating the Sun's sign as a fact.
    // Hand-worked (positions from the engine's noon chart; Lahiri, London, an unknown time):
    const london = { name: 'London', lat: 51.5074, lon: -0.1278, elevation: 11, tz: 'Europe/London' }
    const at = (y: number, m: number, d: number, tk = false): ChartResult =>
      computeChart({ name: 'Case', dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, place: london, timeMode: 'zone', timeKnown: tk }, settings)
    const shown = (c: ChartResult) => {
      const s = briefStates(c, DEFAULT_DISPLAY_SETTINGS)
      return { C: s.combust, R: s.retro, Yd: s.yuddha.map((y) => `${y.winner}>${y.winner === y.a ? y.b : y.a}`), strong: s.strong.map((x) => `${x.p} ${x.k}`), ak: s.ak ?? null, partial: s.partial }
    }
    // 20 Apr 1975 (the e2e three-seed chart): the Moon runs from Cancer into Leo (22.8° Cn at noon, ~13°/day), which
    // raises `dignity` and `vargas.D1.Mo.dignity`. All day the Sun is in Aries (6.2°: exalted), Jupiter in Pisces and
    // Venus in Taurus (own), Mercury 1.8° from the Sun (combust inside its 14° orb); no pair within 1°. The Moon's own
    // sign and the ātmakāraka (`karakas`, the Moon's degrees) are what the row leaves out.
    const apr20 = at(1975, 4, 20)
    expect(isIndeterminate(apr20, 'dignity')).toBe(true)
    expect(isIndeterminate(apr20, 'dignity.combustion.Me')).toBe(false)
    expect(shown(apr20)).toEqual({ C: ['Me'], R: [], Yd: [], strong: ['Su exalted', 'Ju own', 'Ve own'], ak: null, partial: true })
    // 3 Apr 1975: Mars passes from Capricorn (exalted) into Aquarius at about 0° (0.13° Aq at noon), raising `dignity`;
    // Jupiter (Pi 10.3°) is 9.3° from the Sun (Pi 19.6°), combust inside its 11° orb all day, Mercury debilitated in Pisces.
    expect(shown(at(1975, 4, 3))).toEqual({ C: ['Ju'], R: [], Yd: [], strong: ['Me debilitated', 'Ju own'], ak: null, partial: true })
    // 14 Apr 1975, the Meṣa saṃkrānti: the Sun (0.4° Ar at noon) and the Moon (2.1° Ta) change sign, so neither's dignity
    // is stated; Mercury (Pi 25.5°, 4.8° from the Sun) is debilitated and combust all day, Jupiter and Venus own.
    expect(shown(at(1975, 4, 14))).toEqual({ C: ['Me'], R: [], Yd: [], strong: ['Me debilitated', 'Ju own', 'Ve own'], ak: null, partial: true })
    // A day on which only the kārakas vary: every state stands but the ātmakāraka.
    expect(shown(at(1975, 4, 2))).toEqual({ C: ['Ju'], R: [], Yd: [], strong: ['Ma exalted', 'Me debilitated', 'Ju own'], ak: null, partial: true })
    // The same date at a known time: nothing is left out, the ātmakāraka named.
    const known = shown(at(1975, 4, 20, true))
    expect(known.partial).toBe(false)
    expect(known.ak).not.toBeNull()
    expect(known.strong).toContain('Mo own')
    // Graha yuddha by its members' own keys (unknown-time UT-7.2 (d) vectors, Chennai). 23 Aug 1987: Mars and Venus
    // are inside the 1° orb all day (0.97° → 0.37°) and Venus is the northern one by far at every sample, so the war
    // and its winner stand although `dignity` is flagged (the Moon's combustion). 27 Feb 1980: Mars (−0.40°/day) and
    // Jupiter (−0.13°/day), both retrograde, stay inside the 1° orb all day (0.146° at 00:00 IST, 0.119° at 24:00)
    // and pass exact conjunction at about 13:14 IST; Mars is north by at least 3.03° at every minute, so Mars wins by
    // `northernLatitude` all day. A pair that meets under a rule that reads no longitude is decided by its outcome
    // (docs/spec/unknown-time.md UT-7.2 `dignity` test (d)), so the war is stated. (Changed in the Wave 2A residue:
    // this expected `[]`, the old rule that flagged a meeting pair whatever its outcome. Checked independently with
    // pyswisseph: separation 0.1462° → 0.1188°, least 0.00004° at 13:14 IST, β(Ma) − β(Ju) ≥ 3.027°.)
    const chennai = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }
    const ch = (y: number, m: number, d: number): ChartResult =>
      computeChart({ name: 'Case', dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, place: chennai, timeMode: 'zone', timeKnown: false }, settings)
    const aug23 = ch(1987, 8, 23)
    expect(isIndeterminate(aug23, 'dignity')).toBe(true)
    expect(shown(aug23).Yd).toEqual(['Ve>Ma'])
    const feb27 = ch(1980, 2, 27)
    expect(feb27.dignity.yuddha.map((y) => `${y.a}-${y.b}`)).toEqual(['Ma-Ju'])
    expect(shown(feb27).Yd).toEqual(['Ma>Ju'])
    expect(shown(feb27).partial).toBe(true)
  })

  it('the brief’s flagged pañcāṅga limbs: `varies over the day` under the shared mark, titled with the limb (W16)', () => {
    // QA U7b r1q1: the brief wrote a plain grey `depends on the birth time` (the Daśā's wording) where the intake preview
    // writes `varies over the day`, dotted and titled, for the same flagged Tithi.
    expect(LIMB_VARIES_TEXT).toBe('varies over the day')
    expect(limbOverDayTitle('tithi')).toBe('The birth time is unknown: the tithi changes over the birth date.')
    expect(limbOverDayTitle('karaṇa')).toBe('The birth time is unknown: the karaṇa changes over the birth date.')
    const src = readFileSync(join(SRC, 'components/PrepBrief.tsx'), 'utf8')
    expect(src).not.toMatch(/'depends on the birth time'/)
    for (const [key, limb] of [
      ['vara', 'vāra'],
      ['tithi', 'tithi'],
      ['yoga', 'yoga'],
      ['karana', 'karaṇa'],
    ])
      expect(src).toMatch(new RegExp(`ind\\('panchanga\\.${key}'\\) \\? \\(?\\s*varies\\('${limb}'\\)`))
    // The brief reads the shared per-graha helpers, never the coarse record.
    expect(src).not.toMatch(/ind\('dignity'\)/)
  })

  it('the row’s Daśā now for an unknown birth time: the time bar’s two lines, what the birth time decides over what the engine offers', () => {
    const id = (x: string): string => x
    // QA U7b f2: the row wrote `1 Viṃśottarī seed` over `depends on the birth time`, read as one sentence (`1 Viṃśottarī
    // seed depends on the birth time`) under which the brief says the seed is the same all day; with two seeds the lines
    // read `2 Viṃśottarī seeds depends on …`. Now the time bar's words, line for line (TimeBar `UnknownChain`).
    expect(DASHA_DEPENDS).toBe('Daśā depends on the birth time')
    const one = unknownTimeDashaNote(1, false, id)
    expect([one.head, one.sub]).toEqual([DASHA_DEPENDS, '1 Viṃśottarī seed'])
    // What varies with one seed is its balance, never the seed.
    expect(one.title).toMatch(/one Viṃśottarī seed all day, but how much of its first mahādaśā is left at birth depends on the time$/)
    const two = unknownTimeDashaNote(2, false, (x) => x.replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)]!))
    expect([two.head, two.sub]).toEqual([DASHA_DEPENDS, '२ Viṃśottarī seeds'])
    expect(two.title).toBe('Birth time unknown: २ Viṃśottarī seeds over the birth date, one per nakṣatra the Moon passes through')
    // No seed: a Viṃśottarī seeded from the Lagna says so, as the time bar does; never `Viṃśottarī unavailable`.
    // Updated (cohesion #23): the term is capitalised in prose, `Lagna`, as the chart header, the inspector and every
    // other line name it; the lower-case `lagna` was Home's alone.
    expect(unknownTimeDashaNote(0, true, id)).toEqual({
      head: DASHA_DEPENDS,
      sub: 'Viṃśottarī seeded from the Lagna',
      title: 'The Viṃśottarī is seeded from the Lagna, which depends on the birth time; the birth time is unknown',
    })
    expect(unknownTimeDashaNote(0, false, id)).toEqual({ head: DASHA_DEPENDS, sub: 'Birth time unknown', title: undefined })
    // Neither line is a sentence that runs into the other: the first ends a clause, the second is a noun phrase.
    for (const n of [1, 2, 3]) expect(unknownTimeDashaNote(n, false, id).sub).toMatch(/^\d Viṃśottarī seeds?$/)
    // Over a real engine chart: the count is the engine's Viṃśottarī candidates.
    const c = cast(1995, 3, 3, { timeKnown: false })
    const v = vimshottariState(c, NOW, eager)
    if (v.kind !== 'unknownTime') throw new Error(v.kind)
    expect(unknownTimeDashaNote(v.candidates.length, false, id).sub).toBe(`${v.candidates.length} Viṃśottarī ${v.candidates.length === 1 ? 'seed' : 'seeds'}`)
  })

  it('the porthole’s phase: the engine’s, absent when it marks the phase indeterminate (the Moon full or new that day)', () => {
    const c = cast(1995, 3, 3)
    expect(moonPhaseOf(c)).toEqual(c.bodies.Mo.phase)
    // 24 April 2024 in Kathmandu: the Moon is full at 05:34 local, so over the birth date it waxes, then wanes.
    const full = cast(2024, 4, 24, { timeKnown: false })
    expect(isIndeterminate(full, 'bodies.Mo.phase')).toBe(true)
    expect(moonPhaseOf(full)).toBeNull()
    // An unknown time on a day the Moon stays waxing keeps its phase (the noon anchor's is the day's).
    const plain = cast(1995, 3, 3, { timeKnown: false })
    expect(isIndeterminate(plain, 'bodies.Mo.phase')).toBe(false)
    expect(moonPhaseOf(plain)).toEqual(plain.bodies.Mo.phase)
  })

  it('now past the computed timeline (to age 120: the tenth MD, the first lord’s second turn, ends past 120), and a chart cast for a moment still to come', () => {
    const old = cast(1880, 1, 1)
    const past = vimshottariState(old, NOW, eager)
    const tree = old.dashas.vimshottari
    const last = tree.periods.at(-1)!
    expect(past).toEqual({ kind: 'pastTimeline', jd: last.endJdUt, toAge: 120 })
    expect(last.endJdUt).toBeLessThan(NOW)
    // What ended is the computed timeline, not "a 120-year cycle": the nine lords from the birth balance end before age
    // 120, so the engine adds the first lord's second turn (cycle 2) and stops after it (dashas §1.5).
    expect(tree.periods).toHaveLength(10)
    expect(last.cycle).toBe(2)
    expect(last.key).toBe(tree.periods[0]!.key)
    expect(tree.periods[8]!.endYearsFromBirth).toBeLessThan(120)
    expect(last.endYearsFromBirth).toBeGreaterThan(120)
    const future = cast(2030, 6, 1)
    expect(vimshottariState(future, NOW, eager)).toEqual({ kind: 'notBegun', jd: future.dashas.vimshottari.jdBirthUt })
  })

  it('a shorter “Generate up to age”: the timeline ends at the MD that reaches 60, and the state names that age', () => {
    const s60 = mergeCalcSettings({ dasha: { dasha: { maxAgeYears: 60 } } })
    const c = computeChart({ name: 'Case', dateTime: { year: 1940, month: 6, day: 1, hour: 3, minute: 3, second: 0 }, place, timeMode: 'zone' }, s60)
    const tree = c.dashas.vimshottari
    const last = tree.periods.at(-1)!
    expect(last.endYearsFromBirth).toBeGreaterThanOrEqual(60)
    expect(tree.periods.at(-2)!.endYearsFromBirth).toBeLessThan(60)
    expect(vimshottariState(c, NOW, eager)).toEqual({ kind: 'pastTimeline', jd: last.endJdUt, toAge: 60 })
  })
})

describe('levels the tree does not have, and the end of the computed timeline', () => {
  // 2026-12-07 12:00 UT
  const NOW = 2461382.0
  const chennai = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }
  const varanasi = { name: 'Varanasi', lat: 25.3176, lon: 82.9739, elevation: 80, tz: 'Asia/Kolkata' }
  const input = (year: number, month: number, d: number, h: number, mi: number, place: ChartInput['place']): ChartInput => ({
    name: 'Case',
    dateTime: { year, month, day: d, hour: h, minute: mi, second: 0 },
    place,
    timeMode: 'zone',
  })
  /** Home's children: the eager levels, then what `expandDasha` gave (the DashaFeed's loads), by path. */
  const kids = (loaded: Map<string, DashaPeriod[]>) => (p: DashaPeriod) => p.children ?? loaded.get(p.path.join('/'))

  it('levels 1: the chain is the MD alone and complete (no AD ever comes); the next changes are MD changes over the rest of the timeline', () => {
    const settings = mergeCalcSettings({ dasha: { vimshottari: { levels: 1 } } })
    const c = computeChart(input(1980, 3, 15, 6, 45, chennai), settings)
    const tree = c.dashas.vimshottari
    expect(tree.maxLevels).toBe(1)
    expect(tree.periods.every((p) => p.children === undefined)).toBe(true)
    const childrenOf = kids(new Map())
    const v = vimshottariState(c, NOW, childrenOf)
    expect(v.kind).toBe('running')
    if (v.kind !== 'running') return
    expect(v.depth).toBe(1)
    expect(v.chain.map((p) => p.level)).toEqual([1])
    expect(chainPending(v, childrenOf)).toBe(false)
    const next = briefNext(tree.periods, NOW, childrenOf)
    expect(next.end).toBeNull()
    expect(next.changes.map((e) => e.lvl)).toEqual(['MD', 'MD'])
    for (const e of next.changes) expect(tree.periods).toContain(e.period)
  })

  it('levels 1, early in a 19-year MD: the second MD change lies past the old 25-year window, and is still found', () => {
    const settings = mergeCalcSettings({ dasha: { vimshottari: { levels: 1 } } })
    // Searched, not assumed: a chart whose running MD began within the last year and whose next two MDs end more than
    // 25 years from now (Sa 19 + Me 17, Ju 16 + Sa 19, Ra 18 + Ju 16).
    let found = null as null | { c: ChartResult; second: number }
    for (let y = 1950; y <= 2000 && !found; y++) {
      const c = computeChart(input(y, 1, 1, 6, 0, chennai), settings)
      const v = vimshottariState(c, NOW, (p) => p.children)
      if (v.kind !== 'running' || NOW - v.chain[0]!.startJdUt > 366) continue
      const next = briefNext(c.dashas.vimshottari.periods, NOW, (p) => p.children)
      const second = next.changes[1]
      if (second && second.jd - NOW > 366 * 25) found = { c, second: second.jd }
    }
    expect(found).not.toBeNull()
    expect(found!.second - NOW).toBeGreaterThan(366 * 25)
  })

  it('levels 2: MD › AD is complete (expandDasha has no PD level); the next changes need no PDs', () => {
    const settings = mergeCalcSettings({ dasha: { vimshottari: { levels: 2 } } })
    const c = computeChart(input(1980, 3, 15, 6, 45, chennai), settings)
    const tree = c.dashas.vimshottari
    expect(tree.maxLevels).toBe(2)
    const childrenOf = kids(new Map())
    const v = vimshottariState(c, NOW, childrenOf)
    expect(v.kind).toBe('running')
    if (v.kind !== 'running') return
    expect(v.depth).toBe(2)
    expect(v.chain.map((p) => p.level)).toEqual([1, 2])
    expect(chainPending(v, childrenOf)).toBe(false)
    // Asked anyway, the engine has nothing below the AD.
    expect(expandDasha({ parent: v.chain[1]!, depth: 1, jdBirthUt: tree.jdBirthUt, settings })).toEqual([])
    const next = briefNext(tree.periods, NOW, childrenOf)
    expect(next.end).toBeNull()
    expect(next.changes).toHaveLength(2)
    expect(next.changes.every((e) => e.lvl !== 'PD')).toBe(true)
  })

  it('the default levels: the chain waits for its PDs (pending) until they come, then is three deep', () => {
    const settings = mergeCalcSettings({})
    const c = computeChart(input(1980, 3, 15, 6, 45, chennai), settings)
    const tree = c.dashas.vimshottari
    const loaded = new Map<string, DashaPeriod[]>()
    const childrenOf = kids(loaded)
    const v0 = vimshottariState(c, NOW, childrenOf)
    expect(v0.kind === 'running' && v0.depth).toBe(3)
    expect(chainPending(v0, childrenOf)).toBe(true)
    if (v0.kind !== 'running') return
    const ad = v0.chain[1]!
    loaded.set(ad.path.join('/'), expandDasha({ parent: ad, depth: 1, jdBirthUt: tree.jdBirthUt, settings }))
    const v1 = vimshottariState(c, NOW, childrenOf)
    expect(v1.kind === 'running' && v1.chain.length).toBe(3)
    expect(chainPending(v1, childrenOf)).toBe(false)
  })

  it('near the end of the computed timeline: one change remains, and the end stands in for the second', () => {
    // Varanasi 1905-01-01 05:20: the tree (to age 120) ends in December 2027, inside Ra › Ma; only a PD change comes
    // before it (no MD or AD change), so the brief's second row is the end, never an empty placeholder.
    const settings = mergeCalcSettings({})
    const c = computeChart(input(1905, 1, 1, 5, 20, varanasi), settings)
    const tree = c.dashas.vimshottari
    const last = tree.periods.at(-1)!
    expect(last.endJdUt).toBeGreaterThan(NOW)
    expect(last.endJdUt - NOW).toBeLessThan(400)
    const loaded = new Map<string, DashaPeriod[]>()
    const childrenOf = kids(loaded)
    const v0 = vimshottariState(c, NOW, childrenOf)
    if (v0.kind !== 'running') throw new Error(`expected a running chain, got ${v0.kind}`)
    const ad = v0.chain[1]!
    loaded.set(ad.path.join('/'), expandDasha({ parent: ad, depth: 1, jdBirthUt: tree.jdBirthUt, settings }))
    const v = vimshottariState(c, NOW, childrenOf)
    expect(chainPending(v, childrenOf)).toBe(false)
    const next = briefNext(tree.periods, NOW, childrenOf)
    expect(next.changes).toHaveLength(1)
    expect(next.changes[0]!.lvl).toBe('PD')
    expect(next.changes[0]!.jd).toBe(next.changes[0]!.period.startJdUt)
    expect(next.end).toBe(last.endJdUt)
    // In the last PD of the timeline nothing changes before its end: the end alone.
    const lastPd = loaded.get(ad.path.join('/'))!.at(-1)!
    expect(lastPd.endJdUt).toBe(last.endJdUt)
    expect(briefNext(tree.periods, lastPd.startJdUt + 0.5, childrenOf)).toEqual({ changes: [], end: last.endJdUt })
  })
})

describe('Home: the lanes chosen, what Coming up leaves out, the brief’s empty picture', () => {
  const T = 2461382.5
  const lane = (id: string, ...days: number[]) => ({ id, changes: days.map((d) => ({ jd: T + d })) })

  it('draws the lanes of the charts whose next change comes soonest, the selected chart always among them, in the list’s order', () => {
    const all = [lane('a', -20, 50), lane('b', 10), lane('c', -40), lane('d', -3, 5, 30), lane('e', 10)]
    const ids = (cap: number, sel: string | null): string[] => pickLanes(all, cap, sel, T).map((l) => l.id)
    // Room for all: every chart, as listed.
    expect(ids(5, null)).toEqual(['a', 'b', 'c', 'd', 'e'])
    // Two lanes: d (5 days) and b (10 days; e ties with it and comes later in the list), in the list's order. A change
    // already passed does not count; a lane with no change ahead (c) comes last.
    expect(ids(2, null)).toEqual(['b', 'd'])
    expect(ids(4, null)).toEqual(['a', 'b', 'd', 'e'])
    // The selected chart keeps its lane, in place of the latest of the soonest; already among them, nothing changes.
    expect(ids(2, 'c')).toEqual(['c', 'd'])
    expect(ids(2, 'b')).toEqual(['b', 'd'])
    expect(ids(2, 'zz')).toEqual(['b', 'd'])
    expect(ids(0, 'c')).toEqual([])
    // So Coming up's first entry (the soonest change of all) always has a lane when one is drawn.
    expect(ids(1, null)).toEqual(['d'])
  })

  it('says how many of Coming up’s changes it shows, and over which charts', () => {
    expect(comingUpNote(4, 4, true, 'latin').text).toBe(`next ${ACT.ahead} days · all charts`)
    expect(comingUpNote(4, 4, false, 'latin').text).toBe(`next ${ACT.ahead} days · the charts in view`)
    const cut = comingUpNote(3, 5, true, 'latin')
    expect(cut.text).toBe(`next ${ACT.ahead} days · 3 of 5 shown`)
    expect(cut.title).toContain('3 soonest of the 5')
    expect(comingUpNote(3, 5, false, 'latin').title).toContain('the charts in view')
    expect(comingUpNote(0, 0, true, 'latin').text).toBe(`next ${ACT.ahead} days · all charts`)
  })

  it('writes the lower panels’ head notes in the display’s numerals (QA: `next 180 days` and `90 days back · 180 ahead` stayed Latin under Devanagari numerals)', () => {
    expect(lanesWindowNote('latin')).toBe(`${ACT.back} days back · ${ACT.ahead} ahead`)
    expect(lanesWindowNote('latin')).toBe('90 days back · 180 ahead')
    expect(lanesWindowNote('devanagari')).toBe('९० days back · १८० ahead')
    expect(moreLanesNote(1, 'latin')).toBe('1 more chart not shown')
    expect(moreLanesNote(3, 'latin')).toBe('3 more charts not shown')
    expect(moreLanesNote(3, 'devanagari')).toBe('३ more charts not shown')
    expect(comingUpNote(4, 4, true, 'devanagari').text).toBe('next १८० days · all charts')
    const cut = comingUpNote(3, 5, true, 'devanagari')
    expect(cut.text).toBe('next १८० days · ३ of ५ shown')
    expect(cut.title).toBe('The ३ soonest of the ५ daśā changes in the next १८० days across all charts; filter the library to narrow them')
    for (const t of [lanesWindowNote('devanagari'), moreLanesNote(12, 'devanagari'), cut.text, cut.title, comingUpNote(2, 2, false, 'devanagari').title]) expect(t).not.toMatch(/[0-9]/)
  })

  it('draws the brief’s empty picture on the drawn chart’s frame: 202 px between its centre lines, at every device scale', () => {
    // ChartView's frame (model/chartScene): x = y = snapStroke(pad, 1, dpr), w = snapStroke(pad + s, 1, dpr) − x.
    for (const dpr of [1, 1.5, 2, 3])
      for (const style of ['north', 'south', 'east'] as const) {
        const d = emptyFramePath(style, 202, 1, dpr)
        const fr = snapStroke(1, 1, dpr)
        const fe = snapStroke(203, 1, dpr)
        expect(d.startsWith(`M${fr} ${fr}H${fe}V${fe}H${fr}Z`), `${style} @${dpr}`).toBe(true)
        expect(fe - fr).toBe(202)
      }
    expect(emptyFramePath('north', 202, 1, 2).slice(0, 18)).toBe('M1 1H203V203H1ZM1 ')
    expect(emptyFramePath('south', 202, 1, 1).startsWith('M1.5 1.5H203.5V203.5H1.5Z')).toBe(true)
  })
})

describe('vault notices (LibraryStatus)', () => {
  let M: StatusModule
  beforeAll(async () => {
    M = (await import(/* @vite-ignore */ LIBRARY_STATUS)) as StatusModule
  })
  const base: LibraryStatus = { unreadable: [], vault: 'unlocked', folder: '/Users/x/Library/Application Support/Jyotish/charts' }
  const u = (id: string, reason: 'accessDenied' | 'keyMismatch' | 'invalid', message = 'Damaged: the encrypted file is malformed.'): LibraryStatus['unreadable'][number] => ({ id, reason, message })

  it('says nothing for an unlocked library that lists every file', () => {
    expect(M.libraryNotices(base)).toEqual([])
    expect(M.libraryStatusText(base)).toBe('Vault encrypted')
  })

  it('locked: names the count and the Keychain', () => {
    const n = M.libraryNotices({ ...base, vault: 'accessDenied', unreadable: [u('a', 'accessDenied'), u('b', 'accessDenied')] })
    expect(n.map((x) => x.kind)).toEqual(['locked'])
    expect(n[0]!.title).toBe('2 saved charts are locked (Keychain access denied)')
    expect(M.libraryNotices({ ...base, vault: 'accessDenied', unreadable: [u('a', 'accessDenied')] })[0]!.title).toBe('1 saved chart is locked (Keychain access denied)')
    expect(M.libraryNotices({ ...base, vault: 'unavailable' })[0]!.title).toBe('Charts cannot be saved (the macOS Keychain is not available)')
  })

  it('key mismatch: the vault, or single files under another key', () => {
    const v = M.libraryNotices({ ...base, vault: 'keyMismatch', unreadable: [u('a', 'keyMismatch')] })
    expect(v.map((x) => x.title)).toEqual(['Saved charts were encrypted with a key this Mac no longer has'])
    const f = M.libraryNotices({ ...base, unreadable: [u('a', 'keyMismatch'), u('b', 'keyMismatch'), u('c', 'keyMismatch')] })
    expect(f[0]!.title).toBe('3 saved charts can’t be decrypted — Keychain key missing or changed')
  })

  it('damaged: what main says of the one file, and every notice a mixed status calls for, most serious first', () => {
    const d = M.libraryNotices({ ...base, unreadable: [u('e2', 'invalid')] })
    expect(d.map((x) => x.kind)).toEqual(['damaged'])
    expect(d[0]!.title).toBe('1 saved chart file can’t be read')
    // Main's sentence said for the user, once (the file list then names the file alone).
    expect(d[0]!.body).toBe('The file is damaged and can’t be decrypted. Your other charts are listed as usual.')
    expect(M.fileSentence('Written by a newer version of Jyotish.')).toBe('The file was written by a newer version of Jyotish.')
    expect(M.fileSentence('Something main says that this list does not know.')).toBe('Something main says that this list does not know.')
    expect(M.libraryNotices({ ...base, unreadable: [u('e2', 'invalid'), u('e3', 'invalid')] })[0]!.body).toBe(
      'They are damaged, or were written by a newer version of Jyotish. Your other charts are listed as usual.',
    )
    expect(M.folderText(base.folder)).toBe('~/Library/Application Support/Jyotish/charts')
    expect(M.folderText('/private/tmp/e2e/charts')).toBe('/private/tmp/e2e/charts')
    const mixed = M.libraryNotices({ ...base, vault: 'accessDenied', unreadable: [u('a', 'accessDenied'), u('b', 'keyMismatch'), u('c', 'invalid'), u('d', 'invalid')] })
    expect(mixed.map((x) => x.kind)).toEqual(['locked', 'mismatch', 'damaged'])
    expect(mixed[2]!.files.map((f) => f.id)).toEqual(['c', 'd'])
    expect(M.libraryStatusText({ ...base, unreadable: [u('c', 'invalid')] })).toBe('Vault encrypted · 1 unreadable')
  })

  it('never shows the empty state while chart files exist or before the status has come', () => {
    expect(M.libraryEmpty(0, { status: base, settled: true })).toBe(true)
    expect(M.libraryEmpty(0, { status: null, settled: true })).toBe(true)
    expect(M.libraryEmpty(0, { status: base, settled: false })).toBe(false)
    expect(M.libraryEmpty(0, { status: { ...base, unreadable: [u('e2', 'invalid')] }, settled: true })).toBe(false)
    expect(M.libraryEmpty(0, { status: { ...base, vault: 'accessDenied' }, settled: true })).toBe(false)
    expect(M.libraryEmpty(2, { status: base, settled: true })).toBe(false)
  })

  it('summarises an import', () => {
    expect(M.importSummary({ imported: 3, renamed: 0, skipped: 0, invalid: 0 })).toBe('Imported 3 charts.')
    expect(M.importSummary({ imported: 1, renamed: 1, skipped: 2, invalid: 1 })).toBe('Imported 2 charts (1 under a new id, 2 already in the library, 1 not a valid chart).')
    expect(M.importSummary({ imported: 0, renamed: 0, skipped: 4, invalid: 0 })).toBe('Nothing new to import (4 already in the library).')
  })
})

describe('source rules', () => {
  const FILES = ['model/library.ts', 'shell/Library.tsx', 'components/PrepBrief.tsx', 'components/ActivityLanes.tsx', 'components/LibraryStatus.tsx']
  it('no engine import and no sample or fixture data in Home (D24; nothing shipped from tests)', () => {
    for (const f of FILES) {
      const src = readFileSync(join(SRC, f), 'utf8')
      expect(src, f).not.toMatch(/from '@engine/)
      expect(src, f).not.toMatch(/from '[^']*(?:sample|fixture|mock)[^']*'/)
    }
  })
  it('writes the anusvāra as ṃ in displayed names', () => {
    for (const f of FILES) {
      const src = readFileSync(join(SRC, f), 'utf8')
      expect(src, f).not.toMatch(/Vimś|Navām|Ayanām|Vimśopak|ṁ/)
    }
  })
  it('names the Lagna with its capital in prose (cohesion #23: `seeded from the Lagna`, `no Lagna or houses to draw`)', () => {
    // Comments may say `lagna` as a code word; the filter syntax `lagna:` is not prose and does not match.
    // Updated (QA U7b f2): the rule exempted the compound `Karka lagna` as "the chart header's form"; the header writes
    // `Lagna Karka`, and the row's word is now `Lagna` too (`lagnaWord`), so no line on Home writes the lower case: a
    // displayed string that ends in, or puts a name before, the lower-case word fails.
    const code = (f: string): string =>
      readFileSync(join(SRC, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1')
    for (const f of FILES) {
      expect(code(f), f).not.toMatch(/\b(?:the|no|a|its|from|of) lagna\b/)
      // `Karka lagna`, `${name} lagna`, or the word as a ternary's displayed branch (`mode === 'hi' ? 'लग्न' : 'lagna'`)
      expect(code(f), f).not.toMatch(/[\p{L}}] lagna\b(?!:)|: 'lagna'/u)
    }
  })
  it('says a date range in words, never as a developer’s `a .. b`', () => {
    for (const f of FILES) expect(readFileSync(join(SRC, f), 'utf8'), f).not.toMatch(/\d \.\. \d/)
  })
  it('writes no duration unit of its own: time left, countdowns and lengths are the shared formatters’ (as the Daśā view’s)', () => {
    // Cohesion review (U7b): Home's own `${y} y`, `${m} mo`, `${d} d` (and a seed candidate's `${years} y`) against the
    // Daśā view's `1m 10d`, `in 41d`, `7y 0m 0d`.
    // Updated (QA U7b f2): a seed candidate's lord years are the Daśā view's seed chooser's form, `7 y`, no longer
    // `7y 0m 0d`, the known time's balance format, read as the balance at birth (which the engine says is unknown).
    // Updated (U4 `lordYearsText`): the brief wrote that form by hand (`num(\`${c.years} y\`)`) and this test exempted
    // it until a shared formatter existed. Now the brief and the chooser both call model/dasha `lordYearsText`, and no
    // line on Home writes a unit of its own: the exemption is gone.
    const brief = readFileSync(join(SRC, 'components/PrepBrief.tsx'), 'utf8')
    expect(brief.split('lordYearsText(c.years, numerals)').length - 1).toBe(1)
    expect(readFileSync(join(SRC, 'views/Dashas.tsx'), 'utf8')).toContain('lordYearsText(r.c.years, numerals)')
    expect([lordYearsText(7, 'latin'), lordYearsText(18, 'devanagari')]).toEqual(['7 y', '१८ y'])
    for (const f of FILES) expect(readFileSync(join(SRC, f), 'utf8'), f).not.toMatch(/\$\{[^}]*\} ?(?:y|mo|d|m)\b/)
  })
})
