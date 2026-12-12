/**
 * UT-7.2 test (c) `dignity.combustion.<P>.orb` (Wave 2A close, ruling W8): a graha's combustion orb is marked as
 * changing over the birth day only where it can change: `useRetrogradeOrbs` on, its direct and retrograde orbs
 * different (Mercury 14/12, Venus 10/8 by default; astro-core §7.2), and a station in its arc. Every expectation is
 * checked against known-time charts of the same day (the orb the chart reports at several hours).
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, PlanetId } from '@shared/types'
import { computeChart } from '@engine/index'
import { combustionOrbKeys } from '@engine/unknownTime'
import { S } from './helpers'

const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }
const DELHI = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
const at = (place: ChartInput['place'], y: number, m: number, d: number, hour: number | null): ChartInput => ({
  name: 'orb key',
  dateTime: { year: y, month: m, day: d, hour: hour ?? 12, minute: hour === null ? 0 : 30, second: 0 },
  place,
  timeMode: 'zone',
  ...(hour === null ? { timeKnown: false } : {}),
})
const orbKeys = (keys: readonly string[] | undefined): string[] => (keys ?? []).filter((k) => /^dignity\.combustion\.\w\w\.orb$/.test(k)).sort()
/** The orb each graha's combustion record gives at the known hours of the day (hh:30 IST). */
function orbsOverDay(place: ChartInput['place'], y: number, m: number, d: number, s: CalcSettings, p: PlanetId): (number | null)[] {
  return [0, 3, 4, 6, 12, 18, 23].map((h) => computeChart(at(place, y, m, d, h), s, { sensitivity: false }).dignity.combustion[p].orbDeg)
}

describe('dignity.combustion.<P>.orb (UT-7.2 test (c))', () => {
  it('a Mercury station day (New Delhi 2024-04-02, station 03:43:42 IST): Mercury’s orb is flagged, and it really moves from 14° to 12°', () => {
    const s = S()
    const c = computeChart(at(DELHI, 2024, 4, 2, null), s, { sensitivity: false })
    expect(c.unknownTime?.arcs.Me.stations.length).toBe(1)
    expect(orbKeys(c.indeterminate)).toEqual(['dignity.combustion.Me.orb'])
    // the station is at 2024-04-01 22:13:42 UT = 03:43:42 IST (astro-core §7.1 vectors): 00:30 and 03:30 IST direct
    // (14°), from 04:30 on retrograde (12°)
    expect(orbsOverDay(DELHI, 2024, 4, 2, s, 'Me')).toEqual([14, 14, 12, 12, 12, 12, 12])
    // the other grahas with an orb keep it all day
    for (const p of ['Mo', 'Ma', 'Ju', 'Ve', 'Sa'] as const) expect(new Set(orbsOverDay(DELHI, 2024, 4, 2, s, p)).size, p).toBe(1)
  })

  it('the same day with useRetrogradeOrbs off, or with Mercury’s two orbs equal: no key, and the orb does not move', () => {
    for (const s of [
      S({ core: { combustion: { useRetrogradeOrbs: false } } }),
      S({ core: { combustion: { orbs: { Me: { direct: 13, retrograde: 13 } } } } }),
      S({ core: { combustion: { orbs: { Me: { direct: 14, retrograde: 14 } } } } }),
    ]) {
      const c = computeChart(at(DELHI, 2024, 4, 2, null), s, { sensitivity: false })
      expect(orbKeys(c.indeterminate)).toEqual([])
      expect(new Set(orbsOverDay(DELHI, 2024, 4, 2, s, 'Me')).size).toBe(1)
    }
  })

  it('a Mars station day (New Delhi 2024-12-07, retrograde station 04:58:15 IST): no key under the default 17/17; Mars 17/15 flags Mars’s orb, and it moves from 17° to 15°', () => {
    // the station from pyswisseph 2.10.03 (Lahiri, the sidereal speed's sign change), not from the engine; the oracle
    // twin checks the same day (oracle/tests/test_unknown_time.py test_combustion_orb_key)
    const plain = computeChart(at(DELHI, 2024, 12, 7, null), S(), { sensitivity: false })
    expect(plain.unknownTime?.arcs.Ma.stations.length).toBe(1)
    for (const p of ['Mo', 'Me', 'Ju', 'Ve'] as const) expect(plain.unknownTime?.arcs[p].stations.length, p).toBe(0)
    expect(orbKeys(plain.indeterminate)).toEqual([])
    expect(new Set(orbsOverDay(DELHI, 2024, 12, 7, S(), 'Ma'))).toEqual(new Set([17]))
    const s = S({ core: { combustion: { orbs: { Ma: { direct: 17, retrograde: 15 } } } } })
    const c = computeChart(at(DELHI, 2024, 12, 7, null), s, { sensitivity: false })
    expect(orbKeys(c.indeterminate)).toEqual(['dignity.combustion.Ma.orb'])
    // 00:30, 03:30 and 04:30 IST direct (17°), from 06:30 on retrograde (15°)
    expect(orbsOverDay(DELHI, 2024, 12, 7, s, 'Ma')).toEqual([17, 17, 17, 15, 15, 15, 15])
  })

  it('Chennai 1980-03-16: no orb key; Jupiter’s orb is 11° at every hour (direct and retrograde orbs both 11°)', () => {
    const s = S()
    const c = computeChart(at(CHENNAI, 1980, 3, 16, null), s, { sensitivity: false })
    expect(orbKeys(c.indeterminate)).toEqual([])
    expect(orbKeys(c.indeterminate)).not.toContain('dignity.combustion.Ju.orb')
    expect(new Set(orbsOverDay(CHENNAI, 1980, 3, 16, s, 'Ju'))).toEqual(new Set([11]))
  })

  it('the rule itself: only Mo, Ma, Me, Ju, Ve with a station and two different orbs, only under useRetrogradeOrbs', () => {
    const all = (): boolean => true
    expect(combustionOrbKeys(S(), all)).toEqual(['dignity.combustion.Me.orb', 'dignity.combustion.Ve.orb'])
    expect(combustionOrbKeys(S(), (p) => p === 'Ve')).toEqual(['dignity.combustion.Ve.orb'])
    expect(combustionOrbKeys(S(), (p) => p === 'Ju' || p === 'Sa')).toEqual([])
    expect(combustionOrbKeys(S({ core: { combustion: { useRetrogradeOrbs: false } } }), all)).toEqual([])
    expect(combustionOrbKeys(S({ core: { combustion: { orbs: { Ma: { direct: 17, retrograde: 8 } }, saturnOrb: 16 } } }), all)).toEqual([
      'dignity.combustion.Ma.orb',
      'dignity.combustion.Me.orb',
      'dignity.combustion.Ve.orb',
    ])
  })
})
