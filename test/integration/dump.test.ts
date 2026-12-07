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
import { sweDeltaTSeconds } from '@engine/index'
import { dumpCases, parseCases, runDumpFile, type DumpEntry } from './dump-runner'

const CASES_ENV = process.env['JYOTISH_DUMP_CASES']
const OUT_ENV = process.env['JYOTISH_DUMP_OUT']

const ORACLE_KEY_ORDER = [
  'id', 'ayanamsa', 'bodies', 'vargas', 'nakshatra', 'vimshottari', 'panchanga', 'panchanga-ext', 'ashtakavarga',
  'shadbala', 'strength-ext', 'karakas', 'arudhas', 'special_lagnas', 'upagrahas', 'dashas-ext',
]

/** ARCHITECTURE "Extension: panchanga-ext" key order (= oracle/py/panchanga_ext.py KEYS). */
const PANCHANGA_EXT_KEYS = [
  'date', 'polar', 'sunrise_jd', 'sunset_jd', 'next_sunrise_jd', 'vara', 'paksha', 'masa', 'year', 'ayana', 'ritu',
  'solar_month', 'rahu_kalam', 'yamaganda', 'gulika_kalam', 'abhijit', 'horas', 'choghadiya',
]

const YOGINI_NAMES = ['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata']

interface Span {
  start_jd: number
  end_jd: number
}

