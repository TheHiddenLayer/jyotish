#!/usr/bin/env node
// The instrument gate: every check for one page, one command, exit 1 on any failure (SCOPE I1–I10, INSTRUMENTS §1.14).
// Usage (from anywhere):
//   node docs/plan/design/prototype/instruments/tools/gate.cjs <slug> [--quick] [--out <dir>] [--only <check,...>]
//        [--query k=v&...] [--dir <pages dir>]
//     <slug>    00-kit, 04-varga-strata, … (the page's file name without .html)
//     Views. One probe load first reads what the page declares in K.boot's options: `instrumentView` (the query that
//               shows the instrument when the traditional view is the default, I1) and `gateModes` (other modes that
//               must be gated). The plan below runs for the default view and again for the instrument view, as its own
//               loads; each gate mode gets the reference chart at 1440 and 1280 × both schemes × 2x (full gate only).
//               The probe fails closed (tried twice, then `views` fails), and every load's own declaration is held to
//               the plan (`views`: a declared view the plan never loaded fails)
//     --quick   per view: the reference chart at 1440 and 1280, both schemes, 2x, plus the keyboard focus sweep
//     (full)    per view: every state (reference, ?chart=c2, ?labels=hi, reduced motion, ?chart=unknown, ?chart=polar)
//               at the six DESIGN widths (1280 1366 1440 1512 1600 1728) × both schemes × 2x, the reference also at 1x (a
//               true 1x raster); the focus sweep in each state; T-DIR (?style=south | east | north, ?wheelDir=);
//               Increase Contrast; ?bare=1; the collapse round-trip; T-IDLE; the perf budget at 1440 and 1280 (first
//               paint: p95 of 20 cold mounts, a new window each; scrub and morph p95: median of 3 runs); the gate modes
//     --only    run only the loads that carry these checks: any name the report prints (errors, focus-sweep, T-DIR,
//               …; a check every load runs selects the plain state loads) or a job key (sweep, labels, reduced, tdir,
//               contrast, bare, collapse, idle, perf, base, modes). An unknown name exits 2; a selection with no load
//               exits 1.
//     --query   extra query for every load (a job's own query wins; a declared view or mode it already selects is not
//               loaded twice)
//     --dir     the folder holding <slug>.html (default: this instruments folder; the self-test runs seeded copies)
// Every load (the base checks, BASE_CHECKS below) checks: __errors (every kit and page audit) right after ready and
// again ≥ 1.2 s later (late), the __verify summary, that every open instrument was audited (counts, T-EQ, the audit
// keys, T-DIR frames, every mark on a frame read by T-ANG / T-TIME and counted by the kit), the state the page drew
// and, under ?chart=unknown, that nothing time-dependent is guessed (T-STATE), text ≥ 10 px as rendered (I4; the
// inspector's drawings included), no ellipsis, no clipped text, pointer targets ≥ 24 px (WCAG 2.5.8), the traditional
// companion visible at its designed width (T-TRAD), the wheel direction measured from the drawn radial marks (T-DIR),
// IAST spellings (ruling 14), every printed grid span exact (R-D: grid-bounds; the page's source lint also fails a
// boundary formatted from a split float), Copy as text = the spoken list and the spoken list covering every drawn mark.
// Windows are hidden; each load gets a fresh in-memory storage partition (its own renderer), a frozen clock (Date) and a
// stubbed clipboard (the gate never touches the system clipboard).
// Output: a short grouped list (PASS / FAIL per check with its load count, the distinct failures with the loads they
// occur in) and <out>/report.json + PNGs (default out: $TMPDIR/inst-gate/<slug>).
'use strict';
const path = require('path'); const fs = require('fs'); const os = require('os');
const INST = path.resolve(__dirname, '..');
const WIDTHS = [1280, 1366, 1440, 1512, 1600, 1728]; const H = 900; const SCHEMES = ['light', 'dark'];
/** INSTRUMENTS §1.11 (R-F): first paint ≤ 50 ms as the p95 of `mounts` cold mounts (a new window, partition and renderer
    each), scrub and morph p95 ≤ 8 ms over `steps` steps (the median of `runs` runs); both at each of PERF_WIDTHS. */
const BUDGET = { paint: 50, scrub: 8, morph: 8, runs: 3, steps: 120, mounts: 20 }; const PERF_WIDTHS = [1440, 1280];
/** The nearest-rank percentile (p95 of 20 values = the 19th smallest; of 121 = the 115th). */
const pct = (a, p) => { const s = a.filter((v) => typeof v === 'number' && isFinite(v)).sort((x, y) => x - y); return s.length ? s[Math.max(0, Math.ceil(p * s.length) - 1)] : null; };
/** The checks every load runs, in report order. */
const BASE_CHECKS = ['ready', 'raster', 'errors', 'late', 'verify', 'audits', 'data', 'state', 'T-STATE', 'text-10px', 'ellipsis', 'clipped',
  'targets-24px', 'T-TRAD', 'T-DIR', 'spelling', 'grid-bounds', 'copy=spoken', 'spoken-coverage'];
/** Job key → the check it adds. */
const JOB_CHECKS = { sweep: 'focus-sweep', labels: 'labels-hi', reduced: 'reduced-motion', tdir: 'T-DIR', contrast: 'contrast', bare: 'bare', collapse: 'collapse', idle: 'T-IDLE', perf: 'perf' };
/** Selectors for --only that pick loads by view rather than by check: `modes` = the gate-mode loads (K.boot gateModes). */
const VIEW_KEYS = ['modes'];
const ORDER = [...new Set(['worker', 'views', ...BASE_CHECKS, ...Object.values(JOB_CHECKS)])];
/** Ruling 14 / I9 spellings: a match whose text is not `want` (case aside) is a failure; want null: any match fails.
    ident: a lower-case ASCII match in an identifier position (`cheshta.method`, `sb.cheshta`) is code, not a spelling. */
const SPELL = [
  { src: 'ṁ', flags: 'g', want: null, why: 'the anusvāra is ṃ (ruling 14)' },
  { src: 'Vi[mṃṁ]?(?:sh|s|ś|ṣ)h?ottar[iī]', flags: 'gi', want: 'Viṃśottarī', why: 'ruling 14' },
  { src: 'sa[nṅṁmṃ]?kr[aā]nt[iī]', flags: 'gi', want: 'saṃkrānti', why: 'ruling 14 / R20' },
  { src: 'goc?h?[aā]r[aā]', flags: 'gi', want: 'Gocara', why: 'ruling 14 / I9' },
  { src: 'br[aā]hma muh[uū]rta', flags: 'gi', want: 'Brāhma muhūrta', why: 'ruling 14' },
  // the ch-forms of ceṣṭā (Cheṣṭā, Chesta, Cheshta): c, not ch, as in Gocara (ruling 14); every match fails
  { src: '(?<![\\p{L}\\p{M}\\p{N}_.])ch[eē](?:ṣ|sh|s)h?[tṭ][aā]', flags: 'giu', want: 'Ceṣṭā', why: 'ruling 14: c, not ch (as in Gocara)', ident: true },
];
/** A spelling match that is code: lower-case ASCII followed by `.`, `_`, a capital or `=` / `:` (an engine key). */
const SPELL_IDENT = (text, m) => /^[a-z]+$/.test(m[0]) && /^(?:[._A-Z]|\s*[=:])/.test(text.slice(m.index + m[0].length));
/** R-D in the page's own source: an angle formatter (absDm, absDms, dm, dms, dmIn, degOnly) whose argument is a
    multiple of a grid width (k · NAK_W, (i + 1) * 40 / 3, (k * 40) / 3, …; NAK_W, PADA_W, YOGA_W, NAV_W, 40/3, 20/3,
    10/3, 360/27, 360/108, 30/9): a boundary printed by splitting a float, which the load checks see only when it is on
    screen (an inspector opened by a selection). An engine value such as b.lon − k · NAK_W is not a multiple. */
const GRID_SRC = (() => {
  const W = '(?:(?:K\\.ring\\.)?(?:NAK|PADA|YOGA|NAV|NAVAMSA)_W|\\(?\\s*(?:40|20|10)\\s*\\/\\s*3\\s*\\)?|\\(?\\s*360\\s*\\/\\s*(?:27|108)\\s*\\)?|\\(?\\s*30\\s*\\/\\s*9\\s*\\)?|(?:13|6|3)\\.333\\d*)';
  const I = '(?:[\\w$.\\[\\]]+|\\(\\s*[\\w$.\\[\\]]+\\s*[+-]\\s*[\\d.]+\\s*\\))';
  const form = `(?:${I}\\s*\\*\\s*${W}|${W}\\s*\\*\\s*${I}|\\(\\s*${I}\\s*\\*\\s*(?:40|20|10)\\s*\\)\\s*\\/\\s*3)`;
  return new RegExp(`\\b(?:absDms?|dms?|dmIn|degOnly)\\(\\s*${form}\\s*(?:,[^()]*)?\\)`, 'g');
})();

/* ============================================================================================
   Orchestrator (plain node): plan the jobs, run one Electron worker per device scale, then the perf worker alone
   ============================================================================================ */
if (!process.versions.electron) {
  const { spawn } = require('child_process');
  const argv = process.argv.slice(2); const VAL = ['--out', '--only', '--query', '--dir'];
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const usage = 'usage: gate.cjs <slug> [--quick] [--out dir] [--only check,…] [--query k=v&…] [--dir pages-dir]';
  const slug = argv.find((a, i) => !a.startsWith('--') && !VAL.includes(argv[i - 1]));
  const quick = argv.includes('--quick'); const DIR = path.resolve(opt('--dir') || INST);
  if (!slug || !fs.existsSync(path.join(DIR, `${slug}.html`))) { console.error(`gate: no page ${slug || '(none)'} in ${DIR}\n${usage}`); process.exit(2); }
  let only = null;
  if (argv.includes('--only')) {
    const names = String(opt('--only') || '').split(',').map((s) => s.trim()).filter(Boolean); const r = resolveOnly(names);
    if (!names.length || r.bad.length) { console.error(`gate: unknown check${r.bad.length === 1 ? '' : 's'} for --only: ${r.bad.join(', ') || '(none given)'}\n  checks: ${ORDER.filter((k) => k !== 'worker').join(', ')}\n  job keys: ${Object.keys(JOB_CHECKS).join(', ')}, base`); process.exit(2); }
    only = { names, keys: r.keys };
  }
  const out = path.resolve(opt('--out') || path.join(os.tmpdir(), 'inst-gate', `${slug}${quick ? '-quick' : ''}`));
  const xq = opt('--query') ? Object.fromEntries(new URLSearchParams(opt('--query'))) : {};
  const ELECTRON = findElectron(); if (!ELECTRON) { console.error('gate: no node_modules/.bin/electron above this folder (set GATE_ELECTRON)'); process.exit(2); }
  // the workers are the Electron app, even when this orchestrator itself runs as Electron-as-node (tools/perf.cjs)
  const WENV = { ...process.env }; delete WENV.ELECTRON_RUN_AS_NODE;
  fs.mkdirSync(out, { recursive: true });
  const FROZEN = Date.UTC(2026, 11, 8, 6, 30, 0); // the frozen clock every load runs under (I5); pages draw "now" from data
  const xqs = String(new URLSearchParams(xq)); // the extra query is in every load's name (a job's own query wins over it)
  const t0 = Date.now();
  /** Run one Electron worker over a job list (key: a device scale, 'perf' or 'probe'); resolves with its results. */
  const run = (key, list) => new Promise((res) => {
    if (!list || !list.length) return res([]); const file = path.join(out, `jobs-${key}.json`); fs.writeFileSync(file, JSON.stringify(list)); try { fs.unlinkSync(`${file}.out`); } catch (e) { /* none */ }
    const scale = key === 'perf' || key === 'probe' ? 2 : key; const p = spawn(ELECTRON, [__filename, key === 'probe' ? '--probe' : '--worker', file, '--scale', String(scale), '--out', out], { stdio: ['ignore', 'pipe', 'pipe'], env: WENV });
    let log = ''; const live = path.join(out, `worker-${key}.live.log`); fs.writeFileSync(live, '');
    p.stdout.on('data', (d) => { log += d; fs.appendFileSync(live, d); }); p.stderr.on('data', (d) => { log += d; fs.appendFileSync(live, d); });
    p.on('exit', (code) => { const rf = `${file}.out`; let r = [];
      try { r = JSON.parse(fs.readFileSync(rf, 'utf8')); } catch (e) { r = [{ job: { name: `worker ${key}` }, ran: ['worker'], fails: [{ check: 'worker', msg: `worker exited ${code} without results: ${log.split('\n').filter(Boolean).slice(-3).join(' | ')}` }] }]; }
      fs.writeFileSync(path.join(out, `worker-${key}.log`), log); res(r); });
  });
  (async () => {
    // the probe: one load of the default view reads the page's own declarations (K.boot: instrumentView, gateModes). It
    // fails closed: a probe worker that died (no results) or a load that never became ready is tried once more, then
    // fails the run ('views'); the plan then holds the default view only, and report() also fails every load that
    // declares a view the plan never loaded
    let pr = null; const probeErr = [];
    for (let t = 0; t < 2 && !(pr && pr.ready); t++) {
      const r = (await run('probe', [{ slug, dir: DIR, frozen: FROZEN, name: 'probe', width: 1440, h: H, scale: 2, scheme: 'light', emulate: [], checks: [], query: { ...xq } }]))[0] || null;
      if (!r || r.fails) { pr = null; probeErr.push(r && r.fails ? r.fails.map((f) => f.msg).join('; ') : 'no result'); } else { pr = r; if (!r.ready) probeErr.push(`the probe load never became ready${r.err ? ` (${r.err})` : ''}`); } }
    const probeOk = !!(pr && pr.ready);
    const probeRes = { job: { name: 'probe', view: 'probe' }, ran: ['views'], fails: probeOk ? [] : [{ check: 'views', msg: `the probe load failed twice (${probeErr.join(' | ').slice(0, 300)}): the page's K.boot declarations (instrumentView, gateModes) were never read, so its instrument view and gate modes were not planned` }], info: { probe: pr, tries: probeErr.length + (probeOk ? 1 : 0) } };
    const views = viewsOf(probeOk ? pr.state || null : null, xq, quick);
    const jobs = plan(slug, quick, only && only.keys, views).map((j) => ({ ...j, name: xqs ? `${j.name} +${xqs}` : j.name, dir: DIR, frozen: FROZEN, query: { ...xq, ...j.query } }));
    const per = {}; for (const j of jobs) for (const c of j.checks) per[JOB_CHECKS[c]] = (per[JOB_CHECKS[c]] || 0) + 1;
    const vsay = views.map((v) => (v.key === 'default' ? 'default' : v.key === 'iv' ? `instrument view ${v.tag}` : `mode ${v.tag}`)).join('; ');
    console.log(`gate ${slug}${quick ? ' --quick' : ''}${only ? ` --only ${only.names.join(',')}` : ''}: ${jobs.length} loads planned (views: ${vsay}${!probeOk ? '; THE PROBE FAILED: the declared views are unknown' : pr.state ? '' : '; the probe load read no K.boot declaration'}); every load runs ${BASE_CHECKS.join(', ')}${Object.keys(per).length ? `; ${Object.entries(per).map(([k, n]) => `${k} ${n}`).join(', ')}` : ''}`);
    if (!jobs.length) { console.log(`FAIL: --only ${only.names.join(',')} selects no load${quick ? ' in --quick (it runs only the plain loads and the focus sweep)' : ''}; 0 loads ran`); process.exit(1); }
    const byScale = {}; for (const j of jobs) (byScale[j.solo ? 'perf' : j.scale] = byScale[j.solo ? 'perf' : j.scale] || []).push(j);
    const lint = staticSpelling(DIR, slug);
    const main = await Promise.all(Object.keys(byScale).filter((k) => k !== 'perf').map((k) => run(k, byScale[k]))); const perf = await run('perf', byScale.perf);
    report(slug, quick, [probeRes, lint, ...[].concat(...main, perf)], out, (Date.now() - t0) / 1000, only, views, xq);
  })();
  return;
}

