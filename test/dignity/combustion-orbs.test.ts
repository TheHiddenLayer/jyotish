/**
 * SU3 `CombustionInfo.orbs` (docs/spec/redesign/IR-SU.md §3; §9 item 9): `combustionOrbs` over the variant patches of
 * §8.3, the §3 invariant `orbDeg === (retrograde ? orbs.retrograde : orbs.direct)` on 500 random charts, no orbs for
 * the Sun and the nodes (`null` from `combustionOrbs`, on the chart and in the dump; IR-SU Request 2), the same numbers under
 * kālāṃśa, and no `orbs` key among the unknown-time indeterminate keys (the chart's `indeterminate` and its daśā
 * candidates'). The published vector (SU3-AM-ORBS, AstroMitra's orbs) is in test/instruments/synodic-vectors.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { PLANET_IDS, type CalcSettings, type ChartInput, type ChartResult, type DeepPartial, type PlanetId } from '@shared/types'
import { computeChart, computeChartForInstant } from '@engine/chart'
import { combustionOrbs } from '@engine/dignity'
import { grahaExtDump } from '@engine/dumpExt/graha'
import { sweDeltaTSeconds } from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { initEphe, randomCases } from '../sensitivity/helpers'
import { ANY_CHART } from '../transits/helpers'

initEphe()

type Orbs = { direct: number; retrograde: number } | null
type Table = Record<PlanetId, Orbs>

/** The defaults (astro-core §7.2; src/shared/settings/sky.ts) read through §3's table. */
const DEFAULTS: Table = {
  Su: null,
  Mo: { direct: 12, retrograde: 12 },
  Ma: { direct: 17, retrograde: 17 },
  Me: { direct: 14, retrograde: 12 },
  Ju: { direct: 11, retrograde: 11 },
  Ve: { direct: 10, retrograde: 8 },
  Sa: { direct: 15, retrograde: 15 },
  Ra: null,
  Ke: null,
}

/** §8.3's variant patches (oracle/variants/synodic.json and synodic-frame.json) with §3's table worked by hand. */
const VARIANTS: { patch: DeepPartial<CalcSettings>; expected: Table }[] = [
  {
    patch: { core: { combustion: { useRetrogradeOrbs: false } } },
    expected: { ...DEFAULTS, Me: { direct: 14, retrograde: 14 }, Ve: { direct: 10, retrograde: 10 } },
  },
  { patch: { core: { combustion: { saturnOrb: 16 } } }, expected: { ...DEFAULTS, Sa: { direct: 16, retrograde: 16 } } },
  {
    patch: { core: { combustion: { orbs: { Me: { direct: 15, retrograde: 12 }, Ve: { direct: 29, retrograde: 8 } } } } },
    expected: { ...DEFAULTS, Me: { direct: 15, retrograde: 12 }, Ve: { direct: 29, retrograde: 8 } },
  },
  {
    patch: {
      core: {
        combustion: {
          orbs: {
            Mo: { direct: 0, retrograde: 0 },
            Ma: { direct: 30, retrograde: 0 },
            Me: { direct: 30, retrograde: 30 },
            Ju: { direct: 0, retrograde: 30 },
            Ve: { direct: 30, retrograde: 30 },
          },
        },
      },
    },
    expected: {
      ...DEFAULTS,
      Mo: { direct: 0, retrograde: 0 },
      Ma: { direct: 30, retrograde: 0 },
      Me: { direct: 30, retrograde: 30 },
      Ju: { direct: 0, retrograde: 30 },
      Ve: { direct: 30, retrograde: 30 },
    },
  },
  {
    patch: { core: { combustion: { useRetrogradeOrbs: false, orbs: { Me: { direct: 20, retrograde: 5 } } } } },
    expected: { ...DEFAULTS, Me: { direct: 20, retrograde: 20 }, Ve: { direct: 10, retrograde: 10 } },
  },
  { patch: { core: { positions: { topocentric: true } } }, expected: DEFAULTS },
  { patch: { core: { combustion: { measure: 'kalamsha' } } }, expected: DEFAULTS },
  {
    patch: { core: { positions: { topocentric: true }, combustion: { orbs: { Me: { direct: 15, retrograde: 12 } } } } },
    expected: { ...DEFAULTS, Me: { direct: 15, retrograde: 12 } },
  },
  // the Moon's retrograde column is never applied (astro-core §7.1: the Moon is never retrograde)
  { patch: { core: { combustion: { orbs: { Mo: { direct: 12, retrograde: 3 } } } } }, expected: DEFAULTS },
]

const tableOf = (settings: CalcSettings): Table => Object.fromEntries(PLANET_IDS.map((p) => [p, combustionOrbs(p, settings)])) as Table

