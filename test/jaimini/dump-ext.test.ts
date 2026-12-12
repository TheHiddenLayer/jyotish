// The "jaimini2-ext" cross-check section (jaimini-misc §17) on whole charts (computeChartForInstant): its shape, and
// that every field is the chart's own value (kārakāṃśa §6.2, ties §6.1, special lagnas §8.7, time upagrahas §9.3–§9.4,
// convention §9.3.3, varga ārūḍhas §7.4). Expected values are the published C-A Māndi/Gulika (§13) and the TAD polar
// classification of T-PO; everything else is checked for consistency with the chart, not against engine numbers.
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartResult, DeepPartial, VargaKey } from '@shared/types'
import { computeChartForInstant } from '@engine/chart'
import { jaimini2ExtDump, type DumpJaimini2Ext } from '@engine/dumpExt/jaimini'
import { DUMP_EXT, DUMP_EXT_KEYS } from '@engine/dumpExt'
import { initEphemeris, sweDeltaTSeconds, sweJulday } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import { karakaTieWarnings, TIME_UPAGRAHA_KEYS } from '@engine/jaimini'
import { arcsec, lonOf } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const SR_PATCH = { core: { sunrise: { definition: 'upperLimbRefracted', pressureHPa: 1013.25, temperatureC: 10 } } } as const

function chart(jdUt: number, lat: number, lon: number, tz: number, patch: DeepPartial<CalcSettings> = {}): ChartResult {
  return computeChartForInstant({ id: 'x', jd_ut: jdUt, lat, lon, alt: 0, tz_offset_hours: tz }, mergeCalcSettings(patch), sweDeltaTSeconds)
}
const dump = (c: ChartResult): DumpJaimini2Ext => jaimini2ExtDump({ id: 'x', chart: c, dumpSettings: undefined, case: null })

/** The dump fields that must mirror the chart, whatever the case. */
function expectMirrors(c: ChartResult, d: DumpJaimini2Ext): void {
  const kk = c.karakas.karakamsha
  expect(kk).toBeDefined()
  expect(d.karakamsha).toEqual({ candidates: kk?.candidates.map((x) => [x.planet, x.d9Sign]), ambiguous: kk?.ambiguous, rule_id: 'jaimini.karakamsha.rath-pvr' })
  // the chart's own KARAKA_TIE warnings (chart.ts computeKarakas) are exactly karakaTieWarnings of its karakas
  const ties = karakaTieWarnings(c.karakas, c.settings.jaimini.karaka.tiePrecision)
  expect(c.warnings.filter((w) => w.code === 'KARAKA_TIE')).toEqual(ties)
  expect(d.karaka_ties).toEqual(
    ties.map((w) => ({
      karaka: w.data?.['karaka'],
      planets: String(w.data?.['planets']).split(','),
      vacant: String(w.data?.['vacant']).split(','),
      severity: w.severity,
    })),
  )
  const sl = c.specialLagnas
  expect(d.special_lagnas).toEqual({
    sunrise_jd: sl.sunriseJdUt,
    elapsed_minutes: sl.elapsedMinutes,
    ghatis: sl.ghatis,
    varnada: sl.varnadaSign,
    sree: sl.sree,
    pranapada: sl.pranapada,
  })
  expect(Object.keys(d.time_upagrahas)).toEqual([...TIME_UPAGRAHA_KEYS])
  for (const k of TIME_UPAGRAHA_KEYS) {
    const u = c.upagrahas[k]
    expect(d.time_upagrahas[k]).toEqual(u === null ? null : { lon: u.lon, instant_jd: u.instantJdUt, portion: u.portion, night: u.night })
  }
  expect(d.gulika_equals_mandi).toBe(c.upagrahas.gulikaEqualsMandi)
  const keys = Object.keys(c.vargas.charts) as VargaKey[]
  expect(Object.keys(d.by_varga)).toEqual(keys)
  const by = c.arudhas.byVarga
  if (by === undefined) throw new Error('chart.arudhas.byVarga is not set by the chart pipeline')
  for (const k of keys) {
    const set = by[k]
    expect(d.by_varga[k]).toEqual({
      lagna: c.vargas.charts[k]?.lagnaSign,
      padas: set?.padas.map((p) => p.sign),
      ul: set?.ul,
      ul_house: set?.ulHouse,
      co_lords: {
        scorpio: [set?.coLords.scorpio.lord, set?.coLords.scorpio.rule],
        aquarius: [set?.coLords.aquarius.lord, set?.coLords.aquarius.rule],
      },
    })
  }
  // D1 of by_varga is the chart's own top-level set
  expect(d.by_varga.D1).toEqual({
    lagna: Math.floor(c.lagna.lon / 30),
    padas: c.arudhas.padas.map((p) => p.sign),
    ul: c.arudhas.ul,
    ul_house: c.arudhas.ulHouse,
    co_lords: {
      scorpio: [c.arudhas.coLords.scorpio.lord, c.arudhas.coLords.scorpio.rule],
      aquarius: [c.arudhas.coLords.aquarius.lord, c.arudhas.coLords.aquarius.rule],
    },
  })
  // JSON-clean (the oracle compares the serialised section)
  expect(JSON.parse(JSON.stringify(d))).toEqual(d)
}

