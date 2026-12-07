/**
 * Regression: cross-check group `dashas-ext.chara[*].sub.<len>` (N-version round 1, 213 MDs in 169 of 500 cases).
 * A 0-year Chara MD (cycle 2 of `twelveMinusFirst` with years₁ = 12, or a `bphs` 0-year MD) still has its 12
 * zero-length ADs (docs/spec/dashas.md §5.4, §5.6, Review log "Zero-length Chara MD children"; ARCHITECTURE
 * "Extension: dashas-ext" chara). The TS engine used to give such an MD no children.
 */
import { describe, expect, it } from 'vitest'
import type { DashaPeriod } from '@shared/types'
import { chara, charaAdOrder, expandDasha, runningPath } from '@engine/dasha'
import type { CanonicalDump } from '@engine/dump'
import { dumpCases } from '../integration/dump-runner'
import { chartOf, S } from '../dasha/helpers'

/** Case R0000 of the round-1 500-case file (oracle/gen_cases.py). */
const R0000 = {
  id: 'R0000',
  jd_ut: 2485883.4447737844,
  lat: 13.22516869557515,
  lon: -109.88838160771078,
  alt: 0.0,
  tz_offset_hours: -7.5,
  delta_t: 0.0010513969011722074,
}
const MD_JD = 2518391.261081139 // chara[14] = Pi, cycle 2, 0 years (oracle and TS agree on the MD)
const ORACLE_AD_SIGNS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] // oracle: Ar … Pi, the MD sign last

describe('regression: zero-length Chara MD has 12 zero-length ADs', () => {
  it('R0000 dashas-ext.chara[14]: Pi cycle 2, 0 y, sub = 12 ADs Ar..Pi all at 2518391.261081139', () => {
    const [entry] = dumpCases([R0000])
    expect(entry !== undefined && !('error' in entry)).toBe(true)
    const ext = (entry as CanonicalDump)['dashas-ext']
    expect(ext).not.toBeNull()
    const md = ext?.chara[14]
    expect(md).toBeDefined()
    if (md === undefined) return
    expect([md.sign, md.cycle, md.years]).toEqual([11, 2, 0])
    expect(Math.abs(md.start_jd - MD_JD)).toBeLessThan(1e-5)
    expect(md.end_jd).toBe(md.start_jd)
    expect(md.sub.map((a) => a.sign)).toEqual(ORACLE_AD_SIGNS)
    for (const a of md.sub) expect([a.start_jd, a.end_jd]).toEqual([md.start_jd, md.start_jd])
  })

  it('engine: bphs 0-year first MD (CE-12 chart) gets 12 zero-length, flagged ADs and PDs; never running', () => {
    const jd = 2430643.8958333335
    const Sg = 8
    const s = S({ dasha: { chara: { variant: 'bphs', levels: 3 } } })
    const t = chara({ jdBirthUt: jd, lagnaLon: Sg * 30 + 1, chart: chartOf(Sg, { Ju: [9, 5] }) }, s)
    const md = t.periods[0] as DashaPeriod
    expect([md.key, md.zeroLength, md.startJdUt, md.endJdUt]).toEqual([Sg, true, jd, jd])
    const ads = md.children ?? []
    expect(ads.map((a) => a.key)).toEqual(charaAdOrder(Sg))
    for (const a of ads) expect([a.startJdUt, a.endJdUt, a.zeroLength, a.level, a.cycle]).toEqual([jd, jd, true, 2, 1])
    const pds = expandDasha({ parent: ads[0] as DashaPeriod, depth: 1, jdBirthUt: jd, settings: s })
    expect(pds).toHaveLength(12)
    for (const p of pds) expect([p.startJdUt, p.endJdUt, p.zeroLength]).toEqual([jd, jd, true])
    // the running path at birth skips the zero-length MD and descends into the next one (half-open intervals)
    const path = runningPath(t, jd, s)
    expect(path[0]?.key).not.toBe(Sg)
    expect(path.every((p) => p.zeroLength !== true && p.startJdUt <= jd && jd < p.endJdUt)).toBe(true)
  })

  it('engine: positive-length MDs keep unflagged ADs', () => {
    const jd = 2430643.8958333335
    const t = chara({ jdBirthUt: jd, lagnaLon: 8 * 30 + 1, chart: chartOf(8, { Ju: [9, 5] }) }, S())
    for (const md of t.periods.filter((p) => p.zeroLength !== true)) {
      expect(md.children).toHaveLength(12)
      for (const a of md.children ?? []) expect(a.zeroLength).toBeUndefined()
    }
  })
})