/** ARCHITECTURE "Extension: dashas-ext": chronological, exactly chained siblings; children tile the parent exactly. */
function expectTiled(parent: Span | null, list: readonly Span[], label: string): void {
  for (let i = 1; i < list.length; i++) expect(list[i]?.start_jd, `${label}[${i}]`).toBe(list[i - 1]?.end_jd)
  if (parent !== null) {
    expect(list[0]?.start_jd, `${label} first`).toBe(parent.start_jd)
    expect(list[list.length - 1]?.end_jd, `${label} last`).toBe(parent.end_jd)
  }
}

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

  it('dashas-ext has the contract shape (ARCHITECTURE "Extension: dashas-ext")', () => {
    for (const e of first) {
      if ('error' in e) throw new Error(e.error)
      const x = e['dashas-ext']
      if (x === null) throw new Error(`${e.id}: dashas-ext is null`)
      const birth = BUILTIN.find((c) => c.id === e.id)?.jd_ut as number
      const limit = birth + 120 * 365.256363004
      expect(Object.keys(x)).toEqual(['yogini', 'ashtottari', 'chara', 'vimshottari_chains'])

      expectTiled(null, x.yogini, `${e.id} yogini`)
      expect(x.yogini[0]?.start_jd).toBeLessThanOrEqual(birth)
      expect(x.yogini[x.yogini.length - 1]?.end_jd).toBeGreaterThanOrEqual(limit)
      for (const md of x.yogini) {
        expect(YOGINI_NAMES).toContain(md.yogini)
        expect(md.sub).toHaveLength(8)
        expect(md.sub[0]?.yogini).toBe(md.yogini)
        expectTiled(md, md.sub, `${e.id} yogini ${md.yogini}`)
      }

      const a = x.ashtottari
      expect(typeof a.applicable).toBe('boolean')
      expect(a.forced).toBe(false)
      expect(a.periods === null).toBe(a.applicable !== true)
      if (a.periods !== null) {
        expectTiled(null, a.periods, `${e.id} ashtottari`)
        for (const md of a.periods) {
          expect(md.sub).toHaveLength(8)
          expect(md.sub[0]?.lord).toBe(md.lord)
          expectTiled(md, md.sub, `${e.id} ashtottari ${md.lord}`)
        }
      }

      expectTiled(null, x.chara, `${e.id} chara`)
      expect(x.chara[0]?.start_jd).toBe(birth)
      expect(x.chara.filter((md) => md.cycle === 1).map((md) => md.sign)).toHaveLength(12)
      for (const md of x.chara) {
        expect(Number.isInteger(md.years) && md.years >= 0 && md.years <= 12).toBe(true)
        // dashas §5.4/§5.6: every MD, a 0-year one included, has 12 ADs (zero-length when the MD is)
        expect(md.sub).toHaveLength(12)
        expect(md.sub[11]?.sign).toBe(md.sign) // dashas §5.6: the MD sign itself is last
        expectTiled(md, md.sub, `${e.id} chara ${md.sign}`)
      }

      expect(x.vimshottari_chains.map((c) => c.offset_years)).toEqual([10, 33.3, 71.7])
      for (const c of x.vimshottari_chains) {
        expect(c.at_jd).toBe(birth + c.offset_years * 365.256363004)
        expect(c.chain).toHaveLength(5)
        for (const p of c.chain) {
          expect(p.start_jd).toBeLessThanOrEqual(c.at_jd)
          expect(c.at_jd).toBeLessThan(p.end_jd)
        }
        // levels 1 and 2 are entries of the top-level vimshottari list
        const md = e.vimshottari.find((m) => m.start_jd === c.chain[0]?.start_jd)
        expect(md?.lord).toBe(c.chain[0]?.lord)
        expect(md?.sub?.some((ad) => ad.lord === c.chain[1]?.lord && ad.start_jd === c.chain[1]?.start_jd)).toBe(true)
      }
    }
  })

  it('panchanga-ext has the contract shape (ARCHITECTURE "Extension: panchanga-ext")', () => {
    for (const e of first) {
      if ('error' in e) throw new Error(e.error)
      const x = e['panchanga-ext']
      if (x === null) throw new Error(`${e.id}: panchanga-ext is null`)
      expect(Object.keys(x)).toEqual(PANCHANGA_EXT_KEYS)
      expect(x.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(x.polar).toBe(false) // all built-in places have a sunrise
      const sr0 = x.sunrise_jd as number
      const ss0 = x.sunset_jd as number
      const sr1 = x.next_sunrise_jd as number
      expect(sr0 < ss0 && ss0 < sr1).toBe(true)
      expect(Number.isInteger(x.vara) && (x.vara as number) >= 0 && (x.vara as number) <= 6).toBe(true)
      expect([0, 1]).toContain(x.paksha)
      expect([0, 1]).toContain(x.ayana)
      const m = x.masa
      if (m === null) throw new Error('masa is null')
      expect(m.amanta_start_jd <= sr0 && sr0 < m.amanta_end_jd).toBe(true)
      expect(x.ritu).toBe(Math.floor(m.amanta / 2)) // PS §14.2 lunar ritu (default)
      const y = x.year
      if (y === null) throw new Error('year is null')
      expect(y.vikram).toBe(y.shaka + 135)
      expect(y.kali).toBe(y.shaka + 3179)
      expect(y.shaka).toBe(Number(x.date.slice(0, 4)) - (sr0 >= y.year_start_jd ? 78 : 79))
      const sm = x.solar_month
      if (sm === null) throw new Error('solar_month is null')
      expect(sm.sankranti_jd <= sr0 && sr0 < sm.next_sankranti_jd).toBe(true)
      expect(sm.sankranti_today_jd).toBe(sm.next_sankranti_jd < sr1 ? sm.next_sankranti_jd : null)
      expect(x.abhijit === null).toBe(x.vara === 3) // PS §15.3 default `abhijit.wednesday = none`
      const horas = x.horas ?? []
      expect(horas).toHaveLength(24)
      expect(horas[0]?.start_jd).toBe(sr0)
      expect(horas[12]?.start_jd).toBe(ss0)
      const ch = x.choghadiya
      if (ch === null) throw new Error('choghadiya is null')
      expect(ch.day).toHaveLength(8)
      expect(ch.night).toHaveLength(8)
      expect(ch.day[0]?.start_jd).toBe(sr0)
      expect(ch.night[0]?.start_jd).toBe(ss0)
    }
  })

  it('panchanga-ext on a polar day keeps only date, polar and the sunrise instants (contract "Polar")', () => {
    // 2000-06-21 at 78.2°N (Longyearbyen): midnight sun, no sunrise (PS §17.4 polar rule).
    const [d] = dumpCases([{ id: 'polar', jd_ut: 2451716.5, lat: 78.22, lon: 15.65, alt: 0, tz_offset_hours: 2 }])
    if (d === undefined || 'error' in d) throw new Error('dump failed')
    const x = d['panchanga-ext']
    if (x === null) throw new Error('panchanga-ext is null')
    expect(Object.keys(x)).toEqual(PANCHANGA_EXT_KEYS)
    expect(x.polar).toBe(true)
    for (const k of PANCHANGA_EXT_KEYS.slice(5)) expect(x[k as keyof typeof x], k).toBeNull()
  })

  it('dashas-ext honours dump_settings.ashtottari_force; a non-boolean value nulls only that section', () => {
    const c = BUILTIN[0] as InstantCase
    const [forced, bad] = dumpCases([
      { ...c, dump_settings: { ashtottari_force: true } },
      { ...c, dump_settings: { ashtottari_force: 'yes' } },
    ]) as [DumpEntry, DumpEntry]
    if ('error' in forced || 'error' in bad) throw new Error('dump failed')
    const fx = forced['dashas-ext']
    expect(fx?.ashtottari.forced).toBe(true)
    expect(fx?.ashtottari.periods).not.toBeNull()
    expect(bad['dashas-ext']).toBeNull()
    expect(bad.bodies).toEqual(forced.bodies)
  })

  it('strength-ext has the contract shape (ARCHITECTURE "Extension: strength-ext")', () => {
    const POINTS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'As'] as const
    const SEVEN = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
    for (const e of first) {
      if ('error' in e) throw new Error(e.error)
      const x = e['strength-ext']
      if (x === null) throw new Error(`${e.id}: strength-ext is null`)
      expect(Object.keys(x)).toEqual([
        'vimshopaka', 'bhava_bala', 'ishta_kashta', 'ashtakavarga_reduced', 'vargas_all', 'avasthas', 'tara',
        'drishti_virupas', 'rasi_drishti', 'special_lagnas', 'upapada', 'karakas',
      ])
      for (const row of Object.values(x.vimshopaka)) {
        for (const v of Object.values(row)) expect(v >= 5 && v <= 20).toBe(true) // vargas §7.3
      }
      // bhava bala and the polar null rules: bhava_bala, varnada and pranapada are null exactly with base shadbala
      expect(x.bhava_bala === null).toBe(e.shadbala === null)
      expect(x.special_lagnas.varnada === null).toBe(e.special_lagnas.hora === null)
      expect(x.special_lagnas.pranapada === null).toBe(e.special_lagnas.hora === null)
      if (x.bhava_bala !== null && e.shadbala !== null) {
        const sb = e.shadbala
        expect(x.bhava_bala.houses).toHaveLength(12)
        for (const h of x.bhava_bala.houses) {
          expect(h.sign).toBe(Math.floor(h.madhya / 30))
          expect(h.adhipati).toBeCloseTo(sb[h.lord].total_rupas * 60, 9)
          expect(h.total).toBeCloseTo(h.adhipati + h.dig + h.drishti + h.occupation + h.day_night, 9)
        }
      }
      expect(Object.keys(x.vargas_all)).toHaveLength(24)
      for (const [k, row] of Object.entries(e.vargas)) expect(x.vargas_all[k], k).toEqual(row) // shared 20 vargas
      expect(x.tara.Mo).toBe(1)
      for (const y of SEVEN) expect(x.drishti_virupas[y][y]).toBe(0)
      expect(x.rasi_drishti.signs.flat().filter(Boolean)).toHaveLength(36) // jaimini-misc §5: every sign aspects exactly 3 signs
      for (const a of POINTS) expect(x.rasi_drishti.bodies[a][a]).toBe(false)
      expect(x.upapada).toBe(e.arudhas['A12'])
      expect(x.karakas['eight']).toEqual(e.karakas)
      expect(Object.keys(x.karakas['sevenNoPitri'] ?? {})).toEqual(['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK'])
      expect(Object.keys(x.karakas['sevenMatruPutraSame'] ?? {})).toEqual(['AK', 'AmK', 'BK', 'MK/PK', 'PiK', 'GK', 'DK'])
    }
  })

  it('is deterministic (byte-identical JSON on a second run)', () => {
    const second: DumpEntry[] = dumpCases(BUILTIN)
    expect(JSON.stringify(second)).toBe(JSON.stringify(first))
  })

  it('delta_t = SE\'s own ΔT reproduces the app\'s instant quantities exactly; SE\'s ΔT model is restored afterwards', () => {
    for (const [i, c] of BUILTIN.entries()) {
      const auto = sweDeltaTSeconds(c.jd_ut)
      const fixed = dumpCases([{ ...c, delta_t: auto / 86400 }])[0] as DumpEntry
      const base = first[i] as DumpEntry
      if ('error' in fixed || 'error' in base) throw new Error('dump failed')
      // Quantities at the birth instant are bit-identical. Quantities at other instants (sunrise Sun, end times) see
      // the constant ΔT instead of ΔT(t): measured ≤ 2.2e-8° / 6e-8 d, far below the contract tolerances.
      for (const k of ['ayanamsa', 'bodies', 'vargas', 'nakshatra', 'vimshottari', 'karakas', 'arudhas'] as const) {
        expect(JSON.stringify(fixed[k]), `${c.id} ${k}`).toBe(JSON.stringify(base[k]))
      }
      expect(sweDeltaTSeconds(c.jd_ut)).toBe(auto) // SE_DELTAT_AUTOMATIC restored
    }
  })

  it('delta_t is applied to every SE call of the case (Moon moves ~0.55"/s of ΔT)', () => {
    const c = BUILTIN[0] as InstantCase
    const plus10 = dumpCases([{ ...c, delta_t: (sweDeltaTSeconds(c.jd_ut) + 10) / 86400 }])[0] as DumpEntry
    if ('error' in plus10 || 'error' in (first[0] as DumpEntry)) throw new Error('dump failed')
    const base = first[0] as Exclude<DumpEntry, { error: string }>
    const moved = (plus10.bodies.Mo.lon - base.bodies.Mo.lon) * 3600
    expect(moved).toBeGreaterThan(3)
    expect(moved).toBeLessThan(8)
    expect(plus10.bodies.As.lon).toBeCloseTo(base.bodies.As.lon, 4) // Lagna depends on UT, not on ΔT
  })

  it('case files must carry delta_t', () => {
    expect(() => parseCases(JSON.stringify([{ ...BUILTIN[0] }]))).toThrow(/delta_t/)
    expect(parseCases(JSON.stringify([{ ...BUILTIN[0], delta_t: 7.4e-4 }]))[0]?.delta_t).toBe(7.4e-4)
  })
})
