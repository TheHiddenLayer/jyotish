/**
 * `display.wheel.direction = 'auto'` (docs/spec/redesign/IC.md §15.2, ruling I2): the new default follows the chart
 * style. It is a D21 default change declared at epoch 1: an epoch-0 file on 'anticlockwise' is asked once, a stored
 * value is never rewritten, a fresh install gets 'auto'. Settings and the changed-defaults notice name it in words, and
 * every renderer read of the setting goes through `resolveDirection`.
 */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { CURRENT_DEFAULTS_EPOCH, DEFAULT_CHANGES } from '@shared/settings'
import { DEFAULT_CHANGES as DISPLAY_DEFAULT_CHANGES } from '../../src/shared/settings/display'
import { defaultAppSettings, SettingsStore } from '../../src/main/storage'
import { resolveDirection } from '../../src/renderer/src/instruments/kit/frames'
import { DISPLAY_SETTING_CATALOGUE } from '../../src/renderer/src/model/settingsMeta'
import { changeSentence, proseText, technicalText } from '../../src/renderer/src/shell/defaultsText'

const ID = 'display.wheel.direction'
const FIXTURE_DIR = resolve('test/fixtures')
const epoch0 = (name: string): { display: { wheel: { direction: string } } } & Record<string, unknown> =>
  JSON.parse(readFileSync(join(FIXTURE_DIR, `settings-epoch0-${name}.json`), 'utf8'))

function storeWith(content: unknown): { st: SettingsStore; warnings: string[] } {
  const file = join(mkdtempSync(join(tmpdir(), 'jy-wheel-')), 'settings.json')
  writeFileSync(file, JSON.stringify(content, null, 2))
  const warnings: string[] = []
  return { st: new SettingsStore(file, { warn: (m) => warnings.push(m), now: () => new Date(Date.UTC(2026, 0, 1)) }), warnings }
}
/** Store warnings other than informational migration notes (D37). */
const problems = (warnings: string[]): string[] => warnings.filter((w) => !w.startsWith('settings file migrated (no value lost)'))

/** A current-epoch settings file: the defaults with `display.wheel.direction` set to `direction`. */
function currentFile(direction: unknown): unknown {
  const { calc, display } = defaultAppSettings()
  return { schemaVersion: 1, defaultsEpoch: CURRENT_DEFAULTS_EPOCH, calc, display: { ...display, wheel: { ...display.wheel, direction } } }
}
const pendingIds = async (st: SettingsStore): Promise<string[]> => (await st.pendingDefaultChanges()).map((p) => p.id)

describe("display.wheel.direction = 'auto' (IC §15.2)", () => {
  it("the default is 'auto', and each of the three values loads with 0 issues", async () => {
    expect(DEFAULT_DISPLAY_SETTINGS.wheel.direction).toBe('auto')
    for (const d of ['auto', 'anticlockwise', 'clockwise'] as const) {
      const { st, warnings } = storeWith(currentFile(d))
      expect((await st.get()).display.wheel.direction, d).toBe(d)
      expect(problems(warnings), d).toEqual([])
    }
  })

  it("'Auto' is an issue, and the default is used", async () => {
    const { st, warnings } = storeWith(currentFile('Auto'))
    expect((await st.get()).display.wheel.direction).toBe('auto')
    expect(problems(warnings)).toHaveLength(1)
    expect(problems(warnings)[0]).toContain('display.wheel.direction')
  })

  it('is the display unit’s one D21 default change, at epoch 1, in the shared registry', () => {
    const change = {
      key: 'wheel.direction',
      from: 'anticlockwise',
      to: 'auto',
      epoch: 1,
      rationale:
        'The nakṣatra wheel now turns the way your chart style reads: clockwise beside South Indian charts, anticlockwise beside North and East Indian charts. Your wheel stays anticlockwise until you adopt this.',
      source:
        'display §3 (wheel.direction); P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 1.3.4, Figure 1 "Indian Chart Styles"',
    }
    expect(DISPLAY_DEFAULT_CHANGES).toEqual([change])
    expect(DEFAULT_CHANGES.filter((c) => c.scope === 'display')).toEqual([{ ...change, scope: 'display' }])
    expect(CURRENT_DEFAULTS_EPOCH).toBe(1)
  })

  it.each(['defaults', 'custom', 'theme'])("the epoch-0 file %s ('anticlockwise') has the change pending; adopting gives 'auto'", async (name) => {
    const raw = epoch0(name)
    expect(raw.display.wheel.direction).toBe('anticlockwise')
    const { st, warnings } = storeWith(raw)
    expect((await st.get()).display.wheel.direction).toBe('anticlockwise') // never rewritten
    expect(problems(warnings)).toEqual([])
    const pending = (await st.pendingDefaultChanges()).find((p) => p.id === ID)
    expect(pending).toMatchObject({ scope: 'display', key: 'wheel.direction', from: 'anticlockwise', to: 'auto' })
    expect((await st.acceptDefaultChanges([ID])).display.wheel.direction).toBe('auto')
    expect(await pendingIds(st)).not.toContain(ID)
  })

  it("Keep current keeps 'anticlockwise' and asks no more", async () => {
    const { st } = storeWith(epoch0('defaults'))
    expect((await st.dismissDefaultChanges()).display.wheel.direction).toBe('anticlockwise')
    expect(await pendingIds(st)).not.toContain(ID)
  })

  it("an epoch-0 file on 'clockwise' is not offered the change", async () => {
    const raw = epoch0('defaults')
    raw.display.wheel.direction = 'clockwise'
    const { st } = storeWith(raw)
    expect(await pendingIds(st)).not.toContain(ID)
    expect((await st.get()).display.wheel.direction).toBe('clockwise')
  })

  it("a fresh install gets 'auto' and has nothing pending", async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'jy-wheel-')), 'settings.json')
    const st = new SettingsStore(file)
    expect((await st.get()).display.wheel.direction).toBe('auto')
    expect(await st.pendingDefaultChanges()).toEqual([])
  })
})

