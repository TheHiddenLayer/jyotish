/**
 * UT-7.2 per-item keys of the Wave 2A residue close-out (ruling W14: "varies" is decided per shown fact, by the engine,
 * and never by a card-wide tag over rows that cannot vary). Each vector is hand-worked from pyswisseph positions
 * (Lahiri) and named in its spec row (docs/spec/unknown-time.md); each is also checked against known-time charts of the
 * same day, so a key is listed where its fact moves and only there.
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, PlanetId, ShashtiamsaInfo } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart } from '@engine/index'
import { bodyPositions, lagnaAndMc, trueObliquity } from '@engine/ephemeris'
import { norm, placeGeo } from '@engine/math'
import { shashtiamsa } from '@engine/vargas'
import { knownChartAt, S } from './helpers'

const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }
const SYDNEY = { name: 'Sydney', lat: -33.8688, lon: 151.2093, elevation: 58, tz: 'Australia/Sydney' }
const unknown = (y: number, m: number, d: number, place: ChartInput['place'] = CHENNAI): ChartInput => ({
  name: 'w14 items',
  dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
  place,
  timeMode: 'zone',
  timeKnown: false,
})
const chartOf = (input: ChartInput, s: CalcSettings = S()): ChartResult => computeChart(input, s, { sensitivity: false })
const keysOf = (c: ChartResult): Set<string> => new Set(c.indeterminate ?? [])
/** The sampled instants of the unknown-time window [U0, U1): U0 + j(U1 − U0)/n, j = 0..n−1, and U1 − 1e-9 d. */
function dayInstants(input: ChartInput, n: number, s: CalcSettings = S()): number[] {
  const w = chartOf(input, s).unknownTime?.window
  if (w === undefined) throw new Error('no window')
  const ts = Array.from({ length: n }, (_, j) => w.start + (j * (w.end - w.start)) / n)
  ts.push(w.end - 1e-9)
  return ts
}
// A full known-time chart costs about 10 ms alone and four times that under gate-all.sh's three lanes, and consecutive
// tests walk the same day (Chennai 1980-03-15 at n = 288 in arudhas, argalā and Aṣṭakavarga): the last walk is kept for
// the next test that asks for it. One walk only: 289 charts hold 189 MB of heap (measured after gc), so the file's 3090
// walked charts kept together would hold about 2 GB. The tests only read the charts.
let lastWalk: { key: string; day: readonly ChartResult[] } | undefined
/** Known-time charts at the `dayInstants`. */
function overDay(input: ChartInput, n: number, s: CalcSettings = S()): readonly ChartResult[] {
  const key = JSON.stringify([input, n, s])
  if (lastWalk?.key === key) return lastWalk.day
  lastWalk = undefined
  const day = dayInstants(input, n, s).map((t) => knownChartAt(input, s, t))
  lastWalk = { key, day }
  return day
}
/**
 * The nine grahas' Ṣaṣṭyaṃśa at the `dayInstants`, without the rest of the chart: vargas §5.1 reads the graha's
 * sidereal longitude alone, and `computeChartAt` takes it from `bodyPositions` and maps it through `shashtiamsa`
 * (vargas.ts `computeVargas`), so this is the chart's `vargas.shashtiamsa` (proved below against full charts at every
 * instant where a value changes). A 1441-instant walk of full charts took 15 s alone and 63 s under gate-all.sh, past
 * the 60 s test timeout; this one takes well under a second.
 */
function d60OverDay(input: ChartInput, n: number, s: CalcSettings = S()): Record<PlanetId, ShashtiamsaInfo>[] {
  const geo = placeGeo(input.place)
  return dayInstants(input, n, s).map((t) => {
    const b = bodyPositions(t, geo, s)
    return Object.fromEntries(PLANET_IDS.map((P) => [P, shashtiamsa(b[P].lon, s)])) as Record<PlanetId, ShashtiamsaInfo>
  })
}
const values = <C, T>(day: readonly C[], f: (c: C) => T): Set<T> => new Set(day.map(f))

