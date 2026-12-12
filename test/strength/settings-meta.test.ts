/**
 * strength §B11.1 is normative for `settingsMeta/strength.ts`: each paragraph gives a key's label, cite, help, options
 * (DEFAULT first, with notes), DISPUTED sources and `unverified` flag, to be used verbatim. Every paragraph is checked
 * here against the catalogue item of its key, except the one marked advisory: that key's meta lives in another unit's
 * file (`settingsMeta/yuddha.ts`), which is authoritative for it.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { SettingMeta, SettingOption } from '../../src/renderer/src/model/settingsMeta/meta'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/strength'
import { ITEMS as YUDDHA_ITEMS } from '../../src/renderer/src/model/settingsMeta/yuddha'

interface Paragraph {
  key: string
  advisory: boolean
  label: string | undefined
  cite: string | undefined
  unverified: boolean
  help: string
  options: SettingOption[]
  sources: string[]
}

const SPEC = readFileSync(resolve('docs/spec/strength.md'), 'utf8')
const START = SPEC.indexOf('### B11.1 ')
const SECTION = SPEC.slice(START, SPEC.indexOf('## B12. ', START))

/** The §B11.1 paragraphs: each starts with a bold `key` line and runs to the next one. */
function paragraphs(): Paragraph[] {
  return SECTION.split(/\n(?=\*\*`)/)
    .slice(1)
    .map((block) => {
      const head = block.split('\n')[0] ?? ''
      const key = /^\*\*`([^`]+)`\*\*/.exec(head)?.[1]
      if (key === undefined) throw new Error(`no key in: ${head}`)
      return {
        key,
        advisory: head.includes('(**advisory**)'),
        label: /\blabel "([^"]+)"/.exec(head)?.[1],
        cite: /\bcite `([^`]+)`/.exec(head)?.[1],
        unverified: head.includes('`unverified: true`'),
        help: /^- Help: "(.*)"$/m.exec(block)?.[1] ?? '',
        options: [...block.matchAll(/^ {2}- `([^`]+)`: "([^"]+)"(?:, with note "([^"]+)")?\.$/gm)].map((m) => ({
          value: m[1] ?? '',
          label: m[2] ?? '',
          ...(m[3] === undefined ? {} : { note: m[3] }),
        })),
        sources: [...block.matchAll(/^ {2}\d+\. "(.*)"$/gm)].map((m) => m[1] ?? ''),
      }
    })
}

const PARAS = paragraphs()
const itemOf = (key: string): SettingMeta | undefined => ITEMS.find((i) => i.technical.key === key)

describe('strength §B11.1 settings help text against settingsMeta/strength.ts', () => {
  it('the section parses: ten paragraphs, one of them advisory (strength.shadbala.yuddha.method)', () => {
    expect(PARAS.map((p) => p.key)).toEqual([
      'strength.shadbala.paksha.moonMode',
      'strength.shadbala.sunMoonCheshta',
      'strength.common.mercuryRule',
      'strength.common.mercuryTieRule',
      'strength.common.nodesCountForMercury',
      'strength.shadbala.hora.mode',
      'strength.shadbala.drik.jupiterMercuryFull',
      'strength.shadbala.required',
      'strength.ishtaKashta.method',
      'strength.shadbala.yuddha.method',
    ])
    // what each paragraph gives (option and source counts), so that no check below passes on an empty parse
    expect(PARAS.map((p) => [p.options.length, p.sources.length, p.help === '' ? 0 : 1])).toEqual([
      [3, 3, 1],
      [2, 0, 1],
      [2, 2, 1],
      [3, 0, 1],
      [0, 0, 1],
      [2, 0, 1],
      [0, 2, 1],
      [2, 0, 1],
      [2, 0, 1],
      [2, 0, 1],
    ])
    expect(PARAS.filter((p) => p.advisory).map((p) => p.key)).toEqual(['strength.shadbala.yuddha.method'])
    // the advisory key is not this file's: its meta lives in the yuddha unit
    expect(itemOf('strength.shadbala.yuddha.method')).toBeUndefined()
    expect(YUDDHA_ITEMS.some((i) => i.technical.key === 'strength.shadbala.yuddha.method')).toBe(true)
  })

  it.each(PARAS.filter((p) => !p.advisory).map((p) => [p.key, p] as const))('%s: label, cite, help, options, DISPUTED sources and flags verbatim', (key, p) => {
    const item = itemOf(key)
    expect(item, key).toBeDefined()
    expect(p.label).toBeDefined()
    expect(p.cite).toBeDefined()
    expect(item?.label).toBe(p.label)
    expect(item?.cite).toBe(p.cite)
    expect(item?.help).toBe(p.help)
    if (p.options.length > 0) expect(item?.options).toEqual(p.options)
    if (p.sources.length > 0) expect(item?.disputed?.sources).toEqual(p.sources)
    else expect(item?.disputed).toBeUndefined()
    expect(item?.unverified === true).toBe(p.unverified)
  })

  it('strength §B6: the Dṛk weights are DISPUTED, with the verse on one side and the printed quarter-everything sources on the other', () => {
    const p = PARAS.find((x) => x.key === 'strength.shadbala.drik.jupiterMercuryFull')
    expect(p?.help).not.toBe('')
    const [full, quarter] = p?.sources ?? []
    expect(full).toMatch(/^Jupiter and Mercury in full: BPHS 27\.19\b/)
    // Raman §120 ("one-fourth of the Drishti Pinda", Ex. 55) and AIFAS-SB p. 41 ("1/4th of Drishti Pinda", Table XXXI)
    expect(quarter).toMatch(/^Every aspect at a quarter: B\. V\. Raman, Graha and Bhava Balas, section 120 and Ex\. 55\b/)
    expect(quarter).toContain('the AIFAS Text Book on Shadbala, p. 41 and Table XXXI')
  })
})

