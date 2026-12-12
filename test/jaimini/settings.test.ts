// spec jaimini-misc §9.3.3 (D2′ through D21): the Māndi defaults epoch, the Gulika/Māndi presets, the
// `keralaGhatiTable` value and the setting texts; §0.3 settings summary.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AppSettings, CalcSettings, DisplaySettings, UpagrahaPreset } from '@shared/types'
import { DEFAULT_CHANGES as ALL_DEFAULT_CHANGES, adoptDefaultChanges, pendingDefaultChanges } from '@shared/settings'
import { DEFAULTS, DEFAULT_CHANGES, SCHEMA, UPGRADES, UPAGRAHA_PRESETS, UPAGRAHA_PRESET_NAMES, applyUpagrahaPreset, upagrahaPresetOf } from '@shared/settings/jaimini'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings, upgradeCalcSettings, validateCalcSettings } from '@engine/settings'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/jaimini'
import type { SettingMeta, SettingOption } from '../../src/renderer/src/model/settingsMeta/meta'

const DEF = mergeCalcSettings({})
const KEY = 'jaimini.upagraha.mandiPoint'

describe('defaults and schema (§0.3, §9.3.3)', () => {
  it('fresh installs: Gulika start, Māndi middle (the jhora preset); the other upagraha keys keep their defaults', () => {
    expect(DEFAULTS.jaimini.upagraha).toEqual({ portionLordless: 'bphsEighth', gulikaPoint: 'start', mandiPoint: 'middle', kalaVelaPoint: 'middle' })
    expect(DEFAULT_CALC_SETTINGS.jaimini.upagraha.mandiPoint).toBe('middle')
    expect(upagrahaPresetOf(DEFAULT_CALC_SETTINGS)).toBe('jhora')
  })

  it('mandiPoint accepts keralaGhatiTable; gulikaPoint does not', () => {
    expect(validateCalcSettings(mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'keralaGhatiTable' } } }))).toEqual([])
    const bad = structuredClone(DEF) as unknown as { jaimini: { upagraha: Record<string, string> } }
    bad.jaimini.upagraha.gulikaPoint = 'keralaGhatiTable'
    expect(validateCalcSettings(bad).length).toBeGreaterThan(0)
    expect(SCHEMA).toBeDefined()
  })

  it('no UPGRADES entry: no key was added or removed', () => {
    expect(UPGRADES).toEqual({})
  })

  it('the epoch-1 default change is exactly the spec block (§9.3.3)', () => {
    expect(DEFAULT_CHANGES).toEqual([
      {
        key: KEY,
        from: 'start',
        to: 'middle',
        epoch: 1,
        rationale:
          "Māndi moves from the start to the middle of Saturn's part of the day or night (Jagannātha Horā convention, per secondary sources); Gulika does not move. With Gulika at the start of the part, the default, Māndi no longer repeats Gulika. With Gulika at the middle, as in PVR's textbook, keep the current value: adopting would put Māndi on Gulika.",
        source: 'jaimini-misc §9.3',
      },
    ])
    expect(ALL_DEFAULT_CHANGES.filter((c) => c.key.startsWith('jaimini.'))).toEqual(DEFAULT_CHANGES.map((c) => ({ ...c, scope: 'calc' })))
  })
})