describe('strength.shadbala.saptavargaja.<P>: the total, decided per cell as the sum of the seven scores (UT-7.2, ruling W14)', () => {
  const totalKeys = (c: ChartResult): string[] => [...keysOf(c)].filter((k) => /^strength\.shadbala\.saptavargaja\.(Su|Mo|Ma|Me|Ju|Ve|Sa)$/.test(k)).sort()
  const movedTotals = (day: readonly ChartResult[]): string[] =>
    SEVEN_PLANET_IDS.filter((P) => values(day, (x) => x.strength.shadbala?.[P].saptavargaja ?? null).size > 1).map((P) => `strength.shadbala.saptavargaja.${P}`).sort()

  it('Chennai 1980-03-15: Mercury reaches Aq 15° (about 01:12 IST); D2 2 → 20 and D12 20 → 2 cancel, 84 all day: the two vargas listed, the total not', () => {
    const k = keysOf(chartOf(unknown(1980, 3, 15)))
    expect(['saptavargaja.D2.Me', 'saptavargaja.D12.Me', 'saptavargaja.Me'].map((x) => k.has(`strength.shadbala.${x}`))).toEqual([true, true, false])
    const day = overDay(unknown(1980, 3, 15), 288)
    expect(values(day, (x) => x.strength.shadbala?.Me.saptavargaja)).toEqual(new Set([84]))
    expect(values(day, (x) => x.strength.shadbala?.Me.saptavargajaByVarga.join())).toEqual(new Set(['4,2,30,20,4,20,4', '4,20,30,20,4,2,4']))
    expect(totalKeys(chartOf(unknown(1980, 3, 15)))).toEqual(movedTotals(day))
  })

  it('Sydney 2062-04-08: Venus reaches Aq 10° (about 22:11 AEST); D3 +10, D9 +6, D12 −10, D30 −6, 89 all day: four vargas listed, the total not', () => {
    const input = unknown(2062, 4, 8, SYDNEY)
    const k = keysOf(chartOf(input))
    expect(['D3', 'D9', 'D12', 'D30'].map((V) => k.has(`strength.shadbala.saptavargaja.${V}.Ve`))).toEqual([true, true, true, true])
    expect(k.has('strength.shadbala.saptavargaja.Ve')).toBe(false)
    const day = overDay(input, 288)
    expect(values(day, (x) => x.strength.shadbala?.Ve.saptavargaja)).toEqual(new Set([89]))
    expect(values(day, (x) => x.strength.shadbala?.Ve.saptavargajaByVarga.join())).toEqual(new Set(['10,10,10,15,4,30,10', '10,10,20,15,10,20,4']))
    expect(totalKeys(chartOf(input))).toEqual(movedTotals(day))
  })

  it('the row key strength.shadbala.saptavargaja only with some graha’s total', () => {
    for (const input of [unknown(1980, 3, 15), unknown(2062, 4, 8, SYDNEY)]) {
      const c = chartOf(input)
      expect(keysOf(c).has('strength.shadbala.saptavargaja')).toBe(totalKeys(c).length > 0)
    }
  })
})

describe('vargas.shashtiamsa.<P>.nature: the D60 nature alone, listed only when it takes two values (UT-7.2, ruling W14)', () => {
  const D60 = (c: ChartResult): Set<string> => new Set([...keysOf(c)].filter((k) => k.startsWith('vargas.shashtiamsa.')))
  // vargas §5.1 numbers (Santhanam): odd sign p + 1, even sign 60 − p, p = floor(2d)
  const hand: Record<string, [number[], 'M' | 'B' | 'BM']> = {
    Su: [[59, 58, 57], 'BM'], // Pi 0.76° → 1.75°: #59 Bhramana (M), #58 Payodhi (B), #57 Amrita (B)
    Mo: [[], 'BM'], // Aq 2.28° → 17.28°: #5 Yaksha (B) … #35 Yama (M)
    Ma: [[12, 11], 'M'], // Le 5.55° → 5.27°: #12 Purishaka, #11 Maya
    Me: [[31, 30], 'M'], // Aq 15.02° → 14.58°: #31 Mrityu, #30 Gulika
    Ju: [[19], 'B'], // Le 9.32° → 9.20°: #19 Mridu
    Ve: [[31, 32, 33], 'M'], // Ar 15.32° → 16.42°: #31 Mrityu, #32 Kaala, #33 Davagni
    Sa: [[60], 'B'], // Vi 0.02° (even, #60) → Le 29.94° (odd, #60): Chandrarekha
    Ra: [[9], 'M'], // Le 4.41° → 4.36°: #9 Garala
    Ke: [[9], 'M'], // Aq 4.41° → 4.36°
  }
  const phaladeepika = (): CalcSettings => ({ ...S(), vargas: { ...S().vargas, shashtiamsa: { natureSource: 'phaladeepika' as const } } })

  it('the D60 walk of the tests below is the full chart’s: vargas.shashtiamsa of known-time charts at every instant where a graha’s value changes, the one before it, every 48th and the last', () => {
    for (const [s, n] of [
      [S(), 1440],
      [phaladeepika(), 288],
    ] as const) {
      const input = unknown(1980, 3, 15)
      const ts = dayInstants(input, n, s)
      const light = d60OverDay(input, n, s)
      const at = new Set([0, ts.length - 1])
      for (let j = 1; j < ts.length; j++) {
        if (j % 48 === 0) at.add(j)
        if (JSON.stringify(light[j]) !== JSON.stringify(light[j - 1])) [j - 1, j].forEach((i) => at.add(i))
      }
      expect(at.size, s.vargas.shashtiamsa.natureSource).toBeGreaterThan(60) // the Moon alone crosses about 30 parts
      for (const j of at) {
        const full = knownChartAt(input, s, ts[j] as number).vargas.shashtiamsa
        expect(Object.fromEntries(PLANET_IDS.map((P) => [P, full[P]])), `${s.vargas.shashtiamsa.natureSource} #${j}`).toEqual(light[j])
      }
    }
  })

  it('Chennai 1980-03-15 (Santhanam): Ma, Me, Ve change number within malefic parts; Su and Mo change nature; Ju, Sa, Ra, Ke keep one number', () => {
    const k = D60(chartOf(unknown(1980, 3, 15)))
    const listed = (P: string): [boolean, boolean] => [k.has(`vargas.shashtiamsa.${P}`), k.has(`vargas.shashtiamsa.${P}.nature`)]
    expect(Object.fromEntries(Object.keys(hand).map((P) => [P, listed(P)]))).toEqual({
      Su: [true, true],
      Mo: [true, true],
      Ma: [true, false],
      Me: [true, false],
      Ju: [false, false],
      Ve: [true, false],
      Sa: [false, false],
      Ra: [false, false],
      Ke: [false, false],
    })
    expect(k.has('vargas.shashtiamsa.As.nature')).toBe(true)
    const day = d60OverDay(unknown(1980, 3, 15), 1440)
    for (const [P, [numbers, nature]] of Object.entries(hand)) {
      const seen = values(day, (x) => x[P as PlanetId])
      if (numbers.length > 0) expect([...new Set([...seen].map((v) => v.number))].sort(), P).toEqual([...numbers].sort())
      const natures = new Set([...seen].map((v) => (v.nature === 'malefic' ? 'M' : 'B')))
      expect([...natures].sort().join(''), P).toBe(nature)
      expect(k.has(`vargas.shashtiamsa.${P}.nature`), P).toBe(natures.size > 1)
    }
  })

  it('under natureSource phaladeepika (numbers not reversed in even signs, natures swapped): Saturn Vi #1 → Le #60 lists the number', () => {
    const s = phaladeepika()
    const k = D60(chartOf(unknown(1980, 3, 15), s))
    expect(k.has('vargas.shashtiamsa.Sa')).toBe(true)
    const day = d60OverDay(unknown(1980, 3, 15), 288, s)
    for (const P of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
      expect(k.has(`vargas.shashtiamsa.${P}.nature`), P).toBe(values(day, (x) => x[P].nature).size > 1)
    }
  })
})