/**
 * §3's invariant and the record's orbs on one chart; the Sun and the nodes, which have no orb, carry `orbs: null`
 * (IR-SU Request 2), and the cross-check dump writes null for them (§8.2).
 */
function expectInvariant(chart: ChartResult, settings: CalcSettings): void {
  for (const p of PLANET_IDS) {
    const c = chart.dignity.combustion[p]
    const orbs = combustionOrbs(p, settings)
    if (orbs === null) {
      expect(c.orbs, `${chart.input.name} ${p}: no orb`).toBeNull()
      expect(c.orbDeg, `${chart.input.name} ${p}`).toBeNull()
    } else {
      expect(c.orbs, `${chart.input.name} ${p}`).toStrictEqual(orbs)
      expect(c.orbDeg, `${chart.input.name} ${p} (retrograde ${String(chart.bodies[p].retrograde)})`).toBe(chart.bodies[p].retrograde ? orbs.retrograde : orbs.direct)
    }
  }
  // §8.2: graha-ext's combustionOrbs, as the dump writes it (JSON drops an absent key, so null must be explicit)
  const dumped: unknown = JSON.parse(JSON.stringify(grahaExtDump({ id: chart.input.name, chart, dumpSettings: undefined, case: null }).combustionOrbs))
  expect(dumped, `${chart.input.name}: graha-ext combustionOrbs`).toStrictEqual(tableOf(settings))
}

const chartOf = (c: ReturnType<typeof randomCases>[number], settings: CalcSettings): ChartResult =>
  computeChartForInstant(c, settings, sweDeltaTSeconds, { sensitivity: false })

describe('SU3 combustionOrbs (IR-SU §3)', () => {
  it('the defaults: Mo 12, Ma 17, Me 14 / 12, Ju 11, Ve 10 / 8, Sa saturnOrb; null for Su, Ra and Ke', () => {
    expect(tableOf(DEFAULT_CALC_SETTINGS)).toStrictEqual(DEFAULTS)
  })

  for (const { patch, expected } of VARIANTS) {
    it(`the variant ${JSON.stringify(patch)}`, () => {
      expect(tableOf(mergeCalcSettings(patch))).toStrictEqual(expected)
    })
  }

  it('the same numbers under kālāṃśa as under the longitude measure, for every variant', () => {
    for (const { patch } of VARIANTS) {
      const longitude = mergeCalcSettings(patch)
      const kalamsha = mergeCalcSettings({ ...patch, core: { ...patch.core, combustion: { ...patch.core?.combustion, measure: 'kalamsha' } } })
      expect(tableOf(kalamsha), JSON.stringify(patch)).toStrictEqual(tableOf(longitude))
    }
  })
})

describe('SU3 CombustionInfo.orbs on charts (IR-SU §3)', () => {
  it('the invariant on 500 random charts with the default settings', { timeout: 120_000 }, () => {
    for (const c of randomCases(500, 0x5a3)) expectInvariant(chartOf(c, DEFAULT_CALC_SETTINGS), DEFAULT_CALC_SETTINGS)
  })

  it('the invariant on 15 random charts under each variant patch', { timeout: 120_000 }, () => {
    const cases = randomCases(15, 0x5a4)
    for (const { patch } of VARIANTS) {
      const settings = mergeCalcSettings(patch)
      for (const c of cases) expectInvariant(chartOf(c, settings), settings)
    }
  })

  it('a trial chart carries the orbs too', () => {
    const chart = computeChart(ANY_CHART, DEFAULT_CALC_SETTINGS, { sensitivity: false, trialOffsetMs: 3_600_000 })
    expectInvariant(chart, DEFAULT_CALC_SETTINGS)
  })

  it('an unknown birth time: the orbs on the chart, and no orbs key among the indeterminate keys', () => {
    for (const patch of [{}, { core: { combustion: { measure: 'kalamsha' } } }] as DeepPartial<CalcSettings>[]) {
      const settings = mergeCalcSettings(patch)
      const input: ChartInput = { ...ANY_CHART, timeKnown: false }
      const chart = computeChart(input, settings)
      expectInvariant(chart, settings)
      // the chart's keys (unknown-time UT-7) and each daśā candidate's (UT-6.4)
      const keys = [...(chart.indeterminate ?? []), ...(chart.unknownTime?.dashaCandidates ?? []).flatMap((c) => c.indeterminate ?? [])]
      expect(keys.length, 'the chart has indeterminate keys').toBeGreaterThan(0)
      expect(keys.filter((k) => k.split('.').includes('orbs'))).toEqual([])
    }
  })
})
