/**
 * IR-BT BT1 and BT2 (docs/spec/redesign/IR-BT.md §2, §3, §10.1, §11 item 1): the sensitivity window over (−W, W] and
 * the part names at each change.
 * - The external vectors BT1-P-01 and BT2-T-01 (test/fixtures/external/IR-BT.json), field by field.
 * - On the reference chart and 50 seeded charts, for U ∈ {0, 300, 3600, 21600} s and W ∈ {300, 900, 1800, 3600, 7200} s:
 *   every field but `changes` is the chart's; §2.2's relation to the chart's own list; every change re-derived by
 *   direct evaluation (helpers.directC, never through src/engine/sensitivity.ts); completeness at 1-s samples (Lagna)
 *   and 10-s samples (Moon, vāra); a null list holds more than 64 changes; the windows nest. BT2: each name is
 *   `vargaPosition(λ_As, V).deity` at `at − 1` and `at`, absent exactly where that is; one name per segment (§3.2).
 * - The vāra across Samoa's skipped day, the polar rule, the refusals and the cancellation (at entry, and before each
 *   fact: a counting signal is read once per fact and stops the request at the read that reports it aborted).
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, SensitivityChange, SensitivityFact } from '@shared/types'
import { computeChart } from '@engine/index'
import { lagnaAndMc } from '@engine/ephemeris'
import { MAX_BT1_CHANGES, sensitivityWindow, sensitivityWindowOf } from '@engine/sensitivityWindow'
import { TimeError } from '@engine/time'
import { TransitError } from '@engine/transits'
import { vargaPosition } from '@engine/vargas'
import { chartAtInstant, directC, geoOf, initEphe, jdAt, randomCases, sensitivityOf, settingsOf, type DirectC } from './helpers'
import { changeRows, irbtIds, irbtVector, isoWall, type Rec } from './irbt'

beforeAll(initEphe)

const tested = new Set<string>()
const WINDOWS = [300, 900, 1800, 3600, 7200] as const
const UNCERTAINTIES = [0, 300, 3600, 21600] as const
/** IR-BT §2.2 and IC §5: a fact with more than 64 changes inside (−W, W] lists `changes: null`. */
const CAP = 64
const REF: ChartInput = {
  name: 'reference',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

const label = (f: Pick<SensitivityFact, 'fact' | 'varga'>): string => `${f.fact}${f.varga === null ? '' : ` ${f.varga}`}`
const factIn = (facts: readonly SensitivityFact[], fact: string, varga: string | null): SensitivityFact => {
  const f = facts.find((x) => x.fact === fact && x.varga === varga)
  if (f === undefined) throw new Error(`no ${fact} ${varga ?? ''} fact`)
  return f
}
const inWindow = (list: readonly SensitivityChange[], wMs: number): SensitivityChange[] => list.filter((c) => c.atMs > -wMs && c.atMs <= wMs)
/** The fact without its list, for "every other field is the chart's". */
const fields = ({ changes: _changes, ...rest }: SensitivityFact): Omit<SensitivityFact, 'changes'> => rest
/** Seconds of a wall reading's label (astro-core §1.4.7: truncated to the second), and of a printed "HH:mm" that day. */
const labelSec = (wallMs: number | null): number => Math.floor((wallMs ?? Number.NaN) / 1000)
const hhmmSec = (day: string, hhmm: string): number => Date.parse(`${day}T${hhmm}:00Z`) / 1000

/** The chart's Lagna longitude on its own grid (AC §5.1), for BT2's names (memoised per chart). */
function lagnaLon(chart: ChartResult): (k: number) => number {
  const memo = new Map<number, number>()
  const geo = geoOf(chart)
  return (k) => {
    let v = memo.get(k)
    if (v === undefined) {
      v = lagnaAndMc(jdAt(chart.time.jdUt, k), geo, chart.settings).lagna
      memo.set(k, v)
    }
    return v
  }
}

/**
 * The changes of `c` over (−wMs, wMs] implied by a listed `list` hold at every sample `k = −wMs + j·step` and at wMs:
 * `c(k)` is the `to` of the last change at or before k, else the first change's `from`, else `value`.
 */
function completenessFailures(name: string, c: DirectC, list: readonly SensitivityChange[], value: number, wMs: number, stepMs: number): string[] {
  const bad: string[] = []
  const start = list[0]?.from ?? value
  if (c(-wMs) !== start) bad.push(`${name}: c(−W) = ${String(c(-wMs))}, the list starts from ${String(start)}`)
  let i = 0
  let expected: number | null = start
  for (let k = -wMs + stepMs; ; k = Math.min(k + stepMs, wMs)) {
    while (i < list.length && (list[i] as SensitivityChange).atMs <= k) expected = (list[i++] as SensitivityChange).to
    if (c(k) !== expected) {
      bad.push(`${name}: c(${k}) = ${String(c(k))}, the list gives ${String(expected)}`)
      break
    }
    if (k === wMs) break
  }
  return bad
}

/** The changes of `c` in (−wMs, wMs] found by a scan in `stepMs` steps (a scan can only undercount). */
function scanCount(c: DirectC, wMs: number, stepMs: number): number {
  let n = 0
  for (let k = -wMs + stepMs; k <= wMs; k += stepMs) if (c(k) !== c(k - stepMs)) n++
  return n
}

/**
 * IR-BT §2.2, §3.1, §3.2 on one chart: the windows of every W, each list re-derived and complete, null only above 64
 * changes, nested across W, the names those of `vargaPosition`, one name per segment. U-independent.
 */
function windowFailures(chart: ChartResult): string[] {
  const settings = chart.settings
  const s = sensitivityOf(chart)
  const byW = WINDOWS.map((w) => ({ wMs: 1000 * w, facts: sensitivityWindowOf(chart, w).facts }))
  const lagna = lagnaLon(chart)
  const bad: string[] = []
  s.facts.forEach((f, i) => {
    const name = label(f)
    const c = directC(chart, settings, f)
    const lists = byW.map(({ wMs, facts }) => ({ wMs, list: (facts[i] as SensitivityFact).changes }))
    for (const { wMs, list } of lists) {
      if (list === null) continue
      if (list.length > CAP) bad.push(`${name} W ${wMs}: ${list.length} changes listed`)
      let last = -wMs
      let prior: number | null | undefined
      for (const x of list) {
        if (!Number.isInteger(x.atMs) || x.atMs <= last || x.atMs > wMs) bad.push(`${name} W ${wMs}: change at ${x.atMs} out of order or outside (−W, W]`)
        if (prior !== undefined && x.from !== prior) bad.push(`${name} W ${wMs}: change at ${x.atMs} from ${String(x.from)}, the previous to ${String(prior)}`)
        if (x.from === x.to || c(x.atMs - 1) !== x.from || c(x.atMs) !== x.to) {
          bad.push(`${name} W ${wMs}: change at ${x.atMs} ${String(x.from)} → ${String(x.to)}, direct ${String(c(x.atMs - 1))} → ${String(c(x.atMs))}`)
        }
        // BT2 §3.1: the names of the Lagna's parts at at − 1 and at, absent exactly where the varga has none
        if (f.fact === 'lagna' && f.varga !== null) {
          const before = vargaPosition(lagna(x.atMs - 1), f.varga, settings).deity
          const after = vargaPosition(lagna(x.atMs), f.varga, settings).deity
          const want = before === undefined || after === undefined ? undefined : { fromName: before, toName: after }
          if (JSON.stringify(x.part) !== JSON.stringify(want)) bad.push(`${name} W ${wMs}: part at ${x.atMs} ${JSON.stringify(x.part)}, vargaPosition ${JSON.stringify(want)}`)
        } else if (x.part !== undefined) bad.push(`${name} W ${wMs}: a part on a ${f.fact} change`)
        prior = x.to
        last = x.atMs
      }
    }
    // the windows nest: a list is the widest listed one's restricted to its own window; a null list holds more than 64
    const widest = [...lists].reverse().find((l) => l.list !== null)
    for (const { wMs, list } of lists) {
      if (list === null) {
        const n = widest !== undefined && widest.wMs > wMs ? inWindow(widest.list as SensitivityChange[], wMs).length : scanCount(c, wMs, 1000)
        if (n <= CAP) bad.push(`${name} W ${wMs}: changes null with ${n} changes found`)
      } else if (widest !== undefined && widest.wMs > wMs) {
        if (JSON.stringify(list) !== JSON.stringify(inWindow(widest.list as SensitivityChange[], wMs))) bad.push(`${name} W ${wMs}: not the W ${widest.wMs} list restricted`)
      }
    }
    if (widest !== undefined) {
      const step = f.fact === 'lagna' ? 1000 : 10_000
      bad.push(...completenessFailures(`${name} W ${widest.wMs}`, c, widest.list as SensitivityChange[], f.value, widest.wMs, step))
      // BT2 §3.2: between two consecutive changes the name is constant (under the default methods)
      const list = widest.list as SensitivityChange[]
      for (let j = 1; j < list.length; j++) {
        const a = list[j - 1]?.part
        const b = list[j]?.part
        if (a !== undefined && b !== undefined && a.toName !== b.fromName) bad.push(`${name}: the name ${a.toName} at ${list[j - 1]?.atMs} is ${b.fromName} at ${list[j]?.atMs}`)
      }
    }
  })
  return bad
}

/** IR-BT §2.2 for one (chart, U): every field but `changes` the chart's, and the relation (a)–(c) to the chart's list. */
function relationFailures(chart: ChartResult): string[] {
  const s = sensitivityOf(chart)
  const uMs = 1000 * s.uncertaintySec
  const bad: string[] = []
  for (const w of WINDOWS) {
    const wMs = 1000 * w
    const bt1 = sensitivityWindowOf(chart, w)
    if (bt1.windowSec !== w) bad.push(`W ${w}: windowSec ${bt1.windowSec}`)
    if (bt1.facts.length !== s.facts.length) bad.push(`W ${w}: ${bt1.facts.length} facts, the chart has ${s.facts.length}`)
    s.facts.forEach((f, i) => {
      const g = bt1.facts[i] as SensitivityFact
      const name = `${label(f)} U ${uMs} W ${wMs}`
      if (JSON.stringify(fields(g)) !== JSON.stringify(fields(f))) bad.push(`${name}: fields ${JSON.stringify(fields(g))} ≠ the chart's ${JSON.stringify(fields(f))}`)
      if (wMs >= uMs && g.changes !== null && f.changes !== null) {
        if (JSON.stringify(inWindow(g.changes, uMs)) !== JSON.stringify(f.changes)) bad.push(`${name}: (a) BT1's list inside ±U is not the chart's`)
      }
      if (wMs <= uMs && f.changes !== null) {
        if (g.changes === null) bad.push(`${name}: (b) the chart lists ${f.changes.length} changes, BT1 none`)
        else if (JSON.stringify(g.changes) !== JSON.stringify(inWindow(f.changes, wMs))) bad.push(`${name}: (b) BT1's list is not the chart's inside ±W`)
      }
      if (wMs <= uMs && g.changes === null && f.changes !== null) bad.push(`${name}: (c) BT1 null, the chart lists`)
    })
  }
  return bad
}

describe('BT1-P-01 and BT2-T-01 (IR-BT §10.1)', () => {
  it('BT1-P-01: the Pune birth at W = 30 min and 2 h, field by field; the published times within E12-X-P01\'s tolerances', () => {
    const v = irbtVector('BT1-P-01', tested)
    const input = v.input as ChartInput
    const settings = settingsOf(v.settings ?? {})
    const ex = v.expected as Rec
    const chart = computeChart(input, settings, { sensitivity: true })
    expect(chart.time.jdUt).toBe(ex['jdUt'])
    expect(chart.lagna.lon).toBe(ex['lagnaLon'])
    for (const win of ex['windows'] as { windowSec: number; facts: Rec[] }[]) {
      const bt1 = sensitivityWindow({ input, settings, windowSec: win.windowSec })
      expect(bt1.windowSec).toBe(win.windowSec)
      for (const e of win.facts) {
        const f = factIn(bt1.facts, e['fact'] as string, e['varga'] as string)
        const at = `${label(f)} W ${win.windowSec}`
        for (const k of ['value', 'prevMs', 'nextMs', 'status'] as const) if (k in e) expect(f[k], `${at} ${k}`).toBe(e[k])
        if ('changes' in e) {
          const rows = e['changes'] as unknown[][] | null
          expect(f.changes === null ? null : changeRows(f.changes, rows ?? []), at).toEqual(rows)
        }
        if ('changeCount' in e) expect(f.changes?.length, at).toBe(e['changeCount'])
        if ('chartChanges' in e) expect(factIn(sensitivityOf(chart).facts, f.fact, f.varga).changes, at).toEqual(e['chartChanges'])
      }
    }
    // the published times (JHB): labels within ±60 s (D9, minute display) and ±90 s (D1, "about 6:50")
    const pub = v['published'] as Rec
    const tol = pub['toleranceSec'] as Record<string, number>
    const bt1 = sensitivityWindow({ input, settings, windowSec: 1800 })
    const d9 = factIn(bt1.facts, 'lagna', 'D9')
    const d1 = factIn(bt1.facts, 'lagna', 'D1')
    const day = '1991-03-14'
    expect(Math.abs(labelSec(d9.prevWallMs) - hhmmSec(day, pub['d9PrevWall'] as string))).toBeLessThanOrEqual(tol['D9'] as number)
    expect(Math.abs(labelSec(d9.nextWallMs) - hhmmSec(day, pub['d9NextWall'] as string))).toBeLessThanOrEqual(tol['D9'] as number)
    expect(Math.abs(labelSec(d1.nextWallMs) - hhmmSec(day, (pub['d1NextWall'] as string).slice(0, 5)))).toBeLessThanOrEqual(tol['D1'] as number)
    expect([d9.value, d1.value]).toEqual([pub['d9'], pub['d1']])
    // the change walls are the chart's own clock: IST, birthWallMs + atMs
    for (const ch of d9.changes ?? []) expect(isoWall(ch.wallMs)).toBe(isoWall(Date.UTC(1991, 2, 14, 6, 22) + ch.atMs))
  })

  it('BT2-T-01: the D60 and D3 names at the Pune birth\'s changes, under the defaults, phaladeepika and jagannatha', () => {
    const v = irbtVector('BT2-T-01', tested)
    const input = v.input as ChartInput
    for (const variant of v['variants'] as { settings: Record<string, unknown>; expected: Rec[] }[]) {
      const settings = settingsOf({ ...v.settings, ...variant.settings })
      const bt1 = sensitivityWindow({ input, settings, windowSec: v['windowSec'] as number })
      for (const e of variant.expected) {
        const f = factIn(bt1.facts, 'lagna', e['varga'] as string)
        const at = `${JSON.stringify(variant.settings)} ${label(f)}`
        const list = f.changes ?? []
        if ('changeCount' in e) expect(list.length, at).toBe(e['changeCount'])
        if ('changes' in e) expect(changeRows(list, e['changes'] as unknown[][]), at).toEqual(e['changes'])
        for (const row of (e['changesInclude'] as unknown[][] | undefined) ?? []) {
          const x = list.find((c) => c.atMs === row[0])
          expect(x === undefined ? undefined : changeRows([x], [row])[0], `${at} at ${String(row[0])}`).toEqual(row)
        }
        if (e['partAbsent'] === true) {
          expect(list.length, at).toBeGreaterThan(0)
          for (const c of list) expect(c.part, `${at} at ${c.atMs}`).toBeUndefined()
        }
      }
    }
  })
})

describe('§2.2, §3: the reference chart and 50 seeded charts, every W and U', () => {
  const cases: { id: string; chart: (settings: CalcSettings) => ChartResult }[] = [
    { id: 'reference', chart: (s) => computeChart(REF, s, { sensitivity: true }) },
    ...randomCases(50, 4207, 60).map((c) => ({ id: c.id, chart: (s: CalcSettings) => chartAtInstant(c, s) })),
  ]
  for (const kase of cases) {
    it(`${kase.id}: the windows re-derived, complete and nested; every U's facts and lists related to the chart's`, () => {
      const charts = UNCERTAINTIES.map((u) => kase.chart(settingsOf({ 'core.birthTimeUncertaintySec': u })))
      expect(windowFailures(charts[0] as ChartResult)).toEqual([])
      for (const chart of charts) expect(relationFailures(chart)).toEqual([])
    }, 300_000)
  }

  it('the engine\'s cap is §2.2\'s 64', () => {
    expect(MAX_BT1_CHANGES).toBe(CAP)
  })

  it('the names follow the configured method: phaladeepika, D60 from Aries, D3 jagannatha (absent there)', () => {
    for (const patch of [{ 'vargas.shashtiamsa.natureSource': 'phaladeepika' }, { 'vargas.d60.countFrom': 'aries' }, { 'vargas.d3.method': 'jagannatha' }]) {
      const chart = computeChart(REF, settingsOf({ ...patch, 'core.birthTimeUncertaintySec': 3600 }), { sensitivity: true })
      expect(windowFailures(chart), JSON.stringify(patch)).toEqual([])
    }
  }, 300_000)
})

describe('§2.4 edge cases', () => {
  const APIA = { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 0, tz: 'Pacific/Apia' }

  it('the vāra across Samoa\'s skipped Friday (Apia 2011-12-31 08:00, +14:00): Thursday → Saturday inside ±2 h', () => {
    const chart = computeChart({ name: 'Apia 2011', dateTime: { year: 2011, month: 12, day: 31, hour: 8, minute: 0, second: 0 }, place: APIA, timeMode: 'zone' }, settingsOf({ 'core.birthTimeUncertaintySec': 21600 }), { sensitivity: true })
    const vara = factIn(sensitivityWindowOf(chart, 7200).facts, 'vara', null)
    expect(vara.changes?.map(({ from, to }) => [from, to])).toEqual([[4, 6]])
    expect(vara.changes?.[0]?.atMs).toBe(vara.prevMs)
    expect(windowFailures(chart)).toEqual([])
    expect(relationFailures(chart)).toEqual([])
  }, 300_000)

  it('polar (Tromsø, E12-X-W01 and an equinox birth): no lagna fact; the Moon facts, and the vāra iff the day has one', () => {
    const tromso = { name: 'Tromsø', lat: 69.6496, lon: 18.956, elevation: 0, tz: 'Europe/Oslo' }
    // 2024-06-01 lies in the midnight sun (no sunrise, so no vāra, AC §1.4.1); 2024-03-20 has a sunrise
    for (const [month, day, facts] of [
      [6, 1, ['moonSign', 'moonNakshatra', 'moonPada']],
      [3, 20, ['moonSign', 'moonNakshatra', 'moonPada', 'vara']],
    ] as const) {
      const chart = computeChart(
        { name: 'Tromsø', dateTime: { year: 2024, month, day, hour: 12, minute: 0, second: 0 }, place: tromso, timeMode: 'zone' },
        settingsOf({ 'core.birthTimeUncertaintySec': 3600 }),
        { sensitivity: true },
      )
      expect(sensitivityOf(chart).lagnaComputed).toBe(false)
      expect(sensitivityWindowOf(chart, 7200).facts.map((f) => f.fact)).toEqual(facts)
      expect(windowFailures(chart)).toEqual([])
      expect(relationFailures(chart)).toEqual([])
    }
  }, 300_000)

  it('a birth on a boundary: the change at k = 0 is listed (0 > −W)', () => {
    const chart = computeChart(REF, settingsOf({ 'core.birthTimeUncertaintySec': 300 }), { sensitivity: true })
    const d9 = factIn(sensitivityOf(chart).facts, 'lagna', 'D9')
    // re-centre a chart of the same place at the D9 edge before the birth: the change falls at k = 0 there
    const prev = d9.prevMs as number
    const edge = chartAtInstant({ id: 'edge', jd_ut: jdAt(chart.time.jdUt, prev), lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5 }, chart.settings)
    const f = factIn(sensitivityWindowOf(edge, 300).facts, 'lagna', 'D9')
    expect(f.prevMs).toBe(0)
    expect(f.changes?.[0]?.atMs).toBe(0)
  }, 300_000)
})

describe('§2.1 refusals and cancellation', () => {
  const settings = settingsOf({})
  it('an unknown birth time is INVALID_INPUT', () => {
    const run = (): unknown => sensitivityWindow({ input: { ...REF, timeKnown: false }, settings, windowSec: 600 })
    expect(run).toThrow(TimeError)
    expect(run).toThrow('sensitivityWindow: the birth time is unknown')
  })
  it('a windowSec that is not an integer from 1 to 7200 is INVALID_INPUT', () => {
    for (const windowSec of [0, -1, 7201, 1.5, Number.NaN]) {
      const run = (): unknown => sensitivityWindow({ input: REF, settings, windowSec })
      expect(run, String(windowSec)).toThrow(TimeError)
      expect(run, String(windowSec)).toThrow('sensitivityWindow: windowSec must be an integer from 1 to 7200')
    }
    expect(sensitivityWindow({ input: REF, settings, windowSec: 1 }).windowSec).toBe(1)
    expect(sensitivityWindow({ input: REF, settings, windowSec: 7200 }).windowSec).toBe(7200)
  })
  it('an aborted signal throws CANCELLED', () => {
    const run = (): unknown => sensitivityWindow({ input: REF, settings, windowSec: 600 }, { signal: { aborted: true } })
    expect(run).toThrow(TransitError)
    expect(run).toThrow('The sensitivity window was cancelled')
    try {
      run()
    } catch (e) {
      expect((e as TransitError).code).toBe('CANCELLED')
    }
  })
  /** A signal that counts its reads and turns aborted at read `abortAt` (never when 0). */
  const countingSignal = (abortAt: number): { readonly aborted: boolean; reads: number } => ({
    reads: 0,
    get aborted() {
      this.reads += 1
      return this.reads === abortAt
    },
  })
  it('the signal is checked before each fact: read once per fact; aborted at its third read, CANCELLED after three', () => {
    const never = countingSignal(0)
    const out = sensitivityWindow({ input: REF, settings, windowSec: 600 }, { signal: never })
    expect(out.facts.length).toBeGreaterThan(3)
    expect(never.reads).toBe(out.facts.length)
    const third = countingSignal(3)
    let code: string | undefined
    try {
      sensitivityWindow({ input: REF, settings, windowSec: 600 }, { signal: third })
    } catch (e) {
      code = e instanceof TransitError ? e.code : String(e)
    }
    expect(code).toBe('CANCELLED')
    expect(third.reads).toBe(3)
  })
})

it('every BT1 and BT2 vector of IR-BT.json was asserted', () => {
  expect([...tested].sort()).toEqual([...irbtIds('BT1-'), ...irbtIds('BT2-')].sort())
})