/** The views the plan runs: the default; the declared instrument view (K.boot instrumentView), as its own loads, unless
    --query already selects it; in the full gate each declared gate mode (K.boot gateModes). A view's query is the page's
    declaration as written (a gate mode does not inherit the instrument view). */
/** A declared view as a query of strings (null: none), and whether the extra --query already selects it. */
function viewQ(o) { return o && typeof o === 'object' && Object.keys(o).length ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) : null; }
function selects(xq, q) { return Object.entries(q).every(([k, v]) => xq[k] === v); }
function viewsOf(st, xq, quick) {
  const views = [{ key: 'default', q: {}, tag: '' }]; if (!st) return views; const seen = new Set(['']);
  const add = (key, o) => { const q = viewQ(o); if (!q) return; const tag = String(new URLSearchParams(q)); if (selects(xq, q) || seen.has(tag)) return; seen.add(tag); views.push({ key, q, tag }); };
  add('iv', st.instrumentView);
  if (!quick) for (const m of Array.isArray(st.gateModes) ? st.gateModes : []) add('mode', m);
  return views;
}

function findElectron() {
  if (process.env.GATE_ELECTRON) return process.env.GATE_ELECTRON;
  for (let d = __dirname; ; d = path.dirname(d)) { const p = path.join(d, 'node_modules/.bin/electron'); if (fs.existsSync(p)) return p; if (path.dirname(d) === d) return null; }
}
/** --only names → job keys: a base check selects the plain loads ('base'); T-DIR also selects the style jobs. */
function resolveOnly(names) {
  const keys = new Set(); const bad = [];
  for (const n of names) {
    if (n === 'base' || BASE_CHECKS.includes(n)) { keys.add('base'); if (n === 'T-DIR') keys.add('tdir'); continue; }
    if (VIEW_KEYS.includes(n)) { keys.add(n); continue; }
    const k = JOB_CHECKS[n] ? n : Object.keys(JOB_CHECKS).find((x) => JOB_CHECKS[x] === n);
    if (k) keys.add(k); else bad.push(n);
  }
  return { keys, bad };
}
/** Ruling 14 over the kit's and the page's own source (prose and strings; a lower-case ASCII identifier such as an
    engine key `vimshottari` is code, not a spelling), and R-D over the page's own source (GRID_SRC). */
function staticSpelling(dir, slug) {
  const res = { job: { name: 'source lint' }, ran: ['spelling', 'grid-bounds'], fails: [], info: {} };
  const html = path.join(dir, `${slug}.html`); const files = [html, path.join(dir, 'js/kit.js')];
  for (const m of fs.readFileSync(html, 'utf8').matchAll(/<script src="(js\/[^"]+)"/g)) files.push(path.join(dir, m[1]));
  for (const f of [...new Set(files)]) { if (!fs.existsSync(f)) continue; const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((ln, i) => { for (const r of SPELL) for (const m of ln.matchAll(new RegExp(r.src, r.flags))) {
      if (r.want && m[0].toLowerCase() === r.want.toLowerCase()) continue; if (r.want && /^[a-z]+$/.test(m[0])) continue; if (r.ident && SPELL_IDENT(ln, m)) continue;
      res.fails.push({ check: 'spelling', msg: `${path.basename(f)}:${i + 1} “${m[0]}”${r.want ? ` (write ${r.want})` : ''}: ${r.why}` }); }
      if (path.basename(f) !== 'kit.js') for (const m of ln.matchAll(GRID_SRC)) res.fails.push({ check: 'grid-bounds', msg: `${path.basename(f)}:${i + 1} “${m[0].slice(0, 60)}” formats a grid boundary by splitting a float (R-D: from integer arc-seconds, K.fmt.lon(…) or K.fmt.span / at / bound; whether a float split prints right depends on how the product rounds: 17 * 40 / 3 prints 226°39′, 17 * (40 / 3) 226°40′)` }); }); }
  return res;
}

/** The job list. A job is one fresh load (plus its own actions); `checks` names what it verifies beyond the base;
    `plain` marks the state loads a base check selects under --only; `view` is the view it belongs to (default, iv,
    mode). The default view and the instrument view each get the whole plan; a gate mode gets the reference chart at
    1440 and 1280 × both schemes × 2x (full gate only). */
function plan(slug, quick, keys, views = [{ key: 'default', q: {}, tag: '' }]) {
  const J = [];
  for (const v of views) {
    const add = (o) => J.push({ slug, h: H, scale: 2, emulate: [], checks: [], plain: false, view: v.key, ...o, query: { ...v.q, ...(o.query || {}) } });
    const tag = (o) => `${o.state || 'ref'}${v.tag ? ` ${v.tag}` : ''}${o.extra ? ` ${o.extra}` : ''} ${o.width} ${o.scheme} ${o.scale || 2}x`;
    if (v.key === 'mode') { for (const scheme of SCHEMES) for (const width of [1440, 1280]) add({ name: tag({ width, scheme }), width, scheme, shot: true, plain: true }); continue; }
    const W = quick ? [1440, 1280] : WIDTHS;
    for (const scheme of SCHEMES) for (const width of W) for (const scale of quick ? [2] : [2, 1]) add({ name: tag({ width, scheme, scale }), width, scheme, scale, shot: true, plain: true });
    add({ name: tag({ width: 1440, scheme: 'light', extra: 'focus sweep' }), width: 1440, scheme: 'light', checks: ['sweep'] });
    if (quick) continue;
    const states = [['c2', { chart: 'c2' }, []], ['labels=hi', { labels: 'hi' }, ['labels']], ['reduced motion', {}, ['reduced']], ['unknown', { chart: 'unknown' }, []], ['polar', { chart: 'polar' }, []]];
    for (const [st, q, ck] of states) for (const scheme of SCHEMES) for (const width of WIDTHS)
      add({ name: tag({ state: st, width, scheme }), width, scheme, query: q, emulate: st === 'reduced motion' ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [], checks: ck, shot: width === 1440 || width === 1280, plain: true });
    for (const [st, q] of [['c2', { chart: 'c2' }], ['unknown', { chart: 'unknown' }], ['polar', { chart: 'polar' }], ['labels=hi', { labels: 'hi' }]])
      add({ name: tag({ state: st, width: 1440, scheme: 'dark', extra: 'focus sweep' }), width: 1440, scheme: 'dark', query: q, checks: ['sweep'] });
    for (const style of ['south', 'east', 'north']) add({ name: tag({ width: 1440, scheme: 'light', extra: `style=${style}` }), width: 1440, scheme: 'light', query: { style }, checks: ['tdir'] });
    for (const [style, wheelDir] of [['north', 'clockwise'], ['south', 'anticlockwise']]) add({ name: tag({ width: 1440, scheme: 'light', extra: `style=${style} wheelDir=${wheelDir}` }), width: 1440, scheme: 'light', query: { style, wheelDir }, checks: ['tdir'] });
    for (const scheme of SCHEMES) add({ name: tag({ width: 1440, scheme, extra: 'Increase Contrast' }), width: 1440, scheme, emulate: [{ name: 'prefers-contrast', value: 'more' }], checks: ['contrast'], shot: true });
    for (const width of [1440, 1280]) add({ name: tag({ width, scheme: 'light', extra: 'bare=1' }), width, scheme: 'light', query: { bare: '1' }, checks: ['bare'], shot: true });
    add({ name: tag({ width: 1440, scheme: 'dark', extra: 'collapse round-trip' }), width: 1440, scheme: 'dark', checks: ['collapse'] });
    add({ name: tag({ width: 1280, scheme: 'light', extra: 'collapse round-trip' }), width: 1280, scheme: 'light', checks: ['collapse'] });
    add({ name: tag({ width: 1440, scheme: 'light', extra: 'T-IDLE' }), width: 1440, scheme: 'light', checks: ['idle'] });
    add({ name: tag({ state: 'unknown', width: 1280, scheme: 'dark', extra: 'T-IDLE' }), width: 1280, scheme: 'dark', query: { chart: 'unknown' }, checks: ['idle'] });
    for (const width of PERF_WIDTHS) add({ name: tag({ width, scheme: 'light', extra: 'perf' }), width, scheme: 'light', checks: ['perf'], solo: true });
  }
  return keys ? J.filter((j) => (keys.has('base') && j.plain) || (keys.has('modes') && j.view === 'mode') || j.checks.some((c) => keys.has(c))) : J;
}

/** Print the grouped result and exit: 1 on any failure, on 0 loads, or when a check --only named never ran. Across
    loads: a default view that draws no instrument is waived (verify, contrast, perf) only when a load of the declared
    instrument view audited one, resolved the contrast tokens in it and timed its first paint. */
function report(slug, quick, results0, out, secs, only, views = [], xq = {}) {
  // the checks across loads first; what they find is written into report.json with the rest (a load's own finding in
  // its result, a finding of the whole run in the result named "gate")
  const inf = (r) => r.info || {}; const G = { job: { name: 'gate', view: 'gate' }, ran: [], fails: [], info: {} }; const failAll = (check, msg) => G.fails.push({ check, msg });
  const results = [...results0, G]; const loads = results.filter((r) => (r.ran || []).includes('ready')).length;
  // views: every load's own K.boot declarations against the plan (fails closed when the probe read nothing or another
  // declaration): an instrument view, or in the full gate a gate mode, that no view of the plan loads fails
  const planned = new Set(views.map((v) => v.tag));
  for (const r of results) { const st = inf(r).state; if (!r.job || !r.job.view || !(r.ran || []).includes('ready') || !st) continue; r.ran.push('views');
    const decl = [['instrument view', st.instrumentView], ...(quick ? [] : (Array.isArray(st.gateModes) ? st.gateModes : []).map((m) => ['gate mode', m]))];
    for (const [what, o] of decl) { const q = viewQ(o); if (!q) continue; const tag = String(new URLSearchParams(q)); if (planned.has(tag) || selects(xq, q)) continue;
      (r.fails = r.fails || []).push({ check: 'views', msg: `the page declares the ${what} ${tag} (K.boot), which the gate never planned or loaded (planned views: ${views.map((v) => v.tag || 'default').join(', ')})` }); } }
  // the waivers hold only against the instrument view's own loads (never: "no instrument anywhere" passes)
  const ivLoads = results.filter((r) => r.job && r.job.view === 'iv' && (r.ran || []).includes('ready'));
  const ivq = (views.find((v) => v.key === 'iv') || {}).tag;
  if (results.some((r) => inf(r).waived) && !ivLoads.some((r) => (inf(r).audited || []).length))
    failAll('verify', `no instrument was audited: the default view draws none and ${ivq ? `no load of the instrument view (${ivq}) audited one` : 'the declared instrument view was never loaded'} (K.boot instrumentView)`);
  const cj = results.filter((r) => (r.ran || []).includes('contrast')); if (cj.length && cj.every((r) => inf(r).noDrawing)) failAll('contrast', `no instrument drawing to resolve the tokens in, in any view (${cj.length} contrast loads)`);
  const pj = results.filter((r) => (r.ran || []).includes('perf')); if (pj.length && pj.every((r) => inf(r).perfDeferred)) failAll('perf', `no instrument to time in any view (${pj.length} perf loads)`);
  if (!loads) failAll('worker', '0 loads ran');
  const ran = new Map(ORDER.map((k) => [k, 0])); const fails = new Map(); const notes = new Map();
  for (const r of results) { for (const c of r.ran || []) ran.set(c, (ran.get(c) || 0) + 1);
    for (const n of (r.info && r.info.notes) || []) notes.set(n, (notes.get(n) || 0) + 1);
    for (const f of r.fails || []) { if (!fails.has(f.check)) fails.set(f.check, new Map()); const m = fails.get(f.check); if (!m.has(f.msg)) m.set(f.msg, []); m.get(f.msg).push(r.job.name); } }
  if (only) for (const n of only.names) { const k = JOB_CHECKS[n] || n; if (ORDER.includes(k) && !ran.get(k) && k !== 'worker') { const msg = `--only ${n}: the check never ran`; G.fails.push({ check: k, msg }); if (!fails.has(k)) fails.set(k, new Map()); fails.get(k).set(msg, ['gate']); } }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ slug, quick, only: only && only.names, views, results }, null, 1));
  const lines = [`gate ${slug}${quick ? ' --quick' : ''}: ${loads} loads in ${secs.toFixed(0)} s → ${out}`];
  for (const k of [...new Set([...ORDER, ...fails.keys()])]) { const n = ran.get(k) || 0; const f = fails.get(k); if (!n && !f) continue;
    if (!f) { lines.push(`  PASS  ${k} (${n} load${n === 1 ? '' : 's'})`); continue; }
    const where = new Set([].concat(...[...f.values()])); lines.push(`  FAIL  ${k}: ${f.size} distinct, in ${where.size} of ${n || where.size} load${n === 1 ? '' : 's'}`);
    let i = 0; for (const [msg, w0] of f) { if (i++ >= 12) { lines.push(`        … ${f.size - 12} more (report.json)`); break; }
      const w = [...new Set(w0)]; lines.push(`        - ${msg.length > 240 ? `${msg.slice(0, 237)}...` : msg}  [${w.length === 1 ? w[0] : `${w.length} loads: ${w.slice(0, 2).join('; ')}${w.length > 2 ? '; …' : ''}`}]`); } }
  for (const [n, c] of notes) lines.push(`  NOTE  ${n} (${c} load${c === 1 ? '' : 's'})`);
  const bad = [...fails.values()].reduce((s, m) => s + m.size, 0);
  lines.push(bad ? `FAIL: ${bad} distinct failures` : 'PASS: every check'); console.log(lines.join('\n')); process.exit(bad ? 1 : 0);
}

/* ============================================================================================
   Worker (Electron): run its jobs at one device scale, write <jobs>.out
   ============================================================================================ */
