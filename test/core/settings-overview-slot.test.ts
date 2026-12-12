/**
 * `display.ui.overviewSlot2 = 'bhavesha'` (docs/spec/redesign/IC.md §15.1): a new enum value with the default left at
 * 'D9', so it needs no D21 upgrade, default change, removal or epoch change of its own. Epoch-0 settings files load unchanged,
 * the new value round-trips through the settings store, and every earlier value still loads.
 */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { CURRENT_DEFAULTS_EPOCH } from '@shared/settings'
import { DEFAULT_CHANGES, REMOVED, UPGRADES } from '../../src/shared/settings/display'
import { ALL_VARGA_KEYS } from '../../src/shared/settings/vargas'
import { defaultAppSettings, SettingsStore } from '../../src/main/storage'

const FIXTURE_DIR = resolve('test/fixtures')
/** The epoch-0 settings files (settings-epoch0-golden.json holds chart results, not a settings file). */
const EPOCH0_FILES = readdirSync(FIXTURE_DIR).filter((f) => /^settings-epoch0-.*\.json$/.test(f) && f !== 'settings-epoch0-golden.json')

function storeWith(content: unknown): { st: SettingsStore; warnings: string[] } {
  const file = join(mkdtempSync(join(tmpdir(), 'jy-slot-')), 'settings.json')
  writeFileSync(file, JSON.stringify(content, null, 2))
  const warnings: string[] = []
  return { st: new SettingsStore(file, { warn: (m) => warnings.push(m), now: () => new Date(Date.UTC(2026, 0, 1)) }), warnings }
}
/** Store warnings other than informational migration notes (D37: a declared migration is never a problem). */
const problems = (warnings: string[]): string[] => warnings.filter((w) => !w.startsWith('settings file migrated (no value lost)'))

/** A current-epoch settings file: the defaults with `display.ui.overviewSlot2` set to `slot`. */
function currentFile(slot: unknown): unknown {
  const { calc, display } = defaultAppSettings()
  return { schemaVersion: 1, defaultsEpoch: CURRENT_DEFAULTS_EPOCH, calc, display: { ...display, ui: { ...display.ui, overviewSlot2: slot } } }
}

describe("display.ui.overviewSlot2 = 'bhavesha' (IC §15.1)", () => {
  it.each(EPOCH0_FILES)('the epoch-0 file %s loads with 0 issues, the slot on D9 and nothing pending for it', async (f) => {
    const { st, warnings } = storeWith(JSON.parse(readFileSync(join(FIXTURE_DIR, f), 'utf8')))
    const s = await st.get()
    expect(problems(warnings)).toEqual([])
    expect(s.display.ui.overviewSlot2).toBe('D9')
    expect((await st.pendingDefaultChanges()).filter((p) => p.key === 'ui.overviewSlot2')).toEqual([])
  })

  it('covers the three epoch-0 settings files', () => {
    expect(EPOCH0_FILES).toEqual(['settings-epoch0-custom.json', 'settings-epoch0-defaults.json', 'settings-epoch0-theme.json'])
  })

  it("a current-epoch file with 'bhavesha' loads with 0 issues and keeps it; saving it round-trips", async () => {
    const { st, warnings } = storeWith(currentFile('bhavesha'))
    expect((await st.get()).display.ui.overviewSlot2).toBe('bhavesha')
    expect(problems(warnings)).toEqual([])
    const { st: fresh } = storeWith(currentFile('D9'))
    expect((await fresh.save({ display: { ui: { overviewSlot2: 'bhavesha' } } })).display.ui.overviewSlot2).toBe('bhavesha')
    expect((await fresh.get()).display.ui.overviewSlot2).toBe('bhavesha')
  })

  it.each(['moon', ...ALL_VARGA_KEYS])("the earlier value '%s' still loads unchanged", async (slot) => {
    const { st, warnings } = storeWith(currentFile(slot))
    expect((await st.get()).display.ui.overviewSlot2).toBe(slot)
    expect(problems(warnings)).toEqual([])
  })

  it("'Bhavesha' is an issue, and the default is used", async () => {
    const { st, warnings } = storeWith(currentFile('Bhavesha'))
    expect((await st.get()).display.ui.overviewSlot2).toBe('D9')
    expect(problems(warnings)).toHaveLength(1)
    expect(problems(warnings)[0]).toContain('display.ui.overviewSlot2')
  })

  it("the default stays 'D9': the display unit's UPGRADES and REMOVED are unchanged, and no default change names the slot", () => {
    expect(DEFAULT_DISPLAY_SETTINGS.ui.overviewSlot2).toBe('D9')
    expect(UPGRADES).toEqual({ 1: { added: [{ key: 'format.dateOrder' }, { key: 'ui' }, { key: 'chartAids' }, { key: 'home' }] } })
    // the unit's one default change is IC §15.2's wheel direction (test/core/settings-wheel-direction.test.ts)
    expect(DEFAULT_CHANGES.map((c) => c.key)).toEqual(['wheel.direction'])
    expect(REMOVED).toEqual([])
  })
})
