// Dīptādi avasthās through the whole engine (jaimini-misc §11.3): the five §11.3.10 hand-worked charts computed from
// their instants, `ChartResult.avasthas.deeptadi` for each scheme, and the "avastha-ext" cross-check section
// (§11.3.8). Expected states come from the fixture (positions from pyswisseph, states applied by hand from the spec);
// the engine only supplies the sky.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartResult, DeepPartial, NaturesResult, PlanetId, SevenPlanetId, YuddhaVictorRule } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { computeChartForInstant } from '@engine/chart'
import { deeptadiChartInputs, deeptadiInputs, deeptadiStateDef, evaluateDeeptadi } from '@engine/deeptadi'
import { avasthaExtDump, type DumpAvasthaExt } from '@engine/dumpExt/avastha'
import { initEphemeris, sweDeltaTSeconds } from '@engine/ephemeris'
import { signedDiff, splitLongitude } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'

interface HandWorked {
  id: string
  instantUT: string
  only?: SevenPlanetId[]
  positions: Record<PlanetId, number>
  flags: { retro: PlanetId[]; combust: PlanetId[]; warPairs: { a: PlanetId; b: PlanetId; winner: PlanetId; loser: PlanetId }[] }
  magnitudes?: Partial<Record<PlanetId, number>>
  byVictorRule?: Partial<Record<YuddhaVictorRule, { wars: [PlanetId, PlanetId, PlanetId][]; phaladeepika3: Partial<Record<SevenPlanetId, string>> }>>
  excludeCombust?: { wars: [PlanetId, PlanetId, PlanetId][]; excluded: [PlanetId, PlanetId, string][] }
  byMercuryRule?: {
    cases: {
      common: Partial<CalcSettings['strength']['common']>
      Me: 'benefic' | 'malefic'
      Su: { malCo: PlanetId[]; bphs45: string; conditions: string[] }
    }[]
  }
  /** §11.3.9 Q11: the Aṣṭamī reading of the Moon's nature (no setting), applied by hand. */
  byMoonNature?: {
    ashtami: {
      e: number
      natures: Record<'Mo' | 'Me', 'benefic' | 'malefic'>
      malCo: Partial<Record<SevenPlanetId, PlanetId[]>>
      bphs45: Partial<Record<SevenPlanetId, string>>
      conditions: Record<string, string[]>
    }
  }
  expected: {
    bphs45: Partial<Record<PlanetId, string | null>>
    phaladeepika3: Partial<Record<PlanetId, string | null>>
    B?: Partial<Record<SevenPlanetId, number>>
    conditions?: Record<string, string[]>
  }
}
interface StateExpect {
  key: string
  ruleId: string
  conditions: string[]
}
/** A real-sky vector of E7c.json (the fields these engine tests read). */
interface RealSkyVector {
  id: string
  input: {
    instantUT: string
    planet: SevenPlanetId
    lon: number
    lat?: Partial<Record<PlanetId, number>>
    rel: string | null
    malCo: PlanetId[]
    combust: boolean
    retro: boolean
    defeated: boolean
  }
  expected: Record<'bphs45' | 'phaladeepika3', StateExpect>
  measures?: { longitude: number; angularSeparation: number; kalamsha: Record<string, [number, number]> }
}
const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E7c.json'), 'utf8')) as { handWorked: HandWorked[]; vectors: RealSkyVector[] }

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const JD_UNIX_EPOCH = 2440587.5
const jdOf = (iso: string): number => Date.parse(iso) / 86_400_000 + JD_UNIX_EPOCH

function chartAt(h: HandWorked, patch: DeepPartial<CalcSettings> = {}): ChartResult {
  const settings = mergeCalcSettings(patch)
  // geocentric positions: the place only labels the chart (New Delhi, clock at UT)
  return computeChartForInstant({ id: h.id, jd_ut: jdOf(h.instantUT), lat: 28.6139, lon: 77.209, alt: 0, tz_offset_hours: 0 }, settings, sweDeltaTSeconds)
}

function chartAtPlace(instantUT: string, lat: number, patch: DeepPartial<CalcSettings> = {}): ChartResult {
  // geocentric positions; the latitude matters only for the kālāṃśa measure (astro-core §7.2)
  return computeChartForInstant({ id: instantUT, jd_ut: jdOf(instantUT), lat, lon: 77.209, alt: 0, tz_offset_hours: 0 }, mergeCalcSettings(patch), sweDeltaTSeconds)
}

/** Angular separation on the sky from ecliptic longitude and latitude (degrees); the ayanāṃśa cancels in Δλ. */
function skySeparation(lonA: number, latA: number, lonB: number, latB: number): number {
  const r = Math.PI / 180
  const c = Math.sin(latA * r) * Math.sin(latB * r) + Math.cos(latA * r) * Math.cos(latB * r) * Math.cos((lonA - lonB) * r)
  return Math.acos(Math.min(1, c)) / r
}

function dump(chart: ChartResult): DumpAvasthaExt {
  return avasthaExtDump({ id: 'x', chart, dumpSettings: undefined, case: null })
}

