/**
 * Chart files and settings persistence (src/main/storage.ts) in a temp directory: the file format, overwrite versions
 * (plan E1 item 5), provenance (item 6: unknown keys, the raw snapshot, D37 issue classes), the library summary
 * (notes, tags) and the fingerprint (plan E17 item 6). The store here writes plain JSON (`allowPlaintext`, tests only);
 * encryption and the vault states are in main-storage-encryption.test.ts.
 */
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { SaveChartRequest } from '@shared/api'
import type { ChartFingerprint, SavedChartFile } from '@shared/types'
import { CALC_SETTINGS_SCHEMA, REMOVED_KEYS, type SchemaNode } from '@shared/settings'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS, upgradeCalcSettings } from '@engine/settings'
import { ChartStore, NOTES_SNIPPET_MAX, parseSavedChart, SettingsStore, summaryOf, VERSIONS_DIR, VERSIONS_KEPT } from '../../src/main/storage'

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
    allowPlaintext: true,
    remove: async (p) => {
      removed.push(p)
      await rm(p, { recursive: true })
    },
    now: () => new Date((t += 1000)),
    warn: (m) => warnings.push(m),
  })
  return { s, dir, removed, warnings }
}

/** A chart file as an older app version wrote it: the epoch-0 settings.json `calc` object as its snapshot. */
function epoch0Chart(id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const calc = (JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8')) as { calc: unknown }).calc
  return {
    schemaVersion: 1,
    id,
    createdAtIso: '2025-03-01T08:00:00.000Z',
    modifiedAtIso: '2025-03-01T08:00:00.000Z',
    app: { name: 'jyotish', version: '0.1.0' },
    input: REQ.input,
    resolved: REQ.resolved,
    settings: calc,
    ...extra,
  }
}

const ID = '3f2b8c1e-9a4d-4c2e-8f1a-0b2c3d4e5f60'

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
    expect(await code(s.save({ ...REQ, id: ID }))).toBe('NOT_FOUND')
  })
  it('list: newest first; corrupt files and stray names are skipped and reported (once each) by scan and status', async () => {
    const { s, dir, warnings } = store()
    const a = await s.save(REQ)
    const b = await s.save({ ...REQ, input: { ...REQ.input, name: 'Second' } })
    writeFileSync(join(dir, `${ID}.json`), '{ not json')
    writeFileSync(join(dir, 'copy of chart.json'), JSON.stringify(epoch0Chart(a.id)))
    writeFileSync(join(dir, 'notes.txt'), 'ignored')
    writeFileSync(join(dir, '.DS_Store.json'), 'ignored: dot files are never chart files')
    const list = await s.list()
    expect(list.map((x) => x.id)).toEqual([b.id, a.id])
    expect(list[1]).toEqual({ id: a.id, name: 'Test', wallTime: '1990-05-14 10:30:00', placeName: 'Ujjain', modifiedAtIso: a.modifiedAtIso })
    const status = await s.status()
    expect(status).toEqual({
      vault: 'unlocked',
      folder: dir,
      unreadable: [
        { id: ID, reason: 'invalid', message: 'Damaged: the file is not valid JSON.' },
        { id: 'copy of chart', reason: 'invalid', message: 'Not a chart file: its name is not a chart id.' },
      ],
    })
    expect(warnings.filter((w) => w.startsWith('skipping chart file'))).toHaveLength(2) // two scans, each file once
  })
  it('list of a missing directory is empty, and so is its status', async () => {
    const s = new ChartStore(join(tmpdir(), 'jy-does-not-exist-xyz'), { appVersion: '1', allowPlaintext: true, remove: async () => undefined })
    expect(await s.list()).toEqual([])
    expect((await s.status()).unreadable).toEqual([])
  })
  it('rejects files with another schemaVersion or a mismatched id; a newer format is reported as such', async () => {
    const { s, dir } = store()
    const f = await s.save(REQ)
    const p = join(dir, `${f.id}.json`)
    writeFileSync(p, JSON.stringify({ ...f, schemaVersion: 2 }))
    expect(await code(s.load(f.id))).toBe('INVALID_INPUT')
    expect((await s.status()).unreadable).toEqual([{ id: f.id, reason: 'invalid', message: 'Written by a newer version of Jyotish.' }])
    writeFileSync(p, JSON.stringify({ ...f, id: ID }))
    expect(await code(s.load(f.id))).toBe('INVALID_INPUT')
    expect((await s.status()).unreadable).toEqual([{ id: f.id, reason: 'invalid', message: 'Not a valid chart file.' }])
  })
  it('delete goes through the injected remover (the chart and its versions); unknown id → NOT_FOUND', async () => {
    const { s, dir, removed } = store()
    const f = await s.save(REQ)
    await s.delete(f.id)
    expect(removed).toEqual([join(dir, `${f.id}.json`)])
    expect(await s.list()).toEqual([])
    expect(await code(s.delete(f.id))).toBe('NOT_FOUND')
    const g = await s.save(REQ)
    await s.save({ ...REQ, id: g.id })
    removed.length = 0
    await s.delete(g.id)
    expect(removed).toEqual([join(dir, `${g.id}.json`), join(dir, VERSIONS_DIR, g.id)])
  })
  it('concurrent saves and scans run one at a time: every chart is written and listed', async () => {
    const { s } = store()
    const saves = Array.from({ length: 8 }, (_, i) => s.save({ ...REQ, input: { ...REQ.input, name: `N${i}` } }))
    const lists = [s.list(), s.status(), s.list()]
    const saved = await Promise.all(saves)
    await Promise.all(lists)
    expect(new Set(saved.map((f) => f.id)).size).toBe(8)
    expect((await s.list()).map((c) => c.name).sort()).toEqual(['N0', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7'])
  })
})

