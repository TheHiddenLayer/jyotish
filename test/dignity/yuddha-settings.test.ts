/**
 * Settings unit `yuddha` (astro-core §7.4.1, §7.4.8): the merged `core.grahaYuddha` group, the epoch-1 removal of
 * `jaimini.yuddha` and `strength.shadbala.yuddha.{victor, venusAlwaysWins}` (REMOVED with `mapTo`, D37) and the
 * `migrate` step that merges the three epoch-0 groups key by key. Expected notes are the §7.4.8 templates filled in by
 * hand for each input.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput } from '@shared/types'
import { CALC_SETTINGS_SCHEMA, DEFAULT_CALC_SETTINGS, applyEpochUpgrades, getAt, schemaLeafPaths } from '@shared/settings'
import { DEFAULTS, REMOVED, UPGRADES, migrateYuddhaGroups } from '@shared/settings/yuddha'
import { mergeCalcSettings, upgradeCalcSettings } from '@engine/settings'
import { computeChart, initEphemeris } from '@engine/index'

initEphemeris(resolve('resources/ephe'))

type Raw = Record<string, unknown>
const EPOCH0 = (JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8')) as { calc: Raw }).calc
/** The epoch-0 defaults file with the three yuddha groups replaced (an absent group is deleted). */
function epoch0With(groups: { C?: Raw | null; J?: Raw | null; S?: Raw | null }): Raw {
  const raw = structuredClone(EPOCH0) as { core: Raw; jaimini: Raw; strength: { shadbala: Raw } }
  const set = (parent: Raw, key: string, g: Raw | null | undefined, base: Raw): void => {
    if (g === null) delete parent[key]
    else if (g !== undefined) parent[key] = { ...base, ...g }
  }
  set(raw.core, 'grahaYuddha', groups.C, raw.core['grahaYuddha'] as Raw)
  set(raw.jaimini, 'yuddha', groups.J, raw.jaimini['yuddha'] as Raw)
  set(raw.strength.shadbala, 'yuddha', groups.S, raw.strength.shadbala['yuddha'] as Raw)
  return raw
}
function migrate(raw: Raw): { raw: Raw; notes: string[] } {
  const out = structuredClone(raw)
  const notes: string[] = []
  migrateYuddhaGroups(out, { note: (m) => notes.push(m) })
  return { raw: out, notes }
}
const C_OF = (r: Raw): unknown => getAt(r, 'core.grahaYuddha')

