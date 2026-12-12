/**
 * Daśā explorer model (U4; DESIGN §5 Daśā explorer, §4.7; docs/spec/redesign/U4.md): the expansion reducer (the
 * re-expand fix), the durations the tree prints, the axis tick steps, the lanes layout and its audit, navigation
 * (siblings across parents, ancestors), the n/m sign count, and a source scan that the renderer computes no daśā
 * date, balance or sensitivity (D24).
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_CALC_SETTINGS, expandDasha, initEphemeris } from '@engine/index'
import { formatCountdown, formatDashaPeriodDuration, wallPartsAt, ymdFromYears } from '../../src/shared/format'
import type { ChartInput, ChartWarning, CompoundRelation, DashaPeriod, PointId, YoginiName } from '../../src/shared/types'
import { LEVEL_NAMES, dignityLabel, pointName, yoginiLabel, type LabelMode } from '../../src/renderer/src/model/names'
import { fixtureChart } from '../../src/renderer/src/mock/fixture'
import * as V from '../../src/main/validate/engine'
import { CHANNEL_HANDLERS, NEVER_ABORTED } from '../../src/engine-host/channels'
import { mockExpandDasha } from '../../src/renderer/src/mock/engineLite'
import {
  INITIAL_EXPANSION,
  LANE,
  TICK_MAX,
  TICK_MIN_PX,
  TICK_STEPS,
  ancestorsOf,
  applicabilityRuleName,
  axisTicks,
  glossRungAt,
  glossRungs,
  dashaWarningNote,
  DAY_SPAN,
  dayStartJd,
  dayTickStep,
  dayTicks,
  derivationSpan,
  expandFailureCause,
  expandRequest,
  expansionReducer,
  fineGroups,
  fineUnit,
  flattenTree,
  groupOf,
  isSubDay,
  keyForms,
  lordYearsText,
  laneDatePrecision,
  laneTicks,
  layoutLanes,
  mdYears,
  nearestChain,
  nextChanges,
  outsideChip,
  ownDuration,
  periodDuration,
  periodId,
  periodName,
  periodSource,
  periodTitleName,
  primaryName,
  periodStatus,
  proportionalRule,
  refocusAfterReplace,
  restingChain,
  runningChain,
  segHitsBox,
  shareOf,
  shareOperand,
  siblingOf,
  stepInstants,
  stepLength,
  stepUnit,
  instantsToSecond,
  factDrops,
  FACT_DROPS,
  charaVariantName,
  treeRows,
  viewFit,
  VIEW_FIT,
  TREE_FIT,
  TREE_MIN,
  signCount,
  relationName,
  sourceLevels,
  sourceNote,
  spanBar,
  splitLastWord,
  yearRuleNote,
  textExtent,
  tickStep,
  timelineState,
  zoomGutter,
  type ChildrenOf,
  type ExpansionState,
  type LanesInput,
} from '../../src/renderer/src/model/dasha'

const chart = fixtureChart()
const vim = chart.dashas.vimshottari
const UTC = { kind: 'fixed', offsetMinutes: 0 } as const
const IST = { kind: 'iana', zone: 'Asia/Kolkata' } as const

/** Children: eager to `levelsComputed`, then the mock engine's lazy expansion (memoised, as useDashaChildren). */
function childrenSource(): ChildrenOf {
  const memo = new Map<string, DashaPeriod[]>()
  return (p) => {
    if (p.children) return p.children
    if (p.level >= vim.maxLevels) return undefined
    const id = periodId(p)
    let kids = memo.get(id)
    if (!kids) {
      kids = mockExpandDasha(p, 1, vim.jdBirthUt, chart.settings)
      memo.set(id, kids)
    }
    return kids
  }
}
const childrenOf = childrenSource()
const eagerOnly: ChildrenOf = (p) => p.children

/** A moment inside the fixture's third Mahādaśā, in its second Antardaśā. */
const md3 = vim.periods.filter((p) => !p.zeroLength)[2]!
const ad2 = md3.children![1]!
const NOW = (ad2.startJdUt + ad2.endJdUt) / 2

describe('expansion reducer: the running path opens on a path change, never on a clock tick', () => {
  const auto = (s: ExpansionState, scope: string, ids: string[]): ExpansionState => expansionReducer(s, { t: 'auto', scope, ids })
  it('opens the running path for a new scope', () => {
    const s = auto(INITIAL_EXPANSION, 'vim|a', ['md', 'ad'])
    expect([...s.open]).toEqual(['md', 'ad'])
  })
  it('a tick that leaves the path unchanged is a no-op: a collapsed branch stays collapsed', () => {
    const s1 = auto(INITIAL_EXPANSION, 'vim|a', ['md', 'ad'])
    const s2 = expansionReducer(s1, { t: 'close', id: 'md' })
    const s3 = auto(s2, 'vim|a', ['md', 'ad'])
    expect(s3).toBe(s2)
    expect(s3.open.has('md')).toBe(false)
  })
  it('a new running path in the same scope opens the new ids and keeps the user’s other choices', () => {
    const s1 = auto(INITIAL_EXPANSION, 'vim|a', ['md', 'ad'])
    const s2 = expansionReducer(expansionReducer(s1, { t: 'close', id: 'ad' }), { t: 'open', ids: ['other'] })
    const s3 = auto(s2, 'vim|a', ['md', 'ad2'])
    expect(s3.open.has('ad')).toBe(false)
    expect(s3.open.has('ad2')).toBe(true)
    expect(s3.open.has('other')).toBe(true)
  })
  it('a new scope (another chart or system) starts a fresh set', () => {
    const s1 = expansionReducer(auto(INITIAL_EXPANSION, 'vim|a', ['md']), { t: 'open', ids: ['x'] })
    const s2 = auto(s1, 'yog|a', ['y1'])
    expect([...s2.open]).toEqual(['y1'])
  })
  it('open and close are no-ops when nothing changes (same object)', () => {
    const s1 = auto(INITIAL_EXPANSION, 'vim|a', ['md'])
    expect(expansionReducer(s1, { t: 'open', ids: ['md'] })).toBe(s1)
    expect(expansionReducer(s1, { t: 'close', id: 'nope' })).toBe(s1)
  })
})

