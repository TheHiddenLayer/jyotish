/**
 * UT-7.2 keys of the Wave 2A residue (ruling W14: a fact that varies over the birth day is marked wherever it is stated,
 * a fact that cannot vary never is) and the UT-8 latitude range. Each vector is hand-worked from pyswisseph positions
 * (Lahiri) and named in the spec row (docs/spec/unknown-time.md); each is also checked against known-time charts of
 * the same day, so a key is flagged where the fact moves and only there (the sweep's precision aside).
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, VargaPosition } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart } from '@engine/index'
import { knownChartAt, S } from './helpers'

const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }
const TROMSO = { name: 'Tromso', lat: 69.6489, lon: 18.95508, elevation: 0, tz: 'Europe/Oslo' }
const unknown = (y: number, m: number, d: number, place: ChartInput['place'] = CHENNAI): ChartInput => ({
  name: 'w14 keys',
  dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
  place,
  timeMode: 'zone',
  timeKnown: false,
})
const chartOf = (input: ChartInput, s: CalcSettings = S()): ChartResult => computeChart(input, s, { sensitivity: false })
const keysOf = (c: ChartResult): Set<string> => new Set(c.indeterminate ?? [])
/** Known-time charts at U0 + j(U1 − U0)/n, j = 0..n−1, and at U1 − 1e-9 d. */
function overDay(input: ChartInput, n: number, s: CalcSettings = S()): ChartResult[] {
  const w = chartOf(input, s).unknownTime?.window
  if (w === undefined) throw new Error('no window')
  const ts = Array.from({ length: n }, (_, j) => w.start + (j * (w.end - w.start)) / n)
  ts.push(w.end - 1e-9)
  return ts.map((t) => knownChartAt(input, s, t))
}
const GRAHA = /^(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)$/
const position = (c: ChartResult, K: string, P: string): VargaPosition | undefined => (c.vargas.charts as Record<string, { positions: Record<string, VargaPosition> } | undefined>)[K]?.positions[P]
const values = <T>(day: readonly ChartResult[], f: (c: ChartResult) => T): Set<T> => new Set(day.map(f))