const { app, BrowserWindow, nativeTheme } = require('electron');
const wargv = process.argv; const wopt = (k) => wargv[wargv.indexOf(`--${k}`) + 1];
const PROBE = wargv.includes('--probe'); const JOBFILE = wopt(PROBE ? 'probe' : 'worker'); const SCALE = Number(wopt('scale')); const OUT = wopt('out');
app.commandLine.appendSwitch('force-device-scale-factor', String(SCALE)); app.commandLine.appendSwitch('high-dpi-support', '1');
app.disableHardwareAcceleration(); app.on('window-all-closed', () => {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let part = 0;

/** Runs in every document before any page script: the frozen clock (I5: tests run under a frozen clock; Date only, the
    motion engine keeps performance.now), the clipboard stub, and the recorder T-IDLE and reduced motion read: every DOM
    mutation of <body> and every requestAnimationFrame request from data-ready on, with its time after ready. */
function initPage(FROZEN) {
  const RD = Date; function FD(...a) { if (!new.target) return new RD(FROZEN).toString(); return a.length ? new RD(...a) : new RD(FROZEN); }
  FD.prototype = RD.prototype; FD.now = () => FROZEN; FD.UTC = RD.UTC; FD.parse = RD.parse; window.Date = FD;
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip = t; } } }); } catch (e) { /* the kit's fallback */ }
  const raf = window.requestAnimationFrame.bind(window); const G = { ready: null, muts: 0, log: [], rafs: [], errs0: 0 };
  Object.defineProperty(G, 'raf', { value: raf }); Object.defineProperty(window, '__gate', { value: G, enumerable: false });
  window.requestAnimationFrame = function (cb) { if (G.ready !== null && G.rafs.length < 4000) G.rafs.push(Math.round(performance.now() - G.ready)); return raf(cb); };
  const start = () => { if (G.ready !== null) return; G.ready = performance.now(); G.errs0 = (window.__errors || []).length;
    new MutationObserver((list) => { const t = Math.round(performance.now() - G.ready); for (const m of list) { G.muts++; if (G.log.length >= 400) continue;
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement; G.log.push({ t, type: m.type, attr: m.attributeName || '', el: el ? `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') || '').split(' ')[0]}` : '?' }); } })
      .observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); };
  new MutationObserver((l, o) => { if (document.documentElement && document.documentElement.dataset.ready === '1') { o.disconnect(); start(); } })
    .observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] });
}

async function open(job) {
  nativeTheme.themeSource = job.scheme;
  // 1x: an offscreen window renders at device scale 1 (a normal window on a 2x display always rasters at 2x)
  const win = new BrowserWindow({ show: false, width: job.width, height: job.h, useContentSize: true, webPreferences: { backgroundThrottling: false, offscreen: job.scale === 1, partition: `gate-${process.pid}-${part++}` } });
  const wc = win.webContents;
  // device scale and media emulation need a live renderer: attach on about:blank, then navigate (both survive it)
  await win.loadURL('about:blank'); wc.debugger.attach('1.3');
  await wc.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width: job.width, height: job.h, deviceScaleFactor: job.scale, mobile: false });
  if (job.emulate.length) await wc.debugger.sendCommand('Emulation.setEmulatedMedia', { features: job.emulate });
  await wc.debugger.sendCommand('Page.enable');
  await wc.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: `(${initPage.toString()})(${Number(job.frozen) || 0});` });
  await load(win, job);
  return win;
}
async function load(win, job, extra = {}) {
  const query = { scheme: job.scheme, ...job.query, ...extra };
  for (let t = 0; t < 3; t++) { try { await win.loadFile(path.join(job.dir, `${job.slug}.html`), { query }); break; } catch (e) { await sleep(200); } }
  return ready(win.webContents);
}
async function ready(wc) {
  let ok = false; for (let i = 0; i < 600; i++) { if (await wc.executeJavaScript("document.documentElement.dataset.ready === '1'").catch(() => false)) { ok = true; break; } await sleep(25); }
  await wc.executeJavaScript('document.fonts.ready.then(() => new Promise((r) => { const f = (window.__gate && window.__gate.raf) || requestAnimationFrame; f(() => f(r)); }))').catch(() => {});
  return ok;
}
/** Evaluate an in-page check: fn(L, ...args) with L the gate's own helpers (LIB), serialised fresh into the page. */
const js = (wc, f, ...a) => wc.executeJavaScript(`(${f.toString()})((${LIB.toString()})(), ${a.map((x) => JSON.stringify(x === undefined ? null : x)).join(',')})`);
const raf2 = (wc) => wc.executeJavaScript('new Promise((r) => { const f = (window.__gate && window.__gate.raf) || requestAnimationFrame; f(() => f(() => setTimeout(r, 30))); })');
const sinceReady = (wc) => wc.executeJavaScript('window.__gate && window.__gate.ready !== null ? performance.now() - window.__gate.ready : 0');
async function untilReadyPlus(wc, ms) { const t = await sinceReady(wc); if (t < ms) await sleep(ms - t + 20); }
function blank(img) { const b = img.toBitmap(); const seen = new Set(); for (let i = 0; i < b.length; i += 4 * 9973) { seen.add(`${b[i]},${b[i + 1]},${b[i + 2]}`); if (seen.size > 3) return false; } return true; }
async function shoot(win, name, job, fail) {
  let img; for (let t = 0; t < 6; t++) { img = await win.webContents.capturePage(); if (!blank(img)) break; win.webContents.invalidate(); await sleep(120 + 80 * t); }
  const s = img.getSize(); if (s.width !== job.width * job.scale || s.height !== job.h * job.scale) fail('raster', `the ${job.scale}x screenshot is ${s.width} × ${s.height} px, want ${job.width * job.scale} × ${job.h * job.scale} (window × device scale)`);
  fs.writeFileSync(path.join(OUT, `${name.replace(/[^\w=.-]+/g, '_')}.png`), img.toPNG());
}

/* ---------------------------------------------------------------------------------------------
   In-page helpers and checks (serialised into the page; no closures)
   --------------------------------------------------------------------------------------------- */
