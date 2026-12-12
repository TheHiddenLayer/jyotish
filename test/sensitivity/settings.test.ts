/**
 * astro-core §1.4.9 (D21, D37): the `sensitivity` settings unit. `core.birthTimeUncertaintySec` is added at epoch 1;
 * `core.boundaryWarningArcmin` is REMOVED with no `mapTo`; `UPGRADES[1].migrate` carries the explicit "off" (0) over as
 * U = 0. An epoch-0 settings.json (test/fixtures/settings-epoch0-*.json, captured before the epoch existed) upgrades
 * with no issue; a second upgrade changes nothing. The catalogue item is the spec's.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings } from '@shared/types'
import { CURRENT_DEFAULTS_EPOCH, DEFAULT_CHANGES, getAt, hasAt, REMOVED_KEYS } from '@shared/settings'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings, upgradeCalcSettings, validateCalcSettings } from '@engine/settings'
import * as unit from '../../src/shared/settings/sensitivity'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/sensitivity'
import { CALC_SETTING_CATALOGUE, CALC_SETTING_GROUPS } from '../../src/renderer/src/model/settingsMeta'

const U = 'core.birthTimeUncertaintySec'
const ARC = 'core.boundaryWarningArcmin'
const epoch0 = (name: string): Record<string, unknown> =>
  (JSON.parse(readFileSync(resolve(`test/fixtures/settings-epoch0-${name}.json`), 'utf8')) as { calc: Record<string, unknown> }).calc
const withArc = (raw: Record<string, unknown>, value: unknown): Record<string, unknown> => {
  const out = structuredClone(raw)
  ;(out['core'] as Record<string, unknown>)['boundaryWarningArcmin'] = value
  return out
}
const migrateNotes = (notes: string[]): string[] => notes.filter((n) => n.includes(ARC))

describe('§1.4.9 epoch upgrade', () => {
  for (const name of ['defaults', 'custom', 'theme']) {
    it(`epoch-0 ${name}: boundaryWarningArcmin 2 is dropped silently; U gets the default 300`, () => {
      const raw = epoch0(name)
      expect(getAt(raw, ARC)).toBe(2) // the captured file has the arc key
      expect(hasAt(raw, U)).toBe(false)
      const up = upgradeCalcSettings(raw, DEFAULT_CALC_SETTINGS, 0)
      expect(up.issues).toEqual([])
      expect(migrateNotes(up.notes)).toEqual([])
      expect(hasAt(up.settings, ARC)).toBe(false)
      expect(getAt(up.settings, U)).toBe(300)
    })
  }

  it('boundaryWarningArcmin 0 (warnings off) gives birthTimeUncertaintySec 0, with an informational note only', () => {
    const up = upgradeCalcSettings(withArc(epoch0('defaults'), 0), DEFAULT_CALC_SETTINGS, 0)
    expect(up.issues).toEqual([])
    expect(getAt(up.settings, U)).toBe(0)
    expect(hasAt(up.settings, ARC)).toBe(false)
    expect(migrateNotes(up.notes)).toHaveLength(1)
  })

  it('any other arc value is dropped silently (no time equivalent of an arc)', () => {
    for (const arc of [0.5, 1, 5, 60]) {
      const up = upgradeCalcSettings(withArc(epoch0('defaults'), arc), DEFAULT_CALC_SETTINGS, 0)
      expect([up.issues, getAt(up.settings, U), hasAt(up.settings, ARC)], String(arc)).toEqual([[], 300, false])
    }
  })

  it('a stored birthTimeUncertaintySec is never overwritten by the migrate step', () => {
    const raw = withArc(epoch0('defaults'), 0)
    ;(raw['core'] as Record<string, unknown>)['birthTimeUncertaintySec'] = 120
    const up = upgradeCalcSettings(raw, DEFAULT_CALC_SETTINGS, 0)
    expect([up.issues, getAt(up.settings, U), migrateNotes(up.notes)]).toEqual([[], 120, []])
  })

  it('a second upgrade changes nothing (from the current epoch, and again from epoch 0: the step is idempotent)', () => {
    for (const arc of [0, 2]) {
      const first = upgradeCalcSettings(withArc(epoch0('custom'), arc), DEFAULT_CALC_SETTINGS, 0)
      for (const from of [CURRENT_DEFAULTS_EPOCH, 0]) {
        const second = upgradeCalcSettings(first.settings, DEFAULT_CALC_SETTINGS, from)
        expect(second.settings, `arc ${arc}, from ${from}`).toEqual(first.settings)
        expect(second.issues).toEqual([])
        expect(migrateNotes(second.notes)).toEqual([])
      }
    }
  })

  it('the migrate step alone: idempotent, and a no-op without arc = 0', () => {
    const notes: string[] = []
    const ctx = { note: (m: string) => notes.push(m) }
    const raw: Record<string, unknown> = { core: { boundaryWarningArcmin: 0 } }
    unit.migrateBoundaryWarningOff(raw, ctx)
    unit.migrateBoundaryWarningOff(raw, ctx)
    expect(raw).toEqual({ core: { boundaryWarningArcmin: 0, birthTimeUncertaintySec: 0 } })
    expect(notes).toHaveLength(1)
    for (const other of [{ core: { boundaryWarningArcmin: 2 } }, { core: {} }, {}, { core: { boundaryWarningArcmin: '0' } }]) {
      const copy = structuredClone(other) as Record<string, unknown>
      unit.migrateBoundaryWarningOff(copy, ctx)
      expect(copy).toEqual(other)
    }
    expect(notes).toHaveLength(1)
  })

  it('registry: the removal (no mapTo), the addition, and no default change for either key', () => {
    expect(unit.REMOVED).toEqual([{ key: ARC, epoch: 1 }])
    expect(REMOVED_KEYS.filter((r) => r.key === ARC)).toEqual([{ key: ARC, epoch: 1, scope: 'calc' }])
    expect(unit.UPGRADES[1]?.added).toEqual([{ key: U }])
    expect(DEFAULT_CHANGES.filter((c) => c.key === U || c.key === ARC)).toEqual([])
  })
})

describe('§1.4.9 schema', () => {
  it('default 300; whole seconds 0..21600', () => {
    expect(DEFAULT_CALC_SETTINGS.core.birthTimeUncertaintySec).toBe(300)
    expect(hasAt(DEFAULT_CALC_SETTINGS, ARC)).toBe(false)
    const withU = (v: unknown): CalcSettings => {
      const s = structuredClone(DEFAULT_CALC_SETTINGS)
      ;(s.core as unknown as Record<string, unknown>)['birthTimeUncertaintySec'] = v
      return s
    }
    for (const ok of [0, 1, 300, 21600]) expect(validateCalcSettings(withU(ok)), String(ok)).toEqual([])
    for (const bad of [-1, 21601, 1.5, '300', null]) expect(validateCalcSettings(withU(bad)).length, String(bad)).toBeGreaterThan(0)
  })
  it('user input naming the removed key is rejected (unknown key)', () => {
    expect(() => mergeCalcSettings({ core: { boundaryWarningArcmin: 2 } } as never)).toThrow()
  })
})

describe('§1.4.9 catalogue', () => {
  it('one item, as the spec gives it; shown in the core group; the arc item is gone', () => {
    expect(ITEMS).toEqual([
      {
        label: 'Birth-time uncertainty (s)',
        cite: 'astro-core §1.4.2',
        help: 'How far the recorded birth time may be off, in seconds. Facts that change within this window are flagged. A chart’s own time accuracy takes precedence.',
        kind: 'number',
        min: 0,
        max: 21600,
        step: 1,
        integer: true,
        technical: { key: U },
      },
    ])
    const keys = (groups: readonly { items: readonly { technical: { key: string } }[] }[]): string[] =>
      groups.flatMap((g) => g.items.map((m) => m.technical.key))
    expect(keys(CALC_SETTING_GROUPS)).toContain(U)
    expect(keys(CALC_SETTING_CATALOGUE)).not.toContain(ARC)
  })
})