const listed = (h: HandWorked, scheme: 'bphs45' | 'phaladeepika3'): [PlanetId, string | null][] =>
  Object.entries(h.expected[scheme]) as [PlanetId, string | null][]

describe('jaimini-misc §11.3.10 hand-worked charts through computeChart', () => {
  for (const h of FIX.handWorked) {
    describe(`${h.id} ${h.instantUT}`, () => {
      it('the engine sees the same sky as the fixture (signs, retrogression, combustion, wars)', () => {
        const c = chartAt(h)
        for (const p of PLANET_IDS) {
          // same ephemeris files; the two ΔT models differ by well under a second, i.e. < 1e-4° even for the Moon
          expect(Math.abs(signedDiff(c.bodies[p].lon, h.positions[p])), `${p} longitude`).toBeLessThan(1e-4)
          expect(splitLongitude(c.bodies[p].lon).sign, `${p} sign`).toBe(splitLongitude(h.positions[p]).sign)
        }
        const star = (p: PlanetId): boolean => p !== 'Su' && p !== 'Mo' && p !== 'Ra' && p !== 'Ke'
        expect(PLANET_IDS.filter((p) => star(p) && c.bodies[p].retrograde)).toEqual(h.flags.retro)
        expect(PLANET_IDS.filter((p) => c.dignity.combustion[p].combust)).toEqual(h.flags.combust)
        // E7a's DignityResult.yuddha under the defaults (excludeCombust false: H2's combust Me–Sa pair is a war too)
        // equals the fixture's wars, field for field, in STAR order; nothing qualifies without being a war
        expect(c.dignity.yuddha.map((w) => ({ a: w.a, b: w.b, winner: w.winner, loser: w.loser }))).toEqual(
          h.flags.warPairs.map((w) => ({ a: w.a, b: w.b, winner: w.winner, loser: w.loser })),
        )
        expect(c.dignity.yuddhaExcluded).toEqual([])
      })

      for (const scheme of ['bphs45', 'phaladeepika3'] as const) {
        it(`ChartResult.avasthas.deeptadi under ${scheme}`, () => {
          const c = chartAt(h, { jaimini: { avastha: { deeptadiScheme: scheme } } })
          const d = c.avasthas.deeptadi
          if (d === undefined) throw new Error('deeptadi not computed')
          expect(d.scheme).toBe(scheme)
          expect(Object.keys(d.byPlanet)).toEqual([...PLANET_IDS])
          expect(d.byPlanet.Ra).toBeNull()
          expect(d.byPlanet.Ke).toBeNull()
          // §11.3.1 (Wave 2A close): a state the Q6 varga test decides also carries restsOnVargaTest: true; by the
          // §11.3.3 rule that is a neutral-case graha (B evaluated) that is neither combust nor retrograde and defeated
          const ext = dump(c)
          for (const [p, want] of listed(h, scheme)) {
            const got = d.byPlanet[p]
            expect(got?.key ?? null, `${p}`).toBe(want)
            if (got !== null && got !== undefined) {
              const def = deeptadiStateDef(scheme, got.key)
              const i = ext.inputs[p as SevenPlanetId]
              const rests = scheme === 'phaladeepika3' && ext.phaladeepika3[p as SevenPlanetId].B !== null && !i.combust && !(i.retro && i.defeated)
              expect(got, `${p} names come from the ${scheme} table`).toEqual({
                key: def.key,
                iast: def.iast,
                devanagari: def.devanagari,
                ruleId: def.ruleId,
                ...(rests ? { restsOnVargaTest: true } : {}),
              })
            }
          }
        })
      }

      it('avastha-ext carries both schemes whatever the setting, with the hand-worked B and conditions', () => {
        for (const active of ['bphs45', 'phaladeepika3'] as const) {
          const x = dump(chartAt(h, { jaimini: { avastha: { deeptadiScheme: active } } }))
          expect(x.scheme).toBe(active)
          expect(Object.keys(x)).toEqual(['scheme', 'inputs', 'bphs45', 'phaladeepika3'])
          for (const scheme of ['bphs45', 'phaladeepika3'] as const) {
            expect(Object.keys(x[scheme])).toEqual([...PLANET_IDS])
            for (const [p, want] of listed(h, scheme)) {
              const got = x[scheme][p as SevenPlanetId] as { key: string } | null
              expect(got?.key ?? null, `${scheme} ${p}`).toBe(want)
            }
          }
          for (const [p, B] of Object.entries(h.expected.B ?? {}) as [SevenPlanetId, number][]) expect(x.phaladeepika3[p].B, `B ${p}`).toBe(B)
          for (const [path, list] of Object.entries(h.expected.conditions ?? {})) {
            const [scheme, p] = path.split('.') as ['bphs45' | 'phaladeepika3', SevenPlanetId]
            expect(x[scheme][p].conditions, path).toEqual(list)
          }
        }
      })
    })
  }
})

