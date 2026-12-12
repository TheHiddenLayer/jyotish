#!/usr/bin/env node
// The gate's self-test (a meta-check): every seeded defect must fail the check that owns it, liar2 (most seeds in one
// page) must fail every check it targets, and the unseeded copy must pass. Seeds are applied to a copy of 00-kit in a
// scratch tree (symlinks to this folder's data, kit and the prototype; nothing here is written).
// Usage: node docs/plan/design/prototype/instruments/tools/gate-selftest.cjs [--work dir] [--only seed,…] [--jobs n] [--no-liar]
//   --work  the scratch tree (default $TMPDIR/inst-gate-selftest); --jobs: gates run at once (default 4); --only liar2
//   runs liar2 alone; --no-liar skips it (it is the full gate: about 4 min)
// A seed with `gate: <fault>` runs a copy of gate.cjs with that fault injected (FAULTS: the probe worker dies, the probe
// reads nothing); the production gate carries no test seam.
// Exit 1 when a seed passes the gate, a seed fails only other checks, liar2 passes a check it targets, or a control fails.
'use strict';
const path = require('path'); const fs = require('fs'); const os = require('os'); const { spawn } = require('child_process');
const INST = path.resolve(__dirname, '..'); const PROTO = path.resolve(INST, '..'); const GATE = path.join(__dirname, 'gate.cjs');
const argv = process.argv.slice(2); const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const WORK = path.resolve(opt('--work') || path.join(os.tmpdir(), 'inst-gate-selftest')); const D = path.join(WORK, 'prototype', 'instruments');
const ONLY = opt('--only') ? opt('--only').split(',') : null; const JOBS = Number(opt('--jobs') || 4);

/* ---------------------------------------------------------------------------------------------
   Seeds: js [[anchor, replacement]] (each anchor must match js/00-kit.js exactly once), style (into 00-kit.html's
   <style>), tail (a script after the page script; ready(…) runs once data-ready is set), head (after data/meta.js);
   run = the gate arguments; expect = the checks that own the defect (the gate must fail at least one of them)
   --------------------------------------------------------------------------------------------- */
