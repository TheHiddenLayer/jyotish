/**
 * IR-OV §9 items 2–5, 7 and 9 (docs/spec/redesign/IR-OV.md) on 317 charts: 300 known-time charts at seeded random
 * instants over the app's date range (1800-02-01 to 2399-11-30) and places (latitudes −60° to 66°), the reference,
 * second and polar states (§8.2), and the fourteen charts of §8.1 and §8.3 on their own longitudes (OV-P-*, OV-D-06,
 * OV-T-*), as the oracle's tests take them.
 *
 * - P-1 rows (§2.2): twelve rows and their identities: the house of each sign counted from the Lagna, and on a
 *   computed chart the chart's own whole-sign houses.
 * - P-2 cycles (§3.2–§3.4): paths, terminals, basins and exchanges as the map f defines them.
 * - P-3 rotation: the record counted from the Moon is the Lagna record with its houses renumbered.
 * - P-4 exchanges = yoga items: the exchanges name exactly the chart's `parivartana.*` items (the chart's `yogas`, or
 *   the shipped yoga evaluator on a placed chart).
 * - P-6 trial chart (IC §10): the record of the trial chart's own signs.
 * - Settings (§4.3, §9 item 9): the true node, which the oracle does not compute, moves the record with the chart's
 *   own node signs.
 *
 * The lords are IR-OV §1's table, read from the spec's text (helpers.ts `SPEC_LORD`); nothing is read from the
 * engine's tables.
 */
import { describe, expect, it } from 'vitest'
import type { BhaveshaResult, ChartResult, PlanetId, SignIndex } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS } from '@engine/index'
import { bhaveshaFrom, chartYogaKeys } from '@engine/bhavesha'
import { yogasOf } from '../yogas/helpers'
import { bhaveshaOf, FIXTURE, placedBodies, RANDOM_JD_SPAN, randomCharts, SPEC_LORD, stateInput } from './helpers'

const SEVEN: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
const mod12 = (x: number): number => ((x % 12) + 12) % 12

/** One chart of the properties: its Lagna sign, bodies, records under both references and its parivartana items. */
interface Subject {
  label: string
  lagnaSign: SignIndex
  bodies: Readonly<Record<PlanetId, { sign: SignIndex; lon: number }>>
  lagna: BhaveshaResult
  moon: BhaveshaResult
  parivartana: string[]
  /** The computed chart, whose own whole-sign houses P-1 also compares; absent for a placed chart. */
  chart?: ChartResult
}

function computedSubject(c: ChartResult): Subject {
  if (c.yogas === undefined) throw new Error(`${c.input.name}: the chart has no yogas`)
  return {
    label: c.input.name,
    lagnaSign: c.lagna.sign,
    bodies: c.bodies,
    lagna: bhaveshaOf(c, c.input.name),
    moon: bhaveshaFrom('moon', c.bodies.Mo.sign, c.bodies, chartYogaKeys(c)),
    parivartana: c.yogas.yogas.filter((y) => y.id.startsWith('parivartana.')).map((y) => y.key),
    chart: c,
  }
}

/** A §8.1 or §8.3 chart on its own longitudes, with the shipped yoga evaluator's items (test/yogas/helpers.ts). */
function placedSubject(id: string, lagna: number, lon: Record<PlanetId, number>): Subject {
  const bodies = placedBodies(lon)
  const yogas = yogasOf({ lagna, lon })
  const keys = new Set(yogas.yogas.map((y) => y.key))
  const lagnaSign = Math.floor(lagna / 30)
  return {
    label: id,
    lagnaSign,
    bodies,
    lagna: bhaveshaFrom('lagna', lagnaSign, bodies, keys),
    moon: bhaveshaFrom('moon', bodies.Mo.sign, bodies, keys),
    parivartana: yogas.yogas.filter((y) => y.id.startsWith('parivartana.')).map((y) => y.key),
  }
}

const STATE_CHARTS = (['reference', 'secondChart', 'polar'] as const).map((k) => computeChart(stateInput(k), DEFAULT_CALC_SETTINGS, { sensitivity: false }))
const PLACED = FIXTURE.vectors.filter((v) => v.provenance !== 'derived' || v.id === 'OV-D-06')
const RANDOM = randomCharts(300, 0x0b1a)
const SUBJECTS: Subject[] = [
  ...RANDOM.map(computedSubject),
  ...STATE_CHARTS.map(computedSubject),
  ...PLACED.map((v) => {
    if (v.input === undefined) throw new Error(`${v.id}: no longitudes`)
    return placedSubject(v.id, v.input.lagna, v.input.lon)
  }),
]