describe('avastha-ext section (jaimini-misc §11.3.8)', () => {
  const H = FIX.handWorked

  it('field shapes; inputs echo the chart; B is present exactly when the PD placement reached a neutral sign', () => {
    for (const h of H) {
      const c = chartAt(h)
      const x = dump(c)
      expect(x.bphs45.Ra).toBeNull()
      expect(x.bphs45.Ke).toBeNull()
      expect(x.phaladeepika3.Ra).toBeNull()
      expect(x.phaladeepika3.Ke).toBeNull()
      for (const p of SEVEN_PLANET_IDS) {
        const i = x.inputs[p]
        expect(Object.keys(i)).toEqual(['sign', 'rel', 'malCo', 'combust', 'retro', 'defeated'])
        expect(i.sign).toBe(c.bodies[p].sign)
        expect(i.combust).toBe(c.dignity.combustion[p].combust)
        expect(Object.keys(x.bphs45[p])).toEqual(['key', 'grade', 'ruleId', 'conditions'])
        // restsOnVargaTest joined the section at the Wave 2A close (§11.3.8, the §11.3.1 flag)
        expect(Object.keys(x.phaladeepika3[p])).toEqual(['key', 'grade', 'ruleId', 'conditions', 'B', 'restsOnVargaTest'])
        const pd = x.phaladeepika3[p]
        const reachedNeutral = pd.conditions.includes('PD3.18/saumya-varga') || pd.conditions.includes('PD3.19/papa-varga')
        expect(pd.B !== null, `${h.id} ${p} B`).toBe(reachedNeutral)
        expect(pd.restsOnVargaTest, `${h.id} ${p} restsOnVargaTest`).toBe(reachedNeutral && !i.combust && !(i.retro && i.defeated))
        if (reachedNeutral) expect(i.rel).toBe('neutral')
        // malCo is listed in the order Su … Ke and never contains the graha itself
        expect(i.malCo).toEqual(PLANET_IDS.filter((q) => i.malCo.includes(q)))
        expect(i.malCo).not.toContain(p)
      }
      // the section is plain JSON (no undefined, no non-finite number)
      expect(JSON.parse(JSON.stringify(x))).toEqual(x)
    }
  })

  it('B uses the default varga rules whatever the profile\'s varga methods say (PD 3.4)', () => {
    const odd: DeepPartial<CalcSettings> = {
      vargas: { d2: { method: 'parivritti' }, d3: { method: 'jagannatha' }, parivrittiOverride: ['D9', 'D12', 'D30'] },
    }
    for (const h of H) {
      const a = dump(chartAt(h))
      const b = dump(chartAt(h, odd))
      expect(b.phaladeepika3).toEqual(a.phaladeepika3)
    }
  })

  it('relationshipMode naisargika: rel is the natural relation (H2 Moon in Gemini: Mercury is its natural friend)', () => {
    // [HAND] jaimini-misc §3.1: Mo→Me friend. Under panchadha Ge holds Mo with Me in Aq (9th: temporal enemy) →
    // neutral (fixture: Dīna / Khala B 1.5); under naisargika the relation is friend → Śānta (BPHS) / Mudita (PD).
    const h2 = H.find((h) => h.id === 'E7c-H2')
    if (h2 === undefined) throw new Error('E7c-H2 missing')
    const x = dump(chartAt(h2, { jaimini: { dignity: { relationshipMode: 'naisargika' } } }))
    expect(x.inputs.Mo.rel).toBe('friend')
    expect(x.bphs45.Mo).toEqual({ key: 'shanta', grade: 4, ruleId: 'BPHS45.8/mitra', conditions: ['BPHS45.8/mitra'] })
    expect(x.phaladeepika3.Mo).toEqual({ key: 'mudita', grade: 4, ruleId: 'PD3.18/suhrid', conditions: ['PD3.18/suhrid'], B: null, restsOnVargaTest: false })
    // naisargika has no great friend / great enemy
    for (const p of SEVEN_PLANET_IDS) expect(['greatFriend', 'greatEnemy']).not.toContain(x.inputs[p].rel)
  })
})