describe('resolveDirection: the one reading of the setting (IC §15.2, IK §2)', () => {
  it("'auto' follows the chart style: South clockwise, North and East anticlockwise", () => {
    expect(resolveDirection('south', 'auto')).toBe('clockwise')
    expect(resolveDirection('north', 'auto')).toBe('anticlockwise')
    expect(resolveDirection('east', 'auto')).toBe('anticlockwise')
  })

  it('an explicit direction wins in every style', () => {
    for (const style of ['south', 'north', 'east'] as const)
      for (const d of ['anticlockwise', 'clockwise'] as const) expect(resolveDirection(style, d), `${style} ${d}`).toBe(d)
  })

  it('every read of display.wheel.direction in the renderer is the second argument of resolveDirection', () => {
    const root = resolve('src/renderer/src')
    const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f))
    const reads: string[] = []
    const bad: string[] = []
    for (const f of files) {
      const src = readFileSync(join(root, f), 'utf8')
      for (const m of src.matchAll(/\.wheel\.direction\b/g)) {
        const line = src.slice(src.lastIndexOf('\n', m.index) + 1, src.indexOf('\n', m.index))
        const at = `${relative(resolve('.'), join(root, f))}: ${line.trim()}`
        reads.push(at)
        if (!/resolveDirection\(\s*[\w.]+\.chartStyle,\s*[\w.]+\.wheel\.direction\s*\)/.test(line)) bad.push(at)
      }
    }
    expect(reads.length).toBeGreaterThan(0) // the nakṣatra wheel reads it
    expect(bad).toEqual([])
  })
})

describe('the words for it (Settings and the changed-defaults notice)', () => {
  const meta = DISPLAY_SETTING_CATALOGUE.flatMap((g) => g.items).find((m) => m.technical.key === 'wheel.direction')

  it("Settings offers 'auto' first, as Follow the chart style", () => {
    expect(meta?.options?.map((o) => [o.value, o.label])).toEqual([
      ['auto', 'Follow the chart style'],
      ['anticlockwise', 'Anticlockwise'],
      ['clockwise', 'Clockwise'],
    ])
  })

  it('the notice reads the change in words and names the published source in full', () => {
    const c = DEFAULT_CHANGES.find((x) => x.scope === 'display' && x.key === 'wheel.direction')
    if (c === undefined) throw new Error('no wheel.direction default change')
    expect(changeSentence(c)).toEqual({ label: 'Nakṣatra wheel direction', rest: '“Anticlockwise” becomes “Follow the chart style”.' })
    const why = proseText(c.rationale, { date: 'iso', numerals: 'latin' })
    expect(why).toEqual({ text: c.rationale, cites: [] })
    expect(technicalText(c.source, why.cites)).toBe(
      'P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 1.3.4, Figure 1 “Indian Chart Styles”',
    )
  })

  it('the help names the rule the default follows', () => {
    expect(meta?.help).toBe(
      'The direction the signs run around the wheel. Following the chart style, it turns clockwise beside South Indian charts and anticlockwise beside North and East Indian charts.',
    )
  })
})
