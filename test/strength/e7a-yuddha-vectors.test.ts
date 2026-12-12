/**
 * Shadbala's Yuddha bala on E7a's published graha-yuddha charts (strength §B3.6 consumes astro-core §7.4). Every
 * chart-kind `E7a-YD-*` vector of test/fixtures/external/E7a.json (conjunction reports with north/south and
 * magnitudes) is computed as a full chart under each of its cases' settings, and the strength unit must:
 * - name exactly the wars, victors, losers and deciding rules of `DignityResult.yuddha`, in the same order;
 * - give the victors and losers the fixture publishes (none of them was produced by this repository's code);
 * - give no Yuddha bala to a pair of `yuddhaExcluded` (combust exclusion, samāgama);
 * - where latitude and brightness name different victors (E7a-YD-5, -6; DISPUTED, astro-core §7.4.11 item 7), keep
 *   the same amount Δ under both rules and swap its sign, so each member's Kala bala moves by exactly 2Δ.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ShadbalaPlanet, StarPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart, initEphemeris } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { EPHE } from './md'

beforeAll(() => initEphemeris(EPHE))

type Rec = Record<string, unknown>
interface YdCase {
  utc?: string
  settings: Record<string, unknown>
  expected: Rec
}
interface YdVector {
  id: string
  input: Rec
  cases?: YdCase[]
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E7a.json'), 'utf8')) as { vectors: YdVector[] }
const CHART_VECTORS = FIXTURE.vectors.filter((v) => v.id.startsWith('E7a-YD-') && v.input['kind'] === 'chart')

/** A fixture settings object with dotted keys ("core.grahaYuddha.victorRule") → CalcSettings. */
function settingsOf(dotted: Record<string, unknown>): CalcSettings {
  const patch: Rec = {}
  for (const [path, value] of Object.entries(dotted)) {
    const keys = path.split('.')
    let o = patch
    for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Rec
    o[keys[keys.length - 1] ?? ''] = value
  }
  return mergeCalcSettings(patch)
}

/** The fixture's UT instant as a chart on the UTC clock at its (irrelevant, geocentric) place. */
function chartInput(v: YdVector, utc: string): ChartInput {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(utc)
  if (m === null) throw new Error(`${v.id}: unreadable utc ${utc}`)
  const [year, month, day, hour, minute, second] = m.slice(1).map(Number) as [number, number, number, number, number, number]
  const place = v.input['place'] as { lat: number; lon: number; elevation: number; tz: string }
  return {
    name: `${v.id} ${utc}`,
    dateTime: { year, month, day, hour, minute, second },
    place: { name: v.id, lat: place.lat, lon: place.lon, elevation: place.elevation, tz: place.tz },
    timeMode: 'zone',
  }
}

function caseUtc(v: YdVector, c: YdCase): string {
  if (c.utc !== undefined) return c.utc
  const u = v.input['utc']
  if (typeof u !== 'string') throw new Error(`${v.id}: case without utc and the vector has several`)
  return u
}

interface War {
  victor: StarPlanetId
  loser: StarPlanetId
  amount: number
  rule: string
}
const samePair = (w: War, a: string, b: string): boolean => (w.victor === a && w.loser === b) || (w.victor === b && w.loser === a)

function run(v: YdVector, c: YdCase): { wars: War[]; sb: Record<string, ShadbalaPlanet>; tag: string; chart: ReturnType<typeof computeChart> } {
  const utc = caseUtc(v, c)
  const chart = computeChart(chartInput(v, utc), settingsOf(c.settings))
  const tag = `${v.id} ${utc} ${JSON.stringify(c.settings)}`
  const sb = chart.strength.shadbala
  if (sb === null) throw new Error(`${tag}: Shadbala null`)
  return { wars: (chart.strength.context?.yuddha ?? []) as War[], sb, tag, chart }
}

