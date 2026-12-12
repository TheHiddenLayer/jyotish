#!/usr/bin/env node
// Instrument performance (INSTRUMENTS §1.6, §1.11; ruling R-F): the gate's own perf loads, page by page, printed as
// numbers. It runs `gate.cjs <page> --only perf` and reads its report.json, so the measurement, the statistics and the
// budget are the gate's (one implementation, never two that drift):
//   first paint   kit-timed (never the page): __verify.instruments[id].firstPaintMs = the page's top-level script +
//                 K.boot's build + the instrument's first mount, without the kit's own audits. The p95 (nearest rank)
//                 of 20 cold mounts, a new window each (its own partition and renderer: never a reload, which reuses
//                 compiled code), at 1440 and at 1280. Budget ≤ 50 ms.
//   scrub, morph  the page's window.__perf hooks {id, scrub(i, n), morph(p), reset()} (see js/00-kit.js): 121 steps,
//                 each one frame rendered synchronously with style + layout forced in the timed region; the p95 of a
//                 run, the median of 3 runs (the first window, then reloads), at 1440 and at 1280. Budget p95 ≤ 8 ms.
//                 A null hook is an instrument with no SCRUB / MORPH (the gate holds that claim to what the page uses).
//   views         the default view and the declared instrument view (K.boot instrumentView) each get their own perf
//                 loads; a default view that draws no instrument defers to the instrument view's.
// Usage (from anywhere; node or Electron as node):
//   node docs/plan/design/prototype/instruments/tools/perf.cjs [--pages 00-kit,01-pancanga-orrery] [--query k=v&...]
//        [--dir <pages dir>] [--out <dir>]
//   --pages  default: every NN-*.html page of the folder, one after another (never two at once: the numbers are timings)
//   --out    one gate report per page under it (default $TMPDIR/inst-perf/<page>)
// Exit 1 when any page fails the gate's perf loads (a perf budget, or any check those loads run).
'use strict';
const path = require('path'); const fs = require('fs'); const os = require('os'); const { spawn } = require('child_process');
const INST = path.resolve(__dirname, '..'); const GATE = path.join(__dirname, 'gate.cjs');
const argv = process.argv.slice(2); const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : null; };
const DIR = path.resolve(opt('dir') || INST); const OUT = path.resolve(opt('out') || path.join(os.tmpdir(), 'inst-perf'));
const pages = opt('pages') ? opt('pages').split(',') : fs.readdirSync(DIR).filter((f) => /^\d\d-.*\.html$/.test(f)).map((f) => f.replace(/\.html$/, '')).sort();
const f1 = (v) => (typeof v === 'number' ? v.toFixed(1) : '—'); const f2 = (v) => (typeof v === 'number' ? v.toFixed(2) : '—');

function gate(page) {
  const out = path.join(OUT, page); const args = [GATE, page, '--only', 'perf', '--dir', DIR, '--out', out]; if (opt('query')) args.push('--query', opt('query'));
  return new Promise((res) => { const p = spawn(process.execPath, args, { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: ['ignore', 'pipe', 'pipe'] }); let log = '';
    p.stdout.on('data', (d) => { log += d; }); p.stderr.on('data', (d) => { log += d; }); p.on('close', (code) => res({ code, log, out })); });
}

(async () => {
  let bad = 0;
  for (const page of pages) {
    const g = await gate(page); const rp = path.join(g.out, 'report.json');
    if (!fs.existsSync(rp)) { bad++; console.log(`${page}: the gate wrote no report (exit ${g.code})\n${g.log.split('\n').slice(-8).join('\n')}`); continue; }
    const R = JSON.parse(fs.readFileSync(rp, 'utf8'));
    console.log(`${page}${R.views && R.views.length > 1 ? ` (views: ${R.views.map((v) => v.tag || v.key).join(', ')})` : ''}`);
    for (const r of R.results) {
      const P = r.info && r.info.perf;
      if (r.info && r.info.perfDeferred) console.log(`  ${r.job.name}: draws no instrument; deferred to the instrument view's perf loads`);
      else if (P) {
        for (const id of Object.keys(P.paint)) console.log(`  ${r.job.name} [${id}]: first paint p95 ${f1(P.paint[id])} ms, median ${f1(P.paintMedian[id])} ms over ${P.mounts} cold mounts (≤ 50)`);
        console.log(`    scrub p95 ${f2(P.scrub)} ms (runs ${P.scrubRuns.map(f2).join(', ')}) · morph p95 ${f2(P.morph)} ms (runs ${P.morphRuns.map(f2).join(', ')}) (≤ 8; — = no such motion)`);
      } else if ((r.job.checks || []).includes('perf') && !r.fails.length) console.log(`  ${r.job.name}: no perf numbers`);
      for (const f of r.fails) console.log(`    FAIL ${f.check}: ${f.msg}`);
    }
    if (g.code !== 0) { bad++; const tail = g.log.split('\n').filter((l) => /^\s*FAIL/.test(l)); console.log(`  gate exit ${g.code}${tail.length ? `: ${tail.join('; ').replace(/\s+/g, ' ')}` : ''} (${rp})`); }
    else console.log(`  within budget (${rp})`);
  }
  process.exit(bad ? 1 : 0);
})();