describe('strength DISPUTED settings: one list everywhere (E7b fix round 4)', () => {
  // Each key's defining section says DISPUTED: B0.3 (Mercury settings: `majority` vs `anyMalefic`), B0.4 ("DISPUTED
  // (review): verse model vs notes model"), B3.2 (`moonMode`), B3.4 (the ahargana count), B6 (the Dṛk weights:
  // BPHS 27.19 against Raman §120 with Ex. 55 and AIFAS-SB p. 41 with Table XXXI).
  const WANT: Record<string, string> = {
    'strength.common.mercuryRule': 'B0.3',
    'strength.drishti.specialModel': 'B0.4',
    'strength.shadbala.paksha.moonMode': 'B3.2',
    'strength.shadbala.abdaMasa.aharganaCount': 'B3.4',
    'strength.shadbala.drik.jupiterMercuryFull': 'B6',
  }
  const KEYS = Object.keys(WANT).sort()
  /** The text of spec section `id` (e.g. "B0.3"), from its heading to the next ##/### heading. */
  const sectionText = (id: string): string => {
    const lines = SPEC.split('\n')
    const start = lines.findIndex((l) => new RegExp(`^#{2,3} ${id.replace('.', '\\.')}[. ]`).test(l))
    if (start < 0) throw new Error(`no section ${id}`)
    const rel = lines.slice(start + 1).findIndex((l) => /^#{2,3} /.test(l))
    return lines.slice(start, rel < 0 ? undefined : start + 1 + rel).join('\n')
  }

  it('each key is DISPUTED in its defining section', () => {
    for (const [key, id] of Object.entries(WANT)) {
      const text = sectionText(id)
      expect(text, `${id} names ${key}`).toContain(key)
      expect(text, `${id} says DISPUTED`).toMatch(/\bDISPUTED\b/)
    }
  })

  it('settingsMeta/strength.ts gives DISPUTED sources for exactly these keys', () => {
    expect(ITEMS.filter((i) => i.disputed !== undefined).map((i) => i.technical.key).sort()).toEqual(KEYS)
    for (const i of ITEMS) if (i.disputed !== undefined) expect(i.disputed.sources.length, i.technical.key).toBeGreaterThanOrEqual(2)
  })

  it('the §B11 key table marks exactly these keys DISPUTED', () => {
    const start = SPEC.indexOf('## B11. Settings')
    const rows = SPEC.slice(start, SPEC.indexOf('### B11.1 ', start))
      .split('\n')
      .filter((l) => l.startsWith('| `strength.'))
    expect(rows.length).toBeGreaterThan(30)
    const marked = rows.filter((l) => /\(DISPUTED\b/.test(l)).map((l) => /^\| `([^`]+)`/.exec(l)?.[1])
    expect(marked.sort()).toEqual(KEYS)
    // and each marked row names its section, apart from the two rows that predate the convention
    for (const l of rows.filter((x) => /\(DISPUTED, B/.test(x))) {
      const key = /^\| `([^`]+)`/.exec(l)?.[1] ?? ''
      expect(l, key).toContain(`(DISPUTED, ${WANT[key]})`)
    }
  })

  it('the DEFAULTS of src/shared/settings/strength.ts carry `// DISPUTED` on exactly these keys, one key per marked line', () => {
    const src = readFileSync(resolve('src/shared/settings/strength.ts'), 'utf8')
    const defaults = src.slice(src.indexOf('export const DEFAULTS'), src.indexOf('export const SCHEMA'))
    const marked = defaults
      .split('\n')
      .filter((l) => l.includes('// DISPUTED'))
      .map((l) => {
        const code = l.slice(0, l.indexOf('//'))
        const leaves = [...code.matchAll(/(\w+): (?!\{)/g)].map((m) => m[1])
        expect(leaves.length, l).toBe(1)
        return leaves[0]
      })
    expect(marked.sort()).toEqual(KEYS.map((k) => k.split('.').pop()).sort())
  })

  it('§C.7a lists every one of them by section', () => {
    const line = SPEC.split('\n').find((l) => l.startsWith('7a. DISPUTED:')) ?? ''
    expect(line).not.toBe('')
    for (const id of Object.values(WANT)) expect(line, id).toContain(`(${id})`)
    expect(line).toContain('`majority` vs `anyMalefic` (B0.3)')
    expect(line).toContain('the Drik weights')
  })
})
