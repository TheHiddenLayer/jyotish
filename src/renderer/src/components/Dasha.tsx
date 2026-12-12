/**
 * Daśā pieces shared by the Daśā explorer, the time bar, the inspector and the Overview (DESIGN §5 Daśā explorer;
 * display §8.2, §9.6): the display zone, ruler names, the per-chart cache of children the engine expands on demand,
 * the running-period summary and the period tree grid. Dates, durations and children are the engine's (D24); the
 * display looks periods up by start ≤ t < end and formats them.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { SIGN_LORD } from '@shared/constants'
import { formatCalDiff, formatClock, formatCountdown, formatDashaDuration, formatDate, toNumerals, type WallParts } from '@shared/format'
import type { ChartResult, DashaKey, DashaPeriod, DashaSystem, DashaTree, DisplaySettings, PointId } from '@shared/types'
import { EngineCallError, unwrap } from '../api'
import { KEY_ALONE, SYSTEM_LABEL, ageAtStart, dashaRuler, instantWall, expandFailureCause, expandRequest, fineGroups, groupOf, periodDuration, periodId, periodLord, periodName, periodSource, periodStatus, primaryName, rulerName, runningChain, spanBar, splitLastWord, treeHeaderTitle, glossRungAt, glossRungs, lordYearsText, wholeYearsOf, type BirthAnchor, type DashaNote, type FineUnit, type GlossFit, type GlossRung, type TreeRow } from '../model/dasha'
import { pickedSeedChain, seedLordName, seedMd1Ends, seedSpan, useDashaSeed, type DashaCandidateRow, type DashaSeedView, type SeedMoon } from '../model/dashaCandidates'
import { LEVEL_NAMES, YOGINI_PLANET, labelModeOf, langOf, nakshatraName, pointAbbr, pointName, sanskritMode, signAbbr, signName, yoginiLabel, type LabelMode } from '../model/names'
import { UTC_ZONE, birthWallParts, chartZone, fmtDate, systemZone, type ZoneSpec } from '../model/time'
import { useApp, useNow } from '../state'
import { useFontsReady } from '../measure'
import { Badge, Graha, Nm, None, SrText, Txt } from './ui'
import { Icon } from './Icon'
import { VARIES_SR, VARIES_TITLE, cellVaryKeys } from './planetFacts'

export function dashaZone(chart: ChartResult): ZoneSpec {
  const z = chart.settings.dasha.dasha.displayTimeZone
  if (z === 'utc') return UTC_ZONE
  if (z === 'system') return systemZone()
  return chartZone(chart.input, chart.time)
}

export function RulerLabel({ system, k, full = true }: { system: DashaSystem; k: DashaKey; full?: boolean }): React.JSX.Element {
  const { mode, display } = useApp()
  const r = dashaRuler(system, k)
  if (r.kind === 'planet') return <Graha code={r.id} full={full} />
  if (r.kind === 'sign') return <Nm>{signName(r.sign0, mode)}</Nm>
  return (
    <span>
      <Nm mode={sanskritMode(mode)}>{yoginiLabel(r.name, mode)}</Nm> <span className="muted">({pointAbbr(YOGINI_PLANET[r.name], display)})</span>
    </span>
  )
}

/**
 * A ruler's key as the lanes, the tree and the inspector title show it: `Ve`, `Cn`, and a yoginī by her name in the
 * label mode (names.ts `yoginiLabel`: `Maṅgalā` in IAST and in English, `मङ्गला` in Devanagari), as every
 * Sanskrit proper name is written in that mode.
 */
export function rulerKey(system: DashaSystem, k: DashaKey, display: DisplaySettings): string {
  const r = dashaRuler(system, k)
  if (r.kind === 'planet') return pointAbbr(r.id, display)
  if (r.kind === 'sign') return signAbbr(r.sign0, display.labels.script === 'hi' ? 'hi' : 'en')
  return yoginiLabel(r.name, labelModeOf(display))
}

/**
 * A key's short form, where it has one (model/dasha.ts `keyForms`): a yoginī by the key of the graha born of her, from
 * the engine's `planet` (`Me` for Bhadrikā, `Mo` for Maṅgalā), the one short form the explorer gives her in the lanes,
 * the inspector's path and Next changes. A graha's or a sign's key is already short: undefined.
 */
export function shortKey(p: Pick<DashaPeriod, 'system' | 'key' | 'planet'>, display: DisplaySettings): string | undefined {
  return dashaRuler(p.system, p.key).kind === 'yogini' && p.planet ? pointAbbr(p.planet, display) : undefined
}

/**
 * The language a ruler's key is written in: a graha's or a sign's abbreviation in the script (`Ve`, `शु`), a yoginī's
 * name in the label mode (`Maṅgalā` is IAST, `lang="sa-Latn"`).
 */
export function keyMode(system: DashaSystem, k: DashaKey, display: Pick<DisplaySettings, 'labels'>, mode: LabelMode): LabelMode {
  // A yoginī's name is a Sanskrit proper name: IAST in English mode too, so it is tagged as IAST (names.ts sanskritMode).
  return dashaRuler(system, k).kind === 'yogini' ? sanskritMode(mode) : codeMode(display)
}

/**
 * The language a graha's or a rāśi's code is written in (`pointAbbr`, `signAbbr`): in the Devanagari script a code is
 * Sanskrit in Devanagari (`गु`, `मक`), so `Nm` tags it `sa-Deva` and sets it in its face at its size (DESIGN I8); a
 * Latin code (`Ju`, `Cp`) is untagged.
 */
export function codeMode(display: Pick<DisplaySettings, 'labels'>): LabelMode {
  return display.labels.script === 'hi' ? 'hi' : 'en'
}

/** The graha's name a tree row shows beside its key: the ruler's, or for a yoginī the engine's `planet` (BPHS 46.195). */
function rowName(p: Pick<DashaPeriod, 'system' | 'key' | 'planet'>, mode: LabelMode): string {
  const r = dashaRuler(p.system, p.key)
  if (r.kind !== 'yogini') return rulerName(p.system, p.key, mode)
  return p.planet ? pointName(p.planet, mode) : ''
}

/**
 * A period as a screen reader hears it after a key moves the focus (the time bar's grammar): its level, the path in
 * English names (`Saturn, Mars, Rahu`; a yoginī with her graha; a sign by its English name) and its start and end
 * (a start at the birth as entered: `birth`, display §9.6.5 item 6).
 */
export function spokenPeriod(p: DashaPeriod, zone: ZoneSpec, display: DisplaySettings, birth: BirthAnchor | null = null): string {
  const names = p.path.map((k, i) => (i === p.path.length - 1 ? periodName(p, 'en') : periodName({ system: p.system, key: k }, 'en')))
  const lvl = LEVEL_NAMES[p.level - 1]?.long ?? `Level ${p.level}`
  return `${lvl} ${names.join(', ')}: ${dashaDateTime(p.startJdUt, zone, display, false, birth)} to ${dashaDateTime(p.endJdUt, zone, display, false, birth)}`
}

/**
 * Wall parts of an engine instant in the daśā zone (display §9.6.0: nearest millisecond, as the engine anchors them).
 * With the tree's `birth`, a period that starts at the birth reads the birth's own wall time (model/dasha.ts
 * `instantWall`; display §9.6.5 item 6), never its UT1 read as UTC on the previous date.
 */
export function dashaWall(jdUt: number, zone: ZoneSpec, birth: BirthAnchor | null = null): WallParts {
  return instantWall(jdUt, zone, birth)
}

/**
 * The birth as the daśā views read it (model/dasha.ts `BirthAnchor`): the tree's birth instant and the birth's wall
 * time in the daśā zone from the entered civil time (`birthWallParts`).
 */
export function birthAnchor(chart: Pick<ChartResult, 'input' | 'time'>, tree: Pick<DashaTree, 'jdBirthUt'>, zone: ZoneSpec): BirthAnchor {
  return { jdUt: tree.jdBirthUt, wall: birthWallParts(chart.input, chart.time, zone) }
}

/**
 * `2008-10-26 04:18` in the display date format and clock; `seconds`: `1973-04-22 10:10:30`, for an instant written
 * beside a length in seconds (model/dasha.ts `instantsToSecond`), truncated as the minutes are. `birth`: as `dashaWall`.
 */
