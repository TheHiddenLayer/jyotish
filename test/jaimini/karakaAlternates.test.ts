/**
 * IR-JA JA3 (docs/spec/redesign/IR-JA.md §4, §9.3, §10 item 2): the alternate kāraka schemes.
 * - The vectors JA3-P-01 (PVR's published answer), JA3-P-02 (PVR Table 14), JA3-D-01 (KK-06's tie) and JA3-D-02
 *   (CK-04's two ties and Rāhu at 0°), for each configured scheme: the other two schemes in the settings enum's order.
 * - PORT §5.3 JA3: on 50 seeded charts under both tie precisions and both node types, each alternate equals the chart
 *   computed with the scheme replaced, entry for entry.
 * - JA3-D-01: each alternate holds KK-06's tie, and `karakaAlternates` returns `{ scheme, assignments }` only.
 * - Through `computeChart` (IR-JA §4.2; chart.ts sets the field for a known time): present and equal to
 *   `karakaAlternates` of the chart's longitudes for a known time and an iṣṭakāla, absent for an unknown time; and on
 *   JA1-P-01's chart inside §9.1's arcsecond Mo = Sa tie, every alternate holds the tie while `chart.warnings` keeps the
 *   configured scheme's single KARAKA_TIE. `karakaAlternates` takes no warning list, so that claim is testable only here.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, ChartWarning, KarakaAssignment, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { SCHEMA as JAIMINI_SCHEMA } from '@shared/settings/jaimini'
import { schemaAt } from '@shared/settings/schema'
import { computeChart, computeChartForInstant, type InstantCase } from '@engine/index'
import { sweDeltaTSeconds } from '@engine/ephemeris'
import { charaKarakas, computeKarakas, karakaAlternates } from '@engine/jaimini'
import { mergeCalcSettings } from '@engine/settings'
import { cpt } from './helpers'
import { initEphe, inputOf, irjaIds, irjaVector, prng, settingsOf, type Scheme } from './irja'

beforeAll(initEphe)

const tested = new Set<string>()
const SCHEMES: Scheme[] = ['eight', 'sevenNoPitri', 'sevenMatruPutraSame']
type Row = [string, PlanetId | null] | [string, PlanetId | null, number | null]

/** The fixture's rows, each compared with the advancement where that row gives one. */
function expectRows(as: readonly KarakaAssignment[], rows: readonly Row[], label: string): void {
  expect(as.length, label).toBe(rows.length)
  rows.forEach((row, i) => {
    const a = as[i]
    expect(a === undefined ? undefined : row.length === 3 ? [a.karaka, a.planet, a.advancement] : [a.karaka, a.planet], `${label} row ${i}`).toEqual(row)
  })
}

/** The vector's longitudes: stated, compact ("9Sg36"), or in-sign degrees in Ar (the published advancements). */
function lonsOf(v: Record<string, unknown>): Partial<Record<PlanetId, number>> {
  const out: Partial<Record<PlanetId, number>> = {}
  if (v['lons'] !== undefined) Object.assign(out, v['lons'])
  for (const [P, t] of Object.entries((v['lonsText'] ?? {}) as Record<PlanetId, string>) as [PlanetId, string][]) out[P] = cpt(t)
  for (const [P, [d, m]] of Object.entries((v['inSignDeg'] ?? {}) as Record<PlanetId, [number, number]>) as [PlanetId, [number, number]][]) out[P] = d + m / 60
  return out
}

describe('JA3: the external vectors (IR-JA §9.3)', () => {
  it.each(['JA3-P-01', 'JA3-P-02', 'JA3-D-01', 'JA3-D-02'])('%s: every configured scheme gives the other two, in enum order', (id) => {
    const v = irjaVector(id, tested)
    const lons = lonsOf(v)
    const schemes = v.expected['schemes'] as Record<Scheme, Row[]>
    for (const tiePrecision of ['full', 'arcsecond'] as const) {
      for (const configured of SCHEMES) {
        const settings = settingsOf({ 'jaimini.karaka.scheme': configured, 'jaimini.karaka.tiePrecision': tiePrecision })
        const label = `${id} ${configured} ${tiePrecision}`
        // the configured scheme's own assignments are the stated ones
        expectRows(charaKarakas(lons, settings).assignments, schemes[configured], label)
        const alternates = karakaAlternates(lons, settings)
        expect(alternates.map((a) => a.scheme), label).toEqual(SCHEMES.filter((s) => s !== configured))
        for (const a of alternates) expectRows(a.assignments, schemes[a.scheme], `${label} → ${a.scheme}`)
      }
    }
    for (const [configured, order] of Object.entries((v.expected['alternatesOf'] ?? {}) as Record<Scheme, Scheme[]>) as [Scheme, Scheme[]][]) {
      expect(karakaAlternates(lons, settingsOf({ 'jaimini.karaka.scheme': configured })).map((a) => a.scheme)).toEqual(order)
    }
    const rahu = v.expected['rahuAdvancement'] as number | undefined
    if (rahu !== undefined) {
      const eight = karakaAlternates(lons, settingsOf({ 'jaimini.karaka.scheme': 'sevenNoPitri' })).find((a) => a.scheme === 'eight')
      expect(Math.abs((eight?.assignments.find((a) => a.planet === 'Ra')?.advancement ?? Number.NaN) - rahu)).toBeLessThan(1e-12)
    }
  })

  it('JA3-D-01: each alternate holds KK-06\'s tie and is { scheme, assignments } only; the configured scheme flags it once', () => {
    const v = irjaVector('JA3-D-01', tested)
    const lons = lonsOf(v) as Record<PlanetId, number>
    const settings = settingsOf({})
    const warnings: Parameters<typeof computeKarakas>[2] = []
    computeKarakas(lons, settings, warnings)
    expect(warnings.filter((w) => w.code === 'KARAKA_TIE').length).toBe(v.expected['chartTieWarnings'])
    const alternates = karakaAlternates(lons, settings)
    expect(alternates.map((a) => Object.keys(a).sort())).toEqual(alternates.map(() => ['assignments', 'scheme']))
    for (const a of alternates) expect(a.assignments.filter((x) => x.karaka === 'AK').map((x) => x.planet), a.scheme).toEqual(['Su', 'Ve'])
  })

  it('the order is the settings enum\'s (src/shared/settings/jaimini.ts)', () => {
    const node = schemaAt(JAIMINI_SCHEMA, 'jaimini.karaka.scheme')
    expect(node?.kind === 'enum' ? node.values : null).toEqual(SCHEMES)
  })

  it('every JA3 vector was read', () => {
    expect(irjaIds('JA3-').filter((id) => !tested.has(id))).toEqual([])
  })
})