function LIB() {
  const L = {};
  L.short = (s, n = 40) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
  L.desc = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${String(el.getAttribute('class') || '').split(' ')[0]}`;
  L.name = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || (el.getAttribute('aria-labelledby') && (document.getElementById(el.getAttribute('aria-labelledby')) || {}).textContent) || el.textContent || '').replace(/\s+/g, ' ').trim();
  L.opacity = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  L.vis = (el) => { if (!el || !el.getClientRects().length) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && L.opacity(el) > 0.01; };
  // the in-sign D°MM′ / D°MM′SS″ of a longitude, truncated (core.js dm / dms)
  L.split = (lon) => { let x = lon % 360; if (x < 0) x += 360; if (x >= 360) x = 0; x %= 30; const deg = Math.trunc(x); x -= deg; const min = Math.trunc(x * 60); x -= min / 60; return { deg, min, sec: Math.trunc(x * 3600) }; };
  L.p2 = (n) => (n < 10 ? `0${n}` : String(n));
  L.dm = (lon) => { const s = L.split(lon); return `${s.deg}°${L.p2(s.min)}′`; };
  L.dms = (lon) => { const s = L.split(lon); return `${s.deg}°${L.p2(s.min)}′${L.p2(s.sec)}″`; };
  /** CSS px a text is drawn at: font-size × the screen CTM scale (SVG: viewBox, CSS transforms and zoom above it), or
      × the product of the transforms, scales and zooms of an HTML box and its ancestors. */
  L.renderedPx = (el) => { const z = parseFloat(getComputedStyle(el).fontSize); let k = 1;
    if (el instanceof SVGGraphicsElement) { const m = el.getScreenCTM(); if (m) k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); }
    else for (let a = el; a && a.nodeType === 1; a = a.parentElement) { const cs = getComputedStyle(a);
      if (cs.transform && cs.transform !== 'none') { const m = new DOMMatrixReadOnly(cs.transform); k *= Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); }
      if (cs.scale && cs.scale !== 'none') { const s = cs.scale.split(/\s+/).map(parseFloat); k *= Math.sqrt(Math.abs(s[0] * (s.length > 1 ? s[1] : s[0]))); }
      const zz = parseFloat(cs.zoom); if (zz > 0 && zz !== 1) k *= zz; }
    return z * k; };
  /** el's own text (not in SVG or sr-only) as laid out, against its content box, fractional px. */
  L.fit = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); if (!r.width && !r.height) return null;
    const l = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), rr = r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
    let lo = Infinity, hi = -Infinity; const wk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; const rg = document.createRange();
    while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const p = n.parentElement; if (!p || p.closest('svg, .sr-only')) continue;
      rg.selectNodeContents(n); for (const q of rg.getClientRects()) { if (q.width < 0.01) continue; lo = Math.min(lo, q.left); hi = Math.max(hi, q.right); } }
    if (lo === Infinity) return null; return { need: +(hi - lo).toFixed(3), have: +(rr - l).toFixed(3), over: Math.max(l - lo, hi - rr) }; };
  L.TARGETS = 'button, a[href], input, select, textarea, .hit, [data-hit], [role="button"], [role="slider"], [role="option"], [role="radio"], [role="tab"], [role="checkbox"], [role="switch"], [role="link"], [role="menuitem"], [role="gridcell"], [tabindex]:not([tabindex="-1"])';
  L.openCards = () => [...document.querySelectorAll('.icard[data-inst]')].filter((cd) => L.vis(cd) && !cd.classList.contains('ic-collapsed'));
  /** Every text of the document a reader can get (text nodes outside script/style, the accessible attributes). */
  L.texts = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = wk.nextNode())) { const v = n.nodeValue; if (!v.trim()) continue; const p = n.parentElement; if (!p || p.closest('script, style')) continue; out.push({ where: L.desc(p), text: v, node: n }); }
    for (const el of document.body.querySelectorAll('[aria-label], [title], [aria-description], [aria-valuetext]')) for (const a of ['aria-label', 'title', 'aria-description', 'aria-valuetext']) { const v = el.getAttribute(a); if (v && v.trim()) out.push({ where: `${a} of ${L.desc(el)}`, text: v }); }
    if (typeof window.__clip === 'string') out.push({ where: 'the copied text', text: window.__clip });
    return out; };
  L.around = (s, k) => { const i = s.indexOf(k); return L.short(s.slice(Math.max(0, i - 24), i + k.length + 24), 80); };
  L.word = (s, w) => { if (!w) return false; const e = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp(`(^|[^\\p{L}\\p{M}])${e}($|[^\\p{L}\\p{M}])`, 'u').test(s); };
  /** Resolved colour [r, g, b, a] of any CSS colour string (canvas). */
  L.rgba = (css) => { if (!L.cx) { const c = document.createElement('canvas'); c.width = c.height = 1; L.cx = c.getContext('2d', { willReadFrequently: true }); }
    const x = L.cx; x.clearRect(0, 0, 1, 1); x.fillStyle = 'rgba(0, 0, 0, 0)'; x.fillStyle = css; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  L.lum = (c) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  L.ratio = (a, b) => { const x = L.lum(a), y = L.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  L.over = (c, a, bg) => [0, 1, 2].map((i) => c[i] * a + bg[i] * (1 - a));
  /** A token's colour as resolved inside an instrument drawing (tokens .inst overrides included). */
  L.token = (sv, name) => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('style', `fill: var(${name}, rgba(0, 0, 0, 0))`); sv.appendChild(r); const v = getComputedStyle(r).fill; r.remove(); return L.rgba(v); };
  /** T-DIR from the drawing: the radial marks of frame fr (lines with data-lon, or data-count on a count frame) in
      screen coordinates; centre = their least-squares intersection; direction = the sign of dθ/dvalue. */
  L.measureDir = (sv, fr, kind) => {
    const sel = kind === 'count' ? `line[data-fr="${fr}"][data-count]` : `line[data-fr="${fr}"][data-lon]`;
    const segs = []; for (const el of sv.querySelectorAll(sel)) { if (getComputedStyle(el).display === 'none') continue; const m = el.getScreenCTM(); if (!m) continue;
      const P = (x, y) => { const p = new DOMPoint(+x, +y).matrixTransform(m); return [p.x, p.y]; };
      const v = kind === 'count' ? 30 * (+el.dataset.count - 1) : +el.dataset.lon; const a = P(el.getAttribute('x1'), el.getAttribute('y1')), b = P(el.getAttribute('x2'), el.getAttribute('y2'));
      if (isFinite(v) && Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5) segs.push({ v, a, b }); }
    if (new Set(segs.map((s) => s.v)).size < 2) return { err: `no radial marks to measure (it needs ≥ 2 lines with data-${kind === 'count' ? 'count' : 'lon'} and data-fr="${fr}")` };
    let a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0;
    for (const s of segs) { let dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1]; const l = Math.hypot(dx, dy); dx /= l; dy /= l; const m11 = 1 - dx * dx, m12 = -dx * dy, m22 = 1 - dy * dy;
      a11 += m11; a12 += m12; a22 += m22; b1 += m11 * s.a[0] + m12 * s.a[1]; b2 += m12 * s.a[0] + m22 * s.a[1]; }
    const det = a11 * a22 - a12 * a12; if (Math.abs(det) < 1e-6) return { err: 'its radial marks are parallel (no centre)' };
    const cx = (a22 * b1 - a12 * b2) / det, cy = (a11 * b2 - a12 * b1) / det; const sd = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
    const th = segs.map((s) => { const f = Math.hypot(s.a[0] - cx, s.a[1] - cy) > Math.hypot(s.b[0] - cx, s.b[1] - cy) ? s.a : s.b; return { v: s.v, t: (Math.atan2(f[1] - cy, f[0] - cx) * 180) / Math.PI }; }).sort((p, q) => p.v - q.v);
    let cw = 0, acw = 0;
    for (let i = 0; i < th.length; i++) for (let j = i + 1; j < th.length && j < i + 8; j++) { const dv = sd(th[j].v - th[i].v); if (Math.abs(dv) < 0.2 || Math.abs(dv) > 150) continue; const dt = sd(th[j].t - th[i].t); if (Math.abs(dt) < 0.05) continue; if (dt / dv > 0) cw++; else acw++; }
    if (!cw && !acw) return { err: 'its radial marks are too close together to measure a direction' };
    if (cw && acw && Math.min(cw, acw) > 0.05 * (cw + acw)) return { err: `its radial marks disagree (${cw} pairs clockwise, ${acw} anticlockwise)` };
    return { dir: cw > acw ? 'clockwise' : 'anticlockwise', n: segs.length };
  };
  /** Why a companion is not seen: display none, visibility, opacity, off screen, a clip, or covered. null when seen. */
  L.unseen = (el) => { if (!el.getClientRects().length) return 'not rendered (display: none)'; const cs = getComputedStyle(el); if (cs.visibility === 'hidden') return 'visibility: hidden';
    if (L.opacity(el) <= 0.01) return 'opacity 0'; const b = el.getBoundingClientRect();
    if (b.left < -0.5 || b.right > innerWidth + 0.5) return `off screen (x ${b.left.toFixed(0)}–${b.right.toFixed(0)} in ${innerWidth})`; if (b.top >= innerHeight - 24 || b.bottom <= 0) return `off screen (y ${b.top.toFixed(0)} in ${innerHeight})`;
    for (let a = el; a && a.nodeType === 1; a = a.parentElement) { const c = getComputedStyle(a); if (c.clipPath && c.clipPath !== 'none') return `clip-path on ${L.desc(a)}`; if (c.clip && c.clip !== 'auto') return `clip on ${L.desc(a)}`; }
    const x = (Math.max(0, b.left) + Math.min(innerWidth, b.right)) / 2, y = (Math.max(0, b.top) + Math.min(innerHeight, b.bottom)) / 2; const hit = document.elementFromPoint(x, y);
    if (hit && !el.contains(hit) && !hit.contains(el)) return `covered by ${L.desc(hit)} at its centre`; return null; };
  /** R-D, grid-bounds: the printed grid spans with a boundary one unit low. A span is a range A–B (–, — or "to") of two angles
      in one format (D°MM′ or D°MM′SS″; in a text, an element's text or an accessible attribute), or two angle-only
      texts side by side in one drawing (a ruler's end labels), whose length is within one unit of a grid step (the
      nakṣatra 13°20′, its half 6°40′ (a yoga in ½(Sun + Moon)), or a whole-arc-second division of the sign ≥ 30′:
      sign, pāda / navāṃśa, kakṣyā, D-n parts). It fails when an end is one unit below the grid and, moved up onto it,
      the span is exactly one step (a float split prints a boundary low, never high: an end one unit above the grid is
      an engine value truncated as the rule asks, e.g. 10's day range of e, 145°00′ to 146°01′). Written apart from the
      kit's K.audit.bounds (the gate does not trust the kit). */
  L.gridSpans = () => {
    const STEPS = [48000, 24000]; for (let n = 1; n <= 60; n++) if (108000 % n === 0) STEPS.push(108000 / n);
    const A = '(\\d{1,3})°(\\d{2})′(?:(\\d{2})″)?'; const re = new RegExp(`(?<![−\\-+\\d])${A}\\s*(?:–|—|to)\\s*${A}`, 'g'); const only = new RegExp(`^${A}$`);
    const sec = (d, m, s) => +d * 3600 + +m * 60 + (s === undefined ? 0 : +s);
    const fmt = (x, s) => `${Math.floor(x / 3600)}°${L.p2(Math.floor((x % 3600) / 60))}′${s ? `${L.p2(x % 60)}″` : ''}`;
    const judge = (a, b, s) => { const u = s ? 1 : 60; const d = b - a; if (d <= 0) return null;
      for (const S of STEPS) { if (Math.abs(d - S) > u) continue; const g = S === 48000 ? 12000 : S; const on = (x) => x % g === 0; const fix = (x) => (on(x) ? x : on(x + u) ? x + u : null); // one unit LOW only (R-D)
        const fa = fix(a), fb = fix(b); if (fa === null || fb === null || (fa === a && fb === b) || fb - fa !== S) continue; return `${fmt(fa, s)}–${fmt(fb, s)}`; }
      return null; };
    const out = []; const say = (txt, where, want) => out.push({ msg: `“${L.short(txt, 60)}” (${where}) prints a grid span with a boundary one unit low: the boundaries are ${want} (R-D: formatted from integer arc-minutes, never a split float)` });
    // one printed span is reported once: an element's text repeats what an element inside it already reported
    const hits = []; const scan = (text, where, el) => { for (const m of String(text).replace(/\s+/g, ' ').matchAll(re)) { const s = m[3] !== undefined; if (s !== (m[6] !== undefined)) continue; const w = judge(sec(m[1], m[2], m[3]), sec(m[4], m[5], m[6]), s); if (!w) continue;
      const key = `${m[0]}|${w}`; if (el && hits.some((h) => h.key === key && h.el !== el && el.contains(h.el))) continue; if (el) hits.push({ key, el }); say(m[0], where, w); } };
    for (const x of L.texts()) if (x.text.includes('°')) scan(x.text, x.where, x.node ? x.node.parentElement : null);
    // a range split over inline children (<span>A</span>–<span>B</span>): the text of the parent and grandparent (inner first)
    const els = new Set(); const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = wk.nextNode())) { if (!n.nodeValue.includes('°') || !n.parentElement || n.parentElement.closest('script, style')) continue; const p = n.parentElement; els.add(p); if (p.parentElement && p.parentElement !== document.body) els.add(p.parentElement); }
    const depth = (e) => { let k = 0; for (let a = e; a; a = a.parentElement) k++; return k; };
    for (const el of [...els].sort((a, b) => depth(b) - depth(a))) if (el.children.length) scan(el.textContent, L.desc(el), el);
    for (const sv of document.querySelectorAll('svg')) { const ts = [...sv.querySelectorAll('text')].map((t) => ({ t, m: only.exec(t.textContent.trim()) })).filter((o) => o.m);
      for (let i = 0; i + 1 < ts.length; i++) { const a = ts[i].m, b = ts[i + 1].m; const s = a[3] !== undefined; if (s !== (b[3] !== undefined)) continue; const w = judge(sec(a[1], a[2], a[3]), sec(b[1], b[2], b[3]), s);
        if (w) say(`${a[0]} … ${b[0]}`, `two angle-only labels side by side in one drawing, ${L.desc(sv)}`, w); } }
    return out;
  };
  return L;
}

/** The base checks every load runs (mode 'late': the subset that can change after ready, re-run ≥ 1.2 s later).
    Returns {fails: [{check, msg}], info}. */
function PAGE_BASE(L, job, mode, SPELL) {
  const fails = []; const late = mode === 'late'; const F = (check, msg) => fails.push(late ? { check: 'late', msg: `${check}: ${msg}` } : { check, msg });
  const V = window.__verify || {}; const I = V.instruments || {}; const q = new URLSearchParams(location.search); const J = window.J || {};
  const errs = (window.__errors || []).map((e) => String(e).split('\n')[0]); const info = { notes: [] };
  for (const e of late ? errs.slice(job.errs0 || 0) : errs) F('errors', e);
  info.errs0 = errs.length;
  const want = q.get('chart') || 'ref'; const st = V.state;
  if (!late) {
    const refused = !!(st && st.supported && !st.supported.includes(want === 'c1' ? 'ref' : want));
    if (refused) return { fails: [{ check: 'state', msg: `the page has no data for ?chart=${want} and fails closed (it declares ${st.supported.join(', ')})` }], info: { refused: true, state: st } };
    if (!st) F('state', 'the page did not boot through K.boot (__verify.state missing)');
    else if ((st.key || 'ref') !== (want === 'c1' ? 'ref' : want)) F('state', `asked ?chart=${want}, page shows ${st.key}`);
    if (devicePixelRatio !== job.scale) F('raster', `devicePixelRatio ${devicePixelRatio}, the load asked ${job.scale}x`);
    // __verify: instrument audits and the workspace audits (DESIGN §0: problems, chips, clipped, wrapped)
    const fault = /fault=/.test(location.search);
    for (const [id, v] of Object.entries(I)) {
      if (v.collapsed) continue;
      if (v.withheld && !fault) F('verify', `instrument ${id} withheld: ${v.withheld}`);
      for (const k of ['overlaps', 'clipped', 'crossings', 'unregistered', 'smallText', 'smallTargets']) if ((v[k] || 0) > 0) F('verify', `instrument ${id}: ${k} ${v[k]}`);
      if (v.scaled) F('verify', `instrument ${id}: drawing CSS-scaled (${v.scaled})`);
      if (v.widthErrMax > 0.25) F('verify', `instrument ${id}: text width error ${v.widthErrMax.toFixed(3)} px > 0.25`);
      if (v.planDriftMax > 0.5) F('verify', `instrument ${id}: text plan drift ${v.planDriftMax.toFixed(3)} px > 0.5`);
      if (v.angleErrMax > 0.01) F('verify', `instrument ${id}: T-ANG ${v.angleErrMax}° > 0.01°`);
      if (v.timeErrMax > 1000) F('verify', `instrument ${id}: T-TIME ${v.timeErrMax} ms > 1 s`);
      if ((v.problems || []).length) F('verify', `instrument ${id}: ${v.problems.length} audit problems (first: ${v.problems[0]})`);
    }
    // nothing audited: a failure, except on a page that declares an instrument view, outside it (its traditional default
    // view): there the waiver is recorded and the report fails it unless a load of that view audited the instrument
    const iv = st && st.instrumentView; const inView = iv && Object.entries(iv).every(([k, v]) => q.get(k) === String(v));
    if (!Object.keys(I).length) { if (iv && !inView) info.waived = true; else F('verify', `no instrument was audited${iv ? ` in its declared instrument view (${new URLSearchParams(iv)})` : ' (an instrument that is not the default view: declare K.boot(…, { instrumentView: { view: … } }))'}`); }
    info.audited = Object.entries(I).filter(([, v]) => !v.collapsed && v.counts && Object.keys(v.counts).length && typeof v.overlaps === 'number').map(([k]) => k);
    if ((V.problems || []).length) F('verify', `chart audits: ${V.problems.length} problems (first: ${V.problems[0]})`);
    if (V.chips) F('verify', `__verify.chips = ${V.chips}`);
    if ((V.clipped || []).length) F('verify', `clipped: ${V.clipped[0]}`); if ((V.wrapped || []).length) F('verify', `wrapped: ${V.wrapped[0]}`);
    if (!V.dataOk) F('data', 'data cross-checks (tools/gen.py) not ok for this state (__verify.dataOk false)');
    // audits: every open instrument card holds a drawing that the kit audited in full (T-COUNT, T-EQ, the audit keys,
    // a direction for every circular frame); the gate fails an audit that never ran, not only one that failed
    const circ = (v) => Object.entries(v.frames || {}).filter(([, k]) => ['sky', 'sun', 'count'].includes(k));
    for (const cd of L.openCards()) { const id = cd.dataset.inst; const v = I[id]; const sv = cd.querySelector('svg.inst');
      if (v && v.withheld) continue;
      if (!sv) { F('audits', `instrument ${id}: its card is open but holds no drawing (svg.inst)`); continue; }
      if (!v) { F('audits', `instrument ${id}: never audited (__verify.instruments.${id} missing: call K.audit.instrument and K.audit.eq)`); continue; }
      if (!v.counts || !Object.keys(v.counts).length) F('audits', `instrument ${id}: no T-COUNT counts (K.audit.instrument never ran, or its scene counted nothing)`);
      for (const k of ['overlaps', 'clipped', 'crossings', 'unregistered', 'smallText', 'smallTargets']) if (typeof v[k] !== 'number') F('audits', `instrument ${id}: audit ${k} missing (K.audit.instrument never ran)`);
      if (!(v.eqChecked > 0)) F('audits', `instrument ${id}: T-EQ checked ${v.eqChecked === undefined ? 'nothing (K.audit.eq never ran)' : '0 values'}; its [data-id] marks must equal the companion's cells`);
      for (const [nm] of circ(v)) if (!(v.directions || {})[nm]) F('audits', `instrument ${id}: circular frame ${nm} has no direction (T-DIR)`);
      // a mark that names a frame (data-fr) the scene never registered is checked by nothing (T-ANG / T-TIME skip it)
      const unreg = new Map(); for (const el of sv.querySelectorAll('[data-fr]')) { const fr = el.getAttribute('data-fr'); if (!(v.frames || {})[fr]) unreg.set(fr, (unreg.get(fr) || 0) + 1); }
      for (const [fr, k] of unreg) F('audits', `instrument ${id}: ${k} mark${k === 1 ? ' names' : 's name'} frame “${fr}” (data-fr) that its scene never registered (S.frame): T-ANG / T-TIME checked nothing there`);
      // T-ANG / T-TIME ran over every mark, fail closed (written apart from the kit's markAudit): each mark on a registered
      // frame carries the value that frame places, on a shape with a point to read; the kit's counters cover every one,
      // frame by frame. The built-in kinds (sky, sun, count, time, lon, ruler) and a page frame that turns (a direction)
      // are read by the kit's own geometry: a check(el) on such a frame never stands in for it (and never counts as
      // it). Only a page's own frame of any other kind is read through its check(el) ('hook').
      const BUILTIN = ['sky', 'sun', 'count', 'time', 'lon', 'ruler'];
      const want = { ang: 0, time: 0, hook: 0 }; const per = new Map(); const cant = new Map(); const hooks = new Set(v.frameChecks || []);
      const PT = ['line', 'circle', 'ellipse', 'path', 'polyline', 'polygon'];
      for (const el of sv.querySelectorAll('[data-fr]')) { const fr = el.getAttribute('data-fr'); const kind = (v.frames || {})[fr]; if (!kind) continue; const t = el.tagName.toLowerCase();
        const has = (k) => { const x = el.getAttribute(`data-${k}`); return x !== null && x !== '' && isFinite(+x); };
        // circular: sky, sun, or a page's own frame that turns (it has a direction: the loupe of 05, a magnified sky)
        const round = kind === 'sky' || kind === 'sun' || (!BUILTIN.includes(kind) && (v.directions || {})[fr] !== undefined);
        const w = kind === 'count' ? (t === 'line' && has('count') ? 'ang' : null) : round ? (has('lon') && PT.includes(t) ? 'ang' : null)
          : kind === 'time' ? (has('jd') && (PT.includes(t) || t === 'rect') ? 'time' : null) : kind === 'lon' || kind === 'ruler' ? (has('lon') && (PT.includes(t) || t === 'rect') ? 'ang' : null)
            : hooks.has(fr) ? 'hook' : null;
        if (w) { want[w]++; const p = per.get(fr) || { ang: 0, time: 0, hook: 0 }; p[w]++; per.set(fr, p); } else { const k = `“${fr}” (${kind}) <${t}>`; cant.set(k, (cant.get(k) || 0) + 1); } }
      for (const [k, n] of cant) F('audits', `instrument ${id}: ${n} mark${n === 1 ? '' : 's'} on frame ${k} that neither T-ANG nor T-TIME can check: a mark that names a frame carries the value it places (data-lon on sky / sun, data-count on a count line, data-jd on time, data-lon on lon / ruler) on a line, circle, path or poly (a rect on time / lon / ruler), or the page's own frame (of no built-in kind, not turning) gives check(el)`);
      const FM = v.frameMarks || {};
      (info.marks = info.marks || {})[id] = { drawn: want, cannot: [...cant.values()].reduce((a, b) => a + b, 0), angChecked: v.angChecked, timeChecked: v.timeChecked, hookChecked: v.hookChecked, extraChecked: v.extraChecked,
        frames: Object.fromEntries([...per].map(([fr, p]) => [fr, { drawn: p, kit: FM[fr] || null }])) };
      const SAY = [['ang', 'angChecked', 'T-ANG'], ['time', 'timeChecked', 'T-TIME'], ['hook', 'hookChecked', 'the frames’ own check(el)']];
      for (const [k, nm, say] of SAY)
        if (want[k] && !((v[nm] || 0) >= want[k])) F('audits', `instrument ${id}: ${say} checked ${typeof v[nm] === 'number' ? v[nm] : 'nothing (__verify has no count)'} of the ${want[k]} marks drawn on its frames (an audit that checked nothing, or a drawing the kit never audited)`);
      // frame by frame: one frame's checks never cover another's marks (a page frame's check(el) cannot hide a sky mark
      // the kit never measured)
      for (const [fr, p] of per) for (const [k, , say] of SAY) { const got = (FM[fr] || {})[k];
        if (p[k] && !((got || 0) >= p[k])) F('audits', `instrument ${id}: ${say} checked ${typeof got === 'number' ? got : 'nothing (__verify has no frameMarks count)'} of the ${p[k]} marks drawn on frame “${fr}” (${(v.frames || {})[fr]})`); } }
    const use = V.use || {};
    if (use.circleFrames > 0 && !Object.values(I).some((v) => circ(v).length)) F('audits', `the page built ${use.circleFrames} circular frame(s) (K.frame.circle) but no instrument registered one with S.frame (T-DIR cannot be measured)`);
    // T-STATE, unknown birth time: no Lagna, no bhāva, nothing that depends on the time is guessed (engine
    // indeterminate: the noon Lagna and the noon values of a graha whose sign, nakṣatra or pāda is undetermined)
    if (want === 'unknown') {
      const S = window.INST && window.INST.states && window.INST.states.unknown; const e = S && S.engine;
      if (!e) F('T-STATE', 'no engine data for the unknown state (INST.states.unknown.engine)'); else {
        const ind = new Set(e.indeterminate || []);
        for (const el of document.querySelectorAll('svg.inst .lg-l, svg.inst [data-id="As"], svg.inst [data-gid="As"], svg.inst .as')) if (L.vis(el)) { F('T-STATE', `a Lagna mark is drawn with the birth time unknown: <${L.desc(el)}> “${L.short(el.textContent || el.getAttribute('aria-label') || '', 30)}”`); break; }
        for (const t of document.querySelectorAll('[data-mount="companionChart"] svg text')) if (t.textContent.trim() === 'As' && L.vis(t)) { F('T-STATE', 'the companion chart draws an As (Lagna) token with the birth time unknown'); break; }
        for (const el of document.querySelectorAll('[data-id="As"][data-lon], [data-id="As"][data-sign], [data-id="As"][data-nak]')) { F('T-STATE', `<${L.desc(el)} data-id="As"> carries a Lagna value (data-lon/sign/nak) with the birth time unknown`); break; }
        const und = Object.keys(e.bodies || {}).filter((id) => ['sign', 'nakshatra', 'pada'].some((k) => ind.has(`bodies.${id}.${k}`)));
        const gname = (id) => (J.GR && J.GR[id] ? J.GR[id].iast : id);
        const texts = L.texts(); const noon = [{ what: 'the noon Lagna', s: L.dms(e.lagna.lon) }, ...und.map((id) => ({ what: `${gname(id)}'s noon longitude`, s: L.dms(e.bodies[id].lon) }))];
        for (const n of noon) { const hit = texts.find((x) => x.text.includes(n.s)); if (hit) F('T-STATE', `${n.what} ${n.s} is shown with the birth time unknown (${hit.where}: “${L.around(hit.text, n.s)}”)`); }
        for (const id of und) { if (!J.NAK) break; const b = e.bodies[id]; const nk = J.NAK[b.nakshatra.index].iast; const re = new RegExp(`${nk},?( pāda| pada)? ${b.nakshatra.pada}(?![\\d°])`);
          const own = [...document.querySelectorAll(`.irow tr[data-id="${id}"], svg.inst [data-id="${id}"], svg.inst [data-gid="${id}"]`)].flatMap((el) => [el.textContent, el.getAttribute('aria-label'), el.getAttribute('title')]).concat([...document.querySelectorAll('[id^="sl-"] li')].map((li) => li.textContent).filter((s) => s.startsWith(`${gname(id)}:`)));
          const hit = own.find((s) => s && re.test(s)); if (hit) F('T-STATE', `${gname(id)}'s noon pāda (${nk} ${b.nakshatra.pada}) is shown with its pāda undetermined: “${L.short(hit, 70)}”`); }
        for (const id of und) for (const m of document.querySelectorAll(`svg.inst text[data-id="${id}"]`)) { const lon = m.dataset.lon;
          if (lon !== undefined && !lon.includes('..')) F('T-STATE', `the instrument draws ${id} at one longitude (${lon}) with its position undetermined (draw its day range, data-lon "lo..hi")`);
          const row = document.querySelector(`.irow tr[data-id="${id}"]`);
          if (row) for (const k of ['lon', 'sign', 'nak']) if (m.dataset[k] !== undefined && row.dataset[k] !== m.dataset[k]) F('T-STATE', `${id}.${k}: the instrument draws ${m.dataset[k]}, the companion ${row.dataset[k]} (one undetermined value, two answers)`); }
      }
    }
    // T-DIR (I2): measured from the drawn radial marks; the companion chart reads in the style the load asked for
    const STY = { south: 'clockwise', north: 'anticlockwise', east: 'anticlockwise' }; const qsty = q.get('style'), wd = q.get('wheelDir');
    const comps = [...document.querySelectorAll('[data-mount="companionChart"]')].filter((el) => el.getClientRects().length);
    if (STY[qsty]) for (const cm of comps) { if (cm.dataset.style !== qsty) F('T-DIR', `the companion chart is ${cm.dataset.style} under ?style=${qsty}`); const sv = cm.querySelector('svg.chart'); if (sv && !sv.classList.contains(qsty)) F('T-DIR', `the companion chart draws <svg class="${sv.getAttribute('class')}"> under ?style=${qsty}`); }
    const style = STY[qsty] ? qsty : comps[0] && STY[comps[0].dataset.style] ? comps[0].dataset.style : 'north';
    const wantDir = wd === 'clockwise' || wd === 'anticlockwise' ? wd : STY[style]; info.tdir = [];
    for (const cd of L.openCards()) { const id = cd.dataset.inst; const v = I[id] || {}; const sv = cd.querySelector('svg.inst'); if (!sv) continue;
      for (const [fr] of circ(v)) { const m = L.measureDir(sv, fr, v.frames[fr]); info.tdir.push({ id, fr, ...m });
        if (m.err) F('T-DIR', `instrument ${id}: frame ${fr}: ${m.err}`); else if (m.dir !== wantDir) F('T-DIR', `instrument ${id}: frame ${fr} turns ${m.dir} on screen (${m.n} radial marks); beside a ${style} chart${wd ? ` with wheelDir=${wd}` : ''} it must turn ${wantDir} (I2)`); } }
    info.wheel = Object.values(I).some((v) => circ(v).length) || (use.circleFrames || 0) > 0;
    // T-TRAD (I1): every row keeps its traditional companion visible at its designed width, the default segment trad
    // (?bare=1 is the blind-read view, T-COMP: the instrument alone, by design)
    if (q.get('bare') !== '1') for (const row of document.querySelectorAll('.irow')) { const ic = row.querySelector('.icard[data-inst]'); const rn = ic ? `row of ${ic.dataset.inst}` : 'row';
      if (row.classList.contains('ic-solo') && row.dataset.solo !== 'trad') F('T-TRAD', `${rn}: the segment opens on ${row.dataset.solo}; the traditional view is the default (I1)`);
      const comp = [...row.children].filter((k) => !k.matches('.icard, .ic-solobar')).flatMap((k) => [k, ...k.querySelectorAll('[data-min-w]')]).filter((k) => k.dataset.minW !== undefined);
      if (!comp.length) { F('T-TRAD', `${rn}: no traditional companion beside the instrument (an element with data-min-w outside the card)`); continue; }
      for (const c of comp) { const nm = c.getAttribute('aria-label') || c.dataset.companion || L.desc(c); const why = L.unseen(c); if (why) { F('T-TRAD', `${rn}: companion “${nm}” is not visible: ${why}`); continue; }
        const w = c.getBoundingClientRect().width; if (w < +c.dataset.minW - 0.5) F('T-TRAD', `${rn}: companion “${nm}” is ${w.toFixed(1)} px wide, designed ${c.dataset.minW} px (I1)`); } }
    // spelling (ruling 14) in everything a reader gets
    const seen = new Set();
    for (const x of L.texts()) for (const r of SPELL) for (const m of x.text.matchAll(new RegExp(r.src, r.flags))) { if (r.want && m[0].toLowerCase() === r.want.toLowerCase()) continue;
      if (r.ident && /^[a-z]+$/.test(m[0]) && /^(?:[._A-Z]|\s*[=:])/.test(x.text.slice(m.index + m[0].length))) continue; // an engine key (`cheshta.method`)
      const k = `${m[0]}|${x.where}`; if (seen.has(k)) continue; seen.add(k); F('spelling', `“${m[0]}”${r.want ? ` (write ${r.want})` : ''} in ${x.where}: ${r.why}`); }
  }
  // grid-bounds (R-D): every printed grid span (a range A–B, or the two angle-only end labels of a ruler) is exact; a
  // boundary split from a float prints one unit low (226°39′–240°00′ for Jyeṣṭhā, 226°40′–240°00′)
  { const gb = new Set(); for (const p of L.gridSpans()) if (!gb.has(p.msg)) { gb.add(p.msg); F('grid-bounds', p.msg); } }
  // I4, text ≥ 10 px as drawn: every SVG text in the cards, the page-made instrument UI, the rows and the inspector's
  // drawings (its pāda ruler: the kit patches it to 10 px) (the companion chart excepted: the Observatory's DESIGN
  // §6.8.1 markers, listed as a note; in the inspector, so are an Observatory chart and the chart legend's keys of
  // those markers, R-A), every HTML text in the cards, UI and rows; a drawing is never scaled (CTM 1)
  const small = new Map(); let exempt = 0; let exemptIns = 0;
  for (const t of document.querySelectorAll('.icard svg text, .icard svg tspan, [data-inst-ui] svg text, .irow svg text, .irow svg tspan, .ic-solobar svg text, .inspector svg text, .inspector svg tspan')) {
    if (!t.textContent.trim() || !t.getClientRects().length || getComputedStyle(t).visibility === 'hidden') continue; const z = L.renderedPx(t);
    if (z >= 9.995) continue; if (t.closest('[data-mount="companionChart"] svg.chart') && !t.closest('svg.inst')) { exempt++; continue; }
    if (t.closest('.inspector') && !t.closest('.icard, [data-inst-ui], .irow, .ic-solobar, svg.inst') && t.closest('svg.chart, .legend[aria-label="Chart legend"]')) { exemptIns++; continue; }
    small.set(`svg|${t.textContent.trim()}|${z.toFixed(2)}`, `“${L.short(t.textContent, 20)}” (svg ${L.desc(t)}${t.closest('svg.inst') ? '' : ', not an instrument drawing'}) at ${z.toFixed(2)} px`); }
  if (exempt && !late) info.notes.push(`text-10px: the companion chart (Observatory chart.js, DESIGN §6.8.1 size classes) draws its R / C markers under 10 px; outside the instruments, not failed here: closed by ruling R-A (the port draws every chart with the app's ChartView and its marker minimums; INSTRUMENTS-PORT §9.2)`);
  if (exemptIns && !late) info.notes.push(`text-10px: the inspector shows an Observatory chart or its chart legend (chart.js, components.js legend: the R / C and sign-number keys, DESIGN §6.8.1) under 10 px; outside the instruments, not failed here: closed by ruling R-A (the port draws every chart with the app's ChartView and its marker minimums; INSTRUMENTS-PORT §9.2)`);
  const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { const el = n.parentElement; if (!n.nodeValue.trim() || !el || el.closest('svg, .sr-only, script, style, title')) continue; if (!el.closest('.icard, [data-inst-ui], .ic-solobar, .irow')) continue;
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue; const z = L.renderedPx(el); if (z < 9.995) small.set(`html|${L.desc(el)}|${z.toFixed(2)}`, `“${L.short(n.nodeValue, 20)}” (${L.desc(el)}) at ${z.toFixed(2)} px`); }
  for (const m of small.values()) F('text-10px', m);
  for (const sv of document.querySelectorAll('svg.inst')) { if (!sv.getClientRects().length) continue; const m = sv.getScreenCTM(); const k = m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1;
    if (Math.abs(k - 1) > 0.001) F('text-10px', `instrument ${sv.dataset.inst || '?'} is drawn at scale ${k.toFixed(3)} (CSS transform, zoom or viewBox); drawings are measured mounts, never scaled (I4)`); }
  // no ellipsis anywhere (a fractional cut draws the "…" too), and no text ending in one
  for (const el of document.querySelectorAll('body *')) { if (el.closest('svg')) continue; const cs = getComputedStyle(el); if (cs.textOverflow !== 'ellipsis' || !el.textContent.trim() || !el.getClientRects().length) continue;
    const f = L.fit(el); if (f && f.over > 0.05) F('ellipsis', `“${L.short(el.textContent, 32)}” (${L.desc(el)}) cut by text-overflow: needs ${f.need} px, has ${f.have}`); }
  const wk2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while ((n = wk2.nextNode())) { const v = n.nodeValue.trim(); if (/(…|\.\.\.)$/.test(v) && n.parentElement && !n.parentElement.closest('script, style, title')) F('ellipsis', `text ends in an ellipsis: “${v.slice(-32)}”`); }
  // clipped: every clipping box (overflow hidden / clip) in the instruments, their UI, the rows and the caption
  // rows whose text does not fit (0.05 px); every instrument text inside its drawing
  const cl = new Set();
  for (const sc of document.querySelectorAll('.icard, [data-inst-ui], [data-role], .ic-solobar, .irow, .ptable td, .kv dd, .slot-h .r2, .slot-h .r1 .h-note')) for (const el of [sc, ...sc.querySelectorAll('*')]) {
    if (cl.has(el)) continue; cl.add(el); if (el.closest('svg, .sr-only')) continue; const cs = getComputedStyle(el);
    if (!['hidden', 'clip'].includes(cs.overflowX) || cs.textOverflow === 'ellipsis' || !el.getClientRects().length || cs.visibility === 'hidden') continue;
    const f = L.fit(el); if (f && f.over > 0.05) F('clipped', `“${L.short(el.textContent, 32)}” (${L.desc(el)}): text needs ${f.need} px, the box has ${f.have} px`); }
  for (const sv of document.querySelectorAll('svg.inst')) { if (!sv.getClientRects().length) continue; const s = sv.getBoundingClientRect();
    for (const t of sv.querySelectorAll('text')) { if (!t.textContent.trim() || !t.getClientRects().length) continue; const r = t.getBoundingClientRect();
      if (r.left < s.left - 0.05 || r.top < s.top - 0.05 || r.right > s.right + 0.05 || r.bottom > s.bottom + 0.05) F('clipped', `“${L.short(t.textContent, 24)}” leaves the drawing of ${sv.dataset.inst || '?'} (${r.left.toFixed(1)}, ${r.top.toFixed(1)}, ${r.right.toFixed(1)}, ${r.bottom.toFixed(1)} in ${s.left.toFixed(1)}, ${s.top.toFixed(1)}, ${s.right.toFixed(1)}, ${s.bottom.toFixed(1)})`); } }
  // pointer targets ≥ 24 × 24 px or spaced (WCAG 2.5.8): the instruments, their chrome, the rows (companions
  // included) and the time bar's steps; aria-hidden does not exempt a target, and a drawing with targets is not hidden
  const scope = ['.icard', '.irow', '[data-inst-ui]', '.ic-solobar']; const sel = L.TARGETS.split(', ').flatMap((t) => scope.map((s) => `${s} ${t}`)).join(', ') + ', .timebar .tb-nav button';
  const tg = [...new Set(document.querySelectorAll(sel))].map((el) => ({ el, b: el.getBoundingClientRect() })).filter((t) => t.b.width > 0 && t.b.height > 0 && getComputedStyle(t.el).visibility !== 'hidden' && getComputedStyle(t.el).display !== 'none' && getComputedStyle(t.el).pointerEvents !== 'none');
  for (const sv of document.querySelectorAll('svg.inst')) { const n2 = tg.filter((t) => sv.contains(t.el)).length; if (n2 && sv.closest('[aria-hidden="true"]')) F('targets-24px', `instrument ${sv.dataset.inst || '?'}: the drawing is aria-hidden but holds ${n2} pointer targets`); }
  const sm = tg.filter((t) => t.b.width < 23.99 || t.b.height < 23.99);
  const meets = (cx, cy, b) => { const x = Math.max(b.left, Math.min(cx, b.right)), y = Math.max(b.top, Math.min(cy, b.bottom)); return Math.hypot(x - cx, y - cy) < 12; };
  const tgBad = new Map(); for (const t of sm) { const cx = t.b.left + t.b.width / 2, cy = t.b.top + t.b.height / 2;
    if (tg.some((o) => o !== t && !o.el.contains(t.el) && !t.el.contains(o.el) && meets(cx, cy, o.b)) || sm.some((o) => o !== t && Math.hypot(o.b.left + o.b.width / 2 - cx, o.b.top + o.b.height / 2 - cy) < 24)) {
      const k = L.desc(t.el); if (!tgBad.has(k)) tgBad.set(k, `${k} “${L.short(L.name(t.el) || t.el.getAttribute('class') || '', 28)}” ${t.b.width.toFixed(1)} × ${t.b.height.toFixed(1)} px, crowded`); } }
  for (const m of tgBad.values()) F('targets-24px', m);
  Object.assign(info, { ids: Object.keys(I), sizes: [innerWidth, innerHeight, devicePixelRatio], state: st, readyMs: V.readyMs, use: V.use, paint: V.paint,
    firstPaint: Object.fromEntries(Object.entries(I).map(([k, v]) => [k, v.firstPaintMs])) });
  return { fails, info };
}
/** Copy as text = the spoken list, through the card's own Copy button; the spoken list covers every drawn mark: each
    [data-id] text of the drawing has a line that names it and states its value (dm of data-lon, both ends of a range,
    the sign and nakṣatra names of data-sign / data-nak), and there are at least as many lines as marks. */