describe('E7a graha yuddha feeds Nipīḍita (astro-core §7.4; jaimini-misc §11.3.2 defeated)', () => {
  const H2 = FIX.handWorked.find((h) => h.id === 'E7c-H2')
  if (H2 === undefined) throw new Error('E7c-H2 missing')
  const byRule = H2.byVictorRule
  const excl = H2.excludeCombust
  if (byRule === undefined || excl === undefined) throw new Error('E7c-H2 byVictorRule / excludeCombust missing')
  const triple = (c: ChartResult): [PlanetId, PlanetId, PlanetId][] => c.dignity.yuddha.map((w) => [w.a, w.b, w.winner])

  it('the engine sees the fixture\'s war geometry: Jupiter ahead of Venus by 0.025°, Venus north and brighter', () => {
    const c = chartAt(H2)
    const d = signedDiff(c.bodies.Ju.lon, c.bodies.Ve.lon)
    const fixtureD = signedDiff(H2.positions.Ju, H2.positions.Ve) // +0.024859 from pyswisseph
    // the lesser/higherLongitude victors hang on this order: 0.01° is about 14 min of the pair's relative motion
    // (0.997°/day), so no ΔT model change can flip it (the instant is 36 min before the 05:35:54 UT conjunction)
    expect(fixtureD).toBeGreaterThan(0.01)
    expect(d).toBeGreaterThan(0.01)
    // the ΔT models differ by a few 0.01 s, i.e. < 1e-6° of the pair's relative motion; the fixture rounds to 1e-6°
    expect(Math.abs(d - fixtureD)).toBeLessThan(2e-6)
    const war = c.dignity.yuddha.find((w) => w.a === 'Ju' && w.b === 'Ve')
    if (war === undefined) throw new Error('no Ju/Ve war')
    expect(war.latB).toBeGreaterThan(war.latA)
    const mag = H2.magnitudes ?? {}
    expect(Math.abs((war.magA ?? Number.NaN) - (mag.Ju ?? Number.NaN))).toBeLessThan(1e-4)
    expect(Math.abs((war.magB ?? Number.NaN) - (mag.Ve ?? Number.NaN))).toBeLessThan(1e-4)
  })

  for (const rule of ['northernLatitude', 'lesserLongitude', 'higherLongitude', 'brightness'] as const) {
    it(`victorRule ${rule}: the wars and the Phaladīpikā states of the fixture; bphs45 unchanged`, () => {
      const want = byRule[rule]
      if (want === undefined) throw new Error(`no ${rule} record`)
      for (const scheme of ['bphs45', 'phaladeepika3'] as const) {
        const c = chartAt(H2, { core: { grahaYuddha: { victorRule: rule } }, jaimini: { avastha: { deeptadiScheme: scheme } } })
        expect(triple(c)).toEqual(want.wars)
        for (const w of c.dignity.yuddha) expect(w.rule).toBe(rule) // decided by the first step, no fallback
        const x = dump(c)
        for (const p of SEVEN_PLANET_IDS) expect(x.inputs[p].defeated, `${rule} ${p} defeated`).toBe(c.dignity.yuddha.some((w) => w.loser === p))
        for (const [p, key] of Object.entries(want.phaladeepika3) as [SevenPlanetId, string][]) expect(x.phaladeepika3[p].key, `${rule} PD ${p}`).toBe(key)
        for (const [p, key] of Object.entries(H2.expected.bphs45) as [PlanetId, string | null][]) {
          expect(x.bphs45[p as SevenPlanetId]?.key ?? null, `${rule} bphs45 ${p}`).toBe(key)
        }
        // the active scheme's ChartResult record agrees with the section
        const d = c.avasthas.deeptadi
        if (d === undefined) throw new Error('deeptadi not computed')
        for (const p of SEVEN_PLANET_IDS) expect(d.byPlanet[p]?.key, `${rule} ${scheme} ${p}`).toBe(x[scheme][p].key)
      }
    })
  }

  it('excludeCombust: the combust Me–Sa pair is an exclusion, Mercury is not defeated, no state changes', () => {
    const base = dump(chartAt(H2))
    const c = chartAt(H2, { core: { grahaYuddha: { excludeCombust: true } } })
    expect(triple(c)).toEqual(excl.wars)
    expect(c.dignity.yuddhaExcluded.map((e) => [e.a, e.b, e.reason])).toEqual(excl.excluded)
    const x = dump(c)
    expect(x.inputs.Me.defeated).toBe(false)
    expect(base.inputs.Me.defeated).toBe(true)
    // only the condition list of Mercury loses the war clause; every key is the same
    expect(x.phaladeepika3.Me.conditions).toEqual(['PD3.19/shatru-griha', 'PD3.19/asta'])
    expect(base.phaladeepika3.Me.conditions).toEqual(['PD3.19/graha-abhibhuta', 'PD3.19/shatru-griha', 'PD3.19/asta'])
    for (const scheme of ['bphs45', 'phaladeepika3'] as const) {
      for (const p of SEVEN_PLANET_IDS) expect(x[scheme][p].key, `${scheme} ${p}`).toBe(base[scheme][p].key)
    }
  })

  it('venusAlwaysWins: Venus wins its war by that rule; the states equal the default ones', () => {
    // astro-core §7.4.4: venusAlwaysWins is checked before the chain; Venus already wins Ju–Ve under northernLatitude
    const base = dump(chartAt(H2))
    const c = chartAt(H2, { core: { grahaYuddha: { venusAlwaysWins: true } } })
    const war = c.dignity.yuddha.find((w) => w.a === 'Ju' && w.b === 'Ve')
    expect(war?.winner).toBe('Ve')
    expect(war?.rule).toBe('venusAlwaysWins')
    expect(dump(c)).toEqual(base)
  })

  it('across real skies with a 10° orb: defeated is exactly E7a\'s loser set, an excluded pair defeats nobody', () => {
    // 1900–2100, deterministic: every victor rule, excludeCombust on and off. Expectations are E7a's own outputs on the
    // same chart, so this checks the wiring (§11.3.2 reads DignityResult.yuddha and nothing else), not the war rule.
    let a = 99 >>> 0
    const next = (): number => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const rules = ['northernLatitude', 'lesserLongitude', 'higherLongitude', 'brightness'] as const
    let wars = 0
    let excluded = 0
    let defeatedPd = 0
    for (let n = 0; n < 24; n++) {
      const jd = 2415020.5 + next() * 73049
      const rule = rules[n % 4] ?? 'northernLatitude'
      const excludeCombust = n % 8 >= 4
      const h = { ...H2, id: `r${n}`, instantUT: new Date((jd - JD_UNIX_EPOCH) * 86_400_000).toISOString() }
      const c = chartAt(h, { core: { grahaYuddha: { maxSeparationDeg: 10, victorRule: rule, excludeCombust } } })
      const x = dump(c)
      const losers = new Set<PlanetId>(c.dignity.yuddha.map((w) => w.loser))
      for (const p of SEVEN_PLANET_IDS) {
        expect(x.inputs[p].defeated, `${h.instantUT} ${rule} ${p}`).toBe(losers.has(p))
        expect(x.inputs[p].combust).toBe(c.dignity.combustion[p].combust)
        if (losers.has(p)) {
          expect(x.phaladeepika3[p].conditions).toContain('PD3.19/graha-abhibhuta')
          expect(x.phaladeepika3[p].grade).toBeGreaterThanOrEqual(7)
          defeatedPd++
        } else expect(x.phaladeepika3[p].conditions).not.toContain('PD3.19/graha-abhibhuta')
      }
      for (const e of c.dignity.yuddhaExcluded) {
        for (const q of [e.a, e.b]) if (!losers.has(q)) expect(x.inputs[q].defeated).toBe(false)
      }
      wars += c.dignity.yuddha.length
      excluded += c.dignity.yuddhaExcluded.length
    }
    // the sample really exercises wars, exclusions and Nipīḍita
    expect(wars).toBeGreaterThan(0)
    expect(excluded).toBeGreaterThan(0)
    expect(defeatedPd).toBeGreaterThan(0)
  })
})

