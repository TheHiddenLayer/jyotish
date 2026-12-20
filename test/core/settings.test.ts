import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AYANAMSA_SE_ID } from '@shared/constants'
import type { AyanamsaMode } from '@shared/types'
import { CALC_SETTINGS_SCHEMA, getAt, schemaAt, SELECTABLE_AYANAMSA_MODES } from '@shared/settings'
import {
  applyKpPreset,
  dashaYearDays,
  defaultCalcSettings,
  defaultDisplaySettings,
  DEFAULT_CALC_SETTINGS,
  effectiveChalitSystem,
  mergeCalcSettings,
  mergeDisplaySettings,
  SettingsError,
  validateCalcSettings,
  validateDisplaySettings,
} from '@engine/settings'

/**
 * The calculation settings their spec marks DISPUTED, with the DEFAULT the spec states (for a fresh install; settings
 * stored before a defaults epoch keep their value until the user adopts the change, D21). Each comment names the spec's
 * settings table and the section that records the dispute.
 */
const DISPUTED_DEFAULTS: Readonly<Record<string, string | boolean>> = {
  'core.grahaYuddha.victorRule': 'northernLatitude', // astro-core §7.4.1, §7.4.11
  'core.grahaYuddha.venusAlwaysWins': false, // astro-core §7.4.1, §7.4.11 item 8
  'vargas.vimshopaka.saptavargaWeights': 'santhanamTable', // vargas §7.1, §12 item 1
  'jaimini.varnada.finalCountBy': 'lagnaParity', // jaimini-misc §0.3, §8.4
  'jaimini.upagraha.gulikaPoint': 'start', // jaimini-misc §0.3, §9.3.2
  'jaimini.upagraha.mandiPoint': 'middle', // jaimini-misc §0.3, §9.3.3 (epoch-0 settings keep 'start')
  'strength.common.mercuryRule': 'majority', // strength §B11, §B0.3
  'strength.drishti.specialModel': 'bphsAdditive', // strength §B11, §B0.4
  'strength.shadbala.paksha.moonMode': 'alwaysBenefic', // strength §B11, §B3.2 (plan D1′; epoch-0 settings keep 'byNature')
  'strength.shadbala.abdaMasa.aharganaCount': 'elapsed', // strength §B11, §B3.4
  'strength.shadbala.drik.jupiterMercuryFull': true, // strength §B11, §B6
  'yogas.gajakesari': 'bphs-36.3', // yogas §6, §11 Q20 (D7)
  'yogas.kemadruma': 'bphs-37.11', // yogas §6, §11 Q21 (D7)
  // transits §5.2, §9, §12 item 1: Phaladīpikā 26.2 (the nodes like the Sun), per docs/plan/SCOPE.md ruling 1
  // (2026-12-08), which overrides plan-final E13a; 'asSaturn' is the DISPUTED variant
  'transits.gochara.nodes': 'asSun',
}

