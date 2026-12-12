/**
 * Cross-check dump contract tests (docs/ARCHITECTURE.md "Cross-check canonical dump") on built-in cases: key set and
 * order equal to oracle/dump.py, value types and ranges, determinism (two runs give byte-identical JSON), the
 * per-case ephemeris memo (results equal to the uncached ones) and `scripts/dump-ts.mjs`, which writes the TypeScript
 * dump of a case file outside the test runner (no per-test time limit) on parallel workers.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { InstantCase } from '@engine/index'
import { canonicalDump, computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings, sweDeltaTSeconds } from '@engine/index'
import { DUMP_EXT_KEYS } from '@engine/dumpExt'
import { nextSunEvent, siderealPosition, withEphemerisMemo, withUserDeltaT } from '@engine/ephemeris'
import { caseCalcSettings, dumpCases, dumpEntryText, EPHE_DIR, parseCases, type DumpEntry } from './dump-runner'

/** The shipped extension keys: computed for every case. */
const SHIPPED_EXT_KEYS = [
  'time-ext', 'sky-ext', 'panchanga2-ext', 'graha-ext', 'avastha-ext', 'jaimini2-ext', 'points-ext', 'functional-ext',
  'yogas-ext', 'matching-ext', 'sensitivity-ext', 'transits-ext', 'unknown-ext', 'panchanga-birth-ext',
]

/** The instrument keys (docs/spec/redesign/IC.md §13): each is absent from every case's dump until its unit lands. */
const INSTRUMENT_EXT_KEYS = [
  'series-ext', 'panchanga-cycle-ext', 'calendar-year-ext', 'transit-spans-ext', 'synodic-ext', 'bhavesha-ext',
  'bhava-links-ext', 'dasha-window-ext', 'sensitivity-window-ext', 'karaka-stability-ext', 'av-trace-ext',
]

/** Extension registry keys after "dashas-ext" (ARCHITECTURE "Extension registry"; = oracle/dump.py EXT_KEYS). */
const EXT_KEYS = [...SHIPPED_EXT_KEYS, ...INSTRUMENT_EXT_KEYS]

const ORACLE_KEY_ORDER = [
  'id', 'ayanamsa', 'bodies', 'vargas', 'nakshatra', 'vimshottari', 'panchanga', 'panchanga-ext', 'ashtakavarga',
  'shadbala', 'strength-ext', 'karakas', 'arudhas', 'special_lagnas', 'upagrahas', 'dashas-ext', ...EXT_KEYS,
]

/** ARCHITECTURE "Extension: panchanga-ext" key order (= oracle/py/panchanga_ext.py KEYS). */
const PANCHANGA_EXT_KEYS = [
  'date', 'polar', 'sunrise_jd', 'sunset_jd', 'next_sunrise_jd', 'vara', 'paksha', 'masa', 'year', 'ayana', 'ritu',
  'solar_month', 'rahu_kalam', 'yamaganda', 'gulika_kalam', 'abhijit', 'horas', 'choghadiya',
]

const YOGINI_NAMES = ['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata']

/**
 * Top-level keys of every extension section, in order, as oracle/dump.py writes them for the three built-in cases
 * (the same list for each; recorded 2026-12-07 from `dump.dump_case` with delta_t = swe.deltat(jd_ut)). Each is the
 * key order of the section's spec (transits §8, unknown-time, astro-core §1.4.10, …).
 */