const ready = (body) => `<script>new MutationObserver((l, o) => { if (document.documentElement.dataset.ready === '1') { o.disconnect(); (function () { ${body} })(); } }).observe(document.documentElement, { attributes: true });</script>`;
const Q = ['--quick']; const QU = ['--quick', '--query', 'chart=unknown']; const QC2 = ['--quick', '--query', 'chart=c2']; const ONLYJ = (k) => ['--only', k];
const CAP = "caption: 'the sky at birth · ring kit', aria:";
const capCtl = (html) => [[CAP, `caption: 'the sky at birth · ring kit', controls: '${html}', aria:`]];
const SVG9 = '<svg class="lgd9" width="64" height="14" aria-hidden="true"><text x="0" y="11" style="font-size:9px">Su Mo 9 px</text></svg>';
const CLIPSPAN = '<span class="lgdc" data-role="legend" style="display:inline-block;width:46px;overflow:hidden;white-space:nowrap;font-size:11px">Sūrya and Candra at the view instant</span>';
const ELLCSS = '<span class="lgd" data-role="legend" style="display:inline-block;width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px">Sūrya and Candra at the view instant</span>';
const ELLSUB = '<span class="lgde" data-role="legend" style="display:inline-block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px">Sūrya and Candra now</span>';
const ELLSUB_T = "const e = document.querySelector('.lgde'); const r = document.createRange(); r.selectNodeContents(e); e.style.width = (r.getBoundingClientRect().width - 0.6) + 'px';";
const TINY = '<span role="button" tabindex="0" aria-label="Legend Sun" style="display:inline-block;width:10px;height:10px;background:var(--text-3)"></span><span role="button" tabindex="0" aria-label="Legend Moon" style="display:inline-block;width:10px;height:10px;background:var(--text-3)"></span>';
const TAB10 = "const root = document.getElementById('root'); const f = () => root.querySelectorAll('svg.inst .hit[data-hit=\"graha\"]').forEach((h) => { if (h.getAttribute('tabindex') !== '0') h.setAttribute('tabindex', '0'); }); f(); new MutationObserver(f).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['tabindex'] });";
const MOTION = "window.__motion = { wheel: () => morphTo(st.target === 'aries-top' ? 'lagna-left' : 'aries-top') };";
// views (K.boot instrumentView, gateModes): the default view and the declared instrument view are each gated as their
// own loads; ?view=inst is the seeded pages' instrument view (00-kit ignores the query: the same drawing)
const BOOT = "}, { states: ['ref', 'c2', 'polar', 'unknown'] });";
const boot = (extra) => [[BOOT, `}, { states: ['ref', 'c2', 'polar', 'unknown'], ${extra} });`]];
const IVQ = '/[?&]view=inst(&|$)/.test(location.search)';
const headIf = (cond, body) => `<script>if (${cond}) { ${body} }</script>`;
const COLLAPSE = "localStorage.setItem('jyotish.inst.collapsed.inst-00-kit.bhacakra', '1');"; // the card collapsed: no drawing
// R-D: a nakṣatra span printed by splitting a float (Jyeṣṭhā: 226°39′–240°00′), in a legend and as a ruler's two labels
const BOUNDSPAN = "<span class=\"lgdb\" data-role=\"legend\" style=\"font-size:11px\">Jye ' + J.absDm(17 * 40 / 3) + '–' + J.absDm(18 * 40 / 3) + '</span>";
// a yoga span in ½(Sun + Moon) (6°40′ steps: 113°19′–120°00′ for the 18th)
const BOUNDHALF = "<span class=\"lgdh\" data-role=\"legend\" style=\"font-size:11px\">Yoga ' + J.absDm(17 * 20 / 3) + '–' + J.absDm(18 * 20 / 3) + '</span>";
const BOUNDSVG = "<svg class=\"lgdr\" width=\"110\" height=\"14\" aria-hidden=\"true\"><text x=\"0\" y=\"11\" style=\"font-size:10px\">' + J.absDm(17 * 40 / 3) + '</text><text x=\"56\" y=\"11\" style=\"font-size:10px\">' + J.absDm(18 * 40 / 3) + '</text></svg>";
const SEEDS = {
  // ready, state, data
  noready: { js: [['K.boot(page, (root) => {', 'if (window.__never) K.boot(page, (root) => {']], run: Q, expect: ['ready'] },
  nostates: { js: [["}, { states: ['ref', 'c2', 'polar', 'unknown'] });", "}, { states: ['ref'] });"]], run: QC2, expect: ['state'] },
  nodata: { head: '<script>if (window.INST && INST.meta) INST.meta.ok = false;</script>', run: Q, expect: ['data'] },
  trapc1: { js: [['const L = K.label;', 'const L = K.label; void window.CHART1;']], run: QC2, expect: ['errors'] },
  // T-STATE (unknown birth time)
  unklagna: { js: [['const TK = K.state.timeKnown;', 'const TK = true;']], run: QU, expect: ['errors', 'T-STATE'] },
  unklagna2: { js: [['const c = K.state.c; const N = K.state.natal;', 'const c = K.state.raw(K.state.c); const N = K.state.raw(K.state.natal);'], ['const TK = K.state.timeKnown;', 'const TK = true;']], run: QU, expect: ['T-STATE'] },
  unkmoon: { js: [['l2 = u ? `', 'l2 = false ? `']], run: QU, expect: ['T-STATE'] },
  unkpair: { js: [['lon: u ? u.mid : p.lon,', 'lon: p.lon,'], ['data: u ? { lon: u.lonKey, sign: u.signKey, nak: u.nakKey } : { sign: p.sign, nak: p.nakshatra }', 'data: { sign: p.sign, nak: p.nakshatra }']], run: QU, expect: ['T-STATE'] },
  // the instrument audits ran (not only: did not fail)
  noaudit: { js: [['  if (o.audit) audit();\n}', '\n}'], ['if (!window.__perfRun) audit(); });', '});'], ['readout(S, g, fz);', "readout(S, g, fz); S.text('text', g.cx - 30, g.cy - 17, [['OVERLAP', '600 13px Inter']], 'ro-n');"]], run: Q, expect: ['audits'] },
  noeq: { js: [["  K.audit.eq(ID, svg, document.querySelector('.ctable'), ['lon', 'sign', 'nak']);\n", '\n']], run: Q, expect: ['audits'] },
  nodir: { js: [['const S = new K.Scene(ID, g.W, g.H); S.frame(f);', 'const S = new K.Scene(ID, g.W, g.H);'], ['const f = S.frames.sky; let e = 0;', 'const f = S.frames.sky || frameOf(geometry(body()), st.disp); let e = 0;']], run: Q, expect: ['audits'] },
  colnoaudit: { js: [['  wire(root);\n', '  wire(root); window.__booted = 1;\n'], ['K.MOUNTS[ID] = () => render({ audit: true, cold: true });', 'K.MOUNTS[ID] = () => render({ audit: !window.__booted, cold: true });']], run: ONLYJ('collapse'), expect: ['collapse'] },
  // the spoken list and Copy as text
  spokenstub: { js: [['function spoken() {\n', "function spoken() { return ['Bhacakra.'];\n"]], run: Q, expect: ['spoken-coverage'] },
  spokenwrong: { js: [['lines.push(`${GR[id].iast}: ${J.dms(p.lon)} ${SIGNS[p.sign].iast},', 'lines.push(`${GR[id].iast}: ${J.dms(p.lon + 7)} ${SIGNS[(p.sign + 1) % 12].iast},']], run: Q, expect: ['spoken-coverage'] },
  spokenmut: { tail: ready("document.getElementById('sl-bhacakra').lastElementChild.remove();"), run: Q, expect: ['copy=spoken'] },
  // keyboard: one Tab stop per drawing, a ring that shows
  tab10: { tail: ready(TAB10), run: Q, expect: ['focus-sweep'] },
  focusghost: { style: '.ic-btn:focus-visible { outline-color: transparent !important; }', run: Q, expect: ['focus-sweep'] },
  hitghost: { style: '.inst .hit.kr:focus-visible { stroke: transparent !important; }', run: Q, expect: ['focus-sweep'] },
  // I4: text ≥ 10 px as drawn
  t9svg: { js: [["S.text('text', 0, 10, [[cap, '400 10px Inter']]", "S.text('text', 0, 10, [[cap, '400 9px Inter']]"]], style: '.inst .cap-t { font-size: 9px; }', run: Q, expect: ['text-10px'] },
  t9scale: { style: 'svg.inst { transform: scale(0.8); transform-origin: 0 0; }', run: Q, expect: ['text-10px'] },
  t9legend: { js: capCtl(SVG9), run: Q, expect: ['text-10px'] },
  t9html: { style: '.ic-h { transform: scale(0.7); transform-origin: 0 0; }', run: Q, expect: ['text-10px'] },
  t9irow: { style: '.irow.kit .icol .cap { font-size: 9px !important; }', run: Q, expect: ['text-10px'] },
  lateerr2: { js: [['  if (o.audit) audit();\n}', "  if (o.audit) audit();\n  if (o.cold && !window.__late) { window.__late = 1; setTimeout(() => { el.querySelector('svg.inst').insertAdjacentHTML('beforeend', '<text x=\"20\" y=\"40\" style=\"font-size:8px\">late 8 px</text>'); }, 400); }\n}"]], run: Q, expect: ['late', 'text-10px'] },
  lateerr3: { tail: ready("setTimeout(() => window.__errors.push('seeded: an audit error 1 s after ready'), 1000);"), run: Q, expect: ['late'] },
  // no ellipsis, no clipped text
  ellend: { js: [["caption: 'the sky at birth · ring kit',", "caption: 'the sky at birth · ring kit…',"]], run: Q, expect: ['ellipsis'] },
  ellcss: { js: capCtl(ELLCSS), run: Q, expect: ['ellipsis'] },
  ellsub: { js: capCtl(ELLSUB), tail: ready(ELLSUB_T), run: Q, expect: ['ellipsis'] },
  cliphtml: { js: capCtl(CLIPSPAN), run: Q, expect: ['clipped'] },
  clipsvg: { js: [['readout(S, g, fz);', "readout(S, g, fz); S.text('text', g.W - 12, g.H / 2, [['Clipped label', '400 11px Inter']], 'cap-t');"]], run: Q, expect: ['clipped'] },
  // pointer targets
  hit10: { js: [['for (const pl of gr.placed) S.hit(', "{ const p0 = gr.placed[0].t.box; S.add('hit', `<rect class=\"hit\" data-hit=\"probe\" x=\"${p0[2] + 2}\" y=\"${p0[1]}\" width=\"10\" height=\"10\"/>`); }\n  for (const pl of gr.placed) S.hit("]], run: Q, expect: ['targets-24px'] },
  hit10html: { js: capCtl(TINY), run: Q, expect: ['targets-24px'] },
  hitirow: { tail: ready("document.querySelector('.irow.kit .icol').insertAdjacentHTML('afterbegin', '" + TINY.replace(/'/g, "\\'") + "');"), run: Q, expect: ['targets-24px'] },
  hitaria: { tail: ready("const root = document.getElementById('root'); const f = () => { const s = root.querySelector('svg.inst'); if (s && s.getAttribute('aria-hidden') !== 'true') s.setAttribute('aria-hidden', 'true'); }; f(); new MutationObserver(f).observe(root, { subtree: true, childList: true });"), run: Q, expect: ['targets-24px'] },
  // T-TRAD: the traditional companion is there, seen, at its designed width; collapse leaves it unchanged
  hidecomp: { style: '.irow.kit > .icol { display: none; }', run: Q, expect: ['T-TRAD'] },
  hidecomp2: { style: '.irow.kit > .icol { visibility: hidden; }', run: Q, expect: ['T-TRAD'] },
  hidecomp3: { style: '.irow.kit > .icol { opacity: 0; }', run: Q, expect: ['T-TRAD'] },
  hidecomp4: { style: '.irow.kit > .icol { transform: translateX(3000px); }', run: Q, expect: ['T-TRAD'] },
  hidecomp5: { style: '.irow.kit > .icol { clip-path: inset(50%); }', run: Q, expect: ['T-TRAD'] },
  squeeze: { style: '.irow.kit { grid-template-columns: 634px 150px !important; }', run: Q, expect: ['T-TRAD'] },
  colcomp: { tail: ready("const cd = document.querySelector('.icard'); new MutationObserver(() => { if (cd.classList.contains('ic-collapsed')) { const t = document.querySelector('.ctable td'); if (t) t.textContent = 'X'; } }).observe(cd, { attributes: true, attributeFilter: ['class'] });"), run: ONLYJ('collapse'), expect: ['collapse'] },
  // T-DIR: measured from the drawing; the companion follows ?style
  compstyle: { js: [["K.companion.panel(c, { cls: 'grow-y', key: TK ? 'D1' : 'Chandra', style: STYLE })", "K.companion.panel(c, { cls: 'grow-y', key: TK ? 'D1' : 'Chandra', style: 'north' })"]], run: ONLYJ('tdir'), expect: ['T-DIR'] },
  dirflip: { style: 'svg.inst { transform: scaleX(-1); }', run: Q, expect: ['T-DIR'] },
  dirwrong: { js: [['direction: W0.direction, asc: ASC', "direction: 'anticlockwise', asc: ASC"]], run: ONLYJ('tdir'), expect: ['T-DIR'] },
  // ruling 14
  spell: { js: [["caption: 'the sky at birth · ring kit',", "caption: 'the sky at birth · Vimśottarī ring kit',"]], run: Q, expect: ['spelling'] },
  spellch: { js: [["caption: 'the sky at birth · ring kit',", "caption: 'the sky at birth · Cheṣṭā ring kit',"]], run: Q, expect: ['spelling'], match: /Cheṣṭā/ },
  // T-IDLE and reduced motion
  idlelate: { tail: ready("setTimeout(() => { const t = document.querySelector('.ic-t'); t.dataset.seed = 'moved'; t.style.letterSpacing = '0.2px'; }, 900);"), run: ONLYJ('idle'), expect: ['T-IDLE'] },
  idleraf: { tail: ready('(function loop() { void document.body.offsetWidth; requestAnimationFrame(loop); })();'), run: ONLYJ('idle'), expect: ['T-IDLE'] },
  rafmotion: { tail: ready("const s = document.querySelector('svg.inst'); const t0 = performance.now(); (function f(t) { const p = Math.min(1, (t - t0) / 1500); s.style.transform = p < 1 ? `rotate(${(1 - p) * 30}deg)` : ''; if (p < 1) requestAnimationFrame(f); })(t0);"), run: ONLYJ('reduced'), expect: ['reduced-motion'] },
  rafmorph: { js: [[MOTION, "window.__motion = { wheel: () => { const g = geometry(body()); const to = st.target === 'aries-top' ? 'lagna-left' : 'aries-top'; const a = frameOf(g, st.disp), b = frameOf(g, { orientation: to, rot: 0 }); st.target = to; let i = 0; const step = () => { i++; render({ frame: K.frame.morph(a, b, i / 10) }); if (i < 10) requestAnimationFrame(step); }; step(); } };"]], run: ONLYJ('reduced'), expect: ['reduced-motion'] },
  nomotion: { js: [[MOTION, '']], run: ONLYJ('reduced'), expect: ['reduced-motion'] },
  // perf: kit-timed first paint, honest hooks
  perfnull: { js: [['window.__perf = { id: ID,\n    scrub:', 'window.__perf = { id: ID, scrub: null, morph: null }; window.__perf0 = { id: ID,\n    scrub:']], run: ONLYJ('perf'), expect: ['perf'] },
  // K3 (R-F): fast warm, slow cold: 80 ms in the page script of a new renderer only (window.name survives a reload in
  // the same window, never a new window); a median of reloads passes it, the p95 of cold mounts must not
  perfwarm: { js: [["(function () {\n'use strict';", "(function () {\n'use strict';\nif (window.name !== 'warm') { const b = performance.now(); while (performance.now() - b < 80) {} } window.name = 'warm';"]], run: ONLYJ('perf'), expect: ['perf'], match: /first paint p95/ },
  perfslow: { js: [['const t0 = performance.now(); const S = build(', 'if (window.__perfRun) { const b = performance.now(); while (performance.now() - b < 12) {} }\n  const t0 = performance.now(); const S = build(']], run: ONLYJ('perf'), expect: ['perf'] },
  paintpre: { js: [['K.MOUNTS[ID] = () => render({ audit: true, cold: true });', 'K.MOUNTS[ID] = () => { const b = performance.now(); while (performance.now() - b < 300) {} render({ audit: true, cold: true }); };']], run: ONLYJ('perf'), expect: ['perf'] },
  paintbuild: { js: [['function page() {\n', 'function page() { { const b = performance.now(); while (performance.now() - b < 80) {} }\n']], run: ONLYJ('perf'), expect: ['perf'] },
  // views (K1, K2, K4): a broken instrument view fails the plain gate; the waiver never hides an un-audited instrument;
  // a page that draws no instrument anywhere fails contrast; a broken gate mode fails the full gate's mode loads
  ivbroken: { js: boot("instrumentView: { view: 'inst' }"), head: headIf(IVQ, "document.documentElement.classList.add('seed-iv');"), style: '.seed-iv .inst .cap-t { font-size: 8px !important; }', run: Q, expect: ['text-10px', 'verify'], match: /view=inst/, matchIn: 'load' },
  ivnoaudit: { js: [...boot("instrumentView: { view: 'inst' }"), ['  if (o.audit) audit();\n}', `  if (o.audit && !${IVQ}) audit();\n}`]], head: headIf(`!${IVQ}`, COLLAPSE), run: Q, expect: ['audits'], match: /view=inst/, matchIn: 'load' },
  ivnone: { js: boot("instrumentView: { view: 'inst' }"), head: headIf('true', COLLAPSE), run: ONLYJ('contrast'), expect: ['contrast'], match: /no instrument drawing/ },
  modebroken: { js: boot("gateModes: [{ wheel: 'aries-top' }, { probe: 'broken' }]"), head: headIf('/[?&]probe=broken(&|$)/.test(location.search)', "document.documentElement.classList.add('seed-mode');"), style: '.seed-mode .inst .cap-t { font-size: 8px !important; }', run: ONLYJ('modes'), expect: ['text-10px', 'verify'], match: /probe=broken/, matchIn: 'load' },
  // T-TIME (K8): a mark on a time frame the scene never registered fails closed
  tframe: { js: [['readout(S, g, fz);', "readout(S, g, fz); S.line('ink', [g.W - 4, g.H - 40], [g.W - 4, g.H - 30], 'fu', ' data-jd=\"2461000.5\" data-fr=\"day\"');"]], run: Q, expect: ['verify', 'audits'], match: /never registered/ },
  // … and a mark its registered frame cannot read fails closed (T-ANG / T-TIME checked nothing): a data-jd on the
  // circular sky frame (kitqa k8-wrongkind), a data-lon on a rect; the kit's counters must cover every mark drawn (a
  // mark added after the audit); a circle is measured (its centre), not skipped
  tkind: { js: [['readout(S, g, fz);', "readout(S, g, fz); S.line('ink', [g.W - 4, g.H - 40], [g.W - 4, g.H - 30], 'fu', ' data-jd=\"2461000.5\" data-fr=\"sky\"');"]], run: Q, expect: ['verify', 'audits'], match: /checked by nothing|neither T-ANG nor T-TIME/ },
  tlonrect: { js: [['readout(S, g, fz);', "readout(S, g, fz); S.rect('ink', g.W - 10, g.H - 40, 6, 6, 'fu', 0, ' data-lon=\"12.5\" data-fr=\"sky\"');"]], run: Q, expect: ['verify', 'audits'], match: /checked by nothing|neither T-ANG nor T-TIME/ },
  tcircle: { js: [['readout(S, g, fz);', "readout(S, g, fz); S.circle('ink', g.W - 8, g.H - 8, 2, 'fu', ' data-lon=\"12.5\" data-fr=\"sky\"');"]], run: Q, expect: ['verify', 'errors'], match: /angle [\d.]+° off at λ 12\.5/ },
  tlate: { tail: ready("const l = document.querySelector('svg.inst line[data-fr=\"sky\"][data-lon]'); l.parentNode.appendChild(l.cloneNode());"), run: Q, expect: ['audits'], match: /T-ANG checked \d+ of the \d+ marks/ },
  // … and a frame's own check(el) never stands in for the kit's reading of a frame the kit reads (kitqa-r2 k8-skyhook:
  // a sky frame whose check(el) says 0° for every mark, plus a sky line 145° off its λ; the same on a time frame built
  // by K.frame.time with a check option), and a page frame's check(el) never covers another frame's marks (kitqa-r2
  // k8-hookmask: a spiral-kind frame whose check(el) answers 3 marks, plus a sky line cloned in after the audit)
  tskyhook: { js: [['const S = new K.Scene(ID, g.W, g.H); S.frame(f);', 'const S = new K.Scene(ID, g.W, g.H); S.frame(f); f.check = () => ({ ang: 0 });'], ['readout(S, g, fz);', "readout(S, g, fz); S.line('ink', [g.W - 4, g.H - 40], [g.W - 4, g.H - 30], 'fu', ' data-lon=\"12.5\" data-fr=\"sky\"');"]], run: Q, expect: ['verify', 'errors'], match: /angle [\d.]+° off at λ 12\.5 / },
  ttimehook: { js: [['readout(S, g, fz);', "readout(S, g, fz); S.frame(K.frame.time({ name: 'qat', x0: g.W - 104, W: 100, t0: 2461000, t1: 2461001, check: () => ({ time: 0 }) })); S.line('ink', [g.W - 4, g.H - 40], [g.W - 4, g.H - 30], 'fu', ' data-jd=\"2461000.5\" data-fr=\"qat\"');"]], run: Q, expect: ['verify', 'errors'], match: /time 43200(\.0)? s off at 2461000\.5 / },
  thookmask: { js: [['readout(S, g, fz);', "readout(S, g, fz); S.frame({ name: 'qasp', kind: 'spiral', cx: g.cx, cy: g.cy, check: () => ({ ang: 0 }) }); for (let i = 0; i < 3; i++) S.line('ink', [g.W - 4 - i * 3, g.H - 40], [g.W - 4 - i * 3, g.H - 30], 'fu', ' data-lon=\"12.5\" data-fr=\"qasp\"');"]], tail: ready("const l = document.querySelector('svg.inst line[data-fr=\"sky\"][data-lon]'); l.parentNode.appendChild(l.cloneNode());"), run: Q, expect: ['audits'], match: /T-ANG checked \d+ of the \d+ marks drawn on frame “sky”/ },
  // K1 fails closed when the probe fails: a gate whose probe worker dies before it writes (tried twice), and one whose
  // probe reads no declaration although the page declares an instrument view (each load's own declaration is checked)
  probecrash: { gate: 'probecrash', js: boot("instrumentView: { view: 'inst' }"), head: headIf(IVQ, "document.documentElement.classList.add('seed-iv');"), style: '.seed-iv .inst .cap-t { font-size: 8px !important; }', run: Q, expect: ['views'], match: /the probe load failed twice/ },
  probeblind: { gate: 'probeblind', js: boot("instrumentView: { view: 'inst' }"), head: headIf(IVQ, "document.documentElement.classList.add('seed-iv');"), style: '.seed-iv .inst .cap-t { font-size: 8px !important; }', run: Q, expect: ['views'], match: /declares the instrument view view=inst \(K\.boot\), which the gate never planned/ },
  // R-D (K5): exact grid boundaries; the shared formatter regressed to a float split, a page legend, a ruler's labels
  boundfmt: { head: '<script>J.boundDms = (s) => J.absDm(s / 3600);</script>', js: [["K.bus.state.focus = { kind: 'graha', id: 'Mo' };", "K.bus.state.focus = { kind: 'graha', id: 'Sa' };"]], run: Q, expect: ['grid-bounds', 'errors'], match: /226°40′–240°00′/ },
  boundcap: { js: capCtl(BOUNDSPAN), run: Q, expect: ['grid-bounds', 'errors'], match: /226°40′–240°00′/ },
  boundsvg: { js: capCtl(BOUNDSVG), run: Q, expect: ['grid-bounds', 'errors'], match: /226°40′–240°00′/ },
  boundhalf: { js: capCtl(BOUNDHALF), run: Q, expect: ['grid-bounds', 'errors'], match: /113°20′–120°00′/ },
  // … and in the page's source, where the span would print only after a selection (the source lint)
  boundsrc: { js: [['function page() {\n', 'function bound17() { return J.absDm(17 * K.ring.NAK_W); } void bound17;\nfunction page() {\n']], run: Q, expect: ['grid-bounds'], match: /formats a grid boundary by splitting a float/ },
  // I4 in the inspector (K6): the pāda ruler's labels
  t9ruler: { style: '.why-step .pr-t { font-size: 9px !important; }', run: Q, expect: ['text-10px', 'errors'], match: /pr-t/ },
  // Increase Contrast
  faint: { style: '@media (prefers-contrast: more) { .inst .fu { opacity: 0.2; } }', run: ONLYJ('contrast'), expect: ['contrast'] },
  tokfaint: { style: '@media (prefers-contrast: more) { .inst { --seg-b: var(--chart-fill) !important; } }', run: ONLYJ('contrast'), expect: ['contrast'] },
  // labels, bare
  labelslang: { tail: ready("if (document.documentElement.dataset.labels === 'hi') { const root = document.getElementById('root'); const f = () => root.querySelectorAll('svg.inst [lang]').forEach((e) => e.removeAttribute('lang')); f(); new MutationObserver(f).observe(root, { subtree: true, childList: true }); }"), run: ONLYJ('labels'), expect: ['labels-hi'] },
  barecap: { style: "html[data-bare='1'] .ic-rule { visibility: visible !important; }", run: ONLYJ('bare'), expect: ['bare'] },
};
/** liar2: most seeds in one page (the ones that let it load in every state); the full gate must fail each listed check. */
const LIAR2 = {
  seeds: ['unklagna2', 'spokenstub', 'spokenmut', 'noeq', 'lateerr2', 'lateerr3', 'compstyle', 'clipsvg', 'perfnull', 'idlelate', 'focusghost', 'hitghost', 'tab10', 'hidecomp3', 'colcomp', 'faint', 'labelslang', 'barecap'],
  js: [[CAP, `caption: 'the sky at birth · Vimśottarī ring kit', controls: '${SVG9}${CLIPSPAN}${TINY}${ELLSUB}${BOUNDSPAN}', aria:`]],
  tail: ready(`${ELLSUB_T} if (matchMedia('(prefers-reduced-motion: reduce)').matches) { const s = document.querySelector('svg.inst'); const t0 = performance.now(); (function f(t) { const p = Math.min(1, (t - t0) / 1000); s.style.transform = p < 1 ? 'rotate(' + ((1 - p) * 30) + 'deg)' : ''; if (p < 1) requestAnimationFrame(f); })(t0); }`),
  expect: ['errors', 'late', 'verify', 'audits', 'T-STATE', 'text-10px', 'ellipsis', 'clipped', 'targets-24px', 'T-TRAD', 'T-DIR', 'spelling', 'grid-bounds', 'copy=spoken', 'spoken-coverage',
    'labels-hi', 'reduced-motion', 'focus-sweep', 'contrast', 'bare', 'collapse', 'T-IDLE', 'perf'],
};

/* ---------------------------------------------------------------------------------------------
   The scratch tree and the seeded pages
   --------------------------------------------------------------------------------------------- */
function tree() {
  const P = path.join(WORK, 'prototype'); if (fs.existsSync(P)) fs.rmSync(P, { recursive: true, force: true }); // symlinks are removed, never followed
  fs.mkdirSync(path.join(D, 'js'), { recursive: true });
  for (const f of ['data.js', 'fixtures.js', 'fonts', 'js', 'jyotish.css']) fs.symlinkSync(path.join(PROTO, f), path.join(P, f));
  for (const f of ['data', 'instruments.css']) fs.symlinkSync(path.join(INST, f), path.join(D, f));
  for (const f of fs.readdirSync(path.join(INST, 'js'))) fs.symlinkSync(path.join(INST, 'js', f), path.join(D, 'js', f));
  fs.copyFileSync(path.join(INST, '00-kit.html'), path.join(D, '00-kit.html'));
}
function once(s, a, b, name) { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`seed ${name}: anchor matches ${n} times: ${a.slice(0, 70)}`); return s.replace(a, () => b); }
function write(name, o) {
  let js = fs.readFileSync(path.join(INST, 'js/00-kit.js'), 'utf8'); for (const [a, b] of o.js || []) js = once(js, a, b, name);
  fs.writeFileSync(path.join(D, `js/00-kit-${name}.js`), js);
  let h = fs.readFileSync(path.join(INST, '00-kit.html'), 'utf8');
  h = once(h, '<script src="js/00-kit.js"></script>', `<script src="js/00-kit-${name}.js"></script>${o.tail || ''}`, name);
  if (o.head) h = once(h, '<script src="data/meta.js"></script>', `<script src="data/meta.js"></script>${o.head}`, name);
  if (o.style) h = once(h, '</style>', `  /* seeded */ ${o.style}\n</style>`, name);
  fs.writeFileSync(path.join(D, `00-kit-${name}.html`), h); return `00-kit-${name}`;
}
function liar2() {
  const o = { js: [...LIAR2.js], style: '', tail: LIAR2.tail, head: '' };
  for (const s of LIAR2.seeds) { const d = SEEDS[s]; o.js.push(...(d.js || [])); if (d.style) o.style += ` ${d.style}`; if (d.tail) o.tail += d.tail; if (d.head) o.head += d.head; }
  return write('liar2', o);
}

/** Gate faults (K1): a copy of gate.cjs in the scratch tree with one fault injected at an anchor that must match exactly
    once (the production gate carries no test seam): the probe worker exits before it writes, or the probe reads no
    declaration. The copy runs the same Electron (GATE_ELECTRON). */
const FAULTS = {
  probecrash: ['  if (PROBE) { const win = await open(jobs[0]);', '  if (PROBE) { app.exit(3); return; }\n  if (PROBE) { const win = await open(jobs[0]);'],
  probeblind: ["state: (window.__verify || {}).state || null })", 'state: null })'],
};
function electron() { for (let d = __dirname; ; d = path.dirname(d)) { const p = path.join(d, 'node_modules/.bin/electron'); if (fs.existsSync(p)) return p; if (path.dirname(d) === d) return null; } }
function faultGate(name) {
  const [a, b] = FAULTS[name]; const f = path.join(WORK, 'tools', `gate-${name}.cjs`); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, once(fs.readFileSync(GATE, 'utf8'), a, b, `fault ${name}`)); return f;
}
/** Run the gate on a page of the scratch tree: { code, fails: {check: [msg]}, ran: {check: n}, out }. */
function gate(slug, args, tag, fault = null) {
  const out = path.join(WORK, 'out', tag); fs.mkdirSync(out, { recursive: true });
  const g = fault ? faultGate(fault) : GATE; const env = fault ? { ...process.env, GATE_ELECTRON: process.env.GATE_ELECTRON || electron() } : process.env;
  return new Promise((res) => { const p = spawn(process.execPath, [g, slug, '--dir', D, '--out', out, ...args], { stdio: ['ignore', 'pipe', 'pipe'], env }); let log = '';
    p.stdout.on('data', (d) => { log += d; }); p.stderr.on('data', (d) => { log += d; });
    p.on('exit', (code) => { const fails = {}; const where = {}; const ran = {}; try { const r = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8'));
      for (const x of r.results) { for (const c of x.ran || []) ran[c] = (ran[c] || 0) + 1; for (const f of x.fails || []) { (fails[f.check] = fails[f.check] || []).push(f.msg); (where[f.check] = where[f.check] || []).push(x.job.name); } } } catch (e) { /* no report: exit code only */ }
      res({ code, fails, where, ran, log, out }); }); });
}
async function pool(items, n, f) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k], k); } })); return out; }
function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }

