/**
 * Cross-check dump runner + contract tests (docs/ARCHITECTURE.md "Cross-check canonical dump").
 *
 * - With JYOTISH_DUMP_CASES and JYOTISH_DUMP_OUT set (see scripts/dump-ts.mjs), it writes the TS dump for that case
 *   file and nothing else.
 * - Otherwise it checks the dump contract on built-in cases: key set and order equal to oracle/dump.py, value types
 *   and ranges, and determinism (two runs give byte-identical JSON).
 */
import { describe, expect, it } from 'vitest'
import type { InstantCase } from '@engine/index'
import { dumpCases, runDumpFile, type DumpEntry } from './dump-runner'

const CASES_ENV = process.env['JYOTISH_DUMP_CASES']
const OUT_ENV = process.env['JYOTISH_DUMP_OUT']

const ORACLE_KEY_ORDER = [
  'id', 'ayanamsa', 'bodies', 'vargas', 'nakshatra', 'vimshottari', 'panchanga', 'ashtakavarga', 'shadbala', 'karakas',
  'arudhas', 'special_lagnas', 'upagrahas',
]

const BUILTIN: InstantCase[] = [
  { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
  { id: 'south-west', jd_ut: 2433282.75, lat: -33.87, lon: -70.65, alt: 500, tz_offset_hours: -4.5 },
  { id: 'north-66', jd_ut: 2469807.25, lat: 66, lon: 25.7, alt: 0, tz_offset_hours: 2 },
]

describe.runIf(CASES_ENV !== undefined && OUT_ENV !== undefined)('dump runner (env)', () => {
  it('writes the TypeScript canonical dump', () => {
    const r = runDumpFile(CASES_ENV as string, OUT_ENV as string)
    process.stdout.write(`[dump-ts] ${r.cases} cases, ${r.errors} errors -> ${OUT_ENV as string}\n`)
    expect(r.cases).toBeGreaterThan(0)
  })
})

describe.skipIf(CASES_ENV !== undefined)('canonical dump contract', () => {
  const first = dumpCases(BUILTIN)

  it('every case computes without error', () => {
    for (const d of first) expect('error' in d ? d.error : null, d.id).toBeNull()
  })

  it('keys and key order equal oracle/dump.py', () => {
    for (const d of first) expect(Object.keys(d)).toEqual(ORACLE_KEY_ORDER)
  })

  it('values have the contract types and ranges', () => {
    for (const e of first) {
      if ('error' in e) throw new Error(e.error)
      const d = e
      for (const b of Object.values(d.bodies)) {
        expect(b.lon).toBeGreaterThanOrEqual(0)
        expect(b.lon).toBeLessThan(360)
      }
      expect(Object.keys(d.vargas)).toHaveLength(20)
      for (const row of Object.values(d.vargas)) {
        expect(Object.keys(row)).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'As'])
        for (const s of Object.values(row)) expect(Number.isInteger(s) && s >= 0 && s <= 11).toBe(true)
      }
      for (const n of Object.values(d.nakshatra)) {
        expect(n.index >= 0 && n.index <= 26 && n.pada >= 1 && n.pada <= 4).toBe(true)
      }
      expect(d.panchanga.tithi >= 1 && d.panchanga.tithi <= 30).toBe(true)
      expect(d.ashtakavarga.sav.reduce((a, b) => a + b, 0)).toBe(337) // strength §A3
      expect(Object.keys(d.arudhas)).toEqual(['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12'])
      expect(Object.keys(d.karakas)).toEqual(['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK'])
      for (const md of d.vimshottari) {
        expect(md.sub).toHaveLength(9) // dashas §2.3
        expect(md.sub?.[0]?.start_jd).toBe(md.start_jd)
        expect(md.sub?.[8]?.end_jd).toBe(md.end_jd)
      }
    }
  })

  it('is deterministic (byte-identical JSON on a second run)', () => {
    const second: DumpEntry[] = dumpCases(BUILTIN)
    expect(JSON.stringify(second)).toBe(JSON.stringify(first))
  })
})
