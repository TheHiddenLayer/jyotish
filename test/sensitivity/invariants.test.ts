/**
 * astro-core §1.4.12: INV-059, the status rule, containment, PF acceptance, the synthetic edges and the full rotation.
 * Every expected value comes from the classification `c` evaluated directly (test/sensitivity/helpers.ts) or from the
 * spec's own tables (vargas §1.3 sign-change edge counts); none comes from src/engine/sensitivity.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartResult, SensitivityFact, SensitivityResult, VargaKey } from '@shared/types'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS } from '@shared/types'
import { computeChart, type InstantCase } from '@engine/index'
import { lagnaTrackSet } from '@engine/sensitivity'
import {
  chartAtInstant,
  directC,
  factFailures,
  factOf,
  geoOf,
  initEphe,
  jdAt,
  randomCases,
  sensitivityOf,
  settingsOf,
  type DirectC,
} from './helpers'

beforeAll(initEphe)

const CASES = randomCases(200, 0xe12)
/** The default sample chart's instant (Delhi 2000-01-01 17:30 IST) as a dump-runner case. */
const DELHI: InstantCase = { id: 'delhi', jd_ut: 2451545.0, lat: 28.6139, lon: 77.209, alt: 216, tz_offset_hours: 5.5 }

/** §1.4.8 re-derived from the facts by the table's rules (the test's own reading of the spec). */
function expectedWarnings(s: SensitivityResult, uMs: number): Record<string, unknown>[] {
  const margin = (f: SensitivityFact): { marginMs: number; side: string } => {
    const before = f.prevMs !== null && f.prevMs > -uMs ? -f.prevMs : null
    const after = f.nextMs !== null && f.nextMs <= uMs ? f.nextMs : null
    if (before !== null && (after === null || before <= after)) return { marginMs: before, side: 'before' }
    if (after === null) throw new Error(`${f.fact} ${f.varga ?? ''}: not stable without an in-window edge`)
    return { marginMs: after, side: 'after' }
  }
  const get = (fact: SensitivityFact['fact'], varga: VargaKey | null = null): SensitivityFact | undefined =>
    s.facts.find((f) => f.fact === fact && f.varga === varga)
  const moving = (f: SensitivityFact | undefined): f is SensitivityFact => f !== undefined && f.status !== 'stable'
  const out: Record<string, unknown>[] = []
  if (!s.lagnaComputed) out.push({ code: 'SENSITIVITY_LAGNA_POLAR' })
  const d1 = get('lagna', 'D1')
  if (moving(d1)) out.push({ code: 'BOUNDARY_SIGN', fact: 'lagna', varga: 'D1', ...margin(d1) })
  const vs = [get('lagna', 'D9'), get('lagna', 'D10')].filter(moving)
  if (vs.length > 0) {
    let best = vs[0] as SensitivityFact
    for (const f of vs) if (margin(f).marginMs < margin(best).marginMs) best = f
    out.push({ code: 'VARGA_LAGNA_UNSTABLE', fact: 'lagna', varga: best.varga, vargas: vs.map((f) => f.varga).join(','), ...margin(best) })
  }
  const sign = get('moonSign')
  const nak = get('moonNakshatra')
  const pada = get('moonPada')
  if (moving(sign)) out.push({ code: 'BOUNDARY_SIGN', fact: 'moonSign', varga: null, ...margin(sign) })
  if (moving(nak)) out.push({ code: 'BOUNDARY_NAKSHATRA', fact: 'moonNakshatra', varga: null, ...margin(nak) })
  if (moving(pada) && !moving(sign) && !moving(nak)) out.push({ code: 'BOUNDARY_PADA', fact: 'moonPada', varga: null, ...margin(pada) })
  const vara = get('vara')
  if (moving(vara)) out.push({ code: 'BOUNDARY_VARA', fact: 'vara', varga: null, ...margin(vara) })
  return out
}

/** The chart's §1.4.8 warnings, reduced to code + data. */
function actualWarnings(chart: ChartResult): Record<string, unknown>[] {
  return chart.warnings.filter((w) => w.source === 'astro-core §1.4.8').map((w) => ({ code: w.code, ...w.data }))
}