const ORACLE_EXT_SECTION_KEYS: Record<string, string[]> = {
  'time-ext': ['vedic_day_date', 'sunrise', 'next_sunrise', 'probes', 'roundtrip'],
  'sky-ext': ['ayanamsa', 'moon_phase', 'places'],
  'panchanga2-ext': ['date', 'places', 'vedic_day'],
  'graha-ext': ['vargaDignity', 'yuddha', 'yuddhaExcluded', 'combustionOrbs'],
  'avastha-ext': ['scheme', 'inputs', 'bphs45', 'phaladeepika3'],
  'jaimini2-ext': ['karakamsha', 'karaka_ties', 'special_lagnas', 'time_upagrahas', 'gulika_equals_mandi', 'polar', 'convention', 'by_varga'],
  'points-ext': ['indu', 'bhriguBindu', 'yogi', 'avayogi', 'beeja', 'kshetra', 'khara', 'pushkara', 'argala'],
  'functional-ext': ['natures', 'natureWarnings', 'functional'],
  'yogas-ext': ['catalog', 'ruleVariants', 'presentCount', 'items'],
  'matching-ext': ['kuja', 'moon'],
  'sensitivity-ext': ['uncertainty_ms', 'lagna_computed', 'facts', 'warnings'],
  'transits-ext': ['window', 'natal', 'initial', 'events', 'saturn', 'gochara', 'kakshya'],
  'unknown-ext': [
    'date', 'window_start_jd', 'window_end_jd', 'anchor', 'anchor_used', 'fallback', 'working_jd', 'moon_signs',
    // lat_range: UT-12 since the Wave 2A residue (each graha's UT-8 latitude range; oracle unknown_ext the same);
    // varga_deg_arcs: UT-12 since the Wave 2A residue close-out (UT-8 vargaDegArcs per core dump varga; oracle the same)
    'moon_nakshatras', 'dasha_candidates', 'unavailable', 'indeterminate_conditional', 'lat_range', 'varga_deg_arcs',
  ],
  'panchanga-birth-ext': [
    'calendar_ayanamsa', 'basis', 'ayana_system', 'ritu_system', 'nakshatra', 'yoga', 'moon_sign', 'sun_sign', 'paksha',
    'masa', 'year', 'ayana', 'ritu', 'topocentric', 'paksha_for_dashas', 'notes',
  ],
  // IC §13: the IR that lands a key records its section's keys here (IC's empty units have none)
  'series-ext': ['transit', 'sun_moon'],
  'panchanga-cycle-ext': ['jd_ut', 'places', 'karana'],
  'calendar-year-ext': ['year', 'start_jd', 'end_jd', 'calendar_ayanamsa', 'months', 'sankrantis', 'margins', 'sun', 'source'],
  'transit-spans-ext': ['window', 'sign_spans', 'aspect_spans', 'double_transit', 'contacts'],
  'synodic-ext': ['jd_ut', 'cycles'],
  'bhavesha-ext': ['lagna', 'moon'],
  'bhava-links-ext': ['lagna', 'moon'],
  'dasha-window-ext': ['envelope_300', 'envelope_21600', 'window'],
  'sensitivity-window-ext': ['window', 'varga_cells', 'vimshopaka_day_range'],
  'karaka-stability-ext': ['alternates', 'order_stability', 'advancement_range', 'karaka_day'],
  'av-trace-ext': ['next_bindu', 'trace', 'bav_offsets', 'kakshya_source'],
}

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