const DELHI_2023: ChartInput = {
  name: 'Delhi 2023-03-02',
  dateTime: { year: 2023, month: 3, day: 2, hour: 12, minute: 0, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

describe('astro-core §7.4.1 group and §7.4.8 declarations', () => {
  it('defaults and schema leaves of the unit', () => {
    expect(DEFAULTS).toEqual({
      core: { grahaYuddha: { maxSeparationDeg: 1, victorRule: 'northernLatitude', venusAlwaysWins: false, excludeCombust: false } },
      strength: { shadbala: { yuddha: { method: 'bphs' } } },
    })
    const leaves = schemaLeafPaths(CALC_SETTINGS_SCHEMA)
    for (const k of ['maxSeparationDeg', 'victorRule', 'venusAlwaysWins', 'excludeCombust']) expect(leaves).toContain(`core.grahaYuddha.${k}`)
    expect(leaves).toContain('strength.shadbala.yuddha.method')
    expect(leaves.filter((p) => p.startsWith('jaimini.yuddha') || p === 'strength.shadbala.yuddha.victor' || p === 'strength.shadbala.yuddha.venusAlwaysWins')).toEqual([])
    for (const rule of ['northernLatitude', 'lesserLongitude', 'higherLongitude', 'brightness'] as const) {
      expect(mergeCalcSettings({ core: { grahaYuddha: { victorRule: rule } } }).core.grahaYuddha.victorRule).toBe(rule)
    }
    expect(() => mergeCalcSettings({ core: { grahaYuddha: { maxSeparationDeg: 31 } } })).toThrow()
    expect(() => mergeCalcSettings({ jaimini: { yuddha: { winnerRule: 'brightness' } } } as never)).toThrow()
  })
  it('REMOVED, UPGRADES[1] and DEFAULT_CHANGES as §7.4.8 lists them', () => {
    expect(REMOVED).toEqual([
      { key: 'jaimini.yuddha.maxSeparationDeg', epoch: 1, mapTo: 'core.grahaYuddha.maxSeparationDeg' },
      { key: 'jaimini.yuddha.winnerRule', epoch: 1 },
      { key: 'strength.shadbala.yuddha.victor', epoch: 1, mapTo: 'core.grahaYuddha.victorRule' },
      { key: 'strength.shadbala.yuddha.venusAlwaysWins', epoch: 1, mapTo: 'core.grahaYuddha.venusAlwaysWins' },
    ])
    expect(UPGRADES[1]?.added).toEqual([{ key: 'core.grahaYuddha.excludeCombust', legacy: false }])
    expect(UPGRADES[1]?.migrate).toBe(migrateYuddhaGroups)
  })
})

describe('astro-core §7.4.8 tests', () => {
  it('1. an epoch-0 file with the full defaults upgrades with no issue, no note and the same yuddha output', () => {
    const { settings, issues, notes } = upgradeCalcSettings(EPOCH0)
    expect(issues).toEqual([])
    expect(notes).toEqual([])
    expect(settings.core.grahaYuddha).toEqual(DEFAULT_CALC_SETTINGS.core.grahaYuddha)
    expect(settings.strength.shadbala.yuddha).toEqual({ method: 'bphs' })
    expect('yuddha' in settings.jaimini).toBe(false)
    // 2023-03-02 12:00 IST holds two wars (astro-core §7.4.9: Me/Sa and Ju/Ve), decided as epoch 0 decided them
    const a = computeChart(DELHI_2023, settings)
    const b = computeChart(DELHI_2023, DEFAULT_CALC_SETTINGS)
    expect(a.dignity.yuddha.map((y) => [y.a, y.b, y.winner, y.rule])).toEqual([
      ['Me', 'Sa', 'Sa', 'northernLatitude'],
      ['Ju', 'Ve', 'Ve', 'northernLatitude'],
    ])
    expect([a.dignity.yuddha, a.dignity.yuddhaExcluded]).toEqual([b.dignity.yuddha, b.dignity.yuddhaExcluded])
  })

  it('2. non-default old keys map per key, each conflict is reported, and no "unknown key" issue remains', () => {
    const raw = epoch0With({ J: { maxSeparationDeg: 0.5, winnerRule: 'brightness' }, S: { victor: 'higherLongitude', venusAlwaysWins: true, method: 'ramanDiameter' } })
    const { settings, issues, notes } = upgradeCalcSettings(raw)
    expect(issues).toEqual([])
    expect(settings.core.grahaYuddha).toEqual({ maxSeparationDeg: 0.5, victorRule: 'brightness', venusAlwaysWins: true, excludeCombust: false })
    expect(settings.strength.shadbala.yuddha).toEqual({ method: 'ramanDiameter' })
    expect('yuddha' in settings.jaimini).toBe(false)
    expect(notes).toEqual([
      // victorRule: J (brightness) precedes S (higherLongitude); venusAlwaysWins: only S is customised (J's false is the default)
      'core.grahaYuddha.victorRule: kept jaimini.yuddha.winnerRule = "brightness"; dropped strength.shadbala.yuddha.victor = "higherLongitude" (graha yuddha settings merged; astro-core §7.4)',
      // epoch 0: dignity used J (customised): < 0.5°, brightness, false; Shadbala used < 1°, higherLongitude, true
      'Graha yuddha now uses separation < 0.5°, victor brightness, Venus always wins true (was < 0.5°, brightness, false) (astro-core §7.4)',
      'Yuddha bala now uses separation < 0.5°, victor brightness, Venus always wins true (was < 1°, higherLongitude, true) (astro-core §7.4; strength §B3.6)',
    ])
  })

  it('2b. every customised value of a single old key reaches the merged group (mapTo or migrate)', () => {
    const cases: [Parameters<typeof epoch0With>[0], Partial<CalcSettings['core']['grahaYuddha']>][] = [
      [{ J: { maxSeparationDeg: 2 } }, { maxSeparationDeg: 2 }],
      [{ J: { winnerRule: 'brightness' } }, { victorRule: 'brightness' }],
      [{ J: { winnerRule: 'latitudeVenusAlwaysWins' } }, { venusAlwaysWins: true }],
      [{ S: { victor: 'higherLongitude' } }, { victorRule: 'higherLongitude' }],
      [{ S: { venusAlwaysWins: true } }, { venusAlwaysWins: true }],
      [{ C: { victorRule: 'lesserLongitude' }, S: { victor: 'higherLongitude' } }, { victorRule: 'lesserLongitude' }],
    ]
    for (const [groups, want] of cases) {
      const { settings, issues } = upgradeCalcSettings(epoch0With(groups))
      expect([groups, issues]).toEqual([groups, []])
      expect([groups, settings.core.grahaYuddha]).toEqual([groups, { ...DEFAULT_CALC_SETTINGS.core.grahaYuddha, ...want }])
    }
  })

  it('3. migrate is idempotent on its own output (and on the upgraded file)', () => {
    const raw = epoch0With({ C: { maxSeparationDeg: 1.5 }, J: { maxSeparationDeg: 0.5, winnerRule: 'latitudeVenusAlwaysWins' }, S: { victor: 'higherLongitude' } })
    const once = migrate(raw)
    const twice = migrate(once.raw)
    expect(twice.raw).toEqual(once.raw)
    expect(C_OF(once.raw)).toEqual({ maxSeparationDeg: 1.5, victorRule: 'higherLongitude', venusAlwaysWins: true })
    const up = applyEpochUpgrades('calc', raw, DEFAULT_CALC_SETTINGS, 0)
    const again = migrate(up.raw as Raw)
    expect(again.raw).toEqual(up.raw)
    expect(again.notes.filter((n) => n.includes('graha yuddha settings merged'))).toEqual([]) // the old keys are gone
  })

  it('4a. J winnerRule = latitudeVenusAlwaysWins alone: northernLatitude + Venus, no conflict, a Shadbala note', () => {
    const { raw, notes } = migrate(epoch0With({ J: { winnerRule: 'latitudeVenusAlwaysWins' } }))
    expect(C_OF(raw)).toEqual({ maxSeparationDeg: 1, victorRule: 'northernLatitude', venusAlwaysWins: true })
    expect(notes).toEqual([
      'Yuddha bala now uses separation < 1°, victor northernLatitude, Venus always wins true (was < 1°, northernLatitude, false) (astro-core §7.4; strength §B3.6)',
    ])
  })

  it('4b. C maxSeparationDeg 1.5 and J 0.5: 1.5, one conflict note and both behaviour notes', () => {
    const { raw, notes } = migrate(epoch0With({ C: { maxSeparationDeg: 1.5 }, J: { maxSeparationDeg: 0.5 } }))
    expect(C_OF(raw)).toEqual({ maxSeparationDeg: 1.5, victorRule: 'northernLatitude', venusAlwaysWins: false })
    expect(notes).toEqual([
      'core.grahaYuddha.maxSeparationDeg: kept core.grahaYuddha.maxSeparationDeg = 1.5; dropped jaimini.yuddha.maxSeparationDeg = 0.5 (graha yuddha settings merged; astro-core §7.4)',
      'Graha yuddha now uses separation < 1.5°, victor northernLatitude, Venus always wins false (was < 0.5°, northernLatitude, false) (astro-core §7.4)',
      'Yuddha bala now uses separation < 1.5°, victor northernLatitude, Venus always wins false (was < 1°, northernLatitude, false) (astro-core §7.4; strength §B3.6)',
    ])
    expect(upgradeCalcSettings(epoch0With({ C: { maxSeparationDeg: 1.5 }, J: { maxSeparationDeg: 0.5 } })).settings.core.grahaYuddha.maxSeparationDeg).toBe(1.5)
  })

  it('4c. S victor = higherLongitude alone: higherLongitude, a dignity note, no Shadbala note', () => {
    const { raw, notes } = migrate(epoch0With({ S: { victor: 'higherLongitude' } }))
    expect(C_OF(raw)).toEqual({ maxSeparationDeg: 1, victorRule: 'higherLongitude', venusAlwaysWins: false })
    expect(notes).toEqual([
      'Graha yuddha now uses separation < 1°, victor higherLongitude, Venus always wins false (was < 1°, northernLatitude, false) (astro-core §7.4)',
    ])
  })
})

describe('astro-core §7.4.8 edge rules', () => {
  it('invalid old values are ignored by migrate; REMOVED drops them silently', () => {
    const raw = epoch0With({ J: { maxSeparationDeg: 'wide', winnerRule: 'loudest' }, S: { victor: 'lesserLongitude', venusAlwaysWins: 'yes' } })
    const m = migrate(raw)
    expect(m.notes).toEqual([])
    expect(C_OF(m.raw)).toEqual({ maxSeparationDeg: 1, victorRule: 'northernLatitude', venusAlwaysWins: false })
    const { settings, issues, notes } = upgradeCalcSettings(raw)
    expect([issues, notes]).toEqual([[], []])
    expect(settings.core.grahaYuddha).toEqual(DEFAULT_CALC_SETTINGS.core.grahaYuddha)
  })
  it('an invalid value in C is not a candidate; a valid old value takes its place', () => {
    const { raw, notes } = migrate(epoch0With({ C: { victorRule: 'loudest' }, S: { victor: 'higherLongitude' } }))
    expect(getAt(raw, 'core.grahaYuddha.victorRule')).toBe('higherLongitude')
    expect(notes).toEqual([
      'Graha yuddha now uses separation < 1°, victor higherLongitude, Venus always wins false (was < 1°, northernLatitude, false) (astro-core §7.4)',
    ])
  })
  it('C absent: migrate writes and notes nothing; the loader reports the group, defaults used', () => {
    const raw = epoch0With({ C: null, J: { winnerRule: 'brightness' } })
    const m = migrate(raw)
    expect(m.raw).toEqual(raw)
    expect(m.notes).toEqual([])
    const { settings, issues } = upgradeCalcSettings(raw)
    expect(settings.core.grahaYuddha).toEqual(DEFAULT_CALC_SETTINGS.core.grahaYuddha)
    expect(issues.some((i) => i.startsWith('core.grahaYuddha'))).toBe(true)
    expect(issues.some((i) => i.startsWith('jaimini.yuddha'))).toBe(false)
  })
  it('a file at epoch 1 that still holds an old key: dropped silently, migrate does not run', () => {
    const raw = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Raw
    ;(raw['jaimini'] as Raw)['yuddha'] = { winnerRule: 'brightness' }
    const { settings, issues, notes } = upgradeCalcSettings(raw, DEFAULT_CALC_SETTINGS, 1)
    expect([issues, notes]).toEqual([[], []])
    expect(settings.core.grahaYuddha.victorRule).toBe('northernLatitude')
  })
})