describe('settings written before epoch 1 (D21)', () => {
  const load = (name: string): { calc: unknown; display: DisplaySettings } =>
    JSON.parse(readFileSync(resolve(`test/fixtures/settings-epoch0-${name}.json`), 'utf8')) as { calc: unknown; display: DisplaySettings }

  it.each(['defaults', 'theme'])('epoch-0 %s: loads with no issue, keeps Māndi start, one pending change start → middle; adopting gives middle', (name) => {
    const raw = load(name)
    const up = upgradeCalcSettings(raw.calc, DEFAULT_CALC_SETTINGS, 0)
    expect(up.issues).toEqual([])
    expect(up.settings.jaimini.upagraha.mandiPoint).toBe('start')
    expect(up.settings.jaimini.upagraha.gulikaPoint).toBe('start')
    expect(upagrahaPresetOf(up.settings)).toBe('bphsSynonym') // the old defaults: one point
    const app: AppSettings = { calc: up.settings, display: raw.display }
    const pending = pendingDefaultChanges(app, 0).filter((p) => p.key === KEY)
    expect(pending).toEqual([
      {
        id: `calc.${KEY}`,
        scope: 'calc',
        key: KEY,
        from: 'start',
        to: 'middle',
        steps: [{ epoch: 1, from: 'start', to: 'middle', rationale: DEFAULT_CHANGES[0]?.rationale, source: 'jaimini-misc §9.3' }],
      },
    ])
    const adopted = adoptDefaultChanges(app, 0, [`calc.${KEY}`])
    expect(adopted.adopted).toEqual([`calc.${KEY}`])
    expect(adopted.settings.calc.jaimini.upagraha.mandiPoint).toBe('middle')
    expect(adopted.settings.calc.jaimini.upagraha.gulikaPoint).toBe('start') // only Māndi moves
    // keeping the current values (ids = []) changes nothing
    expect(adoptDefaultChanges(app, 0, []).settings.calc.jaimini.upagraha.mandiPoint).toBe('start')
    // at the current epoch nothing is pending
    expect(pendingDefaultChanges(app, 1).filter((p) => p.key === KEY)).toEqual([])
  })

  it('epoch-0 custom (Māndi already middle): nothing pending for Māndi', () => {
    const raw = load('custom')
    const up = upgradeCalcSettings(raw.calc, DEFAULT_CALC_SETTINGS, 0)
    expect(up.settings.jaimini.upagraha.mandiPoint).toBe('middle')
    expect(pendingDefaultChanges({ calc: up.settings, display: raw.display }, 0).filter((p) => p.key === KEY)).toEqual([])
  })

  it('a user who chose end or the table is never offered the change', () => {
    for (const m of ['end', 'keralaGhatiTable'] as const) {
      const calc = mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: m } } })
      const display = {} as DisplaySettings
      expect(pendingDefaultChanges({ calc, display }, 0).filter((p) => p.key === KEY)).toEqual([])
    }
  })

  // §9.3.3 "Who is offered it": the registry has no condition on gulikaPoint yet, so a Māndi-start user with any Gulika
  // is offered the change. The rationale must then be true for each of them: it never says where Gulika is or that the
  // two points were equal, and it tells the Gulika-middle (PVR textbook) user what adopting would do.
  it.each([
    ['start', 'bphsSynonym', false, true],
    ['middle', 'pvrBook', true, false],
    ['end', null, false, false],
  ] as const)('epoch-0 Gulika %s with Māndi start (%s): what is offered, what adopting gives, and a rationale true for them', (g, preset, equalAfter, equalBefore) => {
    const calc = mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: g, mandiPoint: 'start' } } })
    expect(upagrahaPresetOf(calc)).toBe(preset)
    const app: AppSettings = { calc, display: {} as DisplaySettings }
    const pending = pendingDefaultChanges(app, 0).filter((p) => p.key === KEY)
    expect(pending.map((p) => [p.from, p.to])).toEqual([['start', 'middle']])
    const rationale = pending[0]?.steps[0]?.rationale ?? ''
    // nothing that is false for some recipient
    expect(rationale).not.toMatch(/Gulika stays at the start|both were the same point|repeated Gulika|Until now/)
    // what it does say holds for this recipient
    expect(rationale).toContain('Gulika does not move')
    expect(calc.jaimini.upagraha.gulikaPoint === calc.jaimini.upagraha.mandiPoint).toBe(equalBefore)
    const after = adoptDefaultChanges(app, 0, [`calc.${KEY}`]).settings.calc
    expect(after.jaimini.upagraha.gulikaPoint).toBe(g) // Gulika does not move
    expect(after.jaimini.upagraha.mandiPoint).toBe('middle')
    expect(after.jaimini.upagraha.gulikaPoint === after.jaimini.upagraha.mandiPoint).toBe(equalAfter)
    // "With Gulika at the start …, Māndi no longer repeats Gulika": true exactly for the Gulika-start user
    if (g === 'start') expect([equalBefore, equalAfter]).toEqual([true, false])
    // "With Gulika at the middle …, adopting would put Māndi on Gulika": true exactly for the Gulika-middle user
    if (g === 'middle') expect(rationale).toContain("With Gulika at the middle, as in PVR's textbook, keep the current value: adopting would put Māndi on Gulika.")
  })
})