/** §1.4.1: the facts, in order, with the chart's own values. */
function valueFailures(chart: ChartResult, s: SensitivityResult): string[] {
  const want: [SensitivityFact['fact'], VargaKey | null, number][] = []
  if (s.lagnaComputed) {
    for (const k of [...SHODASHAVARGA_KEYS, ...EXTRA_VARGA_KEYS]) {
      const v = chart.vargas.charts[k]
      if (v !== undefined) want.push(['lagna', k, v.lagnaSign])
    }
  }
  const mo = chart.bodies.Mo
  want.push(['moonSign', null, mo.sign], ['moonNakshatra', null, mo.nakshatra.index], ['moonPada', null, mo.nakshatra.padaIndex])
  if (chart.panchanga.vara !== null) want.push(['vara', null, chart.panchanga.vara.index])
  const got = s.facts.map((f): [string, string | null, number] => [f.fact, f.varga, f.value])
  const bad: string[] = []
  if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`facts ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`)
  if (s.lagnaComputed && factOf(s, 'lagna', 'D1').value !== chart.lagna.sign) bad.push('D1 value ≠ lagna.sign')
  return bad
}

describe('§1.4.12 on 200 random charts (|lat| ≤ 60°, 1950–2050)', () => {
  for (const uSec of [0, 300, 3600]) {
    it(`U = ${uSec} s: INV-059, status, values, containment, warnings${uSec === 300 ? ', PF acceptance' : ''}`, () => {
      const settings = settingsOf({ 'core.birthTimeUncertaintySec': uSec })
      const uMs = 1000 * uSec
      const failures: string[] = []
      const statuses = new Map<string, number>()
      let pfYes = 0
      for (const cs of CASES) {
        const chart = chartAtInstant(cs, settings)
        const s = sensitivityOf(chart)
        const tag = (m: string): string => `${cs.id}: ${m}`
        if (s.uncertaintySec !== uSec || s.uncertaintySource !== 'settings' || !s.lagnaComputed) failures.push(tag('header'))
        failures.push(...valueFailures(chart, s).map(tag))
        for (const f of s.facts) {
          failures.push(...factFailures(f, directC(chart, settings, f), uMs).map(tag))
          statuses.set(f.status, (statuses.get(f.status) ?? 0) + 1)
        }
        // Containment (vargas §1.3): the D9 interval lies inside the D1 interval; a null edge is unbounded.
        const d1 = factOf(s, 'lagna', 'D1')
        const d9 = factOf(s, 'lagna', 'D9')
        const lo = d1.prevMs === null || (d9.prevMs !== null && d9.prevMs >= d1.prevMs)
        const hi = d1.nextMs === null || (d9.nextMs !== null && d9.nextMs <= d1.nextMs)
        if (!lo || !hi) failures.push(tag(`D9 [${String(d9.prevMs)}, ${String(d9.nextMs)}) ⊄ D1 [${String(d1.prevMs)}, ${String(d1.nextMs)})`))
        // §1.4.8 warnings, re-derived from the facts.
        const want = expectedWarnings(s, uMs)
        const got = actualWarnings(chart)
        if (JSON.stringify(got) !== JSON.stringify(want)) failures.push(tag(`warnings ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`))
        // PF acceptance at U = 300 s: BOUNDARY_SIGN D1 iff c_D1(±300000) ≠ v0, sampled independently.
        if (uSec === 300) {
          const c = directC(chart, settings, d1)
          const expectSign = c(-300000) !== d1.value || c(300000) !== d1.value
          const hasSign = got.some((w) => w['code'] === 'BOUNDARY_SIGN' && w['varga'] === 'D1')
          if (expectSign) pfYes++
          if (expectSign !== hasSign) failures.push(tag(`PF acceptance: expected BOUNDARY_SIGN D1 ${String(expectSign)}`))
        }
      }
      expect(failures).toEqual([])
      if (uSec === 0) expect([...statuses.keys()]).toEqual(['stable'])
      else for (const st of ['stable', 'unstable', 'belowResolution']) expect(statuses.get(st) ?? 0).toBeGreaterThan(0)
      if (uSec === 300) {
        expect(pfYes).toBeGreaterThan(0)
        expect(pfYes).toBeLessThan(CASES.length)
      }
    }, 600_000)
  }
})

/** The first k > from with c(k) ≠ c(from): a coarse scan, then bisection on the integer grid. */
function edgeAfter(c: DirectC, from: number, step: number, limit: number): number {
  const v = c(from)
  let lo = from
  let hi = from + step
  while (c(hi) === v) {
    lo = hi
    hi += step
    if (hi > limit) throw new Error('no edge within the limit')
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (c(mid) === v) lo = mid
    else hi = mid
  }
  return hi
}