export function dashaDateTime(jdUt: number, zone: ZoneSpec, display: DisplaySettings, seconds = false, birth: BirthAnchor | null = null): string {
  const p = dashaWall(jdUt, zone, birth)
  return `${formatDate(p, display.format.date, display.format.numerals)} ${formatClock(p, { clock: display.format.clock, numerals: display.format.numerals, showSeconds: seconds })}`
}

/** `2008-10-26` in the display date format (`birth`: as `dashaWall`). */
export function dashaDate(jdUt: number, zone: ZoneSpec, display: DisplaySettings, birth: BirthAnchor | null = null): string {
  return formatDate(dashaWall(jdUt, zone, birth), display.format.date, display.format.numerals)
}

/**
 * `04:18` in the display clock: the time alone, for an instant whose date is already written beside it (`seconds` as
 * `dashaDateTime`; `birth`: as `dashaWall`, so a period that starts at the birth reads the entered `00:00`, never
 * `23:59` of the day before).
 */
export function dashaClock(jdUt: number, zone: ZoneSpec, display: DisplaySettings, seconds = false, birth: BirthAnchor | null = null): string {
  return formatClock(dashaWall(jdUt, zone, birth), { clock: display.format.clock, numerals: display.format.numerals, showSeconds: seconds })
}

/**
 * A daśā statement the engine flags unverified (W6: the explorer's notes, the Derivation's year line), with the shared
 * Unverified tag after it, as every view marks an unverified rule (the Yogas list, the Overview's special points,
 * Settings). The tag and the statement's last word (or its closing parenthetical) are one unbreakable tail (`.uv-tail`), so in a narrow column the tag
 * never starts a line alone; the word space before the tag is the tail's own, so a copy reads `… civil year. Unverified`.
 * `text` renders a piece of the statement (the explorer's notes set a Devanagari run in its face); `title`, when given,
 * is the tag's reason (a note's own row carries it otherwise).
 */
export function UnverifiedTail({ statement, text, title }: { statement: string; text: (s: string) => React.ReactNode; title?: string }): React.JSX.Element {
  const [head, last] = splitLastWord(statement)
  return (
    <>
      {head && text(head)}
      <span className="uv-tail">
        {text(last)}{' '}
        <span className="uv" title={title}>
          <Badge kind="unverified">Unverified</Badge>
        </span>
      </span>
    </>
  )
}

/**
 * A note's words: a name the label mode writes in Devanagari (a sign, a graha) in its language and face, as `Nm` sets
 * them elsewhere; the IAST words tagged as `Txt` tags them (display §11.2, WCAG 3.1.2).
 */
export function NoteText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {text.split(/([ऀ-ॿ]+(?:\s+[ऀ-ॿ]+)*)/u).map((t, i) =>
        i % 2 ? (
          <span key={i} lang={langOf('hi')} className="deva">
            {t}
          </span>
        ) : t ? (
          <Txt key={i}>{t}</Txt>
        ) : null,
      )}
    </>
  )
}

/**
 * A note under the lanes header as the explorer writes it (model/dasha `DashaNote`): its words; a rule the engine flags
 * unverified with the shared Unverified tag after them (W6); the words an unknown birth time leaves open (`open`: the
 * Aṣṭottarī applicability of the birth the periods assume) in the shared Varies mark, greyed over the dotted rule, its
 * title whose value it is and `, varies with birth time` to a screen reader (W8, W16), as the tree's open Lord natal
 * sign beside it.
 */
export function DashaNoteBody({ note }: { note: Pick<DashaNote, 'text' | 'unverified' | 'open'> }): React.JSX.Element {
  if (note.unverified) return <UnverifiedTail statement={note.text} text={(s) => <NoteText text={s} />} />
  if (!note.open) return <NoteText text={note.text} />
  const { start, end, title } = note.open
  return (
    <>
      <NoteText text={note.text.slice(0, start)} />
      <span className="vy" title={title}>
        <NoteText text={note.text.slice(start, end)} />
        <SrText>{VARIES_SR}</SrText>
      </span>
      <NoteText text={note.text.slice(end)} />
    </>
  )
}

/**
 * The time bar's chain once a seed is picked for an unknown birth time (model/dashaCandidates `pickedSeedChain`; the
 * shell's `UnknownChain`), in the display's script and numerals: `what` (`Viṃśottarī seed Me`, the seed's system named,
 * W10) and `go` (`periods`) for the line `${what} · ${go} in Daśā`, and its `title`. `key` is the seed lord's key as the
 * view bar's Seed button writes it (`Me`, `बु`), `keyMode` the mode `Nm` tags it with (`sa-Deva` in the Devanagari
 * script), for a chain that sets the key apart (`Viṃśottarī seed <Nm>{key}</Nm>`: TimeBar `SeedWords`). The seed's
 * name is the Daśā view's note's (`seedLordName`), the birth its periods assume the note's and the period inspector's
 * (`row.at` on the chart's daśā clock). Null while the Daśā view shows its chooser (nothing picked, or no seed to pick:
 * a lagna seed) and for a known birth time.
 */
export interface SeedChain {
  key: string
  keyMode: LabelMode
  what: string
  go: string
  title: string
}

export function seedChain(chart: ChartResult, view: Pick<DashaSeedView, 'state' | 'row'>, display: DisplaySettings, mode: LabelMode): SeedChain | null {
  const { state, row } = view
  if (state.kind !== 'choose' || row === null) return null
  const { system, seedLord } = row.c
  const key = rulerKey(system, seedLord, display)
  const words = pickedSeedChain({ key, name: seedLordName(row, mode), of: state.rows.length, at: dashaDateTime(row.at, dashaZone(chart), display), working: row.working }, display.format.numerals)
  return { key, keyMode: keyMode(system, seedLord, display, mode), ...words }
}

/**
 * The time bar's chain for the Viṃśottarī seed picked in the Daśā view (`seedChain`; the bar is always Viṃśottarī),
 * following the pick: the view, the bar and the inspector read one store (model/dashaCandidates `useDashaSeed`), so the
 * bar never asks for a pick the view has already made. A hook: call it whatever the bar shows.
 */
export function usePickedSeedChain(chart: ChartResult): SeedChain | null {
  const { display, mode } = useApp()
  const { state, row } = useDashaSeed(chart, 'vimshottari')
  return useMemo(() => seedChain(chart, { state, row }, display, mode), [chart, state, row, display, mode])
}

/**
 * The chart a focused period's tree belongs to when it is not the tab's own chart: an unknown birth time's picked seed,
 * whose periods are the engine's tree of a candidate birth (views/Dashas.tsx `CandidateExplorer`). The explorer notes it
 * as it puts such a period in the tab's focus, so the period inspector reads that tree (its dates, its derivation, its
 * next changes, its birth) and never looks the period up in the working moment's tree. Held weakly: a period nobody
 * focuses any more takes its note with it.
 */
const periodCharts = new WeakMap<DashaPeriod, ChartResult>()

export function notePeriodChart(p: DashaPeriod, chart: ChartResult): void {
  periodCharts.set(p, chart)
}

/** The chart whose tree `p` is in (`notePeriodChart`), or `tabChart` for a period of the tab's own chart. */
export function periodChart(p: DashaPeriod, tabChart: ChartResult): ChartResult {
  return periodCharts.get(p) ?? tabChart
}

/**
 * Lazy children (dashas §2.4 `expandDasha`), cached per chart and shared by every daśā view through a tiny external
 * store, so a period expanded in the tree also appears on the lanes and in the time bar.
 *
 * The cache belongs to the chart's daśā trees (`chart.dashas`), not to the chart object around them: saving a chart
 * (⌘S) and reading a new chart's file back give the tab a new chart object around the very same trees, and their
 * periods' children are the same (the request carries the same birth instant, settings, place and calendar zone:
 * `expandRequest`). Keyed by the object, every open row, lane and focused period lost its children there and the engine
 * was asked for them again (QA U4 r2, probe 5). A recomputed chart has new trees, so a cache of its own.
 *
 * A failed request is remembered per chart and parent (`failedLoads`): the many automatic triggers (the tree's open
 * rows, the lanes, Now, the time bar's preload, the inspector) never retry it, so one cause makes one notice, said in
 * the user's words (`expandFailureCause`), once per chart, system and cause (`failNotices`); the row shows closed with
 * a could-not-load state. Only an explicit request (a click on the row's twisty: `retry`) asks the engine again.
 */