describe('strength.ahargana and strength.moonPakshaBenefic: the Kāla context values (UT-7.2 strength keys, The context)', () => {
  const GREENWICH = { name: 'Greenwich', lat: 51.4769, lon: 0, elevation: 46, tz: 'Europe/London' }
  const moonMode = (mode: 'alwaysBenefic' | 'ramanAshtami' | 'byNature'): CalcSettings => {
    const s = S()
    return { ...s, strength: { ...s.strength, shadbala: { ...s.strength.shadbala, paksha: { ...s.strength.shadbala.paksha, moonMode: mode } } } }
  }

  it('Chennai 1980-03-15 and -16: the local mean date turns at 00:08:53 IST (λ 80.2785° E), A 714,404,152,474 → 475 → 476; the Abda and Māsa lords hold', () => {
    for (const [d, A] of [
      [15, [714404152474, 714404152475]],
      [16, [714404152475, 714404152476]],
    ] as const) {
      const input = unknown(1980, 3, d)
      const k = keysOf(chartOf(input))
      expect(k.has('strength.ahargana'), String(d)).toBe(true)
      expect([...k].some((x) => /^strength\.shadbala\.(abda|masa)/.test(x)), String(d)).toBe(false)
      const day = overDay(input, 96)
      expect([...values(day, (x) => x.strength.context?.ahargana)].sort(), String(d)).toEqual([...A])
      // A mod 360 and mod 30 (34 → 35, 4 → 5 on the 15th): no new year or month, so Saturn's year and the Moon's month
      expect(values(day, (x) => `${x.strength.context?.abdaLord}/${x.strength.context?.masaLord}`), String(d)).toEqual(new Set(['Sa/Mo']))
    }
  })

  it('on the meridian of Greenwich in GMT the local mean date turns at the window’s ends under julday (not listed), 0.179 s after its start under utcToJd (listed)', () => {
    const input = unknown(2020, 1, 15, GREENWICH)
    const s = S()
    const julday: CalcSettings = { ...s, core: { ...s.core, time: { ...s.core.time, jdConversion: 'julday' } } }
    const w = chartOf(input, julday).unknownTime?.window
    expect([w?.start, w?.end]).toEqual([2458863.5, 2458864.5])
    expect(keysOf(chartOf(input, julday)).has('strength.ahargana')).toBe(false)
    expect(values(overDay(input, 96, julday), (x) => x.strength.context?.ahargana).size).toBe(1)
    const u = chartOf(input).unknownTime?.window
    expect((2458863.5 - (u?.start ?? 0)) * 86400).toBeCloseTo(0.179, 3)
    expect(keysOf(chartOf(input)).has('strength.ahargana')).toBe(true)
    expect((knownChartAt(input, s, u?.start ?? 0).strength.context?.ahargana ?? 0) + 1).toBe(knownChartAt(input, s, (u?.start ?? 0) + 1e-5).strength.context?.ahargana)
  })

  it('the Moon’s own Pakṣa value: e reaches 264° at 17:06:14 IST on 1980-03-09 and 84° at 06:05:20 IST on 1980-03-23 (ramanAshtami); 1980-03-15 holds under every mode', () => {
    const cases: [number, 'alwaysBenefic' | 'ramanAshtami' | 'byNature', boolean][] = [
      [9, 'ramanAshtami', true],
      [23, 'ramanAshtami', true],
      [9, 'alwaysBenefic', false],
      [9, 'byNature', false],
      [15, 'ramanAshtami', false],
      [15, 'byNature', false],
    ]
    for (const [d, mode, listed] of cases) {
      const s = moonMode(mode)
      const input = unknown(1980, 3, d)
      expect(keysOf(chartOf(input, s)).has('strength.moonPakshaBenefic'), `${d} ${mode}`).toBe(listed)
      expect(values(overDay(input, 96, s), (x) => x.strength.context?.moonPakshaBenefic).size > 1, `${d} ${mode}`).toBe(listed)
    }
  })
})

