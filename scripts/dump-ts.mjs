// TypeScript-engine canonical dump for the cross-check harness (docs/ARCHITECTURE.md "Cross-check canonical dump").
// Usage: node scripts/dump-ts.mjs cases.json out.json [--jobs N]
//
// The engine runs outside the test runner, so the dump has no per-test time limit (a 500-case gate dump takes minutes
// on a loaded machine). Vite's module runner loads test/integration/dump-runner.ts with the aliases of
// vitest.config.ts (@engine, @shared); nothing is bundled.
//
// Parallel: the cases are cut into blocks in file order. N worker processes (default: up to 4, one fewer than the
// cores) each take the next block, dump it and write its text to a block file; the blocks are then joined in order, so
// out.json is byte-identical to JSON.stringify(entries, null, 1) of one sequential run (each case is computed on its
// own, under its own fixed ΔT and ephemeris memo: test/integration/dump-runner.ts). `--jobs 1` (or JYOTISH_DUMP_JOBS=1)
// runs in this process, e.g. for `node --cpu-prof scripts/dump-ts.mjs cases.json out.json --jobs 1`.
//
// Prints "[dump-ts] <n> cases, <e> errors -> out.json" and exits 0 when every case was dumped (a case that throws is
// an `{ id, error }` entry, as in oracle/dump.py; compare.py reports it). stderr then carries only the notes of
// sections that threw and became null ("[dump-ts] <section> failed for case <id>: ...", src/engine/dump.ts). An
// instrument key whose unit has not landed is left out of every entry without a note (docs/spec/redesign/IC.md §13;
// oracle/dump.py notes it once per run). Exits 1 on an empty case file or a failed worker, 2 on bad arguments.
//
// Match pairs (docs/spec/compatibility.md §8.3): after the dump, when cases.json has at least two plain cases (objects
// with a string id and no dump_settings), the MatchResults of every pair of oracle/variants/match-pairs.json and then
// of one random pair per plain case go to the match sidecar out.match.json (test/matching/match-pairs-runner.ts
// runGateLeg), with the line "[dump-ts] match pairs: <n> pairs (<f> from the §8.2 pair file, <r> random), <e> errors
// -> out.match.json". Otherwise no sidecar is written and one left by an earlier run at that path is removed. A leg
// in which a pair id occurs twice is refused: the run exits 1 with "[dump-ts] compatibility §8.3: pair id <id> occurs
// more than once in the gate leg" and leaves no sidecar. oracle/dump.py writes the same leg, and oracle/compare.py
// compares the two sidecars after the dumps.
import { fork } from 'node:child_process'
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(import.meta.url)
const ROOT = resolve(dirname(SCRIPT), '..')
const RUNNER = join(ROOT, 'test', 'integration', 'dump-runner.ts')
const MATCH_RUNNER = join(ROOT, 'test', 'matching', 'match-pairs-runner.ts')

/**
 * Loads a TypeScript module (dump-runner.ts, or match-pairs-runner.ts for the match leg) through Vite's module runner
 * (TypeScript and the vitest.config.ts aliases).
 *
 * The client dependency optimizer is disabled (`noDiscovery` with no `include`: Vite's documented off switch). The
 * runner only uses the SSR environment, and with the optimizer on, each worker pre-bundled into the shared
 * node_modules/.vite/deps: concurrent workers raced on its rename (ENOTEMPTY "error while updating dependencies" on
 * stderr), left deps_temp_* directories behind and rewrote a cache other Vite processes read.
 */
async function loadRunner(path = RUNNER) {
  const { createServer, createServerModuleRunner } = await import('vite')
  const server = await createServer({
    root: ROOT,
    configFile: join(ROOT, 'vitest.config.ts'),
    logLevel: 'error',
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  })
  const runner = createServerModuleRunner(server.environments.ssr, { hmr: false })
  const mod = await runner.import(path)
  return { mod, close: () => server.close() }
}

/** Dumps cases[from, to) of the parsed file and writes their entry texts, joined by ",\n", to `path`. */
function dumpBlock(mod, cases, from, to, path) {
  const entries = mod.dumpCases(cases.slice(from, to))
  writeFileSync(path, entries.map((e) => mod.dumpEntryText(e)).join(',\n'))
  return entries.filter((e) => 'error' in e).length
}

function parseArgs(argv) {
  const pos = []
  let jobs = process.env.JYOTISH_DUMP_JOBS
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--jobs') jobs = argv[(i += 1)]
    else if (argv[i]?.startsWith('--jobs=')) jobs = argv[i].slice('--jobs='.length)
    else pos.push(argv[i])
  }
  const n = jobs === undefined ? Math.min(4, Math.max(1, availableParallelism() - 1)) : Number(jobs)
  if (pos.length !== 2 || !Number.isSafeInteger(n) || n < 1) return null
  return { cases: resolve(pos[0]), out: resolve(pos[1]), jobs: n }
}

