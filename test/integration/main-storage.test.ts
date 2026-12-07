/** Chart files and settings persistence (src/main/storage.ts) in a temp directory. */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { SaveChartRequest } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@engine/settings'
import { ChartStore, SettingsStore } from '../../src/main/storage'

const REQ: SaveChartRequest = {
  input: {
    name: 'Test',
    dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
    place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  },
  resolved: { zone: 'Asia/Kolkata', offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2026a', jdUt: 2448025.7, jdTt: 2448025.70066, deltaTSeconds: 57, jdConversion: 'utcToJd' },
  settings: DEFAULT_CALC_SETTINGS,
}
const code = async (p: Promise<unknown>): Promise<string | undefined> => p.then(() => undefined, (e: { code?: string }) => e.code)

function store(dir = mkdtempSync(join(tmpdir(), 'jy-charts-'))): { s: ChartStore; dir: string; removed: string[]; warnings: string[] } {
  const removed: string[] = []
  const warnings: string[] = []
  let t = Date.UTC(2026, 0, 1)
  const s = new ChartStore(dir, {
    appVersion: '9.9.9',
    remove: async (p) => {
      removed.push(p)
      await rm(p)
    },
    now: () => new Date((t += 1000)),
    warn: (m) => warnings.push(m),
  })
  return { s, dir, removed, warnings }
}

describe('ChartStore', () => {
  it('save → versioned JSON file named by id; load returns it', async () => {
    const { s, dir } = store()
    const f = await s.save(REQ)
    expect(f.schemaVersion).toBe(1)
    expect(f.app).toEqual({ name: 'jyotish', version: '9.9.9' })
    const onDisk = JSON.parse(readFileSync(join(dir, `${f.id}.json`), 'utf8'))
    expect(onDisk).toEqual(f)
    expect(await s.load(f.id)).toEqual(f)
    expect(readdirSync(dir).filter((n) => n.endsWith('.tmp'))).toEqual([]) // atomic write leaves no temp file
  })
  it('overwrite keeps id and createdAt, updates modifiedAt; unknown id → NOT_FOUND', async () => {
    const { s } = store()
    const a = await s.save(REQ)
    const b = await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: 'Renamed' } })
    expect(b.id).toBe(a.id)
    expect(b.createdAtIso).toBe(a.createdAtIso)
    expect(b.modifiedAtIso > a.modifiedAtIso).toBe(true)
    expect(await code(s.save({ ...REQ, id: '3f2b8c1e-9a4d-4c2e-8f1a-0b2c3d4e5f60' }))).toBe('NOT_FOUND')
  })
  it('list: newest first, skips (and reports) corrupt files', async () => {
    const { s, dir, warnings } = store()
    const a = await s.save(REQ)
    const b = await s.save({ ...REQ, input: { ...REQ.input, name: 'Second' } })
    writeFileSync(join(dir, '3f2b8c1e-9a4d-4c2e-8f1a-0b2c3d4e5f60.json'), '{ not json')
    writeFileSync(join(dir, 'notes.txt'), 'ignored')
    const list = await s.list()
    expect(list.map((x) => x.id)).toEqual([b.id, a.id])
    expect(list[1]).toEqual({ id: a.id, name: 'Test', wallTime: '1990-05-14 10:30:00', placeName: 'Ujjain', modifiedAtIso: a.modifiedAtIso })
    expect(warnings).toHaveLength(1)
  })
  it('list of a missing directory is empty', async () => {
    expect(await new ChartStore(join(tmpdir(), 'jy-does-not-exist-xyz'), { appVersion: '1', remove: async () => undefined }).list()).toEqual([])
  })
  it('rejects files with another schemaVersion or a mismatched id', async () => {
    const { s, dir } = store()
    const f = await s.save(REQ)
    const p = join(dir, `${f.id}.json`)
    writeFileSync(p, JSON.stringify({ ...f, schemaVersion: 2 }))
    expect(await code(s.load(f.id))).toBe('INVALID_INPUT')
    writeFileSync(p, JSON.stringify({ ...f, id: '3f2b8c1e-9a4d-4c2e-8f1a-0b2c3d4e5f60' }))
    expect(await code(s.load(f.id))).toBe('INVALID_INPUT')
  })
  it('delete goes through the injected remover; unknown id → NOT_FOUND', async () => {
    const { s, removed } = store()
    const f = await s.save(REQ)
    await s.delete(f.id)
    expect(removed).toHaveLength(1)
    expect(await s.list()).toEqual([])
    expect(await code(s.delete(f.id))).toBe('NOT_FOUND')
  })
})

describe('SettingsStore', () => {
  it('defaults when absent; save merges and persists with schemaVersion', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'jy-set-'))
    const file = join(dir, 'settings.json')
    const s = new SettingsStore(file)
    expect(await s.get()).toEqual({ calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS })
    const next = await s.save({ calc: { core: { nodes: { type: 'true' } } }, display: { chartStyle: 'north' } })
    expect(next.calc.core.nodes.type).toBe('true')
    expect(next.display.chartStyle).toBe('north')
    const disk = JSON.parse(readFileSync(file, 'utf8'))
    expect(disk.schemaVersion).toBe(1)
    expect(await new SettingsStore(file).get()).toEqual(next)
  })
  it('invalid patch → INVALID_SETTINGS, nothing persisted', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'jy-set-'))
    const s = new SettingsStore(join(dir, 'settings.json'))
    expect(await code(s.save({ calc: { core: { nodes: { type: 'wobbly' } } } as never }))).toBe('INVALID_SETTINGS')
    expect(await code(s.save({ calc: { nope: 1 } as never }))).toBe('INVALID_SETTINGS')
    expect(readdirSync(dir)).toEqual([])
  })
  it('a settings file from another version is upgraded with a warning and a backup copy, never patched silently', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'jy-set-'))
    const file = join(dir, 'settings.json')
    writeFileSync(file, JSON.stringify({ schemaVersion: 1, calc: { ...DEFAULT_CALC_SETTINGS, bogus: 1 }, display: DEFAULT_DISPLAY_SETTINGS }))
    const warnings: string[] = []
    const s = new SettingsStore(file, { warn: (m) => warnings.push(m), now: () => new Date(Date.UTC(2026, 0, 1)) })
    expect((await s.get()).calc).toEqual(DEFAULT_CALC_SETTINGS)
    expect(warnings[0]).toMatch(/calc\.bogus: unknown key \(dropped\)/)
    expect(readdirSync(dir).sort()).toEqual(['settings.json', 'settings.pre-upgrade-2026-01-01T00-00-00-000Z.json'])
  })

  it('a corrupt settings file is moved aside with a warning and the defaults are used', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'jy-set-'))
    const file = join(dir, 'settings.json')
    writeFileSync(file, '{ not json')
    const warnings: string[] = []
    const s = new SettingsStore(file, { warn: (m) => warnings.push(m), now: () => new Date(Date.UTC(2026, 0, 1)) })
    expect((await s.get()).calc).toEqual(DEFAULT_CALC_SETTINGS)
    expect(warnings[0]).toMatch(/rejected/)
    expect(readdirSync(dir)).toEqual(['settings.invalid-2026-01-01T00-00-00-000Z.json'])
  })
})