describe('Mercury\'s nature feeds bphs45 Vikala through malCo (jaimini-misc §11.3.4, §11.3.9 Q10, DISPUTED)', () => {
  // E7c-H4 1916-04-08 12:00 UT: the Sun in Pisces with Mercury and Jupiter. Expected values are the fixture's
  // hand-applied byMercuryRule records (BPHS 3.11 'krūraḥ krūrayuto budhaḥ' = mercuryRule anyMalefic).
  const H4 = FIX.handWorked.find((h) => h.id === 'E7c-H4')
  if (H4 === undefined) throw new Error('E7c-H4 missing')
  const cases = H4.byMercuryRule?.cases
  if (cases === undefined) throw new Error('E7c-H4 byMercuryRule missing')

  it('the records cover the default, both tie rules, anyMalefic and the node switch; the default is the first', () => {
    const d = DEFAULT_CALC_SETTINGS.strength.common
    expect(cases[0]?.common).toEqual({ mercuryRule: d.mercuryRule, mercuryTieRule: d.mercuryTieRule, nodesCountForMercury: d.nodesCountForMercury })
    const has = (want: Partial<CalcSettings['strength']['common']>): boolean =>
      cases.some((k) => Object.entries(want).every(([key, v]) => k.common[key as keyof typeof want] === v))
    for (const want of [{ mercuryTieRule: 'benefic' }, { mercuryTieRule: 'malefic' }, { mercuryRule: 'anyMalefic' }, { mercuryRule: 'anyMalefic', nodesCountForMercury: false }] as const) {
      expect(has(want), JSON.stringify(want)).toBe(true)
    }
    // BPHS 3.11 (anyMalefic) makes the Sun Vikala; the default leaves it Dīna
    expect(cases[0]?.Su.bphs45).toBe('dina')
    expect(cases.find((k) => k.common.mercuryRule === 'anyMalefic')?.Su.bphs45).toBe('vikala')
  })

  for (const k of cases) {
    it(`${JSON.stringify(k.common)}: Mercury ${k.Me}, the Sun ${k.Su.bphs45}; nothing else changes`, () => {
      const base = dump(chartAt(H4))
      const c = chartAt(H4, { strength: { common: k.common } })
      // the nature the chart shows (E10a) is the one Dīptādi reads (§11.3.1)
      expect(deeptadiChartInputs(c).natures.Me).toBe(k.Me)
      if (c.natures !== undefined) expect(c.natures.byPlanet.Me.nature).toBe(k.Me)
      const x = dump(c)
      expect(x.inputs.Su.malCo).toEqual(k.Su.malCo)
      expect(x.bphs45.Su.key).toBe(k.Su.bphs45)
      expect(x.bphs45.Su.conditions).toEqual(k.Su.conditions)
      for (const p of SEVEN_PLANET_IDS) if (p !== 'Su') expect(x.bphs45[p], `bphs45 ${p}`).toEqual(base.bphs45[p])
      expect(x.phaladeepika3).toEqual(base.phaladeepika3)
      const d = chartAt(H4, { strength: { common: k.common }, jaimini: { avastha: { deeptadiScheme: 'bphs45' } } }).avasthas.deeptadi
      expect(d?.byPlanet.Su?.key).toBe(k.Su.bphs45)
    })
  }
})