describe('calc settings defaults (spec DEFAULT values)', () => {
  it('defaults validate against the schema', () => {
    expect(validateCalcSettings(DEFAULT_CALC_SETTINGS)).toEqual([])
    expect(validateDisplaySettings(defaultDisplaySettings())).toEqual([])
  })
  // SCOPE C85: each group is compared whole (toEqual), so a key added, renamed or dropped in it fails here.
  it('astro-core §10 defaults', () => {
    const s = DEFAULT_CALC_SETTINGS.core
    expect(s.ayanamsa.mode).toBe('LAHIRI')
    expect(s.ayanamsa.display).toBe('true')
    expect(s.nodes).toEqual({ type: 'mean', alwaysRetrograde: true })
    expect(s.positions.topocentric).toBe(false)
    expect(s.time).toEqual({
      mode: 'zone',
      lmtPolicy: 'birthplaceLongitude',
      ambiguityResolution: 'ask',
      jdConversion: 'utcToJd',
      indiaHistoricalWarning: true,
      historicalZoneWarning: true,
      ishtakalaGhatiUnit: 'mean24min',
      unknownAnchor: 'localNoon',
    })
    expect(s.houses.bhavaSystem).toBe('sripati')
    expect(s.kp.enabled).toBe(false)
    expect(s.sunrise).toEqual({
      definition: 'hinduGeometric',
      pressureHPa: 1013.25,
      temperatureC: 15,
      useElevation: false,
      polarFallback: 'none',
    })
    expect(s.motion.stationaryFraction).toBe(0.05)
    expect(s.combustion.measure).toBe('longitude')
    expect(s.combustion.saturnOrb).toBe(15)
    expect(s.combustion.orbs.Me).toEqual({ direct: 14, retrograde: 12 })
    expect(s.combustion.orbs.Ve).toEqual({ direct: 10, retrograde: 8 })
    expect(s.grahaYuddha).toEqual({ maxSeparationDeg: 1.0, victorRule: 'northernLatitude', venusAlwaysWins: false, excludeCombust: false })
    expect(s.birthTimeUncertaintySec).toBe(300)
    expect(s.ayanamsa.userAyanT0Kind).toBe('true')
  })
  it('keys declared for Wave-1 packages carry their recommended (fresh-install) defaults', () => {
    const s = DEFAULT_CALC_SETTINGS
    expect(s.panchanga.calendarAyanamsa).toBe('LAHIRI') // D5
    expect(s.dasha.chara.yearLength).toBe('inherit') // plan E14 item 2
    expect(s.jaimini.avastha).toMatchObject({ deeptadiScheme: 'bphs45' }) // plan E7 item 6
    expect(s.points).toMatchObject({ avayogi: 'plus186d40', argala: { ketuReversal: false, tieBreak: 'none' } }) // plan E9
    expect(s.yogas).toMatchObject({ catalog: 'core@1', gajakesari: 'bphs-36.3', kemadruma: 'bphs-37.11', functional: { basis: 'bphs34-table' } }) // D7, D8
    expect(s.matching).toMatchObject({ kuja: { houseSet: 'lagneVyaye', houseBasis: 'wholeSign', references: ['As', 'Mo', 'Ve'] } }) // D12
    expect(s.transits).toMatchObject({ sadeSati: { basis: 'sign' }, kantaka: { reference: 'moon' }, vedha: { nodes: 'excluded' } }) // plan E13a
    const d = defaultDisplaySettings()
    expect(d.ui).toMatchObject({ density: 'comfortable', libraryOpen: true, inspectorOpen: false, overviewSlot2: 'D9', singleKeyShortcuts: true })
    expect(d.chartAids).toMatchObject({ lagnaLordUnderline: true, moonRing: true, caption: true })
    expect(d.home).toMatchObject({ place: null })
    expect(d.format.dateOrder).toBe('dmy')
  })
  it('calculation settings read in spec order (settings.json stays readable)', () => {
    /** The keys of `obj` that `order` lists appear in that order (keys added or removed later do not matter). */
    const inOrder = (obj: object, order: readonly string[]): void => {
      const keys = Object.keys(obj)
      expect(keys.filter((k) => order.includes(k))).toEqual(order.filter((k) => keys.includes(k)))
    }
    inOrder(DEFAULT_CALC_SETTINGS, ['schemaVersion', 'core', 'vargas', 'jaimini', 'dasha', 'panchanga', 'strength', 'points', 'yogas', 'matching', 'transits'])
    expect(Object.keys(DEFAULT_CALC_SETTINGS).slice(0, 2)).toEqual(['schemaVersion', 'core'])
    inOrder(DEFAULT_CALC_SETTINGS.core, ['ayanamsa', 'nodes', 'positions', 'time', 'houses', 'kp', 'sunrise', 'motion', 'combustion', 'declination', 'grahaYuddha', 'boundaryWarningArcmin', 'birthTimeUncertaintySec'])
    inOrder(DEFAULT_CALC_SETTINGS.jaimini, ['dignity', 'drishti', 'karaka', 'arudha', 'specialLagna', 'varnada', 'pranapada', 'upagraha', 'yuddha', 'avastha'])
    inOrder(DEFAULT_CALC_SETTINGS.strength.shadbala, ['saptavargaja', 'kendradi', 'drekkanaOrder', 'dig', 'natonnata', 'sunMoonCheshta', 'paksha', 'abdaMasa', 'hora', 'ayana', 'yuddha', 'cheshta', 'drik', 'required'])
  })
  it('DISPUTED items carry the stated default', () => {
    // Each value is the DEFAULT its spec states, or its plan's (see DISPUTED_DEFAULTS).
    for (const [key, value] of Object.entries(DISPUTED_DEFAULTS)) expect(getAt(DEFAULT_CALC_SETTINGS, key), key).toBe(value)
  })
  it('every key a settings unit marks `// DISPUTED` in its DEFAULTS has its default pinned above', () => {
    // A new DISPUTED key must state its spec default here. The units mark only some of the keys their specs dispute
    // (strength marks all of its own), so the marks must be a subset of the list, each naming exactly one listed key.
    // A mark is either a trailing comment on the key's own line or a comment-only line above it: a `// … DISPUTED` line
    // with no code before its `//` belongs to the first code line after its comment block (a blank line ends the block).
    const dir = resolve('src/shared/settings')
    const marked = readdirSync(dir)
      .filter((f) => f.endsWith('.ts'))
      .flatMap((f) => {
        const lines = readFileSync(join(dir, f), 'utf8').split('\n')
        const codeOf = (l: string): string => (l.includes('//') ? l.slice(0, l.indexOf('//')) : l)
        /** The code the mark on line `i` belongs to ('' if its comment block runs into a blank line or the end). */
        const markedCode = (i: number): string => {
          for (let j = i; j < lines.length; j++) {
            const l = lines[j] ?? ''
            if (codeOf(l).trim() !== '') return codeOf(l)
            if (!l.trim().startsWith('//')) break
          }
          return ''
        }
        return lines.flatMap((l, i) => (/\/\/.*\bDISPUTED\b/.test(l) ? [{ f, l, code: markedCode(i) }] : []))
      })
    // vargas 1, jaimini 1, strength 5 when this test was written; transits later added one as a comment line above its key
    expect(marked.length).toBeGreaterThanOrEqual(7)
    for (const { f, l, code } of marked) {
      const keys = Object.keys(DISPUTED_DEFAULTS).filter((k) => new RegExp(`\\b${k.split('.').at(-1) ?? ''}\\s*:`).test(code))
      expect(keys, `${f}: ${l.trim()} → ${code.trim()}`).toHaveLength(1)
      const key = keys[0] ?? ''
      const value = DISPUTED_DEFAULTS[key]
      const literal = typeof value === 'string' ? `'${value}'` : String(value)
      expect(code, `${f}: the marked line holds ${key} = ${literal}`).toContain(`${key.split('.').at(-1) ?? ''}: ${literal}`)
    }
    for (const k of Object.keys(DISPUTED_DEFAULTS)) expect(schemaAt(CALC_SETTINGS_SCHEMA, k)?.kind, k).toMatch(/^(enum|boolean)$/)
  })
  it('the chalit system defaults to the bhava system (astro-core §5.3)', () => {
    expect(effectiveChalitSystem(DEFAULT_CALC_SETTINGS)).toBe('sripati')
    const s = mergeCalcSettings({ core: { houses: { bhavaSystem: 'placidus' } } })
    expect(effectiveChalitSystem(s)).toBe('placidus')
  })
  it('dasha year lengths (dashas §1.2)', () => {
    expect(dashaYearDays(DEFAULT_CALC_SETTINGS)).toBe(365.256363004)
    expect(dashaYearDays(mergeCalcSettings({ dasha: { dasha: { yearLength: 'savana' } } }))).toBe(360)
    expect(dashaYearDays(mergeCalcSettings({ dasha: { dasha: { yearLength: 'tropical' } } }))).toBe(365.24219)
    expect(dashaYearDays(mergeCalcSettings({ dasha: { dasha: { yearLength: 'gregorian' } } }))).toBe(365.2425)
    expect(dashaYearDays(mergeCalcSettings({ dasha: { dasha: { yearLength: 'julian' } } }))).toBe(365.25)
  })
})

