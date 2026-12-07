// App-side values for the independent JPL DE440 check (oracle/jpl_check.py; astro-core §8, §2.5, §2.6).
// Usage: node scripts/jpl-ts.mjs in.json out.json
//   in.json:  { instants: [{ id, jd_ut }], ayanamsa: [{ id, mode, jd, scale: 'TT'|'UT', kind: 'true'|'mean' }] }
//   out.json: { se_version, instants: [{ id, jd_ut, jd_tt, delta_t_s, ayan_true, ayan_mean, lon: {...}, spica_* }],
//               ayanamsa: [{ id, value }] }
// Runs test/integration/jpl-de440.test.ts under vitest (which resolves the @engine/@shared aliases) with the input and
// output paths in the environment, like scripts/dump-ts.mjs.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const [inArg, outArg] = process.argv.slice(2)
if (!inArg || !outArg) {
  console.error('usage: node scripts/jpl-ts.mjs in.json out.json')
  process.exit(2)
}
const input = resolve(inArg)
const out = resolve(outArg)
if (!existsSync(input)) {
  console.error(`input file not found: ${input}`)
  process.exit(2)
}
const r = spawnSync('npx', ['vitest', 'run', 'test/integration/jpl-de440.test.ts', '--silent=false'], {
  stdio: 'inherit',
  env: { ...process.env, JYOTISH_JPL_IN: input, JYOTISH_JPL_OUT: out, VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
})
process.exit(r.status ?? 1)
