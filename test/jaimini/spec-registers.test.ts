// spec jaimini-misc §0.3 (settings summary) and §15 (UNVERIFIED and DISPUTED register) against the shipped settings
// and the spec's own §11.3.9 decisions. The expected keys, values and labels are read from the spec text; the shipped
// schema and defaults are what is checked.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CALC_SETTINGS_SCHEMA, DEFAULT_CALC_SETTINGS, getAt, schemaAt, schemaLeafPaths } from '@shared/settings'

const SPEC = readFileSync(resolve('docs/spec/jaimini-misc.md'), 'utf8')

function section(start: string, end: string): string {
  const a = SPEC.indexOf(start)
  const b = SPEC.indexOf(end, a + 1)
  if (a < 0 || b < 0) throw new Error(`spec section ${start} not found`)
  return SPEC.slice(a, b)
}

/** §0.3 rows: first backticked token of the key cell -> backticked values before the first parenthesis. */
function summaryRows(): Map<string, string[]> {
  const rows = new Map<string, string[]>()
  for (const line of section('### 0.3 Settings introduced by this spec', '\n## 1. ').split('\n')) {
    if (!line.startsWith('| `')) continue
    const cells = line.split(/(?<!\\)\|/).map((c) => c.trim())
    const key = /`([^`]+)`/.exec(cells[1] ?? '')?.[1]
    const valuesCell = (cells[2] ?? '').split(' (')[0] ?? ''
    if (key !== undefined) rows.set(key, [...valuesCell.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? ''))
  }
  return rows
}

describe('jaimini-misc §0.3: every jaimini setting is summarised with its values, default first', () => {
  const leaves = schemaLeafPaths(CALC_SETTINGS_SCHEMA).filter((p) => p.startsWith('jaimini.'))
  const rows = summaryRows()

  it('the summary has a row for each jaimini leaf, the Dīptādi scheme included (E7c request)', () => {
    expect(leaves).toContain('jaimini.avastha.deeptadiScheme')
    expect(leaves.filter((p) => !rows.has(p.slice('jaimini.'.length)))).toEqual([])
    expect(rows.get('avastha.deeptadiScheme')).toEqual(['bphs45', 'phaladeepika3'])
  })

  it('each row lists the schema values in order, and its first value is the shipped default', () => {
    for (const p of leaves) {
      const spec = rows.get(p.slice('jaimini.'.length)) ?? []
      const node = schemaAt(CALC_SETTINGS_SCHEMA, p) as { kind: string; values?: readonly string[] }
      expect(node.kind, p).toBe('enum')
      expect(spec, p).toEqual([...(node.values ?? [])])
      expect(getAt(DEFAULT_CALC_SETTINGS, p), p).toBe(spec[0])
    }
  })
})

describe('jaimini-misc §15: the Dīptādi readings are registered with their §11.3.9 labels (E7c request)', () => {
  const s15 = section('## 15. UNVERIFIED items', '\n## 16. ')
  const s1139 = section('#### 11.3.9 Readings where sources disagree', '#### 11.3.10')
  /** The label §11.3.9 gives question q in its bold heading. */
  const label = (q: string): string => {
    const m = new RegExp(`^- \\*\\*${q} [^\\n]*?: (DISPUTED|UNVERIFIED)`, 'm').exec(s1139)
    if (m?.[1] === undefined) throw new Error(`§11.3.9 ${q} has no label`)
    return m[1]
  }

  it('items 17–20 point to Q3, Q5, Q6 and Q11 with the label §11.3.9 gives each', () => {
    const items = new Map<number, string>()
    for (const m of s15.matchAll(/^(\d+)\. ([\s\S]*?)(?=^\d+\. |$(?![\s\S]))/gm)) items.set(Number(m[1]), (m[2] ?? '').replace(/\s+/g, ' '))
    const expected: readonly [number, string][] = [
      [17, 'Q3'],
      [18, 'Q5'],
      [19, 'Q6'],
      [20, 'Q11'],
    ]
    expect(expected.map(([, q]) => label(q))).toEqual(['DISPUTED', 'DISPUTED', 'UNVERIFIED', 'DISPUTED'])
    for (const [n, q] of expected) {
      expect(items.get(n), `§15 item ${n}`).toContain(`(${label(q)}, §11.3.9 ${q})`)
    }
    // §0.3's row points to the same items.
    expect(section('### 0.3 Settings introduced by this spec', '\n## 1. ')).toContain('§11.3.9; §15 items 17–20')
  })
})