/** The first instant of the run of c(0) that contains 0 (prevMs by the §1.4.3 definition), by scan and bisection. */
function runStart(c: DirectC, step: number, limit: number): number {
  const v = c(0)
  let hi = 0
  let lo = -step
  while (c(lo) === v) {
    hi = lo
    lo -= step
    if (lo < -limit) throw new Error('no edge within the limit')
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (c(mid) === v) hi = mid
    else lo = mid
  }
  return hi
}

describe('§1.4.12 PF E12: Delhi 2000-01-01 17:30 (the sample chart) reproduces D9 +90 s and D60 +50 s within 10 s', () => {
  it('D9 and D60 nextMs inside PF\'s bands, equal to the independent check (E12-I-09), and each a c edge', () => {
    // src/renderer/src/model/sample.ts: New Delhi 28.6139 N 77.2090 E, 2000-01-01 17:30 IST (12:00 UTC).
    const chart = computeChart(
      {
        name: 'Delhi 2000 (sample)',
        dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
        place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
        offsetChoice: null,
      },
      settingsOf({}),
    )
    const s = sensitivityOf(chart)
    const settings = settingsOf({})
    for (const [varga, pf, independentMs] of [
      ['D9', 90_000, 88_889],
      ['D60', 50_000, 43_610],
    ] as const) {
      const f = factOf(s, 'lagna', varga)
      if (f.nextMs === null) throw new Error(`${varga}: no next edge`)
      // PF E12 "Oracle and tests": "Delhi 2000-01-01 17:30 reproduces D60 +50 s and D9 +90 s within 10 s".
      expect(f.nextMs, `${varga} PF band`).toBeGreaterThanOrEqual(pf - 10_000)
      expect(f.nextMs, `${varga} PF band`).toBeLessThanOrEqual(pf + 10_000)
      // E12-I-09: an independent pyswisseph bisection from the chart's own instant (UT1 = UTC + 0.3551 s) puts the
      // crossings at +88.8886 s and +43.6092 s, so the first grid instants of the new sign are these.
      expect(f.nextMs, `${varga} independent`).toBe(independentMs)
      expect(factFailures(f, directC(chart, settings, f), 1000 * s.uncertaintySec), `${varga} INV-059`).toEqual([])
    }
  })
})

describe('§1.4.12 synthetic edges (located by bisection on c, on the birth’s own grid)', () => {
  const settings = settingsOf({})
  const facts: Pick<SensitivityFact, 'fact' | 'varga'>[] = [
    { fact: 'lagna', varga: 'D1' },
    { fact: 'lagna', varga: 'D9' },
    { fact: 'moonNakshatra', varga: null },
    { fact: 'moonPada', varga: null },
  ]
  for (const fact of facts) {
    const label = `${fact.fact}${fact.varga === null ? '' : ` ${fact.varga}`}`
    const horizon = fact.fact === 'lagna' ? 21_600_000 : 129_600_000
    const coarse = fact.fact === 'lagna' ? 30_000 : 600_000
    /** A birth whose own grid puts the edge exactly `target` ms from it (target > 0: next edge; ≤ 0: prev edge). */
    const birthAt = (target: number): ChartResult => {
      const base = chartAtInstant(DELHI, settings)
      const edge = edgeAfter(directC(base, settings, fact), 0, coarse, horizon)
      let jd = jdAt(base.time.jdUt, edge - Math.max(target, 0) + Math.max(-target, 0))
      for (let i = 0; i < 10; i++) {
        const chart = chartAtInstant({ ...DELHI, jd_ut: jd }, settings)
        const c = directC(chart, settings, fact)
        const found = target > 0 ? edgeAfter(c, 0, 1000, horizon) : runStart(c, 1000, horizon)
        if (found === target) return chart
        jd = jdAt(jd, found - target)
      }
      throw new Error('the birth did not settle on the grid')
    }
    for (const d of [30_000, 1_000, 1]) {
      it(`${label}: a birth ${d} ms before an edge has nextMs = ${d}`, () => {
        const f = factOf(sensitivityOf(birthAt(d)), fact.fact, fact.varga)
        expect(f.nextMs).toBe(d)
      })
    }
    for (const d of [30_000, 1, 0]) {
      it(`${label}: a birth ${d} ms after an edge has prevMs = ${d === 0 ? 0 : -d}`, () => {
        const f = factOf(sensitivityOf(birthAt(-d)), fact.fact, fact.varga)
        expect(f.prevMs).toBe(d === 0 ? 0 : -d) // +0: an integer, never −0
      })
    }
  }
})