async function PAGE_COPY(L) {
  const fails = []; const F = (check, msg) => fails.push({ check, msg }); const J = window.J || {}; let n = 0;
  const cards = [...document.querySelectorAll('.icard[data-inst]')]; if (!cards.length) F('copy=spoken', 'no instrument card (K.card) on the page');
  for (const cd of cards) { const id = cd.dataset.inst; const b = cd.querySelector(`[data-copy="${id}"]`); if (!b) { F('copy=spoken', `instrument ${id}: no Copy as text button (K.card)`); continue; }
    window.__clip = undefined; if (window.__verify) window.__verify.copied = null; b.click(); await new Promise((r) => setTimeout(r, 20)); n++;
    const got = window.__clip !== undefined ? window.__clip : ((window.__verify || {}).copied || {}).text;
    const ul = document.getElementById(`sl-${id}`); const lines = ul ? [...ul.querySelectorAll('li')].map((li) => li.textContent) : null; const spoken = lines && lines.join('\n');
    if (!got) F('copy=spoken', `instrument ${id}: Copy as text copied nothing`); else if (spoken === null) F('copy=spoken', `instrument ${id}: no spoken list #sl-${id}`); else if (got !== spoken) F('copy=spoken', `instrument ${id}: Copy as text ≠ spoken list (${got.length} vs ${spoken.length} chars)`);
    const sv = cd.querySelector('svg.inst[role]'); if (sv && sv.getAttribute('aria-describedby') !== `sl-${id}`) F('copy=spoken', `instrument ${id}: drawing aria-describedby=${sv.getAttribute('aria-describedby')}, not sl-${id}`);
    if (!lines || cd.classList.contains('ic-collapsed') || !L.vis(cd)) continue;
    const marks = []; const keys = new Set();
    for (const m of cd.querySelectorAll('svg.inst text[data-id]')) { if (!m.textContent.trim() || !L.vis(m)) continue; const k = `${m.dataset.id}|${m.dataset.lon}`; if (keys.has(k)) continue; keys.add(k); marks.push(m); }
    if (lines.length < marks.length) F('spoken-coverage', `instrument ${id}: ${lines.length} spoken line${lines.length === 1 ? '' : 's'} for ${marks.length} drawn marks`);
    const nm = (list, k) => String(k).split('|').filter((x) => x !== '').map((x) => (list && list[+x] ? list[+x].iast : null)).filter(Boolean);
    for (const m of marks) { const mid = m.dataset.id; const g = J.GR && J.GR[mid];
      const names = [m.textContent.trim(), m.dataset.name, g && g.iast, g && g.en, mid].filter((x) => x && x.length >= 2);
      const vals = []; const lon = m.dataset.lon;
      if (lon !== undefined && lon !== '') { if (lon.includes('..')) { const [a, z] = lon.split('..').map(Number); vals.push(L.dm(a), L.dm(z)); } else if (isFinite(+lon)) vals.push(L.dm(+lon)); }
      if (m.dataset.sign !== undefined) vals.push(...nm(J.SIGNS, m.dataset.sign)); if (m.dataset.nak !== undefined) vals.push(...nm(J.NAK, m.dataset.nak));
      if (!lines.some((li) => names.some((w) => L.word(li, w)) && vals.every((v) => li.includes(v)))) F('spoken-coverage', `instrument ${id}: the drawn mark ${mid} (“${L.short(m.textContent, 16)}”${vals.length ? ` ${vals.join(', ')}` : ''}) has no spoken line naming it with ${vals.length ? 'that value' : 'its name'}`); } }
  return { fails, n };
}
function PAGE_LABELS() {
  const fails = []; const F = (msg) => fails.push({ check: 'labels-hi', msg });
  if (document.documentElement.dataset.labels !== 'hi') F('?labels=hi did not reach the kit (html[data-labels])');
  for (const sv of document.querySelectorAll('svg.inst')) { if (!sv.getClientRects().length) continue; const id = sv.dataset.inst; const ts = [...sv.querySelectorAll('text')];
    const dv = ts.filter((t) => /[ऀ-ॿ]/.test(t.textContent)); if (!dv.length) F(`instrument ${id}: no Devanagari label under ?labels=hi (K.label)`);
    const nolang = dv.filter((t) => !t.closest('[lang="sa-Deva"], [lang="hi"]')); if (nolang.length) F(`instrument ${id}: ${nolang.length} Devanagari texts without lang="sa-Deva" (first “${nolang[0].textContent.slice(0, 12)}”)`); }
  return { fails };
}
/** Reduced motion: the duration tokens are 0; nothing moved in the 500 ms after ready; each real motion the page
    declares (window.__motion triggers, the __perf scrub) lands in one step (the drawing is the same on 3 frames after
    it) and leaves nothing moving (no mutation for 500 ms after). */