type Trees = ChartResult['dashas']
const childCache = new WeakMap<Trees, Map<string, DashaPeriod[]>>()
const pendingLoads = new WeakMap<Trees, Map<string, Promise<DashaPeriod[] | undefined>>>()
const failedLoads = new WeakMap<Trees, Map<string, string>>()
const failNotices = new WeakMap<Trees, Set<string>>()
let cacheVersion = 0
const cacheListeners = new Set<() => void>()
function subscribeCache(fn: () => void): () => void {
  cacheListeners.add(fn)
  return () => {
    cacheListeners.delete(fn)
  }
}
function getCacheVersion(): number {
  return cacheVersion
}
function bumpCache(): void {
  cacheVersion += 1
  for (const fn of cacheListeners) fn()
}
function perTrees<V>(m: WeakMap<Trees, V>, trees: Trees, make: () => V): V {
  let v = m.get(trees)
  if (!v) {
    v = make()
    m.set(trees, v)
  }
  return v
}
function cacheFor(trees: Trees): Map<string, DashaPeriod[]> {
  return perTrees(childCache, trees, () => new Map())
}

export function useDashaChildren(chart: ChartResult): {
  childrenOf: (p: DashaPeriod) => DashaPeriod[] | undefined
  /** The children of `p`, from the cache or the engine; `retry` asks again after a failure (a user's explicit request). */
  load: (p: DashaPeriod, depth?: number, retry?: boolean) => Promise<DashaPeriod[] | undefined>
  /** Whether the engine could not return the children of `p` (and nothing has asked again since). */
  failed: (p: DashaPeriod) => boolean
  version: number
} {
  const { api, notify, display } = useApp()
  const version = useSyncExternalStore(subscribeCache, getCacheVersion, getCacheVersion)
  // The lookups follow the trees (a chart saved or read back keeps them, and so the same functions: nothing that
  // depends on them recomputes); `load` asks with the newest chart's request.
  const trees = chart.dashas
  const childrenOf = useCallback(
    (p: DashaPeriod): DashaPeriod[] | undefined => {
      void version
      return p.children ?? cacheFor(trees).get(periodId(p))
    },
    [trees, version],
  )
  const failed = useCallback(
    (p: DashaPeriod): boolean => {
      void version
      return failedLoads.get(trees)?.has(periodId(p)) ?? false
    },
    [trees, version],
  )
  const load = useCallback(
    async (p: DashaPeriod, depth = 1, retry = false): Promise<DashaPeriod[] | undefined> => {
      const id = periodId(p)
      const cache = cacheFor(chart.dashas)
      const have = p.children ?? cache.get(id)
      if (have) return have
      const fails = perTrees(failedLoads, chart.dashas, () => new Map<string, string>())
      if (fails.has(id)) {
        if (!retry) return undefined
        fails.delete(id)
        bumpCache()
      }
      const pend = perTrees(pendingLoads, chart.dashas, () => new Map<string, Promise<DashaPeriod[] | undefined>>())
      const running = pend.get(id)
      if (running) return running
      const job = (async (): Promise<DashaPeriod[] | undefined> => {
        try {
          // The chart's observer and, for a calendar-year tree, its zone: lazy children are bit-identical (dashas §1.2.2, §2.4).
          const kids = unwrap(await api.expandDasha(expandRequest(chart, p, depth)))
          const put = (parent: DashaPeriod, list: DashaPeriod[]): void => {
            cache.set(periodId(parent), list)
            for (const k of list) if (k.children) put(k, k.children)
          }
          put(p, kids)
          bumpCache()
          return kids
        } catch (e) {
          const code = e instanceof EngineCallError ? e.code : 'INTERNAL'
          const cause = expandFailureCause(code)
          if (cause === null) return undefined
          fails.set(id, code)
          bumpCache()
          const said = perTrees(failNotices, chart.dashas, () => new Set<string>())
          const k = `${p.system}|${code}`
          if (!said.has(k)) {
            said.add(k)
            const lvl = LEVEL_NAMES[p.level - 1]?.long ?? `level ${p.level}`
            notify({ pre: 'Couldn’t load the sub-periods of ', obj: `${p.path.map((x) => rulerKey(p.system, x, display)).join(' › ')} ${lvl}`, post: ` (${SYSTEM_LABEL[p.system]}). ${cause}` }, 'error')
          }
          return undefined
        } finally {
          pend.delete(id)
        }
      })()
      pend.set(id, job)
      return job
    },
    [api, chart, notify, display],
  )
  return { childrenOf, load, failed, version }
}

/** Running periods (MD → deepest level) with dates. */
export function CurrentDasha({ chart, system = 'vimshottari' }: { chart: ChartResult; system?: DashaSystem }): React.JSX.Element {
  const { display } = useApp()
  const now = useNow()
  const tree = chart.dashas[system]
  const zone = dashaZone(chart)
  const { childrenOf, load } = useDashaChildren(chart)
  const path = runningChain(tree.periods, now, childrenOf)
  const deepest = path[path.length - 1]
  const needLoad = deepest && deepest.level < tree.maxLevels && !childrenOf(deepest)
  useEffect(() => {
    if (needLoad && deepest) void load(deepest, tree.maxLevels - deepest.level)
  }, [needLoad, deepest, load, tree.maxLevels])
  if (!path.length) return <p className="muted">No running period at this instant.</p>
  return (
    <ol className="current-dasha">
      {path.map((p) => (
        <li key={periodId(p)}>
          <span className="lvl-tag" title={LEVEL_NAMES[p.level - 1]?.long}>
            {LEVEL_NAMES[p.level - 1]?.short}
          </span>{' '}
          <RulerLabel system={system} k={p.key} />
          <span className="muted small num">
            {' '}
            {fmtDate(p.startJdUt, zone, display)} – {fmtDate(p.endJdUt, zone, display)}
          </span>
        </li>
      ))}
    </ol>
  )
}

// ---------------------------------------------------------------------------------------------------
// Tree grid (DESIGN §5 Daśā explorer: Tree; WAI-ARIA treegrid, row focus)
// ---------------------------------------------------------------------------------------------------

/** What every row formats with; one object per chart, zone and display settings. */
interface RowFmt {
  system: DashaSystem
  tree: DashaTree
  zone: ZoneSpec
  display: DisplaySettings
  mode: LabelMode
  /** The birth instant and its wall time in `zone` (start and age of a period that starts at the birth). */
  birth: BirthAnchor
  /** The tab's chart, whose `indeterminate` facts decide what the birth time leaves open over the day. */
  chart: ChartResult
  /** The chart the tree was computed for (a picked seed's birth, else `chart`), where an open sign is read. */
  birthChart: ChartResult
  /** The seed whose tree this is and what it fixes of the Moon (an unknown birth time's pick), else null. */
  seed: SeedMoon | null
}

/** Where a scroll request puts its row: flush under the pinned rows, or just into view. */
/** A scroll request: `flush` puts the row right under the pinned rows, `nearest` scrolls only as far as needed. */
export interface TreeScroll {
  id: string
  n: number
  how: 'flush' | 'nearest'
}

const HEADERS = ['Period', 'Level', 'Lord natal', 'Start', 'End', 'Duration', 'Age at start', 'Status', 'Within parent', 'Source'] as const
/** Indent of the Period cell per level (the reference: 0, 16, 38, then 22 more per level). */
const INDENT = [0, 16, 38, 60, 82, 104] as const
/** Header 28, each pinned row 24 (DESIGN §5: sticky at top 28 / 52). */
const HEAD_H = 28
const ROW_H = 24

