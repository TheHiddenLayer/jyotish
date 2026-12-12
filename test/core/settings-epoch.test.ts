/**
 * Settings defaults epoch (D21, D37; src/shared/settings/epochs.ts, src/main/settingsStore.ts).
 *
 * - An epoch-0 settings.json (captured from the SettingsStore of the release before the epoch existed:
 *   test/fixtures/settings-epoch0-*.json) loads with 0 issues and every stored value unchanged; keys added since are
 *   filled from the registry (their behaviour-preserving `legacy` value, a unit's `migrate`, or the default), in every
 *   upgraded object whatever its current values (D21: the user may change those later).
 * - Upgraded settings compute what the pre-epoch engine computed, also after a later user change such as another
 *   ayanamsa mode or the KP preset (test/fixtures/settings-epoch0-golden.json).
 * - A fresh install gets the recommended defaults and has nothing pending.
 * - Default changes are pending (never applied) until the user adopts them or keeps the current values, and are offered
 *   only to the settings they affect.
 * - Declared removals and moves are silent end to end; the registry of every unit is consistent with the schema, and
 *   every default of epoch 0 is either unchanged or re-defaulted through a declared DEFAULT_CHANGES chain.
 * - `effectiveCalcSettings` compares settings as they act (a pre-epoch snapshot against the settings in use).
 *
 * Wave-1 packages add keys, default changes and removals at epoch 1 (src/shared/settings/schema.ts). These tests pin
 * C1's own entries, and use two landed ones as worked examples (E8's Māndi re-default for the re-default guard; E7a's
 * removal of `jaimini.yuddha` for the removal rules); everything else is derived from the registry, so a declared
 * addition never breaks them.
 */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AppSettings, CalcSettings, ChartInput, ChartResult } from '@shared/types'
import { constants as C } from 'sweph'
import { AYANAMSA_SE_ID } from '@shared/constants'
import {
  applyEpochUpgrades,
  CALC_SETTINGS_SCHEMA,
  CALC_UNITS,
  CURRENT_DEFAULTS_EPOCH,
  DEFAULT_CHANGES,
  DISPLAY_SETTINGS_SCHEMA,
  DISPLAY_UNITS,
  adoptDefaultChanges,
  effectiveCalcSettings,
  getAt,
  isRecord,
  pendingDefaultChanges,
  readDefaultsEpoch,
  REMOVED_KEYS,
  sameValue,
  SELECTABLE_AYANAMSA_MODES,
  schemaAt,
  schemaLeafPaths,
  type ScopedDefaultChange,
  type SettingsUnit,
} from '@shared/settings'
import { e as en, g, mergeFragments, mergeSchemaFragments, num, setAt, type GroupNode } from '../../src/shared/settings/schema'
import { computeChart, initEphemeris } from '@engine/index'
import {
  DEFAULT_CALC_SETTINGS,
  DEFAULT_DISPLAY_SETTINGS,
  mergeCalcSettings,
  mergeDisplaySettings,
  upgradeCalcSettings,
  upgradeDisplaySettings,
  validateCalcSettings,
} from '@engine/settings'
import { parseSavedChart, SettingsStore } from '../../src/main/storage'

initEphemeris(resolve('resources/ephe'))

type Scope = 'calc' | 'display'
interface SettingsFile {
  schemaVersion: 1
  defaultsEpoch?: unknown
  calc: Record<string, unknown>
  display: Record<string, unknown>
}

const FIXTURES = {
  defaults: resolve('test/fixtures/settings-epoch0-defaults.json'), // every value at its epoch-0 default
  theme: resolve('test/fixtures/settings-epoch0-theme.json'), // the defaults with display.theme changed (LAHIRI)
  custom: resolve('test/fixtures/settings-epoch0-custom.json'), // USER mode (ayan_t0 23.5°) and other non-defaults
} as const
type Fixture = keyof typeof FIXTURES
const fixture = (f: Fixture): SettingsFile => JSON.parse(readFileSync(FIXTURES[f], 'utf8'))
/** An epoch-0 file edited at dotted calc paths (still a file the release before the epoch could have written). */
function fixtureWith(f: Fixture, calc: Readonly<Record<string, unknown>>): SettingsFile {
  const raw = fixture(f)
  for (const [k, v] of Object.entries(calc)) expect(setAt(raw.calc, k, v), k).toBe(true)
  return raw
}

const KIND = 'calc.core.ayanamsa.userAyanT0Kind'
const CAL = 'calc.panchanga.calendarAyanamsa'

/**
 * C1's added keys and the behaviour-preserving value every upgraded settings object and snapshot gets, whatever its
 * current values (D21): USER mode reads ayan_t0 as a mean value; the calendar follows the chart ayanamsa.
 */
const C1_LEGACY: Readonly<Record<string, unknown>> = { [KIND]: 'mean', [CAL]: 'chart' }

const unitsOf = (scope: Scope): readonly SettingsUnit[] => (scope === 'calc' ? CALC_UNITS : DISPLAY_UNITS)
const defaultsOf = (scope: Scope): unknown => (scope === 'calc' ? DEFAULT_CALC_SETTINGS : DEFAULT_DISPLAY_SETTINGS)
const schemaOf = (scope: Scope): typeof CALC_SETTINGS_SCHEMA => (scope === 'calc' ? CALC_SETTINGS_SCHEMA : DISPLAY_SETTINGS_SCHEMA)

/**
 * What the registry says an epoch-0 object gets at leaf `path`: the covering `added` entry's `legacy` (or the default),
 * or `byMigrate` when that unit also has a `migrate` step at the epoch (the migrate decides; the unit's tests pin it).
 */
function addedValue(scope: Scope, path: string): { value: unknown } | 'byMigrate' | undefined {
  for (const u of unitsOf(scope)) {
    for (const step of Object.values(u.UPGRADES)) {
      for (const a of step.added ?? []) {
        if (path !== a.key && !path.startsWith(`${a.key}.`)) continue
        if (step.migrate !== undefined) return 'byMigrate'
        if (!Object.hasOwn(a, 'legacy')) return { value: getAt(defaultsOf(scope), path) }
        return { value: path === a.key ? a.legacy : getAt(a.legacy, path.slice(a.key.length + 1)) }
      }
    }
  }
  return undefined
}

const tmp = (): string => mkdtempSync(join(tmpdir(), 'jy-epoch-'))
function storeWith(content: unknown): { st: SettingsStore; file: string; dir: string; warnings: string[] } {
  const dir = tmp()
  const file = join(dir, 'settings.json')
  if (content !== undefined) writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 2))
  const warnings: string[] = []
  return { st: new SettingsStore(file, { warn: (m) => warnings.push(m), now: () => new Date(Date.UTC(2026, 0, 1)) }), file, dir, warnings }
}
const disk = (file: string): Record<string, unknown> => JSON.parse(readFileSync(file, 'utf8'))
const ids = (p: { id: string }[]): string[] => p.map((x) => x.id)
/** Store warnings other than informational migration notes (D37: a declared migration is never a problem). */
const problems = (warnings: string[]): string[] => warnings.filter((w) => !w.startsWith('settings file migrated (no value lost)'))

/**
 * The leaves of an epoch-0 settings object as the current schema sees them: a group of the schema is walked into, a
 * leaf of the schema is one leaf (also a record or array value), and a key the schema does not have is walked to its
 * own leaves (so a removed group must be covered by REMOVED leaf by leaf or as a whole).
 */