async function PAGE_REDUCED(L) {
  const fails = []; const F = (msg) => fails.push({ check: 'reduced-motion', msg }); const cs = getComputedStyle(document.documentElement);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) F('prefers-reduced-motion did not apply');
  for (const k of ['quick', 'fast', 'base', 'slow', 'shift', 'morph', 'explain']) { const v = cs.getPropertyValue(`--dur-${k}`).trim(); if (v && parseFloat(v) !== 0) F(`--dur-${k} is ${v} under reduced motion`); }
  const G = window.__gate || { log: [] }; const early = G.log.filter((m) => m.t <= 500);
  if (early.length) F(`${early.length} DOM mutations in the 500 ms after ready, with no input (first: ${early[0].type} ${early[0].attr} on ${early[0].el} at +${early[0].t} ms)`);
  const raf = G.raf || requestAnimationFrame; const frame = () => new Promise((r) => raf(() => r())); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const snap = () => [...document.querySelectorAll('svg.inst')].map((s) => { let tr = ''; for (let e = s; e && e.nodeType === 1 && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); tr += `${c.transform}|${c.scale}|${c.rotate}|${c.translate}|${c.opacity};`; } return `${tr}#${hash(s.outerHTML)}`; }).join('||');
  const quiet = async (ms) => { let n = 0; const mo = new MutationObserver((l) => { n += l.length; }); mo.observe(document.getElementById('root') || document.body, { subtree: true, childList: true, attributes: true, characterData: true }); await sleep(ms); mo.disconnect(); return n; };
  if (window.K && K.motion && K.motion.run) { const seen = []; K.motion.run('gate:reduced', 'MORPH', 0, 1, (v) => seen.push(v)); await sleep(60);
    if (window.__verify && window.__verify.instruments) delete window.__verify.instruments.gate;
    if (!seen.length || seen[seen.length - 1] !== 1) F(`a kit MORPH did not land (values ${seen.slice(0, 4).join(', ')})`); else if (seen.length > 1) F(`a kit MORPH ran ${seen.length} frames under reduced motion (want 1)`); }
  const P = window.__perf || {}; const M = window.__motion || {}; const trig = Object.entries(M).filter(([, f]) => typeof f === 'function');
  if (P.morph && !trig.length) F('window.__perf.morph is set but the page declares no window.__motion triggers (one per MORPH / SHIFT a user can start)');
  const steps = trig.map(([k, f]) => [`__motion.${k}`, f]); if (typeof P.scrub === 'function') steps.push(['__perf.scrub', () => P.scrub(1, 2)]);
  for (const [nm, f] of steps) {
    // it lands in one step: the drawing changes once (a scrub lands on the next frame) and then holds for 3 frames
    const s0 = snap(); try { f(); } catch (e) { F(`${nm} threw: ${e.message}`); continue; }
    let s1 = snap(); for (let k = 0; s1 === s0 && k < 10; k++) { await frame(); s1 = snap(); }
    if (s1 === s0) { F(`${nm} changed nothing in the drawing (10 frames)`); continue; }
    for (let i = 1; i <= 3; i++) { await frame(); if (snap() !== s1) { F(`${nm} under reduced motion: the drawing changed again ${i} frame${i === 1 ? '' : 's'} after it landed (it must land in one step)`); break; } }
    await frame(); await frame(); // the layout it caused settles (a companion re-mounted for a new size), then nothing moves
    const n = await quiet(500); if (n) F(`${nm}: ${n} DOM mutations in the 500 ms after it landed (under reduced motion nothing moves)`);
  }
  if (typeof P.reset === 'function') P.reset();
  await sleep(60); const an = document.getAnimations().filter((a) => a.playState === 'running'); if (an.length) F(`${an.length} CSS animations running under reduced motion`);
  if (window.K && K.motion && K.motion.active && K.motion.active.size) F(`${K.motion.active.size} kit tweens still running after the motions under reduced motion`);
  return { fails, steps: steps.map((s) => s[0]) };
}
/** Increase Contrast: the token steps, and every stroke of every drawing ≥ 3:1 against --chart-fill (its colour
    composited with its opacities; a knockout stroke in the fill colour itself draws nothing and is skipped). */
function PAGE_CONTRAST(L) {
  const fails = []; const F = (msg) => fails.push({ check: 'contrast', msg }); const cs = getComputedStyle(document.documentElement);
  if (!matchMedia('(prefers-contrast: more)').matches) F('prefers-contrast: more did not apply');
  const t2 = cs.getPropertyValue('--text-2').trim();
  for (const k of ['--text-3', '--text-4']) if (cs.getPropertyValue(k).trim() !== t2) F(`${k} is ${cs.getPropertyValue(k).trim()}, not --text-2 (${t2}) under Increase Contrast`);
  if (cs.getPropertyValue('--chart-line').trim() !== cs.getPropertyValue('--chart-frame').trim()) F('--chart-line does not step up to --chart-frame');
  if (cs.getPropertyValue('--link-tint').trim() && cs.getPropertyValue('--link-tint').trim() !== cs.getPropertyValue('--link-solid').trim()) F('--link-tint does not step up to --link-solid');
  const bad = new Map(); let n = 0;
  for (const sv of document.querySelectorAll('svg.inst')) { if (!sv.getClientRects().length) continue; const bg = L.token(sv, '--chart-fill');
    for (const el of sv.querySelectorAll('line, path, circle, rect, polyline, polygon, ellipse')) {
      if (el.closest('defs, clipPath, mask, pattern') || el.classList.contains('hit') || !el.getClientRects().length) continue; const c = getComputedStyle(el);
      if (c.stroke === 'none' || c.stroke.startsWith('url') || parseFloat(c.strokeWidth) === 0 || c.visibility === 'hidden' || c.display === 'none') continue;
      const col = L.rgba(c.stroke); let a = col[3] * parseFloat(c.strokeOpacity || 1); for (let e = el; e && e !== sv.parentElement; e = e.parentElement) a *= parseFloat(getComputedStyle(e).opacity);
      if (a > 0.999 && Math.abs(col[0] - bg[0]) + Math.abs(col[1] - bg[1]) + Math.abs(col[2] - bg[2]) < 2) continue; // knockout
      n++; const r = L.ratio(L.over(col, a, bg), bg); if (r < 3) { const k = `${sv.dataset.inst}|${el.getAttribute('class')}`; const o = bad.get(k) || { n: 0, r, cls: el.getAttribute('class'), id: sv.dataset.inst, col: c.stroke, a }; o.n++; o.r = Math.min(o.r, r); bad.set(k, o); } } }
  for (const o of bad.values()) F(`instrument ${o.id}: ${o.n} stroke${o.n === 1 ? '' : 's'} .${String(o.cls || '').split(' ').join('.')} at ${o.r.toFixed(2)}:1 against --chart-fill (${o.col}, opacity ${o.a.toFixed(2)}); ≥ 3:1 under Increase Contrast`);
  return { fails, strokes: n };
}
/** Token colours inside the first drawing and their contrast against --chart-fill (the contrast job compares them with
    and without prefers-contrast: more: each must step up, or already be ≥ 3:1). */