/**
 * How much of its gloss each level of the tree shows (model/dasha.ts `glossRungs`, a `level:rung` code). A row's gloss,
 * the ruler's name beside its key (`Me Mercury`; at level 1 with its years, `Ma Mars · 7 y`, and a sign's later cycle,
 * `Ge Gemini · 6 y · cycle 2`), is never cut (DESIGN I6: no clipped text; a name is never cut to an ellipsis). Where a
 * level's glosses do not all fit whole beside their keys at the Period column's width, the level steps down a ladder,
 * every row of it together: first the cycle goes (the row order says it), then the years (the Duration column says
 * them), and only then the name, leaving the key alone, as the lanes' ladder gives a segment its key alone rather than
 * cut a label (QA U4-q1: `Me Merc…` at level 5, 1280 px wide). What a rung leaves out is in the key's title and still
 * read by a screen reader. A level whose keys stand alone takes every deeper level with it, so a parent never loses its
 * name while its children keep theirs (QA U4-q2: one `Gemini · 6 y · cycle 2` stripped every Cara MD at 1280).
 *
 * Measured before paint from the rows drawn: the room right of the key in its cell, and each part of the gloss at its
 * own width (`data-part`: name, years, cycle), whether it is shown or kept off screen, so a level stepped down at one
 * width steps back up at a wider one; again when the tree is resized, rows open or close, the display settings change
 * and the bundled fonts arrive. A hidden tree (the section kept in `<Activity>`) is not measured.
 */
function useGlossRungs(boxRef: React.RefObject<HTMLDivElement | null>, rows: readonly TreeRow[], display: DisplaySettings): string {
  const fonts = useFontsReady()
  const [code, setCode] = useState('')
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const fit = (): void => {
      if (box.getClientRects().length === 0) return
      const range = document.createRange()
      // A part's own width: its contents' boxes, which overflow and clipping leave whole (a part kept off screen keeps
      // its leading space: `.gl-off` sets it pre).
      const width = (el: Element | null | undefined): number => {
        if (!el) return 0
        range.selectNodeContents(el)
        return range.getBoundingClientRect().width
      }
      const fits: GlossFit[] = []
      let gap: number | null = null
      for (const tr of box.querySelectorAll<HTMLTableRowElement>('tbody > tr[aria-level]')) {
        const cell = tr.cells[0]
        const key = cell?.querySelector<HTMLElement>(':scope > b')
        const name = cell?.querySelector('[data-part="n"]')
        if (!cell || !key || !name) continue
        gap ??= parseFloat(getComputedStyle(cell).columnGap) || 0
        const n = width(name)
        const y = width(cell.querySelector('[data-part="y"]'))
        const c = width(cell.querySelector('[data-part="c"]'))
        fits.push({ level: Number(tr.getAttribute('aria-level')), room: cell.getBoundingClientRect().right - key.getBoundingClientRect().right - gap, widths: [n + y + c, n + y, n] })
      }
      const next = glossRungs(fits)
      setCode((was) => (was === next ? was : next))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [boxRef, rows, display, fonts])
  return code
}