describe('the Moon\'s nature feeds bphs45 Vikala through malCo (jaimini-misc §11.3.9 Q11, DISPUTED; no setting)', () => {
  // E7c-H4 1916-04-08 12:00 UT: the Moon in Gemini with Saturn, 67.14° ahead of the Sun. Expected values are the
  // fixture's hand-applied byMoonNature record (Aṣṭamī rule, Raman §53 / AIFAS-SB p. 18: benefic for 84 ≤ e < 264).
  const H4 = FIX.handWorked.find((h) => h.id === 'E7c-H4')
  if (H4 === undefined) throw new Error('E7c-H4 missing')
  const rec = H4.byMoonNature?.ashtami
  if (rec === undefined) throw new Error('E7c-H4 byMoonNature missing')
  const norm360 = (x: number): number => ((x % 360) + 360) % 360

  it('the engine sees e = 67.14°: waxing (benefic by the pakṣa split, the default), before Śukla Aṣṭamī (malefic by the Aṣṭamī rule)', () => {
    const c = chartAt(H4)
    const e = norm360(c.bodies.Mo.lon - c.bodies.Su.lon)
    expect(Math.abs(e - rec.e)).toBeLessThan(1e-3)
    expect(e < 180).toBe(true)
    expect(e >= 84 && e < 264).toBe(false)
    expect(deeptadiChartInputs(c).natures.Mo).toBe('benefic')
    if (c.natures !== undefined) expect(c.natures.byPlanet.Mo.nature).toBe('benefic')
    // the default leaves Saturn Pramudita (fixture expected)
    expect(dump(c).bphs45.Sa.key).toBe(H4.expected.bphs45.Sa)
  })

  it('with the Aṣṭamī natures: Saturn gains Mo in malCo and is Vikala; every other input and state is unchanged', () => {
    const c = chartAt(H4)
    const base = deeptadiChartInputs(c)
    const byPlanet = {} as NaturesResult['byPlanet']
    for (const p of PLANET_IDS) {
      const nature = p === 'Ra' || p === 'Ke' ? 'malefic' : p === 'Mo' || p === 'Me' ? rec.natures[p] : base.natures[p]
      byPlanet[p] = { nature, ruleId: 'test', basis: { coTenants: [], tieBreakUsed: false } }
    }
    const x = deeptadiChartInputs({ ...c, natures: { byPlanet } })
    expect(x.natures.Mo).toBe('malefic')
    expect(x.natures.Me).toBe(base.natures.Me) // the Moon is not among Mercury's co-tenants
    for (const p of SEVEN_PLANET_IDS) {
      expect(deeptadiInputs(p, x).malCo, `malCo ${p}`).toEqual(rec.malCo[p] ?? deeptadiInputs(p, base).malCo)
    }
    for (const scheme of ['bphs45', 'phaladeepika3'] as const) {
      for (const p of SEVEN_PLANET_IDS) {
        const want = scheme === 'bphs45' ? (rec.bphs45[p] ?? H4.expected.bphs45[p]) : H4.expected.phaladeepika3[p]
        expect(evaluateDeeptadi(scheme, p, x)?.key, `${scheme} ${p}`).toBe(want)
      }
    }
    for (const [path, list] of Object.entries(rec.conditions)) {
      const [scheme, p] = path.split('.') as ['bphs45' | 'phaladeepika3', SevenPlanetId]
      expect(evaluateDeeptadi(scheme, p, x)?.conditions, path).toEqual(list)
    }
  })
})