/** The keys whose fact takes more than one value over the known-time charts `day` (`facts` names each fact's value). */
function movedKeys(day: readonly ChartResult[], facts: (c: ChartResult) => Record<string, unknown>): string[] {
  const seen = new Map<string, Set<string>>()
  for (const c of day) {
    for (const [k, v] of Object.entries(facts(c))) {
      let s = seen.get(k)
      if (s === undefined) seen.set(k, (s = new Set()))
      s.add(JSON.stringify(v))
    }
  }
  return [...seen].filter(([, s]) => s.size > 1).map(([k]) => k).sort()
}
const listedWith = (c: ChartResult, re: RegExp): string[] => [...keysOf(c)].filter((k) => re.test(k)).sort()

describe('karakas.<role>, karakas.karakamsha, karakas.<P>.advancement: per fact, by the state walk (UT-7.1(d), UT-7.2)', () => {
  const roleFacts = (c: ChartResult): Record<string, unknown> => {
    const out: Record<string, unknown> = { 'karakas.karakamsha': c.karakas.karakamsha?.candidates }
    for (const a of c.karakas.assignments) {
      const k = `karakas.${a.karaka}`
      out[k] = [...((out[k] as string[] | undefined) ?? []), a.planet].filter((p) => p !== null).sort()
    }
    return out
  }

  it('Chennai 1980-03-15: Saturn enters Leo at 05:07:39 IST, AK Rāhu (Le 4.41°, 25.59) → Saturn (29.99), kārakāṃśa Ta → Sg', () => {
    const c = chartOf(unknown(1980, 3, 15))
    const k = keysOf(c)
    expect(['karakas', 'karakas.AK', 'karakas.karakamsha'].map((x) => k.has(x))).toEqual([true, true, true])
    const day = overDay(unknown(1980, 3, 15), 288)
    expect(values(day, (x) => x.karakas.assignments.find((a) => a.karaka === 'AK')?.planet)).toEqual(new Set(['Ra', 'Sa']))
    expect(values(day, (x) => x.karakas.karakamsha?.candidates.map((cc) => cc.d9Sign).join())).toEqual(new Set(['1', '8']))
    expect(listedWith(c, /^karakas\.[A-Za-z/]+$/).filter((x) => !/^karakas\.(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra)$/.test(x))).toEqual(movedKeys(day, roleFacts))
    // the advancement: every participant's degrees move
    expect(listedWith(c, /\.advancement$/)).toEqual(['Ju', 'Ma', 'Me', 'Mo', 'Ra', 'Sa', 'Su', 'Ve'].map((p) => `karakas.${p}.advancement`))
  })

  it('Chennai 2010-04-05, 1990-06-10, 1995-01-20: some roles move while the AK and the kārakāṃśa hold all day', () => {
    for (const [y, m, d] of [
      [2010, 4, 5],
      [1990, 6, 10],
      [1995, 1, 20],
    ] as const) {
      const c = chartOf(unknown(y, m, d))
      const k = keysOf(c)
      expect([k.has('karakas'), k.has('karakas.AK'), k.has('karakas.karakamsha')], `${y}-${m}-${d}`).toEqual([true, false, false])
      const day = overDay(unknown(y, m, d), 288)
      expect(listedWith(c, /^karakas\.[A-Za-z/]+$/).filter((x) => x !== 'karakas'), `${y}-${m}-${d}`).toEqual(movedKeys(day, roleFacts))
    }
  })
})

describe('arudhas.<K>.*, argala.*: per fact, by the state walk (UT-7.1(d), UT-7.2)', () => {
  it('Chennai 1980-03-15: Scorpio’s co-lord Ketu (rule 5) → Mars (rule 1) when Saturn joins him in Leo; D1 and D9 keys = the facts that move', () => {
    const c = chartOf(unknown(1980, 3, 15))
    const day = overDay(unknown(1980, 3, 15), 288)
    expect(values(day, (x) => `${x.arudhas.coLords.scorpio.lord}:${x.arudhas.coLords.scorpio.rule}`)).toEqual(new Set(['Ke:5', 'Ma:1']))
    for (const K of ['D1', 'D9'] as const) {
      const facts = (x: ChartResult): Record<string, unknown> => {
        const set = x.arudhas.byVarga?.[K]
        if (set === undefined) throw new Error('no set')
        const out: Record<string, unknown> = {
          [`arudhas.${K}.UL`]: [set.ul, set.ulHouse],
          [`arudhas.${K}.colord.scorpio`]: [set.coLords.scorpio.lord, set.coLords.scorpio.rule],
          [`arudhas.${K}.colord.aquarius`]: [set.coLords.aquarius.lord, set.coLords.aquarius.rule],
        }
        for (const p of set.padas) {
          out[`arudhas.${K}.A${p.house}`] = [p.sign, p.exceptionApplied]
          out[`arudhas.${K}.A${p.house}.lord`] = p.lordUsed
        }
        return out
      }
      expect(listedWith(c, new RegExp(`^arudhas\\.${K}\\.`)), K).toEqual(movedKeys(day, facts))
    }
    expect(keysOf(c).has('arudhas')).toBe(true)
  })

  it('argalā: every reference and pair moves on a full day (the Lagna passes every sign); the keys equal the moved facts', () => {
    const c = chartOf(unknown(1980, 3, 15))
    const day = overDay(unknown(1980, 3, 15), 288)
    const facts = (x: ChartResult): Record<string, unknown> => {
      const out: Record<string, unknown> = {}
      for (const at of x.argala?.byReference ?? []) {
        out[`argala.${at.reference}`] = at
        for (const e of at.entries) out[`argala.${at.reference}.${e.houses.join('/')}`] = e
      }
      return out
    }
    const moved = movedKeys(day, facts)
    expect(moved.length).toBe(13 * 6)
    expect(listedWith(c, /^argala\./)).toEqual(moved)
    expect(keysOf(c).has('argala')).toBe(true)
  })
})