/** The `vargas.<K>.<P>.dignity` and `.sameAsD1` keys of the nine grahas whose value moves over the day. */
function movedVargaKeys(c: ChartResult, day: readonly ChartResult[], suffix: 'dignity' | 'sameAsD1'): string[] {
  const out: string[] = []
  for (const [K, ch] of Object.entries(c.vargas.charts)) {
    if (ch === undefined || (suffix === 'sameAsD1' && K === 'D1')) continue
    for (const P of Object.keys(ch.positions)) {
      if (!GRAHA.test(P)) continue
      const v = (x: ChartResult): unknown => (suffix === 'dignity' ? position(x, K, P)?.dignity?.display : position(x, K, P)?.sign === position(x, 'D1', P)?.sign)
      if (values(day, v).size > 1) out.push(`vargas.${K}.${P}.${suffix}`)
    }
  }
  return out.sort()
}
const flaggedVargaKeys = (c: ChartResult, suffix: string): string[] =>
  [...keysOf(c)].filter((k) => k.endsWith(`.${suffix}`) && /^vargas\.D\d+\.(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\./.test(k)).sort()

describe('vargas.<K>.<P>.dignity: the label shown (UT-7.2, ruling W14)', () => {
  it('Chennai 1980-03-16: the Moon moves Aq → Pi and is Śatru in both (her lord Saturn 7th, Jupiter 6th, both natural neutrals); not listed', () => {
    const c = chartOf(unknown(1980, 3, 16))
    const k = keysOf(c)
    expect([k.has('bodies.Mo.sign'), k.has('vargas.D1.Mo'), k.has('vargas.D1.Mo.dignity')]).toEqual([true, true, false])
    const day = overDay(unknown(1980, 3, 16), 96)
    expect(values(day, (x) => x.bodies.Mo.sign)).toEqual(new Set([10, 11]))
    expect(values(day, (x) => [x.bodies.Sa.sign, x.bodies.Ju.sign].join())).toEqual(new Set(['4,4']))
    expect(values(day, (x) => position(x, 'D1', 'Mo')?.dignity?.display)).toEqual(new Set(['enemy']))
    // the record's lord and tatkālika move with her sign; the label does not
    expect(values(day, (x) => position(x, 'D1', 'Mo')?.dignity?.lord)).toEqual(new Set(['Sa', 'Ju']))
  })

  it('Chennai 1980-03-25: the Moon moves Ge → Cn (from 08:58 IST), Sama under Mercury then her own sign; listed', () => {
    const c = chartOf(unknown(1980, 3, 25))
    expect(keysOf(c).has('vargas.D1.Mo.dignity')).toBe(true)
    const day = overDay(unknown(1980, 3, 25), 96)
    expect(values(day, (x) => position(x, 'D1', 'Mo')?.dignity?.display)).toEqual(new Set(['neutral', 'own']))
  })

  it('every varga and graha: flagged exactly where the label moves at some of 289 known-time charts (1980-03-16, 1980-03-25)', () => {
    for (const d of [16, 25]) {
      const c = chartOf(unknown(1980, 3, d))
      const day = overDay(unknown(1980, 3, d), 288)
      expect(flaggedVargaKeys(c, 'dignity')).toEqual(movedVargaKeys(c, day, 'dignity'))
    }
  })
})

describe('vargas.<K>.<P>.sameAsD1: the K sign is the D1 sign (UT-7.2, ruling W14)', () => {
  it('Chennai 1980-03-15: Saturn moves Vi → Le and keeps Cancer in D2 and D24 and Taurus in D10; not listed', () => {
    const c = chartOf(unknown(1980, 3, 15))
    const k = keysOf(c)
    expect(['vargas.D2.Sa', 'vargas.D10.Sa', 'vargas.D24.Sa'].map((x) => k.has(x))).toEqual([true, true, true])
    expect(['vargas.D2.Sa.sameAsD1', 'vargas.D10.Sa.sameAsD1', 'vargas.D24.Sa.sameAsD1'].map((x) => k.has(x))).toEqual([false, false, false])
    const day = overDay(unknown(1980, 3, 15), 96)
    expect(values(day, (x) => x.bodies.Sa.sign)).toEqual(new Set([4, 5]))
    expect(['D2', 'D10', 'D24'].map((K) => [...values(day, (x) => position(x, K, 'Sa')?.sign)])).toEqual([[3], [1], [3]])
  })

  it('Chennai 1980-03-25: the Moon keeps Cancer in D2 and enters Cancer in D1; sameAsD1 listed, the D2 sign not', () => {
    const k = keysOf(chartOf(unknown(1980, 3, 25)))
    expect([k.has('vargas.D2.Mo.sameAsD1'), k.has('vargas.D2.Mo.sign')]).toEqual([true, false])
    const day = overDay(unknown(1980, 3, 25), 96)
    expect(values(day, (x) => position(x, 'D2', 'Mo')?.sign)).toEqual(new Set([3]))
    expect(values(day, (x) => x.bodies.Mo.sign)).toEqual(new Set([2, 3]))
  })

  it('every varga but D1 and every graha: flagged exactly where it moves at some of 289 known-time charts (1980-03-15); the Lagna always', () => {
    const c = chartOf(unknown(1980, 3, 15))
    expect(flaggedVargaKeys(c, 'sameAsD1')).toEqual(movedVargaKeys(c, overDay(unknown(1980, 3, 15), 288), 'sameAsD1'))
    const k = keysOf(c)
    for (const K of Object.keys(c.vargas.charts)) if (K !== 'D1') expect(k.has(`vargas.${K}.As.sameAsD1`), K).toBe(true)
    expect(k.has('vargas.D1.Mo.sameAsD1')).toBe(false)
  })
})

describe('upagrahas.<name> and upagrahas.<name>.sign: the Sun-based points (UT-7.2, ruling W14)', () => {
  const FIVE = ['dhuma', 'vyatipata', 'parivesha', 'indrachapa', 'upaketu'] as const
  const signKeys = (c: ChartResult): string[] => FIVE.filter((u) => keysOf(c).has(`upagrahas.${u}.sign`))
  const movedSigns = (day: readonly ChartResult[]): string[] => FIVE.filter((u) => values(day, (x) => Math.floor(x.upagrahas[u] / 30)).size > 1)

  it('Chennai 1980-03-16: Dhūma Cn 15.08° → 16.08°; every longitude listed, no sign', () => {
    const c = chartOf(unknown(1980, 3, 16))
    for (const u of FIVE) expect(keysOf(c).has(`upagrahas.${u}`), u).toBe(true)
    expect(signKeys(c)).toEqual([])
    const day = overDay(unknown(1980, 3, 16), 96)
    expect(movedSigns(day)).toEqual([])
    expect(values(day, (x) => Math.floor(x.upagrahas.dhuma / 30))).toEqual(new Set([3]))
  })

  it('Chennai 1980-03-31: the Sun passes 16°40′ of Pisces; Dhūma, Vyatīpāta, Pariveṣa and Indracāpa change sign, Upaketu not', () => {
    const c = chartOf(unknown(1980, 3, 31))
    expect(signKeys(c)).toEqual(['dhuma', 'vyatipata', 'parivesha', 'indrachapa'])
    const day = overDay(unknown(1980, 3, 31), 96)
    expect(movedSigns(day)).toEqual(['dhuma', 'vyatipata', 'parivesha', 'indrachapa'])
    expect(['dhuma', 'vyatipata', 'parivesha', 'indrachapa'].map((u) => [...values(day, (x) => Math.floor(x.upagrahas[u as 'dhuma'] / 30))])).toEqual([
      [3, 4],
      [8, 7],
      [2, 1],
      [9, 10],
    ])
  })

  it('Chennai 1980-03-14: the Mīna saṃkrānti; Upaketu (λ_Su − 30°) alone changes sign, Cp → Aq', () => {
    const c = chartOf(unknown(1980, 3, 14))
    expect(signKeys(c)).toEqual(['upaketu'])
    const day = overDay(unknown(1980, 3, 14), 96)
    expect(movedSigns(day)).toEqual(['upaketu'])
    expect(values(day, (x) => Math.floor(x.upagrahas.upaketu / 30))).toEqual(new Set([9, 10]))
  })
})

describe('strength.shadbala.<C>.<P>, strength.shadbala.saptavargaja.<V>.<P>, strength.ishtaKashta.<P> (UT-7.2, ruling W14)', () => {
  /** The per-graha strength keys whose value moves over `day`. */
  function moved(day: readonly ChartResult[]): string[] {
    const out: string[] = []
    const sb = (x: ChartResult, P: string): Record<string, unknown> | null => (x.strength.shadbala === null ? null : (x.strength.shadbala[P as 'Su'] as unknown as Record<string, unknown>))
    const C = ['uchcha', 'saptavargaja', 'ojayugma', 'kendradi', 'drekkana', 'sthana', 'dig', 'natonnata', 'paksha', 'tribhaga', 'abda', 'masa', 'vara', 'hora', 'ayana', 'yuddha', 'kala', 'cheshta', 'naisargika', 'drik', 'total', 'required']
    for (const P of SEVEN_PLANET_IDS) {
      for (const c of C) if (values(day, (x) => sb(x, P)?.[c] ?? null).size > 1) out.push(`strength.shadbala.${c}.${P}`)
      ;['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'].forEach((V, i) => {
        if (values(day, (x) => (sb(x, P)?.['saptavargajaByVarga'] as number[] | undefined)?.[i] ?? null).size > 1) out.push(`strength.shadbala.saptavargaja.${V}.${P}`)
      })
      if (values(day, (x) => JSON.stringify([sb(x, P)?.['ishta'], sb(x, P)?.['kashta']])).size > 1) out.push(`strength.ishtaKashta.${P}`)
    }
    return out.sort()
  }
  const perGraha = (c: ChartResult): string[] => [...keysOf(c)].filter((k) => /^strength\..*\.(Su|Mo|Ma|Me|Ju|Ve|Sa)$/.test(k)).sort()

  it('Chennai 1980-03-16: the vectors of the spec paragraph', () => {
    const c = chartOf(unknown(1980, 3, 16))
    const k = keysOf(c)
    const has = (x: string): boolean => k.has(`strength.shadbala.${x}`)
    expect([...k].filter((x) => /^strength\.shadbala\.vara\./.test(x)).sort()).toEqual(['strength.shadbala.vara.Sa', 'strength.shadbala.vara.Su'])
    expect([...k].filter((x) => /^strength\.shadbala\.(yuddha|abda|masa|naisargika|required)/.test(x))).toEqual([])
    expect([has('ojayugma.Ju'), has('saptavargaja.Sa'), has('saptavargaja.D2.Su'), has('natonnata.Me'), has('tribhaga.Ju')]).toEqual([false, false, true, false, false])
    for (const r of ['sthana', 'dig', 'kala', 'cheshta', 'drik', 'total']) expect(has(r), r).toBe(true)
    expect(k.has('strength.ishtaKashta')).toBe(true)
    const day = overDay(unknown(1980, 3, 16), 96)
    expect(values(day, (x) => x.strength.context?.varaLord)).toEqual(new Set(['Sa', 'Su']))
    expect(values(day, (x) => JSON.stringify([x.strength.context?.abdaLord, x.strength.context?.masaLord])).size).toBe(1)
    // the Sun's D2 lord, the Moon: 12th from him (friend + friend: great friend, 20), then in his sign (enemy + friend: 10)
    expect(values(day, (x) => x.strength.shadbala?.Su.saptavargajaByVarga[1])).toEqual(new Set([20, 10]))
  })

  it('every graha key flagged exactly where its value moves at some of 289 known-time charts (1980-03-16); the row keys with them', () => {
    const c = chartOf(unknown(1980, 3, 16))
    expect(perGraha(c)).toEqual(moved(overDay(unknown(1980, 3, 16), 288)))
    const k = keysOf(c)
    for (const x of perGraha(c)) expect(k.has(x.replace(/\.(Su|Mo|Ma|Me|Ju|Ve|Sa)$/, '')), x).toBe(true)
  })

  it('sunMoonCheshta raman: the Sun’s and the Moon’s Ceṣṭā are 0 at every hour; not listed', () => {
    const s = S({ strength: { shadbala: { sunMoonCheshta: 'raman' } } })
    const k = keysOf(chartOf(unknown(1980, 3, 16), s))
    expect(['Su', 'Mo', 'Ma'].map((P) => k.has(`strength.shadbala.cheshta.${P}`))).toEqual([false, false, true])
    expect(values(overDay(unknown(1980, 3, 16), 24, s), (x) => JSON.stringify([x.strength.shadbala?.Su.cheshta, x.strength.shadbala?.Mo.cheshta]))).toEqual(new Set(['[0,0]']))
  })

  it('Tromsø 2026-11-22: the day has a sunrise and a sunset but its night no next sunrise; the record exists at noon only, so every key is listed', () => {
    const c = chartOf(unknown(2026, 11, 22, TROMSO))
    expect(c.strength.shadbala).not.toBeNull()
    const k = keysOf(c)
    for (const P of SEVEN_PLANET_IDS) for (const x of ['naisargika', 'required', 'saptavargaja.D1']) expect(k.has(`strength.shadbala.${x}.${P}`), `${x}.${P}`).toBe(true)
    const day = overDay(unknown(2026, 11, 22, TROMSO), 48)
    expect(values(day, (x) => x.strength.shadbala === null)).toEqual(new Set([true, false]))
  })
})

describe('unknownTime.arcs[P].latLo, latHi: the latitude range (UT-8)', () => {
  const arcSec = (x: number | undefined): number => (x as number) * 3600

  it('Chennai 1980-03-16: the Sun −0.1872″ … −0.0518″ and the Moon −8555.6″ … −3835.9″ (falling all day); the nodes 0', () => {
    const a = chartOf(unknown(1980, 3, 16)).unknownTime?.arcs
    if (a === undefined) throw new Error('no arcs')
    expect(arcSec(a.Su.latLo)).toBeCloseTo(-0.1872, 4)
    expect(arcSec(a.Su.latHi)).toBeCloseTo(-0.0518, 4)
    expect(arcSec(a.Mo.latLo)).toBeCloseTo(-8555.6, 1)
    expect(arcSec(a.Mo.latHi)).toBeCloseTo(-3835.9, 1)
    expect([a.Ra.latLo, a.Ra.latHi, a.Ke.latLo, a.Ke.latHi]).toEqual([0, 0, 0, 0])
    // both of the Sun's ends read 0°00′00″ at the arc-second
    expect([Math.round(arcSec(a.Su.latLo)), Math.round(arcSec(a.Su.latHi))].map(Math.abs)).toEqual([0, 0])
  })

  it('Chennai 1980-04-04: the Moon turns north of both ends (+5°07′56.1″ at about 18:29 IST); 1980-04-17: Mercury south of both', () => {
    for (const [d, P, lo, hi] of [
      [4, 'Mo', 18224.6, 18476.1],
      [17, 'Me', -9455.9, -9449.6],
    ] as const) {
      const a = chartOf(unknown(1980, 4, d)).unknownTime?.arcs[P]
      expect([arcSec(a?.latLo), arcSec(a?.latHi)].map((x) => Math.round(x * 10) / 10)).toEqual([lo, hi])
      const day = overDay(unknown(1980, 4, d), 288)
      const lats = day.map((x) => x.bodies[P].lat * 3600)
      const ends = [lats[0] as number, lats[lats.length - 1] as number]
      // the turn lies strictly beyond both ends, and the sweep's extreme reaches it within 0.05″
      if (P === 'Mo') expect(arcSec(a?.latHi) - Math.max(...ends)).toBeGreaterThan(20)
      else expect(Math.min(...ends) - arcSec(a?.latLo)).toBeGreaterThan(2)
      expect(Math.abs((P === 'Mo' ? Math.max(...lats) : Math.min(...lats)) - (P === 'Mo' ? arcSec(a?.latHi) : arcSec(a?.latLo)))).toBeLessThan(0.05)
    }
  })

  it('every graha, five dates: each known-time latitude of the day lies in [latLo, latHi]', () => {
    for (const d of [14, 15, 16, 25, 31]) {
      const c = chartOf(unknown(1980, 3, d))
      const day = overDay(unknown(1980, 3, d), 96)
      for (const P of PLANET_IDS) {
        const a = c.unknownTime?.arcs[P]
        for (const x of day) {
          expect(x.bodies[P].lat, `${d} ${P}`).toBeGreaterThanOrEqual((a?.latLo as number) - 1e-12)
          expect(x.bodies[P].lat, `${d} ${P}`).toBeLessThanOrEqual((a?.latHi as number) + 1e-12)
        }
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Wave 2A residue (ruling W14): yuddha separation range, time order, time-based upagrahas
// ---------------------------------------------------------------------------------------------------

const NEW_YORK = { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }
const NEW_DELHI = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
const SYDNEY = { name: 'Sydney', lat: -33.8688, lon: 151.2093, elevation: 58, tz: 'Australia/Sydney' }
const LONDON = { name: 'London', lat: 51.5074, lon: -0.1278, elevation: 11, tz: 'Europe/London' }

describe('dignity.yuddha.<P> and strength.shadbala.yuddha.<P>: the separation at the samples and the turns (UT-7.2 test (d))', () => {
  const STAR = ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
  const sep = (x: ChartResult, a: (typeof STAR)[number], b: (typeof STAR)[number]): number => {
    const d = (((x.bodies[a].lon - x.bodies[b].lon) % 360) + 540) % 360 - 180
    return Math.abs(d)
  }
  const yuddhaKeys = (c: ChartResult): [string[], string[]] => {
    const k = [...keysOf(c)]
    return [
      k.filter((x) => x.startsWith('dignity.yuddha.')).map((x) => x.split('.')[2] as string).sort(),
      k.filter((x) => x.startsWith('strength.shadbala.yuddha.')).map((x) => x.split('.')[3] as string).sort(),
    ]
  }
  /** The grahas within the 1° orb of another at some known time of the day, and those whose war outcome moves. */
  function sweep(day: readonly ChartResult[]): { near: string[]; moved: string[] } {
    const near = new Set<string>()
    for (const x of day) for (let i = 0; i < STAR.length; i++) for (const b of STAR.slice(i + 1)) if (sep(x, STAR[i] as 'Ma', b) < 1) near.add(STAR[i] as string).add(b)
    const outcome = new Map<string, Set<string>>()
    for (const x of day) {
      const seen = new Map<string, string>()
      for (const w of x.dignity.yuddha) seen.set(`${w.a}-${w.b}`, `war ${w.winner} ${w.rule}`)
      for (const e of x.dignity.yuddhaExcluded) seen.set(`${e.a}-${e.b}`, `excluded ${e.reason}`)
      for (let i = 0; i < STAR.length; i++) {
        for (const b of STAR.slice(i + 1)) {
          const key = `${STAR[i] as string}-${b}`
          const set = outcome.get(key) ?? new Set<string>()
          set.add(seen.get(key) ?? 'none')
          outcome.set(key, set)
        }
      }
    }
    const moved = new Set<string>()
    for (const [pair, v] of outcome) if (v.size > 1) for (const p of pair.split('-')) moved.add(p)
    return { near: [...near].sort(), moved: [...moved].sort() }
  }

  it('New York 1998-08-28: Mars–Mercury turn 12.38° apart, no key for Mars; Mercury–Venus leave the orb: Me and Ve listed', () => {
    const input = unknown(1998, 8, 28, NEW_YORK)
    expect(yuddhaKeys(chartOf(input))).toEqual([['Me', 'Ve'], ['Me', 'Ve']])
    const day = overDay(input, 288)
    const ms = day.map((x) => sep(x, 'Ma', 'Me'))
    expect([ms[0], ms[ms.length - 1], Math.min(...ms)].map((x) => Math.round((x as number) * 100) / 100)).toEqual([12.41, 12.39, 12.38])
    expect([sep(day[0] as ChartResult, 'Me', 'Ve'), sep(day[day.length - 1] as ChartResult, 'Me', 'Ve')].map((x) => Math.round(x * 100) / 100)).toEqual([0.97, 1.58])
    expect(sweep(day)).toEqual({ near: ['Me', 'Ve'], moved: ['Me', 'Ve'] })
  })

  it('New Delhi 1973-04-05: Mars–Mercury turn 41.71° apart; Mars–Jupiter close 1.21° → 0.65°: Ma and Ju listed', () => {
    const input = unknown(1973, 4, 5, NEW_DELHI)
    expect(yuddhaKeys(chartOf(input))).toEqual([['Ju', 'Ma'], ['Ju', 'Ma']])
    const day = overDay(input, 288)
    expect(Math.round(Math.min(...day.map((x) => sep(x, 'Ma', 'Me'))) * 100) / 100).toBe(41.71)
    expect(sweep(day).near).toEqual(['Ju', 'Ma'])
  })

  it('New York 1953-05-10: Jupiter–Venus turn at 44.56°, the greatest separation; no yuddha key', () => {
    const input = unknown(1953, 5, 10, NEW_YORK)
    expect(yuddhaKeys(chartOf(input))).toEqual([[], []])
    const js = overDay(input, 288).map((x) => sep(x, 'Ju', 'Ve'))
    expect([js[0], js[js.length - 1], Math.max(...js)].map((x) => Math.round((x as number) * 100) / 100)).toEqual([44.55, 44.55, 44.56])
  })

  it('New York 1971-05-22: Mercury–Venus inside the orb all day and closest at 13:41 EDT; Venus wins by latitude: Yuddha bala keys only', () => {
    const input = unknown(1971, 5, 22, NEW_YORK)
    expect(yuddhaKeys(chartOf(input))).toEqual([[], ['Me', 'Ve']])
    const day = overDay(input, 288)
    const ms = day.map((x) => sep(x, 'Me', 'Ve'))
    expect([ms[0], ms[ms.length - 1], Math.min(...ms)].map((x) => Math.round((x as number) * 1000) / 1000)).toEqual([0.934, 0.931, 0.927])
    expect(Math.min(...day.map((x) => x.bodies.Ve.lat - x.bodies.Me.lat))).toBeGreaterThanOrEqual(1.58)
    expect(values(day, (x) => x.dignity.yuddha.map((w) => `${w.a}-${w.b} ${w.winner} ${w.rule}`).join())).toEqual(new Set(['Me-Ve Ve northernLatitude']))
    expect(values(day, (x) => x.strength.shadbala?.Ve.yuddha).size).toBeGreaterThan(1)
  })

  it('New York 2020-12-21: Jupiter and Saturn meet inside the orb; Saturn north all day: Yuddha bala keys only', () => {
    const input = unknown(2020, 12, 21, NEW_YORK)
    expect(yuddhaKeys(chartOf(input))).toEqual([[], ['Ju', 'Sa']])
    const day = overDay(input, 288)
    expect(Math.min(...day.map((x) => x.bodies.Sa.lat - x.bodies.Ju.lat))).toBeGreaterThan(0.1)
    expect(values(day, (x) => Math.sign(x.bodies.Ju.lon - x.bodies.Sa.lon))).toEqual(new Set([-1, 1]))
    expect(values(day, (x) => x.dignity.yuddha.map((w) => `${w.a}-${w.b} ${w.winner} ${w.rule}`).join())).toEqual(new Set(['Ju-Sa Sa northernLatitude']))
  })
})

describe('vargas.<K>.<P>.dignity and saptavargaja.<V>.<P> in time order (UT-7.2, ruling W14)', () => {
  it('Sydney 1966-08-16: Venus leaves the D16 and D27 Cancer for Leo; great enemy in every piece: not listed', () => {
    const input = unknown(1966, 8, 16, SYDNEY)
    const c = chartOf(input)
    expect(['vargas.D16.Ve.dignity', 'vargas.D27.Ve.dignity'].map((k) => keysOf(c).has(k))).toEqual([false, false])
    const day = overDay(input, 288)
    expect(['D16', 'D27'].map((K) => [...values(day, (x) => position(x, K, 'Ve')?.sign)].sort())).toEqual([
      [3, 4],
      [3, 4],
    ])
    expect(values(day, (x) => `${position(x, 'D16', 'Ve')?.dignity?.display}|${position(x, 'D27', 'Ve')?.dignity?.display}`)).toEqual(new Set(['greatEnemy|greatEnemy']))
    expect(flaggedVargaKeys(c, 'dignity')).toEqual(movedVargaKeys(c, day, 'dignity'))
  })

  it('New York 2033-12-11: Venus enters the D12, D16 and D27 Cancer after the Moon enters Leo; neutral throughout: not listed, nor saptavargaja.D12.Ve', () => {
    const input = unknown(2033, 12, 11, NEW_YORK)
    const c = chartOf(input)
    const k = keysOf(c)
    expect(['vargas.D12.Ve.dignity', 'vargas.D16.Ve.dignity', 'vargas.D27.Ve.dignity', 'strength.shadbala.saptavargaja.D12.Ve'].map((x) => k.has(x))).toEqual([false, false, false, false])
    const day = overDay(input, 288)
    expect(['D12', 'D16', 'D27'].map((K) => [...values(day, (x) => position(x, K, 'Ve')?.sign)].sort())).toEqual([
      [2, 3],
      [2, 3],
      [2, 3],
    ])
    expect(values(day, (x) => ['D12', 'D16', 'D27'].map((K) => position(x, K, 'Ve')?.dignity?.display).join())).toEqual(new Set(['neutral,neutral,neutral']))
    expect(values(day, (x) => x.strength.shadbala?.Ve.saptavargajaByVarga[5])).toEqual(new Set([10]))
    expect(flaggedVargaKeys(c, 'dignity')).toEqual(movedVargaKeys(c, day, 'dignity'))
  })

  it('London 2038-11-23: Mars enters Scorpio and keeps D2 Cancer; the Moon a friend in every piece: saptavargaja.D2.Ma not listed', () => {
    const input = unknown(2038, 11, 23, LONDON)
    expect(keysOf(chartOf(input)).has('strength.shadbala.saptavargaja.D2.Ma')).toBe(false)
    const day = overDay(input, 288)
    expect(values(day, (x) => x.bodies.Ma.sign)).toEqual(new Set([6, 7]))
    expect(values(day, (x) => position(x, 'D2', 'Ma')?.sign)).toEqual(new Set([3]))
    expect(values(day, (x) => x.strength.shadbala?.Ma.saptavargajaByVarga[1])).toEqual(new Set([20]))
  })
})

describe('the time-based upagrahas: upagrahas.<u>, vargas.<K>.<X>.sign and .sameAsD1 per day or night portion (UT-7.2, ruling W14)', () => {
  const SIX: Record<string, 'gulika' | 'mandi' | 'kaala' | 'mrityu' | 'ardhaprahara' | 'yamaghantaka'> = {
    Gk: 'gulika',
    Md: 'mandi',
    Kl: 'kaala',
    Mr: 'mrityu',
    Ap: 'ardhaprahara',
    Yg: 'yamaghantaka',
  }
  it('Chennai 1980-03-16: Gulika Sc 6.72°, Cn 19.16°, Li 16.63° (D2 Cn, Le, Cn) and Kāla Sg 7.57°, Pi 15.61°, Sc 17.83° (D2 Le)', () => {
    const input = unknown(1980, 3, 16)
    const c = chartOf(input)
    const k = keysOf(c)
    expect(['vargas.D2.Gk.sameAsD1', 'vargas.D2.Kl.sign', 'vargas.D2.Gk.sign', 'upagrahas.gulika'].map((x) => k.has(x))).toEqual([false, false, true, true])
    const day = overDay(input, 288)
    expect([...values(day, (x) => Math.round((x.upagrahas.gulika?.lon as number) * 100) / 100)].sort((a, b) => a - b)).toEqual([109.16, 196.63, 216.72])
    expect([...values(day, (x) => Math.round((x.upagrahas.kaala?.lon as number) * 100) / 100)].sort((a, b) => a - b)).toEqual([227.83, 247.57, 345.61])
    // every key of the six: flagged exactly where its value moves over the day
    const moved: string[] = []
    for (const [X, u] of Object.entries(SIX)) {
      if (values(day, (x) => JSON.stringify(x.upagrahas[u])).size > 1) moved.push(`upagrahas.${u}`)
      for (const K of Object.keys(c.vargas.charts)) {
        if (K === 'D1') continue
        if (values(day, (x) => position(x, K, X)?.sign).size > 1) moved.push(`vargas.${K}.${X}.sign`)
        if (values(day, (x) => position(x, K, X)?.sign === position(x, 'D1', X)?.sign).size > 1) moved.push(`vargas.${K}.${X}.sameAsD1`)
      }
    }
    const flagged = [...k].filter((x) => (/^upagrahas\.(\w+)$/.exec(x)?.[1] ?? '') in Object.fromEntries(Object.values(SIX).map((u) => [u, 1])) || /^vargas\.D\d+\.(Gk|Md|Kl|Mr|Ap|Yg)\.(sign|sameAsD1)$/.test(x))
    expect(flagged.sort()).toEqual(moved.sort())
    // the Lagna's keys stay always flagged
    for (const K of Object.keys(c.vargas.charts)) if (K !== 'D1') expect([k.has(`vargas.${K}.As.sign`), k.has(`vargas.${K}.As.sameAsD1`)], K).toEqual([true, true])
  })
})