describe('JA3: each alternate equals a full recompute under that scheme (PORT §5.3)', () => {
  const r = prng(4242)
  const cases: InstantCase[] = Array.from({ length: 50 }, (_, i) => {
    const lon = -180 + 360 * r()
    return { id: `ja3-${i}`, jd_ut: 2415020.5 + 73049 * r(), lat: -66 + 132 * r(), lon, alt: 0, tz_offset_hours: Math.round(lon / 15) }
  })
  const settingsFor = (scheme: Scheme, tiePrecision: 'full' | 'arcsecond', nodes: 'mean' | 'true'): CalcSettings =>
    mergeCalcSettings({ jaimini: { karaka: { scheme, tiePrecision } }, core: { nodes: { type: nodes } } })

  it.each(cases.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    for (const nodes of ['mean', 'true'] as const) {
      for (const tiePrecision of ['full', 'arcsecond'] as const) {
        const charts = Object.fromEntries(
          SCHEMES.map((s) => [s, computeChartForInstant(c, settingsFor(s, tiePrecision, nodes), sweDeltaTSeconds, { sensitivity: false })]),
        ) as Record<Scheme, ReturnType<typeof computeChartForInstant>>
        for (const configured of SCHEMES) {
          const chart = charts[configured]
          const lons = Object.fromEntries(PLANET_IDS.map((P) => [P, chart.bodies[P].lon])) as Record<PlanetId, number>
          for (const a of karakaAlternates(lons, chart.settings)) {
            expect(a.assignments, `${c.id} ${nodes} ${tiePrecision} ${configured} → ${a.scheme}`).toEqual(charts[a.scheme].karakas.assignments)
          }
        }
      }
    }
  })
})

describe('JA3 on the chart: karakas.alternates through computeChart (IR-JA §4.2, §10 item 2)', () => {
  const lonsOfChart = (chart: ChartResult): Record<PlanetId, number> =>
    Object.fromEntries(PLANET_IDS.map((P) => [P, chart.bodies[P].lon])) as Record<PlanetId, number>

  it('a known time and an iṣṭakāla: present, equal to karakaAlternates of the chart\'s longitudes; an unknown time: absent', () => {
    // the reference chart (JA1-D-03's input), and an iṣṭakāla on its civil date, which is the next Vedic day (04:52 IST
    // precedes that day's sunrise): a known time (UT-1)
    const reference = inputOf(irjaVector('JA1-D-03', tested))
    const ishtakala: ChartInput = { ...reference, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1987, month: 8, day: 23 }, ghati: 10, vighati: 0 } }
    for (const configured of SCHEMES) {
      const s = settingsOf({ 'jaimini.karaka.scheme': configured })
      for (const input of [reference, ishtakala]) {
        const chart = computeChart(input, s, { sensitivity: false })
        const label = `${configured} ${input.timeMode}`
        expect(chart.karakas.alternates?.map((a) => a.scheme), label).toEqual(SCHEMES.filter((x) => x !== configured))
        expect(chart.karakas.alternates, label).toEqual(karakaAlternates(lonsOfChart(chart), chart.settings))
      }
      expect('alternates' in computeChart({ ...reference, timeKnown: false }, s).karakas, configured).toBe(false)
    }
  })

  it('JA1-P-01 under arcsecond at −436 000 ms, inside §9.1\'s Mo = Sa tie: the alternates hold it, and the chart keeps one KARAKA_TIE', () => {
    const input = inputOf(irjaVector('JA1-P-01', tested))
    const s = settingsOf({ 'jaimini.karaka.tiePrecision': 'arcsecond' })
    const chart = computeChart(input, s, { sensitivity: false, trialOffsetMs: -436_000 })
    expect(chart.karakas.assignments.filter((a) => a.karaka === 'AK').map((a) => a.planet)).toEqual(['Mo', 'Sa'])
    const ties = chart.warnings.filter((w) => w.code === 'KARAKA_TIE')
    expect(ties.length).toBe(1)
    // the configured scheme's own warnings on the same longitudes: what the chart holds without the field
    const own: ChartWarning[] = []
    computeKarakas(lonsOfChart(chart), chart.settings, own)
    expect(ties).toEqual(own)
    expect(chart.karakas.alternates?.length).toBe(2)
    for (const a of chart.karakas.alternates ?? []) {
      expect(a.assignments.filter((x) => x.karaka === 'AK').map((x) => x.planet), a.scheme).toEqual(['Mo', 'Sa'])
    }
  })
})