describe('jaimini2-ext', () => {
  it('is registered under its key', () => {
    expect(DUMP_EXT['jaimini2-ext']).toBe(jaimini2ExtDump)
    expect(DUMP_EXT_KEYS).toContain('jaimini2-ext')
  })

  it('C-A (Thursday night, defaults but the §13 sunrise): Māndi middle Ge 13°48′26″, Gulika start Ge 04°35′45″, convention jhora', () => {
    const c = chart(sweJulday(1947, 8, 14, 18.5), 28.6139, 77.209, 5.5, SR_PATCH)
    const d = dump(c)
    expectMirrors(c, d)
    expect(arcsec(d.time_upagrahas.gulika?.lon ?? NaN, lonOf('Ge 04°35′45″'))).toBeLessThanOrEqual(2)
    expect(arcsec(d.time_upagrahas.mandi?.lon ?? NaN, lonOf('Ge 13°48′26″'))).toBeLessThanOrEqual(2)
    expect(d.time_upagrahas.mandi).toMatchObject({ portion: 6, night: true })
    expect(d.gulika_equals_mandi).toBe(false)
    expect(d.convention).toEqual({ gulika: 'start', mandi: 'middle', preset: 'jhora' })
    expect(d.polar).toEqual({ special_lagnas: false, upagrahas: false })
    // C-A kārakāṃśa (AK SU): Pi (§13)
    expect(d.karakamsha).toEqual({ candidates: [['Su', 11]], ambiguous: false, rule_id: 'jaimini.karakamsha.rath-pvr' })
    expect(d.karaka_ties).toEqual([])
    // one UPAGRAHA_CONVENTION in the chart, info
    expect(c.warnings.filter((w) => w.code === 'UPAGRAHA_CONVENTION').map((w) => w.severity)).toEqual(['info'])
  })

  it('bphsSynonym: one point, no convention; table Māndi: custom convention', () => {
    const jd = sweJulday(1947, 8, 14, 18.5)
    const same = dump(chart(jd, 28.6139, 77.209, 5.5, { ...SR_PATCH, jaimini: { upagraha: { gulikaPoint: 'start', mandiPoint: 'start' } } }))
    expect(same.gulika_equals_mandi).toBe(true)
    expect(same.time_upagrahas.mandi).toEqual(same.time_upagrahas.gulika)
    expect(same.convention).toBeNull()
    const kerala = chart(jd, 28.6139, 77.209, 5.5, { ...SR_PATCH, jaimini: { upagraha: { mandiPoint: 'keralaGhatiTable' } } })
    const dk = dump(kerala)
    expectMirrors(kerala, dk)
    expect(dk.convention).toEqual({ gulika: 'start', mandi: 'keralaGhatiTable', preset: null })
    expect(arcsec(dk.time_upagrahas.mandi?.lon ?? NaN, lonOf('Ge 20°21′53″'))).toBeLessThanOrEqual(2) // MD-10
  })

  it('Tromsø polar night (T-PO PO-01): lagnas and time upagrahas null, both polar flags, no convention', () => {
    // 2026-12-07 12:00 CET = 11:00 UT
    for (const patch of [{}, { core: { sunrise: { definition: 'upperLimbRefracted' } } }] as DeepPartial<CalcSettings>[]) {
      const c = chart(sweJulday(2026, 12, 7, 11), 69.6489, 18.95508, 1, patch)
      const d = dump(c)
      expectMirrors(c, d)
      expect(d.polar).toEqual({ special_lagnas: true, upagrahas: true })
      expect(d.special_lagnas).toMatchObject({ sunrise_jd: null, elapsed_minutes: null, ghatis: null, varnada: null, pranapada: null })
      expect(typeof d.special_lagnas.sree).toBe('number')
      for (const k of TIME_UPAGRAHA_KEYS) expect(d.time_upagrahas[k]).toBeNull()
      expect(d.convention).toBeNull()
      expect(d.gulika_equals_mandi).toBe(false)
      expect(c.warnings.filter((w) => w.code === 'SUNRISE_POLAR' && w.source.startsWith('jaimini-misc')).map((w) => w.data?.['scope'])).toEqual([
        'specialLagnas',
        'upagrahas',
      ])
    }
  })

  it('Tromsø last day (T-PO PO-03, after sunset, no next sunrise): lagnas defined, upagrahas polar (night)', () => {
    const c = chart(sweJulday(2026, 11, 27, 11), 69.6489, 18.95508, 1, { core: { sunrise: { definition: 'upperLimbRefracted' } } })
    const d = dump(c)
    expectMirrors(c, d)
    expect(d.polar).toEqual({ special_lagnas: false, upagrahas: true })
    expect(d.special_lagnas.ghatis).toEqual(expect.any(Number))
    expect(d.convention).toBeNull()
    expect(c.warnings.filter((w) => w.code === 'SUNRISE_POLAR' && w.data?.['scope'] === 'upagrahas').map((w) => w.data)).toEqual([
      { scope: 'upagrahas', missing: 'nextSunrise', period: 'night' },
    ])
  })

  it('variant sweep patches of §17 all produce a consistent section (C-C, London)', () => {
    const patches: DeepPartial<CalcSettings>[] = [
      { jaimini: { upagraha: { portionLordless: 'afterSaturn' } } },
      { jaimini: { karaka: { tiePrecision: 'arcsecond' } } },
      { jaimini: { arudha: { coLord: 'parashariSingle' } } },
      { jaimini: { arudha: { upapadaHouse: 'byLagnaParity' } } },
      { jaimini: { specialLagna: { ghatiUnit: 'vedicDay' } } },
      { core: { nodes: { type: 'true' } } },
    ]
    for (const g of ['start', 'middle', 'end'] as const) {
      for (const m of ['start', 'middle', 'end', 'keralaGhatiTable'] as const) patches.push({ jaimini: { upagraha: { gulikaPoint: g, mandiPoint: m } } })
    }
    const base = dump(chart(2451545.0, 51.5074, -0.1278, 0))
    for (const p of patches) {
      const c = chart(2451545.0, 51.5074, -0.1278, 0, p)
      const d = dump(c)
      expectMirrors(c, d)
      // afterSaturn never moves Gulika or Māndi (§9.2)
      if (p.jaimini?.upagraha?.portionLordless === 'afterSaturn') {
        expect(d.time_upagrahas.gulika).toEqual(base.time_upagrahas.gulika)
        expect(d.time_upagrahas.mandi).toEqual(base.time_upagrahas.mandi)
      }
    }
    // C-C kārakāṃśa: mean node AK MO → Pi; true node AK RA → Li (§13)
    expect(base.karakamsha.candidates).toEqual([['Mo', 11]])
    expect(dump(chart(2451545.0, 51.5074, -0.1278, 0, { core: { nodes: { type: 'true' } } })).karakamsha.candidates).toEqual([['Ra', 6]])
  })

  it('reads the chart, never recomputes: karaka_ties are the chart warnings; a chart without byVarga fails the section', () => {
    const c = chart(sweJulday(1947, 8, 14, 18.5), 28.6139, 77.209, 5.5, SR_PATCH)
    expect(dump(c).karaka_ties).toEqual([])
    // a KARAKA_TIE in the chart's warnings is what the section reports (here one the karakas do not carry)
    const tie = {
      code: 'KARAKA_TIE' as const,
      severity: 'info' as const,
      message: 'm',
      source: 'jaimini-misc §6.1',
      data: { karaka: 'MK', planets: 'Su,Mo', vacant: 'PiK', tiePrecision: 'full' },
    }
    const withTie: ChartResult = { ...c, warnings: [...c.warnings, tie] }
    expect(dump(withTie).karaka_ties).toEqual([{ karaka: 'MK', planets: ['Su', 'Mo'], vacant: ['PiK'], severity: 'info' }])
    // a pipeline that drops byVarga is caught, not patched over
    const noByVarga: ChartResult = { ...c, arudhas: { ...c.arudhas, byVarga: undefined } }
    expect(() => dump(noByVarga)).toThrow(/no arudhas\.byVarga/)
  })

  it('byLagnaParity: each varga reports its own ul_house (A2 for an even varga lagna)', () => {
    const c = chart(2451545.0, 28.6139, 77.209, 5.5, { jaimini: { arudha: { upapadaHouse: 'byLagnaParity' } } })
    const d = dump(c)
    for (const [k, v] of Object.entries(d.by_varga)) {
      expect(v.ul_house, k).toBe(v.lagna % 2 === 1 ? 2 : 12)
      expect(v.ul, k).toBe(v.padas[v.ul_house - 1])
    }
  })
})
