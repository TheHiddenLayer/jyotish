/**
 * `dashaAt`, `nextDashaChange`, `previousDashaChange` (docs/spec/dashas.md §2.5) on all four systems: depth default and
 * clamping, input validation, chain shape (periods without children, nested, containing t), status outside the
 * timeline, the `runningPath` alias, and lazy levels under the non-linear year models. The published running periods
 * and the boundary semantics are in e14-external.test.ts (E14-AT-01 … AT-07).
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { DashaPeriod, DashaTree, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import {
  computeDashas,
  dashaAt,
  DashaError,
  nextDashaChange,
  previousDashaChange,
  runningPath,
  seDashaEphemeris,
  vimshottari,
} from '@engine/dasha'
import { S } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const AMI_JD = 2430643.8958333335
const AMI_MO = 190.31712702634854
const lons = Object.fromEntries(PLANET_IDS.map((p, i) => [p, (i * 47 + 13) % 360])) as Record<PlanetId, number>
lons.Mo = AMI_MO

const errCode = (f: () => unknown): unknown => {
  try {
    f()
  } catch (e) {
    return e instanceof DashaError ? e.code : String(e)
  }
  return 'no error'
}

describe('dashaAt (dashas §2.5): all four systems', () => {
  const s = S({ dasha: { chara: { levels: 3 }, yogini: { levels: 4 }, ashtottari: { levels: 4 } } })
  const d = computeDashas({ jdBirthUt: AMI_JD, lagnaLon: 312.5, lons }, s)
  const systems = ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const

  it('default depth min(3, maxLevels); every chain entry contains t, nests in its parent and has no children', () => {
    let seed = 7
    const rnd = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296
    for (const sys of systems) {
      const t = d[sys]
      const before = JSON.stringify(t)
      const first = (t.periods[0] as DashaPeriod).startJdUt
      const last = (t.periods.at(-1) as DashaPeriod).endJdUt
      for (let k = 0; k < 150; k++) {
        const u = first + rnd() * (last - first)
        const r = dashaAt(t, u, { settings: s })
        expect(r.system).toBe(sys)
        expect(r.depth, sys).toBe(Math.min(3, t.maxLevels))
        expect(r.side).toBe('right')
        expect(r.status).toBe('running')
        expect(r.chain.length, sys).toBe(r.depth)
        r.chain.forEach((p, i) => {
          expect(p.level).toBe(i + 1)
          expect('children' in p).toBe(false)
          expect(p.startJdUt <= u && u < p.endJdUt, `${sys} level ${i + 1}`).toBe(true)
          expect(p.zeroLength === true).toBe(false)
          if (i > 0) {
            const parent = r.chain[i - 1] as DashaPeriod
            expect(p.path.slice(0, -1)).toEqual(parent.path)
            expect(p.startJdUt >= parent.startJdUt && p.endJdUt <= parent.endJdUt).toBe(true)
          }
        })
      }
      expect(JSON.stringify(t), `${sys}: the tree is not mutated`).toBe(before)
    }
  })

  it('depth is clamped to 1 … maxLevels; side right / left; invalid inputs are INVALID_INPUT', () => {
    const t = d.vimshottari
    const u = AMI_JD + 9000
    expect(dashaAt(t, u, { depth: 0, settings: s }).chain.length).toBe(1)
    expect(dashaAt(t, u, { depth: -4, settings: s }).depth).toBe(1)
    expect(dashaAt(t, u, { depth: 99, settings: s }).chain.length).toBe(t.maxLevels)
    expect(dashaAt(t, u, { depth: 5, side: 'left', settings: s }).chain.length).toBe(5)
    expect(errCode(() => dashaAt(t, Number.NaN, { settings: s }))).toBe('INVALID_INPUT')
    expect(errCode(() => dashaAt(t, Number.POSITIVE_INFINITY, { settings: s }))).toBe('INVALID_INPUT')
    expect(errCode(() => dashaAt(t, u, { depth: 2.5, settings: s }))).toBe('INVALID_INPUT')
    expect(errCode(() => dashaAt(t, u, { depth: Number.NaN, settings: s }))).toBe('INVALID_INPUT')
    expect(errCode(() => dashaAt(t, u, { side: 'middle' as 'left', settings: s }))).toBe('INVALID_INPUT')
  })

  it('runningPath is dashaAt(…, {depth: levels, side: right}).chain with levels defaulting to maxLevels', () => {
    for (const sys of systems) {
      const t = d[sys]
      for (const u of [AMI_JD, AMI_JD + 1234.5, AMI_JD + 20000]) {
        expect(runningPath(t, u, s)).toEqual(dashaAt(t, u, { depth: t.maxLevels, settings: s }).chain)
        expect(runningPath(t, u, s, undefined, 2)).toEqual(dashaAt(t, u, { depth: 2, settings: s }).chain)
      }
    }
  })

  it('status: beforeTimeline / afterTimeline with an empty chain; noTimeline for a tree without periods', () => {
    for (const sys of systems) {
      const t = d[sys]
      const first = (t.periods[0] as DashaPeriod).startJdUt
      const last = (t.periods.at(-1) as DashaPeriod).endJdUt
      expect(dashaAt(t, first - 1, { settings: s })).toMatchObject({ status: 'beforeTimeline', chain: [] })
      expect(dashaAt(t, last + 1, { settings: s })).toMatchObject({ status: 'afterTimeline', chain: [] })
      expect(dashaAt(t, last, { side: 'left', settings: s }).status).toBe('running')
      expect(nextDashaChange(t, first - 1, { settings: s })).toBeNull()
      expect(previousDashaChange(t, last + 1, { settings: s })).toBeNull()
    }
    const empty: DashaTree = { ...d.vimshottari, periods: [] }
    expect(dashaAt(empty, AMI_JD, { settings: s })).toMatchObject({ status: 'noTimeline', chain: [] })
  })

  it('next / previous change at an exact boundary: next is the following boundary, previous the one before', () => {
    const t = d.vimshottari
    const md = t.periods[2] as DashaPeriod
    const ad = md.children?.[3] as DashaPeriod
    const b = ad.startJdUt
    expect(nextDashaChange(t, b, { depth: 2, settings: s })).toBe(ad.endJdUt)
    expect(previousDashaChange(t, b, { depth: 2, settings: s })).toBe((md.children?.[2] as DashaPeriod).startJdUt)
    expect(nextDashaChange(t, b, { depth: 1, settings: s })).toBe(md.endJdUt)
    expect(previousDashaChange(t, b, { depth: 1, settings: s })).toBe(md.startJdUt)
    // at an MD start the level-1 previous change is the previous MD's start
    expect(previousDashaChange(t, md.startJdUt, { depth: 1, settings: s })).toBe((t.periods[1] as DashaPeriod).startJdUt)
  })
})

describe('dashaAt lazy levels under trueSolarSidereal and the time balance need the ephemeris', () => {
  it('trueSolarSidereal: chain from lazy levels; missing ephemeris is INVALID_INPUT', () => {
    const s = S({ dasha: { dasha: { yearLength: 'trueSolarSidereal' } } })
    const eph = seDashaEphemeris(s)
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaLon: 0 }, s, eph)
    const u = AMI_JD + 20000
    const r = dashaAt(t, u, { depth: 5, settings: s, eph })
    expect(r.chain.length).toBe(5)
    expect(r.chain.every((p) => p.startJdUt <= u && u < p.endJdUt)).toBe(true)
    expect(errCode(() => dashaAt(t, u, { depth: 3, settings: s }))).toBe('INVALID_INPUT')
    expect(dashaAt(t, u, { depth: 2, settings: s }).chain.length).toBe(2) // eager levels need no ephemeris
  })
})