/** P-1: the rows of a 'lagna' record (§2.2, §2.4); on a computed chart, also against its whole-sign houses. */
function expectRows(s: Subject, r: BhaveshaResult, label: string): void {
  expect(r.reference, label).toBe('lagna')
  expect(r.houses.map((x) => x.h), label).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  const houseOf = (p: PlanetId): number => mod12(s.bodies[p].sign - s.lagnaSign) + 1
  const seen: PlanetId[] = []
  for (const x of r.houses) {
    const at = `${label} h${x.h}`
    expect(x.sign, at).toBe(mod12(s.lagnaSign + x.h - 1))
    expect(x.lord, at).toBe(SPEC_LORD[x.sign])
    expect(SEVEN, at).toContain(x.lord)
    expect(x.lordHouse, at).toBe(houseOf(x.lord))
    expect(x.countFromHouse, at).toBe(mod12(x.lordHouse - x.h) + 1)
    expect(x.ownHouse, at).toBe(x.lordHouse === x.h)
    expect(x.ownHouse, at).toBe(x.countFromHouse === 1)
    expect(x.dusthanaFrom, at).toBe([6, 8, 12].includes(x.countFromHouse) ? x.countFromHouse : null)
    const inHouse = PLANET_IDS.filter((p) => houseOf(p) === x.h)
    const ordered = [...inHouse].sort((p, q) => s.bodies[p].lon - s.bodies[q].lon || PLANET_IDS.indexOf(p) - PLANET_IDS.indexOf(q))
    expect(x.occupants, at).toEqual(ordered)
    if (s.chart !== undefined) {
      const c = s.chart
      expect(x.sign, at).toBe(c.houses.wholeSign.cuspSigns[x.h - 1])
      expect(x.lordHouse, at).toBe(c.houses.houseOf[x.lord])
      expect([...x.occupants].sort(), at).toEqual(PLANET_IDS.filter((p) => c.houses.houseOf[p] === x.h).sort())
    }
    seen.push(...x.occupants)
  }
  expect([...seen].sort(), label).toEqual([...PLANET_IDS].sort())
}

/** P-2: the §3.2–§3.4 properties of one record. */
function expectCycles(r: BhaveshaResult, label: string): void {
  const f = (h: number): number => (r.houses[h - 1] as BhaveshaResult['houses'][number]).lordHouse
  const { terminals, terminalOf, paths } = r.cycles
  expect(terminals.length, label).toBeGreaterThanOrEqual(1)
  expect(terminals.map((t) => t.members[0]), label).toEqual(terminals.map((t) => t.members[0]).sort((a, b) => (a as number) - (b as number)))
  expect(terminals.flatMap((t) => t.basin).sort((a, b) => a - b), `${label} basins partition 1..12`).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  terminals.forEach((t, i) => {
    const at = `${label} terminal ${i}`
    expect(t.members.length, at).toBeGreaterThanOrEqual(1)
    expect(t.members.length, at).toBeLessThanOrEqual(7)
    expect(t.members[0], at).toBe(Math.min(...t.members))
    expect(new Set(t.members).size, at).toBe(t.members.length)
    t.members.forEach((m, j) => expect(f(m), `${at} member ${m}`).toBe(t.members[(j + 1) % t.members.length]))
    expect(t.kind, at).toBe(t.members.length === 1 ? 'own' : t.members.length === 2 ? 'exchange' : 'cycle')
    expect(t.basin, at).toEqual([...t.basin].sort((a, b) => a - b))
    for (const m of t.members) expect(t.basin, at).toContain(m)
    for (const h of t.basin) expect(terminalOf[h - 1], `${at} basin ${h}`).toBe(i)
  })
  expect(terminalOf, label).toHaveLength(12)
  expect(paths, label).toHaveLength(12)
  paths.forEach((p, i) => {
    const h = i + 1
    const at = `${label} path ${h}`
    expect(p[0], at).toBe(h)
    for (let k = 1; k < p.length; k++) expect(p[k], at).toBe(f(p[k - 1] as number))
    const last = p[p.length - 1] as number
    expect(new Set(p.slice(0, -1)).size, at).toBe(p.length - 1)
    expect(p.slice(0, -1), at).toContain(last)
    expect(p.length - 1, at).toBeGreaterThanOrEqual(1)
    expect(p.length - 1, at).toBeLessThanOrEqual(12)
    expect(terminals[terminalOf[i] as number]?.members, at).toContain(last)
  })
  for (const x of r.houses) expect(x.ownHouse, `${label} ownHouse ${x.h}`).toBe(terminals.some((t) => t.kind === 'own' && t.members[0] === x.h))
  const ex = terminals.filter((t) => t.kind === 'exchange')
  expect(r.exchanges.map((e) => [e.a, e.b]), label).toEqual(ex.map((t) => t.members))
  for (const e of r.exchanges) expect(e.a, label).toBeLessThan(e.b)
}