describe('ashtakavarga.*: per value, by the state walk (UT-7.1(d), UT-7.2)', () => {
  const avFacts = (x: ChartResult): Record<string, unknown> => {
    const av = x.ashtakavarga
    const out: Record<string, unknown> = {}
    for (const T of SEVEN_PLANET_IDS) {
      for (let s = 0; s < 12; s++) {
        out[`ashtakavarga.bav.${T}.${s}`] = av.bav[T][s]
        out[`ashtakavarga.trikona.${T}.${s}`] = av.trikona[T][s]
        out[`ashtakavarga.ekadhipatya.${T}.${s}`] = av.ekadhipatya[T][s]
      }
      out[`ashtakavarga.trikona.${T}.total`] = av.trikona[T].reduce((a, b) => a + b, 0)
      out[`ashtakavarga.ekadhipatya.${T}.total`] = av.ekadhipatya[T].reduce((a, b) => a + b, 0)
      for (const part of ['rasi', 'graha', 'shodhya'] as const) out[`ashtakavarga.pinda.${T}.${part}`] = av.pinda[T][part]
    }
    for (let s = 0; s < 12; s++) out[`ashtakavarga.sav.${s}`] = av.sav[s]
    for (const C of [...SEVEN_PLANET_IDS, 'As'] as const) out[`ashtakavarga.prastara.${C}`] = SEVEN_PLANET_IDS.map((T) => av.prastara[T][C])
    for (const T of SEVEN_PLANET_IDS) for (const C of [...SEVEN_PLANET_IDS, 'As'] as const) for (let s = 0; s < 12; s++) out[`ashtakavarga.prastara.${T}.${C}.${s}`] = av.prastara[T][C][s]
    return out
  }

  it('Chennai 1980-03-15: prastāra rows of the Lagna and Saturn only; 1980-03-16: the Moon and the Lagna; every key = a value that moves; never a raw BAV total', () => {
    for (const [d, rows] of [
      [15, ['As', 'Sa']],
      [16, ['As', 'Mo']],
    ] as const) {
      const c = chartOf(unknown(1980, 3, d))
      expect(listedWith(c, /^ashtakavarga\.prastara\.\w\w$/), String(d)).toEqual(rows.map((C) => `ashtakavarga.prastara.${C}`))
      const day = overDay(unknown(1980, 3, d), 288)
      expect(listedWith(c, /^ashtakavarga\./), String(d)).toEqual(movedKeys(day, avFacts))
      expect(values(day, (x) => SEVEN_PLANET_IDS.map((T) => x.ashtakavarga.bav[T].reduce((a, b) => a + b, 0)).join()).size, String(d)).toBe(1)
      expect(keysOf(c).has('ashtakavarga'), String(d)).toBe(true)
    }
  })
})

