// Engine side of tools/gen.py: computes ChartResults with the app's own TypeScript engine (src/engine, read-only) and
// exports the app's label tables (src/shared/constants/labels.ts, read-only). Nothing here is typed astrology: every
// value is the engine's output for an input gen.py passes in.
//
// Usage (gen.py runs it; by hand from anywhere):
//   node docs/plan/design/prototype/instruments/tools/engine.mjs <request.json> <response.json>
// request:  { "charts": [{ "key": "polar", "input": ChartInput }], "recompute": [{ "key": "CHART1", "input": ChartInput }],
//             "labels": true }
// response: { "engineVersion", "sweVersion", "charts": { key: ChartResult }, "recompute": { key: ChartResult },
//             "labels": { graha, sign, nakshatra, tithi, yoga, karana, masa, vara } }
// Default calculation settings (DEFAULT_CALC_SETTINGS), as data.js's CHART1 and CHART2 ("default profile").
//
// Vite's module runner loads the TypeScript with the aliases of vitest.config.ts, the way scripts/dump-ts.mjs does; the
// dependency optimizer is off so nothing is written to node_modules/.vite.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..', '..', '..', '..', '..')
const [reqPath, outPath] = process.argv.slice(2)
if (!reqPath || !outPath) { console.error('usage: engine.mjs <request.json> <response.json>'); process.exit(2) }
const req = JSON.parse(readFileSync(reqPath, 'utf8'))

const { createServer, createServerModuleRunner } = await import('vite')
const server = await createServer({
  root: ROOT, configFile: resolve(ROOT, 'vitest.config.ts'), logLevel: 'error', appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
let code = 0
try {
  const runner = createServerModuleRunner(server.environments.ssr, { hmr: false })
  const E = await runner.import(resolve(ROOT, 'src/engine/index.ts'))
  E.initEphemeris(resolve(ROOT, 'resources/ephe'))
  const out = { engineVersion: E.ENGINE_VERSION, sweVersion: E.swissEphemerisVersion(), charts: {}, recompute: {} }
  const run = (list, into) => { for (const { key, input } of list || []) into[key] = E.computeChart(input, E.DEFAULT_CALC_SETTINGS) }
  run(req.charts, out.charts)
  run(req.recompute, out.recompute)
  if (req.labels) {
    const L = await runner.import(resolve(ROOT, 'src/shared/constants/labels.ts'))
    const dual = (d) => ({ iast: d.iast, deva: d.devanagari })
    out.labels = {
      source: 'src/shared/constants/labels.ts (display §2)',
      graha: Object.fromEntries(Object.entries(L.POINT_NAMES).map(([k, v]) => [k, { iast: v.iast, deva: v.devanagari, abbrEn: v.abbrEn, abbrHi: v.abbrHi, en: v.english }])),
      sign: L.SIGN_NAMES.map((s) => ({ iast: s.iast, deva: s.devanagari, abbrEn: s.abbrEn, abbrHi: s.abbrHi, en: s.english })),
      nakshatra: L.NAKSHATRA_NAMES.map((n) => ({ iast: n.iast, deva: n.devanagari, shortEn: n.shortEn, shortHi: n.shortHi })),
      tithi: L.TITHI_NAMES.map(dual), purnima: dual(L.PURNIMA_NAME), amavasya: dual(L.AMAVASYA_NAME),
      yoga: L.YOGA_NAMES.map(dual), karanaMovable: L.MOVABLE_KARANA_NAMES.map(dual),
      karanaFixed: [L.KIMSTUGHNA_NAME, L.SHAKUNI_NAME, L.CHATUSHPADA_NAME, L.NAGA_NAME].map(dual),
      masa: L.MASA_NAMES.map(dual), adhika: dual(L.ADHIKA_NAME), vara: L.VARA_NAMES.map(dual),
      paksha: { shukla: dual(L.PAKSHA_NAMES.shukla), krishna: dual(L.PAKSHA_NAMES.krishna) },
      karaka: Object.fromEntries(Object.entries(L.KARAKA_NAMES).map(([k, v]) => [k, dual(v)])),
    }
  }
  writeFileSync(outPath, JSON.stringify(out))
} catch (e) {
  console.error(`[engine.mjs] ${(e && e.stack) || e}`); code = 1
} finally {
  await server.close()
}
process.exit(code)
