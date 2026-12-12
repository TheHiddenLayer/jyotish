/**
 * IR-BT's external vectors (test/fixtures/external/IR-BT.json; docs/spec/redesign/IR-BT.md §10) and the row format its
 * tests compare in. None of the fixture's expected values was produced by this repository's code.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ChartInput, SensitivityChange } from '@shared/types'

export type Rec = Record<string, unknown>

export interface IrbtVector {
  id: string
  provenance: 'published' | 'text' | 'derived'
  input?: ChartInput
  settings?: Record<string, unknown>
  expected?: Rec
  [field: string]: unknown
}

const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-BT.json'), 'utf8')) as { package: string; vectors: IrbtVector[] }

/** Every vector id of the fixture that starts with `prefix`. */
export function irbtIds(prefix: string): string[] {
  return FIXTURE.vectors.map((v) => v.id).filter((id) => id.startsWith(prefix))
}

/** The vector `id`; `tested` records that a test read it. */
export function irbtVector(id: string, tested: Set<string>): IrbtVector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-BT.json has no vector ${id}`)
  tested.add(id)
  return v
}

/** A wall reading (UTC-encoded ms) as the fixture prints it: ISO to the ms, without a zone. */
export function isoWall(ms: number | null): string | null {
  return ms === null ? null : new Date(ms).toISOString().slice(0, 23)
}

/** A change as the fixture writes it: `[atMs, from, to, fromName, toName]`, and the wall reading when `withWall`. */
export function changeRow(c: SensitivityChange, withWall: boolean): unknown[] {
  const row: unknown[] = [c.atMs, c.from, c.to, c.part?.fromName ?? null, c.part?.toName ?? null]
  if (withWall) row.push(isoWall(c.wallMs))
  return row
}

/** The fixture's rows of changes, each compared with or without its wall reading as the row itself has one. */
export function changeRows(changes: readonly SensitivityChange[], expected: readonly unknown[][]): unknown[][] {
  return changes.map((c, i) => changeRow(c, (expected[i]?.length ?? 5) === 6))
}
