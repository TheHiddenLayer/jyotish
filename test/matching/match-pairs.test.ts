/**
 * "match-ext" runner (spec docs/spec/compatibility.md §8.2) over oracle/variants/match-pairs.json.
 *
 * - With JYOTISH_MATCH_PAIRS and JYOTISH_MATCH_OUT set, it writes the TypeScript results for that pair file and nothing
 *   else: `JYOTISH_MATCH_PAIRS=oracle/variants/match-pairs.json JYOTISH_MATCH_OUT=ts.json npx vitest run
 *   test/matching/match-pairs.test.ts`, then `python -I oracle/tools/match_pairs.py pairs oracle/variants/match-pairs.json
 *   py.json` and `python -I oracle/tools/match_pairs.py compare py.json ts.json` (acceptance: 0 mismatches).
 * - With JYOTISH_ORACLE_PYTHON set (the path of a Python with the oracle requirements), or else when the oracle venv
 *   exists at oracle/.venv, the same three steps run here and the comparison must report 0 mismatches, and the oracle
 *   side of the §8.3 unique-id vector runs too. SCOPE C85: the gate sets JYOTISH_ORACLE_PYTHON, and then these two
 *   tests must run (a path that is not there fails them); without either Python they skip and say why.
 * - It always checks that every pair computes without error, deterministically, with the §7 result shape, and the §8.3
 *   gate leg's pair construction. Nothing here compares against values produced by this engine.
 *
 * The gate runs the oracle comparison in any case: scripts/dump-ts.mjs and oracle/dump.py write the §8.3 leg (the §8.2
 * pairs and one random pair per plain case) beside their dumps, and oracle/compare.py compares the two (§8.3).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it, type TestContext } from 'vitest'
import { KOOTA_NAMES } from '@engine/matching'
import {
  gatePairs,
  matchPairs,
  matchSidecarPath,
  PAIRS_FILE,
  parsePairs,
  plainCases,
  randomPairs,
  runGateLeg,
  runMatchPairsFile,
  type MatchPairEntry,
} from './match-pairs-runner'

const PAIRS_ENV = process.env['JYOTISH_MATCH_PAIRS']
const OUT_ENV = process.env['JYOTISH_MATCH_OUT']
const ENV_MODE = PAIRS_ENV !== undefined && OUT_ENV !== undefined
/** The oracle venv's Python (compatibility §8.2): JYOTISH_ORACLE_PYTHON, else oracle/.venv when it exists. */
const ORACLE_ENV = process.env['JYOTISH_ORACLE_PYTHON']
const VENV_PY = resolve('oracle/.venv/bin/python')
const ORACLE_SKIP = 'no oracle Python: JYOTISH_ORACLE_PYTHON is unset and oracle/.venv does not exist (the gate sets JYOTISH_ORACLE_PYTHON)'

/**
 * SCOPE C85: the oracle Python of a test that needs it. Under JYOTISH_ORACLE_PYTHON (the gate) the test runs, and a path
 * that is not there fails it; without either Python the test is skipped, with its reason in the report and on stderr.
 */
function oraclePython(ctx: TestContext): string {
  if (ORACLE_ENV !== undefined) {
    expect(existsSync(ORACLE_ENV), `JYOTISH_ORACLE_PYTHON=${ORACLE_ENV}: no such file`).toBe(true)
    return ORACLE_ENV
  }
  if (existsSync(VENV_PY)) return VENV_PY
  process.stderr.write(`[match-pairs] ${ctx.task.name}: skipped, ${ORACLE_SKIP}\n`)
  return ctx.skip(ORACLE_SKIP)
}

describe.runIf(ENV_MODE)('match-ext runner (env)', () => {
  it('writes the TypeScript MatchResult of every pair', () => {
    const r = runMatchPairsFile(PAIRS_ENV as string, OUT_ENV as string)
    process.stdout.write(`[match-ts] ${r.pairs} pairs, ${r.errors} errors -> ${OUT_ENV as string}\n`)
    expect(r.pairs).toBeGreaterThan(0)
  })
})