describe('presets (§9.3.3)', () => {
  it('the table', () => {
    expect(UPAGRAHA_PRESET_NAMES).toEqual(['jhora', 'pvrBook', 'bphsSynonym'])
    expect(UPAGRAHA_PRESETS).toEqual({
      jhora: { gulikaPoint: 'start', mandiPoint: 'middle' },
      pvrBook: { gulikaPoint: 'middle', mandiPoint: 'start' },
      bphsSynonym: { gulikaPoint: 'start', mandiPoint: 'start' },
    })
  })

  it.each(UPAGRAHA_PRESET_NAMES.map((n) => [n]))('applyUpagrahaPreset(%s) sets exactly the two keys, on a copy, and round-trips', (name: UpagrahaPreset) => {
    const base = mergeCalcSettings({ jaimini: { upagraha: { portionLordless: 'afterSaturn', kalaVelaPoint: 'start', gulikaPoint: 'end', mandiPoint: 'keralaGhatiTable' } } })
    const before = structuredClone(base)
    const out = applyUpagrahaPreset(base, name)
    expect(base).toEqual(before) // not mutated
    const expected: CalcSettings = structuredClone(base)
    expected.jaimini.upagraha.gulikaPoint = UPAGRAHA_PRESETS[name].gulikaPoint
    expected.jaimini.upagraha.mandiPoint = UPAGRAHA_PRESETS[name].mandiPoint
    expect(out).toEqual(expected)
    // portionLordless and kalaVelaPoint are separate choices (they never move Gulika or Māndi)
    expect(out.jaimini.upagraha.portionLordless).toBe('afterSaturn')
    expect(out.jaimini.upagraha.kalaVelaPoint).toBe('start')
    expect(upagrahaPresetOf(out)).toBe(name)
    expect(validateCalcSettings(out)).toEqual([])
  })

  it('upagrahaPresetOf: null ("Custom") for every pair that is not a preset; table and end are always Custom', () => {
    const G = ['start', 'middle', 'end'] as const
    const M = ['middle', 'start', 'end', 'keralaGhatiTable'] as const
    let named = 0
    for (const g of G) {
      for (const m of M) {
        const s = mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: g, mandiPoint: m } } })
        const want = UPAGRAHA_PRESET_NAMES.find((n) => UPAGRAHA_PRESETS[n].gulikaPoint === g && UPAGRAHA_PRESETS[n].mandiPoint === m) ?? null
        expect(upagrahaPresetOf(s), `${g}/${m}`).toBe(want)
        if (m === 'end' || m === 'keralaGhatiTable') expect(upagrahaPresetOf(s)).toBeNull()
        if (want !== null) named++
      }
    }
    expect(named).toBe(3)
  })
})

