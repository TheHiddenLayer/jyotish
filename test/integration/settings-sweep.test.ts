/**
 * Every non-default value of every enum / boolean calculation setting (settings.ts schema, all specs' settings
 * tables) is run through the whole-chart composition. Each must either compute, or fail with a coded engine error
 * (never a raw TypeError / RangeError from a module boundary). Reserved / unspecified options are expected to produce
 * error-severity warnings, not exceptions.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris } from '@engine/index'
import { CALC_SETTINGS_SCHEMA } from '@engine/settings'

initEphemeris(resolve('resources/ephe'))

const INPUT: ChartInput = {
  name: 'sweep',
  dateTime: { year: 1984, month: 7, day: 9, hour: 21, minute: 15, second: 0 },
  place: { name: 'Pune', lat: 18.5204, lon: 73.8567, elevation: 560, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

type Node = { kind: string; children?: Record<string, Node>; values?: readonly unknown[] }

/** [path, value] for every enum value other than the default and the negation of every boolean. */
function variants(node: Node, path: string[], base: unknown): [string[], unknown][] {
  if (node.kind === 'group' && node.children) {
    return Object.entries(node.children).flatMap(([k, c]) => variants(c, [...path, k], (base as Record<string, unknown>)[k]))
  }
  if (node.kind === 'enum') return (node.values ?? []).filter((v) => v !== base).map((v) => [path, v])
  if (node.kind === 'boolean') return [[path, !base]]
  return []
}

function withValue(path: string[], value: unknown): CalcSettings {
  const s = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, unknown>
  let o = s
  for (const k of path.slice(0, -1)) o = o[k] as Record<string, unknown>
  o[path[path.length - 1] as string] = value
  return s as unknown as CalcSettings
}

const CODED = new Set(['EPHEMERIS_FILE', 'EPHEMERIS_ERROR', 'DATE_OUT_OF_RANGE', 'INVALID_INPUT', 'INVALID_SETTINGS', 'TIME_UNRESOLVED', 'INTERNAL'])
const ALL = variants(CALC_SETTINGS_SCHEMA as Node, [], DEFAULT_CALC_SETTINGS)

describe('settings sweep through computeChart', () => {
  it('enumerates the schema', () => {
    expect(ALL.length).toBeGreaterThan(50)
  })
  for (const [path, value] of ALL) {
    it(`${path.join('.')} = ${JSON.stringify(value)}`, () => {
      const s = withValue(path, value)
      try {
        const c = computeChart(INPUT, s)
        expect(c.bodies.Mo.lon).toBeGreaterThanOrEqual(0)
        expect(() => structuredClone(c)).not.toThrow()
      } catch (e) {
        const code = (e as { code?: unknown }).code
        expect(CODED.has(String(code)), `uncoded ${(e as Error).name}: ${(e as Error).message}`).toBe(true)
      }
    })
  }
})