describe('dignity.aspects.<X>.full / .partial and vargas.<K>.occupants.<s>: by the state walk (UT-7.1(d), UT-7.2)', () => {
  it('Chennai 1980-03-16 (the Moon Aq → Pi at 20:04:48 IST): Jupiter’s Le loses her full dṛṣṭi, Venus’s Ar her ¼, the Sun’s Pi holds; D1 occupants of Aq and Pi only', () => {
    const c = chartOf(unknown(1980, 3, 16))
    const k = keysOf(c)
    expect(['Ju.full', 'Ve.partial', 'Su.full', 'Su.partial'].map((x) => k.has(`dignity.aspects.${x}`))).toEqual([true, true, false, false])
    const day = overDay(unknown(1980, 3, 16), 288)
    const aspFacts = (x: ChartResult): Record<string, unknown> => {
      const out: Record<string, unknown> = {}
      const on = (X: string, to: number): void => {
        const recs = x.dignity.grahaAspects.filter((a) => a.toSign === to && a.from !== X)
        out[`dignity.aspects.${X}.full`] = recs.filter((a) => a.grade === 1).map((a) => a.from)
        out[`dignity.aspects.${X}.partial`] = recs.filter((a) => a.grade < 1).map((a) => [a.from, a.grade])
      }
      for (const P of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) on(P, x.bodies[P].sign)
      on('As', x.lagna.sign)
      return out
    }
    expect(listedWith(c, /^dignity\.aspects\./)).toEqual(movedKeys(day, aspFacts))
    expect(listedWith(c, /^vargas\.D1\.occupants\./)).toEqual(['vargas.D1.occupants.10', 'vargas.D1.occupants.11'])
    for (const K of ['D1', 'D9'] as const) {
      const occ = (x: ChartResult): Record<string, unknown> => {
        const out: Record<string, unknown> = {}
        const pos = x.vargas.charts[K]?.positions ?? {}
        for (let s = 0; s < 12; s++) out[`vargas.${K}.occupants.${s}`] = (['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).filter((P) => pos[P]?.sign === s)
        return out
      }
      expect(listedWith(c, new RegExp(`^vargas\\.${K}\\.occupants\\.`)), K).toEqual(movedKeys(day, occ))
    }
  })
})

// Added (Wave 2A residue, ruling W14): at |φ| ≥ 66° Λ was every sign, so at Tromsø the Aṣṭakavarga grid marked twelve
// cells that hold all day (read with a Lagna in Gemini or Sagittarius, which never rise there). The Lagna walk follows
// the Lagna through its two flips a day (UT-7.1(d)).
describe('the Lagna walk beyond the polar circle: Λ is the signs the Lagna takes (UT-7.1(d))', () => {
  const TROMSO = { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 10, tz: 'Europe/Oslo' }
  const input = unknown(2026, 7, 21, TROMSO)

  it('Tromsø 2026-07-21 (pyswisseph, hand-worked): the flips where the ARMC reaches 301.18° and 238.82°, the MC on the horizon; Ge and Sg never rise', () => {
    const c = chartOf(input)
    const w = c.unknownTime?.window
    if (w === undefined) throw new Error('no window')
    const geo = { lat: TROMSO.lat, lon: TROMSO.lon, elevation: TROMSO.elevation }
    const rad = Math.PI / 180
    const eps = trueObliquity((w.start + w.end) / 2)
    expect(eps).toBeCloseTo(23.43799, 5)
    // sin θ = −cos ε·cos φ / (sin φ·sin ε) = −0.85559: θ = 238.82° and 301.18°
    const ratio = -(Math.cos(eps * rad) * Math.cos(TROMSO.lat * rad)) / (Math.sin(TROMSO.lat * rad) * Math.sin(eps * rad))
    expect(ratio).toBeCloseTo(-0.85559, 5)
    // pyswisseph: 00:53:56.52 and 20:41:17.33 CEST; the engine's ΔT is 0.24 s larger (SE 2.10.04), so its clock reads
    // the same ARMC 0.24 s later
    for (const [sec, before, after, root] of [
      [53 * 60 + 56.76, 274.8047, 94.8047, norm(Math.asin(ratio) / rad)],
      [(20 * 60 + 41) * 60 + 17.58, 216.7343, 36.7343, 180 - Math.asin(ratio) / rad],
    ] as const) {
      let x = w.start + (sec - 30) / 86400
      let y = w.start + (sec + 30) / 86400
      for (let k = 0; k < 60; k++) {
        const m = (x + y) / 2
        if (lagnaAndMc(m, geo, S()).armc >= root) y = m
        else x = m
      }
      const t = (x + y) / 2
      expect((t - w.start) * 86400, String(sec)).toBeCloseTo(sec, 1)
      // just before, the Lagna rests on the MC; just after it stands at the MC + 180°
      expect(lagnaAndMc(t - 0.05 / 86400, geo, S()).lagna, String(sec)).toBeCloseTo(before, 3)
      expect(lagnaAndMc(t + 0.05 / 86400, geo, S()).lagna, String(sec)).toBeCloseTo(after, 3)
      expect(lagnaAndMc(t, geo, S()).mc, String(sec)).toBeCloseTo(before, 3)
    }
    // sidereal Gemini is tropical 84.23° … 114.23° (ayanāṃśa 24.228°): |δ| ≥ asin(sin ε·sin 114.23°) = 21.27° > 90° − φ
    expect(Math.asin(Math.sin(eps * rad) * Math.sin(114.228 * rad)) / rad).toBeGreaterThan(90 - TROMSO.lat + 0.9)
    const day = overDay(input, 288)
    expect([...values(day, (x) => x.lagna.sign)].sort((a, b) => a - b)).toEqual([0, 1, 3, 4, 5, 6, 7, 9, 10, 11])
  })

  it('Tromsø 2026-07-21: the twelve Aṣṭakavarga keys that read a Lagna in Ge or Sg alone are not listed; every ashtakavarga, arudhas.D1, argala and dṛṣṭi key moves', () => {
    const c = chartOf(input)
    const k = keysOf(c)
    const twelve = [
      ...['Ju.6', 'Ma.10', 'Me.5', 'Me.8', 'Mo.8', 'Su.2', 'Su.8', 'Ve.3'].map((x) => `ashtakavarga.ekadhipatya.${x}`),
      ...['Ma.10', 'Me.5', 'Su.2', 'Ve.3'].map((x) => `ashtakavarga.trikona.${x}`),
    ]
    expect(twelve.filter((x) => k.has(x))).toEqual([])
    const day = overDay(input, 288)
    const facts = (x: ChartResult): Record<string, unknown> => {
      const out: Record<string, unknown> = {}
      const av = x.ashtakavarga
      for (const T of SEVEN_PLANET_IDS) {
        for (let s = 0; s < 12; s++) {
          out[`ashtakavarga.bav.${T}.${s}`] = av.bav[T][s]
          out[`ashtakavarga.trikona.${T}.${s}`] = av.trikona[T][s]
          out[`ashtakavarga.ekadhipatya.${T}.${s}`] = av.ekadhipatya[T][s]
        }
        out[`ashtakavarga.trikona.${T}.total`] = av.trikona[T].reduce((a, b) => a + b, 0)
        out[`ashtakavarga.ekadhipatya.${T}.total`] = av.ekadhipatya[T].reduce((a, b) => a + b, 0)
        for (const part of ['rasi', 'graha', 'shodhya'] as const) out[`ashtakavarga.pinda.${T}.${part}`] = av.pinda[T][part]
      }
      for (let s = 0; s < 12; s++) out[`ashtakavarga.sav.${s}`] = av.sav[s]
      for (const C of [...SEVEN_PLANET_IDS, 'As'] as const) out[`ashtakavarga.prastara.${C}`] = SEVEN_PLANET_IDS.map((T) => av.prastara[T][C])
      for (const T of SEVEN_PLANET_IDS) for (const C of [...SEVEN_PLANET_IDS, 'As'] as const) for (let s = 0; s < 12; s++) out[`ashtakavarga.prastara.${T}.${C}.${s}`] = av.prastara[T][C][s]
      const set = x.arudhas.byVarga?.D1 ?? x.arudhas
      out['arudhas.D1.UL'] = [set.ul, set.ulHouse]
      out['arudhas.D1.colord.scorpio'] = [set.coLords.scorpio.lord, set.coLords.scorpio.rule]
      out['arudhas.D1.colord.aquarius'] = [set.coLords.aquarius.lord, set.coLords.aquarius.rule]
      for (const p of set.padas) {
        out[`arudhas.D1.A${p.house}`] = [p.sign, p.exceptionApplied]
        out[`arudhas.D1.A${p.house}.lord`] = p.lordUsed
      }
      for (const at of x.argala?.byReference ?? []) {
        out[`argala.${at.reference}`] = at
        for (const e of at.entries) out[`argala.${at.reference}.${e.houses.join('/')}`] = e
      }
      const on = (X: string, to: number): void => {
        const recs = x.dignity.grahaAspects.filter((a) => a.toSign === to && a.from !== X)
        out[`dignity.aspects.${X}.full`] = recs.filter((a) => a.grade === 1).map((a) => a.from)
        out[`dignity.aspects.${X}.partial`] = recs.filter((a) => a.grade < 1).map((a) => [a.from, a.grade])
      }
      for (const P of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) on(P, x.bodies[P].sign)
      on('As', x.lagna.sign)
      return out
    }
    expect(listedWith(c, /^(ashtakavarga|arudhas\.D1|argala|dignity\.aspects)\./)).toEqual(movedKeys(day, facts))
  }, 120_000)
})

describe('DashaSeedCandidate.indeterminate and .arcs: the facts over a candidate span (UT-6.4)', () => {
  const NEW_DELHI = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
  // pyswisseph 2.10.03, Lahiri: seconds after U0 = 00:00 IST of the Moon's D9 changes (spec UT-6.4 vector)
  const D9_CHANGES = [5292.94, 24473.48, 43628.43, 62767.55, 81900.58]

  it('New Delhi 2025-10-08: Budha [00:00, 01:28:12.94) keeps the Moon vargottama in Mīna; Ketu at Le 22°27′ at both ends', () => {
    const c = chartOf(unknown(2025, 10, 8, NEW_DELHI))
    const u = c.unknownTime
    if (u === undefined) throw new Error('no record')
    const vim = u.dashaCandidates.filter((x) => x.system === 'vimshottari')
    expect(vim.map((x) => x.seedLord)).toEqual(['Me', 'Ke', 'Ve'])
    const [budha, ketu] = vim as [(typeof vim)[0], (typeof vim)[0]]
    expect((budha.utWindow.end - u.window.start) * 86400).toBeCloseTo(D9_CHANGES[0] as number, 1)
    expect((ketu.utWindow.end - u.window.start) * 86400).toBeCloseTo(D9_CHANGES[4] as number, 1)
    for (const k of ['vargas.vargottama.D9.Mo', 'bodies.Mo.sign']) {
      expect(keysOf(c).has(k), k).toBe(true)
      expect(budha.indeterminate?.includes(k), k).toBe(false)
    }
    // the Moon's D9 sign and pada hold over Budha's span (Revatī 4, Pisces 26°40′–30°) and move over Ketu's
    for (const k of ['vargas.D9.Mo.sign', 'bodies.Mo.pada']) {
      expect(budha.indeterminate?.includes(k), k).toBe(false)
      expect(ketu.indeterminate?.includes(k), k).toBe(true)
    }
    const ke = budha.arcs?.Ke
    if (ke === undefined) throw new Error('no arc')
    const dm = (x: number): string => `${Math.floor(x / 30)}:${Math.floor(x % 30)}°${Math.floor(((x % 30) % 1) * 60)}′`
    expect([dm(ke.lo), dm(ke.hi)]).toEqual(['4:22°27′', '4:22°27′'])
    // the whole-window candidate (Aṣṭottarī Rāhu) carries the chart's own lists
    const ash = u.dashaCandidates.find((x) => x.system === 'ashtottari')
    expect(ash?.utWindow).toEqual(u.window)
    expect(ash?.indeterminate).toEqual(c.indeterminate)
    expect(ash?.arcs).toEqual(u.arcs)
  })

  it('every candidate span: the Moon’s sign, nakṣatra, pada, D9 sign and vargottama keys = what known-time charts in the span see move; a span lists no more than the day', () => {
    const input = unknown(2025, 10, 8, NEW_DELHI)
    const s = S()
    const c = chartOf(input, s)
    const day = keysOf(c)
    for (const x of c.unknownTime?.dashaCandidates ?? []) {
      const { start, end } = x.utWindow
      // the last point 86 ms before the end: an end before U1 is a computed transition (10 ms bracket)
      const ts = Array.from({ length: 96 }, (_, j) => start + (j * (end - start)) / 96)
      ts.push(end - 1e-6)
      const known = ts.map((t) => knownChartAt(input, s, t))
      const facts: Record<string, (k: ChartResult) => unknown> = {
        'bodies.Mo.sign': (k) => k.bodies.Mo.sign,
        'bodies.Mo.nakshatra': (k) => k.bodies.Mo.nakshatra.index,
        'bodies.Mo.pada': (k) => k.bodies.Mo.nakshatra.padaIndex,
        'vargas.D9.Mo.sign': (k) => k.vargas.charts.D9?.positions.Mo?.sign,
        'vargas.vargottama.D9.Mo': (k) => k.vargas.vargottama.D9?.Mo,
      }
      for (const [k, f] of Object.entries(facts)) {
        expect(x.indeterminate?.includes(k), `${x.system} ${x.seedLord} ${k}`).toBe(values(known, f).size > 1)
      }
      for (const k of x.indeterminate ?? []) expect(day.has(k), `${x.system} ${x.seedLord} ${k} not in the day's keys`).toBe(true)
    }
  })
})

describe('unknownTime.vargaDegArcs[K][P]: the range of vargaDeg over the window (UT-8)', () => {
  it('Chennai 1980-03-16 (pyswisseph, hand-worked): Saturn D9 28.73…29.44, Jupiter D30 24.54…25.22, Mars D30 29.99…31.60 (across 5°), the Sun D9 15.76…24.73, the Moon D9 every value', () => {
    const u = chartOf(unknown(1980, 3, 16)).unknownTime
    const r = u?.vargaDegArcs
    if (r === undefined) throw new Error('no vargaDegArcs')
    const at = (K: 'D9' | 'D30', P: 'Sa' | 'Ju' | 'Ma' | 'Su' | 'Mo'): [number, number] => {
      const x = r[K]?.[P]
      if (x === undefined) throw new Error(`${K} ${P}`)
      return [Math.round(x.lo * 100) / 100, Math.round(x.hi * 100) / 100]
    }
    expect(at('D9', 'Sa')).toEqual([28.73, 29.44])
    expect(at('D30', 'Ju')).toEqual([24.54, 25.22])
    expect(at('D30', 'Ma')).toEqual([29.99, 31.6])
    expect(at('D9', 'Su')).toEqual([15.76, 24.73])
    expect(r.D9?.Mo).toEqual({ lo: 0, hi: 30 })
    // every K of the chart's vargas
    expect(Object.keys(r).sort()).toEqual(Object.keys(chartOf(unknown(1980, 3, 16)).vargas.charts).sort())
  })

  it('every vargaDeg a known-time chart takes in the window lies in its range; a range without a station or wrap is the two ends’ values', () => {
    for (const [input, s] of [
      [unknown(1980, 3, 16), S()],
      [unknown(1966, 8, 16, SYDNEY), S()],
      [unknown(1980, 3, 15), S({ vargas: { experimental: true, parivrittiOverride: ['D30', 'D45'] } })],
    ] as const) {
      const c = chartOf(input, s)
      const r = c.unknownTime?.vargaDegArcs
      if (r === undefined) throw new Error('no vargaDegArcs')
      const day = overDay(input, 96, s)
      for (const [K, byP] of Object.entries(r)) {
        for (const [P, x] of Object.entries(byP ?? {})) {
          const seen = day.map((k) => k.vargas.charts[K as 'D9']?.positions[P as 'Su']?.vargaDeg as number)
          for (const v of seen) expect(v >= x.lo - 1e-9 ? v <= x.hi + 1e-9 : v + 30 <= x.hi + 1e-9, `${K} ${P} ${v} in [${x.lo}, ${x.hi}]`).toBe(true)
          const arc = c.unknownTime?.arcs[P as 'Su']
          if (arc !== undefined && arc.stations.length === 0 && x.hi <= 30 && !(x.lo === 0 && x.hi === 30)) {
            const ends = [seen[0] as number, seen[seen.length - 1] as number].sort((a, b) => a - b)
            expect(x.lo, `${K} ${P} lo`).toBeCloseTo(ends[0] as number, 6)
            expect(x.hi, `${K} ${P} hi`).toBeCloseTo(ends[1] as number, 6)
          }
        }
      }
    }
  })
})
