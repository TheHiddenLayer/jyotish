// TypeScript-engine canonical dump for the cross-check harness (docs/ARCHITECTURE.md).
// Usage: node scripts/dump-ts.mjs cases.json out.json
// Runs test/integration/dump.test.ts under vitest (which resolves the @engine/@shared aliases) with the case and
// output paths in the environment; the engine itself is not bundled separately.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const [casesArg, outArg] = process.argv.slice(2)
if (!casesArg || !outArg) {
  console.error('usage: node scripts/dump-ts.mjs cases.json out.json')
  process.exit(2)
}
const cases = resolve(casesArg)
const out = resolve(outArg)
if (!existsSync(cases)) {
  console.error(`cases file not found: ${cases}`)
  process.exit(2)
}
const r = spawnSync('npx', ['vitest', 'run', 'test/integration/dump.test.ts', '--silent=false'], {
  stdio: 'inherit',
  env: { ...process.env, JYOTISH_DUMP_CASES: cases, JYOTISH_DUMP_OUT: out, VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
})
process.exit(r.status ?? 1)