function epoch0Leaves(stored: unknown, schema: GroupNode): { path: string; value: unknown }[] {
  const out: { path: string; value: unknown }[] = []
  const walk = (v: unknown, path: string): void => {
    const node = path === '' ? schema : schemaAt(schema, path)
    if (isRecord(v) && (node === undefined || node.kind === 'group')) {
      for (const [k, c] of Object.entries(v)) walk(c, path === '' ? k : `${path}.${k}`)
    } else out.push({ path, value: v })
  }
  walk(stored, '')
  return out
}

/**
 * Re-defaults of epoch-0 keys that the registry does not declare (D21). For each leaf of the epoch-0 settings `stored`
 * not covered by REMOVED: the schema still has it as a leaf, and either the current default equals the epoch-0 value
 * or the key's DEFAULT_CHANGES chain starts from the epoch-0 value and ends at the current default.
 */
function undeclaredRedefaults(
  scope: Scope,
  stored: unknown,
  defaults: unknown,
  schema: GroupNode,
  changes: readonly ScopedDefaultChange[],
  removed: readonly { scope: Scope; key: string }[],
): string[] {
  const out: string[] = []
  const show = (v: unknown): string => JSON.stringify(v)
  for (const { path, value } of epoch0Leaves(stored, schema)) {
    const id = `${scope}.${path}`
    if (removed.some((r) => r.scope === scope && (path === r.key || path.startsWith(`${r.key}.`)))) continue
    const node = schemaAt(schema, path)
    if (node === undefined) {
      out.push(`${id}: in the epoch-0 settings, not in the schema and not declared in REMOVED`)
      continue
    }
    if (node.kind === 'group') {
      out.push(`${id}: an epoch-0 leaf is now a group, and not declared in REMOVED`)
      continue
    }
    const now = getAt(defaults, path)
    const chain = changes.filter((c) => c.scope === scope && c.key === path).sort((x, y) => x.epoch - y.epoch)
    const first = chain[0]
    const last = chain[chain.length - 1]
    if (first === undefined || last === undefined) {
      if (!sameValue(now, value)) out.push(`${id}: default changed from ${show(value)} to ${show(now)} without a DEFAULT_CHANGES entry`)
      continue
    }
    if (!sameValue(first.from, value)) out.push(`${id}: DEFAULT_CHANGES starts from ${show(first.from)}, not from the epoch-0 default ${show(value)}`)
    if (!sameValue(last.to, now)) out.push(`${id}: DEFAULT_CHANGES ends at ${show(last.to)}, not at the current default ${show(now)}`)
  }
  return out
}

describe('epoch-0 settings files (the release before the defaults epoch)', () => {
  for (const f of ['defaults', 'theme', 'custom'] as const) {
    it(`${f}: loads with 0 issues, every stored value unchanged, added keys filled as the registry declares`, async () => {
      const raw = fixture(f)
      const { st, dir, warnings } = storeWith(raw)
      const s = await st.get()
      expect(problems(warnings)).toEqual([])
      expect(readdirSync(dir)).toEqual(['settings.json']) // no pre-upgrade backup: nothing to report
      for (const [scope, stored, loaded] of [
        ['calc', raw.calc, s.calc],
        ['display', raw.display, s.display],
      ] as const) {
        for (const p of schemaLeafPaths(schemaOf(scope))) {
          const id = `${scope}.${p}`
          if (getAt(stored, p) !== undefined) {
            expect(getAt(loaded, p), id).toEqual(getAt(stored, p))
            continue
          }
          const added = addedValue(scope, p)
          expect(added, `${id}: absent from an epoch-0 file but in no UPGRADES added entry`).toBeDefined()
          if (added !== 'byMigrate' && added !== undefined) expect(getAt(loaded, p), `${id} (added)`).toEqual(added.value)
        }
      }
      // The same through the engine API (chart snapshots use this path with epoch 0).
      const calc = upgradeCalcSettings(raw.calc)
      expect(calc.issues).toEqual([])
      expect(calc.settings).toEqual(s.calc)
      const display = upgradeDisplaySettings(raw.display)
      expect(display.issues).toEqual([])
      expect(display.settings).toEqual(s.display)
      for (const [id, legacy] of Object.entries(C1_LEGACY)) expect(getAt(s, id), id).toEqual(legacy)
    })
  }

  it('every upgraded settings file keeps the mean USER reading and the chart-ayanamsa calendar, whatever its mode, and is asked once', async () => {
    const answerOf = async (raw: SettingsFile): Promise<{ kind: string; cal: string; pending: string[] }> => {
      const { st, warnings } = storeWith(raw)
      const s = await st.get()
      expect(problems(warnings)).toEqual([])
      const pending = ids(await st.pendingDefaultChanges()).filter((id) => id === KIND || id === CAL)
      return { kind: s.calc.core.ayanamsa.userAyanT0Kind, cal: s.calc.panchanga.calendarAyanamsa, pending }
    }
    const kept = { kind: 'mean', cal: 'chart', pending: [KIND, CAL] }
    // LAHIRI with the USER parameters untouched: nothing it computes today changes, but the user may switch to USER, to
    // another ayanamsa or to the KP preset later and must then get what the earlier releases computed.
    expect(await answerOf(fixture('defaults'))).toEqual(kept)
    expect(await answerOf(fixture('theme'))).toEqual(kept)
    expect(await answerOf(fixture('custom'))).toEqual(kept) // USER mode
    for (const calc of [
      { 'core.ayanamsa.mode': 'RAMAN' },
      { 'core.ayanamsa.mode': 'KRISHNAMURTI', 'core.kp.enabled': true, 'core.houses.bhavaSystem': 'placidus' },
      { 'core.ayanamsa.mode': 'USER' },
      { 'core.ayanamsa.userAyanT0Deg': 23.5 },
    ]) {
      expect(await answerOf(fixtureWith('theme', calc)), JSON.stringify(calc)).toEqual(kept)
    }
  })

  it('the pending changes carry their steps, rationale and source; the notice text names what changes and for whom', async () => {
    const pending = await storeWith(fixture('custom')).st.pendingDefaultChanges()
    const byId = new Map(pending.map((p) => [p.id, p]))
    expect(ids(pending).indexOf(KIND)).toBeLessThan(ids(pending).indexOf(CAL)) // registry order
    expect(byId.get(KIND)).toMatchObject({ scope: 'calc', key: 'core.ayanamsa.userAyanT0Kind', from: 'mean', to: 'true' })
    expect(byId.get(KIND)?.steps).toEqual([expect.objectContaining({ epoch: 1, from: 'mean', to: 'true' })])
    expect(byId.get(CAL)).toMatchObject({ scope: 'calc', key: 'panchanga.calendarAyanamsa', from: 'chart', to: 'LAHIRI' })
    expect(byId.get(CAL)?.steps).toEqual([expect.objectContaining({ epoch: 1, from: 'chart', to: 'LAHIRI' })])
    const cal = byId.get(CAL)?.steps[0]?.rationale ?? ''
    for (const term of ['lunar month', 'saṃvatsara', 'saṃkrāntis', 'ṛtu', 'ayana', 'birth yoga', 'stay on the chart ayanāṃśa', 'Nothing changes while the chart ayanāṃśa is Lahiri']) {
      expect(cal, term).toContain(term)
    }
    expect(byId.get(CAL)?.steps[0]?.source).toBe('panchanga §2.5') // panchanga §2.5.7 names this source
  })

  it('saved-chart snapshots are upgraded by the same rules and never rewritten', () => {
    const open = (settings: unknown): CalcSettings => {
      const issues: string[][] = []
      const chart = parseSavedChart(
        {
          schemaVersion: 1,
          id: '6f1c2a4e-3b5d-4c7e-8f90-1a2b3c4d5e6f',
          createdAtIso: '2025-01-01T00:00:00.000Z',
          modifiedAtIso: '2025-01-01T00:00:00.000Z',
          app: { name: 'jyotish', version: '0.1.0' },
          input: {
            name: 'Old',
            dateTime: { year: 1990, month: 5, day: 10, hour: 9, minute: 0, second: 0 },
            place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
            timeMode: 'zone',
          },
          resolved: { zone: 'Asia/Kolkata', offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: 'x', jdUt: 2448021.6, jdTt: 2448021.6007, deltaTSeconds: 57, jdConversion: 'utcToJd' },
          settings,
        },
        undefined,
        (i) => issues.push(i),
      )
      expect(issues).toEqual([])
      return chart.settings
    }
    const user = open(fixture('custom').calc)
    expect(user.core.ayanamsa).toMatchObject({ mode: 'USER', userAyanT0Deg: 23.5, userAyanT0Kind: 'mean' })
    expect(user.panchanga.calendarAyanamsa).toBe('chart')
    const raman = open(fixtureWith('theme', { 'core.ayanamsa.mode': 'RAMAN' }).calc)
    expect([raman.core.ayanamsa.userAyanT0Kind, raman.panchanga.calendarAyanamsa]).toEqual(['mean', 'chart'])
    const stored = fixture('defaults').calc
    const before = structuredClone(stored)
    const lahiri = open(stored)
    expect([lahiri.core.ayanamsa.userAyanT0Kind, lahiri.panchanga.calendarAyanamsa]).toEqual(['mean', 'chart'])
    expect(stored).toEqual(before) // the snapshot as read is never rewritten (the upgrade works on a copy)
  })
})

