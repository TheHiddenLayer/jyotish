// ΔT for the cross-check case generator (docs/ARCHITECTURE.md "Cross-check canonical dump", field `delta_t`).
// Usage: node scripts/deltat.mjs jds.json out.json
//   jds.json: JSON array of JD (UT1); out.json: JSON array of ΔT in DAYS, from the app's Swiss Ephemeris build
//   (sweph, SE 2.10.04) with the shipped ephemeris files loaded — the same value the app's `sweDeltaTSeconds` / 86400
//   gives and that calc_ut uses internally. Both cross-check implementations then fix this value with
//   swe_set_delta_t_userdef, so ΔT-table differences between SE builds cannot appear as rule-logic diffs.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sweph from 'sweph'

const [inArg, outArg] = process.argv.slice(2)
if (!inArg || !outArg) {
  console.error('usage: node scripts/deltat.mjs jds.json out.json')
  process.exit(2)
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
sweph.set_ephe_path(resolve(root, 'resources/ephe'))
const C = sweph.constants
const probe = sweph.calc_ut(2451545.0, C.SE_SUN, C.SEFLG_SWIEPH)
if (probe.flag < 0 || (probe.flag & C.SEFLG_SWIEPH) === 0) {
  console.error(`Swiss Ephemeris files not usable: ${probe.error}`)
  process.exit(1)
}
const jds = JSON.parse(readFileSync(inArg, 'utf8'))
if (!Array.isArray(jds) || !jds.every((x) => typeof x === 'number' && Number.isFinite(x))) {
  console.error('input must be a JSON array of finite numbers (JD UT)')
  process.exit(2)
}
const out = jds.map((jd) => {
  const dt = sweph.deltat(jd)
  const ex = sweph.deltat_ex(jd, C.SEFLG_SWIEPH)
  if (ex.error || ex.data !== dt) throw new Error(`deltat(${jd}) = ${dt} but deltat_ex(SWIEPH) = ${ex.data} ${ex.error}`)
  return dt
})
writeFileSync(outArg, JSON.stringify(out))
console.error(`[deltat] SE ${sweph.version()}: ${out.length} values`)