describe('versioned overwrite (plan E1 item 5)', () => {
  it('each overwrite first copies the current file byte for byte into .versions/<id>/; the newest 5 are kept', async () => {
    const { s, dir } = store()
    const a = await s.save(REQ)
    const texts = [readFileSync(join(dir, `${a.id}.json`), 'utf8')]
    for (let i = 1; i <= 7; i += 1) {
      await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: `Edit ${i}` } })
      texts.push(readFileSync(join(dir, `${a.id}.json`), 'utf8'))
    }
    const versions = await s.versions(a.id)
    expect(versions).toHaveLength(VERSIONS_KEPT)
    // Newest first; each holds the text the following save replaced (the 5 newest of the 7 replaced files).
    const kept = versions.map((v) => readFileSync(join(dir, VERSIONS_DIR, a.id, `${v.version}.json`), 'utf8'))
    expect(kept).toEqual(texts.slice(2, 7).reverse())
    for (const v of versions) expect(v.replacedAtIso).toBe(new Date(v.replacedAtIso).toISOString())
    expect([...versions].map((v) => v.replacedAtIso)).toEqual([...versions].map((v) => v.replacedAtIso).sort().reverse())
    expect(readdirSync(join(dir, VERSIONS_DIR, a.id)).filter((n) => n.endsWith('.tmp'))).toEqual([])
  })
  it('a new chart has no versions; restoring a version brings its content back, and the replaced file becomes a version', async () => {
    const { s } = store()
    const a = await s.save(REQ)
    expect(await s.versions(a.id)).toEqual([])
    await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: 'Overwritten by mistake' } })
    const [v] = await s.versions(a.id)
    const restored = await s.restoreVersion(a.id, v?.version ?? '')
    expect(restored.input.name).toBe('Test')
    expect((await s.load(a.id)).input.name).toBe('Test')
    const after = await s.versions(a.id)
    expect(after).toHaveLength(1)
    expect(after[0]?.version).not.toBe(v?.version)
    // …and the restore itself can be undone.
    expect((await s.restoreVersion(a.id, after[0]?.version ?? '')).input.name).toBe('Overwritten by mistake')
    expect(await code(s.restoreVersion(a.id, '../../etc/passwd'))).toBe('INVALID_INPUT')
    expect(await code(s.restoreVersion(a.id, '2020-01-01T00-00-00-000Z'))).toBe('NOT_FOUND')
  })
  it('restoring the oldest of 5 kept versions (the one the rotation drops) succeeds; 5 versions stay', async () => {
    const { s } = store()
    const a = await s.save({ ...REQ, input: { ...REQ.input, name: 'V0' } })
    for (let i = 1; i <= 5; i += 1) await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: `V${i}` } })
    const versions = await s.versions(a.id)
    expect(versions).toHaveLength(VERSIONS_KEPT)
    const oldest = versions[versions.length - 1]?.version ?? ''
    expect((await s.restoreVersion(a.id, oldest)).input.name).toBe('V0')
    expect((await s.load(a.id)).input.name).toBe('V0')
    const after = await s.versions(a.id)
    expect(after).toHaveLength(VERSIONS_KEPT)
    expect(after.map((v) => v.version)).not.toContain(oldest)
  })
  it('a restore that cannot write leaves the chart and every version as they were: nothing is rotated out first', async () => {
    const { s, dir } = store()
    const a = await s.save({ ...REQ, input: { ...REQ.input, name: 'V0' } })
    for (let i = 1; i <= 5; i += 1) await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: `V${i}` } })
    const versions = await s.versions(a.id)
    expect(versions).toHaveLength(VERSIONS_KEPT)
    const oldest = versions[versions.length - 1]?.version ?? '' // the one a rotation before the write would drop
    const vdir = join(dir, VERSIONS_DIR, a.id)
    const files = (): Record<string, string> => ({
      current: readFileSync(join(dir, `${a.id}.json`), 'utf8'),
      ...Object.fromEntries(readdirSync(vdir).map((n) => [n, readFileSync(join(vdir, n), 'utf8')])),
    })
    const before = files()
    // The restored file cannot be created in the chart folder (its temp file is refused); .versions/<id>/ stays writable.
    chmodSync(dir, 0o500)
    try {
      expect(await code(s.restoreVersion(a.id, oldest))).toBe('IO_ERROR')
    } finally {
      chmodSync(dir, 0o700)
    }
    expect(files()).toEqual(before)
    expect((await s.restoreVersion(a.id, oldest)).input.name).toBe('V0') // and it succeeds once the folder is writable
    expect(await s.versions(a.id)).toHaveLength(VERSIONS_KEPT)
  })
  it('an overwrite that cannot write, retried, leaves the chart and every version as they were: nothing is rotated out first', async () => {
    const { s, dir, warnings } = store()
    const a = await s.save({ ...REQ, input: { ...REQ.input, name: 'V0' } })
    for (let i = 1; i <= 5; i += 1) await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: `V${i}` } })
    const versions = await s.versions(a.id)
    expect(versions).toHaveLength(VERSIONS_KEPT)
    const vdir = join(dir, VERSIONS_DIR, a.id)
    const files = (): Record<string, string> => ({
      current: readFileSync(join(dir, `${a.id}.json`), 'utf8'),
      ...Object.fromEntries(readdirSync(vdir).map((n) => [n, readFileSync(join(vdir, n), 'utf8')])),
    })
    const nameIn = (version: string): string => (JSON.parse(readFileSync(join(vdir, `${version}.json`), 'utf8')) as SavedChartFile).input.name
    const before = files()
    expect(versions.map((v) => nameIn(v.version))).toEqual(['V4', 'V3', 'V2', 'V1', 'V0'])
    // The new file cannot be created in the chart folder (as on a full disk, where the version copy, an APFS clone,
    // still succeeds); .versions/<id>/ stays writable. More failed attempts than there are kept versions.
    chmodSync(dir, 0o500)
    try {
      for (let i = 0; i <= VERSIONS_KEPT; i += 1) {
        expect(await code(s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: `Failed ${i}` } }))).toBe('IO_ERROR')
      }
    } finally {
      chmodSync(dir, 0o700)
    }
    expect(files()).toEqual(before) // the chart, every version (names and bytes), no leftover copies or temp files
    expect(await s.versions(a.id)).toEqual(versions)
    expect(warnings).toEqual([])
    // Once the folder is writable the overwrite succeeds, and only then does the oldest version rotate out.
    expect((await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: 'V6' } })).input.name).toBe('V6')
    const after = await s.versions(a.id)
    expect(after.map((v) => nameIn(v.version))).toEqual(['V5', 'V4', 'V3', 'V2', 'V1'])
    expect(after.slice(1)).toEqual(versions.slice(0, -1))
  })
  it('two overwrites in the same millisecond keep both versions, in order', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'jy-charts-'))
    const s = new ChartStore(dir, { appVersion: '1', allowPlaintext: true, remove: async () => undefined, now: () => new Date(Date.UTC(2026, 0, 1)) })
    const a = await s.save(REQ)
    await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: 'B' } })
    await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: 'C' } })
    const v = await s.versions(a.id)
    expect(v.map((x) => x.version)).toEqual(['2026-01-01T00-00-00-001Z', '2026-01-01T00-00-00-000Z'])
    const names = v.map((x) => (JSON.parse(readFileSync(join(dir, VERSIONS_DIR, a.id, `${x.version}.json`), 'utf8')) as SavedChartFile).input.name)
    expect(names).toEqual(['B', 'Test'])
  })
})