/** Worker process: loads the runner and the cases, then dumps each block the parent sends until told to stop. */
async function worker(casesPath) {
  const { mod, close } = await loadRunner()
  const cases = mod.parseCases(readFileSync(casesPath, 'utf8'))
  process.on('message', (msg) => {
    if (msg.type === 'stop') {
      close().finally(() => process.exit(0))
      return
    }
    const errors = dumpBlock(mod, cases, msg.from, msg.to, msg.path)
    process.send({ type: 'done', block: msg.block, errors })
  })
  process.send({ type: 'ready' })
}

/** Joins the block files, in order, into `out` as one JSON array (the layout of JSON.stringify(array, null, 1)). */
function joinBlocks(out, paths) {
  const fd = openSync(out, 'w')
  try {
    writeSync(fd, paths.length === 0 ? '[]' : '[\n')
    paths.forEach((p, i) => {
      writeSync(fd, readFileSync(p))
      writeSync(fd, i < paths.length - 1 ? ',\n' : '\n]')
    })
  } finally {
    closeSync(fd)
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args === null) {
    console.error('usage: node scripts/dump-ts.mjs cases.json out.json [--jobs N]')
    return 2
  }
  if (!existsSync(args.cases)) {
    console.error(`cases file not found: ${args.cases}`)
    return 2
  }
  process.chdir(ROOT) // vitest.config.ts and dump-runner.ts resolve their paths from the repository root
  const raw = JSON.parse(readFileSync(args.cases, 'utf8'))
  const n = Array.isArray(raw) ? raw.length : 0
  if (n === 0) {
    console.error(`[dump-ts] no cases in ${args.cases}`)
    return 1
  }
  const tmp = mkdtempSync(join(dirname(args.out), '.dump-ts-'))
  try {
    const jobs = Math.min(args.jobs, n)
    const size = Math.max(1, Math.min(25, Math.ceil(n / (jobs * 8))))
    const blocks = []
    for (let from = 0; from < n; from += size) {
      blocks.push({ block: blocks.length, from, to: Math.min(n, from + size), path: join(tmp, `${blocks.length}.part`) })
    }
    let errors = 0
    if (jobs === 1) {
      const { mod, close } = await loadRunner()
      const cases = mod.parseCases(readFileSync(args.cases, 'utf8'))
      for (const b of blocks) errors += dumpBlock(mod, cases, b.from, b.to, b.path)
      await close()
    } else {
      errors = await runWorkers(args.cases, jobs, blocks)
    }
    joinBlocks(args.out, blocks.map((b) => b.path))
    process.stdout.write(`[dump-ts] ${n} cases, ${errors} errors -> ${args.out}\n`)
    const leg = await matchLeg(args.cases, args.out)
    if (leg !== null) {
      process.stdout.write(
        `[dump-ts] match pairs: ${leg.pairs} pairs (${leg.fromFile} from the §8.2 pair file, ${leg.random} random), ${leg.errors} errors -> ${leg.path}\n`,
      )
    }
    return 0
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/** compatibility §8.3: the match leg of the case file, written to the match sidecar of `out` (null when it is empty). */
async function matchLeg(casesPath, out) {
  const { mod, close } = await loadRunner(MATCH_RUNNER)
  try {
    return mod.runGateLeg(casesPath, out)
  } finally {
    await close()
  }
}

/** Runs the blocks on `jobs` worker processes (each takes the next block when it is free); resolves to the error count. */
function runWorkers(casesPath, jobs, blocks) {
  return new Promise((resolveAll, reject) => {
    let next = 0
    let done = 0
    let errors = 0
    let failed = false
    const children = []
    const fail = (why) => {
      if (failed) return
      failed = true
      for (const c of children) c.kill()
      reject(new Error(why))
    }
    const stopped = new Set()
    const assign = (child) => {
      const b = blocks[next]
      if (b === undefined) {
        stopped.add(child)
        child.send({ type: 'stop' })
      } else {
        next += 1
        child.send({ type: 'block', ...b })
      }
    }
    for (let i = 0; i < jobs; i += 1) {
      const child = fork(SCRIPT, ['--worker', casesPath], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
      children.push(child)
      child.on('message', (msg) => {
        if (msg.type === 'done') {
          errors += msg.errors
          done += 1
          if (done === blocks.length) resolveAll(errors)
        }
        assign(child)
      })
      child.on('exit', (code, signal) => {
        if (!stopped.has(child) || code !== 0) fail(`a dump worker stopped (exit ${code ?? signal}) before its blocks were dumped`)
      })
      child.on('error', (e) => fail(`dump worker: ${e.message}`))
    }
  })
}

if (process.argv[2] === '--worker') {
  worker(process.argv[3]).catch((e) => {
    console.error(e)
    process.exit(1)
  })
} else {
  main().then(
    (code) => process.exit(code),
    (e) => {
      console.error(`[dump-ts] ${e instanceof Error ? e.message : String(e)}`)
      process.exit(1)
    },
  )
}