describe('strength §B3.6 on the published E7a-YD charts (astro-core §7.4.10)', () => {
  it('the fixture has the chart vectors this test reads', () => {
    expect(CHART_VECTORS.map((v) => v.id)).toEqual(expect.arrayContaining(['E7a-YD-2', 'E7a-YD-3', 'E7a-YD-4', 'E7a-YD-5', 'E7a-YD-6', 'E7a-YD-8']))
  })

  it('every case: Shadbala wars = DignityResult.yuddha, the published victors, no Yuddha bala for excluded pairs', () => {
    let cases = 0
    let published = 0
    for (const v of CHART_VECTORS) {
      for (const c of v.cases ?? []) {
        const { wars, sb, tag, chart } = run(v, c)
        cases++
        // 1. the strength unit names the dignity unit's wars, in its order, with its deciding rule
        expect(
          wars.map((w) => [w.victor, w.loser, w.rule]),
          tag,
        ).toEqual(chart.dignity.yuddha.map((p) => [p.winner, p.loser, p.rule]))
        // 2. the published victors (the fixture's expected lists and pairs)
        const exp = c.expected
        const list = exp['yuddha'] as { winner: string; loser: string; rule?: string }[] | undefined
        if (list !== undefined) {
          expect(wars.map((w) => [w.victor, w.loser]), tag).toEqual(list.map((p) => [p.winner, p.loser]))
          list.forEach((p, i) => {
            if (p.rule !== undefined) expect(wars[i]?.rule, `${tag} #${i}`).toBe(p.rule)
          })
          published++
        }
        for (const [key, val] of Object.entries(exp)) {
          if (!/^pair($|[A-Z])/.test(key) || key === 'pairQualifies') continue
          const p = val as { winner: string; loser: string; rule?: string }
          const w = wars.find((x) => samePair(x, p.winner, p.loser))
          expect(w, `${tag} ${key}`).toBeDefined()
          expect([w?.victor, w?.loser], `${tag} ${key}`).toEqual([p.winner, p.loser])
          if (p.rule !== undefined) expect(w?.rule, `${tag} ${key}`).toBe(p.rule)
          published++
        }
        // 3. excluded pairs carry no Yuddha bala (astro-core §7.4.7)
        const inWar = new Set(wars.flatMap((w) => [w.victor, w.loser]))
        for (const x of chart.dignity.yuddhaExcluded) {
          expect(wars.some((w) => samePair(w, x.a, x.b)), `${tag} excluded ${x.a}-${x.b}`).toBe(false)
          for (const p of [x.a, x.b]) if (!inWar.has(p)) expect(sb[p]?.yuddha, `${tag} ${p}`).toBe(0)
        }
        for (const x of (exp['yuddhaExcluded'] as { a: string; b: string }[] | undefined) ?? []) {
          expect(chart.dignity.yuddhaExcluded.some((y) => y.a === x.a && y.b === x.b), `${tag} fixture excluded ${x.a}-${x.b}`).toBe(true)
        }
        // 4. the Yuddha bala column is the signed sum of the listed amounts; the Sun and the Moon never fight
        const sum: Record<string, number> = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }
        for (const w of wars) {
          expect(w.amount, tag).toBeGreaterThan(0)
          sum[w.victor] = (sum[w.victor] ?? 0) + w.amount
          sum[w.loser] = (sum[w.loser] ?? 0) - w.amount
        }
        for (const p of SEVEN_PLANET_IDS) expect(sb[p]?.yuddha, `${tag} ${p}`).toBeCloseTo(sum[p] ?? NaN, 12)
      }
    }
    expect(cases).toBeGreaterThanOrEqual(14)
    expect(published).toBeGreaterThanOrEqual(12)
  })

  it('E7a-YD-5 (Ju–Ve) and E7a-YD-6 (Ma–Ju): latitude and brightness swap the victor; Δ is the same, each member moves by 2Δ', () => {
    for (const id of ['E7a-YD-5', 'E7a-YD-6']) {
      const v = CHART_VECTORS.find((x) => x.id === id)
      if (v === undefined) throw new Error(`E7a.json has no ${id}`)
      const byRule = (rule: string): YdCase => {
        // a case whose only setting (if any) is the victor rule
        const only = (x: YdCase): boolean => Object.keys(x.settings).every((k) => k === 'core.grahaYuddha.victorRule')
        const c = (v.cases ?? []).find((x) => only(x) && (x.settings['core.grahaYuddha.victorRule'] ?? 'northernLatitude') === rule)
        if (c === undefined) throw new Error(`${id}: no ${rule} case`)
        return c
      }
      const n = run(v, byRule('northernLatitude'))
      const b = run(v, byRule('brightness'))
      expect(n.wars, id).toHaveLength(1)
      expect(b.wars, id).toHaveLength(1)
      const wn = n.wars[0] as War
      const wb = b.wars[0] as War
      // the published disagreement: the northern planet wins one way, the brighter the other
      expect([wb.victor, wb.loser], id).toEqual([wn.loser, wn.victor])
      expect([wn.rule, wb.rule], id).toEqual(['northernLatitude', 'brightness'])
      // Δ is computed from pre-yuddha values, which the victor rule does not touch: bit-identical
      expect(wb.amount, id).toBe(wn.amount)
      expect(n.sb[wn.victor]?.yuddha, id).toBe(wn.amount)
      expect(b.sb[wn.victor]?.yuddha, id).toBe(-wn.amount)
      for (const p of [wn.victor, wn.loser]) {
        const pn = n.sb[p] as ShadbalaPlanet
        const pb = b.sb[p] as ShadbalaPlanet
        expect(Math.abs(pn.kala - pb.kala), `${id} ${p} kala`).toBeCloseTo(2 * wn.amount, 9)
        expect(Math.abs(pn.total - pb.total), `${id} ${p} total`).toBeCloseTo(2 * wn.amount, 9)
        // nothing but Yuddha bala depends on the victor rule
        for (const k of ['sthana', 'dig', 'natonnata', 'paksha', 'tribhaga', 'abda', 'masa', 'vara', 'hora', 'ayana', 'cheshta', 'naisargika', 'drik'] as const) {
          expect(pb[k], `${id} ${p} ${k}`).toBe(pn[k])
        }
      }
    }
  })
})
