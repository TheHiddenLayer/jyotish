import { describe, expect, it } from 'vitest'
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

describe('calc settings defaults (spec DEFAULT values)', () => {
  it('defaults validate against the schema', () => {
    expect(validateCalcSettings(DEFAULT_CALC_SETTINGS)).toEqual([])
    expect(validateDisplaySettings(defaultDisplaySettings())).toEqual([])
  })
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
    expect(s.grahaYuddha).toEqual({ maxSeparationDeg: 1.0, victorRule: 'northernLatitude', venusAlwaysWins: false })
    expect(s.boundaryWarningArcmin).toBe(2)
  })
  it('DISPUTED items carry the stated default', () => {
    expect(DEFAULT_CALC_SETTINGS.vargas.vimshopaka.saptavargaWeights).toBe('santhanamTable')
    expect(DEFAULT_CALC_SETTINGS.jaimini.varnada.finalCountBy).toBe('lagnaParity')
    expect(DEFAULT_CALC_SETTINGS.strength.drishti.specialModel).toBe('bphsAdditive')
    expect(DEFAULT_CALC_SETTINGS.strength.shadbala.paksha.moonMode).toBe('byNature')
    expect(DEFAULT_CALC_SETTINGS.strength.shadbala.abdaMasa.aharganaCount).toBe('elapsed')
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
    const s = defaultCalcSettings() as unknown as { core: Record<string, unknown> }
    delete s.core['boundaryWarningArcmin']
    expect(validateCalcSettings(s)).toEqual(['core.boundaryWarningArcmin: missing'])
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
  it('display settings merge/validate', () => {
    const d = mergeDisplaySettings({ format: { clock: '12h' }, labels: { script: 'hi' } })
    expect(d.format.clock).toBe('12h')
    expect(d.format.angleRounding).toBe('truncate')
    expect(() => mergeDisplaySettings({ format: { secondsDecimals: 3 as never } })).toThrow(SettingsError)
  })
})