// The settings copy names its sources in full, in IAST (U8a brief item 1: “P. V. R. Narasimha Rao”, “Praśna Mārga”,
// “horā lagna”; no “PVR’s textbook §4.3”). §9.3.3 “Setting texts” still quotes the earlier wording; a spec update is
// requested. These pins follow the shipped copy.
describe('setting texts (settingsMeta, §9.3.3)', () => {
  const item = (key: string): SettingMeta & { options: SettingOption[] } => {
    const m = ITEMS.find((x) => x.technical.key === key)
    if (m === undefined || m.options === undefined) throw new Error(key)
    return { ...m, options: m.options }
  }

  it('Māndi: description, labels, and the default first', () => {
    const m = item(KEY)
    expect(m.help).toBe(
      'Where Māndi rises within Saturn’s part of the day or night. Sources differ: BPHS defines only Gulika (start of the part); P. V. R. Narasimha Rao’s textbook puts Māndi at the start and Gulika at the middle; Jagannātha Horā, per secondary sources, puts Gulika at the start and Māndi at the middle; Phaladīpikā and Praśna Mārga give a weekday table of ghaṭikās that falls inside Saturn’s part.',
    )
    expect(m.options.map((o) => [o.value, o.label])).toEqual([
      ['middle', 'Middle of Saturn’s part (Jagannātha Horā convention, per secondary sources)'],
      ['start', 'Start of Saturn’s part (Narasimha Rao)'],
      ['end', 'End of Saturn’s part (no source located)'],
      ['keralaGhatiTable', 'Kerala ghaṭikā table (Phaladīpikā, Praśna Mārga)'],
    ])
    expect(m.options[0]?.value).toBe(DEFAULTS.jaimini.upagraha.mandiPoint)
    expect(m.cite).toBe('jaimini-misc §9.3')
    expect(m.unverified).toBeUndefined() // only the value 'end' is unsourced; it says so in its label
    // §15 item 1: the JHora attribution is secondary, and the sources disagree (§9.3.2): one entry per position
    expect(m.disputed?.sources).toEqual([
      'Middle: Jagannātha Horā convention, per secondary sources (PyJHora; the jagannathahora.com Māndi calculator; in a 2009 forum reply P. V. R. Narasimha Rao leaves start or middle open)',
      'Start: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 4.3',
      'One point with Gulika, at the start of Saturn’s part: BPHS 3.70, which defines Gulika only',
      'Kerala ghaṭikā table: Phaladīpikā 25.2; Praśna Mārga ch. 5, B. V. Raman’s notes',
    ])
  })

  it('Gulika: labels and the disputed sources', () => {
    const m = item('jaimini.upagraha.gulikaPoint')
    expect(m.options.map((o) => [o.value, o.label])).toEqual([
      ['start', 'Start of Saturn’s part (BPHS 3.70)'],
      ['middle', 'Middle of Saturn’s part (Narasimha Rao)'],
      ['end', 'End of Saturn’s part (Praśna Mārga, Raman’s notes)'],
    ])
    expect(m.options[0]?.value).toBe(DEFAULTS.jaimini.upagraha.gulikaPoint)
    expect(m.disputed?.sources).toEqual([
      'Start: BPHS 3.70; also Jagannātha Horā output printed in a 2023 Saptarishis Astrology study of Māndi',
      'Middle: P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 4.3',
      'End: Praśna Mārga ch. 5, B. V. Raman’s notes',
    ])
  })

  it('Kāla, Mṛtyu, Ardhaprahara, Yamaghaṇṭaka: labelled options, help, spec cite; end flagged as unsourced', () => {
    const m = item('jaimini.upagraha.kalaVelaPoint')
    expect(m.options.map((o) => [o.value, o.label])).toEqual([
      ['middle', 'Middle of the lord’s part (Narasimha Rao, section 4.3)'],
      ['start', 'Start of the lord’s part (Narasimha Rao, footnote 9)'],
      ['end', 'End of the lord’s part (no source located)'],
    ])
    expect(m.options[0]?.value).toBe(DEFAULTS.jaimini.upagraha.kalaVelaPoint)
    expect(m.help).toBe(
      'Where Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka rise within the parts of their lords (the Sun, Mars, Mercury and Jupiter) of the day or night. Gulika and Māndi have their own settings.',
    )
    expect(m.cite).toBe('PVR §4.3; jaimini-misc §9.3')
  })

  it('Varṇada: plain help for both keys (no internal references), the final count DISPUTED', () => {
    const add = item('jaimini.varnada.addSubBy')
    const fin = item('jaimini.varnada.finalCountBy')
    // Wave 2A close (2026-12-09): Lagna and Horā Lagna are names, written in title case as the screens write them
    expect(add.help).toBe(
      'Whether the counts to the Lagna and to the Horā Lagna are added or subtracted. Sign parity adds them when both signs are odd or both even, and subtracts otherwise. The counts themselves are always odd, so count parity always adds.',
    )
    expect(add.options.map((o) => [o.value, o.label])).toEqual([
      ['signParity', 'Sign parity'],
      ['countParity', 'Count parity (always adds)'],
    ])
    expect(fin.help).toBe(
      'Which parity sets the direction of the last count: the Lagna’s (from Aries for an odd Lagna, back from Pisces for an even one) or the result’s. Read literally, result parity always gives an odd sign.',
    )
    expect(fin.disputed?.sources.length).toBe(2)
  })

  it('every jaimini text a user reads: non-empty help, human option labels, typographic quotes, no review or plan references', () => {
    for (const m of ITEMS) {
      const k = m.technical.key
      expect(m.help.trim().length, k).toBeGreaterThan(0)
      for (const o of m.options ?? []) expect(o.label, k).not.toBe(String(o.value)) // never the raw id
      for (const t of [m.label, m.help, ...(m.disputed?.sources ?? []), ...(m.options ?? []).map((o) => o.label)]) {
        expect(t, k).not.toMatch(/['"]/)
        expect(t, k).not.toMatch(/\bReview\b|\bplan\b|\bPF\b|\bchange \d/)
      }
    }
  })
})
