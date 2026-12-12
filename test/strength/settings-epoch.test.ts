/**
 * strength §B3.2 default change (D21, plan D1′): `strength.shadbala.paksha.moonMode` byNature → alwaysBenefic at
 * epoch 1. Fresh installs get 'alwaysBenefic'; an epoch-0 settings file keeps its stored value (and so computes as
 * before), with the change pending until the user adopts it. A settings file that stores 'alwaysBenefic' or
 * 'ramanAshtami' is never offered the change.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AppSettings } from '@shared/types'
import { adoptDefaultChanges, CURRENT_DEFAULTS_EPOCH, DEFAULT_CHANGES, pendingDefaultChanges, schemaAt } from '@shared/settings'
import { DEFAULT_CHANGES as STRENGTH_CHANGES, DEFAULTS, SCHEMA } from '../../src/shared/settings/strength'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS, upgradeCalcSettings, upgradeDisplaySettings, validateCalcSettings } from '@engine/settings'
import { proseText, technicalText } from '../../src/renderer/src/shell/defaultsText'

const ID = 'calc.strength.shadbala.paksha.moonMode'
const fixture = (name: 'defaults' | 'custom'): { calc: unknown; display: unknown } =>
  JSON.parse(readFileSync(resolve(`test/fixtures/settings-epoch0-${name}.json`), 'utf8'))

function loaded(name: 'defaults' | 'custom'): AppSettings {
  const raw = fixture(name)
  const calc = upgradeCalcSettings(raw.calc)
  const display = upgradeDisplaySettings(raw.display)
  expect(calc.issues).toEqual([])
  expect(display.issues).toEqual([])
  return { calc: calc.settings, display: display.settings }
}

describe('strength §B3.2 moonMode default change (D21)', () => {
  it('the unit declares the change: byNature → alwaysBenefic at epoch 1, with the spec rationale and source', () => {
    expect(DEFAULTS.strength.shadbala.paksha.moonMode).toBe('alwaysBenefic')
    expect(DEFAULT_CALC_SETTINGS.strength.shadbala.paksha.moonMode).toBe('alwaysBenefic')
    const leaf = schemaAt(SCHEMA, 'strength.shadbala.paksha.moonMode')
    // DEFAULT first (strength §B11), then the spec's order of §B3.2
    expect(leaf).toEqual({ kind: 'enum', values: ['alwaysBenefic', 'ramanAshtami', 'byNature'] })
    expect(STRENGTH_CHANGES).toEqual([
      expect.objectContaining({ key: 'strength.shadbala.paksha.moonMode', from: 'byNature', to: 'alwaysBenefic', epoch: CURRENT_DEFAULTS_EPOCH }),
    ])
    const c = DEFAULT_CHANGES.find((x) => x.scope === 'calc' && x.key === 'strength.shadbala.paksha.moonMode')
    // strength §B3.2 "Default change (D21)" table: the source and rationale cells. Each part says what it supports:
    // Raman's Summary states the rule (his §53 states the other), the BPHS verses only imply it, and AIFAS prints the
    // value for a waning Moon while stating the Aṣṭamī rule (its p. 18; Table XV p. 25: Moon 108.4 at e = 197°26′).
    expect(c?.source).toBe(
      'strength §B3.2; B. V. Raman, Graha and Bhava Balas, ch. XI Summary, p. 106 (its section 53, p. 38, gives the Aṣṭamī rule); Bṛhat Parāśara Horā Śāstra 27.18 with 28.3–4 (inference); Anil Kumar Jain and B. R. Tamar, A Text Book on Shadbala (AIFAS), Table XV, p. 25, for the value it gives a waning Moon (its stated rule, pp. 18–19, is Aṣṭamī to Aṣṭamī)',
    )
    expect(c?.rationale).toMatch(/^The Moon's Pakṣa bala now follows her phase through the whole month: \(Moon − Sun, folded to 180°\) ÷ 3, greatest at Full Moon and least at New Moon\./)
    expect(c?.rationale).toContain('her Ṣaḍbala fell by 120 virūpas at every Full Moon and at every New Moon.')
    expect(c?.rationale).toContain('Charts with a waning Moon (about half) change')
    // strength §B9.2: a house's Bhāva bala includes its lord's Ṣaḍbala, so the house whose middle is in Cancer moves too
    expect(c?.rationale).toContain('The Bhāva bala of any house whose middle lies in Cancer, her sign, changes by the same amount.')
    expect(c?.rationale).toMatch(/Her nature for aspects and for Mercury is unchanged: a waning Moon is still a malefic there\.$/)
    // What the changed-defaults notice shows under Technical details: one line per published source, the spec section
    // left out, the inference marked, and the AIFAS page that states the other rule named as such.
    const cites = proseText(c?.rationale ?? '', { date: 'iso', numerals: 'latin' }).cites
    expect(cites).toEqual([])
    expect(technicalText(c?.source ?? '', cites).split('; ')).toEqual([
      'B. V. Raman, Graha and Bhava Balas, ch. XI Summary, p. 106 (its section 53, p. 38, gives the Aṣṭamī rule)',
      'Bṛhat Parāśara Horā Śāstra 27.18 with 28.3–4 (inference)',
      'Anil Kumar Jain and B. R. Tamar, A Text Book on Shadbala (AIFAS), Table XV, p. 25, for the value it gives a waning Moon (its stated rule, pp. 18–19, is Aṣṭamī to Aṣṭamī)',
    ])
  })

  it('an epoch-0 settings file at the old defaults loads with no issue, keeps byNature, and is offered the change', () => {
    const s = loaded('defaults')
    expect(s.calc.strength.shadbala.paksha.moonMode).toBe('byNature')
    const p = pendingDefaultChanges(s, 0).find((x) => x.id === ID)
    expect(p).toMatchObject({ scope: 'calc', key: 'strength.shadbala.paksha.moonMode', from: 'byNature', to: 'alwaysBenefic' })
    expect(p?.steps).toEqual([expect.objectContaining({ epoch: 1, from: 'byNature', to: 'alwaysBenefic' })])
    // keeping the current values (epoch recorded, nothing adopted) leaves byNature and nothing pending
    expect(pendingDefaultChanges(s, CURRENT_DEFAULTS_EPOCH).find((x) => x.id === ID)).toBeUndefined()
    // adopting sets the new default and nothing else in the strength unit
    const { settings, adopted } = adoptDefaultChanges(s, 0, [ID])
    expect(adopted).toEqual([ID])
    expect(settings.calc.strength.shadbala.paksha.moonMode).toBe('alwaysBenefic')
    expect({ ...settings.calc.strength, shadbala: { ...settings.calc.strength.shadbala, paksha: s.calc.strength.shadbala.paksha } }).toEqual(s.calc.strength)
    expect(validateCalcSettings(settings.calc)).toEqual([])
  })

  it('a settings file that chose another mode is not offered the change', () => {
    // the custom fixture stores alwaysBenefic: a non-default choice at epoch 0, the new default now
    const s = loaded('custom')
    expect(s.calc.strength.shadbala.paksha.moonMode).toBe('alwaysBenefic')
    expect(pendingDefaultChanges(s, 0).find((x) => x.id === ID)).toBeUndefined()
    // the same file with ramanAshtami chosen instead: still not offered (only a stored byNature is)
    const paksha = { moonMode: 'ramanAshtami' as const }
    const r: AppSettings = { ...s, calc: { ...s.calc, strength: { ...s.calc.strength, shadbala: { ...s.calc.strength.shadbala, paksha } } } }
    expect(validateCalcSettings(r.calc)).toEqual([])
    expect(pendingDefaultChanges(r, 0).find((x) => x.id === ID)).toBeUndefined()
  })

  it('a fresh install has alwaysBenefic and nothing pending for it', () => {
    expect(DEFAULT_CALC_SETTINGS.strength.shadbala.paksha.moonMode).toBe('alwaysBenefic')
    const fresh: AppSettings = { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }
    expect(pendingDefaultChanges(fresh, CURRENT_DEFAULTS_EPOCH).find((x) => x.id === ID)).toBeUndefined()
    // even read as epoch 0, a value already at the new default is not pending
    expect(pendingDefaultChanges(fresh, 0).find((x) => x.id === ID)).toBeUndefined()
  })
})