describe('provenance (plan E1 item 6, D37)', () => {
  it('an epoch-0 chart (every declared removal present) loads with no issue, no warning, and its snapshot untouched', async () => {
    const { s, dir, warnings } = store()
    const raw = epoch0Chart(ID)
    const calcRemovals = REMOVED_KEYS.filter((r) => r.scope === 'calc').map((r) => r.key)
    expect(calcRemovals.length).toBeGreaterThan(0)
    const has = (o: unknown, path: string): boolean => path.split('.').reduce<unknown>((x, k) => (x as Record<string, unknown> | undefined)?.[k], o) !== undefined
    for (const key of calcRemovals) expect(has(raw['settings'], key), key).toBe(true) // the fixture really holds them
    const text = `${JSON.stringify(raw, null, 2)}\n`
    writeFileSync(join(dir, `${ID}.json`), text)
    const loaded = await s.load(ID)
    expect(loaded.settingsIssues).toBeUndefined()
    expect(loaded.settings).toEqual(upgradeCalcSettings(raw['settings']).settings)
    expect(loaded.rawSettings).toEqual(raw['settings']) // the upgrade dropped the removed keys: the stored snapshot is kept
    expect(warnings).toEqual([])
    expect((await s.list()).map((c) => c.id)).toEqual([ID])
    expect(readFileSync(join(dir, `${ID}.json`), 'utf8')).toBe(text) // never rewritten (D21)
  })
  it('issues are classed by structure: invalid, unknown and missing (never by message text)', () => {
    const raw = structuredClone(epoch0Chart(ID)) as { settings: Record<string, Record<string, unknown>> }
    const core = raw.settings['core'] as { ayanamsa: Record<string, unknown>; nodes: Record<string, unknown> }
    core.ayanamsa['mode'] = 'NOT_A_MODE'
    core.nodes['futureFlag'] = true
    delete (raw.settings['panchanga'] as Record<string, unknown>)['nearBoundarySeconds']
    const lines: string[][] = []
    const f = parseSavedChart(raw, ID, (l) => lines.push(l))
    expect(f.settingsIssues?.map(({ kind, path }) => ({ kind, path }))).toEqual([
      { kind: 'invalid', path: 'core.ayanamsa.mode' },
      { kind: 'unknown', path: 'core.nodes.futureFlag' },
      { kind: 'missing', path: 'panchanga.nearBoundarySeconds' },
    ])
    const invalid = f.settingsIssues?.find((i) => i.kind === 'invalid')
    expect(invalid?.message).toMatch(/^core\.ayanamsa\.mode: "NOT_A_MODE" is not one of .*\(default used\)$/)
    expect(f.settings.core.ayanamsa.mode).toBe(DEFAULT_CALC_SETTINGS.core.ayanamsa.mode)
    expect(lines).toEqual([f.settingsIssues?.map((i) => i.message)])
    // The classes name exactly the values the engine replaced or dropped: as many as its own issue lines.
    expect(f.settingsIssues).toHaveLength(upgradeCalcSettings(raw.settings).issues.length)
  })
  it('the classes name exactly the values the engine’s own upgrade replaced or dropped, for every settings key and group', () => {
    // Cross-check of the two walkers (storage.ts snapshotIssues and the engine's upgradeNode): for each schema path, a
    // snapshot with an invalid value there, one without the key, and one with an unknown key next to it. The engine
    // reports plain lines that start with the path ("<path>: …"); the test reads the path from them, the store never does.
    const paths: string[] = []
    const walk = (node: SchemaNode, path: string): void => {
      if (path) paths.push(path)
      if (node.kind === 'group') for (const [k, c] of Object.entries(node.children)) walk(c, path ? `${path}.${k}` : k)
    }
    walk(CALC_SETTINGS_SCHEMA, '')
    expect(paths.length).toBeGreaterThan(100)
    const edit = (path: string, change: (parent: Record<string, unknown>, key: string) => void): Record<string, unknown> => {
      const settings = structuredClone(DEFAULT_CALC_SETTINGS) as unknown as Record<string, unknown>
      const keys = path.split('.')
      const parent = keys.slice(0, -1).reduce<Record<string, unknown>>((o, k) => o[k] as Record<string, unknown>, settings)
      change(parent, keys[keys.length - 1] ?? '')
      return settings
    }
    const engineLines = (settings: unknown): string[] => upgradeCalcSettings(settings).issues.map((l) => l.slice(0, l.indexOf(': ')))
    const classes = (settings: unknown): { kind: string; path: string }[] =>
      (parseSavedChart({ ...epoch0Chart(ID), settings }, ID).settingsIssues ?? []).map(({ kind, path }) => ({ kind, path }))
    expect(classes(DEFAULT_CALC_SETTINGS)).toEqual([])
    let missingSilent = 0
    for (const path of paths) {
      const invalid = edit(path, (o, k) => (o[k] = -1e308)) // refused by every leaf kind and by a group
      expect(classes(invalid), path).toEqual([{ kind: 'invalid', path }])
      expect(engineLines(invalid), path).toEqual([path])
      const missing = edit(path, (o, k) => delete o[k])
      const m = classes(missing)
      expect(m.map((i) => i.path), path).toEqual(engineLines(missing))
      if (m.length === 0) missingSilent += 1 // an epoch step adds it, silently on both sides (D37)
      else expect(m, path).toEqual([{ kind: 'missing', path }])
      const unknown = edit(path, (o, k) => (o[`${k}Unknown`] = 1))
      expect(classes(unknown), path).toEqual([{ kind: 'unknown', path: `${path}Unknown` }])
      expect(engineLines(unknown), path).toEqual([`${path}Unknown`])
    }
    expect(missingSilent).toBeLessThan(paths.length / 2) // the missing case is exercised, not mostly silent
  })
  it('a group that is not an object is one invalid issue', () => {
    const raw = structuredClone(epoch0Chart(ID)) as { settings: Record<string, unknown> }
    raw.settings['vargas'] = 'all'
    const f = parseSavedChart(raw, ID)
    expect(f.settingsIssues).toEqual([{ kind: 'invalid', path: 'vargas', message: 'vargas: expected an object (defaults used)' }])
  })
  it('unknown top-level keys are returned in `extensions` and survive an overwrite, written back at the top level', async () => {
    const { s, dir } = store()
    writeFileSync(join(dir, `${ID}.json`), JSON.stringify(epoch0Chart(ID, { notesHistory: [{ at: '2030-01-01', text: 'x' }], futureBlock: { a: 1 } })))
    const loaded = await s.load(ID)
    expect(loaded.extensions).toEqual({ notesHistory: [{ at: '2030-01-01', text: 'x' }], futureBlock: { a: 1 } })
    const saved = await s.save({ ...REQ, id: ID, input: { ...REQ.input, name: 'Renamed' } })
    expect(saved.extensions).toEqual(loaded.extensions)
    const onDisk = JSON.parse(readFileSync(join(dir, `${ID}.json`), 'utf8')) as Record<string, unknown>
    expect(onDisk['notesHistory']).toEqual([{ at: '2030-01-01', text: 'x' }])
    expect(onDisk['futureBlock']).toEqual({ a: 1 })
    expect(onDisk['extensions']).toBeUndefined()
    expect(onDisk['settingsIssues']).toBeUndefined()
    expect(onDisk['rawSettings']).toBeUndefined()
    expect((await s.load(ID)).extensions).toEqual(loaded.extensions)
  })
  it('a snapshot loaded as stored has no rawSettings and no issues', async () => {
    const { s } = store()
    const f = await s.save(REQ)
    const loaded = await s.load(f.id)
    expect(loaded.rawSettings).toBeUndefined()
    expect(loaded.settingsIssues).toBeUndefined()
    expect(loaded.extensions).toBeUndefined()
  })
})