describe('real-sky vectors through the engine (E7c-P08, E7c-P10, E7c-B20 to E7c-B23)', () => {
  const vec = (id: string): RealSkyVector => {
    const v = FIX.vectors.find((x) => x.id === id)
    if (v === undefined) throw new Error(`${id} missing`)
    return v
  }

  for (const id of ['E7c-P08', 'E7c-P10', 'E7c-B20', 'E7c-B21', 'E7c-B22', 'E7c-B23']) {
    it(`${id}: the engine's inputs and both states equal the vector (default settings)`, () => {
      const v = vec(id)
      const p = v.input.planet
      const c = chartAtPlace(v.input.instantUT, 28.6139)
      expect(Math.abs(signedDiff(c.bodies[p].lon, v.input.lon))).toBeLessThan(1e-4)
      const x = dump(c)
      expect(x.inputs[p].malCo).toEqual(v.input.malCo)
      expect(x.inputs[p].combust).toBe(v.input.combust)
      expect(x.inputs[p].retro).toBe(v.input.retro)
      expect(x.inputs[p].defeated).toBe(v.input.defeated)
      if (v.input.rel !== null) expect(x.inputs[p].rel).toBe(v.input.rel)
      for (const scheme of ['bphs45', 'phaladeepika3'] as const) {
        const got = x[scheme][p]
        expect({ key: got.key, ruleId: got.ruleId, conditions: got.conditions }, scheme).toEqual(v.expected[scheme])
      }
    })
  }

  it('E7c-P10: Jupiter is combust by every measure (longitude, kālāṃśa at each latitude) and invisible; Kopa / Vikala', () => {
    const v = vec('E7c-P10')
    const m = v.measures
    if (m === undefined) throw new Error('E7c-P10 measures missing')
    const orb = DEFAULT_CALC_SETTINGS.core.combustion.orbs.Ju.direct
    for (const [latText, [oa, od]] of Object.entries(m.kalamsha)) {
      const lat = Number(latText)
      for (const measure of ['longitude', 'kalamsha'] as const) {
        const c = chartAtPlace(v.input.instantUT, lat, { core: { combustion: { measure } } })
        const ju = c.dignity.combustion.Ju
        const at = `${measure} at ${lat}°`
        expect(ju.combust, at).toBe(true)
        expect(ju.orbDeg, at).toBe(orb)
        expect(ju.measure, at).toBe(measure)
        // the fixture's distances are raw pyswisseph, rounded to 1e-4; the engine picks ascension or descension
        if (measure === 'longitude') expect(Math.abs(ju.distanceDeg - m.longitude), at).toBeLessThan(1e-4)
        else expect(Math.min(Math.abs(ju.distanceDeg - oa), Math.abs(ju.distanceDeg - od)), at).toBeLessThan(1e-3)
        const x = dump(c)
        expect(x.bphs45.Ju.key, at).toBe(v.expected.bphs45.key)
        expect(x.phaladeepika3.Ju.key, at).toBe(v.expected.phaladeepika3.key)
      }
      expect(Math.max(oa, od)).toBeLessThan(orb)
    }
    const c = chartAtPlace(v.input.instantUT, 28.6139)
    const sep = skySeparation(c.bodies.Ju.lon, c.bodies.Ju.lat, c.bodies.Su.lon, c.bodies.Su.lat)
    expect(Math.abs(sep - m.angularSeparation)).toBeLessThan(1e-3)
    expect(sep).toBeLessThan(orb)
  })

  it('E7c-P08: Venus 8.41° north of the Sun is visible on the sky (8.415° > 8° orb), combust only by the orb measures', () => {
    const v = vec('E7c-P08')
    const orb = DEFAULT_CALC_SETTINGS.core.combustion.orbs.Ve.retrograde
    const c = chartAtPlace(v.input.instantUT, 28.6139)
    expect(Math.abs(c.bodies.Ve.lat - (v.input.lat?.Ve ?? Number.NaN))).toBeLessThan(1e-4)
    const sep = skySeparation(c.bodies.Ve.lon, c.bodies.Ve.lat, c.bodies.Su.lon, c.bodies.Su.lat)
    expect(Math.abs(sep - 8.4151)).toBeLessThan(1e-3) // the vector's note (pyswisseph: 8.4151)
    expect(sep).toBeGreaterThan(orb)
    // in ecliptic longitude (the default) and in kālāṃśa at New Delhi (ascension 7.573°, descension 0.965°) it is combust
    expect(c.dignity.combustion.Ve.combust).toBe(true)
    const k = chartAtPlace(v.input.instantUT, 28.6139, { core: { combustion: { measure: 'kalamsha' } } }).dignity.combustion.Ve
    expect(k.measure).toBe('kalamsha')
    expect(k.combust).toBe(true)
    expect(Math.min(Math.abs(k.distanceDeg - 7.573), Math.abs(k.distanceDeg - 0.965))).toBeLessThan(1e-3)
  })
})

describe('natural natures come from ChartResult.natures when it is computed', () => {
  it('a chart carrying natures uses them (malCo and B follow)', () => {
    const h2 = FIX.handWorked.find((h) => h.id === 'E7c-H2')
    if (h2 === undefined) throw new Error('E7c-H2 missing')
    const c = chartAt(h2)
    const flip = (n: 'benefic' | 'malefic'): 'benefic' | 'malefic' => (n === 'benefic' ? 'malefic' : 'benefic')
    const base = deeptadiChartInputs(c)
    // E10a's record: same shape as ChartResult.natures; here Mercury is made benefic and the Moon malefic
    const byPlanet = {} as NaturesResult['byPlanet']
    for (const p of PLANET_IDS) {
      const nature = p === 'Ra' || p === 'Ke' ? 'malefic' : p === 'Me' || p === 'Mo' ? flip(base.natures[p]) : base.natures[p]
      byPlanet[p] = { nature, ruleId: 'test', basis: { coTenants: [], tieBreakUsed: false } }
    }
    const natures: NaturesResult = { byPlanet }
    const withNatures = deeptadiChartInputs({ ...c, natures })
    expect(withNatures.natures.Me).toBe(flip(base.natures.Me))
    expect(withNatures.natures.Mo).toBe(flip(base.natures.Mo))
    // H2: Mercury (malefic by §B0.3) was a malefic co-tenant of the Sun in Aquarius; made benefic, it is not
    expect(deeptadiInputs('Su', base).malCo).toEqual(['Me', 'Sa'])
    expect(deeptadiInputs('Su', withNatures).malCo).toEqual(['Sa'])
  })

  it('without ChartResult.natures the §B0.3 rule gives the fixture natures (H1: waning Moon and Mercury malefic)', () => {
    const h1 = FIX.handWorked.find((h) => h.id === 'E7c-H1')
    if (h1 === undefined) throw new Error('E7c-H1 missing')
    const c = chartAt(h1)
    const n = deeptadiChartInputs(c.natures === undefined ? c : { ...c, natures: undefined }).natures
    expect({ Mo: n.Mo, Me: n.Me }).toEqual({ Mo: 'malefic', Me: 'malefic' })
  })
})