describe('merge and validation', () => {
  it('merges a partial patch without mutating the defaults', () => {
    const s = mergeCalcSettings({ core: { ayanamsa: { mode: 'TRUE_CITRA' } }, vargas: { vargottama: { charts: ['D9', 'D10'] } } })
    expect(s.core.ayanamsa.mode).toBe('TRUE_CITRA')
    expect(s.core.ayanamsa.display).toBe('true')
    expect(s.vargas.vargottama.charts).toEqual(['D9', 'D10'])
    expect(DEFAULT_CALC_SETTINGS.core.ayanamsa.mode).toBe('LAHIRI')
    expect(DEFAULT_CALC_SETTINGS.vargas.vargottama.charts).toEqual(['D9'])
  })
  it('rejects invalid enum values, ranges and unknown keys with all issues listed', () => {
    let err: unknown
    try {
      mergeCalcSettings({
        core: { ayanamsa: { mode: 'FAGAN' as never }, motion: { stationaryFraction: 2 } },
        bogus: 1,
      } as never)
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(SettingsError)
    const issues = (err as SettingsError).issues
    expect(issues.some((i) => i.startsWith('core.ayanamsa.mode'))).toBe(true)
    expect(issues.some((i) => i.startsWith('core.motion.stationaryFraction'))).toBe(true)
    expect(issues.some((i) => i.startsWith('bogus'))).toBe(true)
    expect((err as SettingsError).code).toBe('INVALID_SETTINGS')
  })
  it('rejects integer-only fields with fractions and bad array entries', () => {
    expect(() => mergeCalcSettings({ dasha: { vimshottari: { levels: 2.5 } } })).toThrow(SettingsError)
    expect(() => mergeCalcSettings({ dasha: { vimshottari: { levels: 7 } } })).toThrow(SettingsError)
    expect(() => mergeCalcSettings({ vargas: { vargottama: { charts: ['D13' as never] } } })).toThrow(SettingsError)
    expect(() => mergeCalcSettings({ core: { combustion: { saturnOrb: 17 as never } } })).toThrow(SettingsError)
  })
  it('validateCalcSettings flags missing keys in a full object', () => {
    const s = defaultCalcSettings() as unknown as { core: Record<string, Record<string, unknown>> }
    delete s.core['positions']?.['topocentric']
    expect(validateCalcSettings(s)).toEqual(['core.positions.topocentric: missing'])
  })
  it('KP preset sets KRISHNAMURTI + placidus and stays overridable (astro-core §5.3)', () => {
    const kp = applyKpPreset(defaultCalcSettings())
    expect(kp.core.kp.enabled).toBe(true)
    expect(kp.core.ayanamsa.mode).toBe('KRISHNAMURTI')
    expect(kp.core.houses.bhavaSystem).toBe('placidus')
    const overridden = mergeCalcSettings({ core: { ayanamsa: { mode: 'LAHIRI' } } }, kp)
    expect(overridden.core.ayanamsa.mode).toBe('LAHIRI')
    expect(overridden.core.kp.enabled).toBe(true)
  })
  it('the settings accept exactly the selectable ayanamsa modes (the engine knows more until plan E5 offers them)', () => {
    const known = Object.keys(AYANAMSA_SE_ID) as AyanamsaMode[]
    expect(known).toEqual(expect.arrayContaining([...SELECTABLE_AYANAMSA_MODES]))
    for (const mode of known) {
      const offered = SELECTABLE_AYANAMSA_MODES.includes(mode)
      for (const patch of [{ core: { ayanamsa: { mode } } }, { panchanga: { calendarAyanamsa: mode } }]) {
        if (offered) expect(() => mergeCalcSettings(patch), mode).not.toThrow()
        else expect(() => mergeCalcSettings(patch), mode).toThrow(SettingsError)
      }
    }
    expect(mergeCalcSettings({ panchanga: { calendarAyanamsa: 'chart' } }).panchanga.calendarAyanamsa).toBe('chart')
  })
  it('array settings: at least one kuja reference, no duplicates', () => {
    expect(() => mergeCalcSettings({ matching: { kuja: { references: [] } } })).toThrow(/too few entries/)
    expect(() => mergeCalcSettings({ matching: { kuja: { references: ['Mo', 'Mo'] } } })).toThrow(/duplicate entries/)
    expect(mergeCalcSettings({ matching: { kuja: { references: ['Ve'] } } }).matching.kuja.references).toEqual(['Ve'])
  })
  it('merged arrays and records are copies, never shared with the patch', () => {
    const refs: ('As' | 'Mo' | 'Ve')[] = ['Mo']
    const s = mergeCalcSettings({ matching: { kuja: { references: refs } } })
    refs.push('Ve')
    expect(s.matching.kuja.references).toEqual(['Mo'])
    const place = { name: 'Pune', lat: 18.52, lon: 73.86, elevation: 560, tz: 'Asia/Kolkata' }
    const d = mergeDisplaySettings({ home: { place } })
    place.lat = 0
    expect(d.home.place?.lat).toBe(18.52)
  })
  it('display home place: a complete valid place or null, replaced as a whole', () => {
    const place = { name: 'Pune', lat: 18.52, lon: 73.86, elevation: 560, tz: 'Asia/Kolkata' }
    expect(mergeDisplaySettings({ home: { place } }).home.place).toEqual(place)
    expect(mergeDisplaySettings({ home: { place: null } }, mergeDisplaySettings({ home: { place } })).home.place).toBeNull()
    const bad = (p: unknown): string[] => {
      try {
        mergeDisplaySettings({ home: { place: p } } as never)
        return []
      } catch (e) {
        return (e as SettingsError).issues
      }
    }
    expect(bad({ name: 'Pune', lat: 18.52, lon: 73.86, elevation: 560 })).toEqual(['home.place.tz: missing'])
    expect(bad({ ...place, lat: 91 })).toEqual(['home.place.lat: 91 outside [-90, 90]'])
    expect(bad({ ...place, tz: 'Asia/Kolkata;rm' })).toEqual(['home.place.tz: "Asia/Kolkata;rm" is not in the expected format'])
    expect(bad({ ...place, name: '   ' })).toEqual(['home.place.name: "   " is not in the expected format'])
    expect(bad({ ...place, name: '' })).toEqual(['home.place.name: must not be empty'])
    expect(bad({ ...place, name: 'x'.repeat(301) })).toEqual(['home.place.name: longer than 300 characters'])
    expect(bad({ ...place, extra: 1 })).toEqual(['home.place.extra: unknown key'])
    expect(bad({ ...place, name: 7 })).toEqual(['home.place.name: expected a string'])
    expect(bad('Pune')).toEqual(['home.place: expected an object or null'])
    expect(bad([place])).toEqual(['home.place: expected an object or null'])
    // a gazetteer place whose elevation is not known (astro-core §4.1 PL-3, 2026-12-09): null is kept, not 0
    const tromso = { name: 'Tromsø', lat: 69.6496, lon: 18.957, elevation: null, tz: 'Europe/Oslo' }
    expect(mergeDisplaySettings({ home: { place: tromso } }).home.place).toEqual(tromso)
    expect(bad({ ...place, elevation: '560' })).toEqual(['home.place.elevation: expected a finite number or null'])
    expect(bad({ ...place, elevation: 9001 })).toEqual(['home.place.elevation: 9001 outside [-500, 9000]'])
    // SCOPE C49: one height floor, the engine's −500 m (astro-core §6.2 "Observer range"), at both ends of it
    expect(bad({ ...place, elevation: -500 })).toEqual([])
    expect(bad({ ...place, elevation: -500.5 })).toEqual(['home.place.elevation: -500.5 outside [-500, 9000]'])
  })
  it('display settings merge/validate', () => {
    const d = mergeDisplaySettings({ format: { clock: '12h' }, labels: { script: 'hi' } })
    expect(d.format.clock).toBe('12h')
    expect(d.format.angleRounding).toBe('truncate')
    expect(() => mergeDisplaySettings({ format: { secondsDecimals: 3 as never } })).toThrow(SettingsError)
  })
})