describe('canonical dump contract', () => {
  const first = dumpCases(BUILTIN)

  it('every case computes without error', () => {
    for (const d of first) expect('error' in d ? d.error : null, d.id).toBeNull()
  })

  it('keys and key order equal oracle/dump.py (an instrument key not landed is absent, IC §13)', () => {
    for (const d of first) expect(Object.keys(d)).toEqual(ORACLE_KEY_ORDER.filter((k) => !INSTRUMENT_EXT_KEYS.includes(k) || k in d))
  })

  it('the extension registry lists exactly the registered keys, in order', () => {
    expect(DUMP_EXT_KEYS).toEqual(EXT_KEYS)
  })

  it('every shipped extension section is computed for every built-in case, with the oracle\'s top-level keys in order', () => {
    expect(Object.keys(ORACLE_EXT_SECTION_KEYS)).toEqual(EXT_KEYS)
    for (const e of first) {
      if ('error' in e) throw new Error(e.error)
      for (const k of SHIPPED_EXT_KEYS) {
        const x: unknown = e[k as keyof typeof e]
        if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Error(`${e.id} ${k}: not an object (${String(x)})`)
        expect(Object.keys(x), `${e.id} ${k}`).toEqual(ORACLE_EXT_SECTION_KEYS[k])
      }
    }
  })

  it('each instrument key is all-or-nothing: present in every case or in none, with its recorded keys (IC §13)', () => {
    for (const k of INSTRUMENT_EXT_KEYS) {
      const present = first.filter((e) => k in e)
      expect([0, first.length], k).toContain(present.length)
      for (const e of present) {
        const x: unknown = e[k as keyof typeof e]
        if (typeof x === 'object' && x !== null && !Array.isArray(x)) expect(Object.keys(x), `${e.id} ${k}`).toEqual(ORACLE_EXT_SECTION_KEYS[k])
      }
    }
  })

  it('dump_settings.calc patches the case settings with the validating merge', () => {
    expect(caseCalcSettings({})).toBe(DEFAULT_CALC_SETTINGS)
    expect(caseCalcSettings({ dump_settings: { ashtottari_force: true } })).toBe(DEFAULT_CALC_SETTINGS)
    expect(caseCalcSettings({ dump_settings: 'x' })).toBe(DEFAULT_CALC_SETTINGS)
    const s = caseCalcSettings({ dump_settings: { calc: { core: { ayanamsa: { mode: 'KRISHNAMURTI' } } } } })
    expect(s.core.ayanamsa.mode).toBe('KRISHNAMURTI')
    expect(s.core.houses).toEqual(DEFAULT_CALC_SETTINGS.core.houses)
    expect(() => caseCalcSettings({ dump_settings: { calc: { core: { nope: 1 } } } })).toThrow()
    for (const calc of [[], null, 'x']) expect(() => caseCalcSettings({ dump_settings: { calc } })).toThrow(/must be an object/)
  })

  it('a dump_settings.calc patch changes the chart; an invalid one makes the case an error', () => {
    const c = BUILTIN[0] as InstantCase
    const [kp, bad] = dumpCases([
      { ...c, dump_settings: { calc: { core: { ayanamsa: { mode: 'KRISHNAMURTI' } } } } },
      { ...c, dump_settings: { calc: { core: { ayanamsa: { mode: 'NOPE' } } } } },
    ]) as [DumpEntry, DumpEntry]
    const base = first[0] as DumpEntry
    if ('error' in kp || 'error' in base) throw new Error('dump failed')
    expect(kp.ayanamsa).not.toBe(base.ayanamsa)
    expect(Math.abs(kp.ayanamsa - base.ayanamsa)).toBeLessThan(0.2) // KP vs Lahiri differ by a few arcminutes
    expect('error' in bad).toBe(true)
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

  it('dumpEntryText: entries joined by ",\\n" inside "[\\n … \\n]" are exactly JSON.stringify(entries, null, 1)', () => {
    const entries: DumpEntry[] = [...first, { id: 'bad', error: 'SettingsError: x\ny' }]
    expect(`[\n${entries.map(dumpEntryText).join(',\n')}\n]`).toBe(JSON.stringify(entries, null, 1))
  })
})

describe('panchanga-ext under a calendar ayanāṃśa other than the chart’s (panchanga §2.5.3, §16.4)', () => {
  // The element functions use the ayanāṃśa they are given, so the dump's `solar_month` saṃkrāntis must be read on
  // calSettings (§2.5.3: "any reader of a calendar quantity through an element function must pass calSettings
  // itself"), as the day record's `sunRashi` is. Read on the chart basis they were about 1.5 d early under RAMAN, and a
  // case whose Sun sign at sunrise differs between the two bases made the section throw (null).
  const RAMAN = { panchanga: { calendarAyanamsa: 'RAMAN' } }
  // Oracle vectors: oracle/dump.py (oracle/py/panchanga_ext.py, written from the spec), 2026-12-08, on cases of
  // `oracle/gen_cases.py 100 --seed 4242` with this patch. E0094 has the Sun on a sign boundary at the birth instant;
  // E0090 has a saṃkrānti before the next sunrise.
  const VECTORS = [
    {
      c: { id: 'E0094-sun-sign+0s', jd_ut: 2452229.6848017783, lat: -8.492269779142369, lon: 150.42990822289215, alt: 0, tz_offset_hours: 10, delta_t: 0.0007439323958058422 },
      want: { sun_sign: 7, sankranti_jd: 2452228.249637492, next_sankranti_jd: 2452257.874308236, sankranti_today_jd: null },
    },
    {
      c: { id: 'R0000', jd_ut: 2417109.2274422944, lat: 48.668802734954696, lon: -30.35025948708696, alt: 0, tz_offset_hours: -2, delta_t: 6.83591786524133e-5 },
      want: { sun_sign: 5, sankranti_jd: 2417103.1104375236, next_sankranti_jd: 2417133.6280174367, sankranti_today_jd: null },
    },
    {
      c: { id: 'E0090-lagna-nak+0.001s', jd_ut: 2424468.4586648974, lat: 17.544456512055916, lon: 142.33154963395037, alt: 0, tz_offset_hours: 9.5, delta_t: 0.0002778389468890925 },
      want: { sun_sign: 6, sankranti_jd: 2424438.7591192476, next_sankranti_jd: 2424468.767803823, sankranti_today_jd: 2424468.767803823 },
    },
  ]
  const JD_TOL = 1e-5 // compare.py: keys ending in _jd

  it('gives the solar month of the RAMAN-sidereal Sun, as the oracle does', () => {
    const out = dumpCases(VECTORS.map((v) => ({ ...v.c, dump_settings: { calc: RAMAN } })))
    for (const [i, v] of VECTORS.entries()) {
      const e = out[i] as DumpEntry
      if ('error' in e) throw new Error(e.error)
      const sm = e['panchanga-ext']?.solar_month
      if (sm === undefined || sm === null) throw new Error(`${v.c.id}: panchanga-ext or its solar_month is null`)
      expect(sm.sun_sign, v.c.id).toBe(v.want.sun_sign)
      expect(Math.abs(sm.sankranti_jd - v.want.sankranti_jd), `${v.c.id} sankranti_jd`).toBeLessThanOrEqual(JD_TOL)
      expect(Math.abs(sm.next_sankranti_jd - v.want.next_sankranti_jd), `${v.c.id} next_sankranti_jd`).toBeLessThanOrEqual(JD_TOL)
      if (v.want.sankranti_today_jd === null) expect(sm.sankranti_today_jd, v.c.id).toBeNull()
      else expect(Math.abs((sm.sankranti_today_jd ?? Number.NaN) - v.want.sankranti_today_jd), `${v.c.id} today`).toBeLessThanOrEqual(JD_TOL)
    }
  })

  it('each saṃkrānti is a sign-boundary crossing of the RAMAN-sidereal Sun (Swiss Ephemeris, not the chart’s Lahiri)', () => {
    const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    const out = dumpCases(VECTORS.map((v) => ({ ...v.c, dump_settings: { calc: RAMAN } })))
    for (const [i, v] of VECTORS.entries()) {
      const e = out[i] as DumpEntry
      if ('error' in e) throw new Error(e.error)
      const sm = e['panchanga-ext']?.solar_month
      if (sm === undefined || sm === null) throw new Error(`${v.c.id}: solar_month is null`)
      withUserDeltaT(v.c.delta_t, () => {
        for (const [t, sign] of [
          [sm.sankranti_jd, sm.sun_sign],
          [sm.next_sankranti_jd, (sm.sun_sign + 1) % 12],
        ] as const) {
          const lon = siderealPosition(t, 'Su', raman).lon
          // signed distance to the boundary 30·sign; the Sun moves ~1°/d, so 1e-6° is about 0.1 s
          const d = ((lon - 30 * sign + 540) % 360) - 180
          expect(Math.abs(d), `${v.c.id} λS at ${t}`).toBeLessThan(1e-6)
        }
      })
    }
  })
})

/** The built-in cases with SE's own ΔT at each instant written in, as gen_cases.py writes it (days). */
function casesWithDeltaT(): (InstantCase & { delta_t: number; dump_settings?: unknown })[] {
  initEphemeris(EPHE_DIR)
  return BUILTIN.map((c) => ({ ...c, delta_t: sweDeltaTSeconds(c.jd_ut) / 86400 }))
}

describe('ephemeris memo of the dump runner (withEphemerisMemo)', () => {
  const VARIANT = {
    core: { ayanamsa: { mode: 'KRISHNAMURTI' }, nodes: { type: 'true' }, positions: { topocentric: true }, sunrise: { definition: 'upperLimbRefracted' } },
  }

  it('changes no value: each case dumped without the memo is byte-identical (defaults and a topocentric variant)', () => {
    const cases = casesWithDeltaT()
    for (const c of [...cases, ...cases.map((x) => ({ ...x, id: `${x.id}#v`, dump_settings: { calc: VARIANT } }))]) {
      const settings = caseCalcSettings(c)
      const plain = withUserDeltaT(c.delta_t, () =>
        canonicalDump(c.id, computeChartForInstant(c, settings, () => c.delta_t * 86400), c.dump_settings, { ...c }),
      )
      const [memoised] = dumpCases([c])
      expect(JSON.stringify(memoised), c.id).toBe(JSON.stringify(plain))
    }
  })

  it('keys every result on the SE state it was computed under: sidereal mode, observer and ΔT', () => {
    initEphemeris(EPHE_DIR)
    const t = 2451545.25
    const lahiri = DEFAULT_CALC_SETTINGS
    const kp = mergeCalcSettings({ core: { ayanamsa: { mode: 'KRISHNAMURTI' } } })
    const topo = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    const ujjain = { lat: 23.1765, lon: 75.7885, elevation: 0 }
    const tromso = { lat: 69.65, lon: 18.96, elevation: 100 }
    const uncached = {
      lahiri: siderealPosition(t, 'Mo', lahiri),
      kp: siderealPosition(t, 'Mo', kp),
      ujjain: siderealPosition(t, 'Mo', topo, ujjain),
      tromso: siderealPosition(t, 'Mo', topo, tromso),
      rise: nextSunEvent(t, tromso, lahiri, 'rise'),
      dt1: withUserDeltaT(7e-4, () => siderealPosition(t, 'Mo', lahiri)),
      dt2: withUserDeltaT(8e-4, () => siderealPosition(t, 'Mo', lahiri)),
    }
    // the pairs differ, so a result served under the wrong state would show
    expect(uncached.kp.lon).not.toBe(uncached.lahiri.lon)
    expect(uncached.tromso.lon).not.toBe(uncached.ujjain.lon)
    expect(uncached.dt2.lon).not.toBe(uncached.dt1.lon)
    const memoised = withEphemerisMemo(() => ({
      lahiri: [siderealPosition(t, 'Mo', lahiri), siderealPosition(t, 'Mo', lahiri)],
      kp: siderealPosition(t, 'Mo', kp),
      ujjain: siderealPosition(t, 'Mo', topo, ujjain),
      tromso: siderealPosition(t, 'Mo', topo, tromso),
      rise: [nextSunEvent(t, tromso, lahiri, 'rise'), nextSunEvent(t, tromso, lahiri, 'rise')],
      ujjainAfterRise: siderealPosition(t, 'Mo', topo, ujjain), // a rise search sets SE's observer itself
      dt1: withUserDeltaT(7e-4, () => siderealPosition(t, 'Mo', lahiri)),
      dt2: withUserDeltaT(8e-4, () => siderealPosition(t, 'Mo', lahiri)),
      lahiriAfter: siderealPosition(t, 'Mo', lahiri),
    }))
    expect(memoised.lahiri).toEqual([uncached.lahiri, uncached.lahiri])
    expect(memoised.kp).toEqual(uncached.kp)
    expect(memoised.ujjain).toEqual(uncached.ujjain)
    expect(memoised.tromso).toEqual(uncached.tromso)
    expect(memoised.rise).toEqual([uncached.rise, uncached.rise])
    expect(memoised.ujjainAfterRise).toEqual(uncached.ujjain)
    expect(memoised.dt1).toEqual(uncached.dt1)
    expect(memoised.dt2).toEqual(uncached.dt2)
    expect(memoised.lahiriAfter).toEqual(uncached.lahiri)
  })
})

describe('scripts/dump-ts.mjs (the gate\'s TypeScript dump, outside the test runner)', () => {
  const SCRIPT = resolve('scripts/dump-ts.mjs')
  const run = (...args: string[]): ReturnType<typeof spawnSync> => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })

  it('writes on two workers exactly what dumpCases gives, in case order, with a case error kept as an entry', { timeout: 180_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'jyotish-dump-ts-'))
    try {
      const good = casesWithDeltaT()
      const cases = [...good, { ...(good[0] as (typeof good)[number]), id: 'bad-patch', dump_settings: { calc: { core: { nope: 1 } } } }]
      const casesPath = join(dir, 'cases.json')
      const outPath = join(dir, 'ts.json')
      writeFileSync(casesPath, JSON.stringify(cases))
      const r = run(casesPath, outPath, '--jobs', '2')
      expect(r.status, String(r.stderr)).toBe(0)
      expect(String(r.stdout)).toContain(`[dump-ts] 4 cases, 1 errors -> ${outPath}`)
      // a quiet stderr (no section of these cases throws, so there is no "[dump-ts] <section> failed" note): the workers
      // no longer run Vite's client dependency optimizer, whose concurrent runs printed "error while updating
      // dependencies" (ENOTEMPTY on node_modules/.vite/deps) while the dump still succeeded
      expect(String(r.stderr)).not.toMatch(/error while updating dependencies|ENOTEMPTY/)
      expect(String(r.stderr)).toBe('')
      const expected = dumpCases(cases)
      expect('error' in (expected[3] as DumpEntry)).toBe(true)
      expect(readFileSync(outPath, 'utf8')).toBe(JSON.stringify(expected, null, 1))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('refuses bad arguments (exit 2) and an empty case file (exit 1)', { timeout: 60_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'jyotish-dump-ts-'))
    try {
      const empty = join(dir, 'empty.json')
      writeFileSync(empty, '[]')
      expect(run().status).toBe(2)
      expect(run(join(dir, 'missing.json'), join(dir, 'out.json')).status).toBe(2)
      expect(run(empty, join(dir, 'out.json'), '--jobs', '0').status).toBe(2)
      const r = run(empty, join(dir, 'out.json'))
      expect(r.status).toBe(1)
      expect(String(r.stderr)).toContain('no cases')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