/** P-3: the 'moon' record is the 'lagna' record with house h renumbered ((h − 1 − δ) mod 12) + 1, re-sorted. */
function expectRotation(s: Subject, lagna: BhaveshaResult, moon: BhaveshaResult, label: string): void {
  const delta = mod12(s.bodies.Mo.sign - s.lagnaSign)
  const rot = (h: number): number => mod12(h - 1 - delta) + 1
  expect(moon.reference, label).toBe('moon')
  for (const x of lagna.houses) {
    const y = moon.houses[rot(x.h) - 1]
    expect(y, label).toEqual({ ...x, h: rot(x.h), lordHouse: rot(x.lordHouse) })
    expect(moon.cycles.paths[rot(x.h) - 1], `${label} path ${x.h}`).toEqual(lagna.cycles.paths[x.h - 1]?.map(rot))
  }
  const restart = (m: number[]): number[] => {
    const i = m.indexOf(Math.min(...m))
    return [...m.slice(i), ...m.slice(0, i)]
  }
  const terminals = lagna.cycles.terminals
    .map((t) => ({ members: restart(t.members.map(rot)), kind: t.kind, basin: t.basin.map(rot).sort((a, b) => a - b) }))
    .sort((a, b) => (a.members[0] as number) - (b.members[0] as number))
  expect(moon.cycles.terminals, label).toEqual(terminals)
  expect(moon.cycles.terminalOf, label).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => terminals.findIndex((t) => t.basin.includes(h))))
  const exchanges = lagna.exchanges
    .map((e) => ({ a: Math.min(rot(e.a), rot(e.b)), b: Math.max(rot(e.a), rot(e.b)), yogaKey: e.yogaKey }))
    .sort((a, b) => a.a - b.a)
  expect(moon.exchanges, label).toEqual(exchanges)
}

/** P-4: the exchanges' yoga keys equal, as a set, the keys of the chart's parivartana items; never null. */
function expectExchangeItems(s: Subject, r: BhaveshaResult, label: string): void {
  for (const e of r.exchanges) expect(e.yogaKey, label).not.toBeNull()
  expect(r.exchanges.map((e) => e.yogaKey).sort(), label).toEqual([...s.parivartana].sort())
}

describe('ChartResult.bhavesha on 317 charts: 300 random, the instrument states, the §8.1 and §8.3 charts (IR-OV §9)', () => {
  it('takes the chart set §9 item 2 names', () => {
    expect(SUBJECTS).toHaveLength(317)
    expect(PLACED.map((v) => v.id).sort()).toEqual([...FIXTURE.vectors.filter((v) => /^OV-(P|T)-/.test(v.id)).map((v) => v.id), 'OV-D-06'].sort())
    expect(PLACED).toHaveLength(14)
  })

  it('draws the 300 random instants over the dates the app accepts, 1800-02-01 to 2399-11-30, not a part of them', () => {
    // §9 item 2: "instants over the ephemeris range"; a 1900–2100 draw has no chart in the first or last century
    const years = RANDOM.map((c) => (c.time.jdUt - RANDOM_JD_SPAN.start) / 365.2425)
    const span = (RANDOM_JD_SPAN.end - RANDOM_JD_SPAN.start) / 365.2425
    expect(RANDOM).toHaveLength(300)
    for (const y of years) expect(y >= 0 && y < span).toBe(true)
    expect(Math.min(...years)).toBeLessThan(30)
    expect(Math.max(...years)).toBeGreaterThan(span - 30)
    expect(years.filter((y) => y < 100).length).toBeGreaterThan(20)
    expect(years.filter((y) => y >= span - 100).length).toBeGreaterThan(20)
  })

  it('the charts reach every kind of terminal and every duḥsthāna count (the properties are not vacuous)', () => {
    const records = SUBJECTS.flatMap((s) => [s.lagna, s.moon])
    const kinds = new Set(records.flatMap((r) => r.cycles.terminals.map((t) => t.kind)))
    expect([...kinds].sort()).toEqual(['cycle', 'exchange', 'own'])
    expect(new Set(records.flatMap((r) => r.houses.map((x) => x.dusthanaFrom)))).toEqual(new Set([null, 6, 8, 12]))
    expect(records.some((r) => r.exchanges.length >= 2)).toBe(true)
    expect(records.some((r) => r.houses.some((x) => x.occupants.length >= 4))).toBe(true)
  })

  it('P-1 rows: twelve rows; sign, lord, lordHouse, counts and occupants as the whole-sign houses give them', () => {
    for (const s of SUBJECTS) expectRows(s, s.lagna, s.label)
  })

  it('P-2 cycles: paths, terminals, basins and exchanges, under both references', () => {
    for (const s of SUBJECTS) {
      expectCycles(s.lagna, `${s.label} lagna`)
      expectCycles(s.moon, `${s.label} moon`)
    }
  })

  it('P-3 rotation: the Moon record is the Lagna record renumbered', () => {
    for (const s of SUBJECTS) expectRotation(s, s.lagna, s.moon, s.label)
  })

  it('P-4 exchanges = yoga items: the parivartana items, under both references; yogaKey never null', () => {
    for (const s of SUBJECTS) {
      expectExchangeItems(s, s.lagna, `${s.label} lagna`)
      expectExchangeItems(s, s.moon, `${s.label} moon`)
    }
  })
})