describe('library summary and fingerprint', () => {
  const at = (notes: string | undefined, tags?: string[]): SavedChartFile =>
    ({
      schemaVersion: 1,
      id: ID,
      createdAtIso: 'x',
      modifiedAtIso: 'y',
      app: { name: 'jyotish', version: '1' },
      input: { ...REQ.input, ...(notes === undefined ? {} : { notes }), ...(tags ? { tags } : {}) },
      resolved: REQ.resolved,
      settings: DEFAULT_CALC_SETTINGS,
    }) as SavedChartFile

  it('notes: hasNotes and a one-line snippet of at most 80 characters, cut at a word near the end', () => {
    expect(summaryOf(at(undefined)).hasNotes).toBeUndefined()
    expect(summaryOf(at('  \n\t ')).hasNotes).toBeUndefined()
    expect(summaryOf(at('Rectified\n\nfrom   events.'))).toMatchObject({ hasNotes: true, notesSnippet: 'Rectified from events.' })
    const long = 'Birth time rectified from three dated events; the D9 Lagna holds across the whole window of uncertainty.'
    const s = summaryOf(at(long)).notesSnippet ?? ''
    expect(s).toBe('Birth time rectified from three dated events; the D9 Lagna holds across the…')
    expect(s.length).toBeLessThanOrEqual(NOTES_SNIPPET_MAX)
  })
  it('the snippet never splits a grapheme cluster (Devanagari conjuncts and vowel signs)', () => {
    const deva = 'क्षत्रिय '.repeat(40).trim() // 9 code points but 3 grapheme clusters per word (क्ष, त्रि, य): 159 graphemes in all
    const s = summaryOf(at(deva)).notesSnippet ?? ''
    const graphemes = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map((g) => g.segment)
    expect(graphemes.length).toBeLessThanOrEqual(NOTES_SNIPPET_MAX)
    expect(s.endsWith('…')).toBe(true)
    expect(deva.startsWith(s.slice(0, -1))).toBe(true)
    expect(s.slice(0, -1).endsWith('य')).toBe(true) // ends at a word, not inside one
  })
  it('admin1: the saved place\'s region when it has one (U7 §10: "Chennai, Tamil Nadu" without loading the chart)', () => {
    const withPlace = (place: Partial<SavedChartFile['input']['place']>): SavedChartFile => ({ ...at(undefined), input: { ...REQ.input, place: { ...REQ.input.place, ...place } } })
    expect(summaryOf(withPlace({ name: 'Chennai', admin1: 'Tamil Nadu', countryCode: 'IN' }))).toMatchObject({ placeName: 'Chennai', admin1: 'Tamil Nadu' })
    expect('admin1' in summaryOf(at(undefined))).toBe(false) // REQ's Ujjain has no admin1
    expect('admin1' in summaryOf(withPlace({ admin1: '' }))).toBe(false) // the gazetteer's "unknown"
    expect('admin1' in summaryOf(withPlace({ admin1: '   ' }))).toBe(false)
  })
  it('admin1 survives a save and the library list', async () => {
    const { s } = store()
    const saved = await s.save({ ...REQ, input: { ...REQ.input, place: { ...REQ.input.place, name: 'Chennai', admin1: 'Tamil Nadu' } } })
    const list = await s.list()
    expect(list.find((x) => x.id === saved.id)?.admin1).toBe('Tamil Nadu')
  })
  it('tags are listed when there are any', () => {
    expect(summaryOf(at(undefined, ['family', 'rectified'])).tags).toEqual(['family', 'rectified'])
    expect(summaryOf(at(undefined, [])).tags).toBeUndefined()
  })
  it('a fingerprint given with the save is stored and loaded; a malformed one on disk is left out', async () => {
    const { s, dir } = store()
    const fingerprint: ChartFingerprint = {
      lagnaSign: 3,
      d9LagnaSign: 7,
      moonNakshatra: 21,
      moonPada: 2,
      vimshottariAtBirth: { md: 'Su', ad: 'Ra' },
      mdBoundaries: [2448300.5, 2451800.5, 2454720.5],
      appVersion: '9.9.9',
      sweVersion: '2.10.04',
      tzdbVersion: '2026a',
    }
    const f = await s.save({ ...REQ, fingerprint })
    expect((await s.load(f.id)).fingerprint).toEqual(fingerprint)
    // An overwrite without a fingerprint drops it: a fingerprint describes the results of the input it was saved with.
    await s.save({ ...REQ, id: f.id })
    expect((await s.load(f.id)).fingerprint).toBeUndefined()
    writeFileSync(join(dir, `${ID}.json`), JSON.stringify(epoch0Chart(ID, { fingerprint: { lagnaSign: 99 } })))
    const loaded = await s.load(ID)
    expect(loaded.fingerprint).toBeUndefined()
    expect(loaded.extensions).toBeUndefined()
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
  it('a read waits for every save asked before it: get and pendingDefaultChanges while a save is queued read it', async () => {
    // Port-C detail-QA frame-2: a getSettings that came while the boot's display save was queued read the settings
    // from before it, so a page reloaded at once booted without that save.
    const dir = mkdtempSync(join(tmpdir(), 'jy-set-'))
    const file = join(dir, 'settings.json')
    writeFileSync(file, readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8'))
    const s = new SettingsStore(file)
    expect((await s.get()).display.chartStyle).not.toBe('north')
    expect((await s.pendingDefaultChanges()).length).toBeGreaterThan(0)
    const saving = s.save({ display: { chartStyle: 'north' } })
    const keeping = s.dismissDefaultChanges()
    const [read, pending] = await Promise.all([s.get(), s.pendingDefaultChanges()])
    expect(read.display.chartStyle).toBe('north')
    expect(pending).toEqual([])
    expect((await saving).display.chartStyle).toBe('north')
    await keeping
    // a save asked after the read is not waited for: the read resolves with what was stored before it
    const before = s.get()
    const later = s.save({ display: { chartStyle: 'east' } })
    expect((await before).display.chartStyle).toBe('north')
    expect((await later).display.chartStyle).toBe('east')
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