describe('no behaviour change until adopt (golden from the pre-epoch engine)', () => {
  const golden = JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-golden.json'), 'utf8')) as { cases: Record<string, Record<string, unknown>> }
  const INPUTS: Readonly<Record<string, ChartInput>> = {
    pune1984: {
      name: 'Pune 1984',
      dateTime: { year: 1984, month: 7, day: 9, hour: 21, minute: 15, second: 0 },
      place: { name: 'Pune', lat: 18.5204, lon: 73.8567, elevation: 560, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    },
    delhi2023: {
      name: 'New Delhi 2023',
      dateTime: { year: 2023, month: 8, day: 1, hour: 12, minute: 0, second: 0 },
      place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    },
  }
  const upgraded = (raw: Record<string, unknown>): CalcSettings => {
    const { settings, issues } = upgradeCalcSettings(raw)
    expect(issues).toEqual([])
    return settings
  }
  /** The theme file loaded by the current SettingsStore, then changed by the user before answering the notice. */
  const changedLater = async (patch: Parameters<SettingsStore['save']>[0]): Promise<CalcSettings> => {
    const { st, warnings } = storeWith(fixture('theme'))
    const s = await st.save(patch)
    expect(problems(warnings)).toEqual([])
    expect(ids(await st.pendingDefaultChanges())).toEqual(expect.arrayContaining([KIND, CAL])) // not answered yet
    return s.calc
  }
  /**
   * Each case as the pre-epoch release had it (golden $comment) and as the current code produces it: loaded as
   * stored, or (themeUser, themeKp) loaded and then switched to USER mode or to the KP preset, which the pre-epoch
   * release computed with the mean USER reading and with the chart (KRISHNAMURTI) ayanamsa for the calendar.
   */
  const SETTINGS: Readonly<Record<string, () => Promise<CalcSettings>>> = {
    theme: async () => upgraded(fixture('theme').calc),
    custom: async () => upgraded(fixture('custom').calc),
    themeRaman: async () => upgraded(fixtureWith('theme', { 'core.ayanamsa.mode': 'RAMAN' }).calc),
    themeUser: () => changedLater({ calc: { core: { ayanamsa: { mode: 'USER' } } } }),
    themeKp: () => changedLater({ calc: { core: { kp: { enabled: true } } } }),
  }
  /** The outputs the epoch-1 keys with a behaviour-preserving value govern (sky: USER kind; panchanga: calendar). */
  const project = (c: ChartResult): Record<string, unknown> => ({
    ayanamsa: c.ayanamsa,
    lagnaLon: c.lagna.lon,
    bodyLon: Object.fromEntries(Object.entries(c.bodies).map(([k, b]) => [k, b.lon])),
    panchanga: c.panchanga,
  })

  it('the golden covers every settings × input case and discriminates what the new defaults would change', () => {
    expect(Object.keys(golden.cases).sort()).toEqual(Object.keys(SETTINGS).flatMap((s) => Object.keys(INPUTS).map((i) => `${s}/${i}`)).sort())
    const at = (k: string, p: string): unknown => getAt(golden.cases[k], p)
    // Under RAMAN the chart-ayanamsa calendar differs from a Lahiri calendar (birth yoga; adhika Śrāvaṇa 2023), so a
    // Lahiri default leaking into upgraded settings would fail the comparison below.
    expect(at('themeRaman/pune1984', 'panchanga.yoga.index')).not.toEqual(at('theme/pune1984', 'panchanga.yoga.index'))
    expect(at('theme/delhi2023', 'panchanga.masa.amanta.adhika')).toBe(true)
    expect(at('themeRaman/delhi2023', 'panchanga.masa.amanta.adhika')).toBe(false)
    expect(at('custom/pune1984', 'ayanamsa.mode')).toBe('USER')
    for (const i of Object.keys(INPUTS)) {
      // The KP preset's birth yoga spans follow the chart (KRISHNAMURTI) ayanamsa, not Lahiri.
      expect(at(`themeKp/${i}`, 'ayanamsa.mode'), i).toBe('KRISHNAMURTI')
      expect(at(`themeKp/${i}`, 'panchanga.yoga.start'), i).not.toEqual(at(`theme/${i}`, 'panchanga.yoga.start'))
      // USER mode with the untouched parameters, read as a mean value, sits 16.6″ (close to the nutation Δψ at t0)
      // above Lahiri's true ayanamsa; the true reading of a fresh install (D17) removes that offset.
      expect(at(`themeUser/${i}`, 'ayanamsa.mode'), i).toBe('USER')
      const aboveLahiri = (at(`themeUser/${i}`, 'ayanamsa.trueDeg') as number) - (at(`theme/${i}`, 'ayanamsa.trueDeg') as number)
      expect(aboveLahiri * 3600, i).toBeGreaterThan(16)
      expect(aboveLahiri * 3600, i).toBeLessThan(17)
    }
  })

  for (const s of Object.keys(SETTINGS)) {
    for (const i of Object.keys(INPUTS)) {
      it(`${s}/${i}: ayanamsa, longitudes and birth pañcāṅga equal the pre-epoch engine's`, async () => {
        const settings = await (SETTINGS[s] as () => Promise<CalcSettings>)()
        expect(project(computeChart(structuredClone(INPUTS[i] as ChartInput), settings))).toMatchObject(golden.cases[`${s}/${i}`] as Record<string, unknown>)
      })
    }
  }
})

describe('fresh install', () => {
  it('gets the recommended defaults, nothing pending, and records the current epoch with the first write', async () => {
    const { st, file } = storeWith(undefined)
    const s = await st.get()
    expect(s).toEqual({ calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS })
    expect(s.calc.panchanga.calendarAyanamsa).toBe('LAHIRI')
    expect(s.calc.core.ayanamsa.userAyanT0Kind).toBe('true')
    expect(await st.pendingDefaultChanges()).toEqual([])
    await st.save({ display: { chartStyle: 'north' } })
    const d = disk(file)
    expect(Object.keys(d)).toEqual(['schemaVersion', 'defaultsEpoch', 'calc', 'display'])
    expect(d['defaultsEpoch']).toBe(CURRENT_DEFAULTS_EPOCH)
  })
  it('a corrupt file is replaced by the recommended defaults at the current epoch', async () => {
    const { st } = storeWith('{ nope')
    expect((await st.get()).calc).toEqual(DEFAULT_CALC_SETTINGS)
    expect(await st.pendingDefaultChanges()).toEqual([])
  })
})

describe('adopt / keep (acceptDefaultChanges, dismissDefaultChanges)', () => {
  it('adopting one change sets only that key, records the epoch, and nothing is asked again', async () => {
    const { st, file, warnings } = storeWith(fixture('custom'))
    const s = await st.acceptDefaultChanges([CAL])
    expect(s.calc.panchanga.calendarAyanamsa).toBe('LAHIRI')
    expect(s.calc.core.ayanamsa.userAyanT0Kind).toBe('mean')
    expect(s.calc.core.ayanamsa.mode).toBe('USER')
    expect(await st.pendingDefaultChanges()).toEqual([])
    expect(disk(file)['defaultsEpoch']).toBe(CURRENT_DEFAULTS_EPOCH)
    const again = new SettingsStore(file)
    expect(await again.get()).toEqual(s)
    expect(await again.pendingDefaultChanges()).toEqual([])
    expect(problems(warnings)).toEqual([])
  })
  it('adopting all', async () => {
    const { st } = storeWith(fixture('custom'))
    const all = ids(await st.pendingDefaultChanges())
    expect(all).toEqual(expect.arrayContaining([KIND, CAL]))
    const s = await st.acceptDefaultChanges(all)
    expect(s.calc.panchanga.calendarAyanamsa).toBe('LAHIRI')
    expect(s.calc.core.ayanamsa.userAyanT0Kind).toBe('true')
    expect(validateCalcSettings(s.calc)).toEqual([])
    expect(await st.pendingDefaultChanges()).toEqual([])
  })
  it('keeping the current values changes nothing but records the epoch', async () => {
    const { st, file } = storeWith(fixture('custom'))
    const before = await st.get()
    const s = await st.dismissDefaultChanges()
    expect(s).toEqual(before)
    expect(s.calc.panchanga.calendarAyanamsa).toBe('chart')
    expect(s.calc.core.ayanamsa.userAyanT0Kind).toBe('mean')
    expect(disk(file)['defaultsEpoch']).toBe(CURRENT_DEFAULTS_EPOCH)
    expect(await new SettingsStore(file).pendingDefaultChanges()).toEqual([])
  })
  it('a Lahiri file (nothing it computes changes today) is asked too; keeping keeps the earlier behaviour for later changes', async () => {
    const { st, file } = storeWith(fixture('theme'))
    expect(ids(await st.pendingDefaultChanges())).toEqual(expect.arrayContaining([KIND, CAL]))
    const kept = await st.dismissDefaultChanges()
    expect(kept.calc.core.ayanamsa).toMatchObject({ mode: 'LAHIRI', userAyanT0Kind: 'mean' })
    expect(kept.calc.panchanga.calendarAyanamsa).toBe('chart')
    expect(disk(file)['defaultsEpoch']).toBe(CURRENT_DEFAULTS_EPOCH)
    expect(await new SettingsStore(file).pendingDefaultChanges()).toEqual([])
    // A later switch to RAMAN keeps the calendar on the chart ayanamsa, as the earlier releases did; nothing is asked.
    const later = await st.save({ calc: { core: { ayanamsa: { mode: 'RAMAN' } } } })
    expect(later.calc.panchanga.calendarAyanamsa).toBe('chart')
    expect(await st.pendingDefaultChanges()).toEqual([])
  })
  it('an id that is not pending (stale notice) changes nothing and is reported', async () => {
    const { st, warnings } = storeWith(fixture('custom'))
    await st.save({ calc: { panchanga: { calendarAyanamsa: 'RAMAN' } } })
    expect(ids(await st.pendingDefaultChanges())).not.toContain(CAL)
    const s = await st.acceptDefaultChanges([CAL, 'calc.no.such.key'])
    expect(s.calc.panchanga.calendarAyanamsa).toBe('RAMAN')
    expect(warnings.join(' ')).toMatch(/not pending, left unchanged: calc\.panchanga\.calendarAyanamsa, calc\.no\.such\.key/)
  })
  it('saving other settings before answering keeps the question (the stored epoch stays)', async () => {
    const { st, file } = storeWith(fixture('custom'))
    await st.save({ display: { chartStyle: 'east' } })
    const d = disk(file)
    expect(d['defaultsEpoch']).toBe(0)
    expect((d['calc'] as CalcSettings).panchanga.calendarAyanamsa).toBe('chart') // the legacy values are now stored
    expect((d['calc'] as CalcSettings).core.ayanamsa.userAyanT0Kind).toBe('mean')
    expect(ids(await new SettingsStore(file).pendingDefaultChanges())).toEqual(expect.arrayContaining([KIND, CAL]))
  })
  it('pending follows the stored value: a user choice withdraws a change; a mode switch neither withdraws nor answers it', async () => {
    const custom = storeWith(fixture('custom')).st
    await custom.save({ calc: { panchanga: { calendarAyanamsa: 'LAHIRI' } } })
    expect(ids(await custom.pendingDefaultChanges())).not.toContain(CAL)
    expect(ids(await custom.pendingDefaultChanges())).toContain(KIND)
    await custom.save({ calc: { core: { ayanamsa: { mode: 'LAHIRI' } } } })
    expect(ids(await custom.pendingDefaultChanges())).toContain(KIND) // still 'mean': still offered (no gate)
    // A Lahiri user who switches to USER after the upgrade, before answering, keeps the earlier releases' mean reading.
    const theme = storeWith(fixture('theme')).st
    const s = await theme.save({ calc: { core: { ayanamsa: { mode: 'USER' } } } })
    expect(s.calc.core.ayanamsa.userAyanT0Kind).toBe('mean')
    expect(ids(await theme.pendingDefaultChanges())).toEqual(expect.arrayContaining([KIND, CAL]))
  })
  it('with nothing pending, the next write records the current epoch', async () => {
    const raw = fixture('theme')
    for (const c of DEFAULT_CHANGES) setAt(c.scope === 'calc' ? raw.calc : raw.display, c.key, structuredClone(getAt(defaultsOf(c.scope), c.key)))
    const { st, file } = storeWith(raw)
    expect(await st.pendingDefaultChanges()).toEqual([])
    await st.save({ display: { theme: 'system' } })
    expect(disk(file)['defaultsEpoch']).toBe(CURRENT_DEFAULTS_EPOCH)
  })
})

describe('stored defaultsEpoch', () => {
  it('missing = 0; a non-negative integer is kept; anything else is reported and read as 0', () => {
    expect(readDefaultsEpoch(undefined)).toEqual({ epoch: 0, issue: null })
    expect(readDefaultsEpoch(0)).toEqual({ epoch: 0, issue: null })
    expect(readDefaultsEpoch(7)).toEqual({ epoch: 7, issue: null })
    for (const bad of [-1, 1.5, '1', null, Number.MAX_VALUE, true]) {
      const r = readDefaultsEpoch(bad)
      expect(r.epoch, String(bad)).toBe(0)
      expect(r.issue, String(bad)).toMatch(/^defaultsEpoch: .* is not a non-negative integer \(0 used\)$/)
    }
  })
  it('an invalid epoch in the file is reported once (with a backup) and the changes are offered', async () => {
    const { st, dir, warnings } = storeWith({ ...fixture('custom'), defaultsEpoch: 'one' })
    await st.get()
    expect(problems(warnings)).toHaveLength(1)
    expect(problems(warnings)[0]).toMatch(/defaultsEpoch: "one" is not a non-negative integer \(0 used\)/)
    expect(readdirSync(dir).sort()).toEqual(['settings.json', 'settings.pre-upgrade-2026-01-01T00-00-00-000Z.json'])
    expect(ids(await st.pendingDefaultChanges())).toEqual(expect.arrayContaining([KIND, CAL]))
  })
  it('an epoch from a newer app version is kept on write, and nothing is offered', async () => {
    const raw = { schemaVersion: 1, defaultsEpoch: CURRENT_DEFAULTS_EPOCH + 5, calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }
    const { st, file, warnings } = storeWith(raw)
    expect(await st.pendingDefaultChanges()).toEqual([])
    await st.save({ display: { chartStyle: 'north' } })
    expect(disk(file)['defaultsEpoch']).toBe(CURRENT_DEFAULTS_EPOCH + 5)
    await st.dismissDefaultChanges()
    expect(disk(file)['defaultsEpoch']).toBe(CURRENT_DEFAULTS_EPOCH + 5)
    expect(warnings).toEqual([])
  })
  it('a key missing from a current-epoch file is a genuine issue (default used), not a silent fill', async () => {
    const calc = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, Record<string, unknown>>
    delete calc['panchanga']?.['calendarAyanamsa']
    const { st, warnings } = storeWith({ schemaVersion: 1, defaultsEpoch: CURRENT_DEFAULTS_EPOCH, calc, display: DEFAULT_DISPLAY_SETTINGS })
    expect((await st.get()).calc.panchanga.calendarAyanamsa).toBe('LAHIRI')
    expect(warnings.join(' ')).toMatch(/calc\.panchanga\.calendarAyanamsa: missing \(default used\)/)
  })
  it('a missing group of an epoch-0 file stays one missing group (added keys are not filled piecemeal)', () => {
    const raw = fixture('theme').calc
    delete raw['core']
    const { issues } = upgradeCalcSettings(raw)
    expect(issues).toEqual(['core: missing (default used)'])
  })
})

describe('upgrade machinery (synthetic units: removals, moves, migrations, chained default changes)', () => {
  const unit = (over: Partial<SettingsUnit>): SettingsUnit => ({
    name: 't',
    scope: 'calc',
    DEFAULTS: {},
    SCHEMA: g({}),
    UPGRADES: {},
    DEFAULT_CHANGES: [],
    REMOVED: [],
    ...over,
  })

  it('a declared removal is silent: dropped, or moved to its new key when that is absent, emptied groups the schema no longer has deleted', () => {
    // The schema as it was before D20 moved the group to core.grahaYuddha (astro-core §7.4.8): it still has
    // `jaimini.yuddha` (here with one leaf the stored group lacks), so the group the removals empty is kept.
    expect(schemaAt(CALC_SETTINGS_SCHEMA, 'jaimini.yuddha')).toBeUndefined()
    const withGroup = mergeSchemaFragments([CALC_SETTINGS_SCHEMA, g({ jaimini: g({ yuddha: g({ retained: en('x') }) }) })], 'calc')
    const units = [
      unit({
        SCHEMA: withGroup,
        REMOVED: [
          { key: 'jaimini.yuddha.maxSeparationDeg', epoch: 2, mapTo: 'core.grahaYuddha.maxSeparationDeg' },
          { key: 'jaimini.yuddha.winnerRule', epoch: 2 },
          { key: 'legacyGroup.old', epoch: 1 },
        ],
      }),
    ]
    const raw = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, Record<string, Record<string, unknown>>>
    delete raw['core']?.['grahaYuddha']?.['maxSeparationDeg']
    ;(raw['jaimini'] as Record<string, Record<string, unknown>>)['yuddha'] = { maxSeparationDeg: 0.5, winnerRule: 'brightness' }
    ;(raw as Record<string, unknown>)['legacyGroup'] = { old: 1 }
    const up = applyEpochUpgrades('calc', raw, DEFAULT_CALC_SETTINGS, 0, units, 2).raw as Record<string, Record<string, unknown>>
    expect(getAt(up, 'core.grahaYuddha.maxSeparationDeg')).toBe(0.5)
    expect(getAt(up, 'jaimini.yuddha')).toEqual({}) // emptied; this schema still has the group
    expect(getAt(up, 'legacyGroup')).toBeUndefined()
    expect(getAt(raw, 'jaimini.yuddha.winnerRule')).toBe('brightness') // the input is never modified
    // A removal applies whatever the stored epoch (a declared key is never an issue); a present target wins.
    const raw2 = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, unknown>
    ;(raw2['jaimini'] as Record<string, unknown>)['yuddha'] = { maxSeparationDeg: 0.25 }
    const up2 = applyEpochUpgrades('calc', raw2, DEFAULT_CALC_SETTINGS, 5, units, 2).raw
    expect(getAt(up2, 'core.grahaYuddha.maxSeparationDeg')).toBe(1)
    expect(getAt(up2, 'jaimini.yuddha')).toEqual({})
    // With the group gone from the schema (the real schema since D20), the emptied group is deleted, and only it:
    // its parent keeps every other key (also when the schema lacks the parent too).
    for (const schema of [CALC_SETTINGS_SCHEMA, g({ core: CALC_SETTINGS_SCHEMA.children['core'] as never })]) {
      const withoutGroup = [{ ...units[0], SCHEMA: schema } as SettingsUnit]
      const up3 = applyEpochUpgrades('calc', raw2, DEFAULT_CALC_SETTINGS, 0, withoutGroup, 2).raw
      expect(getAt(up3, 'jaimini.yuddha')).toBeUndefined()
      expect(getAt(up3, 'jaimini')).toEqual(DEFAULT_CALC_SETTINGS.jaimini)
    }
    expect(Object.keys(DEFAULT_CALC_SETTINGS.jaimini)).not.toContain('yuddha')
  })

  it('end to end through the tolerant loader: declared removals and moves give no issue, a migrate note is returned (D37)', () => {
    const legacy = unit({
      name: 'legacy',
      UPGRADES: { 1: { migrate: (raw, ctx) => (getAt(raw, 'core.legacyMotion') !== undefined ? ctx.note('core.legacyMotion moved to core.motion') : undefined) } },
      REMOVED: [
        { key: 'core.legacyMotion.fraction', epoch: 1, mapTo: 'core.motion.stationaryFraction' },
        { key: 'panchanga.legacyFlag', epoch: 1 },
      ],
    })
    const registry = { units: [...CALC_UNITS, legacy], currentEpoch: CURRENT_DEFAULTS_EPOCH }
    const raw = fixture('theme').calc as Record<string, Record<string, unknown>>
    delete (raw['core']?.['motion'] as Record<string, unknown>)['stationaryFraction']
    ;(raw['core'] as Record<string, unknown>)['legacyMotion'] = { fraction: 0.1 }
    ;(raw['panchanga'] as Record<string, unknown>)['legacyFlag'] = true
    const r = upgradeCalcSettings(raw, undefined, 0, registry)
    expect(r.issues).toEqual([])
    expect(r.notes).toEqual(['core.legacyMotion moved to core.motion'])
    expect(r.settings.core.motion.stationaryFraction).toBe(0.1)
    expect(getAt(r.settings, 'core.legacyMotion')).toBeUndefined()
    expect(getAt(r.settings, 'panchanga.legacyFlag')).toBeUndefined()
    // Written by this version (stored epoch = current): still silent, and the migrate (an upgrade step) does not run.
    const atCurrent = upgradeCalcSettings(raw, undefined, CURRENT_DEFAULTS_EPOCH, registry)
    expect(atCurrent.notes).toEqual([])
    expect(atCurrent.settings.core.motion.stationaryFraction).toBe(0.1)
    expect(atCurrent.issues.filter((i) => /legacyMotion|legacyFlag|stationaryFraction/.test(i))).toEqual([])
    // Undeclared, the same keys are reported (and the moved value is lost to the default).
    const undeclared = upgradeCalcSettings(raw)
    expect(undeclared.issues).toEqual(
      expect.arrayContaining(['core.legacyMotion: unknown key (dropped)', 'panchanga.legacyFlag: unknown key (dropped)', 'core.motion.stationaryFraction: missing (default used)']),
    )
  })

  it('migrate runs once per newer epoch, before that epoch\'s removals, and its notes are returned', () => {
    const seen: unknown[] = []
    const units = [
      unit({
        SCHEMA: g({ x: g({ new: en('L', 'N') }) }),
        UPGRADES: {
          2: {
            migrate: (raw, ctx) => {
              seen.push(getAt(raw, 'x.old'))
              ctx.note('x.old merged')
            },
            added: [{ key: 'x.new', legacy: 'L' }],
          },
        },
        REMOVED: [{ key: 'x.old', epoch: 2 }],
      }),
    ]
    const r = applyEpochUpgrades('calc', { x: { old: 7 } }, {}, 1, units, 2)
    expect(seen).toEqual([7])
    expect(r.notes).toEqual(['x.old merged'])
    expect(r.raw).toEqual({ x: { new: 'L' } })
    const skipped = applyEpochUpgrades('calc', { x: { old: 7 } }, {}, 2, units, 2)
    expect(seen).toEqual([7]) // not re-run at the stored epoch
    expect(skipped.raw).toEqual({ x: {} }) // removal still silent; nothing added
  })

  it('added keys: legacy value, else the base value; never overwrite a present value; not filled at or below the stored epoch', () => {
    const units = [unit({ UPGRADES: { 1: { added: [{ key: 'a.k', legacy: 'old' }, { key: 'a.d' }, { key: 'b' }] } } })]
    const base = { a: { k: 'new', d: 3 }, b: { c: true } }
    expect(applyEpochUpgrades('calc', { a: {} }, base, 0, units, 1).raw).toEqual({ a: { k: 'old', d: 3 }, b: { c: true } })
    expect(applyEpochUpgrades('calc', { a: { k: 'mine' } }, base, 0, units, 1).raw).toEqual({ a: { k: 'mine', d: 3 }, b: { c: true } })
    expect(applyEpochUpgrades('calc', { a: {} }, base, 1, units, 1).raw).toEqual({ a: {} })
    expect(applyEpochUpgrades('calc', 'not an object', base, 0, units, 1).raw).toBe('not an object')
  })

  it('a migrate that fills an added key first wins over the added entry (e.g. a value derived from a removed key)', () => {
    const units = [
      unit({
        UPGRADES: {
          1: {
            migrate: (raw) => {
              const a = getAt(raw, 'a')
              if (a !== null && typeof a === 'object' && (a as Record<string, unknown>)['mode'] === 'old') (a as Record<string, unknown>)['k'] = 'legacy'
            },
            added: [{ key: 'a.k' }],
          },
        },
      }),
    ]
    const base = { a: { mode: 'new', k: 'fresh' } }
    expect(applyEpochUpgrades('calc', { a: { mode: 'old' } }, base, 0, units, 1).raw).toEqual({ a: { mode: 'old', k: 'legacy' } })
    expect(applyEpochUpgrades('calc', { a: { mode: 'new' } }, base, 0, units, 1).raw).toEqual({ a: { mode: 'new', k: 'fresh' } })
  })

  it('chained default changes: offered from the stored value to the newest default, steps oldest first', () => {
    const change = (epoch: number, from: string, to: string): ScopedDefaultChange => ({
      scope: 'calc',
      key: 'panchanga.calendarAyanamsa',
      epoch,
      from,
      to,
      rationale: `r${epoch}`,
      source: `s${epoch}`,
    })
    const chain = [change(1, 'chart', 'RAMAN'), change(2, 'RAMAN', 'LAHIRI')]
    const at = (v: string): AppSettings => ({ calc: mergeCalcSettings({ panchanga: { calendarAyanamsa: v as never } }), display: DEFAULT_DISPLAY_SETTINGS })
    const p0 = pendingDefaultChanges(at('chart'), 0, chain)
    expect(p0).toHaveLength(1)
    expect(p0[0]).toMatchObject({ from: 'chart', to: 'LAHIRI' })
    expect(p0[0]?.steps.map((s) => s.epoch)).toEqual([1, 2])
    expect(pendingDefaultChanges(at('RAMAN'), 0, chain)[0]?.steps.map((s) => s.epoch)).toEqual([2])
    expect(pendingDefaultChanges(at('RAMAN'), 1, chain)[0]).toMatchObject({ from: 'RAMAN', to: 'LAHIRI' })
    expect(pendingDefaultChanges(at('chart'), 1, chain)).toEqual([]) // epoch 1 was answered: the user kept 'chart'
    expect(pendingDefaultChanges(at('LAHIRI'), 0, chain)).toEqual([])
    expect(pendingDefaultChanges(at('chart'), 2, chain)).toEqual([])
    const adopted = adoptDefaultChanges(at('chart'), 0, ['calc.panchanga.calendarAyanamsa', 'calc.panchanga.calendarAyanamsa'], chain)
    expect(adopted.settings.calc.panchanga.calendarAyanamsa).toBe('LAHIRI')
    expect(adopted.adopted).toEqual(['calc.panchanga.calendarAyanamsa'])
    expect(adopted.ignored).toEqual([])
  })

  it('a change to a display key is offered in the display scope', () => {
    const changes: ScopedDefaultChange[] = [{ scope: 'display', key: 'chartStyle', epoch: 1, from: 'south', to: 'north', rationale: 'r', source: 's' }]
    const s: AppSettings = { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }
    expect(ids(pendingDefaultChanges(s, 0, changes))).toEqual(['display.chartStyle'])
    expect(adoptDefaultChanges(s, 0, ['display.chartStyle'], changes).settings.display.chartStyle).toBe('north')
  })

  it('schema helpers used by the units compose without conflicts (a leaf defined twice throws)', () => {
    expect(() => mergeFragments([{ a: { b: 1 } }, { a: { b: 2 } }], 't')).toThrow(/a\.b is defined by two units/)
    expect(() => mergeSchemaFragments([g({ a: g({ b: num(0, 1) }) }), g({ a: g({ b: en('x') }) })], 't')).toThrow(/a\.b is defined by two units/)
    expect(mergeFragments([{ a: { b: 1 } }, { a: { c: 2 } }], 't')).toEqual({ a: { b: 1, c: 2 } })
  })
})

describe('registry consistency (every unit)', () => {
  const units = [...CALC_UNITS, ...DISPLAY_UNITS]
  /** Throws SettingsError unless `value` is valid at `key`. */
  const accept = (scope: Scope, key: string, value: unknown): void => {
    const patch: Record<string, unknown> = {}
    let o = patch
    const keys = key.split('.')
    keys.forEach((k, i) => {
      if (i === keys.length - 1) o[k] = value
      else o = (o[k] = {}) as Record<string, unknown>
    })
    if (scope === 'calc') mergeCalcSettings(patch as never)
    else mergeDisplaySettings(patch as never)
  }
  /** Process-document references have no place in text a user reads (the notice shows rationale and source). */
  const PROCESS_REF = /\bplan\b|\bSCOPE\b|\bP[FR]\b/

  it('unit names are unique and every unit DEFAULTS validates against its own SCHEMA', () => {
    expect(new Set(units.map((u) => u.name)).size).toBe(units.length)
    for (const u of units) {
      for (const p of schemaLeafPaths(u.SCHEMA)) {
        expect(getAt(u.DEFAULTS, p), `${u.name}: ${p}`).toEqual(getAt(defaultsOf(u.scope), p))
      }
    }
  })

  it('DEFAULT_CHANGES: valid keys and values, epochs in range, user-readable text, chains end at the current default', () => {
    expect(DEFAULT_CHANGES.length).toBeGreaterThan(0)
    const byKey = new Map<string, ScopedDefaultChange[]>()
    for (const c of DEFAULT_CHANGES) {
      const where = `${c.scope}.${c.key}@${c.epoch}`
      expect(schemaAt(schemaOf(c.scope), c.key)?.kind, where).not.toBe('group')
      expect(schemaAt(schemaOf(c.scope), c.key), where).toBeDefined()
      expect(Number.isInteger(c.epoch) && c.epoch >= 1 && c.epoch <= CURRENT_DEFAULTS_EPOCH, where).toBe(true)
      expect(() => accept(c.scope, c.key, c.from), where).not.toThrow()
      expect(() => accept(c.scope, c.key, c.to), where).not.toThrow()
      expect(c.from, where).not.toEqual(c.to)
      expect(c.rationale.trim().length, where).toBeGreaterThan(20)
      expect(c.source.trim().length, where).toBeGreaterThan(0)
      expect(c.rationale, where).not.toMatch(PROCESS_REF)
      expect(c.source, where).not.toMatch(PROCESS_REF)
      const id = `${c.scope}.${c.key}`
      byKey.set(id, [...(byKey.get(id) ?? []), c])
    }
    for (const [id, chain] of byKey) {
      const epochs = chain.map((c) => c.epoch)
      expect(new Set(epochs).size, id).toBe(epochs.length)
      for (let i = 1; i < chain.length; i++) expect(chain[i]?.from, id).toEqual(chain[i - 1]?.to)
      const last = chain[chain.length - 1] as ScopedDefaultChange
      expect(last.to, id).toEqual(getAt(defaultsOf(last.scope), last.key))
    }
  })

  it('UPGRADES: epochs in range, added keys exist; a key added with a default change gives `from` to every older object (D21)', () => {
    for (const u of units) {
      for (const [epoch, step] of Object.entries(u.UPGRADES)) {
        const e = Number(epoch)
        expect(Number.isInteger(e) && e >= 1 && e <= CURRENT_DEFAULTS_EPOCH, `${u.name}@${epoch}`).toBe(true)
        for (const a of step.added ?? []) {
          const where = `${u.name}@${epoch}: ${a.key}`
          expect(schemaAt(u.SCHEMA, a.key), where).toBeDefined()
          if (Object.hasOwn(a, 'legacy')) expect(() => accept(u.scope, a.key, a.legacy), where).not.toThrow()
          const change = DEFAULT_CHANGES.find((c) => c.scope === u.scope && c.key === a.key && c.epoch === e)
          if (change !== undefined) {
            // `legacy` = `from`: every upgraded object keeps the earlier behaviour, whatever its other values (which the
            // user may change later), and is asked once; a migrate never picks who keeps it by the current values.
            expect(Object.hasOwn(a, 'legacy'), `${where}: a default change on an added key needs legacy = from`).toBe(true)
            expect(a.legacy, where).toEqual(change.from)
          } else if (Object.hasOwn(a, 'legacy')) {
            expect(a.legacy, `${where}: a legacy value that differs from the default needs a DEFAULT_CHANGES entry`).toEqual(getAt(u.DEFAULTS, a.key))
          }
        }
      }
    }
  })

  it('REMOVED: epochs in range, removed keys are no longer in the schema, move targets are', () => {
    for (const r of REMOVED_KEYS) {
      const where = `${r.scope}.${r.key}`
      expect(Number.isInteger(r.epoch) && r.epoch >= 1 && r.epoch <= CURRENT_DEFAULTS_EPOCH, where).toBe(true)
      expect(schemaAt(schemaOf(r.scope), r.key), where).toBeUndefined()
      if (r.mapTo !== undefined) expect(schemaAt(schemaOf(r.scope), r.mapTo), where).toBeDefined()
    }
  })

  it('every leaf added since epoch 0 is covered by an UPGRADES `added` entry (else an old file would report it missing)', () => {
    const raw = fixture('defaults')
    for (const [scope, stored] of [
      ['calc', raw.calc],
      ['display', raw.display],
    ] as const) {
      const added = units.filter((u) => u.scope === scope).flatMap((u) => Object.values(u.UPGRADES).flatMap((s) => (s.added ?? []).map((a) => a.key)))
      for (const p of schemaLeafPaths(schemaOf(scope))) {
        if (getAt(stored, p) !== undefined) continue
        expect(added.some((k) => p === k || p.startsWith(`${k}.`)), `${scope}.${p}`).toBe(true)
      }
    }
  })

  it('every default of epoch 0 is still the default, or is re-defaulted by a DEFAULT_CHANGES chain from the epoch-0 value', () => {
    // Without the declaration, existing users would keep the old value silently while fresh installs get the new one.
    const epoch0 = fixture('defaults')
    for (const [scope, stored] of [
      ['calc', epoch0.calc],
      ['display', epoch0.display],
    ] as const) {
      const reached = epoch0Leaves(stored, schemaOf(scope)).map((l) => l.path)
      const deep = scope === 'calc' ? ['core.ayanamsa.mode', 'jaimini.upagraha.mandiPoint', 'strength.shadbala.paksha.moonMode'] : ['theme', 'format.clock']
      expect(reached, scope).toEqual(expect.arrayContaining(deep))
      expect(undeclaredRedefaults(scope, stored, defaultsOf(scope), schemaOf(scope), DEFAULT_CHANGES, REMOVED_KEYS)).toEqual([])
    }
  })

  it('that guard reports an undeclared re-default, a chain from or to the wrong value, and an undeclared removal', () => {
    // Māndi is re-defaulted from 'start' to 'middle' at epoch 1 (jaimini-misc §9.3.3, D21), and the registry declares
    // it. The guard is shown here on that key with the registry's own declaration for it left out.
    const MANDI = 'jaimini.upagraha.mandiPoint'
    const epoch0 = fixture('defaults').calc
    expect(getAt(epoch0, MANDI)).toBe('start')
    expect(DEFAULT_CALC_SETTINGS.jaimini.upagraha.mandiPoint).toBe('middle')
    expect(DEFAULT_CHANGES.filter((c) => c.scope === 'calc' && c.key === MANDI).map((c) => [c.from, c.to, c.epoch])).toEqual([['start', 'middle', 1]])
    const others = DEFAULT_CHANGES.filter((c) => !(c.scope === 'calc' && c.key === MANDI))
    const redefaulted = structuredClone(DEFAULT_CALC_SETTINGS)
    redefaulted.jaimini.upagraha.mandiPoint = 'middle'
    const change = (from: string, to: string): ScopedDefaultChange => ({ scope: 'calc', key: MANDI, from, to, epoch: 1, rationale: 'r', source: 's' })
    const check = (changes: readonly ScopedDefaultChange[], stored: unknown = epoch0, removed = REMOVED_KEYS): string[] =>
      undeclaredRedefaults('calc', stored, redefaulted, CALC_SETTINGS_SCHEMA, [...others, ...changes], removed)
    expect(check([])).toEqual([`calc.${MANDI}: default changed from "start" to "middle" without a DEFAULT_CHANGES entry`])
    expect(check([change('start', 'middle')])).toEqual([])
    expect(check([change('end', 'middle')])).toEqual([`calc.${MANDI}: DEFAULT_CHANGES starts from "end", not from the epoch-0 default "start"`])
    expect(check([change('start', 'end')])).toEqual([`calc.${MANDI}: DEFAULT_CHANGES ends at "end", not at the current default "middle"`])
    const extra = fixtureWith('defaults', { 'jaimini.upagraha.retired': 1 }).calc
    expect(check([change('start', 'middle')], extra)).toEqual(['calc.jaimini.upagraha.retired: in the epoch-0 settings, not in the schema and not declared in REMOVED'])
    expect(check([change('start', 'middle')], extra, [...REMOVED_KEYS, { scope: 'calc', key: 'jaimini.upagraha.retired', epoch: 1 }])).toEqual([])
    // The registry's own removals (epoch 1: the graha-yuddha keys, astro-core §7.4.8; `core.boundaryWarningArcmin`,
    // unit sensitivity) are what keeps those epoch-0 keys silent.
    const notDeclared = (r: { key: string }): string => `calc.${r.key}: in the epoch-0 settings, not in the schema and not declared in REMOVED`
    const realRemovals = REMOVED_KEYS.filter((r) => r.scope === 'calc' && getAt(epoch0, r.key) !== undefined)
    expect(realRemovals.length).toBeGreaterThan(0)
    expect([...check([change('start', 'middle')], epoch0, [])].sort()).toEqual(realRemovals.map(notDeclared).sort())
  })

  it('the epoch-0 fixtures are what that release wrote: the defaults file; the theme file differs only in display.theme', () => {
    const defaults = fixture('defaults')
    const theme = fixture('theme')
    expect(Object.keys(defaults)).toEqual(['schemaVersion', 'calc', 'display'])
    expect(theme.calc).toEqual(defaults.calc)
    expect({ ...theme.display, theme: defaults.display['theme'] }).toEqual(defaults.display)
    expect(theme.display['theme']).not.toEqual(defaults.display['theme'])
  })
})

describe('effective settings (a saved snapshot against the settings in use, SAVED_SETTINGS_DIFFER)', () => {
  /** Leaves where two settings objects differ as stored, and as they act. */
  const storedDiff = (a: CalcSettings, b: CalcSettings): string[] => schemaLeafPaths(CALC_SETTINGS_SCHEMA).filter((p) => !sameValue(getAt(a, p), getAt(b, p)))
  const actingDiff = (a: CalcSettings, b: CalcSettings): string[] => storedDiff(effectiveCalcSettings(a), effectiveCalcSettings(b))
  const snapshot = (calc: Record<string, unknown>): CalcSettings => {
    const { settings, issues } = upgradeCalcSettings(calc) // how a saved chart's snapshot is read (epoch 0)
    expect(issues).toEqual([])
    return settings
  }
  const C1_KEYS = ['core.ayanamsa.userAyanT0Kind', 'panchanga.calendarAyanamsa']

  it('a pre-epoch Lahiri snapshot acts like the fresh-install defaults for the keys C1 added (no spurious difference)', () => {
    const lahiri = snapshot(fixture('defaults').calc)
    expect(storedDiff(lahiri, DEFAULT_CALC_SETTINGS)).toEqual(expect.arrayContaining(C1_KEYS)) // 'mean', 'chart' as stored
    const acting = actingDiff(lahiri, DEFAULT_CALC_SETTINGS)
    for (const k of C1_KEYS) expect(acting, k).not.toContain(k)
    // Whatever else differs is a declared default change (a Wave-1 key that keeps its earlier behaviour), never noise.
    for (const p of acting) expect(DEFAULT_CHANGES.some((c) => c.scope === 'calc' && c.key === p), p).toBe(true)
  })

  it('real differences stay: a RAMAN snapshot against the Lahiri calendar, a USER snapshot against the true reading', () => {
    const raman = snapshot(fixtureWith('defaults', { 'core.ayanamsa.mode': 'RAMAN' }).calc)
    const ramanNow = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } })
    expect(actingDiff(raman, ramanNow).filter((p) => C1_KEYS.includes(p))).toEqual(['panchanga.calendarAyanamsa'])
    const user = snapshot(fixture('custom').calc)
    const userAdopted = mergeCalcSettings({ panchanga: { calendarAyanamsa: 'LAHIRI' }, core: { ayanamsa: { userAyanT0Kind: 'true' } } }, user)
    expect(actingDiff(user, userAdopted)).toEqual(C1_KEYS) // USER mode: the calendar was USER, now LAHIRI; the kind acts
  })

  it('rules: \'chart\' is the chart mode; the USER parameters act only where the chart or the calendar ayanamsa is USER', () => {
    for (const mode of SELECTABLE_AYANAMSA_MODES) {
      const s = mergeCalcSettings({ core: { ayanamsa: { mode } }, panchanga: { calendarAyanamsa: 'chart' } })
      expect(effectiveCalcSettings(s).panchanga.calendarAyanamsa, mode).toBe(mode)
      const explicit = mergeCalcSettings({ core: { ayanamsa: { mode } }, panchanga: { calendarAyanamsa: 'RAMAN' } })
      expect(effectiveCalcSettings(explicit).panchanga.calendarAyanamsa, mode).toBe('RAMAN')
    }
    const userParams = { userT0JdTt: 2451545, userAyanT0Deg: 23.5, userAyanT0Kind: 'mean' } as const
    const d = DEFAULT_CALC_SETTINGS.core.ayanamsa
    const canonical = { userT0JdTt: d.userT0JdTt, userAyanT0Deg: d.userAyanT0Deg, userAyanT0Kind: d.userAyanT0Kind }
    const with_ = (mode: CalcSettings['core']['ayanamsa']['mode'], calendarAyanamsa: CalcSettings['panchanga']['calendarAyanamsa']): CalcSettings =>
      mergeCalcSettings({ core: { ayanamsa: { mode, ...userParams } }, panchanga: { calendarAyanamsa } })
    expect(effectiveCalcSettings(with_('LAHIRI', 'chart')).core.ayanamsa).toMatchObject(canonical)
    expect(effectiveCalcSettings(with_('RAMAN', 'LAHIRI')).core.ayanamsa).toMatchObject(canonical)
    expect(effectiveCalcSettings(with_('USER', 'chart')).core.ayanamsa).toMatchObject(userParams)
    expect(effectiveCalcSettings(with_('USER', 'LAHIRI')).core.ayanamsa).toMatchObject(userParams)
    expect(effectiveCalcSettings(with_('LAHIRI', 'USER')).core.ayanamsa).toMatchObject(userParams)
    // A copy: the input is never changed; the defaults are their own effective form.
    const input = with_('LAHIRI', 'chart')
    const before = structuredClone(input)
    effectiveCalcSettings(input)
    expect(input).toEqual(before)
    expect(effectiveCalcSettings(DEFAULT_CALC_SETTINGS)).toEqual(DEFAULT_CALC_SETTINGS)
  })
})

describe('ayanamsa modes (SE ids)', () => {
  it('the modes declared for plan E5 map to the Swiss Ephemeris constants', () => {
    expect(AYANAMSA_SE_ID.FAGAN_BRADLEY).toBe(C.SE_SIDM_FAGAN_BRADLEY)
    expect(AYANAMSA_SE_ID.USHA_SHASHI).toBe(C.SE_SIDM_USHASHASHI)
  })
})