function PAGE_TOKENS(L, names) {
  const sv = [...document.querySelectorAll('svg.inst')].find((s) => s.getClientRects().length); if (!sv) return null; const bg = L.token(sv, '--chart-fill'); const out = {};
  for (const k of names) { const c = L.token(sv, k); out[k] = c[3] < 0.001 ? null : +L.ratio(L.over(c, c[3], bg), bg).toFixed(3); }
  return out;
}
function PAGE_BARE() {
  const fails = []; const F = (msg) => fails.push({ check: 'bare', msg }); const vis = (el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  for (const sel of ['.ic-rule', '.icard .ic-h .h-note', '[data-role="legend"]', '[data-role="caption"]', 'svg.inst .cap-t', '.irow > :not(.icard):not(.ic-solobar)', '.inspector'])
    for (const el of document.querySelectorAll(sel)) if (vis(el) && (el.textContent.trim() || el.querySelector('svg, table'))) { F(`${sel} still visible under ?bare=1 (“${el.textContent.trim().slice(0, 24)}”)`); break; }
  const shown = [...document.querySelectorAll('svg.inst')].filter(vis); if (!shown.length) F('no instrument visible under ?bare=1');
  return { fails };
}
/** T-IDLE (I5): with the clock frozen and no input, nothing changes for 3 s after ready: no DOM mutation, no
    animation-frame loop, no running animation, no new error. */
function PAGE_IDLE() {
  const fails = []; const F = (msg) => fails.push({ check: 'T-IDLE', msg }); const G = window.__gate;
  if (!G || G.ready === null) { F('the gate recorder never saw data-ready'); return { fails }; }
  const m = G.log.filter((x) => x.t <= 3000); if (m.length) F(`${m.length}${G.log.length >= 400 ? '+' : ''} DOM mutations in the 3 s after ready with no input (first: ${m[0].type}${m[0].attr ? ` ${m[0].attr}` : ''} on ${m[0].el} at +${m[0].t} ms); an instrument following now updates at most once a minute`);
  const r = G.rafs.filter((t) => t <= 3000); if (r.length > 4) F(`${r.length} animation frames requested in the 3 s after ready with no input (a loop is running)`);
  const an = document.getAnimations().filter((a) => a.playState === 'running'); if (an.length) F(`${an.length} animations running while idle`);
  const e = (window.__errors || []).slice(G.errs0).map((x) => String(x).split('\n')[0]); for (const x of e) F(`error while idle: ${x}`);
  return { fails, muts: m.length, rafs: r.length };
}
/** One focus-sweep probe of document.activeElement. */
function PAGE_FOCUS(L) {
  const a = document.activeElement; if (!a || a === document.body) return { where: 'body' };
  const b = a.getBoundingClientRect(); const sv = a.closest('svg.inst');
  const key = `${L.desc(a)}|${L.name(a).slice(0, 40)}|${Math.round(b.left)},${Math.round(b.top)}`;
  return { where: a.closest('main.canvas') ? 'canvas' : 'chrome', key, name: L.name(a), tag: a.tagName.toLowerCase(), expanded: a.getAttribute('aria-expanded'),
    svg: sv ? sv.dataset.inst || 'inst' : null, svgTargets: sv ? sv.querySelectorAll('[tabindex]').length : 0, rect: { x: b.left, y: b.top, w: b.width, h: b.height } };
}

/* ---------------------------------------------------------------------------------------------
   Job runners
   --------------------------------------------------------------------------------------------- */
async function runJob(job) {
  const res = { job, ran: [], fails: [], info: {} }; const fail = (check, msg) => res.fails.push({ check, msg });
  const win = await open(job); const wc = win.webContents;
  try {
    const ok = await wc.executeJavaScript("document.documentElement.dataset.ready === '1'"); res.ran.push('ready');
    if (!ok) { fail('ready', 'data-ready never became 1 (15 s)'); res.ran.push('errors'); for (const e of await wc.executeJavaScript('(window.__errors || []).map(String)')) fail('errors', e.split('\n')[0]); return res; }
    const base = await js(wc, PAGE_BASE, job, 'base', SPELL); res.info = base.info; res.fails.push(...base.fails); if (base.info.refused) { res.ran.push('state'); return res; }
    res.ran.push('raster', 'errors', 'verify', 'audits', 'data', 'state', 'text-10px', 'ellipsis', 'clipped', 'targets-24px', 'T-TRAD', 'T-DIR', 'spelling', 'grid-bounds');
    if (job.query.chart === 'unknown') res.ran.push('T-STATE');
    if (job.checks.includes('idle')) { await untilReadyPlus(wc, 3100); const r = await js(wc, PAGE_IDLE); res.fails.push(...r.fails); res.ran.push('T-IDLE'); res.info.idle = { muts: r.muts, rafs: r.rafs }; }
    // late: ≥ 1.2 s after ready, what can change on its own is checked again (errors, text, ellipsis, clips, targets)
    await untilReadyPlus(wc, 1200); const lt = await js(wc, PAGE_BASE, { ...job, errs0: base.info.errs0 }, 'late', SPELL); res.ran.push('late');
    const known = new Set(base.fails.map((f) => `${f.check}: ${f.msg}`)); for (const f of lt.fails) if (!known.has(f.msg)) res.fails.push(f);
    if (job.shot) await shoot(win, `${job.slug} ${job.name}`, job, fail);
    // reduced motion before Copy as text (its 1.2 s check mark would be a mutation in the quiet windows)
    if (job.checks.includes('reduced')) await REDUCED(win, job, res);
    const e0 = await wc.executeJavaScript('(window.__errors || []).length');
    const cp = await js(wc, PAGE_COPY); res.fails.push(...cp.fails); res.ran.push('copy=spoken', 'spoken-coverage');
    const after = await wc.executeJavaScript(`(window.__errors || []).slice(${e0}).map(String)`); for (const e of after) fail('errors', `after Copy as text: ${e.split('\n')[0]}`);
    for (const ck of job.checks) if (CHECKS[ck]) await CHECKS[ck](win, job, res, fail);
  } catch (e) { fail('worker', `${job.name}: ${e && e.message}`); }
  finally { win.destroy(); }
  return res;
}
/** Reduced motion (run in runJob before Copy as text: its 1.2 s check mark would be a mutation in the quiet windows). */
async function REDUCED(win, job, res) {
  const wc = win.webContents; const e0 = await wc.executeJavaScript('(window.__errors || []).length'); const r = await js(wc, PAGE_REDUCED); res.fails.push(...r.fails); res.ran.push('reduced-motion'); res.info.reduced = r.steps;
  for (const m of await wc.executeJavaScript(`(window.__errors || []).slice(${e0}).map(String)`)) res.fails.push({ check: 'reduced-motion', msg: `after the motions: ${m.split('\n')[0]}` });
}
const CHECKS = {
  async labels(win, job, res) { const r = await js(win.webContents, PAGE_LABELS); res.fails.push(...r.fails); res.ran.push('labels-hi'); },
  async reduced() { /* REDUCED, in runJob */ },
  async tdir(win, job, res, fail) { res.ran.push('T-DIR'); const t = res.info.tdir || []; const ok = t.filter((x) => !x.err).length;
    if (res.info.wheel && !ok) fail('T-DIR', `the page draws a circular frame but no direction was measured under ${new URLSearchParams(job.query)}`); },
  async contrast(win, job, res, fail) {
    const wc = win.webContents; const r = await js(wc, PAGE_CONTRAST); res.fails.push(...r.fails); res.ran.push('contrast'); res.info.strokes = r.strokes;
    const names = ['--line-faint', '--seg-b', '--caution-wash', '--chart-line', '--hatch', '--link-tint', '--text-3', '--text-4'];
    const more = await js(wc, PAGE_TOKENS, names); await wc.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-contrast', value: 'no-preference' }] }); await raf2(wc);
    const norm = await js(wc, PAGE_TOKENS, names); await wc.debugger.sendCommand('Emulation.setEmulatedMedia', { features: job.emulate }); await raf2(wc); res.info.tokens = { more, norm };
    // a default view that draws no instrument (the traditional view first, I1) defers to the declared instrument view,
    // whose own contrast loads run (the report fails a run in which no contrast load found a drawing)
    if (!more) { if (job.view === 'default' && res.info.state && res.info.state.instrumentView) { res.info.noDrawing = true; return; } fail('contrast', `no instrument drawing to resolve the tokens in${job.view === 'iv' ? ' (the declared instrument view)' : ''}`); return; }
    for (const k of names) { if (more[k] === null || norm[k] === null) continue; if (more[k] < 3 && more[k] <= norm[k] + 0.005) fail('contrast', `${k} does not step up under Increase Contrast (${norm[k]}:1 → ${more[k]}:1 against --chart-fill, under 3:1)`); }
  },
  async bare(win, job, res) { const r = await js(win.webContents, PAGE_BARE); res.fails.push(...r.fails); res.ran.push('bare'); },
  async idle() { /* runs in runJob before anything touches the page */ },
  async sweep(win, job, res, fail) {
    // Tab from the top of the document through main.canvas; at each stop in the canvas: a name, a focus ring that
    // shows in the pixels (≥ 3:1 change around the element, focused vs blurred), one Tab stop per drawing (roving
    // tabindex: ↓ moves between its targets), Enter and Space keep focus and raise no errors; then the page keys.
    res.ran.push('focus-sweep'); const wc = win.webContents; win.focus(); wc.focus(); await sleep(50);
    const CH = { Enter: '\r', Space: ' ' };
    const key = async (k, mods = []) => { wc.sendInputEvent({ type: 'keyDown', keyCode: k, modifiers: mods }); if (k.length === 1 || CH[k]) wc.sendInputEvent({ type: 'char', keyCode: CH[k] || k, modifiers: mods }); wc.sendInputEvent({ type: 'keyUp', keyCode: k, modifiers: mods }); await raf2(wc); };
    const probe = () => js(wc, PAGE_FOCUS); const errs = () => wc.executeJavaScript('(window.__errors || []).length');
    const known = new Set((await wc.executeJavaScript('(window.__errors || []).map(String)')).map((x) => x.split('\n')[0])); let e0 = known.size;
    const fresh = async (from) => (await wc.executeJavaScript(`(window.__errors || []).slice(${from}).map(String)`)).map((x) => x.split('\n')[0]).filter((x) => !known.has(x) && (known.add(x), true));
    const crop = async (r) => { const x = Math.max(0, Math.floor(r.x - 6)), y = Math.max(0, Math.floor(r.y - 6)); const w = Math.min(job.width, Math.ceil(r.x + r.w + 6)) - x, h = Math.min(job.h, Math.ceil(r.y + r.h + 6)) - y;
      if (w < 1 || h < 1) return null; for (let t = 0; t < 3; t++) { const img = await wc.capturePage({ x, y, width: w, height: h }); if (!img.isEmpty()) return img; wc.invalidate(); await sleep(80); } return 'empty'; };
    const ringPx = (a, b) => { const A = a.toBitmap(), B = b.toBitmap(); if (A.length !== B.length) return -1; let n = 0;
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const lum = (X, i) => 0.0722 * lin(X[i]) + 0.7152 * lin(X[i + 1]) + 0.2126 * lin(X[i + 2]); // BGRA
      for (let i = 0; i < A.length; i += 4) { if (A[i] === B[i] && A[i + 1] === B[i + 1] && A[i + 2] === B[i + 2]) continue; const p = lum(A, i), q = lum(B, i); if ((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05) >= 3) n++; }
      return n; };
    const seen = new Map(); let inCanvas = 0, left = false, lastSvg = null; const multi = new Set(); const roved = new Set();
    for (let i = 0; i < 200; i++) {
      await key('Tab'); const p = await probe(); if (p.where === 'canvas') { inCanvas++;
        if (seen.has(p.key)) { left = true; break; } seen.set(p.key, p);
        if (p.svg && p.svg === lastSvg && !multi.has(p.svg)) { multi.add(p.svg); fail('focus-sweep', `instrument ${p.svg}: more than one Tab stop in its drawing (one Tab stop; arrows move between its targets: roving tabindex)`); }
        lastSvg = p.svg;
        if (!p.name) fail('focus-sweep', `Tab stop <${p.tag}> in the canvas has no accessible name`);
        // the ring as drawn: the pixels around the element, focused and blurred, must differ at ≥ 3:1 over a ring's worth
        const a = await crop(p.rect); await wc.executeJavaScript('window.__gateFocus = document.activeElement; document.activeElement.blur()'); await raf2(wc);
        const b = await crop(p.rect); await wc.executeJavaScript('window.__gateFocus && window.__gateFocus.focus({ focusVisible: true, preventScroll: true })'); await raf2(wc);
        const back = await probe(); if (back.key !== p.key) fail('focus-sweep', `“${p.name.slice(0, 40)}” cannot take focus back after a blur`);
        if (a === 'empty' || b === 'empty') fail('focus-sweep', `could not capture the pixels around “${p.name.slice(0, 40)}”`);
        else if (a && b) { const n = ringPx(a, b); const need = Math.round(2 * (Math.min(p.rect.w, job.width) + Math.min(p.rect.h, job.h)) * job.scale); (res.info.rings = res.info.rings || []).push({ stop: p.name.slice(0, 30), px: n, need });
          if (n < need) fail('focus-sweep', `Tab stop “${p.name.slice(0, 40)}” (${p.tag}) shows no visible focus ring: ${n} px change at ≥ 3:1 around it, a ring needs ≥ ${need}`); }
        // roving: ↓ moves to another target of the same drawing, ↑ comes back
        if (p.svg && p.svgTargets > 1 && !roved.has(p.svg)) { roved.add(p.svg); await key('Down'); const d = await probe();
          if (d.svg !== p.svg || d.key === p.key) fail('focus-sweep', `instrument ${p.svg}: ↓ does not move focus to its next target (roving tabindex)`); await key('Up'); const u = await probe(); if (u.key !== p.key) fail('focus-sweep', `instrument ${p.svg}: ↑ after ↓ does not return to “${p.name.slice(0, 30)}”`); }
        // activate it: a button once with Enter (a toggle twice, so the sweep goes on through what it opened); any
        // other stop (an instrument target) with Enter and with Space
        for (const k of p.tag === 'button' ? ['Enter'] : ['Enter', 'Space']) { await key(k); const q = await probe(); if (q.where === 'body') { fail('focus-sweep', `${k} on “${p.name.slice(0, 40)}” drops keyboard focus to <body>`); break; }
          if (p.expanded !== null) { await key(k); const q2 = await probe(); if (q2.expanded !== p.expanded) fail('focus-sweep', `${k} twice on the toggle “${p.name.slice(0, 40)}” does not return it to aria-expanded=${p.expanded}`); } }
        const e1 = await errs(); if (e1 > e0) { for (const x of await fresh(e0)) fail('focus-sweep', `after Enter/Space on “${p.name.slice(0, 30)}”: ${x}`); e0 = e1; }
      } else if (inCanvas) { left = true; break; }
    }
    if (!inCanvas) fail('focus-sweep', 'no Tab stop inside main.canvas (an instrument needs one Tab stop, T-A11Y)');
    else if (!left) fail('focus-sweep', `Tab never leaves main.canvas after ${inCanvas} stops (a focus trap?)`);
    res.info.tabStops = inCanvas;
    await wc.executeJavaScript('document.activeElement && document.activeElement.blur && document.activeElement.blur()');
    for (const [k, m] of [['Right', []], ['Right', ['shift']], ['Left', []], ['n', []], [']', []], ['[', []], ['Escape', []]]) { await key(k, m); }
    const e2 = await errs(); if (e2 > e0) for (const x of await fresh(e0)) fail('focus-sweep', `after the page keys (← → ⇧→ N [ ] Esc): ${x}`);
  },
  async collapse(win, job, res, fail) {
    // per card: the companion beside it is the same (text, and size after the round trip) collapsed and expanded; the
    // collapsed state persists; a collapsed card is not drawn; expanding draws and audits it again
    res.ran.push('collapse'); const wc = win.webContents; const ids = await wc.executeJavaScript("[...document.querySelectorAll('.icard[data-inst]')].map((c) => c.dataset.inst)");
    if (!ids.length) { fail('collapse', 'no instrument card (K.card) to collapse'); return; }
    const errs = () => wc.executeJavaScript('(window.__errors || []).map(String)'); const base = new Set((await errs()).map((x) => x.split('\n')[0])); let e0 = base.size;
    const newErr = async (when) => { const e = await errs(); for (const x of e.slice(e0)) if (!base.has(x.split('\n')[0])) fail('collapse', `${when}: ${x.split('\n')[0]}`); e0 = e.length; };
    const comp = (id) => wc.executeJavaScript(`(() => { const cd = document.querySelector('.icard[data-inst="${id}"]'); const row = cd && cd.closest('.irow'); if (!row) return [];
      return [...row.children].filter((k) => !k.matches('.icard, .ic-solobar')).map((k) => { const b = k.getBoundingClientRect(); return { t: k.textContent.replace(/\\s+/g, ' ').trim(), w: b.width, h: b.height, shown: !!k.getClientRects().length && getComputedStyle(k).visibility !== 'hidden' }; }); })()`);
    for (const id of ids) {
      const btn = `.icard[data-inst="${id}"] [data-collapse]`;
      const has = await wc.executeJavaScript(`!!document.querySelector('${btn}')`); if (!has) { fail('collapse', `instrument ${id}: no collapse control (K.card)`); continue; }
      const c0 = await comp(id);
      await wc.executeJavaScript(`document.querySelector('${btn}').click()`); await raf2(wc); await raf2(wc);
      const st = await wc.executeJavaScript(`(() => { const c = document.querySelector('.icard[data-inst="${id}"]'); const b = c.querySelector('[data-collapse]'); return { col: c.classList.contains('ic-collapsed'), exp: b.getAttribute('aria-expanded'), stored: Object.keys(localStorage).filter((k) => k.endsWith('.${id}')).map((k) => localStorage.getItem(k)) }; })()`);
      if (!st.col || st.exp !== 'false') fail('collapse', `instrument ${id}: the collapse control did not collapse the card`);
      if (!st.stored.includes('1')) fail('collapse', `instrument ${id}: the collapsed state is not stored for the surface`);
      const c1 = await comp(id); c0.forEach((a, i) => { const b = c1[i]; if (!b || !b.shown) fail('collapse', `instrument ${id} collapsed: the companion beside it is no longer shown`); else if (a.t !== b.t) fail('collapse', `instrument ${id} collapsed: the companion beside it changed (“${a.t.slice(0, 40)}” → “${b.t.slice(0, 40)}”)`); });
      await newErr(`instrument ${id} collapsed`);
      await load(win, job); e0 = 0; await newErr(`instrument ${id} collapsed, after reload`);
      const st2 = await wc.executeJavaScript(`(() => { const c = document.querySelector('.icard[data-inst="${id}"]'); return { col: c && c.classList.contains('ic-collapsed'), drawn: !!(c && c.querySelector('.ic-b svg')) }; })()`);
      if (!st2.col) fail('collapse', `instrument ${id}: collapse did not persist across a reload`);
      if (st2.drawn) fail('collapse', `instrument ${id}: a collapsed card was still drawn (mount it on expand)`);
      await wc.executeJavaScript(`document.querySelector('${btn}').click()`); await raf2(wc); await raf2(wc); await raf2(wc);
      const st3 = await wc.executeJavaScript(`(() => { const c = document.querySelector('.icard[data-inst="${id}"]'); const v = (window.__verify.instruments || {})['${id}'] || {}; return { col: c.classList.contains('ic-collapsed'), drawn: !!c.querySelector('.ic-b svg, .ic-b .empty'), withheld: !!v.withheld, audited: !!(v.counts && Object.keys(v.counts).length && typeof v.overlaps === 'number'), eq: v.eqChecked || 0 }; })()`);
      if (st3.col || !st3.drawn) fail('collapse', `instrument ${id}: expanding did not draw the instrument again`);
      else if (!st3.withheld && !st3.audited) fail('collapse', `instrument ${id}: expanded again but never audited (K.audit.instrument after the mount)`);
      else if (!st3.withheld && !(st3.eq > 0)) fail('collapse', `instrument ${id}: expanded again but T-EQ checked nothing (K.audit.eq after the mount)`);
      const c2 = await comp(id); c0.forEach((a, i) => { const b = c2[i]; if (!b || a.t !== b.t || Math.abs(a.w - b.w) > 0.5 || Math.abs(a.h - b.h) > 0.5) fail('collapse', `instrument ${id}: after the round trip the companion beside it differs (${b ? `${a.w.toFixed(1)} × ${a.h.toFixed(1)} → ${b.w.toFixed(1)} × ${b.h.toFixed(1)} px${a.t !== b.t ? ', text changed' : ''}` : 'gone'})`); });
      await newErr(`instrument ${id} expanded again`);
    }
  },
  async perf(win, job, res, fail) {
    // R-F (INSTRUMENTS §1.11), at this job's width: first paint = the p95 of BUDGET.mounts cold mounts (this load's
    // window, then a new window per mount: its own partition, so its own renderer and no code cache), as the kit times
    // it; scrub and morph = the p95 of SCRUB / MORPH frame times through the page's hooks over BUDGET.steps steps, the
    // median of BUDGET.runs runs (this window, then reloads). A null hook must be honest (the page has no such motion).
    res.ran.push('perf'); const wc = win.webContents; const runs = [];
    const FP = `(() => { const V = window.__verify || {}; const I = V.instruments || {}; return { ready: document.documentElement.dataset.ready === '1',
      fp: Object.fromEntries(Object.entries(I).filter(([, v]) => typeof v.firstPaintMs === 'number').map(([k, v]) => [k, v.firstPaintMs])), paint: V.paint || null }; })()`;
    const first = await wc.executeJavaScript(FP);
    // a default view that draws no instrument (the traditional view first) defers to the declared instrument view's own
    // perf loads (the report fails a run in which every perf load deferred)
    if (job.view === 'default' && res.info.state && res.info.state.instrumentView && !(res.info.audited || []).length) { res.info.perfDeferred = true; return; }
    for (let k = 0; k < BUDGET.runs; k++) {
      if (k) await load(win, job);
      const r = await wc.executeJavaScript(`(async () => { const P = window.__perf; if (!P) return { none: true }; if (!('scrub' in P) || !('morph' in P)) return { undeclared: true };
        const I = window.__verify.instruments || {};
        window.__perfRun = true; const T = { scrub: [], morph: [] }; const n = ${BUDGET.steps}; const raf = (window.__gate && window.__gate.raf) || requestAnimationFrame;
        for (const k of ['scrub', 'morph']) { if (typeof P[k] !== 'function') continue; for (let i = 0; i <= n; i++) { const t0 = performance.now(); P[k](i / n * (k === 'scrub' ? n : 1), n); T[k].push(performance.now() - t0); if (i % 30 === 0) await new Promise((r) => raf(r)); } }
        window.__perfRun = false; if (typeof P.reset === 'function') P.reset();
        return { id: P.id, known: P.id in I, T, hasScrub: typeof P.scrub === 'function', hasMorph: typeof P.morph === 'function' }; })()`);
      if (r.none) { fail('perf', 'the page defines no window.__perf hooks {id, scrub, morph, reset}'); return; }
      if (r.undeclared) { fail('perf', 'window.__perf must name scrub and morph (null only for an instrument without that motion)'); return; }
      runs.push({ id: r.id, known: r.known, hasScrub: r.hasScrub, hasMorph: r.hasMorph, scrub: pct(r.T.scrub, 0.95), morph: pct(r.T.morph, 0.95) });
    }
    // what the page really does: its declared motions run once, then the kit's record of what it used
    const use = await wc.executeJavaScript(`(async () => { const M = window.__motion || {}; const t = Object.values(M).filter((f) => typeof f === 'function'); for (const f of t) { try { f(); } catch (e) {} await new Promise((r) => setTimeout(r, 650)); }
      return { use: window.__verify.use || {}, triggers: t.length }; })()`);
    const U = use.use; const r0 = runs[0];
    if (!r0.hasScrub && (U.timeConfigured || U.steppers > 0 || U.scrub > 0)) fail('perf', `window.__perf.scrub is null, but the page ${[U.timeConfigured && 'configures the time bar (K.time.configure)', U.steppers > 0 && `has ${U.steppers} event stepper(s)`, U.scrub > 0 && 'scrubs (K.motion.scrub)'].filter(Boolean).join(', ')}: give the scrub hook`);
    const morphs = (U.run && ((U.run.MORPH || 0) + (U.run.SHIFT || 0))) || 0;
    if (!r0.hasMorph && (morphs || U.frameMorph > 0 || use.triggers)) fail('perf', `window.__perf.morph is null, but the page ${[morphs && `runs ${morphs} MORPH/SHIFT tween(s)`, U.frameMorph > 0 && 'morphs a frame (K.frame.morph)', use.triggers && `declares ${use.triggers} __motion trigger(s)`].filter(Boolean).join(', ')}: give the morph hook`);
    if (!r0.known) fail('perf', `window.__perf.id ${r0.id} is not an instrument of the page`);
    // first paint: cold mounts, a new window each (never a reload: a warm renderer reuses compiled code)
    const mounts = [first];
    for (let k = 1; k < BUDGET.mounts; k++) { let w = null; try { w = await open(job); mounts.push(await w.webContents.executeJavaScript(FP)); } catch (e) { mounts.push({ ready: false, fp: {}, err: e && e.message }); } finally { if (w) w.destroy(); } }
    const notReady = mounts.filter((m) => !m.ready).length; if (notReady) fail('perf', `${notReady} of ${mounts.length} cold mounts at ${job.width} never became ready`);
    const ids = [...new Set([].concat(...mounts.map((m) => Object.keys(m.fp))))]; if (!ids.length) fail('perf', 'no kit-timed first paint (__verify.instruments[id].firstPaintMs: mount the instrument through K.MOUNTS)');
    const med = (a) => pct(a, 0.5);
    const P = { width: job.width, mounts: mounts.length, paint: Object.fromEntries(ids.map((id) => [id, pct(mounts.map((m) => m.fp[id]), 0.95)])), paintMedian: Object.fromEntries(ids.map((id) => [id, med(mounts.map((m) => m.fp[id]))])),
      samples: Object.fromEntries(ids.map((id) => [id, mounts.map((m) => (m.fp[id] === undefined ? null : m.fp[id]))])), scrub: med(runs.map((r) => r.scrub)), morph: med(runs.map((r) => r.morph)),
      scrubRuns: runs.map((r) => r.scrub), morphRuns: runs.map((r) => r.morph), parts: mounts.map((m) => m.paint) }; res.info.perf = P;
    for (const [id, v] of Object.entries(P.paint)) { const miss = P.samples[id].filter((x) => x === null).length;
      if (miss) fail('perf', `instrument ${id}: no first-paint time in ${miss} of ${mounts.length} cold mounts at ${job.width}`);
      if (v === null) fail('perf', `instrument ${id}: no first-paint time`); else if (v > BUDGET.paint) fail('perf', `instrument ${id}: first paint p95 ${v.toFixed(1)} ms > ${BUDGET.paint} ms at ${job.width} (${mounts.length} cold mounts, a new window each; median ${P.paintMedian[id].toFixed(1)} ms; kit-timed: page script + page HTML + mount)`); }
    if (r0.hasScrub && P.scrub > BUDGET.scrub) fail('perf', `scrub p95 ${P.scrub.toFixed(2)} ms > ${BUDGET.scrub} ms at ${job.width} (median of ${BUDGET.runs} runs: ${P.scrubRuns.map((x) => x.toFixed(2)).join(', ')})`);
    if (r0.hasMorph && P.morph > BUDGET.morph) fail('perf', `morph p95 ${P.morph.toFixed(2)} ms > ${BUDGET.morph} ms at ${job.width} (median of ${BUDGET.runs} runs: ${P.morphRuns.map((x) => x.toFixed(2)).join(', ')})`);
    console.log(`perf ${job.width} ${JSON.stringify({ paint: P.paint, paintMedian: P.paintMedian, scrub: P.scrub, morph: P.morph })}`);
  },
};
app.whenReady().then(async () => {
  const jobs = JSON.parse(fs.readFileSync(JOBFILE, 'utf8')); const out = [];
  // the probe: one load, the page's own K.boot declarations (instrumentView, gateModes); the orchestrator plans from them
  if (PROBE) { const win = await open(jobs[0]); try { out.push(await win.webContents.executeJavaScript("({ ready: document.documentElement.dataset.ready === '1', state: (window.__verify || {}).state || null })")); }
    catch (e) { out.push({ ready: false, state: null, err: e && e.message }); } finally { win.destroy(); } fs.writeFileSync(`${JOBFILE}.out`, JSON.stringify(out)); app.exit(0); return; }
  // every job is planned up front (the instrument view and the gate modes are their own jobs): run each once
  for (const job of jobs) { const t = Date.now(); console.log(`start ${job.name}`); const r = await runJob(job); out.push(r); console.log(`${job.name}: ${r.fails.length} fails (${Date.now() - t} ms)`); }
  fs.writeFileSync(`${JOBFILE}.out`, JSON.stringify(out)); app.exit(0);
});
process.on('unhandledRejection', (e) => { console.log('unhandled', e && e.stack); });