export function DashaTreeGrid(props: {
  /**
   * The chart whose natal positions the Lord natal column reads: its `indeterminate` facts decide what the birth time
   * leaves open (an open sign is marked, an open bhāva left out; `natalParts`).
   */
  chart: ChartResult
  /**
   * The chart the tree was computed for, when it is not `chart`: an unknown-time chart's candidate (Dashas.tsx), whose
   * birth instant and wall time the Start, End and Age at start columns read, and whose sign an open Lord natal sign
   * shows (the inspector's Lords in the natal chart reads the same birth). Default `chart`.
   */
  birthChart?: ChartResult
  /**
   * The picked seed whose tree this is, and what it fixes of the Moon (model/dashaCandidates `seedMoon`), for an
   * unknown birth time; the Lord natal column writes the Moon's sign as certain when the seed's span holds one.
   */
  seed?: SeedMoon | null
  tree: DashaTree
  rows: readonly TreeRow[]
  now: number
  zone: ZoneSpec
  /** Ids of the running periods shown (MD first). */
  running: readonly string[]
  /**
   * Ids of the MD and AD to pin under the header (MD first): the running ones, or, when no period runs (a historical
   * chart's daśās have all run out), the last ones, so the rows below keep their context. Default: `running`.
   */
  pinned?: readonly string[]
  /** The focused period (inspector) in this system, if any. */
  selectedId: string | null
  label: string
  onToggle: (row: TreeRow, open?: boolean) => void
  onSelect: (p: DashaPeriod) => void
  /** Pending scroll requests, oldest first; each is served once, in order, when its row is drawn. */
  scroll: readonly TreeScroll[]
  /**
   * The band under the tree's last whole row that the tree's box runs into (Dashas.tsx fit: the panel's remainder when
   * it is 8 px or more), 0 when the box ends on its last whole row. While rows remain below, the next row shows there
   * under a fade (the intake's edge fade), so the list visibly continues; at the list's end the band is the panel's
   * surface. Rows the keyboard or a focus brings into view stay above it.
   */
  band?: number
}): React.JSX.Element {
  const { chart, tree, rows, now, zone, running, selectedId, onToggle, onSelect } = props
  const { display, mode } = useApp()
  const fmt = useMemo<RowFmt>(() => ({ system: tree.system, tree, zone, display, mode, birth: birthAnchor(props.birthChart ?? chart, tree, zone), chart, birthChart: props.birthChart ?? chart, seed: props.seed ?? null }), [tree, zone, display, mode, chart, props.birthChart, props.seed])
  const scrollRef = useRef<HTMLDivElement>(null)
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>())
  // The row that last had keyboard focus in the grid, and the selection it was set under: once the selection moves
  // from outside the grid (the view bar's keys, n, the time bar), the tab stop is the selected row again, as in a
  // single-select tree.
  const [focus, setFocusState] = useState<{ id: string; sel: string | null } | null>(null)
  const setFocusId = (id: string): void => setFocusState({ id, sel: selectedId })
  const runningSet = useMemo(() => new Set(running), [running])
  const pinSet = useMemo(() => new Set(props.pinned ?? running), [props.pinned, running])
  // Pinned: the running MD (top 28) and, while its MD is open, the running AD (top 52); the last ones once all have run.
  const pin1 = rows.find((r) => r.p.level === 1 && pinSet.has(r.id))?.id ?? null
  const pin2 = pin1 && rows.find((r) => r.id === pin1)?.expanded ? (rows.find((r) => r.p.level === 2 && pinSet.has(r.id))?.id ?? null) : null
  // A sibling group holding a period under a day reads to one unit pair (`0d 12h` beside `1d 7h`, `0h 42m` beside
  // `2h 01m`). Per group, so a row reads the same whatever else is open (fineGroups).
  const fine = useMemo(() => fineGroups(rows, tree.yearDays), [rows, tree.yearDays])
  const rungs = useGlossRungs(scrollRef, rows, display)
  const band = props.band ?? 0
  const pins = HEAD_H + (pin1 ? ROW_H : 0) + (pin2 ? ROW_H : 0)
  // The deepest running row shown carries the NOW tag; running rows above it read "running".
  const deepestRunning = useMemo(() => {
    let id: string | null = null
    let lvl = 0
    for (const r of rows) if (runningSet.has(r.id) && r.p.level > lvl) [id, lvl] = [r.id, r.p.level]
    return id
  }, [rows, runningSet])
  const attach = useCallback((id: string, el: HTMLTableRowElement | null) => {
    if (el) rowRefs.current.set(id, el)
    else rowRefs.current.delete(id)
  }, [])
  const ids = rows.map((r) => r.id)
  const focusId = focus && focus.sel === selectedId && ids.includes(focus.id) ? focus.id : null
  const activeFocus = focusId ?? (selectedId && ids.includes(selectedId) ? selectedId : (deepestRunning ?? ids[0] ?? null))

  // When the selection moves from outside while the keyboard is in the grid (n, the view bar), the focus follows it
  // to the selected row once that row is drawn.
  const follow = useRef<string | null>(null)
  /** A row the keyboard moved to whose place in the content region is checked once the tree has scrolled it into view. */
  const regionNext = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    follow.current = selectedId && scrollRef.current?.contains(document.activeElement) ? selectedId : null
  }, [selectedId])
  useLayoutEffect(() => {
    const id = follow.current
    if (!id) return
    const el = rowRefs.current.get(id)
    if (!el) return
    follow.current = null
    if (document.activeElement !== el && scrollRef.current?.contains(document.activeElement)) {
      el.focus({ preventScroll: true })
      regionNext.current = el
    }
  })

  /**
   * Keep the row the keyboard is on in sight in the content region too (WCAG 2.4.11 Focus Not Obscured): at 200 %
   * the view is taller than the region, which then scrolls, and a row the tree has scrolled into its own box may
   * still lie outside the region. Move the region by the least amount that shows the whole tree box (its header and
   * pinned rows with the row) when the box fits the region, else the row itself.
   */
  const revealInRegion = (row: HTMLElement): void => {
    const box = scrollRef.current
    const ws = box?.closest<HTMLElement>('.workspace')
    if (!box || !ws) return
    const wr = ws.getBoundingClientRect()
    const top = wr.top + ws.clientTop
    const bottom = top + ws.clientHeight
    const panel = (box.closest<HTMLElement>('.panel') ?? box).getBoundingClientRect()
    const t = panel.height <= bottom - top ? panel : row.getBoundingClientRect()
    if (t.top < top) ws.scrollTop -= top - t.top
    else if (t.bottom > bottom) ws.scrollTop += t.bottom - bottom
  }

  /**
   * Bring a row into view inside the tree only (outer scrollers never move): `flush` puts it right under the pins,
   * `nearest` scrolls as little as needed. A pinned row is measured at its place in the list (a stuck row reports its
   * stuck place) and never needs to scroll up, since it sticks under the header. When the list ends too soon for a
   * flush (the tree scrolls no further), it stops whole rows earlier, so no row is left half under the pins.
   */
  const reveal = (box: HTMLElement, el: HTMLElement, id: string, how: TreeScroll['how']): void => {
    const pinned = id === pin1 || id === pin2
    let k = 0
    let prev = el.previousElementSibling as HTMLElement | null
    while (prev?.classList.contains('pin')) {
      k += 1
      prev = prev.previousElementSibling as HTMLElement | null
    }
    const top = prev ? prev.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop + (k + 1) * ROW_H : HEAD_H + k * ROW_H
    const cover = id === pin1 ? HEAD_H : id === pin2 ? HEAD_H + ROW_H : pins
    const max = box.scrollHeight - box.clientHeight
    // The box's whole rows (the band under them, where the next row fades out, is not a place to show a row in).
    const view = box.clientHeight - band
    if (how === 'flush' && !pinned) {
      const want = top - pins
      box.scrollTop = want <= max ? want : Math.max(0, want - Math.ceil((want - max) / ROW_H) * ROW_H)
    } else if (top < box.scrollTop + cover) {
      if (!pinned) box.scrollTop = top - cover
    } else if (top + ROW_H > box.scrollTop + view) {
      // Rows snap whole (scroll-snap-type: y mandatory, snap positions every ROW_H from the first row's): a position
      // between two would be snapped back and leave the row half under the bottom edge, so take the next snap
      // position down (or the end), never past the row's own top.
      const base = HEAD_H - pins
      const snapped = base + Math.ceil((top + ROW_H - view - base) / ROW_H - 1e-6) * ROW_H
      box.scrollTop = Math.max(0, Math.min(snapped, max, top - cover))
    }
  }

  // Scroll requests: flush under the pins (on open), or just into view (a focus moved by a key).
  const served = useRef(0)
  /** The tree's offset last seen while shown, and the scroll requests served by then (see the keeper below). */
  const kept = useRef<{ top: number; served: number } | null>(null)
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (!box) return
    const was = served.current
    for (const req of props.scroll) {
      if (req.n <= served.current) continue
      const el = rowRefs.current.get(req.id)
      if (!el) {
        // Its row is not drawn yet (children loading): wait, keeping the order, unless a later request can be served.
        if (!props.scroll.some((q) => q.n > req.n && rowRefs.current.has(q.id))) break
        served.current = req.n
        continue
      }
      served.current = req.n
      reveal(box, el, req.id, req.how)
    }
    // A request served leaves the offset it set (no scroll event fires when it was already there).
    if (served.current !== was && box.getClientRects().length > 0) kept.current = { top: box.scrollTop, served: served.current }
  })
  useLayoutEffect(() => {
    const el = regionNext.current
    if (!el) return
    regionNext.current = null
    if (el.isConnected && document.activeElement === el) revealInRegion(el)
  })
  // The tree's own scroll offset across a section switch: the shell keeps the section mounted in `<Activity>` but
  // hides it (`display: none`), which drops a scroller's offset in Chromium, and the content region's per-section
  // memory does not cover a scroller inside the view. The offset last seen while shown is put back when the section
  // shows again (`<Activity>` mounts the layout effects again on reveal; on the first mount there is none to put back),
  // unless a scroll request came while it was hidden (the time bar moved the focus from another section): the request,
  // served just above, shows the newly focused row instead.
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (!box) return
    const k = kept.current
    if (k && k.served === served.current && Math.abs(box.scrollTop - k.top) > 0.5) box.scrollTop = k.top
    const onScroll = (): void => {
      if (box.getClientRects().length > 0) kept.current = { top: box.scrollTop, served: served.current }
    }
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => box.removeEventListener('scroll', onScroll)
  }, [])

  const focusRow = (id: string | undefined): void => {
    if (!id) return
    setFocusId(id)
    const box = scrollRef.current
    const el = rowRefs.current.get(id)
    if (!box || !el) return
    el.focus({ preventScroll: true })
    reveal(box, el, id, 'nearest')
    revealInRegion(el)
  }
  // A collapse that hides the focused row moves the focus (and the tab stop) to the row collapsed.
  const toggle = (r: TreeRow, open?: boolean): void => {
    const closing = !(open ?? !r.expanded)
    const inside = scrollRef.current?.contains(document.activeElement) ?? false
    if (closing && activeFocus && activeFocus !== r.id && isUnder(activeFocus, r.p)) {
      if (inside) focusRow(r.id)
      else setFocusId(r.id)
    }
    onToggle(r, open)
  }

  const onKey = (e: KeyboardEvent<HTMLTableRowElement>, r: TreeRow, i: number): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const parentId = r.parent ? periodId(r.parent) : undefined
    switch (e.key) {
      case 'ArrowDown':
        focusRow(rows[i + 1]?.id)
        break
      case 'ArrowUp':
        focusRow(rows[i - 1]?.id)
        break
      case 'ArrowRight':
        if (r.expandable && !r.expanded) toggle(r, true)
        else if (r.expanded) focusRow(rows[i + 1]?.p.level === r.p.level + 1 ? rows[i + 1]?.id : undefined)
        break
      case 'ArrowLeft':
        if (r.expanded) toggle(r, false)
        else focusRow(parentId)
        break
      case 'Home':
        focusRow(rows[0]?.id)
        break
      case 'End':
        focusRow(rows[rows.length - 1]?.id)
        break
      case 'Enter':
      case ' ':
        // On the twisty (if it ever holds the focus) Enter and Space toggle it; on the row they focus its period.
        if ((e.target as Element).closest('.twisty')) toggle(r)
        else onSelect(r.p)
        break
      default:
        return
    }
    e.preventDefault()
  }

  // The tree's visible width (its clientWidth: a classic scrollbar left out), for the focus ring (dashas.css), which
  // spans it whatever the tree's sideways scroll.
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (!box) return
    const set = (): void => box.style.setProperty('--tree-w', `${box.clientWidth}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])

  const style = { '--pins': `${pins}px` } as React.CSSProperties
  return (
    <div className="tree-scroll" ref={scrollRef} style={style}>
      <table role="treegrid" aria-label={props.label} className="dasha-tree">
        <thead>
          <tr role="row" className="trow h">
            {HEADERS.map((h) => (
              <th key={h} role="columnheader" scope="col" title={treeHeaderTitle(h, tree.yearDays, display.format.numerals)}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <Row
              key={r.id}
              r={r}
              fmt={fmt}
              now={now}
              status={periodStatus(r.p, now, r.id !== deepestRunning)}
              unit={fine.get(groupOf(r)) ?? null}
              rung={glossRungAt(rungs, r.p.level)}
              selected={r.id === selectedId}
              pin={r.id === pin1 ? 1 : r.id === pin2 ? 2 : 0}
              tabStop={r.id === activeFocus}
              attach={attach}
              onKey={(e) => onKey(e, r, i)}
              onFocus={() => {
                if (focus?.id !== r.id || focus.sel !== selectedId) setFocusId(r.id)
              }}
              onToggle={toggle}
              onSelect={onSelect}
            />
          ))}
        </tbody>
      </table>
      {band > 0 && <div className="tree-end" aria-hidden="true" style={{ height: band }} />}
    </div>
  )
}

function Row(props: {
  r: TreeRow
  fmt: RowFmt
  now: number
  status: ReturnType<typeof periodStatus>
  /** Its sibling group's unit pair when the group holds a period under a day (`periodDuration`, fineGroups), else null. */
  unit: FineUnit | null
  /** How much of its gloss its level shows beside the key (useGlossRungs): whole, without its cycle, the name, none. */
  rung: GlossRung
  selected: boolean
  pin: 0 | 1 | 2
  tabStop: boolean
  attach: (id: string, el: HTMLTableRowElement | null) => void
  onKey: (e: KeyboardEvent<HTMLTableRowElement>) => void
  onFocus: () => void
  onToggle: (row: TreeRow, open?: boolean) => void
  onSelect: (p: DashaPeriod) => void
}): React.JSX.Element {
  const { r, fmt, now, status, selected, pin } = props
  const { p } = r
  const { display, mode, tree, zone } = fmt
  const lvl = LEVEL_NAMES[p.level - 1]
  const key = rulerKey(fmt.system, p.key, display)
  const years = p.level === 1 ? wholeYearsOf(p, tree.yearDays) : null
  // The row shows the ruler's primary name (`Guru`), its full name (`Guru (Bṛhaspati)`) in the title. Where the gloss
  // does not fit whole beside the key at this level, its level steps down (useGlossRungs; DESIGN I6: no clipped text)
  // and the key's title carries the whole gloss.
  const fullName = rowName(p, mode)
  const name = primaryName(fullName)
  const numerals = display.format.numerals
  const n = (x: number): string => toNumerals(String(x), numerals)
  const past = status === 'past'
  const cur = status === 'running' || status === 'now'
  const cls = `trow l${Math.min(p.level, 6)}${cur ? ' cur' : ''}${selected ? ' sel' : ''}${past ? ' past' : ''}${pin ? ` pin pin${pin}` : ''}`
  const lord = periodLord(fmt.system, p, (s) => tree.chara?.lordUsed[s])
  const natal = natalParts(fmt, lord, p)
  // display §9.6.5 item 6: a period that starts at the birth (Cara's first MD, AD, PD) reads the birth wall time, its age
  // `at birth`; never its UT1 read as UTC on the previous date, whose calendarAge is undefined (E14-BIRTH-01).
  const age = ageAtStart(p, zone, fmt.birth)
  const parentSpan = r.parent ? [r.parent.startJdUt, r.parent.endJdUt] : [tree.periods[0]?.startJdUt ?? p.startJdUt, tree.periods[tree.periods.length - 1]?.endJdUt ?? p.endJdUt]
  const bar = spanBar(p, parentSpan[0]!, parentSpan[1]!, now)
  const within = r.parent ? `${rulerKey(fmt.system, r.parent.key, display)} ${LEVEL_NAMES[r.parent.level - 1]?.short ?? ''}`.trim() : 'the whole timeline'
  // display §9.6.3, as every countdown of the app: `in 41 d` under a year, `in 3y 10m` from one (the exact one in the title).
  const countdown = status === 'future' ? formatCountdown(now, p.startJdUt, zone, { yearsMonths: true, numerals }) : null
  const extra = typeof p.key === 'number' && p.level === 1 && p.cycle && p.cycle > 1 ? ` · cycle ${n(p.cycle)}` : ''
  const yearsText = years !== null ? ` · ${lordYearsText(years, numerals)}` : ''
  const { rung } = props
  // The gloss's parts, each measured on its own (useGlossRungs `data-part`); a part the rung leaves out is kept off
  // screen after the shown ones, so a screen reader reads the whole gloss in its order.
  const namePart = (
    <span data-part="n">
      <Nm>{name}</Nm>
    </span>
  )
  const yearsPart = yearsText ? (
    <span className="num" data-part="y">
      {yearsText}
    </span>
  ) : null
  const cyclePart = extra ? <span data-part="c">{extra}</span> : null
  const whole = `${fullName}${yearsText}${extra}`
  const cut = rung === KEY_ALONE || (rung >= 1 && !!extra) || (rung >= 2 && !!yearsText)
  return (
    <tr
      ref={(el) => props.attach(r.id, el)}
      role="row"
      aria-level={p.level}
      aria-expanded={r.expandable ? r.expanded : undefined}
      aria-selected={selected}
      aria-current={cur ? 'true' : undefined}
      aria-busy={r.loading || undefined}
      tabIndex={props.tabStop ? 0 : -1}
      className={cls}
      onKeyDown={props.onKey}
      onFocus={props.onFocus}
      onClick={() => props.onSelect(p)}
    >
      <td role="gridcell" className="lordc" style={{ paddingLeft: `${INDENT[Math.min(p.level, 6) - 1] ?? 0}px` }}>
        {r.expandable ? (
          // A pointer target only (24 × 24): the row carries aria-expanded and its → ← keys open and close it, so the
          // button stays out of the row's name; a click keeps the keyboard on the row. After a failed load it shows
          // the could-not-load state, and a click (or →) asks the engine again.
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className={`twisty${r.failed ? ' failed' : ''}`}
            title={r.failed ? 'Couldn’t load its sub-periods. Click to try again.' : r.expanded ? 'Collapse' : 'Expand'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation()
              e.currentTarget.closest('tr')?.focus({ preventScroll: true })
              props.onToggle(r)
            }}
          >
            <Icon name={r.failed ? 'warn' : r.expanded ? 'chevd' : 'chevr'} size={12} />
          </button>
        ) : (
          <span className="twisty-sp" aria-hidden="true" />
        )}
        <b title={cut ? whole : undefined}>
          <Nm mode={keyMode(fmt.system, p.key, display, mode)}>{key}</Nm>
        </b>
        {rung === KEY_ALONE ? (
          <span className="visually-hidden" data-gloss="">
            {namePart}
            {yearsPart}
            {cyclePart}
          </span>
        ) : (
          <>
            <span className="path" data-gloss="" title={cut ? whole : fullName !== name ? fullName : undefined}>
              {namePart}
              {rung < 2 && yearsPart}
              {rung < 1 && cyclePart}
            </span>
            {cut && (
              <span className="visually-hidden gl-off">
                {rung >= 2 && yearsPart}
                {cyclePart}
              </span>
            )}
          </>
        )}
        {r.failed && <span className="visually-hidden">, its sub-periods could not be loaded</span>}
      </td>
      <td role="gridcell" className="t3">
        <span title={lvl?.long}>{lvl?.short ?? `L${p.level}`}</span>
      </td>
      <td role="gridcell" className="num natal" title={natal?.note ?? undefined}>
        {natal === null ? (
          <None />
        ) : natal.open ? (
          // W16: a sign the birth time leaves open is the shared Varies mark over the sign of the birth these periods
          // assume, why in its title (the engine's spans); never `—`, which is "none" (W15).
          <span className="vy" title={natal.note ?? VARIES_TITLE}>
            <Nm mode={codeMode(display)}>{natal.sign}</Nm>
            <SrText>{VARIES_SR}</SrText>
          </span>
        ) : (
          <>
            <Nm mode={codeMode(display)}>{natal.sign}</Nm>
            {natal.house !== null && toNumerals(` · H${natal.house}`, numerals)}
          </>
        )}
        {natal?.note && <span className="visually-hidden">{`, ${natal.note}`}</span>}
      </td>
      <td role="gridcell" className="num">
        {dashaDateTime(p.startJdUt, zone, display, false, fmt.birth)}
      </td>
      <td role="gridcell" className="num">
        {dashaDateTime(p.endJdUt, zone, display, false, fmt.birth)}
      </td>
      <td role="gridcell" className="num">
        {periodDuration(p, tree.yearDays, props.unit, numerals)}
      </td>
      <td role="gridcell" className="num">
        {age === null ? <span className="t3">before birth</span> : age.years === 0 && age.months === 0 && age.days === 0 ? <span className="t3">at birth</span> : formatCalDiff(age, { numerals: display.format.numerals })}
      </td>
      <td role="gridcell">
        {status === 'past' ? (
          <span className="stt">past</span>
        ) : status === 'running' ? (
          <span className="stt run">running</span>
        ) : status === 'now' ? (
          <span className="nowtag">NOW</span>
        ) : (
          <span className="stt num" title={countdown?.exact}>
            {countdown?.text}
          </span>
        )}
      </td>
      <td role="gridcell">
        <span className="span-bar" title={`Position within ${within}`} aria-hidden="true">
          <i style={{ left: `${bar.left}%`, width: `${bar.width}%` }} />
          {bar.now !== null && <b style={{ left: `${bar.now}%` }} />}
        </span>
        <span className="visually-hidden">{`within ${within}, from ${n(bar.from)}% to ${n(bar.to)}%${bar.now !== null ? `, now at ${n(Math.floor(bar.now))}%` : ''}`}</span>
      </td>
      <td role="gridcell">
        {periodSource(fmt.tree, p) === 'engine' ? (
          <span className="src" title="Computed with the chart">
            engine
          </span>
        ) : (
          <span className="src d" title="Derived by the engine from its parent period when the row opened">
            derived
          </span>
        )}
      </td>
    </tr>
  )
}

/**
 * `Le · H2`: the lord's natal sign (its code, `सिं` in the Devanagari script, which the cell tags) and bhāva, from the
 * engine's positions; a Cara sign whose two co-lords both sit in it shows that sign. Null where there is no lord (the
 * cell's `—`, spoken "none", W15).
 *
 * A fact the chart leaves open (an unknown birth time, unknown-time UT-7.2 `indeterminate`): the bhāva while its keys
 * are open is left out (below); the sign while `bodies.<lord>.sign` is (the Moon on a day it changes sign), or the
 * Lagna's own sign while the lagna is, is `open`: the sign of the birth these periods assume (`fmt.birthChart`: the
 * working chart, or a picked seed's birth, as the inspector's Lords in the natal chart reads it), which the cell draws in
 * the shared Varies mark (W16; it was a bare `—`, which W15 keeps for "none", beside the inspector's marked `मे` for the
 * same period). `note` says why, for the mark's and the cell's title and a screen reader: the Moon's signs over the day
 * with the engine's own spans (`unknownTime.moonSigns`, on the daśā clock, as the chooser writes its seeds' spans), `The
 * sign of Candra depends on the birth time: Pi until 01:28, Ar from 01:28.`
 *
 * Under a seed (`fmt.seed`: the tree is a picked seed's, W10) a sign is open only where the engine leaves it open over
 * the seed's span (unknown-time UT-6.4, W14: the candidate's own keys, model/dashaCandidates `seedSpan`; for a candidate
 * without them, the Moon's one sign over the span, `seedMoon`). A sign the day leaves open and the span fixes is the
 * seed's birth's, written as certain with the seed in the note: the Moon's `With seed Budha picked: the Moon in Revatī
 * (Pi) until 01:28.` (QA: seed Budha's Candra rows read `—`, titled with the day's Pi and Ar, though Revatī lies wholly in
 * Pi), any other lord's `With seed Budha picked: this holds for every birth until 01:28.` (`seedFixedTitle`). A seed
 * whose span still holds two signs (an Aṣṭottarī group across Mīna and Meṣa) leaves it open, as the day does.
 *
 * The bhāva is decided the same way, by its own keys (W14: the Grahas table's Bhāva cell's, planetFacts `cellVaryKeys`
 * `bhava`; the house a Cara sign is, by its lord's houses owned, `owns`), never by the whole `lagna` or `houses`
 * record: open where the keys over the day (or, under a seed, over its span) say it can change, the bhāva left out and
 * `Its bhāva depends on the birth time.` said; certain under a seed whose span fixes what the day leaves open, shown
 * with the seed named (`seedFixedTitle`; beside the Moon's own words, `Its bhāva holds for every birth in that span.`).
 * QA w2r reqU4-q1: under seed Śukra (New Delhi 2025-10-08, 22:45:00.6–24:00) every bhāva was hidden as open, though
 * the Lagna stays in Mithuna all along (pyswisseph, Lahiri: Ge 12°19′ at 22:45, Ge 28°43′ at 24:00), so no graha's
 * whole-sign house can change; the engine lists the whole records on every span (requested: a per-item key).
 */
function natalParts(fmt: RowFmt, lord: PointId | 'both' | null, p: DashaPeriod): { sign: string; house: number | null; note: string | null; open: boolean } | null {
  const { chart, display } = fmt
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  // What the day leaves open (UT-7) and, under a seed whose candidate carries the engine's keys over its span (UT-6.4,
  // W14; model/dashaCandidates `seedSpan`), what that span still leaves open: a fact the span leaves out is the seed's
  // birth's at every birth time it allows.
  const day = new Set(chart.indeterminate ?? [])
  const span = fmt.seed ? seedSpan(chart, fmt.seed.row) : null
  const open = span ? new Set(span.facts.indeterminate ?? []) : day
  const listed = (keys: readonly string[], set: ReadonlySet<string>): boolean => keys.some((k) => set.has(k))
  const spanFixed = fmt.seed ? seedFixedTitle(fmt.seed.row, chart, display, fmt.mode) : null
  // A bhāva by its keys: open (left out, said so), fixed by the seed's span though the day leaves it open (shown, the seed
  // named), or certain all day (shown, no words).
  const bhavaOf = (keys: readonly string[]): { open: boolean; fixed: boolean } => {
    const isOpen = listed(keys, open)
    return { open: isOpen, fixed: !isOpen && span !== null && listed(keys, day) }
  }
  if (lord === 'both' && typeof p.key === 'number') {
    // A Cara sign whose co-lords both sit in it: its house is the one its lord's houses owned count it as.
    const bh = bhavaOf(cellVaryKeys(SIGN_LORD[p.key]!, 'owns'))
    const h = bh.open ? 0 : fmt.birthChart.houses.wholeSign.cuspSigns.indexOf(p.key) + 1
    return { sign: signAbbr(p.key, script), house: h > 0 ? h : null, note: bh.open ? BHAVA_OPEN : bh.fixed ? spanFixed : null, open: false }
  }
  if (!lord || lord === 'both') return null
  // Every fact read is the birth's the tree assumes (`birthChart`: the chart itself, or a picked seed's birth inside its
  // span), which a fact certain over the day or over the seed's span shares.
  const src = fmt.birthChart
  const b = lord === 'As' ? src.lagna : src.bodies[lord]
  // The Lagna's bhāva is the 1st at every birth time (no keys); a graha's by its Bhāva cell's keys.
  const bh = bhavaOf(cellVaryKeys(lord, 'bhava'))
  const house = bh.open ? null : src.houses.houseOf[lord]
  // The sign's key as the Grahas table's Rāśi cell reads it (the Lagna's own `lagna`, a graha's `bodies.<P>.sign`).
  const signIn = (keys: ReadonlySet<string>): boolean => listed(cellVaryKeys(lord, 'rasi'), keys)
  if (signIn(day)) {
    // Certain under the seed: by the engine's span keys, else (a candidate without them) the Moon's one sign over the
    // seed's span (`seedMoon`). Written plain, the seed named: the Moon's sign with its nakṣatras, any other its span.
    const seed = fmt.seed
    const fixedSign = seed === null ? null : span ? (signIn(open) ? null : b.sign) : lord === 'Mo' ? seed.sign : null
    if (seed !== null && fixedSign !== null) {
      const moonWords = lord === 'Mo' && seed.sign !== null ? seedMoonText(seed, chart, display, fmt.mode) : null
      const fixed = moonWords ?? seedFixedTitle(seed.row, chart, display, fmt.mode)
      // The span's words already say the bhāva holds with the sign (`this holds`); the Moon's name only her sign.
      const note = bh.open ? `${fixed} ${BHAVA_OPEN}` : bh.fixed && moonWords !== null ? `${moonWords} ${BHAVA_HOLDS}` : fixed
      return { sign: signAbbr(fixedSign, script), house, note, open: false }
    }
    const spans = lord === 'Mo' ? moonSignSpans(fmt, script) : null
    const what = lord === 'As' ? 'The Lagna depends on the birth time.' : `The sign of ${pointName(lord, fmt.mode)} depends on the birth time${spans ? `: ${spans}` : ', which is unknown'}.`
    return { sign: signAbbr(b.sign, script), house: null, note: bh.open ? `${what} ${BHAVA_OPEN}` : what, open: true }
  }
  return { sign: signAbbr(b.sign, script), house, note: bh.open ? BHAVA_OPEN : bh.fixed ? spanFixed : null, open: false }
}

/** The tree's words for a lord's bhāva the birth time leaves open (`natalParts`), and for one a seed's span fixes beside the Moon's own words. */
const BHAVA_OPEN = 'Its bhāva depends on the birth time.'
const BHAVA_HOLDS = 'Its bhāva holds for every birth in that span.'

/** The Moon's nakṣatras over a seed's span, in time order, in the user's name style (`Ārdrā`; Aṣṭottarī `Viśākhā, Anurādhā`). */
export function candidateNakshatras(r: Pick<DashaCandidateRow, 'c'>, display: DisplaySettings): string {
  return r.c.nakshatras.map((k) => nakshatraName(k, display)).join(', ')
}

/**
 * A seed's span of the day on the daśā clock of `natal` (the unknown-time chart), in a sentence (the Daśā view's note,
 * `seedMoonText`): `until 01:47`, `from 01:47 to 22:50`, `from 22:50 to the day’s end`, `all day`.
 */
export function candidateSpan(r: Pick<DashaCandidateRow, 'c'>, natal: ChartResult, display: DisplaySettings): string {
  const zone = dashaZone(natal)
  const w = natal.unknownTime?.window
  const first = w !== undefined && r.c.utWindow.start <= w.start
  const last = w !== undefined && r.c.utWindow.end >= w.end
  if (first && last) return 'all day'
  if (first) return `until ${dashaClock(r.c.utWindow.end, zone, display)}`
  if (last) return `from ${dashaClock(r.c.utWindow.start, zone, display)} to the day’s end`
  return `from ${dashaClock(r.c.utWindow.start, zone, display)} to ${dashaClock(r.c.utWindow.end, zone, display)}`
}

/**
 * What a seed fixes of the Moon (model/dashaCandidates `seedMoon`), said wherever a Moon fact the birth day leaves open
 * is written as certain under it (the tree's Lord natal, the inspector's Between the lords and Lords in the natal
 * chart): `With seed Budha picked: the Moon in Revatī (Pi) until 01:28.` The seed's nakṣatras and span as the Daśā
 * view's note names them; its sign when the span holds one.
 */
export function seedMoonText(m: SeedMoon, natal: ChartResult, display: DisplaySettings, mode: LabelMode): string {
  const sign = m.sign === null ? '' : ` (${signAbbr(m.sign, display.labels.script === 'hi' ? 'hi' : 'en')})`
  return `With seed ${seedLordName(m.row, mode)} picked: the Moon in ${candidateNakshatras(m.row, display)}${sign} ${candidateSpan(m.row, natal, display)}.`
}

/**
 * The title of any other fact the birth day leaves open and a picked seed's span fixes (W14; unknown-time UT-6.4, the
 * span's keys and arcs: model/dashaCandidates `seedSpan`), written plain with the seed named, as `seedMoonText` does for
 * the Moon: `With seed Budha picked: this holds for every birth until 01:28.` (Ketu's `22°27′` under seed Budha on New
 * Delhi 2025-10-08, which the day moves to `22°24′`). The span as the Daśā view's note writes it.
 */
export function seedFixedTitle(row: Pick<DashaCandidateRow, 'c'>, natal: ChartResult, display: DisplaySettings, mode: LabelMode): string {
  const span = candidateSpan(row, natal, display)
  return `With seed ${seedLordName(row, mode)} picked: this holds for every birth ${span === 'all day' ? 'of the day' : span}.`
}

/**
 * The title of a value marked Varies that is a seed's birth's (the birth its periods assume, `row.at`, as the Daśā
 * view's note and the inspector's seed line write it), in VARIES_TITLE's words: a seed away from the working moment
 * reads the Moon at its own birth, never at the working moment, which its span leaves out.
 */
export function seedVariesTitle(row: Pick<DashaCandidateRow, 'at'>, natal: ChartResult, display: DisplaySettings): string {
  return `The birth time is unknown: this is the value for a birth at ${dashaDateTime(row.at, dashaZone(natal), display)}, the birth these periods assume, and it changes with the birth time.`
}

/**
 * The title of the Daśā view's elapsed share and Birth balance in the Varies mark under a picked seed
 * (model/dashaCandidates `seedBalanceOpen`; W8, W14, W16): VARIES_TITLE's opening, the birth the periods assume as the
 * note beneath names it (its middle of the span, or the working moment), and the first mahādaśā's end over the span as
 * the note writes it (`seedMd1Ends`), so the reader sees how far the number moves: `The birth time is unknown: this is
 * the value for a birth at 2025-10-08 00:44, the middle of the span of seed Budha, and it changes with the birth time;
 * over that span the first mahādaśā ends between 2025-10-08 and 2026-12-09.` The seed is named by `seedLordName`, after
 * `of seed` (a yoginī's name carries her graha in parentheses, which a possessive would follow).
 */
export function seedRangeTitle(row: DashaCandidateRow, natal: ChartResult, display: DisplaySettings, mode: LabelMode): string {
  const zone = dashaZone(natal)
  const ends = seedMd1Ends(row, (jd) => dashaDate(jd, zone, display))
  const name = seedLordName(row, mode)
  const birth = row.working ? `the working moment, in the span of seed ${name}` : `the middle of the span of seed ${name}`
  const over = ends === null ? '' : ends.open ? `; over that span the first mahādaśā ends between ${ends.earliest} and ${ends.latest}` : `; over that span the first mahādaśā ends on ${ends.earliest}`
  return `The birth time is unknown: this is the value for a birth at ${dashaDateTime(row.at, zone, display)}, ${birth}, and it changes with the birth time${over}.`
}

/**
 * The Moon's signs over the birth day of an unknown time, in time order, from the engine's spans (`unknownTime.moonSigns`,
 * clipped to the day's window): `Pi until 01:28, Ar from 01:28` on the daśā clock; null without them.
 */
function moonSignSpans(fmt: RowFmt, script: 'en' | 'hi'): string | null {
  const ut = fmt.chart.unknownTime
  if (!ut || ut.moonSigns.length < 2) return null
  const at = (jd: number): string => dashaClock(jd, fmt.zone, fmt.display)
  return ut.moonSigns
    .map((m, i) => {
      const s = signAbbr(m.value, script)
      if (i === 0) return `${s} until ${at(m.end)}`
      if (i === ut.moonSigns.length - 1) return `${s} from ${at(m.start)}`
      return `${s} ${at(m.start)}–${at(m.end)}`
    })
    .join(', ')
}

/** The birth balance: the first MD's key and `formatDashaDuration(balanceYears)` (dashas §2.2). */
export function balanceText(tree: DashaTree, numerals: DisplaySettings['format']['numerals']): string {
  return formatDashaDuration(tree.balanceYears, tree.yearDays, { numerals })
}

/** Is the row id `id` a descendant of `p` (same system, p's path a proper prefix, inside p's span)? */
function isUnder(id: string, p: DashaPeriod): boolean {
  const m = /^([a-z]+):([^@]*)@(.+)$/.exec(id)
  if (!m || m[1] !== p.system) return false
  const path = m[2]!.split('/')
  const start = Number(m[3])
  return path.length > p.path.length && p.path.every((k, i) => String(k) === path[i]) && start >= p.startJdUt && start < p.endJdUt
}