describe('jaimini-misc §11.3.1 restsOnVargaTest on a computed chart', () => {
  // 1980-03-15 06:45 IST (01:15 UT), Chennai, `phaladeepika3`. Positions (pyswisseph, Lahiri): Su Pi 1.035, Mo Aq
  // 6.469, Ma Le 5.467 R, Me Aq 14.888 R, Ju Le 9.285 R, Ve Ar 15.63, Sa Le 29.995 R, Ra Le 4.396. Natures (§B0.3):
  // Ju, Ve benefic; Mo waning, Me (with Mo and Ke) malefic. By hand (§11.3.5):
  //   Su in Pi (Ju neutral to Su): D1 Pi Ju +1, D2 Cn Mo 0, D3 Pi Ju +½, D9 Cn Mo 0, D12 Pi Ju +½, D30 Ve +½: B = 2.5,
  //     Śānta; the other verdict is Khala: marked.
  //   Ma in Le (Su neutral to Ma): D1 Su, D2 Su, D3 Su, D9 Ta Ve +½, D12 Li Ve +½, D30 Sa: B = 1, Khala, raised by
  //     retrogression to Śakta; the other verdict, Śānta, stays Śānta: marked.
  //   Ju in Le (Su neutral to Ju): D1 Su, D2 Su, D3 Su, D9 Ge Me, D12 Sc Ma, D30 Sa: B = 0, Khala → Śakta: marked.
  //   Mo, Me (Aq, Saturn an enemy), Ve (Ar, Mars an enemy) and Sa (Le, the Sun a great enemy): no varga test.
  it('Su, Ma and Ju are marked; the others are not', () => {
    const c = computeChartForInstant(
      { id: '1980-03-15 Chennai', jd_ut: jdOf('1980-03-15T01:15:00Z'), lat: 13.0878, lon: 80.2785, alt: 14, tz_offset_hours: 5.5 },
      mergeCalcSettings({ jaimini: { avastha: { deeptadiScheme: 'phaladeepika3' } } }),
      sweDeltaTSeconds,
    )
    const d = c.avasthas.deeptadi
    if (d === undefined) throw new Error('no Dīptādi section')
    const marked = SEVEN_PLANET_IDS.filter((p) => d.byPlanet[p]?.restsOnVargaTest === true)
    expect(marked).toEqual(['Su', 'Ma', 'Ju'])
    expect(SEVEN_PLANET_IDS.map((p) => d.byPlanet[p]?.key)).toEqual(['shanta', 'suduhkhita', 'shakta', 'shakta', 'shakta', 'suduhkhita', 'shakta'])
    // absent, never false, where the state does not rest on the test
    for (const p of SEVEN_PLANET_IDS) if (!marked.includes(p)) expect(d.byPlanet[p] !== null && 'restsOnVargaTest' in d.byPlanet[p]).toBe(false)
    // the dump carries the same flag (false where ChartResult omits it); B as worked above
    const x = dump(c).phaladeepika3
    expect(SEVEN_PLANET_IDS.map((p) => [x[p].B, x[p].restsOnVargaTest])).toEqual([
      [2.5, true], [null, false], [1, true], [null, false], [0, true], [null, false], [null, false],
    ])
    // the bphs45 scheme has no varga test: never marked
    const b = computeChartForInstant(
      { id: '1980-03-15 Chennai', jd_ut: jdOf('1980-03-15T01:15:00Z'), lat: 13.0878, lon: 80.2785, alt: 14, tz_offset_hours: 5.5 },
      mergeCalcSettings({}),
      sweDeltaTSeconds,
    )
    for (const p of SEVEN_PLANET_IDS) expect(b.avasthas.deeptadi?.byPlanet[p]?.restsOnVargaTest).toBeUndefined()
  })
})

describe('settings', () => {
  it('the default scheme is bphs45 (jaimini-misc §11.3.1)', () => {
    expect(DEFAULT_CALC_SETTINGS.jaimini.avastha.deeptadiScheme).toBe('bphs45')
  })
})