// The §8.2 pair file (written by the oracle side, +O) is required: a missing or unreadable file fails this suite.
describe.skipIf(ENV_MODE)('match-ext runner: §8.2 pair file', () => {
  const pairs = parsePairs(readFileSync(PAIRS_FILE, 'utf8'))
  let first: MatchPairEntry[] = []

  it('the pair file holds 224 pairs: MP-001 … MP-200 known (>= 100 with calc = {}), MP-201 … MP-224 unknown-time (§8.2)', () => {
    expect(pairs.map((p) => p.id)).toEqual(Array.from({ length: 224 }, (_, i) => `MP-${String(i + 1).padStart(3, '0')}`))
    const known = pairs.slice(0, 200)
    const unknown = pairs.slice(200)
    expect(known.filter((p) => p.bride.timeKnown === false || p.groom.timeKnown === false).map((p) => p.id)).toEqual([])
    expect(known.filter((p) => Object.keys(p.calc).length === 0).length).toBeGreaterThanOrEqual(100)
    expect(unknown.filter((p) => p.bride.timeKnown !== false && p.groom.timeKnown !== false).map((p) => p.id)).toEqual([])
    expect(unknown.filter((p) => p.bride.timeKnown === false && p.groom.timeKnown === false).length).toBeGreaterThanOrEqual(5)
  })

  it('every pair computes without error, with the §7 result shape', () => {
    first = matchPairs(pairs)
    expect(first.map((e) => e.id)).toEqual(pairs.map((p) => p.id))
    for (const e of first) {
      if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
      const m = e.match
      expect(Object.keys(m.kootas), e.id).toEqual([...KOOTA_NAMES])
      expect(m.total, e.id).toBe(KOOTA_NAMES.reduce((a, k) => a + m.kootas[k].points, 0))
      expect(m.doshas.map((d) => d.ruleId), e.id).toEqual(['DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA'])
      for (const w of m.warnings) expect(['MATCH_NEAR_BOUNDARY', 'MATCH_TIME_UNKNOWN'], e.id).toContain(w.code)
      // §5.1 / §9: an unknown birth time gives MATCH_TIME_UNKNOWN for that partner and never MATCH_NEAR_BOUNDARY
      const p = pairs.find((q) => q.id === e.id)
      for (const role of ['bride', 'groom'] as const) {
        const codes = m.warnings.filter((w) => w.data?.['partner'] === role).map((w) => w.code)
        if (p?.[role].timeKnown === false) expect(codes, `${e.id} ${role}`).toEqual(['MATCH_TIME_UNKNOWN'])
        else expect(codes, `${e.id} ${role}`).not.toContain('MATCH_TIME_UNKNOWN')
      }
    }
  }, 120_000)

  it('is deterministic (a second run gives the same JSON)', () => {
    expect(JSON.stringify(matchPairs(pairs))).toBe(JSON.stringify(first))
  }, 120_000)

  it('agrees with the oracle (match_pairs.py pairs + compare: 0 mismatches)', (ctx) => {
    const python = oraclePython(ctx)
    const dir = mkdtempSync(join(tmpdir(), 'jy-match-'))
    try {
      const ts = join(dir, 'ts.json')
      const py = join(dir, 'py.json')
      writeFileSync(ts, JSON.stringify(first, null, 1))
      const gen = spawnSync(python, ['-I', 'oracle/tools/match_pairs.py', 'pairs', PAIRS_FILE, py], { encoding: 'utf8' })
      expect(gen.status, gen.stderr).toBe(0)
      const cmp = spawnSync(python, ['-I', 'oracle/tools/match_pairs.py', 'compare', py, ts], { encoding: 'utf8' })
      expect(cmp.status, `${cmp.stdout}\n${cmp.stderr}`).toBe(0)
      expect(cmp.stdout).toContain('match pairs: 0 mismatches')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 600_000)
})

// §8.3: the gate leg's pairs. The expected lists are written out from the §8.3 rule, by hand.
describe.skipIf(ENV_MODE)('§8.3 gate leg: pairs from a dump case file', () => {
  const c = (id: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id,
    jd_ut: 2451545,
    lat: 28.61,
    lon: 77.21,
    alt: 0,
    tz_offset_hours: 5.5,
    delta_t: 0.00074,
    ...extra,
  })

  it('the match sidecar of a dump path: a final .json becomes .match.json, else .match.json is appended', () => {
    expect(matchSidecarPath('/x/ts.json')).toBe('/x/ts.match.json')
    expect(matchSidecarPath('/x/py.json')).toBe('/x/py.match.json')
    expect(matchSidecarPath('/x/out')).toBe('/x/out.match.json')
    expect(matchSidecarPath('/x/a.json.bak')).toBe('/x/a.json.bak.match.json')
  })

  it('plain cases are the objects with a string id and no dump_settings, in file order', () => {
    const cases = [c('A'), c('B', { dump_settings: { calc: {} } }), 7, c('C'), { ...c('D'), id: 4 }, c('E')]
    expect(plainCases(cases).map((x) => x.id)).toEqual(['A', 'C', 'E'])
  })

  it('pair k is P[k] with P[(k + 1) mod n] under the defaults; each plain case is a bride once and a groom once', () => {
    const cases = [c('A'), c('B', { dump_settings: { calc: { core: {} } } }), c('C'), c('D')]
    const pairs = randomPairs(cases)
    expect(pairs.map((p) => p.id)).toEqual(['XP:A+C', 'XP:C+D', 'XP:D+A'])
    expect(pairs.map((p) => [(p.bride as { id: string }).id, (p.groom as { id: string }).id])).toEqual([
      ['A', 'C'],
      ['C', 'D'],
      ['D', 'A'],
    ])
    expect(pairs.every((p) => Object.keys(p.calc).length === 0)).toBe(true)
    expect(pairs[0]?.bride).toBe(cases[0])
    expect(randomPairs([c('A'), c('B')]).map((p) => p.id)).toEqual(['XP:A+B', 'XP:B+A'])
  })

  it('fewer than two plain cases give an empty leg; otherwise the §8.2 pairs come first', () => {
    expect(randomPairs([c('A'), c('B', { dump_settings: {} })])).toEqual([])
    expect(gatePairs([c('A')])).toEqual([])
    expect(gatePairs([])).toEqual([])
    const leg = gatePairs([c('A'), c('B')])
    const file = parsePairs(readFileSync(PAIRS_FILE, 'utf8'))
    expect(leg.map((p) => p.id)).toEqual([...file.map((p) => p.id), 'XP:A+B', 'XP:B+A'])
  })

  // §8.3 "Unique ids": the ids below are written out from the id rule, by hand. Pair 0 is a+b with c and pair 2 is a
  // with b+c; both read XP:a+b+c, and matching by id would keep one of them and never compare the other.
  const COLLIDING = ['a+b', 'c', 'a', 'b+c']

  it('pair ids are unique in a leg: a leg whose ids repeat is refused, naming the first repeated id', () => {
    const cases = COLLIDING.map((id) => c(id))
    expect(randomPairs(cases).map((p) => p.id)).toEqual(['XP:a+b+c', 'XP:c+a', 'XP:a+b+c', 'XP:b+c+a+b'])
    expect(() => gatePairs(cases)).toThrow('compatibility §8.3: pair id XP:a+b+c occurs more than once in the gate leg')
    // the same ids without the collision: one character apart, the leg is accepted
    expect(gatePairs(['a+b', 'c', 'a', 'b-c'].map((id) => c(id))).map((p) => p.id).slice(-4)).toEqual(['XP:a+b+c', 'XP:c+a', 'XP:a+b-c', 'XP:b-c+a+b'])
    // a repeated id inside the pair file is refused too (the whole leg is checked, not only the random pairs)
    const dir = mkdtempSync(join(tmpdir(), 'jy-match-ids-'))
    try {
      const doc = JSON.parse(readFileSync(PAIRS_FILE, 'utf8')) as { pairs: unknown[] }
      const twice = join(dir, 'pairs.json')
      writeFileSync(twice, JSON.stringify({ pairs: [doc.pairs[0], doc.pairs[0]] }))
      expect(() => gatePairs([c('A'), c('B')], twice)).toThrow('compatibility §8.3: pair id MP-001 occurs more than once in the gate leg')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('a refused leg throws out of runGateLeg and leaves no sidecar (one left by an earlier run is removed)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jy-match-ids-'))
    try {
      const casesPath = join(dir, 'cases.json')
      const out = join(dir, 'ts.json')
      writeFileSync(casesPath, JSON.stringify(COLLIDING.map((id) => c(id))))
      writeFileSync(matchSidecarPath(out), '[]')
      expect(() => runGateLeg(casesPath, out)).toThrow('pair id XP:a+b+c occurs more than once')
      expect(existsSync(matchSidecarPath(out))).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  // The oracle side of the same vector (oracle/py/matching.py gate_pairs, oracle/compare.py compare_match_pairs and its
  // exit status), with the Python of JYOTISH_ORACLE_PYTHON or of oracle/.venv.
  it('oracle: gate_pairs refuses the same leg; compare.py counts a repeated id in a sidecar as a mismatch', (ctx) => {
    const python = oraclePython(ctx)
    const dir = mkdtempSync(join(tmpdir(), 'jy-match-ids-'))
    try {
      const script = [
        'import json, os, subprocess, sys',
        `sys.path[:0] = [${JSON.stringify(resolve('oracle/py'))}, ${JSON.stringify(resolve('oracle'))}]`,
        'import matching, compare',
        `base = ${JSON.stringify(c(''))}`,
        `cases = [dict(base, id=i) for i in ${JSON.stringify(COLLIDING)}]`,
        'out = {"ids": [p["id"] for p in matching.random_pairs(cases)]}',
        'try:',
        '    matching.gate_pairs(cases)',
        '    out["gate"] = "accepted"',
        'except ValueError as e:',
        '    out["gate"] = str(e)',
        // two entries with one id, equal to B's entry only in the second: matching by id alone keeps the second
        'a = [{"id": "P", "match": {"total": 1}}, {"id": "P", "match": {"total": 2}}]',
        'b = [{"id": "P", "match": {"total": 2}}]',
        'rep = compare.compare_match_pairs(a, b)',
        'out["repeatedA"] = [rep.total, sorted(rep.by_key)]',
        'out["repeatedB"] = compare.compare_match_pairs(b, a).total',
        'out["single"] = compare.compare_match_pairs(b, [dict(b[0])]).total',
        `d = ${JSON.stringify(dir)}`,
        'def put(path, value):',
        '    with open(path, "w") as f:',
        '        json.dump(value, f)',
        'for name, side in (("py.json", a), ("ts.json", b)):',
        '    put(os.path.join(d, name), [])',
        '    put(compare.match_sidecar(os.path.join(d, name)), side)',
        'r = subprocess.run([sys.executable, "-I", ' + JSON.stringify(resolve('oracle/compare.py')) + ', os.path.join(d, "py.json"), os.path.join(d, "ts.json")], stdout=subprocess.PIPE, text=True)',
        'out["exit"] = r.returncode',
        'out["line"] = [l for l in r.stdout.splitlines() if l.startswith("match pairs: ")]',
        'print(json.dumps(out))',
      ].join('\n')
      const run = spawnSync(python, ['-I', '-c', script], { encoding: 'utf8' })
      expect(run.status, run.stderr).toBe(0)
      expect(JSON.parse(run.stdout)).toEqual({
        ids: ['XP:a+b+c', 'XP:c+a', 'XP:a+b+c', 'XP:b+c+a+b'],
        gate: 'compatibility §8.3: pair id XP:a+b+c occurs more than once in the gate leg',
        repeatedA: [1, ['<id>']],
        repeatedB: 1,
        single: 0,
        exit: 1,
        line: ['match pairs: 1 pairs, 1 mismatches'],
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 120_000)

  it('a partner that is not a dump case with delta_t makes its pair an error entry, not a thrown leg', () => {
    const out = matchPairs([{ id: 'XP:A+B', bride: c('A'), groom: { id: 'B', jd_ut: 2451545 }, calc: {} }])
    expect(out.map((e) => e.id)).toEqual(['XP:A+B'])
    const e = out[0]
    expect(e !== undefined && 'error' in e ? e.error : 'no error').toMatch(/must be dump cases with delta_t/)
  })

  it('an empty leg writes no sidecar and removes one left by an earlier run', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jy-match-leg-'))
    try {
      const casesPath = join(dir, 'cases.json')
      const out = join(dir, 'ts.json')
      writeFileSync(casesPath, JSON.stringify([c('A', { dump_settings: { calc: {} } }), c('B', { dump_settings: { calc: {} } })]))
      writeFileSync(matchSidecarPath(out), '[]')
      expect(runGateLeg(casesPath, out)).toBeNull()
      expect(existsSync(matchSidecarPath(out))).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