describe('tree rows', () => {
  it('flattenTree lists every MD and the children of open rows; an open row without children is loading', () => {
    const run = runningChain(vim.periods, NOW, eagerOnly)
    expect(run.map((p) => p.level)).toEqual([1, 2])
    const rows = flattenTree(vim, new Set(run.map(periodId)), eagerOnly)
    const mds = vim.periods.filter((p) => !p.zeroLength)
    expect(rows.filter((r) => r.p.level === 1)).toHaveLength(mds.length)
    expect(rows.filter((r) => r.p.level === 2)).toHaveLength(md3.children!.filter((c) => !c.zeroLength).length)
    const adRow = rows.find((r) => r.id === periodId(ad2))!
    expect(adRow.expanded && adRow.loading).toBe(true)
    expect(rows.find((r) => r.id === periodId(md3))!.loading).toBe(false)
  })
  it('periodId includes the system, so two systems never share an id', () => {
    const y = chart.dashas.yogini.periods[0]!
    expect(periodId(y).startsWith('yogini:')).toBe(true)
    expect(periodId(vim.periods[0]!).startsWith('vimshottari:')).toBe(true)
  })
  it('status: past, running, the one NOW tag, future', () => {
    const p = { startJdUt: 10, endJdUt: 20 }
    expect(periodStatus(p, 20, false)).toBe('past')
    expect(periodStatus(p, 9, false)).toBe('future')
    expect(periodStatus(p, 10, true)).toBe('running')
    expect(periodStatus(p, 10, false)).toBe('now')
  })
  it('within-parent bar: at least 1.5 % wide, inside the bar, a now tick only when running', () => {
    const b = spanBar({ startJdUt: 99.99, endJdUt: 100 }, 0, 100, 50)
    expect(b.width).toBe(1.5)
    expect(b.left + b.width).toBeLessThanOrEqual(100)
    expect(b.now).toBeNull()
    expect(spanBar({ startJdUt: 25, endJdUt: 75 }, 0, 100, 50)).toEqual({ left: 25, width: 50, now: 50, from: 25, to: 75 })
    // The words a screen reader hears give the true span (truncated), not the drawn minimum width.
    expect(spanBar({ startJdUt: 12.7, endJdUt: 13.1 }, 0, 100, 50)).toMatchObject({ from: 12, to: 13, width: 1.5 })
  })
  it('source: the eager levels are the engine’s, deeper levels derived', () => {
    expect(periodSource(vim, { level: 2 })).toBe('engine')
    expect(periodSource(vim, { level: 3 })).toBe('derived')
  })
  // Updated (cohfix-U4): the inspector wrote `MD, AD engine · PD derived` under the header's `MD · AD engine, PD–PrD
  // derived` (QA cohesion: one fact, two forms; fix: one string for both). One function writes the tree's note, and both
  // the lanes header and the Derivation print it, so the two read the same text at every focus depth.
  it('source note: one string, the tree’s, for the lanes header and the Derivation', () => {
    expect(vim.levelsComputed).toBe(2)
    expect(sourceNote({ ...vim, maxLevels: 3 })).toBe('MD · AD engine, PD derived')
    expect(sourceNote({ ...vim, maxLevels: 5 })).toBe('MD · AD engine, PD–PrD derived')
    expect(sourceNote({ ...vim, maxLevels: 2 })).toBe('MD · AD engine')
    expect(sourceNote({ levelsComputed: 1, maxLevels: 1 })).toBe('MD engine')
    expect(sourceNote({ levelsComputed: 3, maxLevels: 4 })).toBe('MD · AD · PD engine, SD derived')
    expect(sourceLevels({ ...vim, maxLevels: 4 })).toEqual({ engine: ['MD', 'AD'], derived: ['PD', 'SD'] })
    expect(sourceNote(vim)).toBe(sourceNote({ levelsComputed: vim.levelsComputed, maxLevels: vim.maxLevels }))
    // Both writers print the tree's note (no per-chain variant), and nothing else in the explorer writes the phrase.
    for (const f of ['views/Dashas.tsx', 'components/DashaInspector.tsx']) {
      const src = readFileSync(join(__dirname, '../../src/renderer/src', f), 'utf8')
      expect(src, f).toMatch(/\bsourceNote\(tree\)/)
      expect(src, f).not.toMatch(/\bsourceNote\(tree, /)
      expect(src, f).not.toMatch(/` engine|' engine|engine \u00b7|engine ·/)
    }
  })
})

describe('durations the tree prints (formatDashaPeriodDuration; never 0y 0m 0d)', () => {
  it('every non-zero-length period down to level 3 has a non-zero duration', () => {
    const seen: string[] = []
    for (const md of vim.periods) {
      for (const ad of childrenOf(md) ?? []) {
        for (const pd of childrenOf(ad) ?? []) {
          if (pd.zeroLength) continue
          const s = formatDashaPeriodDuration(pd, vim.yearDays)
          expect(s, pd.path.join('›')).not.toBe('0y 0m 0d')
          seen.push(s)
        }
      }
    }
    expect(seen.length).toBeGreaterThan(700)
  })
  it('the explorer’s duration cells and inspector use the span formatter, not the deprecated day-count one', () => {
    for (const f of ['components/Dasha.tsx', 'components/DashaInspector.tsx', 'views/Dashas.tsx']) {
      const src = readFileSync(join(__dirname, '../../src/renderer/src', f), 'utf8')
      expect(src, f).not.toMatch(/\bformatPeriodDuration\(/)
    }
    const grid = readFileSync(join(__dirname, '../../src/renderer/src/components/Dasha.tsx'), 'utf8')
    expect(grid).toMatch(/periodDuration\(p, tree\.yearDays, props\.unit, numerals\)/)
    const ins = readFileSync(join(__dirname, '../../src/renderer/src/components/DashaInspector.tsx'), 'utf8')
    expect(ins).not.toMatch(/\bformatDashaPeriodDuration\(/)
    // Updated (U4-f1, QA q3): the inspector's Duration and its derivation steps took the row's padded group pair
    // (`periodDuration(p, …, unit)`: `Duration 0h 42m` over `12h 10m × 7/120 = 42m 37s`). A length written on its own
    // now reads its own pair (`ownDuration`); only the tree's column keeps the group pair.
    expect(ins).not.toMatch(/\bperiodDuration\(/)
    expect(ins).toMatch(/ownDuration\(p, tree\.yearDays, unit, numerals\)/)
    // Updated (cohU4-f1, QA cohesion): a derivation step wrote `isParentOfShare ? operand : ownDuration(c, …)`, so the
    // Sūkṣmadaśā over a prāṇa read `10:10 → 22:21 = 12h 10m 49s` (instants to the minute, a length to the second). Each
    // step now writes stepLength, its own length (ownDuration) unless it is the parent of a share line in days.
    // Updated (cohU4-f2): the share argument is named once (`shareDays`), so a step's instants (stepUnit) and its length
    // (stepLength) are decided from the same unit and the same share.
    expect(ins).toMatch(/const shareDays = isParentOfShare \? focusedDays : null/)
    expect(ins).toMatch(/stepInstants\(stepUnit\(c, tree\.yearDays, units\[i\] \?\? null, shareDays\), /)
    expect(ins).toMatch(/stepLength\(c, tree\.yearDays, units\[i\] \?\? null, shareDays, numerals\)/)
    expect(ins).not.toMatch(/isParentOfShare \? operand/)
  })
  /** The pattern of each unit pair (one per sibling group: U4.md §1). */
  const UNIT_RE = { dh: /^(\d+y )?(\d+m )?\d+d \d{1,2}h$/, hm: /^\d+h \d\dm$/, ms: /^\d+m \d\ds$/, s: /^\d+s$/ } as const
  /** A span of `days` from t = 0 (its nominal length in years `days / Y`, its elapsed days the same). */
  const span = (days: number, Y: number): DashaPeriod => ({ startJdUt: 0, endJdUt: days, startYearsFromBirth: 0, endYearsFromBirth: days / Y }) as DashaPeriod
  it('siblings read to one unit pair, chosen from the group’s longest member: never `42m 37s` beside `1h 49m`, nor `12h 10m` beside `1d 7h`', () => {
    const Y = 365.25
    const min = 1 / 1440
    // The 1973 prāṇas of the e2e (QA 83): 42m 37s, 1h 49m … Ve 2h 01m 46s, as one pair, `h m`, from the longest.
    const pr = [42 * min + 37 / 86400, 109 * min, 97 * min, 121 * min + 46 / 86400, 36 * min + 32 / 86400].map((d) => span(d, Y))
    expect(fineUnit(pr, Y)).toBe('hm')
    expect(pr.map((p) => periodDuration(p, Y, 'hm'))).toEqual(['0h 42m', '1h 49m', '1h 37m', '2h 01m', '0h 36m'])
    // The sūkṣmas around them: 12h 10m beside a day and more, as `d h`, the days the tree's own (ymdFromYears).
    const sd = [12 * 60 * min + 10 * min, 1 + 7 / 24 + 0.01, 1 + 3 / 24 + 0.01, 1 + 9 / 24 + 0.01].map((d) => span(d, Y))
    expect(fineUnit(sd, Y)).toBe('dh')
    expect(sd.map((p) => periodDuration(p, Y, 'dh'))).toEqual(['0d 12h', '1d 7h', '1d 3h', '1d 9h'])
    // Under an hour throughout: `m s`, the minutes kept at zero; under a minute: seconds.
    const deep = [18.8 / 86400, 150 / 86400].map((d) => span(d, Y))
    expect(fineUnit(deep, Y)).toBe('ms')
    expect(deep.map((p) => periodDuration(p, Y, 'ms'))).toEqual(['0m 18s', '2m 30s'])
    expect(fineUnit([span(20 / 86400, Y)], Y)).toBe('s')
    expect(periodDuration(span(20 / 86400, Y), Y, 's')).toBe('20s')
    // A group of a day and more reads to the day (no unit pair), as formatDashaPeriodDuration writes it.
    const days = [span(23.4, Y), span(61.2, Y)]
    expect(fineUnit(days, Y)).toBeNull()
    expect(days.map((p) => periodDuration(p, Y, null))).toEqual(days.map((p) => formatDashaPeriodDuration(p, Y)))
    // Zero-length periods (Cara) never decide a group's pair.
    expect(fineUnit([...days, { ...span(0, Y), zeroLength: true }], Y)).toBeNull()
    expect(periodDuration(pr[0]!, Y, 'hm', 'devanagari')).toBe('०h ४२m')
  })
  it('a length written on its own (the inspector) is never the column’s padded pair: `42m 37s`, never `0h 42m`', () => {
    const Y = 365.25
    const min = 1 / 1440
    // The 1973 prāṇas (QA 83 / q3): `0h 42m` in the tree's `h m` column; alone, `42m 37s`, as the share line writes it.
    const pr = [42 * min + 37 / 86400, 109 * min, 97 * min, 121 * min + 46 / 86400, 36 * min + 32 / 86400].map((d) => span(d, Y))
    expect(pr.map((p) => ownDuration(p, Y, 'hm'))).toEqual(['42m 37s', '1h 49m', '1h 37m', '2h 01m', '36m 32s'])
    for (const p of pr) expect(ownDuration(p, Y, 'hm')).toBe(derivationSpan(p.endJdUt - p.startJdUt))
    // A sūkṣma of hours among siblings of a day and more: `0d 12h` in the column, `12h 10m` alone; the longer ones keep
    // their row's days and hours (`1d 7h`), which carry no zero unit.
    const sd = [12 * 60 * min + 10 * min, 1 + 7 / 24 + 0.01].map((d) => span(d, Y))
    expect(sd.map((p) => ownDuration(p, Y, 'dh'))).toEqual(['12h 10m', '1d 7h'])
    // Under an hour and under a minute: the leading unit is never zero.
    expect(ownDuration(span(18.8 / 86400, Y), Y, 'ms')).toBe('18s')
    expect(ownDuration(span(150 / 86400, Y), Y, 'ms')).toBe('2m 30s')
    // A day and more reads as its row (to the day; a whole number of years snaps).
    for (const p of [span(23.4, Y), span(61.2, Y), span(19 * Y, Y)]) expect(ownDuration(p, Y, null)).toBe(periodDuration(p, Y, null))
    expect(ownDuration(span(19 * Y, Y), Y, null)).toBe('19y 0m 0d')
    expect(ownDuration(pr[0]!, Y, 'hm', 'devanagari')).toBe('४२m ३७s')
  })
  it('every sibling group of a real tree down to level 4 reads to one pair; `d h` keeps the tree’s own days and the truncated hours', () => {
    const Y = vim.yearDays
    const groups: DashaPeriod[][] = []
    const walk = (ps: readonly DashaPeriod[] | undefined): void => {
      if (!ps?.length) return
      groups.push([...ps])
      for (const p of ps) if (!p.zeroLength && p.level < 4) walk(childrenOf(p))
    }
    walk(childrenOf(md3))
    const units = groups.map((g) => fineUnit(g, Y))
    expect(units.filter((u) => u === 'dh').length).toBeGreaterThan(0)
    expect(units.filter((u) => u === null).length).toBeGreaterThan(5)
    groups.forEach((g, i) => {
      const u = units[i]!
      const live = g.filter((p) => !p.zeroLength)
      if (u === null) {
        for (const p of live) expect(periodDuration(p, Y, null)).toBe(formatDashaPeriodDuration(p, Y))
        return
      }
      // One pattern for the whole group, chosen from its longest member.
      for (const p of live) expect(periodDuration(p, Y, u), p.path.join('›')).toMatch(UNIT_RE[u])
      if (u === 'dh') {
        expect(live.some((p) => !isSubDay(p, Y))).toBe(true)
        for (const p of live) {
          const v = ymdFromYears(p.endYearsFromBirth - p.startYearsFromBirth, Y)
          expect(periodDuration(p, Y, 'dh')).toMatch(new RegExp(`(^|\\s)${v.days}d ${Math.floor(v.dayFraction * 24 + 1e-9)}h$`))
        }
      }
    })
  })
})

// Updated (cohfix-U4): the explorer wrote its day counts against the number (`in 41d`, a recorded DESIGN delta) while
// Home wrote `in 1 mo 10 d` for the same change and DESIGN §2 / display §9.6.3 write `in 41 d` (QA cohesion: one event
// read three ways). Every countdown of the explorer is now formatCountdown's own text, with `yearsMonths`, so one
// instant reads one way on every screen that calls it.
describe('countdowns: display §9.6.3 formatCountdown, unchanged, in the tree, the inspector and Next changes', () => {
  const NOON = 2461382 // 2026-12-07 12:00 UT
  const cd = (t: number, zone: Parameters<typeof formatCountdown>[2] = UTC, numerals?: 'devanagari'): string => formatCountdown(NOON, t, zone, { yearsMonths: true, numerals }).text
  it('civil days `in 41 d` (a space before the unit) under a year, `in 3y 10m` from one, the clock form under 24 h (SCOPE ruling 12)', () => {
    expect(cd(NOON + 41)).toBe('in 41 d')
    expect(cd(NOON + 215)).toBe('in 215 d')
    expect(cd(NOON + 364)).toBe('in 364 d')
    expect(cd(NOON + 460)).toBe('in 1y 3m')
    expect(cd(NOON + 1400)).toBe('in 3y 10m')
    expect(cd(NOON + 0.11)).toBe('in 2h 38m')
    expect(cd(NOON - 6)).toBe('6 d ago')
    expect(cd(NOON + 6, UTC, 'devanagari')).toBe('in ६ d')
    // Updated (U4-f1, SCOPE ruling 12): this check expected `in 1 d` for 17:30 IST now and 00:42 IST tomorrow, a change
    // 7 h 12 m away, because it crossed the zone's midnight. Ruling 12 reads DESIGN §2's "under one day" as elapsed time:
    // under 24 h the clock form in every zone, `in 7h 12m`; from 24 h on, civil days in the zone.
    expect(cd(NOON + 0.3, IST)).toBe('in 7h 12m')
    expect(cd(NOON + 0.3, UTC)).toBe('in 7h 12m')
    // 28 h 48 m later: 22:18 IST the next day, one civil day; 31 h 12 m later: 00:42 IST two dates on, `in 2 d`.
    expect(cd(NOON + 1.2, IST)).toBe('in 1 d')
    expect(cd(NOON + 1.3, IST)).toBe('in 2 d')
  })
  it('the explorer calls formatCountdown with `yearsMonths` and never rewrites its text', () => {
    for (const f of ['components/Dasha.tsx', 'components/DashaInspector.tsx']) {
      const src = readFileSync(join(__dirname, '../../src/renderer/src', f), 'utf8')
      const calls = src.match(/\bformatCountdown\([^)]*\)/g) ?? []
      expect(calls.length, f).toBeGreaterThan(0)
      for (const c of calls) expect(c, f).toMatch(/yearsMonths: true/)
      expect(src, f).not.toMatch(/\bperiodCountdown\b|\.text\.replace\(/)
    }
  })
  // Updated (cohfix-U4): the inspector printed the running period's share with one decimal (`33.7% elapsed`); display
  // §9.6.4 sets k = 0 for a period's `% elapsed` and k = 2 for the seed's elapsed share only.
  it('a period’s % elapsed reads whole percent (k = 0); the seed’s share two decimals (k = 2)', () => {
    const ins = readFileSync(join(__dirname, '../../src/renderer/src/components/DashaInspector.tsx'), 'utf8')
    const pct = ins.match(/\bformatPercent\(f, \d/g) ?? []
    expect(pct.length).toBeGreaterThan(0)
    for (const c of pct) expect(c).toBe('formatPercent(f, 0')
    const view = readFileSync(join(__dirname, '../../src/renderer/src/views/Dashas.tsx'), 'utf8')
    expect(view).toMatch(/formatPercent\(Math\.min\(1, Math\.max\(0, tree\.elapsedAtBirth\)\), 2, numerals\)/)
  })
})

describe('axis ticks (the reference: decades, two years, quarters)', () => {
  const months = (y: number): number => y * 365.2425
  it('tick step: the finest of 1 2 3 6 12 24 60 120 240 600 months with ≤ 14 ticks ≥ 50 px apart', () => {
    expect(tickStep(months(120), 1620)).toBe(120)
    expect(tickStep(months(20), 1620)).toBe(24)
    expect(tickStep(months(2.83), 1620)).toBe(3)
    // 1280: the same choices fit the narrower lanes
    expect(tickStep(months(120), 806)).toBe(120)
    expect(tickStep(months(20), 806)).toBe(24)
    expect(tickStep(months(2.83), 806)).toBe(3)
    for (const [y, px] of [
      [0.2, 300],
      [1, 900],
      [7, 1200],
      [40, 500],
      [120, 2000],
    ] as const) {
      const s = tickStep(months(y), px)
      expect(TICK_STEPS).toContain(s)
      const n = (y * 12) / s
      expect(n, `${y} y over ${px} px`).toBeLessThanOrEqual(TICK_MAX)
      expect((px * s) / (y * 12), `${y} y over ${px} px`).toBeGreaterThanOrEqual(TICK_MIN_PX - 1e-9)
    }
  })
  it('month ticks sit on calendar multiples (quarters Jan Apr Jul Oct) strictly inside the span', () => {
    const t0 = 2460609.5 // 2024-10-26
    const t1 = t0 + 1034.89
    const t = axisTicks(t0, t1, 3, IST)
    expect(t[0]!.label).toBe('2025-01')
    expect(t.every((x) => /^\d{4}-(01|04|07|10)$/.test(x.label) && x.jd > t0 && x.jd < t1)).toBe(true)
  })
  it('one- and two-year ticks count from the first new year after the start; five and more on multiples', () => {
    const t0 = 2454765.5 // 2008-10-26
    expect(axisTicks(t0, t0 + 20 * 365.25, 24, UTC).map((x) => x.label).slice(0, 3)).toEqual(['2009', '2011', '2013'])
    expect(axisTicks(t0, t0 + 120 * 365.25, 120, UTC)[0]!.label).toBe('2010')
  })
})

describe('lanes layout (§4.7 audit)', () => {
  /** Inter-ish advance: 0.56 em a glyph, bold a little wider. */
  const measure = (t: string, px: number, w: 400 | 500 | 600): number => t.length * px * (w === 600 ? 0.6 : 0.56)
  const lanesAt = (now: number, W: number): LanesInput => {
    const run = runningChain(vim.periods, now, childrenOf, 3)
    const [md, ad] = run
    const first = vim.periods[0]!
    const last = vim.periods[vim.periods.length - 1]!
    return {
      W,
      now,
      jdBirth: vim.jdBirthUt,
      zone: IST,
      lanes: [
        { periods: vim.periods, t0: first.startJdUt, t1: last.endJdUt, gutter: ['Life', 'Mahādaśā'] },
        { periods: childrenOf(md!)!, t0: md!.startJdUt, t1: md!.endJdUt, gutter: [`${md!.key} MD`, 'Antardaśā'] },
        { periods: childrenOf(ad!)!, t0: ad!.startJdUt, t1: ad!.endJdUt, gutter: [`${ad!.key} AD`, LEVEL_NAMES[2]!.long] },
      ],
      forms: (p) => keyForms(String(p.key)),
      title: (p) => `${p.key} · ${p.startJdUt}`,
      preTitle: () => 'Before birth',
      nowText: 'now 2026-12-07 10:48',
      nowYear: '2026',
      measure,
    }
  }
  it.each([1620, 1100, 806])('three lanes at W %i: no audit errors, a pin in each lane, every MD labelled (a birth-straddling MD on a chip when its post-birth part is too narrow)', (W) => {
    const out = layoutLanes(lanesAt(NOW, W))
    expect(out.errors).toEqual([])
    expect(out.pins).toBe(3)
    expect(out.unlabeled.filter((u) => !u.includes('›'))).toEqual([])
    // Segments are never drawn under 2 px (a run of tiny periods merges into one band).
    const segs = out.prims.filter((q) => q.k === 'rect' && /\bseg-[ab]\b/.test(q.cls) && !q.cls.includes('pin-ko'))
    expect(segs.every((q) => q.k === 'rect' && q.w >= 2)).toBe(true)
  })
  /** The Devanagari keys (names.ts abbrHi) and their ink in the bundled faces at 10.5 px 600 (canvas TextMetrics,
   *  measured in Electron: `के` rises to 0.896 em, the `ू` of `सू` hangs to 0.277 em; Inter's `Su` 0.737 / 0.011). */
  const HI: Record<string, string> = { Su: 'सू', Mo: 'चं', Ma: 'मं', Me: 'बु', Ju: 'गु', Ve: 'शु', Sa: 'श', Ra: 'रा', Ke: 'के' }
  const deva = (s: string, px: number): [number, number] => [px * (/[ेैिींँ]|र्/.test(s) ? 0.896 : /[ऀ-ॿ]/.test(s) ? 0.632 : 0.737), px * (/[ुूृ]/.test(s) ? 0.277 : 0.011)]
  /** The running AD's Sūrya sub-period's lanes with now 5 px into its AD-lane segment: the pin's stem crosses its label. */
  const suAt = (W: number): LanesInput => {
    const md = runningChain(vim.periods, NOW, childrenOf, 1)[0]!
    const su = childrenOf(md)!.find((p) => p.key === 'Su')!
    const now = su.startJdUt + (5 * (md.endJdUt - md.startJdUt)) / (W - LANE.rightPad - LANE.L)
    return { ...lanesAt(now, W), forms: (p) => keyForms(HI[String(p.key)] ?? String(p.key)), ink: deva }
  }
  it('a text box holds its ink: the em box’s 0.78 / 0.24, grown where a Devanagari vowel sign draws past it', () => {
    const key = { px: 10.5, w: 600 } as const
    expect(textExtent('Su', key)).toEqual([10.5 * 0.78, 10.5 * 0.24])
    expect(textExtent('Su', key, deva)).toEqual([10.5 * 0.78, 10.5 * 0.24])
    expect(textExtent('सू', key, deva)).toEqual([10.5 * 0.78, 10.5 * 0.277])
    expect(textExtent('के', key, deva)).toEqual([10.5 * 0.896, 10.5 * 0.24])
  })
  it.each([1620, 1100, 806])('the now pin’s knock-out chip holds its label’s whole ink, `सू`’s ū-hook included, at W %i (QA U4-q2)', (W) => {
    const out = layoutLanes(suAt(W))
    expect(out.errors).toEqual([])
    expect(out.chips).toBeGreaterThan(0)
    const chips = out.prims.flatMap((q) => (q.k === 'rect' && q.cls.endsWith(' pin-ko') && !q.cls.startsWith('sel-w') ? [q] : []))
    const rows = out.prims.flatMap((q) => (q.k === 'label' ? q.rows : []))
    const su = rows.filter((r) => r.text === 'सू' && chips.some((c) => c.x <= r.x && r.x < c.x + c.w && c.y < r.y && r.y < c.y + c.h))
    expect(su.length).toBeGreaterThan(0)
    for (const r of su) {
      const c = chips.find((q) => q.x <= r.x && r.x < q.x + q.w && q.y < r.y && r.y < q.y + q.h)!
      const [up, down] = deva('सू', 10.5)
      // The whole ink box, with half a pixel to spare each way; the chip stays inside the lane (never over its outline).
      expect(c.y).toBeLessThanOrEqual(r.y - up - 0.45)
      expect(c.y + c.h).toBeGreaterThanOrEqual(r.y + down + 0.45)
      expect(c.x + c.w).toBeGreaterThanOrEqual(r.x + measure('सू', 10.5, 600) + 1.45)
    }
  })
  it('a knock-out chip takes in the stem’s whole width: no sliver of stem runs beside its label (U4-f3, `सू` at 1366)', () => {
    const W = 1100
    const md = runningChain(vim.periods, NOW, childrenOf, 1)[0]!
    const su = childrenOf(md)!.find((p) => p.key === 'Su')!
    const px = (W - LANE.rightPad - LANE.L) / (md.endJdUt - md.startJdUt)
    // The Sūrya AD's segment in the AD lane, and the strokes a chip stays inside: its boundary and its current outline.
    const a = LANE.L + (su.startJdUt - md.startJdUt) * px
    const b = LANE.L + (su.endJdUt - md.startJdUt) * px
    const lo = Math.round(a) + 1
    const hi = Math.round(a) + Math.round(b - a) - 1
    let grazed = 0
    let checked = 0
    // The pin from the segment's start to past its label's end, a third of a pixel at a time: wherever the stem is
    // chipped, the chip holds it across, half a pixel each side, up to the segment's own strokes.
    for (let d = 0; d <= 24; d += 1 / 3) {
      const out = layoutLanes({ ...suAt(W), now: su.startJdUt + d / px })
      expect(out.errors, `+${d.toFixed(2)} px`).toEqual([])
      const row = out.prims.flatMap((q) => (q.k === 'label' ? q.rows : [])).find((r) => r.text === 'सू' && Math.abs(r.x - (a + 3)) < 0.11)!
      const c = out.prims.find((q) => q.k === 'rect' && q.cls.endsWith(' pin-ko') && !q.cls.startsWith('sel-w') && q.x <= row.x && row.x < q.x + q.w && q.y < row.y && row.y < q.y + q.h)
      if (!c || c.k !== 'rect') continue
      const nx = Math.round(a + d)
      checked += 1
      grazed += nx - 1 < c.x + 1.5 || nx + 1 > c.x + c.w - 1.5 ? 1 : 0
      expect(c.x, `+${d.toFixed(2)} px`).toBeLessThanOrEqual(Math.max(nx - 1.45, lo))
      expect(c.x + c.w, `+${d.toFixed(2)} px`).toBeGreaterThanOrEqual(Math.min(nx + 1.45, hi))
    }
    expect(checked).toBeGreaterThan(20)
    // Some of those stems grazed the label chip's edge (the case it used to leave a sliver of).
    expect(grazed).toBeGreaterThan(0)
  })
  it('the audit holds the pin’s stem to a chipped label’s ink outside its chip; a chip is no exemption', () => {
    // The old chip, cap height + 1 px, against `सू` at baseline 100: the ū-hook below it is what the stem may touch.
    const box: [number, number, number, number] = [60, 100 - 10.5 * 0.78, 72, 100 + 10.5 * 0.277]
    expect(outsideChip(box, [58.5, 100 - 10.5 * 0.74 - 1, 73.5, 101])).toEqual([[60, 101, 72, box[3]]])
    expect(outsideChip(box, [58.5, box[1] - 0.5, 73.5, box[3] + 0.5])).toEqual([])
    expect(outsideChip(box, null)).toEqual([box])
    // A chip computed short of the ink its label is drawn with (the key's ink read taller the second time, as a chip from
    // another box would be): the stem through the uncovered part is an error.
    const calls = new Map<string, number>()
    const short = (s: string, px: number): [number, number] => {
      const n = (calls.get(s) ?? 0) + 1
      calls.set(s, n)
      const [up, down] = deva(s, px)
      return s === 'सू' && n % 2 === 0 ? [Math.max(up, px * 0.78) + 2, down] : [up, down]
    }
    const out = layoutLanes({ ...suAt(1100), ink: short })
    expect(out.errors).toEqual(['lanes: now pin stem touches text “सू”'])
  })
  it('the lanes stack: life 20, zoomed 28, a funnel and an axis row between, nothing past the width', () => {
    const out = layoutLanes(lanesAt(NOW, 1620))
    // The life axis baseline at 12, its lane 6 below; each zoomed lane under a funnel and its axis row (the reference's 162).
    expect(out.H).toBe(LANE.axis0 + 6 + LANE.life + 2 * (LANE.funnel + LANE.axisRow + LANE.lane) + LANE.bottom)
    expect(out.H).toBe(162)
    for (const q of out.prims) {
      if (q.k === 'rect') expect(q.x + q.w).toBeLessThanOrEqual(1620 + 0.5)
      if (q.k === 'text') expect(q.t.x).toBeLessThanOrEqual(1620)
    }
  })
  it('stroke-through-text detection (Liang–Barsky)', () => {
    expect(segHitsBox(0, 5, 10, 5, [2, 0, 4, 10])).toBe(true)
    expect(segHitsBox(0, 5, 10, 5, [2, 6, 4, 10])).toBe(false)
    expect(segHitsBox(5, 0, 5, 3, [0, 4, 10, 8])).toBe(false)
  })
  // Updated (U4-cf2): the ladder had a middle rung, the name cut to three letters and a period (`Bhr.`, `Maṅ.`), which
  // the inspector's path also took (`Bha. › Maṅ. › Siddhā`): no traditional abbreviation, a third short form beside the
  // lanes' graha keys and the tree's names (QA: Yoginī short forms). A yoginī's one short form is her graha's key.
  it('the ladder: one entry per rung, the name then its short key (a yoginī’s graha key); never a cut of the name', () => {
    expect(keyForms('Bhramari', 'Ma')).toEqual(['Bhramari', 'Ma'])
    expect(keyForms('Maṅgalā', 'Mo')).toEqual(['Maṅgalā', 'Mo'])
    expect(keyForms('Saṅkaṭā', 'Ra')).toEqual(['Saṅkaṭā', 'Ra'])
    expect(keyForms('Ulkā', 'Sa')).toEqual(['Ulkā', 'Sa'])
    // A key with no short form (a graha's, a sign's) is its own only rung.
    expect(keyForms('Ve')).toEqual(['Ve'])
    expect(keyForms('Ve', 'Ve')).toEqual(['Ve'])
    for (const k of ['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata'] as YoginiName[])
      for (const m of ['en', 'iast', 'hi'] as const) for (const f of keyForms(yoginiLabel(k, m), 'Su')) expect(f.endsWith('.'), f).toBe(false)
  })
  it('every segment fill names itself (title); a segment with neither its key nor a run mark is an audit error', () => {
    const inp = lanesAt(NOW, 1620)
    const out = layoutLanes(inp)
    const fills = out.prims.filter((q) => q.k === 'rect' && /^seg-[ab]$/.test(q.cls))
    expect(fills.length).toBeGreaterThan(20)
    expect(fills.every((q) => q.k === 'rect' && typeof q.title === 'string' && q.title.length > 0)).toBe(true)
    expect(out.unlabeled).toEqual([])
    // A measure so wide that not even the dot fits: each lane is one run with no mark, and each is an error (rule 7).
    const tight = layoutLanes({ ...inp, measure: (t) => t.length * 4000 })
    expect(tight.unlabeled).toHaveLength(3)
    expect(tight.unlabeled.every((u) => / \(room -?[\d.]+ need [\d.]+\)$/.test(u))).toBe(true)
    expect(tight.errors.filter((e) => e.startsWith('lanes: unlabeled '))).toHaveLength(3)
  })
  it('the life axis marks birth also when the first mahādaśā starts at birth (Cara), at the lane’s left edge', () => {
    const inp = lanesAt(NOW, 1620)
    const life = inp.lanes[0]!
    const out = layoutLanes({ ...inp, jdBirth: life.t0, lanes: [life] })
    const birth = out.prims.find((q) => q.k === 'text' && q.t.text.startsWith('birth '))
    expect(birth?.k === 'text' && birth.t.x).toBe(LANE.L)
    expect(out.prims.some((q) => q.k === 'line' && q.cls === 'birth')).toBe(true)
    expect(out.errors).toEqual([])
  })
  it('the life axis never drops `birth yyyy` beside the now year: 240 seeded births within 3 years of now, at four widths', () => {
    // QA U4-f2 minor: an unknown time's chart dated last year lost its `birth 2025` (an unlabelled tick beside `2026`);
    // the label now ends at its tick, else just before the now year (after it, for a birth to come), and beats decades.
    let seed = 0x5eed14
    const rnd = (): number => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    let near = 0
    for (let k = 0; k < 240; k++) {
      const W = [1620, 1100, 912, 806][k % 4]!
      const inp = lanesAt(NOW, W)
      const life = inp.lanes[0]!
      const jdBirth = NOW + (rnd() * 6 - 3) * 365.25
      const out = layoutLanes({ ...inp, jdBirth, lanes: [life] })
      const texts = out.prims.flatMap((q) => (q.k === 'text' ? [q.t] : []))
      const birth = texts.find((t) => t.text.startsWith('birth '))
      const tick = out.prims.find((q) => q.k === 'line' && q.cls === 'birth')
      const ctx = `W ${W}, birth ${(jdBirth - NOW).toFixed(1)} d from now`
      expect(birth, ctx).toBeDefined()
      expect(texts.some((t) => t.cls === 'now-t' && t.text === '2026'), ctx).toBe(true)
      expect(out.errors.filter((e) => /overlap|birth|crosses text/.test(e)), ctx).toEqual([])
      // Beside its tick: starting or ending at it, or as near as the now year leaves room for.
      const w = measure(birth!.text, 10, 400)
      const bx = tick!.k === 'line' ? tick!.x1 : 0
      expect(Math.min(Math.abs(birth!.x - bx), Math.abs(birth!.x + w - bx)), ctx).toBeLessThanOrEqual(measure('2026', 10, 600) / 2 + 4 + 1)
      if (Math.abs(jdBirth - NOW) < 2 * 365.25) near += 1
    }
    expect(near).toBeGreaterThan(100)
  })

  it('Devanagari numerals: the lane dates, ticks and birth year are written in them', () => {
    const out = layoutLanes({ ...lanesAt(NOW, 1620), numerals: 'devanagari' })
    const texts = out.prims.flatMap((q) => (q.k === 'text' ? [q.t.text] : q.k === 'label' ? q.rows.map((r) => r.text) : []))
    const dated = texts.filter((t) => /\d|[०-९]/.test(t) && !t.startsWith('now') && !/^\d{4}$/.test(t) && t !== '2026')
    expect(dated.length).toBeGreaterThan(10)
    expect(dated.filter((t) => /[0-9]/.test(t))).toEqual([])
    expect(texts.some((t) => /^birth [०-९]{4}$/.test(t))).toBe(true)
    expect(out.errors).toEqual([])
  })
  /** The selection's drawn parts in a layout: fills, bars and the keys that carry `sel`. */
  const selParts = (out: ReturnType<typeof layoutLanes>): { fills: { x: number; w: number; y: number }[]; bars: { x: number; w: number; y: number }[]; keys: string[] } => ({
    fills: out.prims.flatMap((q) => (q.k === 'rect' && q.cls === 'sel-w' ? [{ x: q.x, w: q.w, y: q.y }] : [])),
    bars: out.prims.flatMap((q) => (q.k === 'rect' && q.cls === 'sel-bar' ? [{ x: q.x, w: q.w, y: q.y }] : [])),
    keys: out.prims.flatMap((q) => (q.k === 'label' ? q.rows.filter((r) => r.cls.split(' ').includes('sel')).map((r) => r.text) : [])),
  })
  it.each([1620, 1100, 806])('the focused chain is drawn selected, one period per lane, distinct from the current one (W %i)', (W) => {
    const inp = lanesAt(NOW, W)
    const [md, ad] = runningChain(vim.periods, NOW, childrenOf, 3)
    const pds = childrenOf(ad!)!.filter((p) => !p.zeroLength)
    const curPd = pds.find((p) => p.startJdUt <= NOW && NOW < p.endJdUt)!
    // The time bar's →: the PD after the running one (the QA's `Ju` beside the running `Ra`).
    const next = pds[pds.indexOf(curPd) + 1] ?? pds[pds.indexOf(curPd) - 1]!
    const lanes = inp.lanes.map((l, i) => ({ ...l, selected: [md!, ad!, next][i] ?? null }))
    const out = layoutLanes({ ...inp, lanes })
    expect(out.errors).toEqual([])
    expect(out.selected).toEqual([md!, ad!, next].map((p) => p.path.join('›')))
    const parts = selParts(out)
    expect(parts.fills).toHaveLength(3)
    expect(parts.bars).toHaveLength(3)
    // The PD lane's selection lies over the focused PD's own span, not over the current one (which keeps its outline).
    const X = (jd: number): number => LANE.L + ((jd - ad!.startJdUt) / (ad!.endJdUt - ad!.startJdUt)) * (W - LANE.rightPad - LANE.L)
    const pdFill = parts.fills[2]!
    expect(Math.abs(pdFill.x - X(next.startJdUt))).toBeLessThan(0.6)
    expect(Math.abs(pdFill.x + pdFill.w - X(next.endJdUt))).toBeLessThan(0.6)
    const cur = out.prims.filter((q) => q.k === 'rect' && q.cls === 'cur-o')
    expect(cur).toHaveLength(3)
    const curPdBox = cur[2]!
    expect(curPdBox.k === 'rect' && Math.abs(curPdBox.x - X(curPd.startJdUt)) < 1.1).toBe(true)
    // Its key is in the selection's class (the accent); the current PD's key keeps `cur`, not `sel`.
    expect(parts.keys).toContain(String(next.key))
    // The bar sits on the lane's bottom edge, 2 px, under every text (the audit found none touching it).
    for (const b of parts.bars) expect(b.w).toBeGreaterThanOrEqual(2)
    // Nothing focused: no selection drawn at all.
    const none = layoutLanes(inp)
    expect(none.selected).toEqual([])
    expect(selParts(none).fills).toHaveLength(0)
  })
  it('a focused period that is also the current one carries both signs: the selection and the outline with the pin', () => {
    const inp = lanesAt(NOW, 1620)
    const chain = runningChain(vim.periods, NOW, childrenOf, 3)
    const out = layoutLanes({ ...inp, lanes: inp.lanes.map((l, i) => ({ ...l, selected: chain[i] ?? null })) })
    expect(out.errors).toEqual([])
    expect(out.pins).toBe(3)
    expect(selParts(out).bars).toHaveLength(3)
    expect(out.prims.filter((q) => q.k === 'rect' && q.cls === 'cur-o')).toHaveLength(3)
    // A chip over the selected span is in the selection's fill, never the lane's plain tone.
    const chips = out.prims.filter((q) => q.k === 'rect' && q.cls.endsWith('pin-ko'))
    expect(chips.some((q) => q.k === 'rect' && q.cls === 'sel-w pin-ko')).toBe(out.chips > 0)
  })
  it('a run of one period is marked `•`, never `+1` (which reads “one more hidden”)', () => {
    const inp = lanesAt(NOW, 1620)
    const life = inp.lanes[0]!
    const lone = life.periods.filter((p) => !p.zeroLength)[3]!
    // That one Mahādaśā's only key is too long for its segment; its neighbours keep theirs.
    const forms = (p: DashaPeriod): string[] => (p === lone ? ['W'.repeat(400)] : keyForms(String(p.key)))
    const out = layoutLanes({ ...inp, lanes: [life], forms })
    expect(out.errors).toEqual([])
    expect(out.marks).toEqual([`•: ${lone.path.join('›')}`])
    expect(out.prims.some((q) => q.k === 'label' && q.rows.some((r) => r.text === '+1'))).toBe(false)
  })
  it('a zoomed lane’s gutter names its period by the key the lane above draws; a gutter never runs into the lane', () => {
    const inp = lanesAt(NOW, 1620)
    const [md, ad] = runningChain(vim.periods, NOW, childrenOf, 2)
    const lanes = inp.lanes.map((l, i) => (i === 0 ? l : { ...l, zoom: { p: [md!, ad!][i - 1]!, label: (k: string) => `${k} · drawn ${i === 1 ? 'MD' : 'AD'}` } }))
    const out = layoutLanes({ ...inp, lanes })
    expect(out.gutters).toEqual(['Life', `${String(md!.key)} · drawn MD`, `${String(ad!.key)} · drawn AD`])
    expect(out.errors).toEqual([])
    const wide = layoutLanes({ ...inp, lanes: inp.lanes.map((l, i) => (i === 1 ? { ...l, gutter: ['Bhrāmarī Bhrāmarī Bhrāmarī MD', 'Antardaśā'] as const } : l)) })
    expect(wide.errors.filter((e) => e.startsWith('lanes: gutter '))).toHaveLength(1)
  })

  // QA U4-r3: the 10 px date (SCOPE I4) with 2 px after it needed 45.51 px; the Sūrya sub-period, always 6/120 of its
  // parent, is 48.25 px in the 965 px lane at 1440 (room 45.25 after a + 3), so every Viṃśottarī lane at the reference
  // width lost a date, often the running and selected one. The date row now ends 1.5 px before the boundary
  // (DATE_CLEAR); below that width a lane of months steps to the key over its year before the key alone.
  describe('the ladder on the real Inter advances (§4.7 rules 6–7, QA U4-r3)', () => {
    /**
     * The lanes' faces in the bundled tnum-patched Inter (opsz 14), measured in Electron's Chromium with an SVG <text>
     * and getComputedTextLength(), as DashaTimeline measures: the tabular figure 6.484375 and the hyphen 4.6015625 at
     * 400 10 px (`2016-09` 43.5078125, `2016` 25.9375), the graha keys at 600 10.5 px. Other strings (the gutters, the
     * now text) keep the approximate advance: they never enter a segment label's ladder.
     */
    const FIG = 6.484375
    const HYPHEN = 4.6015625
    const KEY: Readonly<Record<string, number>> = { Su: 13.2578125, Mo: 16.078125, Ma: 15.71875, Me: 15.8984375, Ju: 12.5234375, Ve: 13.25, Sa: 12.859375, Ra: 12.828125, Ke: 13.1875 }
    const inter = (t: string, px: number, w: 400 | 500 | 600): number => {
      if (w === 400 && px === 10 && /^[\d-]+$/.test(t)) return [...t].reduce((s, c) => s + (c === '-' ? HYPHEN : FIG), 0)
      if (w === 600 && px === 10.5 && KEY[t] !== undefined) return KEY[t]!
      return measure(t, px, w)
    }
    expect(inter('2016-09', 10, 400)).toBe(43.5078125)
    /**
     * A period the birth falls in is labelled after the birth line with what fits there (U4 §2 Lanes), its room cut by
     * the birth, not by its share of the parent: the only labels this sweep allows to lose their date or month (the
     * fixture's `Ra›Ma` AD and `Ra›Ma›Ju` PD, born in its first Rāhu MD).
     */
    const straddler = (path: string): boolean => {
      const p = everyPeriod().find((x) => x.path.join('›') === path)!
      return p.startJdUt < vim.jdBirthUt && vim.jdBirthUt < p.endJdUt
    }
    const everyPeriod = (): DashaPeriod[] => vim.periods.flatMap((md) => [md, ...childrenOf(md)!.flatMap((ad) => [ad, ...childrenOf(ad)!])])
    /** Every MD's Antardaśā lane under it, and every AD's Pratyantardaśā lane, at drawing width W. */
    const everyLane = (W: number): { lane: string; out: ReturnType<typeof layoutLanes>; month: boolean }[] => {
      const base = lanesAt(NOW, W)
      const out: { lane: string; out: ReturnType<typeof layoutLanes>; month: boolean }[] = []
      for (const md of vim.periods.filter((p) => !p.zeroLength)) {
        const ads = childrenOf(md)!
        for (const ad of ads.filter((p) => !p.zeroLength)) {
          const pds = childrenOf(ad)!
          const lanes = [
            base.lanes[0]!,
            { periods: ads, t0: md.startJdUt, t1: md.endJdUt, gutter: [`${md.key} MD`, 'Antardaśā'] as const },
            { periods: pds, t0: ad.startJdUt, t1: ad.endJdUt, gutter: [`${ad.key} AD`, LEVEL_NAMES[2]!.long] as const },
          ]
          out.push({ lane: ad.path.join('›'), out: layoutLanes({ ...base, lanes, measure: inter }), month: laneDatePrecision(pds, ad.startJdUt, ad.endJdUt, IST) === 'month' })
        }
      }
      return out
    }
    it.each([1071, 1072])('at the 1440 drawing width (W %i): every AD and PD label keeps its date, no key-only or year-only rung', (W) => {
      const all = everyLane(W)
      // Ten MDs (the first Rāhu MD, born in, to the next one, 120 years on), nine ADs each.
      expect(all).toHaveLength(90)
      const atBirth: string[] = []
      for (const { lane, out } of all) {
        expect(out.errors, lane).toEqual([])
        const cut = [...out.keyOnly, ...out.yearOnly].map((x) => x.split(' ')[0]!)
        expect(cut.filter((path) => !straddler(path)), lane).toEqual([])
        atBirth.push(...cut)
      }
      // The shortened labels are the AD and the PD the birth falls in, each after the birth line.
      expect([...new Set(atBirth)].sort()).toEqual(['Ra›Ma', 'Ra›Ma›Ju'])
      // The Sūrya AD of the reference's lane is labelled `Su` over its `yyyy-mm`, its box 1.5 px or more before its end.
      const ve = everyLane(W).find((x) => x.lane.startsWith('Ve›'))!.out
      const su = ve.prims.flatMap((q) => (q.k === 'label' && q.title.startsWith('Su ') ? [q.rows] : [])).find((r) => r[0]!.y < 120 && r[0]!.y > 60)
      expect(su?.map((r) => r.text)).toEqual(['Su', expect.stringMatching(/^\d{4}-\d\d$/)])
    })
    it('at the 1280 drawing width (W 912): a lane of months gives the Su, Ke and Ma sub-periods `yyyy`; nothing falls to the key alone', () => {
      const all = everyLane(912)
      const years = new Set<string>()
      const cut: string[] = []
      for (const { lane, out, month } of all) {
        expect(out.errors, lane).toEqual([])
        for (const k of out.keyOnly) cut.push(k.split(' ')[0]!)
        for (const y of out.yearOnly.filter((x) => !straddler(x.split(' ')[0]!))) years.add(y.split(' ')[0]!.split('›').pop()!)
        // A year-only label reads its key over the four-figure year.
        const yearRows = out.prims.flatMap((q) => (q.k === 'label' && q.rows.length === 2 && /^\d{4}$/.test(q.rows[1]!.text) ? [q.rows] : []))
        expect(yearRows.length, lane).toBe(out.yearOnly.length)
        if (!month) expect(out.yearOnly.filter((y) => y.split('›').length === 3), lane).toEqual([])
      }
      expect([...years].sort()).toEqual(['Ke', 'Ma', 'Su'])
      // Nothing falls to the key alone but a period cut by the birth line.
      expect(cut.length).toBeGreaterThan(0)
      expect(cut.filter((path) => !straddler(path))).toEqual([])
    })
  })
})

describe('navigation', () => {
  it('ancestorsOf finds the chain by path and start; the last element is the period', () => {
    const pd = childrenOf(ad2)![3]!
    const chain = ancestorsOf(vim.periods, pd, childrenOf)
    expect(chain.map((p) => p.level)).toEqual([1, 2, 3])
    expect(chain[2]).toBe(pd)
    expect(chain[0]).toBe(md3)
    // Children not loaded: the chain stops at the last loaded level.
    expect(ancestorsOf(vim.periods, pd, eagerOnly).map((p) => p.level)).toEqual([1, 2])
  })
  it('siblingOf steps within a parent and crosses into the neighbouring parent', () => {
    const ads = md3.children!.filter((c) => !c.zeroLength)
    expect(siblingOf(vim.periods, ads[0]!, 1, childrenOf).hit).toBe(ads[1])
    const lastAd = ads[ads.length - 1]!
    const nextMd = vim.periods.filter((p) => !p.zeroLength)[3]!
    expect(siblingOf(vim.periods, lastAd, 1, childrenOf).hit).toBe(nextMd.children!.find((c) => !c.zeroLength))
    const pds = childrenOf(ad2)!
    const prevAd = ads[0]!
    expect(siblingOf(vim.periods, pds[0]!, -1, childrenOf).hit).toBe(childrenOf(prevAd)![childrenOf(prevAd)!.length - 1])
  })
  it('siblingOf asks for the children it needs instead of guessing', () => {
    const ads = md3.children!.filter((c) => !c.zeroLength)
    const pdsOfLast = childrenOf(ads[ads.length - 1]!)!
    const r = siblingOf(vim.periods, pdsOfLast[pdsOfLast.length - 1]!, 1, (p) => (p.level === 2 && p !== ads[ads.length - 1] ? undefined : childrenOf(p)))
    expect(r.hit).toBeNull()
    expect(r.need?.level).toBe(2)
  })
  it('the first and last periods of the tree have no outer sibling', () => {
    const mds = vim.periods.filter((p) => !p.zeroLength)
    expect(siblingOf(vim.periods, mds[0]!, -1, childrenOf)).toEqual({ hit: null, need: null })
    expect(siblingOf(vim.periods, mds[mds.length - 1]!, 1, childrenOf)).toEqual({ hit: null, need: null })
  })
  it('n/m sign count: same sign 1, the next 2 … the one before 12', () => {
    expect(signCount(0, 0)).toBe(1)
    expect(signCount(0, 1)).toBe(2)
    expect(signCount(0, 4)).toBe(5)
    expect(signCount(4, 0)).toBe(9)
    expect(signCount(11, 0)).toBe(2)
    expect(signCount(0, 11)).toBe(12)
  })
  it('Between the lords names a relation as the Dignity column does, in the label mode (QA cohesion)', () => {
    // display §2.5's dignity table (the source both screens read), typed here from the spec, not from the code: the
    // inspector wrote `great enemy` in IAST and Devanagari beside the Dignity column's `Adhiśatru` / `अधिशत्रु`.
    const SPEC: Record<CompoundRelation, [string, string, string]> = {
      greatFriend: ['Great friend', 'Adhimitra', 'अधिमित्र'],
      friend: ['Friend', 'Mitra', 'मित्र'],
      neutral: ['Neutral', 'Sama', 'सम'],
      enemy: ['Enemy', 'Śatru', 'शत्रु'],
      greatEnemy: ['Great enemy', 'Adhiśatru', 'अधिशत्रु'],
    }
    const modes: LabelMode[] = ['en', 'iast', 'hi']
    for (const [key, names] of Object.entries(SPEC) as [CompoundRelation, [string, string, string]][]) {
      modes.forEach((mode, i) => {
        const r = relationName(key, mode)
        expect(r).toEqual({ text: names[i], english: names[0] })
        // One relation, one name: the very word the Grahas table's and the inspector's Dignity cell write (dignityLabel).
        expect(r.text).toBe(dignityLabel(key, mode)?.full)
      })
      // The IAST and Devanagari modes write no English word (`enemy`) for a relation.
      expect(relationName(key, 'iast').text).not.toMatch(/friend|neutral|enemy/i)
      expect(relationName(key, 'hi').text).toMatch(/^[\u0900-\u097F]+$/)
    }
  })
})

describe('whose period it is, in words', () => {
  it('a yoginī by her name with her graha (the engine’s planet), never nested parentheses', () => {
    // Her name as the label mode writes every Sanskrit proper name (names.ts yoginiLabel, sanskritMode): IAST in English
    // and IAST modes, Devanagari; her graha's primary name in the mode. Updated (cohfix-U4): English wrote the simple
    // spelling (`Dhanya`) until names.ts made every Sanskrit proper name IAST in English mode (one transliteration).
    expect(periodName({ system: 'yogini', key: 'Dhanya', planet: 'Ju' }, 'en')).toBe('Dhānyā (Jupiter)')
    expect(periodName({ system: 'yogini', key: 'Dhanya', planet: 'Ju' }, 'iast')).toBe('Dhānyā (Guru)')
    expect(periodName({ system: 'yogini', key: 'Sankata', planet: 'Ra' }, 'iast')).toBe('Saṅkaṭā (Rāhu)')
    expect(periodName({ system: 'yogini', key: 'Mangala', planet: 'Mo' }, 'hi')).toMatch(/^मङ्गला \(.+\)$/)
    expect(periodName({ system: 'vimshottari', key: 'Ju' }, 'iast')).toBe('Guru (Bṛhaspati)')
  })
  it('a table cell takes the primary name; the alias stays for the title', () => {
    expect(primaryName('Guru (Bṛhaspati)')).toBe('Guru')
    expect(primaryName('Karka (Karkaṭa)')).toBe('Karka')
    expect(primaryName('Śukra')).toBe('Śukra')
  })
  it('the inspector’s subtitle (`Pratyantardaśā of Guru in Budha / Śukra`): primary names; a yoginī keeps her graha', () => {
    expect(periodTitleName({ system: 'vimshottari', key: 'Ju' }, 'iast')).toBe('Guru')
    expect(periodTitleName({ system: 'chara', key: 3 }, 'iast')).toBe('Karka')
    expect(periodTitleName({ system: 'yogini', key: 'Dhanya', planet: 'Ju' }, 'iast')).toBe('Dhānyā (Guru)')
    expect(periodTitleName({ system: 'yogini', key: 'Dhanya', planet: 'Ju' }, 'en')).toBe('Dhānyā (Jupiter)')
  })
})

describe('the engine’s daśā warnings in the user’s words', () => {
  const sign = (i: number): string => ['Meṣa', 'Vṛṣabha', 'Mithuna', 'Karka', 'Siṃha', 'Kanyā', 'Tulā', 'Vṛścika', 'Dhanu', 'Makara', 'Kumbha', 'Mīna'][i]!
  const names = (mode: LabelMode = 'iast'): { sign: (i: number) => string; point: (p: PointId) => string } => ({ sign, point: (p) => pointName(p, mode) })
  const w = (x: Partial<ChartWarning>): ChartWarning => ({ code: 'UNVERIFIED_RULE', severity: 'info', message: '', ...x }) as ChartWarning
  it('a zero-length Cara mahādaśā names its sign and cycle', () => {
    expect(dashaWarningNote(w({ code: 'DASHA_ZERO_LENGTH', message: 'Chara mahadasha of sign 4 has zero years', data: { sign: 4, cycle: 2 } }), names()).text).toBe(
      'Cara: the Siṃha mahādaśā of cycle 2 has no years and is left out.',
    )
  })
  it('a range-limited true-solar tree says how many mahādaśās fall outside, and what to do', () => {
    const n = dashaWarningNote(w({ code: 'DASHA_RANGE_LIMITED', severity: 'warning', message: 'True solar (sidereal) dasha years need the Sun ephemeris at every boundary; 1 before 1800-01-01 and 2 after 2399-12-31 mahadasha(s) fall outside the ephemeris range and are not shown. Choose another dasha year length for the full timeline.' }), names())
    expect(n.text).toBe('True solar years need the Sun’s place at every boundary: 1 mahādaśā before 1800 and 2 mahādaśās after 2399 fall outside the ephemeris and are not shown. Choose another daśā year length for the whole timeline.')
    expect(n.severity).toBe('warning')
    expect(n.unverified).toBe(false)
  })
  it('an unverified rule is worded by its source, marks itself unverified, and never shows the word UNVERIFIED', () => {
    const n = dashaWarningNote(w({ message: 'Ashtottari paksha rule (UNVERIFIED): undecidable', source: 'dashas §4.4' }), names())
    expect(n.undecided).toBe(true)
    expect(n.unverified).toBe(true)
    expect(n.text).toMatch(/^Whether Aṣṭottarī applies/)
    const other = dashaWarningNote(w({ message: 'Yogini start from nakshatra (UNVERIFIED) for Vimshottari dashas', source: 'dashas §9.9' }), names())
    expect(other.text).toBe('Yoginī start from nakṣatra for Viṃśottarī daśās')
    expect(other.unverified).toBe(true)
  })
  // QA cohesion: the Aṣṭottarī note wrote `Rāhu from lagna lord` over tree rows reading `Ra Rahu` (English mode). A note
  // names a graha as the tree beside it does, in the label mode.
  it('a note names a graha in the label mode, as the tree does (`Rāhu` in English and IAST, `राहु` in Devanagari)', () => {
    // Updated (cohU4-f1): English mode wrote `Rahu`; model/names.ts `pointEnglish` now writes a point with no English
    // name of its own in its IAST (`Rāhu`), never an ASCII spelling beside the IAST one (QA cohesion, names owner).
    for (const [mode, ra, ke] of [
      ['en', 'Rāhu', 'Ketu'],
      ['iast', 'Rāhu', 'Ketu'],
      ['hi', 'राहु', 'केतु'],
    ] as const) {
      // Updated (Cohesion #23): the rule wrote the lower-case `lagna lord`; the Lagna is a proper term, capitalised as
      // every other surface writes it (`Lagna Karka 19°24′`, `the Lagna lord` in Settings › Display).
      expect(applicabilityRuleName('rahuFromLagnaLord', names(mode))).toBe(`${ra} from the Lagna lord`)
      expect(dashaWarningNote(w({ message: 'Chara dasha: Ketu-in-seed reversal of the MD order is UNVERIFIED.', source: 'dashas §5.9' }), names(mode)).text).toBe(
        `Cara: reversing the mahādaśā order when ${ke} is in the seed sign has no verified source.`,
      )
    }
    expect(applicabilityRuleName('pakshaDayNight', names('en'))).toBe('Pakṣa + day/night')
    expect(applicabilityRuleName('always', names('en'))).toBe('Always')
    // No graha name is written into the explorer's prose as a literal.
    for (const f of ['views/Dashas.tsx', 'model/dasha.ts']) {
      const src = readFileSync(join(__dirname, '../../src/renderer/src', f), 'utf8')
        .split('\n')
        .filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l))
        .join('\n')
      expect(src, f).not.toMatch(/['`"][^'`"\n]*\b(Rāhu|Rahu|Ketu)\b[^'`"\n]*['`"]/)
    }
  })
  // Cohesion #23: the Daśā surfaces wrote the lower-case `lagna` (`Cara starts from the lagna sign`, `Seed (lagna)`,
  // `Rāhu from lagna lord`, `The lagna depends on the birth time.`) where every other surface writes the term `Lagna`.
  it('writes the Lagna as a proper term in every sentence, title and label of the Daśā surfaces', () => {
    expect(dashaWarningNote(w({ message: 'Vimshottari seeded from lagna: time balance (UNVERIFIED)', source: 'dashas §2.6' }), names()).text).toBe(
      'Viṃśottarī from the Lagna has no time-based balance; the Lagna’s place in its nakṣatra gives the balance.',
    )
    const FILES = ['views/Dashas.tsx', 'model/dasha.ts', 'model/dashaCandidates.ts', 'components/Dasha.tsx', 'components/DashaInspector.tsx', 'components/DashaTimeline.tsx']
    for (const f of FILES) {
      const src = readFileSync(join(__dirname, '../../src/renderer/src', f), 'utf8')
        .split('\n')
        .filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l))
        .join('\n')
      // the word inside a string literal or JSX text (a settings id such as `seed === 'lagna'` is no word of a sentence),
      // and a ternary that picks the lower-case word for a sentence (`${lagnaSeed ? 'lagna' : 'Moon'}’s speed`)
      expect(src, f).not.toMatch(/['`"][^'`"\n]*[\s(]lagna\b[^'`"\n]*['`"]/)
      expect(src, f).not.toMatch(/>[^<>{}\n]*[\s(]lagna\b[^<>{}\n]*</)
      expect(src, f).not.toMatch(/[?:]\s*'lagna'/)
    }
  })
  it('writes a lord’s whole years in one form, in the chart’s numerals (the tree’s level-1 rows, the seed chooser, the brief)', () => {
    expect(lordYearsText(7, 'latin')).toBe('7 y')
    expect(lordYearsText(20, 'devanagari')).toBe('२० y')
    // The explorer's two writers read it; neither writes the unit itself.
    const view = readFileSync(join(__dirname, '../../src/renderer/src/views/Dashas.tsx'), 'utf8')
    const tree = readFileSync(join(__dirname, '../../src/renderer/src/components/Dasha.tsx'), 'utf8')
    expect(view).toContain('lordYearsText(r.c.years, numerals)')
    expect(tree).toContain('lordYearsText(years, numerals)')
    for (const [f, src] of [
      ['views/Dashas.tsx', view],
      ['components/Dasha.tsx', tree],
    ] as const)
      expect(src, f).not.toMatch(/\$\{[^}]*years\)?\} y\b/)
  })
  // QA U4-q1 (W6): an unverified rule was a plain note with its status in a hover title only. A note keeps the engine
  // warning's code and source (the explorer's `data-code` / `data-src`, read by the e2e against the engine's tree), and
  // its last word is split off so the Unverified tag travels with it.
  it('a note keeps the engine warning’s code and source; the view’s own notes carry none', () => {
    const n = dashaWarningNote(w({ message: 'Calendar-year daśā years: … (UNVERIFIED).', source: 'dashas §1.2.2, §8 item 15' }), names())
    expect([n.code, n.source, n.unverified]).toEqual(['UNVERIFIED_RULE', 'dashas §1.2.2, §8 item 15', true])
    const z = dashaWarningNote(w({ code: 'DASHA_ZERO_LENGTH', message: 'x', source: 'dashas §5.4, §5.5', data: { sign: 4, cycle: 2 } }), names())
    expect([z.code, z.source, z.unverified]).toEqual(['DASHA_ZERO_LENGTH', 'dashas §5.4, §5.5', false])
  })
  // A closing parenthetical travels whole: at 1280 and 1440 the year line wrapped inside `(birth / anniversaries)`.
  it('the Unverified tag’s tail: a sentence splits before its last word or its closing parenthetical, a one-word text is all tail', () => {
    expect(splitLastWord('boundaries inside a year are linear fractions of that civil year.')).toEqual(['boundaries inside a year are linear fractions of that civil ', 'year.'])
    expect(splitLastWord('year · calendar years (birth anniversaries)')).toEqual(['year · calendar years ', '(birth anniversaries)'])
    expect(splitLastWord('year · true solar return')).toEqual(['year · true solar ', 'return'])
    expect(splitLastWord('(birth anniversaries)')).toEqual(['', '(birth anniversaries)'])
    expect(splitLastWord('Pakṣa(+day)')).toEqual(['', 'Pakṣa(+day)'])
    expect(splitLastWord('Always')).toEqual(['', 'Always'])
    expect(splitLastWord('')).toEqual(['', ''])
    expect(splitLastWord('Lagna मीन लग्न')).toEqual(['Lagna मीन ', 'लग्न'])
  })
})

describe('the Derivation’s year line under an unverified year rule (real engine, W6)', () => {
  initEphemeris(resolve('resources/ephe'))
  const place = { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }
  const CHENNAI_80: ChartInput = { name: 'Chennai 1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }
  const names = { sign: (s: number) => String(s), point: (p: PointId) => pointName(p, 'iast') }
  const withYear = (yearLength: 'calendarYear' | 'trueSolarSidereal' | 'sidereal') => ({ ...DEFAULT_CALC_SETTINGS, dasha: { ...DEFAULT_CALC_SETTINGS.dasha, dasha: { ...DEFAULT_CALC_SETTINGS.dasha.dasha, yearLength } } })
  // dashas §8 items 3 and 15: the rule for boundaries inside a year of the two non-linear year lengths is unverified, in
  // every system that takes the daśā year (Cara inherits it by default); a linear year has no such rule.
  it('calendar years: every system’s year line is tagged, with the calendar-year rule as its reason', () => {
    const c = computeChart(CHENNAI_80, withYear('calendarYear'))
    for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
      const r = yearRuleNote(c.dashas[sys], names)
      expect(r, sys).not.toBeNull()
      expect([r!.unverified, r!.source, r!.text], sys).toEqual([true, 'dashas §1.2.2, §8 item 15', 'Calendar years: whole years fall on the birth anniversary; boundaries inside a year are linear fractions of that civil year.'])
    }
  })
  it('true solar years: tagged with the Sun-motion rule; a linear year (the default, or sidereal) is not', () => {
    const t = computeChart(CHENNAI_80, withYear('trueSolarSidereal'))
    expect(yearRuleNote(t.dashas.vimshottari, names)?.text).toBe('True solar years: boundaries inside a year divide the Sun’s motion in that year in proportion.')
    for (const s of [DEFAULT_CALC_SETTINGS, withYear('sidereal')]) {
      const c = computeChart(CHENNAI_80, s)
      for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) expect(yearRuleNote(c.dashas[sys], names), sys).toBeNull()
    }
  })
})

describe('the derivation’s share line and spans (real engine)', () => {
  initEphemeris(resolve('resources/ephe'))
  const DELHI_74: ChartInput = {
    name: 'Delhi 1974',
    dateTime: { year: 1974, month: 1, day: 9, hour: 0, minute: 24, second: 0 },
    place: { name: 'New Delhi', lat: 28.61, lon: 77.21, elevation: 216, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }
  const real = computeChart(DELHI_74, DEFAULT_CALC_SETTINGS)
  const geo = { lat: 28.61, lon: 77.21, elevation: 216 }
  /** Viṃśottarī years from the classical table (BPHS 46.12-15), not from the engine. */
  const VIM: Record<string, number> = { Ke: 7, Ve: 20, Su: 6, Mo: 10, Ma: 7, Ra: 18, Ju: 16, Sa: 19, Me: 17 }
  it('Cara antardaśās are equal twelfths (§5.6): no share line, even where a sign’s years happen to match the share', () => {
    const tree = real.dashas.chara
    expect(proportionalRule('chara', real.settings)).toBe(false)
    const { of, total } = mdYears(tree)
    let coincident = 0
    for (const md of tree.periods.filter((p) => !p.zeroLength)) {
      const ads = md.children ?? expandDasha({ parent: md, depth: 1, jdBirthUt: tree.jdBirthUt, settings: real.settings, geo })
      for (const ad of ads) {
        expect(shareOf(tree, real.settings, md, ad)).toBeNull()
        const ly = of.get(String(ad.key))
        const py = md.endYearsFromBirth - md.startYearsFromBirth
        const cy = ad.endYearsFromBirth - ad.startYearsFromBirth
        if (ly !== undefined && total > 0 && Math.abs(cy / py - ly / total) <= 1e-9) coincident += 1
      }
    }
    // The old numeric-only check would have printed a (wrong) proportional line for these.
    expect(coincident).toBeGreaterThan(0)
  })
  it('Viṃśottarī: every antardaśā carries the share of its lord’s years in 120', () => {
    const tree = real.dashas.vimshottari
    const md = tree.periods.find((p) => !p.zeroLength && p.children)!
    for (const ad of md.children!) expect(shareOf(tree, real.settings, md, ad)).toEqual({ ly: VIM[String(ad.key)], total: 120 })
  })
  it('a sub-day step is never “0.00 d”: below one day it reads as the tree’s duration does (clock units)', () => {
    const tree = real.dashas.vimshottari
    let p = tree.periods.find((q) => !q.zeroLength)!
    const seen: string[] = []
    while (p.level < tree.maxLevels) {
      const kids = p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: tree.jdBirthUt, settings: real.settings, geo })
      p = kids.reduce((a, b) => (b.endJdUt - b.startJdUt < a.endJdUt - a.startJdUt ? b : a))
      const days = p.endJdUt - p.startJdUt
      const s = derivationSpan(days)
      seen.push(s)
      expect(s).not.toBe('0.00 d')
      if (days < 1) expect(s).toBe(formatDashaPeriodDuration(p, tree.yearDays))
    }
    expect(seen.some((s) => /h|m|s$/.test(s) && !s.endsWith(' d'))).toBe(true)
    expect(derivationSpan(1034.8951)).toBe('1034.89 d')
    expect(derivationSpan(0.25, 'devanagari')).toBe('६h ००m')
  })
  it('the inspector writes one length one way: a sub-day period’s Duration is its share line’s result (QA q3)', () => {
    const tree = real.dashas.vimshottari
    const Y = tree.yearDays
    let p = tree.periods.find((q) => !q.zeroLength)!
    let checked = 0
    let padded = 0
    while (p.level < tree.maxLevels) {
      const kids = p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: tree.jdBirthUt, settings: real.settings, geo })
      const unit = fineUnit(kids, Y)
      for (const k of kids) {
        if (k.zeroLength || !isSubDay(k, Y)) continue
        const share = shareOf(tree, real.settings, p, k)
        expect(share, k.path.join('›')).not.toBeNull()
        const alone = ownDuration(k, Y, unit)
        // The Duration row and the `= …` of the share line, for the same period, print the same text.
        expect(alone, k.path.join('›')).toBe(derivationSpan(k.endJdUt - k.startJdUt))
        expect(alone, k.path.join('›')).not.toMatch(/^0[dhm] /)
        if (alone !== periodDuration(k, Y, unit)) padded += 1
        checked += 1
      }
      p = kids.reduce((a, b) => (b.endJdUt - b.startJdUt < a.endJdUt - a.startJdUt ? b : a))
    }
    expect(checked).toBeGreaterThan(5)
    // The tree's column does pad some of them (`0h 42m`): the two forms really differ there, and the inspector takes its own.
    expect(padded).toBeGreaterThan(0)
  })
  /** A printed span in seconds and the size of its last unit (`12h 10m 49s` → 43849 s, 1 s; `137.98 d` → 0.01 d). */
  const spanValue = (s: string): { sec: number; unit: number } => {
    const d = /^(\d+\.\d+) d$/.exec(s)
    if (d) return { sec: Number(d[1]) * 86_400, unit: 864 }
    const U: Record<string, number> = { d: 86_400, h: 3600, m: 60, s: 1 }
    let sec = 0
    let unit = 0
    for (const m of s.matchAll(/(\d+)([dhms])/g)) {
      sec += Number(m[1]) * U[m[2]!]!
      unit = U[m[2]!]!
    }
    expect(unit, s).toBeGreaterThan(0)
    return { sec, unit }
  }
  /** How many of the result's last units the printed operand × ly/total falls short of the printed result. */
  const shortfall = (operand: string, ly: number, total: number, result: string): number => {
    const r = spanValue(result)
    return Math.round(r.sec / r.unit) - Math.floor((spanValue(operand).sec * ly) / total / r.unit + 1e-9)
  }
  it('the share line’s operand: to the second when the result is in clock units, in days when it is in days', () => {
    // The QA figures: a Sūkṣmadaśā of 43 849.03 s over a prāṇa of 2557.86 s (`12h 10m × 7/120 = 42m 37s` read 42m 35s).
    expect(shareOperand(43_849.03 / 86_400, 2557.86 / 86_400)).toBe('12h 10m 49s')
    expect(derivationSpan(2557.86 / 86_400)).toBe('42m 37s')
    expect(shortfall('12h 10m 49s', 7, 120, '42m 37s')).toBe(0)
    expect(shortfall('12h 10m', 7, 120, '42m 37s')).toBe(2)
    // From a day on, with its days; the units after the leading one in two digits (display §9.6.1).
    expect(shareOperand(1 + (4 * 3600 + 9 * 60 + 3) / 86_400, 0.5)).toBe('1d 4h 09m 03s')
    expect(shareOperand((42 * 60 + 37.5) / 86_400, 0.01)).toBe('42m 37s')
    expect(shareOperand(5 / 86_400, 1 / 86_400)).toBe('5s')
    expect(shareOperand(0.25, 0.01, 'devanagari')).toBe('६h ००m ००s')
    // A result of a day or more keeps the reference's days (`1034.89 d × 16/120 = 137.98 d`).
    expect(shareOperand(1034.8951, 137.98)).toBe('1034.89 d')
  })
  it('every share line works out as printed, within the truncation of its result’s last unit (QA U4-q1)', () => {
    let checked = 0
    let clock = 0
    let oldShort = 0
    for (const sys of ['vimshottari', 'ashtottari'] as const) {
      const tree = real.dashas[sys]
      const kidsOf = (p: DashaPeriod): DashaPeriod[] => p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: tree.jdBirthUt, settings: real.settings, geo })
      // Down two chains to the last level, through the shortest and the longest child, every child's share line checked.
      for (const pick of [(a: DashaPeriod, b: DashaPeriod) => (b.endJdUt - b.startJdUt < a.endJdUt - a.startJdUt ? b : a), (a: DashaPeriod, b: DashaPeriod) => (b.endJdUt - b.startJdUt > a.endJdUt - a.startJdUt ? b : a)]) {
        let p = tree.periods.find((q) => !q.zeroLength)!
        while (p.level < tree.maxLevels) {
          const kids = kidsOf(p)
          for (const k of kids) {
            const share = shareOf(tree, real.settings, p, k)
            if (!share) continue
            const pd = p.endJdUt - p.startJdUt
            const kd = k.endJdUt - k.startJdUt
            const result = derivationSpan(kd)
            const at = `${sys} ${k.path.join('›')}`
            expect([0, 1], `${at}: ${shareOperand(pd, kd)} × ${share.ly}/${share.total} = ${result}`).toContain(shortfall(shareOperand(pd, kd), share.ly, share.total, result))
            if (kd < 1) clock += 1
            // The old operand (`derivationSpan` of the parent: minutes, or days to 0.01) missed by more than the last unit.
            if (shortfall(derivationSpan(pd), share.ly, share.total, result) > 1) oldShort += 1
            checked += 1
          }
          p = kids.reduce(pick)
        }
      }
    }
    expect(checked).toBeGreaterThan(50)
    expect(clock).toBeGreaterThan(10)
    expect(oldShort).toBeGreaterThan(0)
  })
  it('a step’s instants follow the unit its length is written in: dates for days or years, times for clock units, the date once when both fall on it', () => {
    const d = (year: number, month: number, day: number): { year: number; month: number; day: number } => ({ year, month, day })
    // Updated (cohU4-f2, QA: a 1–2-day Sūkṣmadaśā): stepInstants took the step's elapsed days and wrote dates alone from
    // one day on, while its length (stepLength) took its sibling group's `dh` pair, so the step read
    // `1973-04-22 → 1973-04-24 = 1d 7h` (two days on its face). It now takes the unit the length is written in (stepUnit).
    expect(stepInstants(null, d(2024, 10, 26), d(2027, 8, 27))).toEqual({ start: 'date', end: 'date', seconds: false })
    // `dh`: `1973-04-22 22:21 → 1973-04-24 05:40 = 1d 7h` (the QA's Ra Sūkṣmadaśā), to the minute.
    expect(stepInstants('dh', d(1973, 4, 22), d(1973, 4, 24))).toEqual({ start: 'dateTime', end: 'dateTime', seconds: false })
    // QA: `1973-04-22 10:10 → 1973-04-22 22:21 = 12h 10m` reads `1973-04-22 10:10 → 22:21 = 12h 10m`.
    expect(stepInstants('hm', d(1973, 4, 22), d(1973, 4, 22))).toEqual({ start: 'dateTime', end: 'time', seconds: false })
    // Across midnight both dates stay (`22:10 → 1973-04-23 10:21` would hide that the day changed).
    expect(stepInstants('hm', d(1973, 4, 22), d(1973, 4, 23))).toEqual({ start: 'dateTime', end: 'dateTime', seconds: false })
    expect(stepInstants('hm', d(1973, 12, 31), d(1974, 1, 31))).toEqual({ start: 'dateTime', end: 'dateTime', seconds: false })
    // A length that reads seconds (`42m 37s`, `18s`) has its instants to the second (`10:10:54 → 10:53:32`).
    expect(stepInstants('ms', d(1973, 4, 22), d(1973, 4, 22))).toEqual({ start: 'dateTime', end: 'time', seconds: true })
    expect(stepInstants('s', d(1973, 4, 22), d(1973, 4, 22)).seconds).toBe(true)
    // The real level-5 step the QA measured: its parent (a Sūkṣmadaśā of hours) is one date in Kolkata.
    const tree = real.dashas.vimshottari
    let p = tree.periods.find((q) => !q.zeroLength)!
    let group: readonly DashaPeriod[] = tree.periods
    while (p.endJdUt - p.startJdUt >= 1) {
      group = p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: tree.jdBirthUt, settings: real.settings, geo })
      p = group.reduce((a, b) => (b.endJdUt - b.startJdUt < a.endJdUt - a.startJdUt ? b : a))
    }
    expect(p.level).toBeLessThanOrEqual(tree.maxLevels)
    const a = wallPartsAt(p.startJdUt, IST)
    const b = wallPartsAt(p.endJdUt, IST)
    expect(stepInstants(stepUnit(p, tree.yearDays, fineUnit(group, tree.yearDays), null), a, b).end).toBe(a.day === b.day ? 'time' : 'dateTime')
  })
  /** A span of `days` from t = 0 (its nominal length in years `days / Y`, its elapsed days the same). */
  const span = (days: number, Y: number): DashaPeriod => ({ startJdUt: 0, endJdUt: days, startYearsFromBirth: 0, endYearsFromBirth: days / Y }) as DashaPeriod
  it('a step’s length is written to its instants’ precision; the share line below keeps its operand to the second (QA cohesion)', () => {
    const Y = 365.256363
    // The QA figures: the Sūkṣmadaśā step read `1973-04-22 10:10 → 22:21 = 12h 10m 49s` over the prāṇa's share line.
    const sd = span(43_849.03 / 86_400, Y)
    const pr = 2557.86 / 86_400
    expect(stepLength(sd, Y, 'dh', pr)).toBe('12h 10m')
    expect(stepLength(sd, Y, 'dh', null)).toBe('12h 10m')
    expect(shareOperand(43_849.03 / 86_400, pr)).toBe('12h 10m 49s')
    expect(instantsToSecond(sd)).toBe(false)
    // The parent of a share line in days keeps DESIGN's operand (`2024-10-26 → 2027-08-27 = 1034.89 d`); any other step
    // of a day or more reads as its row.
    const ad = span(1034.8951, Y)
    expect(stepLength(ad, Y, null, 137.98)).toBe('1034.89 d')
    expect(stepLength(ad, Y, null, null)).toBe(ownDuration(ad, Y, null))
    expect(stepLength(ad, Y, null, 0.4)).toBe(ownDuration(ad, Y, null))
    // Under an hour the length and the instants carry seconds (`10:10:54 → 10:53:32 = 42m 37s`); under a minute too.
    expect(stepLength(span(pr, Y), Y, 'hm', null)).toBe('42m 37s')
    expect(instantsToSecond(span(pr, Y))).toBe(true)
    expect(stepLength(span(18.8 / 86_400, Y), Y, 's', 1 / 86_400)).toBe('18s')
    expect(stepLength(sd, Y, 'dh', pr, 'devanagari')).toBe('१२h १०m')
    // The unit each of those lengths is written in, which its instants follow (stepInstants): a period under a day reads
    // its own pair whatever its group's (`12h 10m` among `dh` siblings is `hm`), one of a day or more its group's.
    expect(stepUnit(sd, Y, 'dh', pr)).toBe('hm')
    expect(stepUnit(sd, Y, 'dh', null)).toBe('hm')
    expect(stepUnit(span(pr, Y), Y, 'hm', null)).toBe('ms')
    expect(stepUnit(span(3599.5 / 86_400, Y), Y, 'hm', null)).toBe('ms')
    expect(stepUnit(span(3600 / 86_400, Y), Y, 'hm', null)).toBe('hm')
    expect(stepUnit(span(18.8 / 86_400, Y), Y, 's', 1 / 86_400)).toBe('s')
    const sd31 = span(1 + 7.32 / 24, Y)
    expect(stepUnit(sd31, Y, 'dh', null)).toBe('dh')
    expect(stepLength(sd31, Y, 'dh', null)).toBe('1d 7h')
    expect(stepUnit(sd31, Y, 'dh', 0.13)).toBe('dh')
    expect(stepUnit(ad, Y, null, 137.98)).toBe(null)
    expect(stepUnit(ad, Y, null, null)).toBe(null)
  })
  it('every step of real trees whose length is in clock units, down to the last level, writes its instants to that unit', () => {
    // Updated (cohU4-f2, QA: a 1–2-day Sūkṣmadaśā): the check skipped every step of a day or more, so a step of `1d 7h`
    // (its group's `dh` pair) between dates alone was never seen. It now reads every step from its printed length: one
    // in days or years (`… d`) between dates, one in clock units between times, to the second when it reads seconds.
    // Five levels of Yoginī and Aṣṭottarī reach periods of minutes and seconds (Viṃśottarī has five by default).
    const settings = { ...DEFAULT_CALC_SETTINGS, dasha: { ...DEFAULT_CALC_SETTINGS.dasha, yogini: { ...DEFAULT_CALC_SETTINGS.dasha.yogini, levels: 5 }, ashtottari: { ...DEFAULT_CALC_SETTINGS.dasha.ashtottari, levels: 5 } } }
    const deep = computeChart(DELHI_74, settings)
    const seen = { d: 0, dh: 0, m: 0, s: 0 }
    for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      const tree = deep.dashas[sys]
      const Y = tree.yearDays
      const kidsOf = (p: DashaPeriod): DashaPeriod[] => p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: tree.jdBirthUt, settings, geo })
      /** Each period of `group` as a step: on its own, and as the parent of each of its children's share lines. */
      const check = (group: readonly DashaPeriod[]): void => {
        const unitOf = fineUnit(group, Y)
        for (const p of group) {
          if (p.zeroLength) continue
          const kids = p.level < tree.maxLevels ? kidsOf(p).filter((k) => !k.zeroLength) : []
          const a = wallPartsAt(p.startJdUt, IST)
          const b = wallPartsAt(p.endJdUt, IST)
          for (const share of [null, ...kids.map((k) => k.endJdUt - k.startJdUt)]) {
            const l = stepLength(p, Y, unitOf, share)
            const forms = stepInstants(stepUnit(p, Y, unitOf, share), a, b)
            const at = `${sys} ${p.path.join('›')}: ${l} between ${forms.start} → ${forms.end}${forms.seconds ? ' to the second' : ''}`
            const last = l.slice(-1)
            if (last === 'd') {
              expect(forms, at).toEqual({ start: 'date', end: 'date', seconds: false })
              seen.d += 1
            } else {
              expect(forms.start, at).toBe('dateTime')
              expect(forms.end, at).toBe(a.year === b.year && a.month === b.month && a.day === b.day ? 'time' : 'dateTime')
              expect(forms.seconds, at).toBe(last === 's')
              seen[last === 's' ? 's' : last === 'h' ? 'dh' : 'm'] += 1
            }
          }
        }
      }
      // Down the chain of shortest children to the last level, every sibling group on the way checked.
      let p = tree.periods.find((q) => !q.zeroLength)!
      while (p.level < tree.maxLevels) {
        const kids = kidsOf(p).filter((k) => !k.zeroLength)
        check(kids)
        p = kids.reduce((a, b) => (b.endJdUt - b.startJdUt < a.endJdUt - a.startJdUt ? b : a))
      }
    }
    expect(seen.d).toBeGreaterThan(5)
    expect(seen.dh).toBeGreaterThan(5)
    expect(seen.m).toBeGreaterThan(5)
    expect(seen.s).toBeGreaterThan(5)
  })
})

describe('the lanes header’s fact line and its words (QA cohesion)', () => {
  /** Widths measured at 1440 × 900 (Chennai 1980, Viṃśottarī; CSS px), the chip gap and the room beside the title. */
  const W = new Map([
    ['seed', 186],
    ['balance', 134.5],
    ['sens', 130.5],
    ['year', 159.5],
    ['src', 183],
    ['times', 145.5],
  ])
  it('at 1440 and up Year stays and the source levels go first; in the compact tier Year goes first (DESIGN §5)', () => {
    // At 1440 the six chips need 1084 px of 906: one must go, and Year is DESIGN's at that width.
    expect(factDrops(W, 29, 906, false)).toEqual({ gone: ['src'], total: 186 + 134.5 + 130.5 + 159.5 + 145.5 + 4 * 29 })
    expect(factDrops(W, 29, 906, true).gone).toEqual(['year'])
    // A line that fits keeps every chip, in either tier.
    expect(factDrops(W, 29, 1100, false).gone).toEqual([])
    expect(factDrops(W, 29, 1100, true).gone).toEqual([])
    // When the source levels are the narrower chip and leaving them out is not enough, Year goes instead (one chip less
    // rather than two); when neither alone is enough, both go and `total` is what the line still needs.
    const narrowSrc = new Map([...W, ['src', 120]])
    expect(factDrops(narrowSrc, 29, 850, false).gone).toEqual(['year'])
    expect(factDrops(W, 29, 700, false)).toEqual({ gone: ['src', 'year'], total: 186 + 134.5 + 130.5 + 145.5 + 3 * 29 })
    expect(factDrops(W, 29, 700, true)).toEqual({ gone: ['year', 'src'], total: 186 + 134.5 + 130.5 + 145.5 + 3 * 29 })
    // A chip a system does not have is never named (Cara has no seed, balance or sensitivity chip).
    const cara = new Map([
      ['variant', 120],
      ['order', 100],
      ['year', 159.5],
      ['times', 145.5],
    ])
    expect(factDrops(cara, 29, 430, false)).toEqual({ gone: ['year'], total: 120 + 100 + 145.5 + 2 * 29 })
    expect(FACT_DROPS.compact[1]).toEqual(['year'])
    expect(FACT_DROPS.wide[1]).toEqual(['src'])
  })
  it('at 1440 Year goes too only when a longer chip leaves no room for it once the source levels are out (QA cohesion: Aṣṭottarī)', () => {
    // Measured at 1440 × 900 (Chennai 1980, Aṣṭottarī; 132-dashas-astottari.png, CSS px): the seed chip reads `… 32.83%
    // of its group elapsed` (254 px), and the room beside the shorter title is 921.5 px. Without the source levels the
    // line needs 962.5 px: Year (159.5 + 29) does not fit in the 147.5 px left, so it goes too; the sensitivity chip
    // never goes (plan-final U4: present whenever the engine supplies it).
    const ashtottari = new Map([
      ['seed', 254],
      ['balance', 156.5],
      ['sens', 131],
      ['year', 159.5],
      ['src', 183],
      ['times', 145.5],
    ])
    expect(factDrops(ashtottari, 29, 921.5, false)).toEqual({ gone: ['src', 'year'], total: 254 + 156.5 + 131 + 145.5 + 3 * 29 })
    // With 41 px more room (the reference chart's shorter seed chip) Year stays.
    expect(factDrops(ashtottari, 29, 962.5, false).gone).toEqual(['src'])
    for (const sets of [FACT_DROPS.wide, FACT_DROPS.compact]) for (const set of sets) expect(set).not.toContain('sens')
  })
  it('the Cara variant reads as Settings names its option (`K. N. Rao`), from the one list', () => {
    expect(charaVariantName('knrao')).toBe('K. N. Rao')
    expect(charaVariantName('bphs')).toBe('BPHS')
    const view = readFileSync(join(__dirname, '../../src/renderer/src/views/Dashas.tsx'), 'utf8')
    expect(view).toMatch(/charaVariantName\(tree\.chara\.variant\)/)
    expect(view).not.toMatch(/K\.\s?N\.\s?Rao|'BPHS'/)
  })
})

describe('the tree panel holds whole rows (U4.md §2; QA: Tree panel bottom)', () => {
  it('the band under the last whole row is 8 … 23 px or none; without a band the panel’s padding is 4 … 7 px', () => {
    for (let avail = 3 * 24 + 4; avail <= 40 * 24; avail++) {
      const { rows, band, pad } = treeRows(avail, 3)
      const at = `avail ${avail}: ${rows} rows, band ${band}, pad ${pad}`
      expect(rows * 24 + band + pad, at).toBe(avail)
      // Never a band a whole row could stand in (1280 × 800 had a 24 px band holding a legible row).
      expect(band < 24, at).toBe(true)
      expect(band === 0 || band >= 8, at).toBe(true)
      if (band === 0) expect(pad >= 4 && pad <= 7, at).toBe(true)
      else expect(pad === 0 || (pad === 4 && band >= 20), at).toBe(true)
      // As many whole rows as fit with that: one more would leave under 4 px of padding and no room for a band.
      expect(avail - (rows + 1) * 24 < 4, at).toBe(true)
    }
    // 0 … 3 px over whole rows: one row fewer, a 20 … 23 px band over 4 px of padding (was a 24 … 27 px band).
    expect(treeRows(6 * 24, 3)).toEqual({ rows: 5, band: 20, pad: 4 })
    expect(treeRows(6 * 24 + 3, 3)).toEqual({ rows: 5, band: 23, pad: 4 })
    expect(treeRows(6 * 24 + 4, 3)).toEqual({ rows: 6, band: 0, pad: 4 })
    expect(treeRows(6 * 24 + 12, 3)).toEqual({ rows: 6, band: 12, pad: 0 })
    // Too little room: the floor of rows binds, with the least padding (the region scrolls, U4.md §2).
    expect(treeRows(30, 3)).toEqual({ rows: 3, band: 0, pad: 4 })
  })
  it('the view is never taller than a region with fractional height, and the tree’s box is whole pixels of rows (QA: Kolkata 1863; 150 %)', () => {
    // The QA's state: under a two-line banner the region is 630.5 px inside its padding (clientHeight read 651 − 20 =
    // 631) and the lanes panel 232.796875 px (offsetHeight 233). The view was 631 px: 0.5 px past the region, which then
    // showed a scroll bar of its own beside the tree's while scrollHeight − clientHeight read 0. Now the tree panel takes
    // the 389 whole pixels the lanes and the gap leave, and the view is 629.796875 px.
    const qa = viewFit(630.5, 232.796875, 2)
    expect(qa.height).toBe(232.796875 + VIEW_FIT.gap + 389)
    // Layout heights are whole 1/64 px; every region from the reference height up, and lanes of every height in it.
    let checked = 0
    for (let r64 = 500 * 64; r64 <= 760 * 64; r64 += 13) {
      const region = r64 / 64
      for (let l64 = 180 * 64; l64 <= 260 * 64; l64 += 29) {
        const lanes = l64 / 64
        if (region < lanes + VIEW_FIT.gap + TREE_MIN) continue
        for (const chrome of [2, 8]) {
          const f = viewFit(region, lanes, chrome)
          const at = `region ${region}, lanes ${lanes}, chrome ${chrome}: view ${f.height}`
          // Never past the region (no scroll bar of its own), and less than a pixel short of it (its bottom gutter stays).
          expect(f.height <= region && region - f.height < 1, at).toBe(true)
          // The tree panel (what the lanes and the gap leave of the view) is exactly its chrome, header, whole rows, band
          // and padding, in whole pixels: its box never shows a fraction of the next row above the band (QA 150 %: the
          // lanes rounded up left the box up to a pixel taller, and the next row's top showed).
          const panel = f.height - lanes - VIEW_FIT.gap
          expect(Number.isInteger(panel) && panel === chrome + VIEW_FIT.head + f.rows * TREE_FIT.row + f.band + f.pad, at).toBe(true)
          checked += 1
        }
      }
    }
    expect(checked).toBeGreaterThan(20_000)
    // Below the lanes and TREE_MIN the tree keeps TREE_MIN and the region scrolls (U4.md §2), as before.
    expect(viewFit(400, 232.796875, 2).height).toBe(232.796875 + VIEW_FIT.gap + TREE_MIN)
  })
})

describe('the explorer over real engine trees (Chennai 1980, the sample chart)', () => {
  initEphemeris(resolve('resources/ephe'))
  const place = { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }
  const CHENNAI_80: ChartInput = { name: 'Chennai 1980', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }
  const real = computeChart(CHENNAI_80, DEFAULT_CALC_SETTINGS)
  /** Children: eager, else the engine's expandDasha with the explorer's own request (memoised, as useDashaChildren). */
  const engineChildren = (c: typeof real): ChildrenOf => {
    const memo = new Map<string, DashaPeriod[]>()
    return (p) => {
      if (p.children) return p.children
      if (p.level >= c.dashas[p.system].maxLevels) return undefined
      const id = periodId(p)
      if (!memo.has(id)) memo.set(id, expandDasha(expandRequest(c, p)))
      return memo.get(id)
    }
  }
  const kidsOf = engineChildren(real)
  /** Inter-ish advance: 0.56 em a glyph, bold a little wider (as above). */
  const measure = (t: string, px: number, w: 400 | 500 | 600): number => [...t].length * px * (w === 600 ? 0.6 : 0.56)
  const yog = real.dashas.yogini
  const yogForms = (p: DashaPeriod): string[] => keyForms(String(p.key), p.planet)
  const lanesOf = (chain: readonly DashaPeriod[], now: number, W: number): LanesInput => {
    const first = yog.periods[0]!
    const last = yog.periods[yog.periods.length - 1]!
    const lanes: LanesInput['lanes'][number][] = [{ periods: yog.periods, t0: first.startJdUt, t1: last.endJdUt, gutter: ['Life', 'Mahādaśā'] }]
    for (const p of chain) lanes.push({ periods: kidsOf(p)!, t0: p.startJdUt, t1: p.endJdUt, gutter: [`${String(p.key)} ${p.level === 1 ? 'MD' : 'AD'}`, p.level === 1 ? LEVEL_NAMES[1]!.long : LEVEL_NAMES[2]!.long] })
    return { W, now, jdBirth: yog.jdBirthUt, zone: IST, lanes, forms: yogForms, title: (p) => `${String(p.key)} · ${p.startJdUt}`, preTitle: () => 'Before birth', nowText: 'now 2026-12-07 10:48', nowYear: '2026', measure }
  }

  it('Yoginī’s life lane: no Mahādaśā is left unlabelled; runs too narrow for a key are one `+n` or `•` mark naming its members', () => {
    // The 1-year Maṅgalā and 2-year Piṅgalā of every 36-year cycle cannot carry even their graha's key at 1440 (994 px).
    for (const W of [1100, 806]) {
      const out = layoutLanes({ ...lanesOf([], yog.periods[0]!.startJdUt + 1, W), lanes: lanesOf([], 0, W).lanes.slice(0, 1) })
      expect(out.errors, `W ${W}`).toEqual([])
      expect(out.unlabeled, `W ${W}`).toEqual([])
      expect(out.marks.length, `W ${W}`).toBeGreaterThan(0)
      const labels = out.prims.flatMap((q) => (q.k === 'label' ? [q] : []))
      const marks = labels.filter((q) => q.rows.some((r) => r.cls.includes('mark')))
      expect(marks).toHaveLength(out.marks.length)
      for (const m of marks) {
        const text = m.rows[0]!.text
        const members = m.title.split('\n')
        expect(text === '•' || text === `+${members.length}`).toBe(true)
        // Every member is a Mahādaśā of the lane, listed in time order.
        expect(members.every((t) => t.includes(' · '))).toBe(true)
      }
      // Every drawn Mahādaśā is either keyed or a member of exactly one mark.
      const keyed = labels.filter((q) => !q.rows.some((r) => r.cls.includes('mark'))).map((q) => q.title)
      const inMarks = marks.flatMap((m) => m.title.split('\n'))
      const drawn = yog.periods.filter((p) => !p.zeroLength).map((p) => `${String(p.key)} · ${p.startJdUt}`)
      expect(new Set([...keyed, ...inMarks])).toEqual(new Set(drawn))
      expect(keyed.length + inMarks.length).toBe(drawn.length)
    }
  })

  /** Each lane's keyed labels (not the run marks), by the lane's y. */
  const laneKeys = (out: ReturnType<typeof layoutLanes>): Map<number, { text: string; title: string }[]> => {
    const by = new Map<number, { text: string; title: string }[]>()
    for (const q of out.prims) {
      if (q.k !== 'label' || q.rows.some((r) => r.cls.includes('mark'))) continue
      const k = q.rows[0]!
      const y = Math.round(k.y - (q.rows.length > 1 ? -1.5 : 4))
      by.set(y, [...(by.get(y) ?? []), { text: k.text, title: q.title }])
    }
    return by
  }
  it.each([
    ['the engine’s names', (p: DashaPeriod): string[] => keyForms(String(p.key), p.planet)],
    ['IAST names', (p: DashaPeriod): string[] => keyForms(yoginiLabel(p.key as YoginiName, 'iast'), p.planet)],
  ])('Yoginī lanes take one rung each (%s): never `Ju` beside `Bhrāmarī` and `Siddhā`, never a cut name; the name stays in every title', (_, forms) => {
    const [md, ad] = runningChain(yog.periods, 2461382, kidsOf, 2)
    for (const W of [1620, 1100, 806]) {
      const base = lanesOf([md!, ad!], 2461382, W)
      const title = (p: DashaPeriod): string => `${forms(p)[0]} · ${p.startJdUt}`
      const out = layoutLanes({ ...base, forms, title })
      expect(out.errors, `W ${W}`).toEqual([])
      expect(out.unlabeled, `W ${W}`).toEqual([])
      const byStart = new Map<string, DashaPeriod>()
      for (const l of base.lanes) for (const p of l.periods) byStart.set(title(p), p)
      const lanes = laneKeys(out)
      expect(lanes.size, `W ${W}`).toBe(3)
      for (const [y, keys] of lanes) {
        // The rung each label is (the name, or the graha's key); one rung holds them all, and no label is a cut name.
        const rungs = keys.map(({ text, title: t }) => new Set(forms(byStart.get(t)!).flatMap((f, i) => (f === text ? [i] : []))))
        const common = [0, 1].filter((i) => rungs.every((r) => r.has(i)))
        expect(common.length, `W ${W} lane ${y}: ${keys.map((k) => k.text).join(' ')}`).toBeGreaterThan(0)
        expect(keys.filter((k) => k.text.endsWith('.')), `W ${W} lane ${y}`).toEqual([])
        // The title keeps the name whatever the rung.
        for (const k of keys) expect(k.title.startsWith(forms(byStart.get(k.title)!)[0]!)).toBe(true)
      }
    }
  })

  it('Yoginī gutters: the key the lane above draws and the yoginī’s name (`Me · Bhadrikā MD`, `Mo · Maṅgalā AD`)', () => {
    const [md, ad] = runningChain(yog.periods, 2461382, kidsOf, 2)
    const forms = (p: DashaPeriod): string[] => keyForms(yoginiLabel(p.key as YoginiName, 'iast'), p.planet)
    const seen = new Set<string>()
    for (const W of [1620, 1100, 806]) {
      const base = lanesOf([md!, ad!], 2461382, W)
      const lanes = base.lanes.map((l, i) => (i === 0 ? l : { ...l, zoom: { p: [md!, ad!][i - 1]!, label: (k: string) => zoomGutter(yoginiLabel([md!, ad!][i - 1]!.key as YoginiName, 'iast'), k, i === 1 ? 'MD' : 'AD') } }))
      const out = layoutLanes({ ...base, lanes, forms, measure: (t, px, w) => [...t].length * px * (w === 600 ? 0.55 : 0.52) })
      expect(out.errors, `W ${W}`).toEqual([])
      // The gutter names the period by the key its segment in the lane above draws, then the yoginī's name.
      const labels = out.prims.flatMap((q) => (q.k === 'label' ? [q] : []))
      ;[md!, ad!].forEach((p, i) => {
        const drawn = labels.find((q) => q.title === base.title(p))?.rows[0]?.text
        expect(drawn, `W ${W} ${String(p.key)}`).toBeDefined()
        const name = yoginiLabel(p.key as YoginiName, 'iast')
        expect(out.gutters[i + 1]).toBe(zoomGutter(name, drawn!, i === 0 ? 'MD' : 'AD'))
        if (drawn === p.planet) seen.add(`${p.planet} · ${name}`)
      })
    }
    // Where the lane above draws the graha's key (the 5-year Bhadrikā in the life lane, the 1/36 Maṅgalā AD), the gutter
    // says both, so the zoom names what the drawing above it shows.
    expect([...seen].sort()).toEqual(['Me · Bhadrikā', 'Mo · Maṅgalā'])
    // Drawn by the name, the gutter is the name alone; a graha's key is its own name. (Updated, U4-cf2: a cut name
    // `Bhr.` is no longer drawn, so the gutter's case for it is gone.)
    expect(zoomGutter('Bhrāmarī', 'Bhrāmarī', 'MD')).toBe('Bhrāmarī MD')
    expect(zoomGutter('Bhrāmarī', 'Ma', 'MD')).toBe('Ma · Bhrāmarī MD')
    expect(zoomGutter('Ve', 'Ve', 'AD')).toBe('Ve AD')
  })

  it('a duration keeps its hours only in a sibling group holding a period under a day: opening a 1973 branch leaves the 2027 rows as they were', () => {
    const vt = real.dashas.vimshottari
    const Y = vt.yearDays
    const [md, ad] = runningChain(vt.periods, 2461382, kidsOf, 2)
    const running = new Set([periodId(md!), periodId(ad!)])
    // The first MD (before birth, from 1973) drilled down to its level-5 periods, as the e2e does through the twisties.
    const drill = new Set<string>()
    let p: DashaPeriod | undefined = vt.periods[0]
    for (let l = 1; l <= 4 && p; l++) {
      drill.add(periodId(p))
      p = kidsOf(p)?.find((c) => !c.zeroLength)
    }
    const texts = (open: ReadonlySet<string>): { rows: ReturnType<typeof flattenTree>; text: Map<string, string>; groups: ReturnType<typeof fineGroups> } => {
      const rows = flattenTree(vt, open, kidsOf)
      const groups = fineGroups(rows, Y)
      return { rows, groups, text: new Map(rows.map((r) => [r.id, periodDuration(r.p, Y, groups.get(groupOf(r)) ?? null)])) }
    }
    const a = texts(running)
    const b = texts(new Set([...running, ...drill]))
    expect(a.groups.size).toBe(0)
    expect(b.rows.some((r) => r.p.level === 5 && isSubDay(r.p, Y))).toBe(true)
    expect(b.groups.size).toBeGreaterThan(0)
    // The running AD's pratyantardaśās read the same with the 1973 branch open, and to the day (`23d`, never `23d 14h`).
    const pds = a.rows.filter((r) => r.parent && periodId(r.parent) === periodId(ad!))
    expect(pds.length).toBe(9)
    for (const r of pds) expect(b.text.get(r.id), r.p.path.join('›')).toBe(a.text.get(r.id))
    expect(pds.some((r) => /^\d+d$/.test(a.text.get(r.id)!))).toBe(true)
    // Every row outside the drilled groups is unchanged.
    for (const [id, t] of a.text) expect(b.text.get(id), id).toBe(t)
    // A group with a period under a day reads to one unit pair throughout: no `1d` beside `12h 10m`, no `42m 37s`
    // beside `1h 49m` (the prāṇas read `h m`, the sūkṣmas `d h`).
    const RE = { dh: /^(\d+y )?(\d+m )?\d+d \d{1,2}h$/, hm: /^\d+h \d\dm$/, ms: /^\d+m \d\ds$/, s: /^\d+s$/ } as const
    for (const [g, u] of b.groups) {
      const sibs = b.rows.filter((r) => groupOf(r) === g && !r.p.zeroLength)
      for (const r of sibs) expect(b.text.get(r.id), r.p.path.join('›')).toMatch(RE[u])
    }
    expect([...b.groups.values()]).toContain('hm')
  })

  it('Cara’s life lane: every Mahādaśā is keyed or in one mark at every width; a lone 1-year sign too narrow for a key gets a centred `•`, or a `•` wider than it on its chip; no mark takes in a sign wide enough for its own key', () => {
    const cara = real.dashas.chara
    const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    const drawn = cara.periods.filter((p) => !p.zeroLength)
    // A run of one 1-year sign exists (the e2e's “unlabeled 1 (room 4.8 need 7.3)” at 1440).
    expect(drawn.some((p) => p.endYearsFromBirth - p.startYearsFromBirth < 1.01)).toBe(true)
    let centred = 0
    let wide = 0
    const now = cara.periods[0]!.startJdUt + 1
    const [t0, t1] = [drawn[0]!.startJdUt, drawn[drawn.length - 1]!.endJdUt]
    for (let W = 600; W <= 1400; W += 3) {
      const out = layoutLanes({
        W,
        now,
        jdBirth: cara.jdBirthUt,
        zone: IST,
        lanes: [{ periods: cara.periods, t0: drawn[0]!.startJdUt, t1: drawn[drawn.length - 1]!.endJdUt, gutter: ['Life', 'Mahādaśā'] }],
        forms: (p) => [SIGNS[Number(p.key)]!],
        title: (p) => `${String(p.key)} · ${p.startJdUt}`,
        preTitle: () => 'Before birth',
        nowText: 'now',
        nowYear: '1980',
        measure,
      })
      expect(out.errors, `W ${W}`).toEqual([])
      expect(out.unlabeled, `W ${W}`).toEqual([])
      const labels = out.prims.flatMap((q) => (q.k === 'label' ? [q] : []))
      const fills = out.prims.flatMap((q) => (q.k === 'rect' && /^seg-[ab]$/.test(q.cls) ? [q] : []))
      const keyed = labels.filter((q) => !q.rows.some((r) => r.cls.includes('mark'))).map((q) => q.title)
      const inMarks = labels.filter((q) => q.rows.some((r) => r.cls.includes('mark'))).flatMap((m) => m.title.split('\n'))
      expect(keyed.length + inMarks.length, `W ${W}`).toBe(drawn.length)
      expect(new Set([...keyed, ...inMarks]), `W ${W}`).toEqual(new Set(drawn.map((p) => `${String(p.key)} · ${p.startJdUt}`)))
      const wides = out.prims.filter((q) => q.k === 'rect' && q.cls.includes(' wide-ko') && !q.cls.startsWith('sel-w')).length
      wide += wides
      for (const m of labels.filter((q) => q.rows[0]!.text === '•')) {
        const band = fills.find((f) => f.title === m.title)!
        if (Math.abs(m.rows[0]!.x - (band.x + 3)) > 0.11) centred += 1
      }
      // No mark takes in a sign whose segment holds its own key 2 px clear of its end from a + 3 (QA U4-f2: the mark
      // used to take in its neighbour, `+2` over Mithuna's labelled segment at 1280, when a one-year sign had no room
      // for the dot's advance; the old sweep required that fold to happen somewhere).
      const R = W - LANE.rightPad
      const X = (jd: number): number => LANE.L + ((jd - t0) / (t1 - t0)) * (R - LANE.L)
      const byTitle = new Map(drawn.map((p) => [`${String(p.key)} · ${p.startJdUt}`, p]))
      for (const m of labels.filter((q) => q.rows.some((r) => r.cls.includes('mark'))))
        for (const t of m.title.split('\n')) {
          const p = byTitle.get(t)!
          const a = Math.max(X(p.startJdUt), LANE.L)
          const b = Math.min(X(p.endJdUt), R)
          if (b - a < 2) continue
          const end = p.startJdUt <= now && now < p.endJdUt ? Math.round(a) + Math.max(1, Math.round(b - a) - 1) : b
          expect(end - (a + 3), `W ${W}: “${m.rows[0]!.text}” takes in ${t}`).toBeLessThan(measure(SIGNS[Number(p.key)]!, 10.5, 600) + 2)
        }
    }
    // Both fallbacks are reached somewhere in the sweep (so neither is dead code).
    expect(centred).toBeGreaterThan(0)
    expect(wide).toBeGreaterThan(0)
  })

  it('a short antardaśā reads to the day: Yoginī’s 10-day Maṅgalā in Maṅgalā and 50-day Maṅgalā in Bhadrikā keep ≥ 3 ticks and distinct labels', () => {
    const md = (key: string): DashaPeriod => yog.periods.find((p) => p.key === key && !p.zeroLength && p.startJdUt > yog.jdBirthUt)!
    const cases: [string, DashaPeriod, DashaPeriod][] = [
      ['Maṅgalā in Maṅgalā', md('Mangala'), kidsOf(md('Mangala'))!.find((a) => a.key === 'Mangala')!],
      ['Maṅgalā in Bhadrikā', md('Bhadrika'), kidsOf(md('Bhadrika'))!.find((a) => a.key === 'Mangala')!],
    ]
    expect(cases[0]![2].endJdUt - cases[0]![2].startJdUt).toBeGreaterThan(9.5)
    expect(cases[0]![2].endJdUt - cases[0]![2].startJdUt).toBeLessThan(10.5)
    expect(cases[1]![2].endJdUt - cases[1]![2].startJdUt).toBeGreaterThan(49)
    expect(cases[1]![2].endJdUt - cases[1]![2].startJdUt).toBeLessThan(52)
    for (const [name, m, ad] of cases) {
      for (const W of [1100, 806]) {
        const now = (ad.startJdUt + ad.endJdUt) / 2
        const out = layoutLanes(lanesOf([m, ad], now, W))
        expect(out.errors, `${name} W ${W}`).toEqual([])
        expect(out.unlabeled, `${name} W ${W}`).toEqual([])
        // The deepest axis: its ticks (the lowest row of tick labels) and the dates on line 2 of its labels.
        const ticks = out.prims.flatMap((q) => (q.k === 'text' && q.t.cls === 'tick-t' ? [q.t] : []))
        const yAxis = Math.max(...ticks.map((t) => t.y))
        const deepTicks = ticks.filter((t) => t.y === yAxis).map((t) => t.text)
        expect(deepTicks.length, `${name} W ${W}: ${deepTicks.join(' ')}`).toBeGreaterThanOrEqual(3)
        expect(new Set(deepTicks).size).toBe(deepTicks.length)
        expect(deepTicks.every((t) => /^\d\d-\d\d$/.test(t)), deepTicks.join(' ')).toBe(true)
        const dates = out.prims.flatMap((q) => (q.k === 'label' ? q.rows.filter((r) => r.cls === 'seg-d') : []))
        const yDates = Math.max(...dates.map((r) => r.y))
        const deepDates = dates.filter((r) => r.y === yDates).map((r) => r.text)
        expect(deepDates.length, `${name} W ${W}`).toBeGreaterThanOrEqual(3)
        expect(new Set(deepDates).size, `${name} W ${W}: ${deepDates.join(' ')}`).toBe(deepDates.length)
        // The 10-day antardaśā's pratyantardaśās are hours long (two start on one day): they read to the minute.
        expect(deepDates.every((d) => (name === 'Maṅgalā in Maṅgalā' ? /^\d\d-\d\d \d\d:\d\d$/ : /^\d\d-\d\d$/).test(d)), deepDates.join(' | ')).toBe(true)
      }
    }
  })

  /** The deepest axis's tick labels and line-2 dates of a layout, each with its x. */
  const deepest = (out: ReturnType<typeof layoutLanes>): { ticks: { x: number; text: string }[]; dates: { x: number; text: string }[] } => {
    const ticks = out.prims.flatMap((q) => (q.k === 'text' && q.t.cls === 'tick-t' ? [q.t] : []))
    const yAxis = Math.max(...ticks.map((t) => t.y))
    const dates = out.prims.flatMap((q) => (q.k === 'label' ? q.rows.filter((r) => r.cls === 'seg-d') : []))
    const yDates = Math.max(...dates.map((r) => r.y))
    return { ticks: ticks.filter((t) => t.y === yAxis).map((t) => ({ x: t.x, text: t.text })), dates: dates.filter((r) => r.y === yDates).map((r) => ({ x: r.x, text: r.text })) }
  }

  it('a lane across new year names the year once on its axis (`2027-01-01`); a tick naming it states it for the labels after it', () => {
    // The antardaśā after the one running on the reference's day (2026-12-07): Bhadrikā › Piṅgalā, from 2026-12-25 (IST)
    // into 2027, viewed from inside it.
    const [md, cur] = runningChain(yog.periods, 2461382, kidsOf, 2)
    const ad = kidsOf(md!)![kidsOf(md!)!.indexOf(cur!) + 1]
    expect([md?.key, cur?.key, ad?.key]).toEqual(['Bhadrika', 'Mangala', 'Pingala'])
    const now = (ad!.startJdUt + ad!.endJdUt) / 2
    for (const W of [1100, 806]) {
      const out = layoutLanes(lanesOf([md!, ad!], now, W))
      expect(out.errors, `W ${W}`).toEqual([])
      const { ticks, dates } = deepest(out)
      // Ticks: plain `mm-dd` in December, one `2027-mm-dd` (the first of the new year), plain `mm-dd` after it.
      const k = ticks.findIndex((t) => /^\d{4}-/.test(t.text))
      const tx = ticks.map((t) => t.text).join(' ')
      expect(k, `ticks W ${W}: ${tx}`).toBeGreaterThanOrEqual(0)
      expect(ticks[k]!.text, `W ${W}`).toMatch(/^2027-01-\d\d$/)
      expect(ticks.slice(0, k).every((t) => /^12-\d\d$/.test(t.text)), `ticks W ${W}: ${tx}`).toBe(true)
      expect(ticks.slice(k + 1).every((t) => /^0\d-\d\d$/.test(t.text)), `ticks W ${W}: ${tx}`).toBe(true)
      // Dates: the axis has named 2027 left of every January label, so no label repeats the year (`01-08`, not
      // `2027-01-08`: the QA's `Ra 1987-01-17` beside `Ma 01-07`, the year moved to the second label of the year).
      const dx = dates.map((d) => d.text).join(' ')
      expect(dates.every((d) => /^\d\d-\d\d$/.test(d.text)), `dates W ${W}: ${dx}`).toBe(true)
      const jan = dates.find((d) => /^01-/.test(d.text))!
      expect(jan.x, `W ${W}: ${dx}`).toBeGreaterThanOrEqual(ticks[k]!.x)
    }
    // With the now label over the new year (its ticks dropped there), the first January label names the year itself.
    const jan1 = dayStartJd(2027, 1, 1, IST)
    for (const W of [1100, 806]) {
      const { ticks, dates } = deepest(layoutLanes(lanesOf([md!, ad!], jan1 + 0.5, W)))
      const firstTick = ticks.find((t) => /^\d{4}-/.test(t.text))
      const jan = dates.find((d) => /^(2027-)?01-/.test(d.text))!
      if (!firstTick || firstTick.x > jan.x) expect(jan.text, `W ${W}: ${dates.map((d) => d.text).join(' ')}`).toMatch(/^2027-01-\d\d$/)
      // The year is named once on the label row: every later date is plain.
      expect(dates.filter((d) => /^\d{4}-/.test(d.text)).length, `W ${W}`).toBeLessThanOrEqual(1)
    }
    // dayTicks carries each tick's year and full date for that.
    const t1 = 2461394.5 // 2026-12-20 00:00 UT
    const nt = dayTicks(t1, t1 + 30, 5, UTC)
    expect(nt.every((t) => t.full === `${t.year}-${t.label}`)).toBe(true)
    expect(nt.find((t) => t.year === 2027)?.full).toBe('2027-01-01')
  })

  it('a new-year label with no room for the year keeps the plain date (its title has the year): the year never moves to a later label', () => {
    const [md, cur] = runningChain(yog.periods, 2461382, kidsOf, 2)
    const ad = kidsOf(md!)![kidsOf(md!)!.indexOf(cur!) + 1]!
    const jan1 = dayStartJd(2027, 1, 1, IST)
    // A face in which a dated `yyyy-mm-dd` never fits, with now over the new year so no tick names it first.
    const wide = (t: string, px: number, w: 400 | 500 | 600): number => (/^\d{4}-\d\d-\d\d$/.test(t) ? 1e4 : measure(t, px, w))
    for (const W of [1100, 806]) {
      const out = layoutLanes({ ...lanesOf([md!, ad!], jan1 + 0.5, W), measure: wide })
      const { dates } = deepest(out)
      const xs = dates.map((d) => d.text)
      expect(xs.some((t) => /^01-/.test(t)), xs.join(' ')).toBe(true)
      expect(xs.every((t) => /^\d\d-\d\d$/.test(t)), xs.join(' ')).toBe(true)
    }
  })

  it('a lane of days over months: its month ticks take the labels’ grammar (`11-01`, `2027-01-01`, `02-01`), never `yyyy-mm` over `mm-dd`', () => {
    // Viṃśottarī Śani › Maṅgala (2026-10-25 … 2027-12-04): over four months, yet two of its pratyantardaśās start in
    // one month (Sūrya 2027-10-11, Candra 2027-10-31), so its labels read to the day.
    const vt = real.dashas.vimshottari
    const [md, ad] = runningChain(vt.periods, 2461382, kidsOf, 2)
    expect([md?.key, ad?.key]).toEqual(['Sa', 'Ma'])
    const pds = kidsOf(ad!)!
    expect(ad!.endJdUt - ad!.startJdUt).toBeGreaterThan(DAY_SPAN)
    expect(laneDatePrecision(pds, ad!.startJdUt, ad!.endJdUt, IST)).toBe('day')
    // laneTicks in a lane of days: month ticks as `mm-01`, each with its year and full date.
    const lt = laneTicks(ad!.startJdUt, ad!.endJdUt, 994, IST, 'day')
    expect(lt.length).toBeGreaterThanOrEqual(12)
    expect(lt.every((t) => /^\d\d-01$/.test(t.label) && t.full === `${t.year}-${t.label}`)).toBe(true)
    expect(laneTicks(ad!.startJdUt, ad!.endJdUt, 994, IST).every((t) => /^\d{4}-\d\d$/.test(t.label))).toBe(true)
    const first = vt.periods[0]!
    const last = vt.periods[vt.periods.length - 1]!
    for (const W of [1100, 806]) {
      // Now before the lane: no now label on its axis, so every tick has its place.
      const out = layoutLanes({
        W,
        now: md!.startJdUt + 1,
        jdBirth: vt.jdBirthUt,
        zone: IST,
        lanes: [
          { periods: vt.periods, t0: first.startJdUt, t1: last.endJdUt, gutter: ['Life', 'Mahādaśā'] },
          { periods: kidsOf(md!)!, t0: md!.startJdUt, t1: md!.endJdUt, gutter: ['Sa MD', 'Antardaśā'] },
          { periods: pds, t0: ad!.startJdUt, t1: ad!.endJdUt, gutter: ['Ma AD', LEVEL_NAMES[2]!.long] },
        ],
        forms: (p) => [String(p.key)],
        title: (p) => `${String(p.key)} · ${p.startJdUt}`,
        preTitle: () => 'Before birth',
        nowText: 'now',
        nowYear: '2014',
        measure,
      })
      expect(out.errors, `W ${W}`).toEqual([])
      const { ticks, dates } = deepest(out)
      const tx = ticks.map((t) => t.text).join(' ')
      expect(ticks.every((t) => /^(\d\d-01|2027-01-01)$/.test(t.text)), `W ${W}: ${tx}`).toBe(true)
      expect(ticks.filter((t) => /^\d{4}-/.test(t.text)).map((t) => t.text), `W ${W}: ${tx}`).toEqual(['2027-01-01'])
      // The labels read to the day, and none repeats the year the axis named left of it.
      const yearTick = ticks.find((t) => /^\d{4}-/.test(t.text))!
      expect(dates.every((d) => /^\d\d-\d\d$/.test(d.text)), dates.map((d) => d.text).join(' ')).toBe(true)
      expect(dates.filter((d) => d.x >= yearTick.x).length).toBeGreaterThan(5)
      // Resolved with the year the axis names, every tick is a distinct day.
      let y = 2026
      const resolved = ticks.map((t) => (/^\d{4}-/.test(t.text) ? ((y = Number(t.text.slice(0, 4))), t.text) : `${y}-${t.text}`))
      expect(new Set(resolved).size).toBe(resolved.length)
    }
  })

  it('a label wholly before birth sits on a chip over the hatch: no hatch stroke runs through its text', () => {
    // The first Mahādaśā zoomed: its antardaśās before 1980-03-15 lie wholly on the pre-birth hatch.
    const first = yog.periods[0]!
    for (const W of [1620, 1100, 806]) {
      const out = layoutLanes(lanesOf([first], yog.jdBirthUt + 1, W))
      expect(out.errors, `W ${W}`).toEqual([])
      const rects = out.prims.flatMap((q) => (q.k === 'rect' ? [q] : []))
      const pre = rects.filter((q) => q.cls === 'pre' && q.y > 40)
      const chips = rects.filter((q) => q.cls.includes('pin-ko'))
      const rows = out.prims.flatMap((q) => (q.k === 'label' ? q.rows : []))
      let onHatch = 0
      for (const r of rows) {
        for (const h of pre) {
          if (!(r.x >= h.x && r.x < h.x + h.w && r.y > h.y && r.y < h.y + h.h)) continue
          onHatch += 1
          expect(chips.some((c) => c.x <= r.x && r.x < c.x + c.w && c.y <= r.y - 6 && r.y <= c.y + c.h), `W ${W} “${r.text}”`).toBe(true)
        }
      }
      expect(onHatch, `W ${W}`).toBeGreaterThanOrEqual(4)
    }
  })

  it('day ticks: the finest of 1 2 5 7 14 days under four months, else months; on calendar days strictly inside the span', () => {
    expect(dayTickStep(10, 994)).toBe(1)
    expect(dayTickStep(50, 994)).toBe(5)
    expect(dayTickStep(108, 994)).toBe(14)
    expect(dayTickStep(130, 994)).toBeNull()
    expect(dayTickStep(108, 300)).toBeNull()
    const t0 = 2461358.5 // 2026-11-14 00:00 UT
    const d14 = dayTicks(t0, t0 + 100, 14, IST).map((t) => t.label)
    expect(d14.every((l) => /-(01|15)$/.test(l))).toBe(true)
    const d7 = dayTicks(t0, t0 + 60, 7, UTC)
    expect(d7.every((t) => new Date((t.jd - 2440587.5) * 86_400_000).getUTCDay() === 1)).toBe(true)
    expect(dayTicks(t0, t0 + 40, 5, UTC).map((t) => t.label.slice(3))).toEqual(['16', '21', '26', '01', '06', '11', '16', '21'])
    expect(laneTicks(t0, t0 + 500, 994, UTC).every((t) => /^\d{4}(-\d\d)?$/.test(t.label))).toBe(true)
    expect(laneDatePrecision([{ startJdUt: t0, endJdUt: t0 + 200 }, { startJdUt: t0 + 200, endJdUt: t0 + 400 }], t0, t0 + 400, UTC)).toBe('month')
    expect(laneDatePrecision([{ startJdUt: t0, endJdUt: t0 + 3 }, { startJdUt: t0 + 3, endJdUt: t0 + 400 }], t0, t0 + 400, UTC)).toBe('day')
    expect(laneDatePrecision([{ startJdUt: t0, endJdUt: t0 + 0.2 }, { startJdUt: t0 + 0.2, endJdUt: t0 + 9 }], t0, t0 + 9, UTC)).toBe('time')
  })

  it('next changes: the next four period starts from now, the PDs of ADs nobody opened included (loaded first, never skipped)', () => {
    for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      const tree = real.dashas[sys]
      for (const frac of [0.13, 0.5, 0.91]) {
        const md = tree.periods.find((p) => !p.zeroLength && p.startJdUt > tree.jdBirthUt)!
        const now = md.startJdUt + frac * (md.endJdUt - md.startJdUt)
        // Truth: every MD, AD and PD start after now, from the engine's full tree (each level expanded), deduplicated.
        const starts = new Map<number, number>()
        const walk = (list: readonly DashaPeriod[]): void => {
          for (const p of list) {
            if (p.zeroLength) continue
            if (p.startJdUt > now && !starts.has(p.startJdUt)) starts.set(p.startJdUt, p.level)
            if (p.level < Math.min(3, tree.maxLevels) && p.endJdUt > now) walk(kidsOf(p)!)
          }
        }
        walk(tree.periods)
        const truth = [...starts.entries()].sort((a, b) => a[0] - b[0]).slice(0, 4)
        // The view: only what is loaded; each `need` is loaded and the list asked again, as NextChanges does.
        const loaded = new Map<string, readonly DashaPeriod[]>()
        const lazy: ChildrenOf = (p) => p.children ?? loaded.get(periodId(p))
        let r = nextChanges(tree.periods, now, tree.maxLevels, lazy)
        for (let guard = 0; r.need && guard < 20; guard++) {
          loaded.set(periodId(r.need), kidsOf(r.need)!)
          r = nextChanges(tree.periods, now, tree.maxLevels, lazy)
        }
        expect(r.need).toBeNull()
        expect(r.list.map((c) => [c.jd, c.level]), `${sys} at ${frac}`).toEqual(truth)
      }
    }
  })

  it('a chart whose daśās have all run out (Kolkata 1863): the explorer starts from the last periods, not from nothing', () => {
    const old = computeChart({ name: 'Kolkata 1863', dateTime: { year: 1863, month: 1, day: 12, hour: 6, minute: 33, second: 0 }, place: { name: 'Kolkata', lat: 22.5726, lon: 88.3639, elevation: 9, tz: 'Asia/Kolkata' }, timeMode: 'zone' }, DEFAULT_CALC_SETTINGS)
    const tree = old.dashas.vimshottari
    const kids = engineChildren(old)
    const now = 2461382 // 2026-12-07
    expect(runningChain(tree.periods, now, kids)).toEqual([])
    const st = timelineState(tree.periods, now)
    expect(st.state).toBe('ended')
    const chain = nearestChain(tree.periods, now, tree.jdBirthUt, kids, 3)
    const lastMd = tree.periods.filter((p) => !p.zeroLength).at(-1)!
    expect(chain.map((p) => p.level)).toEqual([1, 2, 3])
    expect(chain[0]).toBe(lastMd)
    expect(chain[2]!.endJdUt).toBe(lastMd.endJdUt)
    expect(st.jd).toBe(lastMd.endJdUt)
    // Before the first period (a future birth): the chain running at birth.
    const first = tree.periods[0]!
    const pre = nearestChain(tree.periods, first.startJdUt - 10, tree.jdBirthUt, kids, 3)
    expect(pre[0]).toBe(first)
    expect(pre.every((p) => p.startJdUt <= tree.jdBirthUt && tree.jdBirthUt < p.endJdUt)).toBe(true)
  })

  it('the resting chain (nothing focused): the running chain, else the last MD and AD, so the funnel never folds to the Life lane (QA U4 r2)', () => {
    // Kolkata 1863: every Viṃśottarī period has run out; with the focus lost (⌘S) the lanes showed Life alone under the
    // note `… The last periods are shown.` while the tree still pinned the last MD and AD.
    const old = computeChart({ name: 'Kolkata 1863', dateTime: { year: 1863, month: 1, day: 12, hour: 6, minute: 33, second: 0 }, place: { name: 'Kolkata', lat: 22.5726, lon: 88.3639, elevation: 9, tz: 'Asia/Kolkata' }, timeMode: 'zone' }, DEFAULT_CALC_SETTINGS)
    const tree = old.dashas.vimshottari
    const kids = engineChildren(old)
    const now = 2461382 // 2026-12-07
    const lastMd = tree.periods.filter((p) => !p.zeroLength).at(-1)!
    const rest = restingChain(tree.periods, now, tree.jdBirthUt, kids)
    expect(rest.map((p) => p.level)).toEqual([1, 2])
    expect(rest[0]).toBe(lastMd)
    expect(rest[1]).toBe(lastMd.children!.filter((p) => !p.zeroLength).at(-1))
    // The pins and the lanes rest on the same periods: the last MD and AD the tree pins (nearestChain, two levels).
    expect(rest).toEqual(nearestChain(tree.periods, now, tree.jdBirthUt, kids, 2))
    // A running chart: the running chain, every loaded level (the tree marks them all running).
    const at = real.time.jdUt + 40 * 365.25
    expect(restingChain(real.dashas.vimshottari.periods, at, real.dashas.vimshottari.jdBirthUt, kidsOf)).toEqual(runningChain(real.dashas.vimshottari.periods, at, kidsOf))
    expect(runningChain(real.dashas.vimshottari.periods, at, kidsOf).length).toBe(real.dashas.vimshottari.maxLevels)
    // Not begun (an instant before the first MD): the MD and AD running at birth.
    const first = tree.periods[0]!
    const pre = restingChain(tree.periods, first.startJdUt - 10, tree.jdBirthUt, kids)
    expect(pre.map((p) => p.level)).toEqual([1, 2])
    expect(pre.every((p) => p.startJdUt <= tree.jdBirthUt && tree.jdBirthUt < p.endJdUt)).toBe(true)
  })

  it('a chart replaced under the explorer: a lost focus comes back, the same period over the same trees (⌘S, a file read back), else afresh (QA U4 r2)', () => {
    const tree = real.dashas.vimshottari
    const at = real.time.jdUt + 40 * 365.25
    const pd = runningChain(tree.periods, at, kidsOf)[2]!
    expect(pd.level).toBe(3)
    expect(pd.level > tree.levelsComputed).toBe(true) // below the chart's own levels: a carry-over by eager path loses it
    // ⌘S and the intake's file read back spread the chart (model/openChart `openedAfterSave`): a new object, the same trees.
    const saved = { ...real, input: { ...real.input } }
    expect(saved.dashas).toBe(real.dashas)
    expect(refocusAfterReplace({ chart: real, focus: pd }, saved, null, false)).toEqual({ keep: pd })
    expect((refocusAfterReplace({ chart: real, focus: pd }, saved, null, false) as { keep: DashaPeriod }).keep).toBe(pd)
    // A recompute (new trees) that could not find the period again: the explorer's open rule focuses afresh.
    const recomputed = computeChart(CHENNAI_80, DEFAULT_CALC_SETTINGS)
    expect(recomputed.dashas).not.toBe(real.dashas)
    expect(refocusAfterReplace({ chart: real, focus: pd }, recomputed, null, false)).toEqual({ open: true })
    // Left alone: no replacement (a focus the user cleared: Esc never changes the chart), a focus that survived the
    // replacement, nothing focused before it, a graha or bhāva selected, and the first sight of the view.
    expect(refocusAfterReplace({ chart: real, focus: pd }, real, null, false)).toBeNull()
    expect(refocusAfterReplace({ chart: real, focus: pd }, saved, pd, false)).toBeNull()
    expect(refocusAfterReplace({ chart: real, focus: null }, saved, null, false)).toBeNull()
    expect(refocusAfterReplace({ chart: real, focus: pd }, saved, null, true)).toBeNull()
    expect(refocusAfterReplace(null, saved, null, false)).toBeNull()
  })

  it('calendar-year trees: the explorer’s request carries the tree’s calendarZone, and lazy children equal the eager ones bit for bit', () => {
    const settings = { ...DEFAULT_CALC_SETTINGS, dasha: { ...DEFAULT_CALC_SETTINGS.dasha, dasha: { ...DEFAULT_CALC_SETTINGS.dasha.dasha, yearLength: 'calendarYear' as const } } }
    const cal = computeChart(CHENNAI_80, settings)
    for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      const tree = cal.dashas[sys]
      expect(tree.calendarZone, sys).toBeDefined()
      const md = tree.periods.find((p) => !p.zeroLength && p.children)!
      const req = expandRequest(cal, { ...md, children: undefined })
      expect(req.calendarZone).toEqual(tree.calendarZone)
      expect(expandDasha(req)).toEqual(md.children!.map((c) => ({ ...c })))
      // And one level deeper (AD → PD), where nothing is eager: the PDs tile their AD exactly.
      const ad = md.children!.find((c) => !c.zeroLength)!
      const pds = expandDasha(expandRequest(cal, ad))
      expect(pds[0]!.startJdUt).toBe(ad.startJdUt)
      expect(pds.at(-1)!.endJdUt).toBe(ad.endJdUt)
    }
  })

  it('a place of unknown elevation (null): the request carries 0 m, passes the IPC validator, and lazy children equal the eager ones bit for bit', () => {
    // QA U4-f2 blocker: the request copied `place.elevation` (number | null since E16) into `geo.elevation`, which the
    // expandDasha validator refuses as null, so every lazy level (PD and deeper, the time bar's PD, the inspector's
    // children) failed on a chart saved with a blank elevation. The engine reads null as 0 m for the eager levels
    // (types/place, engine math `elevationOf`); topocentric positions with time balance and true solar years make the
    // observer's height enter every boundary, so a request at any other height would not reproduce them.
    const s = DEFAULT_CALC_SETTINGS
    const settings = { ...s, core: { ...s.core, positions: { ...s.core.positions, topocentric: true } }, dasha: { ...s.dasha, dasha: { ...s.dasha.dasha, balanceMethod: 'time' as const, yearLength: 'trueSolarSidereal' as const } } }
    const unknown = computeChart({ ...CHENNAI_80, place: { ...place, elevation: null } }, settings)
    for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      const md = unknown.dashas[sys].periods.find((p) => !p.zeroLength && p.children)!
      const req = expandRequest(unknown, { ...md, children: undefined })
      expect(req.geo).toEqual({ lat: place.lat, lon: place.lon, elevation: 0 })
      // Through the IPC validator and the engine host's channel, as the app sends it (main/handlers/engine.ts).
      const host = (r: typeof req): DashaPeriod[] => CHANNEL_HANDLERS.expandDasha(r, { appVersion: 'test', signal: NEVER_ABORTED })
      const sent = V.expandDashaRequest(structuredClone(req))
      expect(host(sent), sys).toEqual(md.children!.map((c) => ({ ...c })))
      // The observer's height is in the boundaries: the same request from 3000 m gives other instants.
      expect(host({ ...sent, geo: { ...sent.geo!, elevation: 3000 } })[1]!.startJdUt).not.toBe(md.children![1]!.startJdUt)
    }
    // A known elevation is sent as it is.
    expect(expandRequest(real, real.dashas.vimshottari.periods[0]!).geo?.elevation).toBe(6)
  })

  it('a failed expansion is said in the user’s words: never a code, an engine message or a spec citation', () => {
    for (const code of ['INVALID_INPUT', 'INVALID_SETTINGS', 'TIMEOUT', 'ENGINE_UNAVAILABLE', 'EPHEMERIS_FILE', 'EPHEMERIS_ERROR', 'DATE_OUT_OF_RANGE', 'INTERNAL', 'IO_ERROR']) {
      const t = expandFailureCause(code)!
      expect(t).toMatch(/^[A-Z][^_§]*\.$/)
      expect(t).not.toMatch(/[A-Z]{3,}_|§|dashas|INVALID|UNVERIFIED/)
    }
    // A request cancelled by a newer one is no failure: nothing is said or remembered.
    expect(expandFailureCause('CANCELLED')).toBeNull()
  })

  it('a Sūkṣmadaśā of a day or more among sub-day siblings is a step between times (QA: `1973-04-22 → 1973-04-24 = 1d 7h`)', () => {
    // The e2e chart's first pratyantardaśā (Ma › Ma › Ma) and its nine Sūkṣmadaśās; the QA's: Ra, Ju, Sa, Me, Ve last a
    // day or more and read `1d 7h`, `1d 3h` … in their group's `dh` pair, which a step between dates misread.
    const tree = real.dashas.vimshottari
    const Y = tree.yearDays
    const md = tree.periods.find((q) => !q.zeroLength)!
    const pd = kidsOf(kidsOf(md)![0]!)![0]!
    expect(pd.path).toEqual(['Ma', 'Ma', 'Ma'])
    const sds = kidsOf(pd)!
    const unit = fineUnit(sds, Y)
    expect(unit).toBe('dh')
    const hm = (w: ReturnType<typeof wallPartsAt>): string => `${w.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')} ${String(w.hour).padStart(2, '0')}:${String(w.minute).padStart(2, '0')}`
    const long = sds.filter((sd) => !isSubDay(sd, Y))
    expect(long.map((sd) => String(sd.key))).toEqual(['Ra', 'Ju', 'Sa', 'Me', 'Ve'])
    for (const sd of long) {
      const a = wallPartsAt(sd.startJdUt, IST)
      const b = wallPartsAt(sd.endJdUt, IST)
      const prana = kidsOf(sd)![0]!
      // On its own and as the parent of its first prāṇa's share line (the focus the QA named).
      for (const share of [null, prana.endJdUt - prana.startJdUt]) {
        expect(stepLength(sd, Y, unit, share), `${sd.key}`).toMatch(/^1d \d{1,2}h$/)
        expect(stepInstants(stepUnit(sd, Y, unit, share), a, b), `${sd.key} ${hm(a)} → ${hm(b)}`).toEqual({ start: 'dateTime', end: 'dateTime', seconds: false })
      }
    }
    // The Ra step reads `1973-04-22 22:21 → 1973-04-24 05:40 = 1d 7h`.
    const ra = long[0]!
    expect(`${hm(wallPartsAt(ra.startJdUt, IST))} → ${hm(wallPartsAt(ra.endJdUt, IST))} = ${stepLength(ra, Y, unit, null)}`).toBe('1973-04-22 22:21 → 1973-04-24 05:40 = 1d 7h')
  })
})

describe('the Period cell’s gloss is whole or steps down, per level (QA U4-q1: `Me Merc…` at level 5; QA U4-q2: Cara MDs bare at 1280)', () => {
  /** A row whose gloss is one name (levels 2 and deeper): the same width at rungs 0, 1 and 2. */
  const named = (level: number, room: number, width: number) => ({ level, room, widths: [width, width, width] as const })
  it('a level where one gloss does not fit shows every key of that level alone; the shallower levels keep theirs', () => {
    expect(glossRungs([])).toBe('')
    const rows = [named(1, 120, 52), named(4, 70, 51), named(5, 48, 30), named(5, 50, 51.4)]
    // `Mercury` beside `Me` at level 5: 1.4 px short, so the whole level goes bare, `Ma Mars` included.
    expect(glossRungs(rows)).toBe('5:3')
    expect(glossRungs([...rows, named(4, 40, 51)])).toBe('4:3,5:3')
    // Half a pixel of margin: a gloss that only rounding could fit is not drawn to be cut.
    expect(glossRungs([named(3, 50, 49.6)])).toBe('3:3')
    expect(glossRungs([named(3, 50, 49.5)])).toBe('')
  })
  it('a level 1 gloss drops its cycle, then its years, before its name; one rung for the whole level', () => {
    // Cara at 1280 (sample chart): `Gemini · 6 y · cycle 2` is the one row too wide, `Sagittarius · 4 y` fits.
    const md = (room: number, n: number, y: number, c = 0) => ({ level: 1, room, widths: [n + y + c, n + y, n] as const })
    const cara = [md(96, 45, 22), md(96, 72, 22), md(96, 41, 22, 41), named(2, 80, 60)]
    expect(glossRungs(cara)).toBe('1:1')
    expect(glossRungAt('1:1', 1)).toBe(1)
    expect(glossRungAt('1:1', 2)).toBe(0)
    // The years go next, for every MD, before any name does.
    expect(glossRungs([...cara, md(96, 76, 22)])).toBe('1:2')
    // Only when a name alone does not fit does the key stand alone.
    expect(glossRungs([...cara, md(96, 96, 22)])).toBe('1:3,2:3')
  })
  it('monotonic: a parent never loses its name while its children keep theirs', () => {
    // Level 2 fits; level 1 does not even by name: level 2 goes with it, and so does every deeper level drawn later.
    const code = glossRungs([named(1, 60, 70), named(2, 80, 50), named(3, 60, 40)])
    expect(code).toBe('1:3,2:3,3:3')
    for (const l of [1, 2, 3, 4, 5]) expect(glossRungAt(code, l)).toBe(3)
    // Children may stand alone under named parents.
    const deep = glossRungs([named(1, 120, 52), named(4, 40, 51)])
    expect(deep).toBe('4:3')
    expect([1, 2, 3, 4, 5].map((l) => glossRungAt(deep, l))).toEqual([0, 0, 0, 3, 3])
    expect(glossRungAt('', 1)).toBe(0)
  })
  it('the tree never cuts a gloss: what its rung leaves out is in the key’s title and kept off screen for a screen reader', () => {
    const tree = readFileSync(join(__dirname, '../../src/renderer/src/components/Dasha.tsx'), 'utf8')
    expect(tree).toMatch(/rung === KEY_ALONE \? \(\s*<span className="visually-hidden" data-gloss="">\s*\{namePart\}\s*\{yearsPart\}\s*\{cyclePart\}/)
    expect(tree).toMatch(/const whole = `\$\{fullName\}\$\{yearsText\}\$\{extra\}`/)
    expect(tree).toMatch(/<b title=\{cut \? whole : undefined\}>/)
    expect(tree).toMatch(/\{rung < 2 && yearsPart\}\s*\{rung < 1 && cyclePart\}/)
    expect(tree).toMatch(/<span className="visually-hidden gl-off">\s*\{rung >= 2 && yearsPart\}\s*\{cyclePart\}/)
    const css = readFileSync(join(__dirname, '../../src/renderer/src/styles/views/dashas.css'), 'utf8')
    expect(css).toMatch(/\.view-dashas \.trow \.lordc \.gl-off \{\s*white-space: pre;/)
  })
})

describe('D24: the explorer looks the engine’s values up and formats them', () => {
  const FILES = ['model/dasha.ts', 'components/Dasha.tsx', 'components/DashaTimeline.tsx', 'components/DashaInspector.tsx', 'views/Dashas.tsx']
  const src = FILES.map((f) => [f, readFileSync(join(__dirname, '../../src/renderer/src', f), 'utf8')] as const)
  it('no sensitivity or balance arithmetic: daysPerMinute is only read; no nakṣatra-span (13°20′ = 800′) maths', () => {
    for (const [f, s] of src) {
      expect(s, f).not.toMatch(/daysPerMinute\s*(=[^=]|:)/)
      expect(s, f).not.toMatch(/13\s*\+\s*1\s*\/\s*3|13\.33|40\s*\/\s*3|\b800\b|360\s*\/\s*27|\/\s*120\b|\*\s*120\b/)
      expect(s, f).not.toMatch(/balanceYears\s*=|elapsedAtBirth\s*\*/)
    }
  })
  it('no fixture data in the explorer', () => {
    for (const [f, s] of src) expect(s, f).not.toMatch(/mock\/|fixture/i)
  })
})

describe('the explorer’s words (QA q3, cohesion, DESIGN I8)', () => {
  const read = (f: string): string => readFileSync(join(__dirname, '../../src/renderer/src', f), 'utf8')
  const FILES = ['components/Dasha.tsx', 'components/DashaTimeline.tsx', 'components/DashaInspector.tsx', 'views/Dashas.tsx']
  it('Devanagari and IAST runs carry the one tag each (langOf: sa-Deva, sa-Latn), never a bare `sa` or `hi`', () => {
    // Updated (U4-f1, DESIGN I8 probe): the header's Devanagari gloss was tagged lang="sa".
    for (const f of FILES) expect(read(f), f).not.toMatch(/\blang=(\{)?["'`](sa|hi)["'`]/)
    expect(read('views/Dashas.tsx')).toMatch(/className="deva-gloss" lang=\{langOf\('hi'\)\}/)
  })
  it('the share line names its lord without an English possessive, which a Devanagari key cannot take (`for शु`, never `शु’s`)', () => {
    const ins = read('components/DashaInspector.tsx')
    expect(ins).not.toMatch(/\{ck\}’s|\{ck\}'s/)
    expect(ins).toMatch(/length × \{n\(share\.ly\)\} of \{n\(share\.total\)\} years for \{ck\}/)
  })
  it('the Times chip reads in the zone line’s words and order (`Times in IST · UTC+05:30`, as Pañcāṅga and Transit write it)', () => {
    const view = read('views/Dashas.tsx')
    // Every chip text starts `Times in …`, or `Times on the birthplace clock` for a clock that changes; never `Times IST`.
    const starts = [...view.matchAll(/(?:<>|^)\s*Times (\S+(?: \S+)?)/gm)].map((m) => m[1])
    expect(starts.length).toBe(4)
    for (const s of starts) expect(s).toMatch(/^(in |on the)/)
    // The short name and the offset with the zone line's separator, `IST · UTC+05:30`.
    expect(view).toMatch(/Times in \{abbr \? `\$\{abbr\} · ` : ''\}/)
  })
})