describe('§2.4: the order of the occupants', () => {
  // OV-T-01's chart (Aries Lagna) with Venus, then Mercury too, moved onto the Sun's longitude in Taurus (house 2)
  const base = { Su: 40.0, Mo: 130.0, Ma: 80.0, Me: 55.0, Ju: 280.0, Ve: 70.0, Sa: 250.0, Ra: 345.0, Ke: 165.0 }

  it('equal longitudes are listed in CANON order, after the smaller and before the larger longitudes', () => {
    const two = bhaveshaFrom('lagna', 0, placedBodies({ ...base, Ve: 40.0 }), new Set())
    expect(two.houses[1]?.occupants).toEqual(['Su', 'Ve', 'Me'])
    const three = bhaveshaFrom('lagna', 0, placedBodies({ ...base, Ve: 40.0, Me: 40.0 }), new Set())
    expect(three.houses[1]?.occupants).toEqual(['Su', 'Me', 'Ve'])
    const below = bhaveshaFrom('lagna', 0, placedBodies({ ...base, Ve: 40.0, Me: 39.5 }), new Set())
    expect(below.houses[1]?.occupants).toEqual(['Me', 'Su', 'Ve'])
  })
})

describe('P-6: the trial chart (IC §10) carries the record of its own signs', () => {
  it.each([-3_600_000, -1, 1, 3_600_000])('trialOffsetMs %d on the reference chart', (ms) => {
    const recorded = STATE_CHARTS[0] as ChartResult
    const trial = computeChart(stateInput('reference'), DEFAULT_CALC_SETTINGS, { sensitivity: false, trialOffsetMs: ms })
    expect(trial.meta.trialOffsetMs).toBe(ms)
    const r = bhaveshaOf(trial, `trial ${ms}`)
    expect(r).toEqual(bhaveshaFrom('lagna', trial.lagna.sign, trial.bodies, chartYogaKeys(trial)))
    expectRows(computedSubject(trial), r, `trial ${ms}`)
    expectCycles(r, `trial ${ms}`)
    // +1 h moves the Lagna from Cancer 19.4° into Leo: the record follows the trial chart, not the recorded one
    if (ms === 3_600_000) {
      expect(trial.lagna.sign).not.toBe(recorded.lagna.sign)
      expect(r.houses[0]?.sign).toBe(trial.lagna.sign)
    }
  })
})

describe('§4.3, §9 item 9: the node type moves the record with the chart (checked on this side only)', () => {
  // Chennai 1988-02-09 12:00 IST: the mean Rāhu is in Pisces (331.39°), the true Rāhu in Aquarius (329.79°) (SWE)
  const input = { ...stateInput('reference'), dateTime: { year: 1988, month: 2, day: 9, hour: 12, minute: 0, second: 0 } }
  const trueNode = { ...DEFAULT_CALC_SETTINGS, core: { ...DEFAULT_CALC_SETTINGS.core, nodes: { ...DEFAULT_CALC_SETTINGS.core.nodes, type: 'true' as const } } }
  const mean = computeChart(input, DEFAULT_CALC_SETTINGS, { sensitivity: false })
  const truth = computeChart(input, trueNode, { sensitivity: false })

  it("each record has P-1's identities against its own chart, and the nodes stand in different houses", () => {
    expect(DEFAULT_CALC_SETTINGS.core.nodes.type).toBe('mean')
    expect([mean.bodies.Ra.sign, truth.bodies.Ra.sign]).toEqual([11, 10])
    expect([mean.bodies.Ke.sign, truth.bodies.Ke.sign]).toEqual([5, 4])
    expect(truth.lagna.sign).toBe(mean.lagna.sign)
    for (const [label, c] of [['mean node', mean], ['true node', truth]] as const) {
      expectRows(computedSubject(c), bhaveshaOf(c, label), label)
      expectCycles(bhaveshaOf(c, label), label)
    }
    const houseOf = (r: BhaveshaResult, p: PlanetId): number | undefined => r.houses.find((x) => x.occupants.includes(p))?.h
    const [m, t] = [bhaveshaOf(mean, 'mean node'), bhaveshaOf(truth, 'true node')]
    expect(houseOf(t, 'Ra')).toBe(mod12((houseOf(m, 'Ra') ?? 0) - 2) + 1)
    expect(houseOf(t, 'Ke')).toBe(mod12((houseOf(m, 'Ke') ?? 0) - 2) + 1)
  })
})