describe('§1.4.12 full rotation (vargas §1.3 sign-change edges)', () => {
  // vargas §1.3 table, "Sign-change edges" column (COMPUTED in the spec from the rules, not by this repository).
  const EDGES: [VargaKey, number][] = [
    ['D1', 12],
    ['D2', 12],
    ['D9', 108],
    ['D10', 114],
    ['D24', 282],
    ['D60', 720],
  ]
  const ROTATION_MS = 86_164_000
  it('chained forward searches over 86 164 s count every sign-change edge once, each a c edge (INV-059)', () => {
    const settings: CalcSettings = settingsOf({})
    // A birth more than 1 s from every edge of the six vargas (checked on c; else move it by 7 s).
    let chart = chartAtInstant(DELHI, settings)
    for (let tries = 0; ; tries++) {
      const clear = EDGES.every(([v]) => {
        const c = directC(chart, settings, { fact: 'lagna', varga: v })
        return c(-1000) === c(0) && c(1000) === c(0)
      })
      if (clear) break
      if (tries > 50) throw new Error('no clear birth')
      chart = chartAtInstant({ ...DELHI, jd_ut: jdAt(chart.time.jdUt, 7000) }, settings)
    }
    const base = { jdUt: chart.time.jdUt, geo: geoOf(chart), settings }
    const { tracks } = lagnaTrackSet(
      base,
      EDGES.map(([v]) => v),
    )
    for (const [v, expected] of EDGES) {
      const track = tracks.get(v)
      if (track === undefined) throw new Error(v)
      const c = directC(chart, settings, { fact: 'lagna', varga: v })
      const bad: string[] = []
      let k = 0
      let n = 0
      for (;;) {
        const kMax = Math.min(k + 21_600_000, ROTATION_MS)
        const next = track.next(k, kMax)
        if (next === null) {
          if (kMax !== ROTATION_MS) bad.push(`no ${v} change within 6 h after ${k}`)
          break
        }
        if (c(next - 1) !== c(k) || c(next) === c(k)) bad.push(`${v} edge ${next} is not a c edge`)
        n++
        k = next
      }
      expect(bad).toEqual([])
      expect(n, v).toBe(expected)
    }
  }, 120_000)
})

describe('§1.4.12 cap (MAX_WINDOW_CHANGES = 16)', () => {
  it('at U = 3600 s the D60 changes are null and the D1 changes are listed', () => {
    const settings = settingsOf({ 'core.birthTimeUncertaintySec': 3600 })
    const chart = chartAtInstant(DELHI, settings)
    const s = sensitivityOf(chart)
    const d60 = factOf(s, 'lagna', 'D60')
    const d1 = factOf(s, 'lagna', 'D1')
    expect(d60.changes).toBeNull()
    expect(d60.status).not.toBe('stable')
    expect(Array.isArray(d1.changes)).toBe(true)
    for (const f of [d60, d1]) expect(factFailures(f, directC(chart, settings, f), 3_600_000)).toEqual([])
  })
})

describe('§1.4.6 polar vāra: a day without a next sunrise ends one day after its sunrise; from / to may be null', () => {
  // Tromsø (69.65° N): the last sunrise before the midnight sun (May 2024) and the first after it (July 2024). Found
  // with U = 6 h; every edge is checked on vedicDayAt itself.
  const settings = settingsOf({ 'core.birthTimeUncertaintySec': 21600 })
  const tromso = (month: number, day: number, hour: number): ChartResult =>
    computeChart(
      {
        name: 'Tromsø',
        dateTime: { year: 2024, month, day, hour, minute: 0, second: 0 },
        place: { name: 'Tromsø', lat: 69.6496, lon: 18.956, elevation: 0, tz: 'Europe/Oslo' },
        timeMode: 'zone',
      },
      settings,
    )
  for (const [month, day, hour, side] of [
    [5, 21, 22, 'to'],
    [7, 22, 4, 'from'],
  ] as const) {
    it(`2024-${month}-${day} ${hour}:00: the vāra change ${side === 'to' ? 'into' : 'out of'} the sunless stretch`, () => {
      const chart = tromso(month, day, hour)
      const s = sensitivityOf(chart)
      expect(s.lagnaComputed).toBe(false)
      const vara = factOf(s, 'vara')
      expect(vara.changes?.some((c) => c[side] === null)).toBe(true)
      for (const f of s.facts) expect(factFailures(f, directC(chart, settings, f), 21_600_000), f.fact).toEqual([])
      expect(chart.warnings.filter((w) => w.code === 'BOUNDARY_VARA')).toHaveLength(1)
    })
  }
})