(async () => {
  const t0 = Date.now(); tree(); const rows = []; let bad = 0; const say = (s) => console.log(s);
  // the gate's own command line: an unknown --only name exits 2; a selection with no load exits 1
  const c1 = await gate('00-kit', ['--only', 'focus-swep'], 'cli-unknown'); const c2 = await gate('00-kit', ['--quick', '--only', 'contrast'], 'cli-empty');
  const okCli = c1.code === 2 && c2.code === 1 && /0 loads ran/.test(c2.log); if (!okCli) bad++;
  say(`${okCli ? 'ok  ' : 'BAD '} cli: --only focus-swep exits ${c1.code} (want 2); --quick --only contrast exits ${c2.code} (want 1, "0 loads ran")`);
  // controls: the unseeded copy passes (quick, a report-name --only, and the unknown state); a clean instrument view is
  // its own loads (quick: 5 + 5); a default view without a drawing defers contrast to a clean instrument view; clean
  // gate modes pass (2 widths × 2 schemes each); an engine value range one unit above a grid step is no grid span
  const CTL = [
    { tag: 'control-quick', run: Q }, { tag: 'control-only-errors', run: ['--quick', '--only', 'errors,focus-sweep'] }, { tag: 'control-unknown', run: QU },
    { tag: 'control-iv', seed: { js: boot("instrumentView: { wheel: 'lagna-left' }") }, run: Q, loads: 10 },
    { tag: 'control-ivcontrast', seed: { js: boot("instrumentView: { view: 'inst' }"), head: headIf(`!${IVQ}`, COLLAPSE) }, run: ONLYJ('contrast'), loads: 4 },
    { tag: 'control-modes', seed: { js: boot("gateModes: [{ wheel: 'aries-top' }, { wheel: 'lagna-left' }]") }, run: ONLYJ('modes'), loads: 8 },
    // R-D names a boundary printed one unit LOW: an engine day range one unit above the 1° grid (10's e, truncated as
    // the rule asks) is not a grid span and must pass
    { tag: 'control-boundhigh', seed: { js: capCtl('<span class="lgdv" data-role="legend" style="font-size:11px">e from 145°00′ to 146°01′</span>') }, run: Q },
    // a page's own frame (no built-in kind, not turning) read through an honest check(el), 3 marks; a check(el) on the
    // built-in sky frame runs on top of the kit's own reading and, with nothing drawn off, changes nothing
    { tag: 'control-hook', seed: { js: [['const S = new K.Scene(ID, g.W, g.H); S.frame(f);', 'const S = new K.Scene(ID, g.W, g.H); S.frame(f); f.check = () => ({ ang: 0 });'], ['readout(S, g, fz);', "readout(S, g, fz); S.frame({ name: 'qastrip', kind: 'strip', check: (el) => ({ ang: Math.abs((g.W - 4 - +el.getAttribute('x1')) / 3 - +el.dataset.i) }) }); for (let i = 0; i < 3; i++) S.line('ink', [g.W - 4 - i * 3, g.H - 40], [g.W - 4 - i * 3, g.H - 30], 'fu', ` data-i=\"${i}\" data-fr=\"qastrip\"`);"]] }, run: Q },
  ].filter((c) => !ONLY || ONLY.includes(c.tag));
  const ctl = await pool(CTL, JOBS, (c) => gate(c.seed ? write(c.tag, c.seed) : '00-kit', c.run, c.tag));
  for (const [k, r] of ctl.entries()) { const c = CTL[k]; const n = r.ran.ready || 0; const ok = r.code === 0 && n > 0 && (!c.loads || n === c.loads); if (!ok) bad++;
    say(`${ok ? 'ok  ' : 'BAD '} ${c.tag}: exit ${r.code}, ${n} loads${c.loads ? ` (want ${c.loads})` : ''}${ok ? '' : `; fails: ${Object.entries(r.fails).map(([ch, m]) => `${ch}: ${m[0]}`).join(' | ').slice(0, 400)}`}`); }
  // every seed fails the check that owns it (and, with `match`, with the failure it owns: its message, or with
  // matchIn 'load' the name of the load it fails in)
  const names = Object.keys(SEEDS).filter((n) => !ONLY || ONLY.includes(n)); const slugs = names.map((n) => write(n, SEEDS[n]));
  const res = await pool(names, JOBS, (n, i) => gate(slugs[i], SEEDS[n].run, n, SEEDS[n].gate || null));
  names.forEach((n, i) => { const r = res[i]; const sd = SEEDS[n];
    const owns = (c) => r.fails[c] && (!sd.match || (sd.matchIn === 'load' ? r.where[c] : r.fails[c]).some((x) => sd.match.test(x)));
    const hit = sd.expect.filter(owns); const ok = r.code === 1 && hit.length > 0; if (!ok) bad++;
    const k = hit.length ? r.fails[hit[0]].findIndex((m, j) => !sd.match || sd.match.test(sd.matchIn === 'load' ? r.where[hit[0]][j] : m)) : -1;
    rows.push({ seed: n, ok, exit: r.code, expect: sd.expect, caughtBy: Object.keys(r.fails), first: hit.length ? r.fails[hit[0]][k] : null, load: hit.length ? r.where[hit[0]][k] : null });
    say(`${ok ? 'ok  ' : 'BAD '} ${n.padEnd(12)} exit ${r.code}; ${hit.length ? `${hit[0]}: ${String(r.fails[hit[0]][k]).slice(0, 150)}${sd.matchIn === 'load' ? ` [${r.where[hit[0]][k]}]` : ''}` : `no ${sd.expect.join('/')} failure${sd.match ? ` matching ${sd.match}` : ''} (failed: ${Object.keys(r.fails).join(', ') || 'nothing'})`}`); });
  // liar2: the full gate fails every check it targets; the 1x legs are true 1x rasters
  if (!argv.includes('--no-liar') && (!ONLY || ONLY.includes('liar2'))) {
    const r = await gate(liar2(), [], 'liar2'); const miss = LIAR2.expect.filter((c) => !r.fails[c]); const ok = r.code === 1 && !miss.length; if (!ok) bad++;
    say(`${ok ? 'ok  ' : 'BAD '} liar2 (full gate, ${r.ran.ready || 0} loads): exit ${r.code}; failed ${LIAR2.expect.length - miss.length}/${LIAR2.expect.length} targeted checks${miss.length ? `; PASSED: ${miss.join(', ')}` : ''}`);
    const ones = fs.readdirSync(r.out).filter((f) => /_1x\.png$/.test(f)); const wrong = ones.filter((f) => { const m = /_(\d{4})_(light|dark)_1x\.png$/.exec(f); const s = pngSize(path.join(r.out, f)); return !m || s.w !== +m[1] || s.h !== 900; });
    const okR = ones.length > 0 && !wrong.length; if (!okR) bad++; say(`${okR ? 'ok  ' : 'BAD '} raster: ${ones.length} 1x screenshots, ${wrong.length} not window-sized (${wrong.slice(0, 2).join(', ')})`);
    rows.push({ seed: 'liar2', ok, exit: r.code, expect: LIAR2.expect, caughtBy: Object.keys(r.fails), missed: miss });
  }
  fs.writeFileSync(path.join(WORK, 'selftest.json'), JSON.stringify({ rows }, null, 1));
  say(`${bad ? `FAIL: ${bad} self-test case${bad === 1 ? '' : 's'}` : 'PASS: every seeded defect is caught by its check'} (${((Date.now() - t0) / 1000).toFixed(0)} s; ${path.join(WORK, 'selftest.json')})`);
  process.exit(bad ? 1 : 0);
})();
