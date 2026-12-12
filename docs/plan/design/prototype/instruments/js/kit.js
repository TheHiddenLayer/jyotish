/* =============================================================================================
   JYOTISH · INSTRUMENTS — kit.js (window.K). INSTRUMENTS.md §1 made executable, shared by every Tier 1 page.
   Load after ../data.js, ../fixtures.js, ../js/core.js, ../js/icons.js, ../js/chart.js, ../js/components.js and the
   generated data/*.js. It never computes astrology (D24, §1.12): it maps engine/oracle numbers to space (F1–F6),
   formats, interpolates engine series that carry value + derivative + maxErrorDeg (cubic Hermite), and audits.

     1  Frames        F1 sky · F2 sun-locked · F3 count-from · F4 time · F5 time × longitude · F6 in-sign ruler
     2  Series        Hermite on INST series (never extrapolated)
     3  Scene         SVG string builder that registers every stroke, text box, angle and time it draws
     4  Ring kit      zodiac bezel, pāda / navāṃśa ring, bhāva ring + wedges, graha markers (measured spreading,
                      elbow leaders 2 px short), Lagna line, view-instant marks
     5  Audits        per instrument (__verify.instruments[id]) and per page (port of screens.js selfCheck)
     6  Motion        token durations / easings, interruptible tweens, reduced motion, ?frame= / __setFrame(f)
     7  Bus           one focus object, one view instant, one tolerance; hover REVEALs, click / Enter selects
     8  Inspector     focus → inspector aside (components.js inspectors + a period inspector)
     9  Rule line     rule · source · variant tags · checks that fail closed
     10 Shell, mounts, boot
   ============================================================================================= */
(function () {
'use strict';
const J = window.J;
if (!J || !J.tw || !J.chartHeader || !J.boundDms) throw new Error('kit.js: load ../js/core.js, icons.js, chart.js and components.js first');
const K = (window.K = window.K || {});
const INST = window.INST || {};
const { GR, PLANETS, SIGNS, NAK, esc, sa, deva, num, tw } = J;
window.__errors = window.__errors || [];
window.__verify = window.__verify || {};
window.__verify.instruments = window.__verify.instruments || {};

const RAD = Math.PI / 180;
const r3 = (v) => Math.round(v * 1000) / 1000;
const r1 = (v) => Math.round(v * 10) / 10;
const mod360 = (x) => ((x % 360) + 360) % 360;
/** signed a − b in [−180, 180) */
const sdiff = (a, b) => mod360(a - b + 180) - 180;
const normTheta = (t) => mod360(t + 180) - 180;
const err = (m) => window.__errors.push(m);
const qs = new URLSearchParams(location.search);

/* =============================================================================================
   0. States, labels and reading modes (SCOPE rulings I6, I7, I8). The query selects them; every page reads them
   through K.state / K.label, never through J.C1 or INST.natal directly.
     ?chart=c2|polar|unknown   a second chart, a polar birthplace, the reference chart with its time unknown
                               (tools/gen.py writes data/state-<key>.js and -slow.js; loaded here, before the page)
     ?labels=hi                Devanagari labels (display.labels.script = 'hi'; tables from src/shared/constants)
     ?bare=1                   legends, captions, the rule line and the companions hidden (T-COMP blind reads)
     ?style=north|south|east   the chart style the wheel direction follows (I2); ?wheelDir= overrides it
   ============================================================================================= */
const STATE_ALIAS = { ref: 'ref', c1: 'ref', c2: 'c2', polar: 'polar', unknown: 'unknown' };
const STATE_TAB = { ref: 'c1', c2: 'c2', polar: 'c3', unknown: 'c3' };
const stateQ = qs.get('chart'); const stateKey = stateQ === null ? 'ref' : (STATE_ALIAS[stateQ] || null);
if (stateKey === null) err(`state: ?chart=${stateQ} is not a state (ref, c2, polar, unknown)`);
const LABELS = qs.get('labels') === 'hi' ? 'hi' : 'en';
if (qs.get('labels') !== null && qs.get('labels') !== 'hi' && qs.get('labels') !== 'en') err(`labels: ?labels=${qs.get('labels')} is not a script (en, hi)`);
// parser-inserted <script> tags written now run after kit.js and before the page script, so a page reads its state
// synchronously at the top level (file://, no fetch)
if (document.readyState === 'loading') {
  if (stateKey && stateKey !== 'ref') {
    document.write(`<script src="data/state-${stateKey}.js"><\/script>`);
    if (INST.slow) document.write(`<script src="data/state-${stateKey}-slow.js"><\/script>`);
  }
  if (LABELS === 'hi' && !INST.labels) document.write('<script src="data/labels.js"><\/script>');
}
document.documentElement.dataset.labels = LABELS;
if (qs.get('bare') === '1') document.documentElement.dataset.bare = '1';
const STATE_NOTE = {
  ref: 'the reference chart (CHART1)', c2: 'the second chart (CHART2)', polar: 'a polar birthplace (no sunrise on the birth day)',
  unknown: 'the reference chart with its birth time unknown',
};
/** The selected state. Getters resolve at access time (the state files load after kit.js). A part the state has no
    data for throws a named error; a page declares the states it draws in K.boot(…, { states }). */
let stateMemo = null;
function stateData() {
  if (stateMemo) return stateMemo;
  const S = window.INST && window.INST.states && window.INST.states[stateKey];
  if (!S) throw new Error(`state ${stateKey}: data/state-${stateKey}.js did not load (run tools/gen.py)`);
  return (stateMemo = S);
}
/** T-STATE (unknown birth time): the engine's noon Lagna and bhāvas are a working assumption, never a fact. A page
    gets a view of the chart in which reading them is a named error (and throws, so nothing is drawn from them); the
    kit's own companions read the engine object itself (RAW) and draw "undetermined". */
const RAW = Symbol('kit.raw');
const UNDETERMINED = { lagna: 'the Lagna', houses: 'the bhāvas' }; const IS = { lagna: 'is', houses: 'are' };
function undeterminedView(obj, what) {
  return new Proxy(obj, { get(t, k, r) {
    if (k === RAW) return t;
    if (typeof k === 'string' && UNDETERMINED[k] && what.includes(k)) {
      const m = `state ${stateKey}: the page read ${k === 'lagna' && what.length === 1 ? 'K.state.natal' : 'K.state.c'}.${k}, ${UNDETERMINED[k]} computed for local noon; the birth time is unknown, so ${UNDETERMINED[k]} ${IS[k]} undetermined and never drawn (T-STATE)`;
      err(m); throw new Error(m);
    }
    return Reflect.get(t, k, r);
  } });
}
/** The engine object behind a (possibly trapped) chart view: the kit's companions and inspectors read this. */
const raw = (c) => (c && c[RAW]) || c;
const views = new Map();
const view = (obj, what) => { if (!obj || stateKey !== 'unknown') return obj; if (!views.has(obj)) views.set(obj, undeterminedView(obj, what)); return views.get(obj); };
const state = {
  key: stateKey, query: stateQ, note: STATE_NOTE[stateKey] || '', tab: STATE_TAB[stateKey] || 'c1',
  /** The engine ChartResult (data.js CHART1 / CHART2 verbatim, or tools/engine.mjs for polar and unknown). Under the
      unknown state, reading c.lagna or c.houses is a named error (T-STATE: no Lagna, no bhāvas). */
  get c() { if (stateKey === 'ref') return J.C1; if (stateKey === 'c2') return J.C2; return view(stateData().engine, ['lagna', 'houses']); },
  /** The oracle twin (INST.natal shape), cross-checked against c by tools/gen.py. Under the unknown state, natal.lagna
      is a named error. */
  get natal() { return stateKey === 'ref' ? window.INST.natal : view(stateData().natal, ['lagna']); },
  /** A page's own generated data for this state: INST.<name> for the reference chart; for another state
      INST.states.<key>.pages.<name> or INST.<name><Key> (e.g. INST.strataC2), written by the page's generator. A state
      the generator never wrote is a named error, never the reference chart's data (T-STATE). */
  page(name) {
    const I = window.INST || {}; if (stateKey === 'ref') { const v = INST_REAL.has(name) ? INST_REAL.get(name) : I[name]; if (v === undefined) throw new Error(`page data: INST.${name} did not load (run its tools/gen_NN.py)`); return v; }
    const S = I.states && I.states[stateKey]; const k2 = name + STATE_SUFFIX[stateKey];
    const v = (S && S.pages && S.pages[name]) ?? (INST_REAL.has(k2) ? INST_REAL.get(k2) : I[k2]);
    if (v === undefined) throw new Error(`state ${stateKey}: no page data ${name} for ${STATE_NOTE[stateKey]} (the page's generator must write INST.states.${stateKey}.pages.${name} or INST.${k2}; the reference chart's INST.${name} is never drawn for another chart)`);
    return v;
  },
  /** Birth-time sensitivity per U (INST.sens shape); null when the engine has none (unknown time). */
  get sens() { return stateKey === 'ref' ? window.INST.sens : stateData().sens; },
  /** Slow-graha series from the birth (INST.slow shape); loaded when the page loads data/slow.js. */
  get slow() { if (stateKey === 'ref') return window.INST.slow; const s = stateData().slow; if (!s) throw new Error(`state ${stateKey}: no slow series (the page must load data/slow.js before js/kit.js)`); return s; },
  /** The now instant's data at the app's now place: the same in every state (not chart-dependent). */
  get today() { return window.INST.today; },
  /** The oracle cross-checks behind this state's data (INST.meta for the reference). */
  get meta() { return stateKey === 'ref' ? window.INST.meta : { ok: stateData().ok, checks: stateData().checks }; },
  get label() { return this.c.input.name; },
  get timeKnown() { return this.c.input.timeKnown !== false; },
  get polar() { const P = this.c.panchanga; return !!(P && P.sun && P.sun.sunrise === null); },
  /** Whether the state has a part: has('sens'), has('slow'), has('natal'). */
  has(part) { try { const v = this[part]; return v !== null && v !== undefined; } catch (e) { return false; } },
  /** Throws a named error unless every part exists in this state. */
  need(...parts) { for (const p of parts) if (!this.has(p)) throw new Error(`state ${stateKey}: no ${p} for ${STATE_NOTE[stateKey]}${p === 'sens' && !this.timeKnown ? ' (the birth time is unknown)' : ''}`); return this; },
  supported: ['ref'],
};
// fail closed: under another state, the reference chart's own objects are never read (a page that does would draw
// CHART1's facts beside another chart's companions). Trapped: J.C1, window.CHART1 (and window.CHART2 unless the state
// is c2), INST.natal / slow / sens / meta, and every page key of INST (INST.<page>) that is not this state's own
// (INST.<page><Key>); under the reference state, every other state's page keys. INST.today (the now instant, the same
// in every state), INST.labels and INST.states stay readable. Read K.state.c / natal / slow / sens / page(name).
const STATE_SUFFIX = { ref: '', c2: 'C2', polar: 'Polar', unknown: 'Unknown' };
const INST_FREE = new Set(['states', 'labels', 'today']);
const INST_REAL = new Map(); const trapped = new Set();
function trapGlobal(obj, name, label, hint, store) {
  if (!obj || !(name in obj) || trapped.has(`${label}`)) return; const d = Object.getOwnPropertyDescriptor(obj, name); if (d && !d.configurable) return;
  const real = obj[name]; if (store) store.set(name, real); trapped.add(label);
  Object.defineProperty(obj, name, { configurable: true, enumerable: true, get() { err(`state ${stateKey}: the page read ${label}, ${hint}; read K.state.${name === 'C1' || /^CHART/.test(name) ? 'c' : ['natal', 'slow', 'sens', 'meta'].includes(name) ? name : `page('${name.replace(/(C2|Polar|Unknown)$/, '')}')`}`); return real; }, set(v) { trapped.delete(label); Object.defineProperty(obj, name, { configurable: true, enumerable: true, writable: true, value: v }); } });
}
/** (Re)installs the traps; boot() runs it again, so page data loaded after kit.js is trapped too. */
function trapState() {
  if (!stateKey) return; const I = window.INST || {}; const own = STATE_SUFFIX[stateKey];
  const other = (k) => Object.entries(STATE_SUFFIX).some(([s, x]) => x && s !== stateKey && k.endsWith(x) && k.length > x.length);
  if (stateKey !== 'ref') {
    trapGlobal(J, 'C1', 'J.C1', "the reference chart's data");
    trapGlobal(window, 'CHART1', 'window.CHART1', "the reference chart's engine JSON");
    if (stateKey !== 'c2') trapGlobal(window, 'CHART2', 'window.CHART2', "the second chart's engine JSON");
  }
  for (const k of Object.keys(I)) {
    if (INST_FREE.has(k)) continue;
    const mine = own ? k.endsWith(own) && k.length > own.length : !other(k);
    if (stateKey === 'ref' ? other(k) : !mine) trapGlobal(I, k, `INST.${k}`, stateKey === 'ref' ? "another state's data" : "the reference chart's data", INST_REAL);
  }
}
trapState();
state.raw = raw;
K.state = state;

/** Labels in the selected script (display §2; ?labels=hi). Devanagari runs keep the 'Inter' font spec: J.tw and the
    SVG both resolve it to var(--font-ui), whose fallback is Noto Sans Devanagari. */
function lbl() { const L = window.INST && window.INST.labels; if (!L) throw new Error('labels: data/labels.js did not load (run tools/gen.py)'); return L; }
const label = {
  script: LABELS, hi: LABELS === 'hi', lang: LABELS === 'hi' ? 'sa-Deva' : 'sa-Latn',
  graha: (id) => (LABELS === 'hi' ? lbl().graha[id].abbrHi : id),
  grahaName: (id) => (LABELS === 'hi' ? lbl().graha[id].deva : GR[id].iast),
  sign: (s) => (LABELS === 'hi' ? lbl().sign[s].abbrHi : SIGNS[s].abbr),
  signName: (s) => (LABELS === 'hi' ? lbl().sign[s].deva : SIGNS[s].iast),
  nak: (n) => (LABELS === 'hi' ? lbl().nakshatra[n].shortHi : NAK_SHORT_IAST[n]),
  nakName: (n) => (LABELS === 'hi' ? lbl().nakshatra[n].deva : NAK[n].iast),
};
K.label = label;

/* =============================================================================================
   1. Frames (§1.2). wheelTheta is the single F1 implementation (model/wheel.ts); sunTheta and countTheta sit beside
   it. Angles are SVG degrees, clockwise-positive on screen. `rot` is the only animated parameter: a MORPH or SHIFT
   of a circular frame interpolates it, so every mark travels along its own arc (never a chord).
   ============================================================================================= */
const WHEEL_DEFAULT = { orientation: 'aries-top' }; // display.wheel.orientation default
const STYLES = ['north', 'south', 'east'];
/** I2: the wheel turns the way the chart beside it reads. South Indian clockwise, North and East anticlockwise; an
    explicit display.wheel.direction overrides it (?wheelDir= stands in for the setting in the prototype). */
const STYLE_DIRECTION = { south: 'clockwise', north: 'anticlockwise', east: 'anticlockwise' };
/** The chart style in force: ?style=, else the page's own default (north). */
function chartStyle(fallback = 'north') { const q = qs.get('style'); return STYLES.includes(q) ? q : fallback; }
/** The frame setting for chart c drawn beside a chart of `style` (default chartStyle()). Records the expectation the
    instrument audit holds every circular frame to (T-DIR). */
function wheelSetting(c, style) {
  const st = STYLES.includes(style) ? style : chartStyle();
  const w = (c.settings.display && c.settings.display.wheel) || {}; const q = qs.get('wheelDir');
  const override = q === 'clockwise' || q === 'anticlockwise' ? q : w.direction;
  const r = { orientation: w.orientation || WHEEL_DEFAULT.orientation, direction: override || STYLE_DIRECTION[st], style: st, source: override ? 'setting' : 'style', fromChart: !!(w.orientation || w.direction) };
  frameExpect.direction = r.direction; frameExpect.style = st; frameExpect.source = r.source;
  return r;
}
const frameExpect = { direction: null, style: null, source: null };
/** What the page used, for the gate (T-DIR: a page that builds a circular frame must register it with S.frame and
    carry measurable radial marks; T-PERF: a page that morphs or configures the time bar must give __perf hooks). */
const USE = (window.__verify.use = { circleFrames: 0, frameMorph: 0, run: {}, scrub: 0, timeConfigured: false, steppers: 0 });
function wheelTheta(lon, o, d, asc = 0) {
  if (o === 'aries-top') return d === 'anticlockwise' ? -90 - lon : -90 + lon;
  return d === 'anticlockwise' ? 180 - (lon - asc) : 180 + (lon - asc);
}
function sunTheta(e, d) { return d === 'anticlockwise' ? -90 - e : -90 + e; }
function countTheta(k, d) { return d === 'anticlockwise' ? -90 - 30 * (k - 1) : -90 + 30 * (k - 1); }
const ORIENT_CAP = { 'aries-top': 'Meṣa top', 'lagna-left': 'Lagna east' };

/** A circular frame: kind 'sky' (F1, data = sidereal λ), 'sun' (F2, data = λ, e = λ − λ☉) or 'count' (F3, data = k).
    pt(v, r) → [x, y]; theta(v) → SVG degrees; sense = dθ/dv sign (−1 anticlockwise). */
function circleFrame(kind, o) {
  if (!o._morph) USE.circleFrames++;
  const f = { kind, cx: o.cx, cy: o.cy, orientation: o.orientation || 'aries-top', direction: o.direction || 'anticlockwise', asc: o.asc || 0, sun: o.sun || 0, rot: o.rot || 0, name: o.name || kind };
  f.sense = f.direction === 'anticlockwise' ? -1 : 1;
  f.base = kind === 'sky' ? (v) => wheelTheta(v, f.orientation, f.direction, f.asc)
    : kind === 'sun' ? (v) => sunTheta(sdiff(v, f.sun), f.direction)
      : (k) => countTheta(k, f.direction);
  f.theta = (v) => normTheta(f.base(v) + f.rot);
  f.pt = (v, r) => { const t = f.theta(v) * RAD; return [f.cx + r * Math.cos(t), f.cy + r * Math.sin(t)]; };
  f.caption = kind === 'sky' ? `Sky · ${ORIENT_CAP[f.orientation]}` : kind === 'sun' ? 'Sun at top' : o.ref || 'from Lagna';
  return f;
}
/** F4: x = x0 + W·(t − t0)/(t1 − t0), t in JD UT. inv(x) → t. */
function timeFrame(o) { const f = { kind: 'time', name: o.name || 'time', ...o }; f.x = (t) => f.x0 + (f.W * (t - f.t0)) / (f.t1 - f.t0); f.inv = (x) => f.t0 + ((x - f.x0) * (f.t1 - f.t0)) / f.W; return f; }
/** F5: y = yRef − k·wrap(λ − λref), longitude increasing upward. */
function lonFrame(o) { const f = { kind: 'lon', name: o.name || 'lon', ...o }; f.y = (lon) => f.yRef - f.k * sdiff(lon, f.lonRef); return f; }
/** F6: x = x0 + P·d/30, d ∈ [0, 30). */
function rulerFrame(o) { const f = { kind: 'ruler', name: o.name || 'ruler', ...o }; f.x = (d) => f.x0 + (f.P * d) / 30; return f; }
/** Interpolate between two circular frames of the same kind (MORPH): the shortest signed rotation, eased p ∈ [0, 1].
    p = 1 returns the target frame itself, so the last frame of a morph equals a cold render bit for bit. */
function morphFrame(a, b, p) {
  USE.frameMorph++;
  if (p >= 1) return b;
  if (a.direction !== b.direction) return p < 0.5 ? a : b; // a mirror is not a rotation: discontinuous, it snaps
  const d = sdiff(b.theta(0), a.theta(0));
  return circleFrame(a.kind, { ...a, rot: a.rot + d * Math.max(0, p), _morph: true });
}
K.frame = { wheelSetting, chartStyle, STYLE_DIRECTION, expect: frameExpect, wheelTheta, sunTheta, countTheta, circle: circleFrame, time: timeFrame, lon: lonFrame, ruler: rulerFrame, morph: morphFrame, ORIENT_CAP, sdiff, mod360 };

/* ---------------------------------------------------------------------------------------------
   1b. Exact grid boundaries (R-D). A boundary of a fixed grid (sign 1800′, nakṣatra 800′, pāda and navāṃśa 200′, any
   varga division that is a whole number of arc-seconds) is formatted from integer arc-seconds, never by splitting a
   float: J.absDm(17 · 40/3) prints 226°39′ for Jyeṣṭhā's 226°40′. Engine longitudes and instants keep the truncation
   rule (J.dm, J.dms). One formatter: components.js boundDms (the workspace inspector's spans and pāda ruler use it).
     K.fmt.bound(sec, o)      integer arc-seconds → 226°40′ (o.sec: seconds always / never; o.inSign, o.end)
     K.fmt.at(kind, k, o)     the k-th boundary of a grid: 'sign' | 'nak' | 'pada' | 'navamsa' | n (the D-n parts of a sign)
     K.fmt.span(kind, k, o)   its span: 226°40′–240°00′ (the end of the last span prints 360°00′, in-sign 30°00′)
     K.fmt.lon(lon, o)        a longitude that is a grid boundary by construction (k · NAK_W), snapped to its whole
                              arc-second (an error when it is not within 1e-6″ of one: then it is not a boundary)
   --------------------------------------------------------------------------------------------- */
const GRID_SEC = { sign: 108000, nak: 48000, pada: 12000, navamsa: 12000 };
function gridStep(kind) { const s = typeof kind === 'number' ? 108000 / kind : GRID_SEC[kind]; if (!Number.isInteger(s) || s <= 0) throw new Error(`K.fmt: ${kind} is not a grid of whole arc-seconds (sign, nak, pada, navamsa or a D-n whose parts are whole arc-seconds)`); return s; }
const fmt = {
  GRID: GRID_SEC,
  bound: (sec, o) => J.boundDms(sec, o),
  at: (kind, k, o) => J.boundDms(k * gridStep(kind), o),
  span: (kind, k, o = {}) => `${J.boundDms(k * gridStep(kind), o)}–${J.boundDms((k + 1) * gridStep(kind), { ...o, end: true })}`,
  lon: (lon, o) => { const x = lon * 3600; const n = Math.round(x); if (!(Math.abs(x - n) <= 1e-6)) throw new Error(`K.fmt.lon: ${lon}° is not a whole number of arc-seconds (a grid boundary is exact; format an engine longitude with J.dm)`); return J.boundDms(n, o); },
};
K.fmt = fmt;

/* =============================================================================================
   2. Series: cubic Hermite on engine/oracle samples that carry value and derivative (§1.12). Out of range → null.
   ============================================================================================= */
function hermite(t, ta, tb, ya, yb, va, vb) {
  const h = tb - ta, s = (t - ta) / h, s2 = s * s, s3 = s2 * s; const ybu = ya + sdiff(yb, ya);
  return mod360((2 * s3 - 3 * s2 + 1) * ya + (s3 - 2 * s2 + s) * h * va + (-2 * s3 + 3 * s2) * ybu + (s3 - s2) * h * vb);
}
function bsearch(arr, t) { let lo = 0, hi = arr.length - 1; if (t < arr[0] || t > arr[hi]) return -1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m] <= t) lo = m; else hi = m; } return lo; }
/** Uniform series {t0, stepDays, n, lon[], speed[]} (INST.slow.series[body]). */
function atUniform(S, t) {
  const i = Math.floor((t - S.t0) / S.stepDays); if (i < 0 || i > S.n - 1 || t > S.t0 + (S.n - 1) * S.stepDays) return null;
  const j = Math.min(i, S.n - 2); const ta = S.t0 + j * S.stepDays;
  return hermite(t, ta, ta + S.stepDays, S.lon[j], S.lon[j + 1], S.speed[j], S.speed[j + 1]);
}
/** Non-uniform series with jdUt[]: value array + rate array (INST.today.sunMoon, INST.today.lagna). */
function atSampled(ts, val, rate, t) { const i = bsearch(ts, t); if (i < 0) return null; const j = Math.min(i, ts.length - 2); return hermite(t, ts[j], ts[j + 1], val[j], val[j + 1], rate[j], rate[j + 1]); }
function sunMoonAt(sm, t) {
  if (!sm) return null; const sun = atSampled(sm.jdUt, sm.sunLon, sm.sunSpeed, t); if (sun === null) return null;
  return { sun, moon: atSampled(sm.jdUt, sm.moonLon, sm.moonSpeed, t), elong: atSampled(sm.jdUt, sm.elong, sm.elongRate, t), yogaSum: atSampled(sm.jdUt, sm.yogaSum, sm.yogaRate, t), maxErrorDeg: sm.maxErrorDeg };
}
K.series = { hermite, atUniform, atSampled, sunMoonAt, lagnaAt: (lg, t) => (lg ? atSampled(lg.jdUt, lg.lon, lg.rate, t) : null) };

/* =============================================================================================
   3. Scene: an SVG string builder. Every stroked primitive is registered (geometry + data-k) for the crossing audit;
   every text is measured with J.tw (tnum, the caller's font) and written start-anchored with data-w, so the type
   audit can hold the rendered advance to it (0.25 px). Text boxes use Inter's em box (ascent .969, descent .242 em:
   what getBBox reports); the instrument audit reads the real boxes back from the DOM and reports any drift.
   ============================================================================================= */
const ASC = 0.969, DESC = 0.242;
/** A label with Devanagari in it (?labels=hi) is set in the --font-ui fallback, Noto Sans Devanagari, whose drawn box
    follows the glyphs (below-base vowel signs reach lower, ू overhangs its advance). Such a run's box is measured as
    drawn (a hidden probe text at the run's size and weight, cached per text and font); the baseline stays Inter's, so
    neighbouring labels share it. Latin runs keep the Inter em box. */
const DEVA_RE = /[ऀ-ॿ]/; const INK = new Map(); let inkProbe = null;
function inkRun(t, font) {
  const k = `${font}|${t}`; if (INK.has(k)) return INK.get(k);
  if (!inkProbe) { const ns = 'http://www.w3.org/2000/svg'; const sv = document.createElementNS(ns, 'svg'); sv.setAttribute('class', 'k-ink-probe'); sv.setAttribute('width', '10'); sv.setAttribute('height', '10'); sv.setAttribute('aria-hidden', 'true');
    sv.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;font-family:var(--font-ui);font-variant-numeric:tabular-nums'; inkProbe = document.createElementNS(ns, 'text'); inkProbe.setAttribute('x', '0'); inkProbe.setAttribute('y', '0'); inkProbe.setAttribute('lang', 'sa-Deva'); sv.appendChild(inkProbe); document.body.appendChild(sv); }
  const [w, z] = font.split(' '); inkProbe.style.fontWeight = w; inkProbe.style.fontSize = z; inkProbe.textContent = nb(t); const b = inkProbe.getBBox();
  const r = [b.x, b.y, b.x + b.width, b.y + b.height]; INK.set(k, r); return r;
}
function inkBox(runs, x0, base) {
  let x = x0; const B = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [t, f, , dx] of runs) { x += dx || 0; const z = fontSize(f); const r = DEVA_RE.test(t) ? inkRun(t, f) : [0, -ASC * z, tw(nb(t), f), DESC * z];
    B[0] = Math.min(B[0], x + r[0]); B[1] = Math.min(B[1], base + r[1]); B[2] = Math.max(B[2], x + r[2]); B[3] = Math.max(B[3], base + r[3]); x += tw(nb(t), f); }
  return B;
}
const SEL_PAD = 3.5; // the focused label's pill reaches this far either side; packers reserve it for every label
const STROKE_CLEAR = 2; // ticks and leaders end 2 px short of text (§1.10)
const MIN_PIECE = 1.5;
const MIN_TEXT_PX = 10; // I4: data text is never under 10 px (no exceptions)
const HIT_MIN = 24;     // I6: pointer targets at least 24 × 24 CSS px (WCAG 2.5.8)
const fontSize = (font) => parseFloat(font.split(' ')[1]);
const nb = (t) => t.replace(/^ +| +$/g, (m) => '\u00a0'.repeat(m.length));
const LAYERS = ['back', 'fill', 'line', 'ink', 'text', 'top', 'hit'];
function clipT(p0, p1, b) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1]; let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, p0[0] - b[0]], [dx, b[2] - p0[0]], [-dy, p0[1] - b[1]], [dy, b[3] - p0[1]]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
  return t0 < t1 ? [t0, t1] : null;
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Pieces of p0 → p1 outside every box (each ≥ 1.5 px); DESIGN §4.7 rule 1. */
function pieces(p0, p1, boxes) {
  const cuts = []; for (const b of boxes) { const c = clipT(p0, p1, b); if (c) cuts.push(c); } cuts.sort((a, b) => a[0] - b[0]);
  const out = []; let at = 0; for (const [a, b] of cuts) { if (a > at) out.push([at, a]); at = Math.max(at, b); } if (at < 1) out.push([at, 1]);
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  return out.filter(([a, b]) => (b - a) * len >= MIN_PIECE).map(([a, b]) => [lerp(p0, p1, a), lerp(p0, p1, b)]);
}
const grow = (b, p) => [b[0] - p, b[1] - p, b[2] + p, b[3] + p];
const dataAttrs = (d) => (d ? Object.entries(d).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('') : '');

class Scene {
  constructor(id, W, H) {
    this.id = id; this.W = W; this.H = H; this.L = { defs: [], back: [], fill: [], line: [], ink: [], text: [], top: [], hit: [] };
    this.strokes = []; this.texts = []; this.frames = {}; this.counts = {}; this.ink = []; this.hits = []; this.small = new Set(); this.t0 = performance.now();
  }
  /** Register a frame: every mark with data-fr="name" is checked on it (markAudit: T-ANG / T-TIME, fail closed). A page's
      own frame of another kind gives check(el) → { ang, time } (degrees / seconds off), or its marks fail. On a frame
      the kit reads itself (sky, sun, count, time, lon, ruler, a turning frame) a check(el) runs as well, never instead. */
  frame(f) { this.frames[f.name] = f; return f; }
  count(k, n = 1) { this.counts[k] = (this.counts[k] || 0) + n; }
  add(layer, s) { this.L[layer].push(s); }
  _reg(segs, cls) { const k = this.strokes.length; this.strokes.push({ segs, cls }); return k; }
  /** A stroked segment. attrs may carry data-lon / data-fr (T-ANG) or data-jd (T-TIME). */
  line(layer, p0, p1, cls, attrs = '') { const k = this._reg([[p0[0], p0[1], p1[0], p1[1]]], cls); this.L[layer].push(`<line class="${cls}" data-k="${k}" x1="${r3(p0[0])}" y1="${r3(p0[1])}" x2="${r3(p1[0])}" y2="${r3(p1[1])}"${attrs}/>`); return k; }
  /** A segment broken around boxes (each piece keeps the parent's attrs, so T-ANG still reads it). */
  broken(layer, p0, p1, boxes, cls, attrs = '') { for (const [a, b] of pieces(p0, p1, boxes)) this.line(layer, a, b, cls, attrs); }
  /** A circle, registered as a 1° polygon (sagitta < 0.02 px at r = 300). */
  circle(layer, cx, cy, r, cls, attrs = '') {
    const segs = []; for (let i = 0; i < 360; i++) { const a = i * RAD, b = (i + 1) * RAD; segs.push([cx + r * Math.cos(a), cy + r * Math.sin(a), cx + r * Math.cos(b), cy + r * Math.sin(b)]); }
    const k = this._reg(segs, cls); this.L[layer].push(`<circle class="${cls}" data-k="${k}" cx="${r3(cx)}" cy="${r3(cy)}" r="${r3(r)}"${attrs}/>`); return k;
  }
  /** An arc on frame f from value v0 to v1 (v1 > v0 in data units) at radius r. */
  arc(layer, f, v0, v1, r, cls, attrs = '') {
    const n = Math.max(2, Math.ceil(Math.abs(v1 - v0))); const segs = []; let prev = f.pt(v0, r);
    for (let i = 1; i <= n; i++) { const p = f.pt(v0 + ((v1 - v0) * i) / n, r); segs.push([prev[0], prev[1], p[0], p[1]]); prev = p; }
    const a = f.pt(v0, r), b = f.pt(v1, r); const large = Math.abs(v1 - v0) > 180 ? 1 : 0; const sweep = f.sense < 0 ? 0 : 1;
    const k = this._reg(segs, cls); this.L[layer].push(`<path class="${cls}" data-k="${k}" d="M${r3(a[0])} ${r3(a[1])}A${r3(r)} ${r3(r)} 0 ${large} ${sweep} ${r3(b[0])} ${r3(b[1])}"${attrs}/>`); return k;
  }
  /** A stroked rectangle (e.g. the selection pill). */
  rect(layer, x, y, w, h, cls, rx = 0, attrs = '') {
    const k = this._reg([[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]], cls);
    this.L[layer].push(`<rect class="${cls}" data-k="${k}" x="${r3(x)}" y="${r3(y)}" width="${r3(w)}" height="${r3(h)}"${rx ? ` rx="${rx}"` : ''}${attrs}/>`); return k;
  }
  /** Fill-only geometry (bands, washes, hit areas): never stroked, so never a crossing. */
  fill(layer, d, cls, attrs = '') { this.L[layer].push(`<path class="${cls}" d="${d}"${attrs}/>`); }
  /** Annular sector on frame f between v0 → v1 (data units) and radii rIn..rOut, fill only. */
  sector(layer, f, v0, v1, rIn, rOut, cls, attrs = '') { this.fill(layer, sectorPath(f, v0, v1, rIn, rOut), cls, attrs); }
  /** Measure a label. runs: [[text, font, tspanClass?, dx?]]: adv is the sum of glyph advances (what
      getComputedTextLength reports, data-w), w adds the dx gaps (the ink extent); the largest size sets the em box.
      A space at either end of a run is written as U+00A0: SVG would drop it, the measuring text would too. */
  measure(runs) { const adv = runs.reduce((s, [t, f]) => s + tw(nb(t), f), 0); const w = adv + runs.reduce((s, r) => s + (r[3] || 0), 0); const fs = Math.max(...runs.map(([, f]) => fontSize(f))); return { w, adv, fs }; }
  /** Place text. o.anchor 'start' | 'middle' | 'end'; o.vc = y is the vertical centre of the em box (else baseline). */
  text(layer, x, y, runs, cls, o = {}) {
    for (const r of runs) { const z = fontSize(r[1]); if (z < MIN_TEXT_PX && !this.small.has(`${z}|${r[0]}`)) { this.small.add(`${z}|${r[0]}`); err(`instrument ${this.id}: “${r[0]}” is set at ${z} px; data text is never under ${MIN_TEXT_PX} px (I4)`); } }
    const { w, adv, fs } = this.measure(runs); const x0 = o.anchor === 'middle' ? x - w / 2 : o.anchor === 'end' ? x - w : x;
    const base = o.vc ? y + ((ASC - DESC) / 2) * fs : y; const box = runs.some((r) => DEVA_RE.test(r[0])) ? inkBox(runs, x0, base) : [x0, base - ASC * fs, x0 + w, base + DESC * fs];
    const body = runs.map(([t, , c, dx]) => (c || dx ? `<tspan${c ? ` class="${c}"` : ''}${dx ? ` dx="${dx}"` : ''}>${esc(nb(t))}</tspan>` : esc(nb(t)))).join('');
    const svg = `<text class="${cls}" x="${r3(x0)}" y="${r3(base)}" data-w="${r3(adv)}"${dataAttrs(o.data)}${o.lang ? ` lang="${o.lang}"` : ''}${o.role ? ` data-role="${o.role}"` : ''}>${body}</text>`;
    this.L[layer].push(o.title ? `<g><title>${esc(o.title)}</title>${svg}</g>` : svg);
    const t = { box, w, fs, x0, base, s: runs.map((r) => r[0]).join(''), id: o.id, layer, seq: this.texts.length }; this.texts.push(t); return t;
  }
  /** I6: an invisible pointer target over a mark whose box is [x0, y0, x1, y1], grown to at least 24 × 24 px about
      its centre. attrs carries data-hit, role, tabindex and the accessible name. */
  hit(box, attrs = '') {
    const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2; const w = Math.max(HIT_MIN, box[2] - box[0]), h = Math.max(HIT_MIN, box[3] - box[1]);
    const b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; this.hits.push(b);
    this.L.hit.push(`<rect class="hit kr" x="${r3(b[0])}" y="${r3(b[1])}" width="${r3(w)}" height="${r3(h)}" rx="4"${attrs}/>`); return b;
  }
  /** I6: a 24 px band along a thin stroke p0 → p1 (its own length, at least 24 px), as an invisible target. */
  hitLine(p0, p1, attrs = '') {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1]; const len = Math.hypot(dx, dy) || 1; const ux = dx / len, uy = dy / len; const ext = Math.max(0, (HIT_MIN - len) / 2);
    const a = [p0[0] - ux * ext, p0[1] - uy * ext], b = [p1[0] + ux * ext, p1[1] + uy * ext]; const hw = HIT_MIN / 2, nx = -uy * hw, ny = ux * hw;
    const P = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
    this.hits.push([Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))]);
    this.L.hit.push(`<path class="hit" d="M${P.map((q) => `${r3(q[0])} ${r3(q[1])}`).join('L')}Z"${attrs}/>`);
  }
  /** Every text box grown by pad, plus the registered non-text ink (selection pills) that strokes must also clear. */
  boxes(pad = 0, except) { return this.texts.filter((t) => t !== except).map((t) => grow(t.box, pad)).concat(this.ink.map((b) => grow(b, pad))); }
  /** The <svg>. One Tab stop per instrument (T-A11Y, roving tabindex): of the targets that carry a tabindex, exactly
      one keeps tabindex="0" (the one the keyboard last focused in this instrument, else the focus object's, else the
      first); the rest get "-1" and are reached with ↑ / ↓ / Home / End (and ← / → on a page without K.time). With
      o.tab the drawing itself is the stop and every target is "-1". */
  svg(o = {}) {
    const L = this.L; const label = o.label ? ` role="${o.role || 'group'}" aria-label="${esc(o.label)}"${o.describedby === false ? '' : ` aria-describedby="sl-${esc(o.list || this.id)}"`}` : ' aria-hidden="true"';
    const body = `<g class="l-back">${L.back.join('')}</g><g class="l-fill">${L.fill.join('')}</g><g class="l-line">${L.line.join('')}</g><g class="l-ink">${L.ink.join('')}</g>`
      + `<g class="l-text">${L.text.join('')}</g><g class="l-top">${L.top.join('')}</g><g class="l-hit">${L.hit.join('')}</g>`;
    return `<svg class="inst ${o.cls || ''}" width="${this.W}" height="${this.H}" viewBox="0 0 ${this.W} ${this.H}"${label}${o.tab ? ' tabindex="0"' : ''} data-inst="${esc(this.id)}">`
      + `<defs><pattern id="k-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="hatch-l" x1="0" y1="0" x2="0" y2="4"/></pattern>${L.defs.join('')}</defs>`
      + `${roveMarkup(this.id, body, !!o.tab)}</svg>`;
  }
}
/* Roving tabindex (T-A11Y "one Tab stop"): ROVE[instrument] is the key of the target the keyboard last focused in it. */
const ROVE = {};
const attrIn = (s, a) => { const m = new RegExp(`\\sdata-${a}="([^"]*)"`).exec(s); return m ? m[1] : undefined; };
const KEY_ATTRS = ['gid', 'h', 'path', 'key', 'id'];
function targetKey(attrs) { const hit = attrIn(attrs, 'hit'); return [hit === undefined ? '' : hit, ...KEY_ATTRS.map((a) => { const v = attrIn(attrs, a); return v === undefined ? null : `${a}=${v}`; }).filter(Boolean)].join('|'); }
function targetKeyEl(el) { return [el.dataset.hit === undefined ? '' : el.dataset.hit, ...KEY_ATTRS.filter((a) => el.dataset[a] !== undefined).map((a) => `${a}=${el.dataset[a]}`)].join('|'); }
function focusTargetKey(f) { if (!f) return null; if (f.kind === 'graha') return `graha|gid=${f.id}`; if (f.kind === 'house') return `house|h=${f.h}`; if (f.kind === 'period') return `period|path=${(f.path || []).join('/')}`; return null; }
function roveMarkup(id, html, svgTab) {
  const re = /<([a-zA-Z]+)\b([^>]*?)\stabindex="(-?\d+)"([^>]*?)>/g; const tags = []; let m;
  while ((m = re.exec(html))) tags.push({ at: m.index, len: m[0].length, src: m[0], attrs: m[2] + m[4], tab: m[3] });
  if (!tags.length) return html;
  let pick = -1;
  if (!svgTab) {
    const keys = tags.map((t) => targetKey(t.attrs));
    for (const w of [ROVE[id], focusTargetKey(bus.state.focus)]) { if (w == null) continue; const i = keys.findIndex((k) => k === w || k.startsWith(`${w}|`)); if (i >= 0) { pick = i; break; } }
    if (pick < 0) pick = Math.max(0, tags.findIndex((t) => t.tab === '0'));
  }
  let out = '', last = 0;
  tags.forEach((t, i) => { out += html.slice(last, t.at) + t.src.replace(/\stabindex="-?\d+"/, ` tabindex="${i === pick ? 0 : -1}"`); last = t.at + t.len; });
  return out + html.slice(last);
}
/** Move the roving stop of an instrument's <svg> to el (focus follows). */
function roveTo(sv, el, focus = true) {
  for (const x of sv.querySelectorAll('[tabindex]')) if (x !== el && x.getAttribute('tabindex') !== '-1') x.setAttribute('tabindex', '-1');
  if (el.getAttribute('tabindex') !== '0') el.setAttribute('tabindex', '0'); ROVE[sv.dataset.inst] = targetKeyEl(el);
  if (focus) el.focus({ preventScroll: true });
}
function sectorPath(f, v0, v1, rIn, rOut) {
  const a = f.pt(v0, rOut), b = f.pt(v1, rOut), c = f.pt(v1, rIn), d = f.pt(v0, rIn); const large = Math.abs(v1 - v0) > 180 ? 1 : 0;
  const so = f.sense < 0 ? 0 : 1; const si = 1 - so;
  return `M${r3(a[0])} ${r3(a[1])}A${r3(rOut)} ${r3(rOut)} 0 ${large} ${so} ${r3(b[0])} ${r3(b[1])}L${r3(c[0])} ${r3(c[1])}`
    + (rIn > 0 ? `A${r3(rIn)} ${r3(rIn)} 0 ${large} ${si} ${r3(d[0])} ${r3(d[1])}Z` : 'Z');
}
K.Scene = Scene; K.pieces = pieces; K.sectorPath = sectorPath; K.SEL_PAD = SEL_PAD; K.STROKE_CLEAR = STROKE_CLEAR; K.MIN_TEXT_PX = MIN_TEXT_PX; K.HIT_MIN = HIT_MIN;

/* =============================================================================================
   4. Ring kit (§1.3 zodiac bezel; model/wheel.ts spreadRingLabels, ringMinSep, ringStrokes)
   ============================================================================================= */
const BZ = { signIn: 0.868, nakIn: 0.711, padaTick: 0.742 }; // ratios of R_b (WHEEL_R 165–190, 135–165, 135–141 of 190)
const NAK_SHORT_IAST = ['Aśv', 'Bha', 'Kṛt', 'Roh', 'Mṛg', 'Ārd', 'Pun', 'Puṣ', 'Āśl', 'Mag', 'PPha', 'UPha', 'Has', 'Cit', 'Svā', 'Viś', 'Anu', 'Jye', 'Mūl', 'PĀṣā', 'UĀṣā', 'Śra', 'Dha', 'Śat', 'PBhā', 'UBhā', 'Rev'];
const NAK_W = 40 / 3, PADA_W = 10 / 3;
/** Angular separation that keeps two labels of width px at radius r apart (chord = width + 4). */
function ringMinSep(px, r) { return (2 * Math.asin(Math.min(1, (px + 4) / (2 * r)))) / RAD; }
/** spreadRingLabels (wheel.ts): runs centred on the mean of their true angles, cut at the widest gap. Port 1:1. */
function spreadRingLabels(items, minSep) {
  const n = items.length; if (!n) return []; const sep = Math.min(minSep, 360 / n);
  const sorted = items.map((it) => ({ item: it, lon: mod360(it.lon) })).sort((a, b) => a.lon - b.lon);
  let cut = 0, widest = -1;
  for (let k = 0; k < n; k++) { const a = sorted[k], b = sorted[(k + 1) % n]; const gap = k + 1 < n ? b.lon - a.lon : b.lon + 360 - a.lon; if (gap > widest) { widest = gap; cut = (k + 1) % n; } }
  const seq = Array.from({ length: n }, (_, k) => { const s = sorted[(cut + k) % n]; return { ...s, u: cut + k >= n ? s.lon + 360 : s.lon }; });
  const cl = [];
  for (let k = 0; k < n; k++) {
    cl.push({ from: k, to: k, c: seq[k].u });
    for (;;) { const last = cl[cl.length - 1], prev = cl[cl.length - 2]; if (!prev) break;
      if (last.c - ((last.to - last.from) / 2) * sep - (prev.c + ((prev.to - prev.from) / 2) * sep) >= sep - 1e-9) break;
      let sum = 0; for (let j = prev.from; j <= last.to; j++) sum += seq[j].u; cl.splice(cl.length - 2, 2, { from: prev.from, to: last.to, c: sum / (last.to - prev.from + 1) }); }
  }
  const f = cl[0], l = cl[cl.length - 1];
  if (cl.length > 1 && f.c - ((f.to - f.from) / 2) * sep + 360 - (l.c + ((l.to - l.from) / 2) * sep) < sep - 1e-9) { let sum = 0; for (const s of seq) sum += s.u; cl.splice(0, cl.length, { from: 0, to: n - 1, c: sum / n }); }
  const out = [];
  for (const c of cl) { const m = c.to - c.from + 1; for (let j = 0; j < m; j++) { const s = seq[c.from + j]; const shown = c.c + (j - (m - 1) / 2) * sep; out.push({ item: s.item, lon: s.lon, shownLon: mod360(shown), moved: shown - s.u }); } }
  return out;
}
/** The zodiac bezel. o: {Rb, lagnaSign (engine), labels = true}. Returns {boxes, radii}. */
function bezel(S, f, o) {
  const Rb = o.Rb, rS = BZ.signIn * Rb, rN = BZ.nakIn * Rb, rP = BZ.padaTick * Rb; const lab = o.labels !== false;
  for (let s = 0; s < 12; s++) S.sector('fill', f, s * 30, (s + 1) * 30, rS, Rb, s % 2 ? 'bf-b' : 'bf-a', ` data-sign="${s}"`);
  for (let n = 0; n < 27; n++) S.sector('fill', f, n * NAK_W, (n + 1) * NAK_W, rN, rS, n % 2 ? 'bf-b' : 'bf-a', ` data-nak="${n}"`);
  const ring = [];
  if (lab) {
    for (let s = 0; s < 12; s++) { const lg = s === o.lagnaSign; const p = f.pt(s * 30 + 15, (Rb + rS) / 2);
      ring.push(S.text('text', p[0], p[1], [[label.sign(s), `${lg ? 600 : 500} 10px Inter`]], `sgn-t${lg ? ' lg' : ''}`, { anchor: 'middle', vc: true, title: `${SIGNS[s].iast} · ${SIGNS[s].en}`, lang: label.hi ? label.lang : undefined, data: { sign: s } })); }
    for (let n = 0; n < 27; n++) { const p = f.pt(n * NAK_W + NAK_W / 2, (rS + rN) / 2);
      ring.push(S.text('text', p[0], p[1], [[label.nak(n), '400 10px Inter']], 'nak-t', { anchor: 'middle', vc: true, title: NAK[n].iast, lang: label.lang, data: { nak: n } })); }
  }
  const avoid = ring.map((t) => grow(t.box, 1));
  for (let s = 0; s < 12; s++) S.broken('line', f.pt(s * 30, rN), f.pt(s * 30, Rb), avoid, 'fr', ` data-lon="${s * 30}" data-fr="${f.name}"`);
  for (let n = 0; n < 27; n++) { const lon = n * NAK_W; if (Math.abs(lon / 30 - Math.round(lon / 30)) < 1e-9) continue; S.broken('line', f.pt(lon, rN), f.pt(lon, rS), avoid, 'fu', ` data-lon="${r3(lon)}" data-fr="${f.name}"`); }
  let ticks = 0;
  // pāda ticks break 1 px clear of the nakṣatra names too: below R_b ≈ 250 a name at 3 or 9 o'clock reaches the ticks
  for (let q = 0; q < 108; q++) { if (q % 4 === 0) continue; const lon = q * PADA_W; S.broken('line', f.pt(lon, rN), f.pt(lon, rP), avoid, 'fu', ` data-lon="${r3(lon)}" data-fr="${f.name}"`); ticks++; }
  S.circle('line', f.cx, f.cy, Rb, 'fr'); S.circle('line', f.cx, f.cy, rS, 'fu'); S.circle('line', f.cx, f.cy, rN, 'fr');
  S.count('signSectors', 12); S.count('nakSectors', 27); S.count('padaTicks', ticks); S.count('padas', ticks + 27);
  return { ring, Rb, rS, rN, rP };
}
/** The pāda / navāṃśa ring: 108 cells of 3°20′ between rIn and rOut. o.labels: 'pada' (1–4) or null; o.titles: per-cell
    title text (e.g. the cell's navāṃśa sign from the oracle). A numeral is drawn only where its box clears both cell
    edges by 1 px; otherwise the whole ring drops its numerals (never a partial set) and counts it. */
function padaRing(S, f, o) {
  const { rIn, rOut } = o; const rm = (rIn + rOut) / 2; const dw = tw('4', '400 10px Inter');
  const arc = rm * PADA_W * RAD; const fits = o.labels === 'pada' && arc >= dw + 2 * (1 + STROKE_CLEAR) && rOut - rIn >= 1.21 * 10 + 2;
  const out = [];
  for (let q = 0; q < 108; q++) {
    const mid = q * PADA_W + PADA_W / 2;
    if (q % 2) S.sector('fill', f, q * PADA_W, (q + 1) * PADA_W, rIn, rOut, 'bf-b');
    if (fits) { const p = f.pt(mid, rm); out.push(S.text('text', p[0], p[1], [[String((q % 4) + 1), '400 10px Inter']], 'pada-t', { anchor: 'middle', vc: true, title: o.titles ? o.titles[q] : undefined, data: { pada: q } })); }
  }
  const avoid = out.map((t) => grow(t.box, 1));
  for (let q = 0; q < 108; q++) { const lon = q * PADA_W; S.broken('line', f.pt(lon, rIn), f.pt(lon, rOut), avoid, q % 4 ? 'fu' : 'fr', ` data-lon="${r3(lon)}" data-fr="${f.name}"`); }
  S.circle('line', f.cx, f.cy, rIn, 'fu');
  S.count('padaCells', 108); S.count('padaNumerals', out.length);
  return { texts: out, fits };
}
/** Bhāva ring (whole sign, from the engine's cusp signs): numerals at each sign's middle in a band, sign-boundary spokes
    inside the band, and the focus bhāva's wedge (wash from the band to `washTo`). */
function bhavaRing(S, f, o) {
  const { rIn, rOut, cuspSigns, focus } = o; const out = [];
  if (focus) { const s = cuspSigns[focus - 1]; S.sector('back', f, s * 30, (s + 1) * 30, rIn, o.washTo || rOut, 'h-wash', ` data-house="${focus}"`); }
  for (let h = 1; h <= 12; h++) { const s = cuspSigns[h - 1]; const p = f.pt(s * 30 + 15, (rIn + rOut) / 2);
    out.push(S.text('text', p[0], p[1], [[String(h), `${h === focus ? 600 : 400} 10px Inter`]], `h-t${h === focus ? ' on' : ''}`, { anchor: 'middle', vc: true, title: `Bhāva ${h} · ${SIGNS[s].iast}`, data: { house: h, sign: s } })); }
  const avoid = out.map((t) => grow(t.box, 1));
  for (let s = 0; s < 12; s++) S.broken('line', f.pt(s * 30, rIn), f.pt(s * 30, rOut), avoid, 'fu', ` data-lon="${s * 30}" data-fr="${f.name}"`);
  S.circle('line', f.cx, f.cy, rIn, 'fu'); S.circle('line', f.cx, f.cy, rOut, 'fu');
  S.count('bhavas', 12);
  return { texts: out };
}
/** Graha markers on a ring. items: [{id, lon, runs, cls, data, title, tickless}]. o: {tick: [rIn, rOut], rLab, focusId,
    avoid (boxes the leaders must clear), dim (Set of ids to draw dim)}. Labels spread by spreadRingLabels with the
    measured width of the widest label (+ the pill's pad, so selection never moves a label); a tick at each true λ;
    an elbow leader from the tick's inner end to 2 px short of the label when the label stands off its tick. */
function grahaRing(S, f, o) {
  const { tick, rLab } = o; const items = o.items.map((it) => ({ ...it, m: S.measure(it.runs) }));
  const wMax = Math.max(...items.map((it) => it.m.w)) + 2 * SEL_PAD;
  const sep = ringMinSep(wMax, rLab - 8);
  const spread = spreadRingLabels(items, sep);
  const placed = spread.map((sp) => { const it = sp.item; const p = f.pt(sp.shownLon, rLab);
    const t = S.text('text', p[0], p[1], it.runs, `${it.cls || 'gk'} rv`, { anchor: 'middle', vc: true, data: { id: it.id, lon: it.lon, ...(it.data || {}) }, title: it.title, id: it.id, lang: it.lang || (label.hi ? label.lang : undefined) });
    return { ...sp, it, t, p }; });
  // the focused label wears the selection pill (SEL_PAD either side, 1 px above and below its em box); strokes clear
  // the pill, not just the text, so selecting never moves a label and never lets a leader into the pill
  const inkBox = (pl) => { const b = pl.t.box; return pl.it.id === o.focusId ? [b[0] - SEL_PAD, b[1] - 1, b[2] + SEL_PAD, b[3] + 1] : b; };
  const own = (pl) => grow(inkBox(pl), STROKE_CLEAR);
  const all = placed.map(own).concat(o.avoid || []);
  for (const pl of placed) {
    if (pl.it.id === o.focusId) { const b = inkBox(pl); S.rect('fill', b[0], b[1], b[2] - b[0], b[3] - b[1], 'pill', 3, ` data-id="${pl.it.id}"`); S.ink.push(b); }
    if (pl.it.tickless) continue;
    const p0 = f.pt(pl.it.lon, tick[0]), p1 = f.pt(pl.it.lon, tick[1]);
    S.broken('ink', p0, p1, all, `tk rv`, ` data-lon="${r3(pl.it.lon)}" data-fr="${f.name}" data-id="${pl.it.id}"`);
    // leader: none when the label sits on its tick (≤ 1.5 px along the ring)
    if (Math.abs(sdiff(pl.shownLon, pl.it.lon)) * RAD * tick[0] <= MIN_PIECE) continue;
    const others = placed.filter((q) => q !== pl).map((q) => grow(inkBox(q), 1)).concat(o.avoid || []);
    const c = pl.p; const ob = own(pl); let path;
    const direct = clipT(p0, c, ob);
    if (direct && direct[0] > 0) { const end = lerp(p0, c, direct[0]); const free = pieces(p0, end, others);
      if (free.length === 1 && Math.hypot(free[0][0][0] - p0[0], free[0][0][1] - p0[1]) < 1e-6 && Math.hypot(free[0][1][0] - end[0], free[0][1][1] - end[1]) < 1e-6) path = [[p0, end]]; }
    if (!path) {
      const q1 = f.pt(pl.shownLon, tick[0]); const chordIn = clipT(p0, q1, ob);
      if (chordIn && chordIn[0] <= 0) path = [];
      else if (chordIn && chordIn[0] < 1) path = [[p0, lerp(p0, q1, chordIn[0])]];
      else { const drop = clipT(q1, c, ob); const end = drop ? lerp(q1, c, drop[0]) : c; path = Math.hypot(end[0] - q1[0], end[1] - q1[1]) < MIN_PIECE ? [[p0, end]] : [[p0, q1], [q1, end]]; }
    }
    for (const [a, b] of path) S.broken('ink', a, b, others, 'ld rv', ` data-id="${pl.it.id}"`);
  }
  S.count('grahaLabels', placed.length); S.count('grahaTicks', placed.filter((p) => !p.it.tickless).length);
  return { placed, sep };
}
/** The Lagna line (--lagna, 1 px) from r0 to r1 at the Lagna's λ, broken 1 px clear of every text. */
function lagnaLine(S, f, o) { S.broken('ink', f.pt(o.lon, o.r0), f.pt(o.lon, o.r1), S.boxes(1), 'lg-l', ` data-lon="${o.lon}" data-fr="${f.name}" data-id="As"`); S.count('lagnaLine'); }
/** View-instant marks outside the bezel: accent triangles pointing in (tip 1.5 px off the rim) with their labels on a
    ring beyond, spread like any ring. items [{id, lon, title}]. The tip is the true angle (T-ANG reads data-tip). */
function instantMarks(S, f, o) {
  const { Rb } = o; const tip = Rb + 1.5, base = Rb + 7.5, hw = 3.5; const out = [];
  const spread = spreadRingLabels(o.items, ringMinSep(Math.max(...o.items.map((it) => tw(label.graha(it.id), '600 10px Inter'))), Rb + 17));
  for (const sp of spread) { const it = sp.item; const t = f.theta(it.lon) * RAD; const ux = Math.cos(t), uy = Math.sin(t);
    const a = [f.cx + tip * ux, f.cy + tip * uy], b1 = [f.cx + base * ux - hw * uy, f.cy + base * uy + hw * ux], b2 = [f.cx + base * ux + hw * uy, f.cy + base * uy - hw * ux];
    S.fill('top', `M${r3(a[0])} ${r3(a[1])}L${r3(b1[0])} ${r3(b1[1])}L${r3(b2[0])} ${r3(b2[1])}Z`, 'vi-m', ` data-lon="${r3(it.lon)}" data-fr="${f.name}" data-tip="1" data-id="vi-${it.id}"`);
    const p = f.pt(sp.shownLon, Rb + 17); out.push(S.text('top', p[0], p[1], [[label.graha(it.id), '600 10px Inter']], 'vi-t', { anchor: 'middle', vc: true, title: it.title, lang: label.hi ? label.lang : undefined, data: { vi: it.id, lon: it.lon } })); }
  S.count('instantMarks', o.items.length);
  return out;
}
K.ring = { BZ, NAK_SHORT_IAST, NAK_W, PADA_W, ringMinSep, spreadRingLabels, bezel, padaRing, bhavaRing, grahaRing, lagnaLine, instantMarks };

/* =============================================================================================
   5. Audits. Instrument audit (§1.3, A7) reads the drawn SVG back: text boxes from getBBox, strokes from the Scene
   registry (and fails any stroked element the registry does not know), angles and times parsed from the geometry.
   ============================================================================================= */
function segHitsBox(x1, y1, x2, y2, b) { const c = clipT([x1, y1], [x2, y2], b); return !!c && c[1] - c[0] > 1e-6; }
/** WCAG 2.5.8 target size (minimum): a target is at least 24 × 24 CSS px, or a 24 px circle centred on its box meets
    no other target and no other undersized target's circle. Hidden and zero-size elements are not targets. */
function targetAudit(els) {
  const R = els.map((el) => ({ el, b: el.getBoundingClientRect() })).filter((t) => t.b.width > 0 && t.b.height > 0 && getComputedStyle(t.el).visibility !== 'hidden');
  const small = R.filter((t) => t.b.width < HIT_MIN - 0.01 || t.b.height < HIT_MIN - 0.01); const bad = [];
  const hitsCircle = (cx, cy, b) => { const x = Math.max(b.left, Math.min(cx, b.right)), y = Math.max(b.top, Math.min(cy, b.bottom)); return Math.hypot(x - cx, y - cy) < HIT_MIN / 2; };
  for (const t of small) { const cx = t.b.left + t.b.width / 2, cy = t.b.top + t.b.height / 2;
    const clash = R.some((o) => o !== t && !o.el.contains(t.el) && !t.el.contains(o.el) && hitsCircle(cx, cy, o.b))
      || small.some((o) => o !== t && Math.hypot(o.b.left + o.b.width / 2 - cx, o.b.top + o.b.height / 2 - cy) < HIT_MIN);
    if (clash) bad.push(`pointer target ${r1(t.b.width)} × ${r1(t.b.height)} px (“${(t.el.getAttribute('aria-label') || t.el.getAttribute('title') || t.el.textContent || t.el.getAttribute('class') || t.el.tagName).trim().slice(0, 32)}”) is under ${HIT_MIN} px and crowded (I6)`); }
  return { n: R.length, bad };
}
/** Every pointer target an instrument or its chrome can hold (I6). */
const TARGETS = 'button, a[href], input, select, textarea, .hit, [data-hit], [role="button"], [role="slider"], [role="option"], [role="radio"], [role="tab"], [role="checkbox"], [role="switch"], [role="link"], [role="menuitem"], [role="gridcell"], [tabindex]:not([tabindex="-1"])';
/** I4: the size a text is drawn at, CSS px on screen: computed font-size × the scale of its box (for SVG the screen
    CTM, which holds the viewBox, every CSS transform and zoom above it; for HTML the product of the transforms, scales
    and zooms of it and its ancestors), so a CSS-scaled drawing reads at its real size. */
function renderedPx(t) {
  const z = parseFloat(getComputedStyle(t).fontSize); let k = 1;
  if (t instanceof SVGGraphicsElement) { try { const m = t.getScreenCTM(); if (m) k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); } catch (e) { /* not rendered */ } }
  else k = boxScale(t.nodeType === 1 ? t : t.parentElement);
  return z * k;
}
/** The on-screen scale of an HTML box: its own and its ancestors' transform, scale and zoom (exact, no layout rounding). */
function boxScale(e) {
  let k = 1;
  for (let a = e; a && a.nodeType === 1; a = a.parentElement) { const cs = getComputedStyle(a);
    if (cs.transform && cs.transform !== 'none') { const m = new DOMMatrixReadOnly(cs.transform); k *= Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); }
    if (cs.scale && cs.scale !== 'none') { const s = cs.scale.split(/\s+/).map(parseFloat); k *= Math.sqrt(Math.abs(s[0] * (s.length > 1 ? s[1] : s[0]))); }
    const zz = parseFloat(cs.zoom); if (zz > 0 && zz !== 1) k *= zz; }
  return k;
}
/** A CSS transform, scale or zoom on an instrument drawing or between it and its card (drawings are never scaled). */
function cssScale(svg) {
  for (let e = svg; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e);
    if (cs.transform && cs.transform !== 'none') return `transform ${cs.transform} on <${e.tagName.toLowerCase()} class="${e.getAttribute('class') || ''}">`;
    if (cs.scale && cs.scale !== 'none') return `scale ${cs.scale} on <${e.tagName.toLowerCase()}>`; if (cs.zoom && cs.zoom !== '1' && cs.zoom !== 'normal') return `zoom ${cs.zoom} on <${e.tagName.toLowerCase()}>`;
    if (e.classList.contains('icard') || e.tagName === 'BODY') break; }
  return null;
}
/** The end points of an SVG path ('d', absolute or relative commands): [first, last] in user units, or null. */
function pathEnds(d) {
  const tk = String(d || '').match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g); if (!tk || !/^[Mm]$/.test(tk[0])) return null;
  const N = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }; let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, first = null;
  while (i < tk.length) { if (/^[A-Za-z]$/.test(tk[i])) cmd = tk[i++]; const U = cmd.toUpperCase(), rel = cmd !== U, n = N[U];
    if (U === 'Z') { x = sx; y = sy; continue; } if (n === undefined || i + n > tk.length) return null; const a = tk.slice(i, i + n).map(Number); i += n; if (a.some((v) => !isFinite(v))) return null;
    if (U === 'H') x = rel ? x + a[0] : a[0]; else if (U === 'V') y = rel ? y + a[0] : a[0]; else { x = rel ? x + a[n - 2] : a[n - 2]; y = rel ? y + a[n - 1] : a[n - 1]; }
    if (U === 'M') { sx = x; sy = y; if (!first) first = [x, y]; cmd = rel ? 'l' : 'L'; } }
  return first ? [first, [x, y]] : null;
}
/** The points a mark is drawn at: a line's two ends, a circle's or an ellipse's centre, a rect's left edge (x, y), a
    path's or a poly's two ends (a data-tip pin: its tip, the first point); null for anything else (a text, a group). */
function markPoints(el) {
  const g = (k) => +el.getAttribute(k); const t = el.tagName.toLowerCase();
  if (t === 'line') return [[g('x1'), g('y1')], [g('x2'), g('y2')]];
  if (t === 'circle' || t === 'ellipse') return [[g('cx'), g('cy')]];
  if (t === 'rect') return [[g('x'), g('y')]];
  if (t === 'path') { const e = pathEnds(el.getAttribute('d')); return e ? (el.dataset.tip ? [e[0]] : e) : null; }
  if (t === 'polyline' || t === 'polygon') { const v = String(el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); if (v.length < 2 || v.some((x) => !isFinite(x))) return null; return [[v[0], v[1]], [v[v.length - 2], v[v.length - 1]]]; }
  return null;
}
/** How the kit reads a frame's marks itself (T-ANG / T-TIME). The built-in kinds are always read from the drawing:
    'circ' for sky, sun and count (and a page's own frame that turns: it has a sense, the loupe of 05), 'time', 'lon' and
    'ruler'. A frame of a built-in kind must carry its geometry (theta and a centre, x⁻¹, y, x); a page frame that
    turns must give theta and a centre. Only a page's own frame of any other kind (01's spiral) is read through its
    check(el). On a frame the kit reads, a check(el) runs as well and can only add failures: it never replaces the
    kit's own reading (and is never counted as one). → { r: 'circ' | 'time' | 'lon' | 'ruler' | 'hook' | null, missing } */
const FRAME_READER = { sky: 'circ', sun: 'circ', count: 'circ', time: 'time', lon: 'lon', ruler: 'ruler' };
function frameReader(f) {
  const r = FRAME_READER[f.kind] || (f.sense ? 'circ' : null); const fn = (k) => typeof f[k] === 'function'; const num = (k) => typeof f[k] === 'number' && isFinite(f[k]);
  if (!r) return { r: fn('check') ? 'hook' : null, missing: null };
  const missing = r === 'circ' ? (fn('theta') && num('cx') && num('cy') && f.sense ? null : 'theta(v), a centre (cx, cy) and a sense')
    : r === 'time' ? (fn('inv') ? null : 'x⁻¹ (inv)') : r === 'lon' ? (fn('y') && num('k') && f.k > 0 ? null : 'y(λ) and k')
      : fn('x') && num('P') && f.P > 0 ? null : 'x(d) and P';
  return { r, missing };
}
/** T-ANG and T-TIME over every mark that names a frame (data-fr), fail closed. By the frame's reader (frameReader):
    - circ (sky, sun, a page's own turning frame such as a loupe: data-lon; count: data-count on a line): the angle of
      the point farthest from the centre (a line's outer end, a circle's centre, either end of an arc or a hand, a pin's
      tip) is frame.theta(value) within 0.01°;
    - time (data-jd): x of a line's first end, a rect's left edge, a circle's centre or an end of a path maps back
      through x⁻¹ to the instant within 1 s;
    - lon (F5, data-lon): y of the mark is frame.y(λ) within 0.01° (Δy / k); ruler (F6, data-lon): x is frame.x(λ mod 30)
      within 0.01° (Δx · 30 / P);
    - hook (a page's own frame of any other kind) checks its marks itself: frame.check(el) → { ang: degrees off, time:
      seconds off } (either may be absent; both absent: the mark is not checked).
    A check(el) on a frame the kit reads runs too (an extra check: its errors fail, it counts as nothing).
    A mark whose frame cannot read it (no data value of the frame's kind, a shape with no point to read, a frame of a
    built-in kind without its geometry) is a problem: an audit that checked nothing is never a pass.
    Counts, apart by reader so that one cannot stand in for another: angChecked and timeChecked (the kit's own
    readings), hookChecked (marks a page frame's check(el) checked; hookAng, hookTime: the errors it returned),
    extraChecked (marks a check(el) checked on top of the kit's reading), frMarks, frUnchecked; and per frame,
    frameMarks[name] = { reader, marks, ang, time, hook, extra, unchecked } (the gate compares frame by frame). */
function markAudit(svg, S) {
  const out = { bad: [], angleErrMax: 0, timeErrMax: 0, counters: { angChecked: 0, timeChecked: 0, hookChecked: 0, hookAng: 0, hookTime: 0, extraChecked: 0, frMarks: 0, frUnchecked: 0 }, frameMarks: {} }; const C = out.counters;
  const none = new Map(); const say = (el, f, why) => { const k = `${el.dataset.fr}|${f.kind}|${el.tagName.toLowerCase()}|${why}`; none.set(k, (none.get(k) || 0) + 1); };
  const angE = (el, e, what) => { out.angleErrMax = Math.max(out.angleErrMax, e); if (e > 0.01) out.bad.push(`angle ${r3(e)}° off at ${what} (${el.getAttribute('class')})`); };
  const timeE = (el, e, what = el.dataset.jd) => { out.timeErrMax = Math.max(out.timeErrMax, e); if (e > 1) out.bad.push(`time ${r1(e)} s off at ${what} (${el.getAttribute('class')})`); };
  const readers = new Map(); const reader = (f) => { if (!readers.has(f)) readers.set(f, frameReader(f)); return readers.get(f); };
  /** A frame's check(el): { a, t } (the finite errors it returned), or null when it threw (a problem). */
  const hook = (el, f) => { let r = null; try { r = f.check(el); } catch (e) { out.bad.push(`frame ${f.name}: check(el) threw on <${el.tagName} class="${el.getAttribute('class')}">: ${e.message}`); return null; }
    const a = r && typeof r.ang === 'number' && isFinite(r.ang) ? Math.abs(r.ang) : null, t = r && typeof r.time === 'number' && isFinite(r.time) ? Math.abs(r.time) : null;
    const d = el.dataset; if (a !== null) angE(el, a, `${f.name} ${d.lon ?? d.jd ?? ''} (its check(el))`); if (t !== null) timeE(el, t, `${d.jd ?? ''} (frame ${f.name}’s check(el))`); return { a, t }; };
  for (const el of svg.querySelectorAll('[data-fr]')) {
    const fr = el.dataset.fr; const f = S.frames[fr]; if (!f) continue; // an unregistered frame: its own problem above
    // counted under the name the mark gives (the key it is registered at, as in __verify frames / frameChecks)
    const R = reader(f); const fm = out.frameMarks[fr] || (out.frameMarks[fr] = { reader: R.r, marks: 0, ang: 0, time: 0, hook: 0, extra: 0, unchecked: 0 });
    C.frMarks++; fm.marks++; const d = el.dataset; const P = markPoints(el); const num = (k) => (d[k] !== undefined && d[k] !== '' && isFinite(+d[k]) ? +d[k] : null); const tg = el.tagName.toLowerCase();
    const miss = (why) => { C.frUnchecked++; fm.unchecked++; say(el, f, why); };
    const own = (k, e, what) => { if (k === 'ang') { angE(el, e, what); C.angChecked++; fm.ang++; } else { timeE(el, e); C.timeChecked++; fm.time++; } };
    if (R.r === null) { miss(`frame kind “${f.kind}” has no built-in check and no check(el)`); continue; }
    if (R.r === 'hook') { const h = hook(el, f); if (!h) { C.frUnchecked++; fm.unchecked++; continue; }
      if (h.a !== null) C.hookAng++; if (h.t !== null) C.hookTime++;
      if (h.a !== null || h.t !== null) { C.hookChecked++; fm.hook++; } else miss('its frame’s check(el) returned no angle or time error'); continue; }
    if (R.missing) { miss(`its frame is of a kind the kit reads (${R.r}) but has no ${R.missing}: build it with K.frame`); continue; }
    let read = false;
    if (R.r === 'circ') { const v = f.kind === 'count' ? num('count') : num('lon');
      if (v === null || !P || tg === 'rect' || (f.kind === 'count' && tg !== 'line')) miss(v === null ? `no data-${f.kind === 'count' ? 'count' : 'lon'} (the value a circular frame places)` : 'a shape with no point to read (a line, circle, ellipse, path or poly)');
      else { const p = P.reduce((m, q) => (Math.hypot(q[0] - f.cx, q[1] - f.cy) > Math.hypot(m[0] - f.cx, m[1] - f.cy) ? q : m));
        const at = (q) => Math.abs(sdiff(Math.atan2(q[1] - f.cy, q[0] - f.cx) / RAD, f.theta(v)));
        // a path or poly is drawn at its λ at one of its ends (an arc, a hand); the outer one first
        own('ang', tg === 'line' || P.length === 1 ? at(p) : Math.min(...P.map(at)), f.kind === 'count' ? `count ${d.count}` : `λ ${d.lon}`); read = true; } }
    else if (R.r === 'time') { const jd = num('jd');
      if (jd === null || !P) miss(jd === null ? 'no data-jd (the value a time frame places)' : 'a shape with no point to read');
      else { const xs = tg === 'path' || tg === 'polyline' || tg === 'polygon' ? P.map((q) => q[0]) : [P[0][0]]; own('time', Math.min(...xs.map((x) => Math.abs(f.inv(x) - jd) * 86400))); read = true; } }
    else { const lon = num('lon');
      if (lon === null || !P) miss(lon === null ? 'no data-lon' : 'a shape with no point to read');
      else { own('ang', R.r === 'lon' ? Math.min(...P.map((q) => Math.abs(q[1] - f.y(lon)) / f.k)) : Math.min(...P.map((q) => (Math.abs(q[0] - f.x(mod360(lon) % 30)) * 30) / f.P)), `λ ${d.lon}`); read = true; } }
    // a check(el) on a frame the kit reads: an extra check on top of the kit's own reading, never in its place
    if (read && typeof f.check === 'function') { const h = hook(el, f); if (h && (h.a !== null || h.t !== null)) { C.extraChecked++; fm.extra++; } }
  }
  for (const [k, n] of none) { const [fr, kind, tag, why] = k.split('|');
    out.bad.push(`${n} mark${n === 1 ? '' : 's'} <${tag}> on frame “${fr}” (${kind}) checked by nothing: ${why} (T-ANG / T-TIME fail closed)`); }
  return out;
}
let AUDIT_MS = 0; // time spent in the kit's audits (a test harness cost): taken out of the kit-timed first paint
function auditInstrument(id, svg, S, o = {}) { const ta = performance.now(); try { return auditInstrumentRun(id, svg, S, o); } finally { AUDIT_MS += performance.now() - ta; } }
function auditInstrumentRun(id, svg, S, o = {}) {
  const V = { texts: 0, strokes: S.strokes.length, overlaps: 0, clipped: 0, crossings: 0, angleErrMax: 0, timeErrMax: 0, counts: { ...S.counts }, nodes: 0, widthErrMax: 0, planDriftMax: 0, unregistered: 0, problems: [] };
  const bad = (m) => { V.problems.push(m); err(`instrument ${id}: ${m}`); };
  const texts = [...svg.querySelectorAll('text')].map((t) => { const b = t.getBBox(); return { el: t, s: t.textContent, box: [b.x, b.y, b.x + b.width, b.y + b.height] }; });
  V.texts = texts.length;
  // planned (J.tw + em box) versus drawn boxes: the packer reasoned about the real ink (plans in DOM order: by layer)
  const plan = S.texts.slice().sort((a, b) => LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer) || a.seq - b.seq);
  if (plan.length !== texts.length) bad(`${texts.length} texts drawn, ${plan.length} planned`);
  texts.forEach((t, i) => { const p = plan[i]; if (!p) return; const d = Math.max(...t.box.map((v, k) => Math.abs(v - p.box[k]))); V.planDriftMax = Math.max(V.planDriftMax, d); });
  if (V.planDriftMax > 0.5) bad(`text boxes drift ${r1(V.planDriftMax)} px from the planned boxes`);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = grow(texts[i].box, 0.5), b = grow(texts[j].box, 0.5);
    if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) { V.overlaps++; bad(`text overlap “${texts[i].s}” / “${texts[j].s}”`); } }
  const W = o.W || S.W, H = o.H || S.H;
  for (const t of texts) if (t.box[0] < -0.01 || t.box[1] < -0.01 || t.box[2] > W + 0.01 || t.box[3] > H + 0.01) { V.clipped++; bad(`“${t.s}” leaves the drawing (${t.box.map(r1).join(', ')} in ${W}×${H})`); }
  for (const st of S.strokes) for (const t of texts) {
    if (st.segs.some(([x1, y1, x2, y2]) => segHitsBox(x1, y1, x2, y2, t.box))) { V.crossings++; bad(`.${st.cls.split(' ')[0]} crosses “${t.s}”`); } }
  for (const el of svg.querySelectorAll('line, path, circle, rect, polyline, polygon, ellipse')) {
    if (el.closest('defs') || el.classList.contains('hit')) continue; const cs = getComputedStyle(el); if (cs.stroke === 'none' || parseFloat(cs.strokeWidth) === 0) continue;
    if (!el.hasAttribute('data-k')) { V.unregistered++; bad(`unregistered stroke <${el.tagName} class="${el.getAttribute('class')}">`); } }
  for (const t of texts) { const w = t.el.getComputedTextLength(); const dw = Math.abs(w - +t.el.dataset.w); V.widthErrMax = Math.max(V.widthErrMax, dw); if (dw > 0.25) bad(`“${t.s}” renders ${r1(w)} px, measured ${t.el.dataset.w}`); }
  // I4: every text as rendered (CSS and any scale included) is at least 10 px; a drawing is never CSS-scaled
  V.scaled = cssScale(svg); if (V.scaled) bad(`the drawing is CSS-scaled (${V.scaled}); drawings are measured mounts, never scaled (I4)`);
  V.smallText = 0; for (const t of svg.querySelectorAll('text, tspan')) { if (!t.textContent.trim()) continue; const z = renderedPx(t); if (z < MIN_TEXT_PX - 0.005) { V.smallText++; if (V.smallText <= 3) bad(`“${t.textContent.trim().slice(0, 24)}” renders at ${r3(z)} px; data text is never under ${MIN_TEXT_PX} px (I4)`); } }
  // T-DIR (I2): every circular frame turns the way the chart beside it reads
  // frameChecks: the frames with a check(el); frameReaders: how the kit reads each one (a check(el) stands in for the
  // kit's own reading only on a page frame the kit cannot read, reader 'hook')
  V.directions = {}; V.frames = {}; V.frameChecks = Object.keys(S.frames).filter((nm) => typeof S.frames[nm].check === 'function');
  V.frameReaders = Object.fromEntries(Object.entries(S.frames).map(([nm, f]) => [nm, frameReader(f).r]));
  for (const [nm, f] of Object.entries(S.frames)) { V.frames[nm] = f.kind; if (!f.sense) continue; V.directions[nm] = f.direction;
    if (!frameExpect.direction) { bad(`T-DIR frame ${nm} is circular but the page never asked K.frame.wheelSetting(c, style) for its direction (I2)`); continue; }
    if (f.direction !== frameExpect.direction) bad(`T-DIR frame ${nm} turns ${f.direction}; the ${frameExpect.style} chart beside it reads ${frameExpect.direction} (I2)`); }
  // I6: pointer targets ≥ 24 × 24 px, or spaced so that 24 px circles about them meet no other target (WCAG 2.5.8)
  const tp = targetAudit([...svg.querySelectorAll(TARGETS)]); V.targets = tp.n; V.smallTargets = tp.bad.length;
  for (const m of tp.bad.slice(0, 3)) bad(m); if (tp.bad.length > 3) bad(`… and ${tp.bad.length - 3} more pointer targets under 24 px`);
  if (tp.n && svg.closest('[aria-hidden="true"]')) bad(`the drawing is aria-hidden but holds ${tp.n} pointer targets (give S.svg a label: T-A11Y)`);
  // every mark that names a frame (data-fr) names one the scene registered (S.frame): T-ANG and T-TIME below would skip
  // a mark whose frame is missing, and an audit that checked nothing reads as a pass (fail closed)
  const unreg = new Map(); for (const el of svg.querySelectorAll('[data-fr]')) { const n = el.dataset.fr; if (!S.frames[n]) unreg.set(n, (unreg.get(n) || 0) + 1); }
  for (const [n, k] of unreg) bad(`${k} mark${k === 1 ? ' names' : 's name'} frame “${n}” (data-fr) that the scene never registered (S.frame): T-ANG / T-TIME cannot check ${k === 1 ? 'it' : 'them'}`);
  // T-ANG and T-TIME, fail closed: every mark that names a registered frame is checked against that frame from its drawn
  // geometry (markAudit), or it is an audit problem. A mark the kit cannot read (a data-jd on a circular frame, a
  // data-lon on a text or a rect, any mark on a page's own frame without a check(el)) is never a silent pass.
  const ma = markAudit(svg, S); Object.assign(V, ma.counters); V.frameMarks = ma.frameMarks; V.angleErrMax = ma.angleErrMax; V.timeErrMax = ma.timeErrMax;
  for (const m of ma.bad) bad(m);
  V.nodes = svg.querySelectorAll('*').length; if (V.nodes > 2500) bad(`${V.nodes} SVG nodes (budget 2500)`);
  for (const [k, want] of Object.entries(o.expect || {})) if ((V.counts[k] || 0) !== want) bad(`T-COUNT ${k} = ${V.counts[k]}, expected ${want}`);
  const prev = window.__verify.instruments[id] || {}; V.paintMs = prev.paintMs; V.frameMs = prev.frameMs || [];
  window.__verify.instruments[id] = Object.assign(prev, V);
  return V;
}
/** T-EQ: every instrument mark with data-id equals the companion's cell for the same id on each listed key. */
function auditEq(id, instEl, compEl, keys) { const ta = performance.now(); try { return auditEqRun(id, instEl, compEl, keys); } finally { AUDIT_MS += performance.now() - ta; } }
function auditEqRun(id, instEl, compEl, keys) {
  const V = window.__verify.instruments[id] || (window.__verify.instruments[id] = {}); let n = 0;
  for (const m of instEl.querySelectorAll('[data-id]')) { if (m.tagName !== 'text') continue; const row = compEl.querySelector(`[data-id="${m.dataset.id}"]`); if (!row) { err(`instrument ${id}: T-EQ ${m.dataset.id} has no companion row`); continue; }
    for (const k of keys) { if (m.dataset[k] === undefined) continue; n++; const a = m.dataset[k], b = row.dataset[k];
      const same = a === b || (a !== '' && b !== undefined && isFinite(+a) && isFinite(+b) && Math.abs(+a - +b) <= 1e-9);
      if (!same) err(`instrument ${id}: T-EQ ${m.dataset.id}.${k} instrument ${a} ≠ companion ${b}`); } }
  V.eqChecked = n; return n;
}
/* Page audits: a port of screens.js selfCheck (clipped, wrapped, squeeze, shell, spill), nowAudit, hyphenAudit and
   typeAudit, plus the instrument card's own rows. screens.js is not loaded on instrument pages (it runs its own main). */
function auditPage(root) {
  const V = window.__verify;
  // clipped: text wider than its box (fractional: a Range over the text against the content box, 0.05 px) in every
  // clipping element of the instrument chrome and the companion tables, whatever its text-overflow
  V.clipped = clipAudit(root).map((c) => `${c.cls}: ${c.text} (text ${c.need} px in ${c.have} px)`);
  for (const c of V.clipped) err(`clipped ${c}`);
  const wrapped = [...root.querySelectorAll('.cmdk > span, .btn, .tab, kbd, .tag, .chip, .h-note, .lvl, .status > *, .ic-t, .ic-rule > *, .seg button, .ctl, .sec')].filter((e) => {
    const tops = new Set(); for (const t of e.childNodes) if (t.nodeType === 3 && t.nodeValue.trim()) { const rg = document.createRange(); rg.selectNodeContents(t); for (const q of rg.getClientRects()) if (q.width > 0.5) tops.add(Math.round(q.top)); }
    return tops.size > 1; });
  V.wrapped = wrapped.map((e) => `${e.className}: ${e.textContent.trim().slice(0, 40)}`); for (const w of V.wrapped) err(`wrapped single-line control ${w}`);
  for (const e of root.querySelectorAll('.canvas, .icard, .ic-h, .ic-rule, .cpanel, .timebar, .status, .toolbar'))
    if (e.scrollHeight > e.clientHeight + 1) err(`squeezed: .${String(e.className).split(' ')[0]} needs ${e.scrollHeight} px, has ${e.clientHeight}`);
  for (const card of root.querySelectorAll('.icard')) { const b = card.querySelector('.ic-b'); if (!b || !cardOpen(card.dataset.inst)) continue; const want = card.clientHeight - 24 - 76 + 24; // content − 28 − 6 − 18
    if (Math.abs(b.clientHeight - (card.clientHeight - 76)) > 0.5) err(`card ${card.dataset.inst}: body ${b.clientHeight} px, expected card − 76 = ${card.clientHeight - 76} (${want})`); }
  const de = document.documentElement; if (de.scrollWidth > de.clientWidth) err(`shell: page scrolls sideways by ${de.scrollWidth - de.clientWidth} px at ${de.clientWidth}`);
  for (const e of root.querySelectorAll('.toolbar, .idrow, .viewbar, .slot-h .r1, .ic-h, .ic-rule, .timebar, .chain, .status'))
    if (e.scrollWidth > e.clientWidth + 1) err(`spill: .${String(e.className).split(' ')[0]} needs ${e.scrollWidth} px, has ${e.clientWidth}`);
  for (const m of ellipsisAudit(root)) err(m);
  // I4 in the instrument chrome (card title, caption, rule line, controls, page-made instrument UI) and every SVG
  // text there that is not an instrument drawing's own (legends, swatches): the size as rendered
  const smallHtml = new Map(); const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let tn;
  while ((tn = wk.nextNode())) { if (!tn.nodeValue.trim()) continue; const el = tn.parentElement; if (!el || !el.closest('.icard, [data-inst-ui], .ic-solobar') || el.closest('svg, .sr-only')) continue;
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue; const z = renderedPx(el); if (z < MIN_TEXT_PX - 0.005) smallHtml.set(`${el.className}|${r3(z)}`, `“${tn.nodeValue.trim().slice(0, 24)}” (${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}) at ${r3(z)} px`); }
  for (const t of root.querySelectorAll('.icard svg text, [data-inst-ui] svg text, .ic-solobar svg text')) { if (t.closest('svg.inst') || !t.textContent.trim() || !t.getClientRects().length) continue;
    const z = renderedPx(t); if (z < MIN_TEXT_PX - 0.005) smallHtml.set(`svg|${t.textContent}|${r3(z)}`, `“${t.textContent.trim().slice(0, 24)}” (svg text in the card) at ${r3(z)} px`); }
  for (const m of smallHtml.values()) err(`I4: instrument text ${m}; never under ${MIN_TEXT_PX} px`);
  // I1: a companion is never squeezed below its designed width
  for (const el of root.querySelectorAll('[data-min-w]')) { if (!el.getClientRects().length || el.classList.contains('ic-collapsed')) continue; const want = +el.dataset.minW; const w = el.getBoundingClientRect().width;
    if (w < want - 0.5) err(`I1: “${el.dataset.inst || el.getAttribute('aria-label') || String(el.className).split(' ')[0]}” is ${r1(w)} px wide, designed ${want} px (where both do not fit, the instrument becomes a segment, never a squeeze)`); }
  // I6: pointer targets in the instrument chrome (card controls, steppers, the solo switch, the time bar's step buttons)
  const tp = targetAudit([...root.querySelectorAll(TARGETS.split(', ').flatMap((t) => [`.icard ${t}`, `[data-inst-ui] ${t}`, `.ic-solobar ${t}`]).join(', ') + ', .timebar .tb-nav button')].filter((e) => !e.closest('svg.inst')));
  for (const m of tp.bad) err(m.replace('(I6)', '(I6, chrome)'));
  // I9: instrument names in title case (IAST per ruling 14): every word of the card title starts with a capital
  for (const t of root.querySelectorAll('.icard .ic-t')) { const nm = [...t.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains('deva'))).map((n) => n.textContent).join('').trim();
    const low = nm.split(/\s+/).filter((w) => !/^(of|and|the|in|vs|at|to|·|–|—)$/.test(w) && /^\p{Ll}/u.test(w)); if (low.length) err(`I9: instrument name “${nm}” is not in title case (${low.join(', ')})`); }
  // I6 / T-A11Y: every open instrument has a spoken list equal to its Copy as text, and its drawing points at it
  for (const cd of root.querySelectorAll('.icard[data-inst]')) { const id = cd.dataset.inst; const lines = A11Y[id];
    if (!lines || !lines.length) { err(`T-A11Y: instrument ${id} has no spoken list (K.a11y.set(id, lines))`); continue; }
    const ul = document.getElementById(`sl-${id}`); const spoken = ul ? [...ul.querySelectorAll('li')].map((li) => li.textContent).join('\n') : null;
    if (spoken !== lines.join('\n')) err(`T-A11Y: instrument ${id}: the spoken list differs from Copy as text`);
    if (!cardOpen(id)) continue; for (const sv of cd.querySelectorAll('svg.inst[role]')) { const d = sv.getAttribute('aria-describedby'); if (!d || !document.getElementById(d)) err(`T-A11Y: instrument ${id}: its drawing is not described by the spoken list (aria-describedby ${d || 'missing'})`); } }
  for (const m of boundsAudit(document.body)) err(m);
  nowAudit(); hyphenAudit(); typeAudit(root);
}
/** The text of el (its text nodes, not in an SVG or an sr-only list, as laid out) against its content box, in
    fractional px: { need, have, over } with over > 0 when the text is wider than the box. null without visible text. */
function textFit(el) {
  const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); if (!r.width && !r.height) return null;
  const l = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), rr = r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
  let lo = Infinity, hi = -Infinity; const wk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; const rg = document.createRange();
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const p = n.parentElement; if (!p || p.closest('svg, .sr-only')) continue;
    rg.selectNodeContents(n); for (const q of rg.getClientRects()) { if (q.width < 0.01) continue; lo = Math.min(lo, q.left); hi = Math.max(hi, q.right); } }
  if (lo === Infinity) return null;
  return { need: r3(hi - lo), have: r3(rr - l), over: Math.max(l - lo, hi - rr) };
}
const CLIP_SCOPE = '.icard, [data-inst-ui], [data-role], .ic-solobar, .ptable td, .kv dd, .slot-h .r2, .slot-h .r1 .h-note';
/** Every element that clips (overflow hidden or clip) inside the instrument chrome, the companion tables and the
    workspace caption rows, whose text does not fit its content box (tolerance 0.05 px). */
function clipAudit(root) {
  const out = []; const seen = new Set();
  for (const sc of root.querySelectorAll(CLIP_SCOPE)) for (const el of [sc, ...sc.querySelectorAll('*')]) {
    if (seen.has(el)) continue; seen.add(el); if (el.closest('svg, .sr-only')) continue; const cs = getComputedStyle(el);
    if (!['hidden', 'clip'].includes(cs.overflowX) || cs.display === 'none' || cs.visibility === 'hidden' || !el.getClientRects().length) continue;
    const f = textFit(el); if (f && f.over > 0.05) out.push({ el, cls: String(el.className).split(' ')[0] || el.tagName.toLowerCase(), text: el.textContent.trim().slice(0, 40), need: f.need, have: f.have, ell: cs.textOverflow === 'ellipsis' });
  }
  return out;
}
/** "Never an ellipsis" (DESIGN §2.2): no element is cut by text-overflow: ellipsis (fractional px: a sub-pixel cut
    draws the "…" too), and no text ends in one. */
function ellipsisAudit(root) {
  const out = [];
  for (const el of root.querySelectorAll('*')) { if (el.closest('svg') && el.tagName !== 'svg') continue; const cs = getComputedStyle(el); if (cs.textOverflow !== 'ellipsis' || !el.textContent.trim()) continue;
    const f = textFit(el); if (f && f.over > 0.05) out.push(`ellipsis: “${el.textContent.trim().slice(0, 40)}” (.${String(el.className).split(' ')[0]}) is cut: its text needs ${f.need} px, the box has ${f.have} px`); }
  const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { const v = n.nodeValue.trim(); if (/(…|\.\.\.)$/.test(v) && !(n.parentElement && n.parentElement.closest('title, script, style'))) out.push(`ellipsis: text ends in an ellipsis “${v.slice(-40)}”`); }
  return out;
}
/** R-D: every printed grid span is exact. A span is a range A–B (–, — or "to") of two angles in one format (D°MM′ or
    D°MM′SS″) in a text, an element's text (a range split over inline children) or an accessible attribute, or two
    angle-only texts side by side in one drawing (a ruler's end labels), whose length is within one unit of a grid step
    (the nakṣatra 13°20′, its half 6°40′: a yoga in ½(Sun + Moon), or a whole-arc-second division of the sign ≥ 30′:
    sign, pāda / navāṃśa, kakṣyā, D-n parts). It fails when an end is one unit below the grid and, moved up onto it,
    the span is exactly one step: a boundary formatted by splitting a float (226°39′–240°00′ for Jyeṣṭhā). Returns the
    messages. */
const BOUND_STEPS = (() => { const a = [48000, 24000]; for (let n = 1; n <= 60; n++) if (108000 % n === 0) a.push(108000 / n); return a; })();
const ANG = '(\\d{1,3})°(\\d{2})′(?:(\\d{2})″)?';
const SPAN_RE = new RegExp(`(?<![−\\-+\\d])${ANG}\\s*(?:–|—|to)\\s*${ANG}`, 'g'); const ANG_ONLY = new RegExp(`^${ANG}$`);
// the failure R-D names: a boundary split from a float prints one unit LOW (226°39′ for 226°40′), never high (a value
// just above a boundary truncates to it); an end one unit above the grid is an engine value truncated as the rule asks
// (10's day range of e, 145°00′ to 146°01′), not a grid boundary
function gridSpanFix(a, b, s) {
  const u = s ? 1 : 60; const d = b - a; if (d <= 0) return null;
  for (const S of BOUND_STEPS) { if (Math.abs(d - S) > u) continue; const g = S === 48000 ? 12000 : S; const on = (x) => x % g === 0; const fix = (x) => (on(x) ? x : on(x + u) ? x + u : null);
    const fa = fix(a), fb = fix(b); if (fa === null || fb === null || (fa === a && fb === b) || fb - fa !== S) continue; return [fa, fb]; }
  return null;
}
function boundsAudit(root = document.body) {
  const out = new Map(); const sec = (m, i) => +m[i] * 3600 + +m[i + 1] * 60 + (m[i + 2] === undefined ? 0 : +m[i + 2]);
  const say = (txt, where, f, s) => { const t = String(txt).replace(/\s+/g, ' ').trim().slice(0, 60); if (out.has(t)) return;
    out.set(t, `R-D: “${t}” (${where}) prints a grid span with a boundary one unit low; its boundaries are ${J.boundDms(f[0], { sec: s })}–${J.boundDms(f[1], { sec: s })} (format grid boundaries with K.fmt, never by splitting a float)`); };
  const scan = (text, where) => { if (!text || !text.includes('°')) return; for (const m of String(text).replace(/\s+/g, ' ').matchAll(SPAN_RE)) { const s = m[3] !== undefined; if (s !== (m[6] !== undefined)) continue; const f = gridSpanFix(sec(m, 1), sec(m, 4), s); if (f) say(m[0], where, f, s); } };
  const desc = (el) => `${el.tagName.toLowerCase()}${el.getAttribute('class') ? `.${String(el.getAttribute('class')).split(' ')[0]}` : ''}`;
  const els = new Set(); const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { const p = n.parentElement; if (!p || !n.nodeValue.includes('°') || p.closest('script, style')) continue; scan(n.nodeValue, desc(p)); els.add(p); if (p.parentElement && p.parentElement !== root) els.add(p.parentElement); }
  for (const el of els) if (el.children.length) scan(el.textContent, desc(el));
  for (const el of root.querySelectorAll('[aria-label], [title], [aria-description], [aria-valuetext]')) for (const a of ['aria-label', 'title', 'aria-description', 'aria-valuetext']) scan(el.getAttribute(a), `${a} of ${desc(el)}`);
  for (const sv of (root.tagName === 'svg' ? [root] : [...root.querySelectorAll('svg')])) { const ts = [...sv.querySelectorAll('text')].map((t) => ({ t, m: ANG_ONLY.exec(t.textContent.trim()) })).filter((o) => o.m);
    for (let i = 0; i + 1 < ts.length; i++) { const a = ts[i].m, b = ts[i + 1].m; const s = a[3] !== undefined; if (s !== (b[3] !== undefined)) continue; const f = gridSpanFix(sec(a, 1), sec(b, 1), s);
      if (f) say(`${a[0]} … ${b[0]}`, `two angle-only labels side by side in one drawing, ${desc(sv)}`, f, s); } }
  return [...out.values()];
}
function nowAudit() {
  let n = 0;
  for (const o of document.querySelectorAll('svg .cur-o, svg .seg.cur')) {
    const ox = +o.getAttribute('x'), oy = +o.getAttribute('y'), ow = +o.getAttribute('width'), oh = +o.getAttribute('height'); const osw = parseFloat(getComputedStyle(o).strokeWidth); const runs = new Map();
    for (const ln of o.ownerSVGElement.querySelectorAll('line')) { const x1 = +ln.getAttribute('x1'); if (x1 !== +ln.getAttribute('x2') || x1 <= ox + 1 || x1 >= ox + ow - 1) continue;
      const k = `${ln.getAttribute('class')}@${x1}`; const ya = Math.min(+ln.getAttribute('y1'), +ln.getAttribute('y2')), yb = Math.max(+ln.getAttribute('y1'), +ln.getAttribute('y2'));
      const r = runs.get(k) || { x1, cls: ln.getAttribute('class'), sw: parseFloat(getComputedStyle(ln).strokeWidth), ya, yb }; r.ya = Math.min(r.ya, ya); r.yb = Math.max(r.yb, yb); runs.set(k, r); }
    for (const r of runs.values()) { if (r.yb <= oy || r.ya >= oy + oh) continue; n++; const over = Math.min(oy - r.ya, r.yb - (oy + oh));
      if (Math.abs(r.sw - osw) < 0.5 && over < 3) err(`now audit: .${r.cls} at x ${r.x1} matches the current segment's ${osw} px edge`); }
    for (const p of o.ownerSVGElement.querySelectorAll('.now-pin')) { const b = p.getBBox(); if (b.x + b.width < ox || b.x > ox + ow) continue; n++; if (b.y > oy - 2.5 || b.y + b.height < oy + oh + 2.5) err('now audit: the now pin does not overhang the current segment'); }
  }
  window.__verify.nowMarks = n;
}
function hyphenAudit() {
  const m = (t, v) => { const e = document.createElement('span'); e.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-size:13px;font-variant-numeric:${v}`; e.textContent = t; document.body.appendChild(e); const w = e.getBoundingClientRect().width; e.remove(); return w; };
  const prop = m('-', 'normal'), bare = m('----------', 'tabular-nums') / 10, inDate = (m('2027-01-06', 'tabular-nums') - m('20270106', 'tabular-nums')) / 2;
  window.__verify.hyphen = { prop: r1(prop * 100) / 100, bare: r1(bare * 100) / 100, inDate: r1(inDate * 100) / 100 };
  if (Math.abs(bare - prop) > 0.05 || Math.abs(inDate - prop) > 0.05) err(`hyphen audit: tnum hyphen ${r1(bare)} px, in a date ${r1(inDate)} px; proportional ${r1(prop)} px (unpatched Inter?)`);
}
function typeAudit(root) {
  const V = (window.__verify.type = { tnumNodes: 0, strokes: 0, widths: 0 });
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; }
    const walk = (list) => { for (const r of list) { if (r.cssRules) walk(r.cssRules); for (const m of (r.cssText || '').matchAll(/(?:^|[;{\s])font:\s*([^;}]+)/g)) if (m[1].trim() !== 'inherit') err(`I1 lint: font shorthand in “${(r.selectorText || r.cssText).slice(0, 60)}”`); } };
    walk(rules); }
  for (const el of root.querySelectorAll('[style]')) if (/(^|;)\s*font\s*:/.test(el.getAttribute('style'))) err(`I1 lint: inline font shorthand on <${el.tagName.toLowerCase()}>`);
  const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!/\d/.test(n.nodeValue)) continue; const el = n.parentElement; if (!el || el.closest('.sr-only, title, style, script')) continue;
    V.tnumNodes++; if (!getComputedStyle(el).fontVariantNumeric.includes('tabular-nums')) err(`I1: proportional digits in “${n.nodeValue.trim().slice(0, 24)}” (<${el.tagName.toLowerCase()} class="${el.getAttribute('class') || ''}">)`); }
  for (const t of root.querySelectorAll('svg text, svg tspan')) { const cs = getComputedStyle(t); if (cs.stroke === 'none' || parseFloat(cs.strokeWidth) === 0) continue; V.strokes++;
    if (!t.closest('.ko, .oh, .knock, .knock-ds')) err(`glyph stroke on “${t.textContent.slice(0, 20)}” (${t.getAttribute('class')})`); }
  for (const t of root.querySelectorAll('svg.chart text[data-w], svg.inst text[data-w]')) { if (!t.getClientRects().length) continue; V.widths++; const w = t.getComputedTextLength(); if (Math.abs(w - +t.dataset.w) > 0.25) err(`width: “${t.textContent}” renders ${r1(w)} px, measured ${t.dataset.w}`); }
}
K.audit = { instrument: auditInstrument, eq: auditEq, page: auditPage, nowAudit, hyphenAudit, typeAudit, segHitsBox, targets: targetAudit, ellipsis: ellipsisAudit, clip: clipAudit, textFit, renderedPx, cssScale, bounds: boundsAudit, TARGETS };

/* =============================================================================================
   6. Motion (§1.6). Durations and easings come from the tokens (so prefers-reduced-motion's 0 ms applies with no
   code). Tweens are keyed and interruptible: a new run on a running key retargets from the current value. ?frame=f
   (0..1) freezes every tween at progress f, and window.__setFrame(f) moves them, for T-MOTION frame strips.
   ============================================================================================= */
const VERB = { SHIFT: ['shift', 'standard'], MORPH: ['morph', 'standard'], DERIVE: ['explain', 'standard'], REVEAL_IN: ['fast', 'enter'], REVEAL_OUT: ['quick', 'exit'] };
function tokenMs(name) { const v = getComputedStyle(document.documentElement).getPropertyValue(`--dur-${name}`).trim(); if (!v) return 0; return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : parseFloat(v) || 0; }
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let t = x; for (let i = 0; i < 8; i++) { const e = X(t) - x; if (Math.abs(e) < 1e-7) break; const d = dX(t); if (Math.abs(d) < 1e-6) break; t -= e / d; }
    let lo = 0, hi = 1; for (let i = 0; i < 40 && Math.abs(X(t) - x) > 1e-7; i++) { if (X(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } return Y(t); };
}
const _ease = {};
function tokenEase(name) { if (_ease[name]) return _ease[name]; const v = getComputedStyle(document.documentElement).getPropertyValue(`--ease-${name}`); const m = /cubic-bezier\(([^)]+)\)/.exec(v); const p = m ? m[1].split(',').map(parseFloat) : [0.2, 0, 0, 1]; return (_ease[name] = bezier(...p)); }
const fparam = qs.get('frame'); const motion = { frame: fparam !== null && isFinite(+fparam) ? Math.max(0, Math.min(1, +fparam)) : null, active: new Map(), frames: [] };
motion.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
motion.ms = (verb) => tokenMs(VERB[verb][0]);
/** run(key, verb, from, to, apply(v, p), done?) — numbers or arrays of numbers interpolate; apply renders a frame.
    from = null retargets a running tween on the same key from its current value (interruptible); a number restarts. */
motion.run = function (key, verb, from, to, apply, done) {
  USE.run[verb] = (USE.run[verb] || 0) + 1;
  const prev = motion.active.get(key); if (prev) { if (from == null) from = prev.value; prev.cancelled = true; if (prev.raf) cancelAnimationFrame(prev.raf); }
  if (from == null) from = to;
  const ease = tokenEase(VERB[verb][1]); const dur = motion.ms(verb);
  const mix = (p) => { const e = ease(p); return Array.isArray(from) ? from.map((a, i) => a + (to[i] - a) * e) : from + (to - from) * e; };
  const tw = { key, verb, from, to, value: from, cancelled: false };
  const frameAt = (p) => { const t0 = performance.now(); tw.value = p >= 1 ? to : mix(p); apply(tw.value, p); const ms = performance.now() - t0; motion.frames.push(ms); record(key, ms); };
  tw.applyAt = frameAt; motion.active.set(key, tw);
  if (motion.frame !== null) { frameAt(motion.frame); return tw; }
  if (dur <= 0) { frameAt(1); motion.active.delete(key); if (done) done(); return tw; }
  const t0 = performance.now();
  const step = (now) => { if (tw.cancelled) return; const p = Math.min(1, (now - t0) / dur); frameAt(p); if (p < 1) tw.raf = requestAnimationFrame(step); else { motion.active.delete(key); if (done) done(); } };
  tw.raf = requestAnimationFrame(step); return tw;
};
/** SCRUB: user-driven, never tweened; each call renders one frame now and records its time. */
motion.scrub = function (key, apply) { USE.scrub++; const t0 = performance.now(); apply(); record(key, performance.now() - t0); };
function record(key, ms) { const id = String(key).split(':')[0]; const V = window.__verify.instruments[id] || (window.__verify.instruments[id] = {}); (V.frameMs || (V.frameMs = [])).push(Math.round(ms * 1000) / 1000); if (V.frameMs.length > 600) V.frameMs.shift(); }
window.__setFrame = function (f) { motion.frame = Math.max(0, Math.min(1, +f)); for (const tw of motion.active.values()) tw.applyAt(motion.frame); return motion.active.size; };
K.motion = motion; K.bezier = bezier;

/* =============================================================================================
   7. Selection bus (§1.8): one focus object, one view instant, one tolerance per chart tab. Hover only REVEALs.
   ============================================================================================= */
const MOUNTS = {
  chart: (el) => { if (!J.mountChart(el)) return; const cv = el.closest('.canvas'); if (cv) cv.dataset.deg = J.sizeClass(+el.dataset.s).dg ? '1' : '0'; },
  lifeRibbon: (el) => renderLifeRibbon(el, raw(state.c)), changes24: (el) => J.renderChanges24(el, raw(state.c)),
};
const focusKey = (f) => (!f ? '' : f.kind === 'graha' ? `graha:${f.id}` : f.kind === 'house' ? `house:${f.h}` : f.kind === 'period' ? `period:${(f.path || []).join('/')}` : JSON.stringify(f));
const bus = { state: { focus: null, reveal: null, instant: 'now', U: 0 }, subs: new Set() };
bus.on = (fn) => { bus.subs.add(fn); return () => bus.subs.delete(fn); };
bus.emit = (type, src) => { for (const fn of [...bus.subs]) fn(type, bus.state, src); };
bus.select = (focus, src) => { if (focusKey(focus) === focusKey(bus.state.focus)) return; bus.state.focus = focus; bus.emit('focus', src); };
bus.reveal = (obj, src) => { if (focusKey(obj) === focusKey(bus.state.reveal)) return; bus.state.reveal = obj; bus.emit('reveal', src); };
bus.setInstant = (jd, src) => { bus.state.instant = jd; bus.emit('instant', src); };
bus.instantJd = () => (bus.state.instant === 'now' ? J.NOW : bus.state.instant);
bus.key = focusKey;
K.bus = bus;

/* =============================================================================================
   8. Inspector: the focus object's aside. Graha and bhāva use the workspace inspectors (components.js); a period gets
   the same chrome with its span. The Lagna as a graha opens bhāva 1 (the Lagna's own bhāva).
   ============================================================================================= */
/** Override a read-only workspace function (components.js) by patching its own source at load: each [regex,
    replacement] must match exactly once, or the kit says so (err) and keeps the original. The function is rebuilt
    over J's exports plus `extra` (module-local names it needs, e.g. a counter). */
function patchJ(name, edits, extra = {}) {
  let src = J[name].toString();
  for (const [re, rp] of edits) { const n = (src.match(new RegExp(re.source, 'g')) || []).length; if (n !== 1) { err(`kit: components.js ${name} changed (${n} matches for ${re.source.slice(0, 40)}); the kit override no longer applies`); return J[name]; } src = src.replace(re, rp); }
  const names = Object.keys(J).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'C1'); // C1 is the state trap's
  const en = Object.keys(extra);
  try { return new Function(...names, ...en, `'use strict'; return (${src});`)(...names.map((k) => J[k]), ...en.map((k) => extra[k])); } catch (e) { err(`kit: ${name} override failed: ${e.message}`); return J[name]; }
}
/** inspectorGraha: the pāda label ladder (centre → left half → right half) gains a numeral-only rung, so a marker in
    the middle of a pāda never forces a label it crosses (the original pushes "pada ruler: marker crosses"; Budha in
    Maghā 3 of the reference chart does). */
const inspectorGraha = patchJ('inspectorGraha', [
  // I4: the pāda labels are measured (and drawn: instruments.css .why-step .pr-t) at 10 px, not the Observatory's 9 px
  [/const lab = `pada \$\{p \+ 1\}`; const lw = tw\(lab, '500 9px Inter'\);/, "let lab = `pada ${p + 1}`; let lw = tw(lab, '500 10px Inter');"],
  [/const cx = \[\(a \+ b\) \/ 2, a \+ 3 \+ lw \/ 2, b - 3 - lw \/ 2\]\.find\(\(x\) => marks\.every\(\(m\) => Math\.abs\(m - x\) >= lw \/ 2 \+ 3\)\) \?\? \(a \+ b\) \/ 2;/,
    "const fit = (w) => [(a + b) / 2, a + 3 + w / 2, b - 3 - w / 2].find((x) => marks.every((m) => Math.abs(m - x) >= w / 2 + 3)); let cx = fit(lw); if (cx === undefined) { lab = `${p + 1}`; lw = tw(lab, '500 10px Inter'); cx = fit(lw) ?? (a + b) / 2; }"],
]);
/** renderLifeRibbon: the Mahādaśā running at birth is labelled after the birth line; when that part is too short for
    its key (a chart born late in an MD: CHART2's Rāhu), the label sits at the MD's start, on the pre-birth hatch,
    instead of failing (the "unlabeled MD" audit still fires when even the whole MD is too short). */
const renderLifeRibbon = patchJ('renderLifeRibbon', [
  [/const room = \(p\) => X\(p\.endJdUt\) - \(p\.startJdUt < v\.jdBirthUt \? X\(v\.jdBirthUt\) : X\(p\.startJdUt\)\) - 3\.5;/,
    "const room = (p) => X(p.endJdUt) - (p.startJdUt < v.jdBirthUt ? X(v.jdBirthUt) : X(p.startJdUt)) - 3.5; const onHatch = (p, f) => p.startJdUt < v.jdBirthUt && tw(p.key, f) > room(p); const roomK = (p, f) => (onHatch(p, f) ? X(p.endJdUt) - X(p.startJdUt) - 3.5 : room(p));"],
  [/v\.periods\.every\(\(p\) => tw\(p\.key, `600 \$\{f\}px Inter`\) <= room\(p\)\)/, "v.periods.every((p) => tw(p.key, `600 ${f}px Inter`) <= roomK(p, `600 ${f}px Inter`))"],
  [/const tx = \(p\.startJdUt < v\.jdBirthUt \? X\(v\.jdBirthUt\) : a\) \+ 2; const font = `600 \$\{fsz\}px Inter`;/, "const font = `600 ${fsz}px Inter`; const tx = (p.startJdUt < v.jdBirthUt && !onHatch(p, font) ? X(v.jdBirthUt) : a) + 2;"],
  [/if \(tw\(p\.key, font\) > room\(p\)\)/, 'if (tw(p.key, font) > roomK(p, font))'],
], { UID: 1e6 }); // its own pattern ids (pre-<uid>), clear of the workspace counter
/** With the birth time unknown the workspace inspectors would count bhāvas from the noon Lagna: the kit says
    "undetermined" there instead, and a bhāva focus (counted from the Moon on an unknown-time chart) gets its own
    short section. */
const UNDET = '<span class="conf-c">undetermined</span><span class="t3">the birth time is unknown</span>';
function unknownTimeInspector(html) {
  return html.replace(/<dt>Bhāva<\/dt><dd>[\s\S]*?<\/dd>/, `<dt>Bhāva</dt><dd>${UNDET}</dd>`)
    .replace(/<span class="rchip"><span class="sw wash"><\/span>Bhāva \d+<\/span>/, '')
    .replace(/(<span class="rchip"><span class="sw hatch"><\/span>Aspects) \d+/g, '$1').replace(/(<span class="rchip"><span class="k">Owns<\/span>)\d+/g, '$1');
}
function moonHouseInspector(c, h) {
  const s = (c.bodies.Mo.sign + h - 1) % 12; const lord = J.SIGN_LORD[s]; const occ = PLANETS.filter((id) => c.bodies[id].sign === s);
  return `<aside class="inspector" aria-label="Inspector">${J.insHead('Bhāva')}<div class="ins-body"><div class="ins-sec"><dl class="kv">
    <dt>Counted</dt><dd>from the Moon<span class="t3">Candra lagna ${sa(SIGNS[c.bodies.Mo.sign].iast)}</span></dd><dt>Bhāva</dt><dd>${num(h)}<span class="t3">${sa(SIGNS[s].iast)} · lord ${lord}</span></dd>
    <dt>Occupants</dt><dd>${occ.length ? occ.join(', ') : '—'}</dd><dt>From Lagna</dt><dd>${UNDET}</dd></dl></div></div></aside>`;
}
function inspectorHtml(c, focus) {
  c = raw(c);
  if (c.input.timeKnown === false && focus) { const u = focus.kind === 'graha' ? undetermined(c)[focus.id] : null;
    return focus.kind === 'house' ? moonHouseInspector(c, focus.h) : focus.kind === 'graha' && focus.id === 'As' ? inspectorHtml(c, null) : u ? rangeGrahaInspector(c, focus.id, u) : unknownTimeInspector(inspectorHtmlK(c, focus)); }
  return inspectorHtmlK(c, focus);
}
/** Unknown birth time, a graha whose facts change during the day (the Moon): its range, never the noon value. */
function rangeGrahaInspector(c, id, u) {
  const sg = u.sign ? u.signs.map((x) => sa(SIGNS[x].iast)).join(' or ') : sa(SIGNS[c.bodies[id].sign].iast); const nk = c.bodies[id].nakshatra;
  const nak = u.nak ? (u.naks || []).map((x) => sa(NAK[x].iast)).join(' or ') || UNDET : `${sa(NAK[nk.index].iast)}<span class="t3">pāda undetermined</span>`;
  return `<aside class="inspector" aria-label="Inspector">${J.insHead('Graha')}<div class="ins-body"><div class="ins-sec"><dl class="kv">
    <dt>Graha</dt><dd>${sa(GR[id].iast)}<span class="t3">${esc(GR[id].en)}</span></dd><dt>Range</dt><dd>${u.lo === null ? UNDET : num(`${J.dms(u.lo)} to ${J.dms(u.hi)}`)}<span class="t3">during the birth day</span></dd>
    <dt>Rāśi</dt><dd>${sg}</dd><dt>Nakṣatra</dt><dd>${nak}</dd><dt>Bhāva</dt><dd>${UNDET}</dd></dl></div></div></aside>`;
}
function inspectorHtmlK(c, focus) {
  if (!focus) return `<aside class="inspector" aria-label="Inspector"><div class="ins-h"><span class="k">Focus</span><span class="v">None</span></div><div class="ins-body"><div class="ins-sec"><div class="empty">${J.ico('target', 's14')}<span>Select a graha, a bhāva or a period. Click or press <kbd>Enter</kbd>; hover only previews.</span></div></div></div></aside>`;
  if (focus.kind === 'graha') return focus.id === 'As' ? J.inspectorHouse(c, 1) : inspectorGraha(c, focus.id);
  if (focus.kind === 'house') return J.inspectorHouse(c, focus.h);
  if (focus.kind === 'period') return periodInspector(c, focus);
  return inspectorHtml(c, null);
}
function periodInspector(c, f) {
  const off = J.OFF(c); const p = f.period; const Y = c.dashas.vimshottari.yearDays;
  if (!p) return `<aside class="inspector" aria-label="Inspector">${J.insHead('Period')}<div class="ins-body"><div class="ins-sec"><dl class="kv"><dt>Path</dt><dd>${esc((f.path || []).join(' › '))}</dd></dl></div></div></aside>`;
  return `<aside class="inspector" aria-label="Inspector">${J.insHead('Period')}<div class="ins-body"><div class="ins-sec"><dl class="kv">
    <dt>Path</dt><dd>${esc(f.path.join(' › '))}</dd><dt>Starts</dt><dd>${num(J.fDT(p.startJdUt, off))}</dd><dt>Ends</dt><dd>${num(J.fDT(p.endJdUt, off))}</dd>
    <dt>Span</dt><dd>${num(J.fDur(p.endJdUt - p.startJdUt, Y))}</dd></dl></div></div></aside>`;
}
/** Wire an inspector container to the bus: it re-renders on focus, and each render is audited: its drawings' text
    ≥ 10 px as rendered (I4: the pāda ruler) and its grid spans exact (R-D). */
function inspectorAudit(el) {
  for (const t of el.querySelectorAll('svg text, svg tspan')) { if (!t.textContent.trim() || !t.getClientRects().length) continue; const z = renderedPx(t);
    if (z < MIN_TEXT_PX - 0.005) err(`I4: inspector text “${t.textContent.trim().slice(0, 24)}” (svg ${t.getAttribute('class') || t.tagName}) renders at ${r3(z)} px; never under ${MIN_TEXT_PX} px`); }
  for (const m of boundsAudit(el)) err(m);
}
function mountInspector(el, c) { c = raw(c); const draw = () => { el.innerHTML = iast14(inspectorHtml(c, bus.state.focus)); inspectorAudit(el); }; draw(); bus.on((type) => { if (type === 'focus') draw(); }); }
K.inspector = { html: inspectorHtml, period: periodInspector, mount: mountInspector, section: (title, note, body) => `<div class="ins-sec"><h3>${title}<span class="grow"></span>${note ? `<span class="h-note">${note}</span>` : ''}</h3>${body}</div>` };

/* =============================================================================================
   8b. Companions (§1.7: the traditional view stays first-class beside every instrument) and selection wiring.
   A companion chart (chart.js) or the graha table re-renders on focus; rows and hit targets carry data-* so T-EQ can
   hold the instrument to them. Hit targets: [data-hit="graha"][data-gid], [data-hit="house"][data-h],
   [data-hit="period"][data-path] in an instrument; tr[data-id] in a .ctable; the chart's own house polygons.
   ============================================================================================= */
/** The focus as chart.js understands it: the Lagna opens bhāva 1, a period has no chart focus. */
const chartFocus = () => { const fz = bus.state.focus; return !fz ? null : fz.kind === 'graha' && fz.id === 'As' ? { kind: 'house', h: 1 } : fz.kind === 'period' ? null : fz; };
/** Mount: <div class="chartwrap" data-mount="companionChart" data-style="north" data-key="D1" data-ref="324">. Drawn at
    s = min(ref, ⌊width − 2·17 − 2⌋), never CSS-scaled; re-drawn on width change and on focus. */
MOUNTS.companionChart = (el) => {
  const ref = +(el.dataset.ref || 324); const s = Math.min(ref, Math.floor(el.getBoundingClientRect().width - 2 * 17 - 2)); el.dataset.s = s; const c = raw(state.c);
  el.innerHTML = withoutLagna(c, J.chart(el.dataset.style || 'north', c, el.dataset.key || 'D1', s, { focus: chartFocus(), dark: J.isDark(), pad: 1 }));
  const cv = el.closest('.canvas'); if (cv) cv.dataset.deg = J.sizeClass(s).dg ? '1' : '0';
};
/** Unknown birth time (T-STATE): chart.js always tokenises the Lagna (vargaPos reads the noon Lagna), so the kit takes
    the As token, its degree and its spoken phrase out of a companion chart and its sr-only list. Nothing else moves. */
function withoutLagna(c, html) {
  if (c.input.timeKnown !== false) return html;
  const phrase = `${GR.As.en} ${J.spokenDeg(c.lagna.degInSign)}`;
  return html.replace(/<text class="tk as[^"]*"[^>]*>As<\/text>(?:<text class="dg[^"]*"[^>]*>[^<]*<\/text>)?/g, '')
    .split(`; ${phrase}, `).join('; ').split(`; ${phrase}`).join('; empty').split(`, ${phrase}`).join('');
}
/** Unknown birth time: per graha, the facts the engine marks undetermined (c.indeterminate: bodies.X.sign | nakshatra
    | pada) and its range over the birth day (unknownTime.arcs). Such a graha is drawn as its range, never at the noon
    working value: lonKey "lo..hi" is its data-lon, its candidate signs and nakṣatras (the Moon's, from the engine)
    are "a|b". Empty for a known time. */
function undetermined(c) {
  c = raw(c); const out = {}; if (!c || c.input.timeKnown !== false) return out; const ind = new Set(c.indeterminate || []); const U = c.unknownTime || {};
  for (const id of PLANETS) { const f = { sign: ind.has(`bodies.${id}.sign`), nak: ind.has(`bodies.${id}.nakshatra`), pada: ind.has(`bodies.${id}.pada`) };
    if (!f.sign && !f.nak && !f.pada) continue; const a = (U.arcs || {})[id];
    const naks = id === 'Mo' && U.moonNakshatras ? U.moonNakshatras.map((x) => x.value) : null; const signs = id === 'Mo' && U.moonSigns ? U.moonSigns.map((x) => x.value) : null;
    out[id] = { ...f, lo: a ? a.lo : null, hi: a ? a.hi : null, lonKey: a ? `${a.lo}..${a.hi}` : '', mid: a ? mod360(a.lo + sdiff(a.hi, a.lo) / 2) : null, naks, signs,
      signKey: f.sign ? (signs || []).join('|') : String(c.bodies[id].sign), nakKey: f.nak ? (naks || []).join('|') : String(c.bodies[id].nakshatra.index) }; }
  return out;
}
state.undetermined = () => undetermined(state.c);
/** A day range in a table cell (truncated, in-sign): 6°16′–54′ within one degree, else 16°–28°; the title has dms. */
function rangeShort(lo, hi) { const a = J.splitAbs(mod360(lo) % 30), b = J.splitAbs(mod360(hi) % 30); return a.deg === b.deg ? `${a.deg}°${J.p2(a.min)}′–${J.p2(b.min)}′` : `${a.deg}°–${b.deg}°`; }
/** The classical graha table (engine values). Rows carry data-id, data-lon, data-sign, data-nak (T-EQ keys). The
    compact tier drops the IAST name column text (the abbreviation stays; the name is in the row's title). Its track
    must be ≥ 456 px at 1440 and ≥ 376 px below (the longest nakṣatra, Uttarabhādrapadā 3, needs 138 px). */
function grahaTable(c) {
  c = raw(c); const fz = bus.state.focus; const tk = c.input.timeKnown !== false; const UD = undetermined(c);
  const UNK = 'undetermined: the birth time is unknown';
  const row = (id) => { const sel = fz && fz.kind === 'graha' && fz.id === id; const cls = `${id === 'As' ? 'lagna' : ''}${sel ? ' sel' : ''}${id === 'Ra' ? ' divider' : ''}`;
    const name = `<td><span class="gab">${id}</span><span class="gname">${sa(GR[id].iast)}</span></td>`; const bh = tk ? `<td class="r num">${c.houses.houseOf[id]}</td>` : `<td class="r indet-c" title="Bhāva ${UNK}">—</td>`;
    // no Lagna without a birth time: the row stays (the table's shape), its values say so
    if (id === 'As' && !tk) return `<tr class="${cls} indet" data-id="As" title="${esc(`Lagna ${UNK}`)}">${name}<td class="indet-c">—</td><td class="r indet-c">—</td><td class="indet-c">undetermined</td>${bh}</tr>`;
    const b = id === 'As' ? c.lagna : c.bodies[id]; const nk = b.nakshatra; const u = UD[id];
    if (u) { // a graha whose facts change during the birth day: its day range, candidate signs and nakṣatras, no pāda
      const sg = u.sign ? u.signs.map((x) => SIGNS[x].abbr).join('/') : SIGNS[b.sign].abbr; const lon = u.lo === null ? '—' : rangeShort(u.lo, u.hi);
      const nak = u.nak ? (u.naks || []).map((x) => sa(NAK[x].iast)).join(' or ') || 'undetermined' : `${sa(NAK[nk.index].iast)}${u.pada ? '' : ` <span class="num">${nk.pada}</span>`}`;
      const why = `${GR[id].en} during the birth day${u.lo === null ? '' : ` (${J.dms(u.lo)} to ${J.dms(u.hi)})`}: ${[u.sign && 'sign', u.nak && 'nakṣatra', (u.pada || u.nak) && 'pāda'].filter(Boolean).join(', ')} ${UNK}`;
      return `<tr class="${cls} indet" data-id="${id}" data-lon="${esc(u.lonKey)}" data-sign="${esc(u.signKey)}" data-nak="${esc(u.nakKey)}" title="${esc(why)}"${sel ? ' aria-selected="true"' : ''}>`
        + `${name}<td><b>${sg}</b></td><td class="r"><span class="num lon">${lon}</span></td><td>${nak}</td>${bh}</tr>`;
    }
    return `<tr class="${cls}" data-id="${id}" data-lon="${b.lon}" data-sign="${b.sign}" data-nak="${nk.index}" title="${esc(GR[id].en)}"${sel ? ' aria-selected="true"' : ''}>`
      + `${name}<td><b>${SIGNS[b.sign].abbr}</b></td>`
      + `<td class="r"><span class="num lon">${J.dms(b.lon, { pad: true })}</span></td><td>${sa(NAK[nk.index].iast)} <span class="num">${nk.pada}</span></td>${bh}</tr>`; };
  return `<table class="ptable dense ctable" aria-label="Grahas"><colgroup><col style="--w:112px;--wc:48px"><col style="--w:48px;--wc:46px"><col style="--w:92px;--wc:88px"><col><col style="--w:48px;--wc:44px"></colgroup>
    <thead><tr><th scope="col">Graha</th><th scope="col">Rāśi</th><th class="r" scope="col">Longitude</th><th scope="col">Nakṣatra · pada</th><th class="r" scope="col">Bhāva</th></tr></thead>
    <tbody>${['As', ...PLANETS].map(row).join('')}</tbody></table>`;
}
/** A companion panel: the chart card header (vname, scheme, caption), the chart mount, the sr-only mirror and,
    below, the graha table. */
function companionPanel(c, o = {}) {
  c = raw(c); const key = o.key || 'D1'; const moon = key === 'Chandra'; const nm = moon ? ['Candra lagna', 'चन्द्र लग्न'] : J.VARGA[key]; // as components.js slotPanel
  return `<section class="panel slot ${o.cls || ''}" aria-label="${esc(`${nm[0]} chart and grahas`)}"><div class="slot-h"><div class="r1"><span class="vname"><b>${moon ? 'Mo' : key}</b>&nbsp;${sa(nm[0])}${deva(nm[1])}</span><span class="grow"></span><span class="h-note">${sa(o.scheme || (moon ? 'from Moon' : 'whole sign'))}</span></div>
    <div class="r2"><span class="cap">${J.captionOf(c, key)}</span></div></div><div class="chartwrap" data-mount="companionChart" data-style="${o.style || chartStyle()}" data-key="${key}" data-ref="${o.ref || 324}" data-min-w="${(o.ref || 324) + 36}" aria-label="${esc(`${key} chart`)}"></div>${withoutLagna(c, J.srList(c, key))}
    ${o.table === false ? '' : `<div class="lower ctab" data-companion="grahas" data-min-w="${tableMin()}" aria-label="Graha table">${grahaTable(c)}</div>`}</section>`;
}
/** The graha table's designed track (grahaTable): 456 px at the reference width, 376 px in the compact tier. */
const tableMin = () => (innerWidth >= 1440 ? 456 : 376);
/** Hover REVEAL across every instrument and companion table on the page (opacity only; CSS carries the timing). */
function applyReveal(root = document) {
  const rv = bus.state.reveal; const id = rv && rv.kind === 'graha' ? rv.id : null;
  for (const svg of root.querySelectorAll('svg.inst')) { svg.classList.toggle('revealing', !!id); svg.querySelectorAll('.rv-on').forEach((e) => e.classList.remove('rv-on')); if (id) svg.querySelectorAll(`.rv[data-id="${id}"]`).forEach((e) => e.classList.add('rv-on')); }
  root.querySelectorAll('.ctable tr.rv').forEach((e) => e.classList.remove('rv')); if (id) root.querySelectorAll(`.ctable tr[data-id="${id}"]`).forEach((tr) => tr.classList.add('rv'));
}
/** The focus object a pointer / key event is about, or null. */
function focusOf(target) {
  const h = target.closest && target.closest('[data-hit], .ctable tr[data-id], svg.chart .hit'); if (!h) return null;
  if (h.dataset.hit === 'graha') return { kind: 'graha', id: h.dataset.gid }; if (h.dataset.hit === 'house') return { kind: 'house', h: +h.dataset.h };
  if (h.dataset.hit === 'period') return { kind: 'period', path: h.dataset.path.split('/') };
  if (h.tagName === 'TR') return { kind: 'graha', id: h.dataset.id };
  const m = /^House (\d+)/.exec(h.getAttribute('aria-label') || ''); return m ? { kind: 'house', h: +m[1] } : null;
}
/** Wire selection for a page: click / Enter / Space select, hover REVEALs, companions and the inspector follow the
    focus. onFocus(focus) re-draws the page's instruments (cold, audited). Returns nothing; idempotent per root. */
function linkSelection(root, c, onFocus) {
  c = raw(c); const ins = root.querySelector('[data-mount="inspector"]'); if (ins) mountInspector(ins, c);
  bus.on((type) => {
    if (type === 'focus') { if (onFocus) onFocus(bus.state.focus); root.querySelectorAll('[data-companion="grahas"]').forEach((el) => { el.innerHTML = grahaTable(c); });
      root.querySelectorAll('[data-mount="companionChart"]').forEach((el) => MOUNTS.companionChart(el)); applyReveal(root); }
    else if (type === 'reveal') applyReveal(root);
  });
  root.addEventListener('click', (e) => { const f = focusOf(e.target); if (f) bus.select(f, 'click'); });
  root.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; const f = focusOf(e.target); if (f) { e.preventDefault(); bus.select(f, 'key'); } });
  root.addEventListener('pointerover', (e) => { const f = focusOf(e.target); bus.reveal(f && f.kind === 'graha' ? f : null, 'hover'); });
  root.addEventListener('pointerleave', () => bus.reveal(null, 'hover'));
}
K.companion = { chartFocus, grahaTable, panel: companionPanel, applyReveal, focusOf, link: linkSelection };

/* =============================================================================================
   9. Rule line, variant tags and checks (§1.9). Checks run before drawing and fail closed.
   ============================================================================================= */
/** A check: {label (short, shown), ok, detail (title), value}. */
const check = (label, ok, detail, value) => ({ label, ok: !!ok, detail, value });
const STD = {
  sav: (av) => { const s = av.sav.reduce((a, b) => a + b, 0); return check(`Σ SAV ${s}`, s === av.expectedTotals.sav, `SAV sums to ${s}; expected ${av.expectedTotals.sav}`); },
  bav: (av) => { const bad = Object.keys(av.expectedTotals.bav).filter((p) => av.bav[p].reduce((a, b) => a + b, 0) !== av.expectedTotals.bav[p]); return check('BAV totals', !bad.length, bad.length ? `BAV totals differ for ${bad.join(', ')}` : `BAV totals ${Object.values(av.expectedTotals.bav).join('/')}`); },
  nakshatra: (counts) => check(`Nakṣatra ${counts.nakSectors}/${counts.padas}`, counts.nakSectors === 27 && counts.padas === 108, `Nakṣatra ring: ${counts.nakSectors} sectors, ${counts.padas} pādas; expected 27 and 108`),
  vimshottari: (periods, yearDays) => { const y = periods.slice(0, 9).reduce((s, p) => s + (p.endJdUt - p.startJdUt), 0) / yearDays; return check('Σ MD 120 y', Math.abs(y - 120) < 1e-6, `The nine Mahādaśās sum to ${y.toFixed(9)} years; expected 120`); },
  vimshopaka: (contribs) => { const w = contribs.reduce((s, c) => s + c.weight, 0); return check(`Σ weights ${w}`, Math.abs(w - 20) < 1e-9, `Viṃśopaka weights sum to ${w}; expected 20`); },
  nodes: (ra, ke) => { const e = Math.abs(sdiff(ke, ra + 180)); return check('Nodes', e <= 1e-9, `Ketu − (Rāhu + 180°) = ${e < 1e-3 ? e.toExponential(2) : e.toFixed(4)}°; tolerance 1e-9°`); },
  lagna: (e) => check('Lagna', e <= 0.01, `Lagna drawn ${e.toFixed(4)}° from lagna.lon; tolerance 0.01°`),
  oracle: (meta) => { meta = stateKey === 'ref' ? (meta || INST.meta) : state.meta; const n = meta.checks.length, ok = meta.checks.filter((x) => x.ok).length; return check(`Oracle ${ok}/${n}`, meta.ok && ok === n, `tools/gen.py cross-checks against the engine JSON: ${meta.checks.filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`); },
};
/** rule: {what, source, tags: [{t, title, kind: 'var' | 'conv' | 'modern' | 'unv'}], checks: [check]}. */
function ruleLine(rule) {
  const tags = (rule.tags || []).map((g) => `<span class="tag ${g.kind === 'conv' || g.kind === 'modern' ? 'conv' : g.kind === 'unv' ? 'unv' : ''}" title="${esc(g.title || g.t)}">${esc(g.t)}</span>`).join('');
  const checks = (rule.checks || []).map((c) => `<span class="rl-chk${c.ok ? '' : ' fail'}" title="${esc(c.detail || c.label)}"><b>${esc(c.label)}</b>${c.ok ? J.ico('check', 's10') : J.ico('x', 's10')}</span>`).join('');
  return `<span class="rl-what" title="${esc(`Rule · ${rule.what} · ${rule.source}`)}"><span class="rl-k">Rule</span><span class="rl-dot">·</span>${rule.what}<span class="rl-src"><span class="rl-dot">·</span>${esc(rule.source)}</span></span>${tags}<span class="grow"></span><span class="rl-checks" aria-label="Checks">${checks}</span>`;
}
/** Fit the rule line by a fixed ladder (never an ellipsis at the reference size): drop the source into title, then
    collapse the checks into one "n checks" item (each check stays in its title). */
function fitRule(el) {
  const fits = () => { const w = el.querySelector('.rl-what'); return el.scrollWidth <= el.clientWidth + 1 && (!w || w.scrollWidth <= w.clientWidth + 0.5); };
  if (fits()) return 0;
  const src = el.querySelector('.rl-src'); if (src) src.remove(); if (fits()) return 1;
  const cs = [...el.querySelectorAll('.rl-chk')]; const ok = cs.every((c) => !c.classList.contains('fail'));
  const box = el.querySelector('.rl-checks'); if (box) box.innerHTML = `<span class="rl-chk${ok ? '' : ' fail'}" title="${esc(cs.map((c) => c.title).join('\n'))}"><b>${cs.length} checks</b>${J.ico(ok ? 'check' : 'x', 's10')}</span>`;
  return 2;
}
/** Fail closed: the drawing is replaced by the error empty state; the companion stays. Returns true when withheld. */
function withhold(id, bodyEl, checks, companionWord = 'beside it') {
  const failed = checks.filter((c) => !c.ok); const V = window.__verify.instruments[id] || (window.__verify.instruments[id] = {});
  V.checks = checks.map((c) => ({ label: c.label, ok: c.ok })); if (!failed.length) { V.withheld = null; return false; }
  V.withheld = failed.map((c) => c.detail).join('; ');
  bodyEl.innerHTML = `<div class="empty err" role="alert">${J.ico('x', 's14')}<span><b>Instrument withheld:</b> ${esc(V.withheld)}. The table ${companionWord} is the engine's output.</span></div>`;
  return true;
}
/** Fit a card caption (.ic-h .h-note) by a fixed ladder, never an ellipsis: its trailing " · " parts step down into
    its title one at a time (the card header also carries collapse and Copy as text, I1 / I6). The first part always
    stays; if even that does not fit, the "clipped" audit says so. Idempotent: it starts from the full caption. */
function fitCaption(el) {
  if (!el.dataset.full) el.dataset.full = el.innerHTML; const parts = el.dataset.full.split(/\s·\s/); el.innerHTML = el.dataset.full; el.removeAttribute('title');
  let n = parts.length; while (n > 1 && el.scrollWidth > el.clientWidth + 1) { n--; el.innerHTML = parts.slice(0, n).join(' · '); }
  if (n < parts.length) { const d = document.createElement('div'); d.innerHTML = el.dataset.full; el.title = d.textContent.replace(/\s+/g, ' ').trim(); }
  return parts.length - n;
}
function fitCaptions(root) { for (const el of root.querySelectorAll('.icard .ic-h .h-note')) if (el.getClientRects().length) fitCaption(el); }
K.rule = { check, STD, line: ruleLine, fit: fitRule, withhold, fitCaption };

/* =============================================================================================
   10. Shell for every state (toolbar tab, header, D22 banners, time bar), the one time control (I5), event steppers
   (I5), Copy as text and the spoken list (I6), cards that collapse per surface (I1), rows that fall back to a segment
   when the instrument and its companion do not both fit (I1), mounts, boot (declared states fail closed).
   ============================================================================================= */
const { ico, kbds } = J;
/** Toolbar: the reference and the second chart are the workspace's own tabs; polar and unknown get a third tab. */
function toolbar() {
  if (stateKey === 'ref' || stateKey === 'c2') return J.toolbar(state.tab);
  const c = raw(state.c); const tk = state.timeKnown; const U = c.unknownTime; const lg = SIGNS[c.lagna.sign];
  const moS = !tk && U ? U.moonSigns.map((m) => SIGNS[m.value]) : [SIGNS[c.bodies.Mo.sign]];
  const meta = tk ? `${lg.abbr} · ${moS[0].abbr}` : moS.map((m) => m.abbr).join('/');
  const title = `${c.input.name} — ${tk ? `${lg.iast} lagna, ` : 'birth time unknown, '}Moon in ${moS.map((m) => m.iast).join(' or ')} · ⌘3`;
  const tab = `<button class="tab" role="tab" aria-selected="true" title="${esc(title)}">${J.moonDisc(c, 16)}<span>${esc(c.input.name)}</span><span class="tab-meta num">${meta}</span>${tk ? '' : '<span class="tab-conf" title="Birth time unknown">unknown</span>'}<span class="tab-x" aria-hidden="true">${ico('x', 's12')}</span></button>`;
  const t = J.toolbar('c3'); const k = t.indexOf('<button class="tab-new"'); return t.slice(0, k) + tab + t.slice(k);
}
/** The identity row for a chart the workspace fixtures do not know (polar, unknown): the same markup as
    J.chartHeader, with what the engine withholds said in words (no vāra without a sunrise; no Lagna without a time). */
function stateIdRow(c) {
  const pl = c.input.place, dt = c.input.dateTime, off = J.OFF(c), w = J.wall(c.time.jdUt, off), tk = state.timeKnown, P = c.panchanga, U = c.unknownTime;
  const ind = new Set(c.indeterminate || []); const mo = c.bodies.Mo, lg = SIGNS[c.lagna.sign];
  const moNak = tk || !U ? `${sa(NAK[mo.nakshatra.index].iast)} ${num(mo.nakshatra.pada)}` : U.moonNakshatras.map((m) => sa(NAK[m.value].iast)).join(' or ');
  const moSign = !tk && U ? U.moonSigns.map((m) => sa(SIGNS[m.value].iast)).join(' or ') : '';
  const sub = tk ? `${deva(`${lg.deva} लग्न`)}Lagna ${sa(lg.iast)} ${num(J.dmIn(c.lagna.degInSign))}<span class="sep">·</span>Moon ${moNak}`
    : `<span class="conf-c">Lagna undetermined</span><span class="sep">·</span>Moon ${moSign}, ${moNak}`;
  const time = tk ? `<b>${num(`${J.p2(dt.hour)}:${J.p2(dt.minute)}:${J.p2(dt.second)} ${J.zabbr(c.time.zone)}`)}</b>` : '<b class="conf-c">time unknown</b>';
  const vara = P && P.vara && !ind.has('panchanga.vara') ? sa(J.VARA[P.vara.index][0]) : P && !P.vara ? `<span class="note">${ico('warn', 's12')}no sunrise this day</span>` : '';
  const chips = `${tk ? '' : `<span class="chip" title="Birth time unknown: the chart is computed for local noon as a working assumption (TIME_UNKNOWN)">${ico('clock', 's12')}<span>Time</span><b class="num conf-c">unknown</b></span>`}
        <span class="chip" title="Lahiri ayanāṃśa (true) at birth"><span>Lahiri</span><b class="num">${J.absDms(c.ayanamsa.trueDeg)}</b></span>
        <button class="chip profile" title="Calculation profile">${ico('sliders', 's12')}<b>${sa(J.PROFILE)}</b>${ico('chevd', 's12')}</button>`;
  return `<div class="idrow">
      <div class="id-name"><h1>${esc(c.input.name)}</h1><div class="sub">${sub}</div></div>
      <dl class="id-meta">
        <dt>Born</dt><dd>${J.WD3[w.wd]} ${num(J.fProse(w))}<span class="sep">·</span>${time}<span class="sep">·</span>${num(J.fOffset(off))}${vara ? `<span class="sep">·</span>${vara}` : ''}</dd>
        <dt>Place</dt><dd>${esc(pl.name)}, ${esc(pl.admin1)}, ${esc(pl.countryCode)}<span class="sep">·</span>${num(J.coord(pl.lat, pl.lon))}<span class="sep">·</span>${num(pl.elevation + ' m')}</dd></dl>
      <span class="grow"></span><div class="id-chips">${chips}</div></div>`;
}
/** D22: warnings of severity warning / error as a banner stack under the header, one per code (the engine's own
    message; repeats of a code in the title). Shown for the states that carry them (polar, unknown). */
function banners(c) {
  if (stateKey === 'ref' || stateKey === 'c2') return '';
  const by = new Map(); for (const w of c.warnings || []) { if (w.severity !== 'warning' && w.severity !== 'error') continue; if (!by.has(w.code)) by.set(w.code, []); by.get(w.code).push(w.message); }
  if (!by.size) return '';
  return `<div class="ic-banners" data-inst-ui aria-label="Warnings">${[...by].map(([code, ms]) => `<div class="callout ic-banner" role="note" data-code="${esc(code)}" title="${esc(ms.join('\n'))}">${ico('warn', 's14')}<span>${esc(ms[0])}${ms.length > 1 ? ` <span class="t3">(and ${ms.length - 1} more ${code} notes in the title)</span>` : ''}</span></div>`).join('')}</div>`;
}
/** The chart header: the workspace's own for the reference and the second chart; for polar and unknown, the identity
    row above and the D22 banners below. The view bar keeps the section tabs; its right side is the page's. */
function header(c, section, right) {
  c = raw(c); const ctx = { kind: 'overview', style: chartStyle() };
  let h = stateKey === 'ref' || stateKey === 'c2' ? J.chartHeader(c, section, ctx) : null;
  if (h === null) { const v = J.chartHeader(J.C2, section, ctx); const k = v.indexOf('<div class="viewbar">');
    h = `<section class="chead" aria-label="Chart header">${stateIdRow(c)}${v.slice(k).replace(/(aria-keyshortcuts="9"(?:(?!<\/button>)[\s\S])*?)<span class="t3 num">\d+<\/span>/, '$1')}`; }
  const i = h.indexOf('<div class="viewbar">'); const g = h.lastIndexOf('<span class="grow"></span>');
  if (i < 0 || g < i) return h; return h.slice(0, g) + '<span class="grow"></span>' + right + '</div>' + banners(c) + '</section>';
}
/** I5: the view instant has one control, the time bar. Kept for old callers; an instrument header never shows it. */
function instantChip() { return ''; }
/** The time bar. Unknown time: the Viṃśottarī chain is undetermined (S4: candidates, no tree until one is picked). */
function timebarHtml(c) {
  let h = J.timebar(c);
  if (!state.timeKnown && c.unknownTime) {
    const seeds = [...new Set((c.unknownTime.dashaCandidates || []).filter((d) => d.system === 'vimshottari').map((d) => d.seedLord))];
    h = h.replace(/<div class="chain"[\s\S]*?(?=<div class="tb-ribbon")/, `<div class="chain tb-unk" aria-label="Viṃśottarī: birth time unknown"><span class="conf-c">${ico('clock', 's12')}</span><span>${sa('Daśā')} seed <b>${seeds.join('</b> or <b>')}</b></span></div>`)
      .replace(/<div class="tb-ribbon" data-mount="lifeRibbon"([^>]*)><\/div>/, '<div class="tb-ribbon tb-unk"$1><span class="tb-note">The life ribbon waits for a seed: the birth time is unknown</span></div>')
      .replace(/<div class="tb-events" data-mount="changes24"([^>]*)><\/div>/, '<div class="tb-events tb-unk"$1></div>');
  }
  return h;
}
/** The cursor pill names the view instant: "Now" (the workspace's own pill) or "At <date time zone>". */
let pillNow = null;
function updatePill() {
  const el = document.querySelector('.timebar .cursor-pill'); if (!el) return; if (pillNow === null) pillNow = el.innerHTML;
  const jd = bus.state.instant; if (jd === 'now') { el.innerHTML = pillNow; el.classList.remove('at'); return; }
  const off = J.APP.now.offsetMinutes; el.classList.add('at');
  el.innerHTML = `<span class="nowdot"></span><b>At</b><span class="num">${J.fDate(jd, off)} ${J.fTime(jd, off)} ${J.zabbr(J.APP.now.zone)}</span><span class="t3">Now</span><kbd>N</kbd>`;
}
/** K.time: the page says how far a step goes (and within what range); the time bar's step buttons, ← / → (⇧ for
    the big step) and N (now) then move bus.instant. A page that never calls configure keeps the keys to itself. */
const time = { cfg: null };
time.configure = (o = {}) => { USE.timeConfigured = true; time.cfg = { step: 10 / 1440, bigStep: 1 / 24, min: -Infinity, max: Infinity, stepLabel: '10 min', bigLabel: '1 h', ...o }; labelNav(); return time; };
time.step = (dir, big) => { const g = time.cfg; if (!g) return; const jd = bus.instantJd(); bus.setInstant(Math.min(g.max, Math.max(g.min, jd + dir * (big ? g.bigStep : g.step))), 'time'); };
time.now = () => bus.setInstant('now', 'time');
function labelNav() { const g = time.cfg; if (!g) return; document.querySelectorAll('.timebar .tb-nav button').forEach((b, i) => { const t = `${i ? 'Step forward' : 'Step back'} ${g.stepLabel} (${i ? '→' : '←'}; ⇧ ${g.bigLabel})`; b.setAttribute('aria-label', t); b.title = t; }); }
/** K.stepper: an instrument's own event stepper, named for its event (I5: `Station [ ]`), never a second instant.
    o: {id, event, keys: ['[', ']'], onStep(dir)}. Buttons are 24 × 24 px. */
const STEPPERS = {};
function stepper(o) {
  USE.steppers++; STEPPERS[o.id] = o; const [k0, k1] = o.keys || ['[', ']'];
  return `<span class="ic-step" data-stepper="${esc(o.id)}" role="group" aria-label="${esc(o.event)}"><button data-dir="-1" aria-label="${esc(`Previous ${o.event}`)}" title="${esc(`Previous ${o.event} (${k0})`)}">${ico('arrowl', 's12')}</button><span class="lbl">${o.label || esc(o.event)}</span><button data-dir="1" aria-label="${esc(`Next ${o.event}`)}" title="${esc(`Next ${o.event} (${k1})`)}">${ico('arrowr', 's12')}</button>${kbds(k0, k1)}</span>`;
}
/** K.a11y (I6, T-A11Y): one list of lines per instrument is both the spoken list (an sr-only <ul> the drawing's
    aria-describedby names) and what Copy as text puts on the clipboard. Lines come from data, not from the drawing,
    so a collapsed instrument still copies. */
const A11Y = {};
function spokenHtml(id) { return `<ul class="sr-only" id="sl-${esc(id)}" data-spoken="${esc(id)}">${(A11Y[id] || []).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`; }
const a11y = {
  set(id, lines) { A11Y[id] = lines.map((l) => String(l).replace(/\s+/g, ' ').trim()).filter(Boolean); const host = document.querySelector(`[data-sr="${CSS.escape(id)}"]`); if (host) host.innerHTML = spokenHtml(id); },
  lines: (id) => (A11Y[id] || []).slice(),
  text: (id) => (A11Y[id] || []).join('\n'),
  spoken: (id) => { const ul = document.getElementById(`sl-${id}`); return ul ? [...ul.querySelectorAll('li')].map((li) => li.textContent).join('\n') : ''; },
  async copy(id) {
    const t = a11y.text(id); window.__verify.copied = { id, text: t };
    try { await navigator.clipboard.writeText(t); } catch (e) { /* no clipboard permission (file://, unfocused): __verify.copied records it */ }
    const b = document.querySelector(`[data-copy="${CSS.escape(id)}"]`); if (b) { b.innerHTML = ico('check', 's12'); b.title = 'Copied'; setTimeout(() => { b.innerHTML = ico('copy', 's12'); b.title = 'Copy as text'; }, 1200); }
    return t;
  },
};
/** I1: collapse persists per surface (the page's data-screen) in localStorage. */
const surface = () => document.body.dataset.screen || location.pathname.split('/').pop().replace(/\.html$/, '');
const colKey = (id) => `jyotish.inst.collapsed.${surface()}.${id}`;
function collapsedPref(id) { try { return localStorage.getItem(colKey(id)) === '1'; } catch (e) { return false; } }
const cardEl = (id) => document.querySelector(`.icard[data-inst="${CSS.escape(id)}"]`);
/** Whether an instrument is on screen: not collapsed and not the hidden side of a segment. Pages check it before
    drawing (a hidden body has no size). */
function cardOpen(id) { const cd = cardEl(id); if (!cd) return false; if (cd.classList.contains('ic-collapsed')) return false; const row = cd.closest('.irow.ic-solo'); return !row || row.dataset.solo === 'inst'; }
/** Instrument card: collapse, title (IAST + Devanagari), caption, the page's controls, Copy as text; a measured body;
    the rule line; the spoken list. o.minW: the card's designed width (I1; the row falls back to a segment below it). */
function card(o) {
  const col = collapsedPref(o.id); const nm = o.aria || o.title;
  return `<section class="icard${col ? ' ic-collapsed' : ''}" data-inst="${esc(o.id)}" aria-label="${esc(nm)}"${o.minW ? ` data-min-w="${o.minW}"` : ''}${o.style ? ` style="${o.style}"` : ''}>
    <div class="ic-h"><button class="ic-btn ic-col" data-collapse="${esc(o.id)}" aria-expanded="${!col}" aria-controls="icb-${esc(o.id)}" aria-label="${esc(`${col ? 'Expand' : 'Collapse'} ${nm}`)}" title="${col ? 'Expand' : 'Collapse'} (kept for this surface)">${ico(col ? 'chevr' : 'chevd', 's12')}</button><span class="ic-t">${sa(o.title)}${o.deva ? deva(o.deva) : ''}</span>${o.caption ? `<span class="h-note" data-role="caption">${o.caption}</span>` : ''}<span class="grow"></span><span class="ic-ctl">${o.controls || ''}</span><button class="ic-btn" data-copy="${esc(o.id)}" aria-label="${esc(`Copy ${nm} as text`)}" title="Copy as text">${ico('copy', 's12')}</button></div>
    <div class="ic-b" id="icb-${esc(o.id)}" data-mount="${esc(o.mount || o.id)}"></div>
    <div class="ic-rule" data-rule="${esc(o.id)}"></div><div class="ic-sr" data-sr="${esc(o.id)}">${spokenHtml(o.id)}</div></section>`;
}
function setCollapsed(id, col, root = document.getElementById('root')) {
  const cd = cardEl(id); if (!cd) return; const nm = cd.getAttribute('aria-label'); cd.classList.toggle('ic-collapsed', col);
  const b = cd.querySelector('[data-collapse]'); b.setAttribute('aria-expanded', String(!col)); b.setAttribute('aria-label', `${col ? 'Expand' : 'Collapse'} ${nm}`); b.title = `${col ? 'Expand' : 'Collapse'} (kept for this surface)`; b.innerHTML = ico(col ? 'chevr' : 'chevd', 's12');
  try { localStorage.setItem(colKey(id), col ? '1' : '0'); } catch (e) { /* storage refused: the choice lasts for the page */ }
  const V = window.__verify.instruments[id] || (window.__verify.instruments[id] = {}); V.collapsed = col;
  if (col) for (const el of cd.querySelectorAll('.ic-b, .ic-rule')) el.innerHTML = ''; // nothing stale stays in the DOM
  rows(root); settle(root, col ? [] : [...cd.querySelectorAll('[data-mount]')]);
}
/** I1 rows: an .irow whose children's designed widths (data-min-w on a child or inside it, plus the padding between)
    exceed its width shows one side at a time behind a segment, Traditional first; never a squeeze. */
function minOf(ch) {
  let m = +ch.dataset.minW || 0;
  for (const e of ch.querySelectorAll('[data-min-w]')) { let w = +e.dataset.minW; for (let a = e.parentElement; a && a !== ch.parentElement; a = a.parentElement) { const cs = getComputedStyle(a); w += parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth); } m = Math.max(m, w); }
  return m;
}
function rows(root) {
  for (const row of root.querySelectorAll('.irow')) {
    const kids = [...row.children].filter((k) => !k.classList.contains('ic-solobar')); const cards = kids.filter((k) => k.matches('.icard'));
    row.classList.toggle('ic-has-collapsed', cards.some((k) => k.classList.contains('ic-collapsed')));
    const open = kids.filter((k) => !k.classList.contains('ic-collapsed')); const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const need = open.reduce((s, k) => s + minOf(k), 0) + gap * Math.max(0, open.length - 1); const solo = open.length > 1 && cards.some((k) => !k.classList.contains('ic-collapsed')) && need > row.clientWidth + 0.5;
    row.dataset.need = Math.round(need);
    if (solo === row.classList.contains('ic-solo')) continue;
    row.classList.toggle('ic-solo', solo); const bar = row.querySelector(':scope > .ic-solobar');
    if (!solo) { if (bar) bar.remove(); delete row.dataset.solo; continue; }
    const t = cards.find((k) => !k.classList.contains('ic-collapsed')); const nm = t.querySelector('.ic-t').firstChild.textContent;
    row.dataset.solo = qs.get('bare') === '1' ? 'inst' : 'trad'; // a blind read shows the instrument
    row.insertAdjacentHTML('afterbegin', `<div class="ic-solobar" data-inst-ui>${J.seg('View', [['trad', 'Traditional'], ['inst', esc(nm)]], row.dataset.solo)}<span class="h-note">The instrument and its companion do not both fit at this width</span></div>`);
  }
}
function soloPick(row, v, root) {
  row.dataset.solo = v; row.querySelectorAll('.ic-solobar [role="radio"]').forEach((b, i) => b.setAttribute('aria-checked', String((i ? 'inst' : 'trad') === v)));
  settle(root, [...row.querySelectorAll(v === 'inst' ? '.icard [data-mount]' : ':scope > :not(.icard) [data-mount]')]);
}
/** After a layout change: mount what became visible, let the ResizeObservers re-draw the rest, then audit. */
function settle(root, els) { requestAnimationFrame(() => { els.forEach(runMount); requestAnimationFrame(() => { fitCaptions(root); auditPage(root); }); }); }
function hiddenMount(el) { const cd = el.closest('.icard'); if (cd && !cardOpen(cd.dataset.inst)) return true; const row = el.closest('.irow.ic-solo'); return !!(row && row.dataset.solo === 'inst' && !el.closest('.icard') && !el.closest('.ic-solobar')); }
/** T-PERF: first paint is timed by the kit, not by the page: firstPaintMs = pre (the page's top-level script, kit.js
    loaded → K.boot: precomputation counts) + build (the page HTML: shell, cards, companions, with layout; work a page
    does in its build function counts) + the instrument's first mount call with a forced style + layout after it, less
    the time spent in the kit's own audits (K.audit.instrument / eq, a test cost). Each part is in __verify.paint. */
const PAINT = (window.__verify.paint = { pre: null, build: null, mounts: {} });
function runMount(el) {
  const f = MOUNTS[el.dataset.mount]; if (!f || hiddenMount(el)) return; el.dataset.mw = Math.round(el.clientWidth); el.dataset.mh = Math.round(el.clientHeight);
  const cd = el.closest('.icard'); const id = cd && cd.dataset.inst; const cold = id && !(id in PAINT.mounts); const t0 = performance.now(); const a0 = AUDIT_MS;
  f(el); el.dataset.mw = Math.round(el.clientWidth); el.dataset.mh = Math.round(el.clientHeight); // the size it drew at: a mount whose content sets its height does not re-mount itself
  if (cold) { el.getBoundingClientRect(); const ms = Math.round((performance.now() - t0 - (AUDIT_MS - a0)) * 1000) / 1000; PAINT.mounts[id] = ms;
    const V = window.__verify.instruments[id] || (window.__verify.instruments[id] = {}); V.mountMs = ms; V.firstPaintMs = Math.round(((PAINT.pre || 0) + (PAINT.build || 0) + ms) * 1000) / 1000; }
}
function mountAll(root) {
  const els = [...root.querySelectorAll('[data-mount]')]; els.forEach(runMount);
  if (!window.ResizeObserver) return; let q = new Set();
  const ro = new ResizeObserver((ents) => { for (const e of ents) if (e.target.clientWidth > 0 && (Math.round(e.target.clientWidth) !== +e.target.dataset.mw || Math.round(e.target.clientHeight) !== +e.target.dataset.mh)) q.add(e.target);
    if (q.size) requestAnimationFrame(() => { const s = q; q = new Set(); s.forEach(runMount); }); });
  els.filter((el) => el.dataset.mount !== 'inspector').forEach((el) => ro.observe(el));
}
/** Keyboard focus on an instrument hit survives the re-draw that replaces its svg (selection, the view instant): the
    same target (by instrument and data-hit keys) is focused again, so a keyboard user never falls back to <body>. */
let lastHit = null;
function hitSel(h) {
  const sv = h.closest('svg.inst'); const hk = h.closest('[data-hit]');
  if (sv && hk) return `svg.inst[data-inst="${CSS.escape(sv.dataset.inst)}"] ${['hit', 'gid', 'h', 'path', 'key'].filter((a) => hk.dataset[a] !== undefined).map((a) => `[data-${a}="${CSS.escape(hk.dataset[a])}"]`).join('')}`;
  const m = h.closest('[data-mount]'); const al = h.getAttribute('aria-label'); // a companion's own target (the chart's bhāva polygons)
  return m && al ? `[data-mount="${CSS.escape(m.dataset.mount)}"] [aria-label="${CSS.escape(al)}"]` : null;
}
function restoreFocus() { if (!lastHit) return; const a = document.activeElement; if (a && a !== document.body && a.isConnected) return; const el = document.querySelector(lastHit); if (el) el.focus({ preventScroll: true }); }
/** Page-wide wiring the kit owns: collapse, Copy as text, steppers, the segment, the time bar, the pill. */
function wireKit(root) {
  root.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-collapse], [data-copy], [data-stepper] button[data-dir], .ic-solobar [role="radio"], .timebar .tb-nav button'); if (!t) return;
    if (t.dataset.collapse) setCollapsed(t.dataset.collapse, t.getAttribute('aria-expanded') === 'true', root);
    else if (t.dataset.copy) a11y.copy(t.dataset.copy);
    else if (t.dataset.dir) { const o = STEPPERS[t.closest('[data-stepper]').dataset.stepper]; if (o && o.onStep) o.onStep(+t.dataset.dir); }
    else if (t.closest('.ic-solobar')) { const row = t.closest('.irow'); soloPick(row, [...t.parentElement.children].indexOf(t) ? 'inst' : 'trad', root); }
    else if (t.closest('.tb-nav')) time.step([...t.parentElement.children].indexOf(t) ? 1 : -1, e.shiftKey);
  });
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return; const tg = e.target;
    if (tg.closest && tg.closest('input, textarea, select, [contenteditable], [role="slider"], [role="radiogroup"], [role="tablist"], [role="listbox"]')) return;
    // roving tabindex: inside an instrument drawing, ↑ / ↓ / Home / End (and ← / → when the page has no K.time) move
    // between its targets; Tab leaves the drawing (one Tab stop, T-A11Y). A page handler that takes a key first
    // calls preventDefault.
    const sv = tg.closest && tg.closest('svg.inst');
    if (sv && tg !== sv && tg.hasAttribute('tabindex') && !e.shiftKey) {
      const k = e.key; const fwd = k === 'ArrowDown' || (!time.cfg && k === 'ArrowRight'); const back = k === 'ArrowUp' || (!time.cfg && k === 'ArrowLeft');
      if (fwd || back || k === 'Home' || k === 'End') {
        const list = [...sv.querySelectorAll('[tabindex]')].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'); const i = list.indexOf(tg);
        if (list.length > 1 && i >= 0) { e.preventDefault(); roveTo(sv, list[k === 'Home' ? 0 : k === 'End' ? list.length - 1 : (i + (fwd ? 1 : -1) + list.length) % list.length]); return; }
      }
    }
    for (const o of Object.values(STEPPERS)) { const [k0, k1] = o.keys || ['[', ']']; if (e.key === k0 || e.key === k1) { if (!cardOpen(o.card || o.id)) continue; e.preventDefault(); o.onStep(e.key === k0 ? -1 : 1); return; } }
    if (!time.cfg) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); time.step(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey); }
    else if ((e.key === 'n' || e.key === 'N') && !e.shiftKey) time.now();
  });
  bus.on((type) => { if (type === 'instant') updatePill(); queueMicrotask(restoreFocus); requestAnimationFrame(restoreFocus); });
  root.addEventListener('focusin', (e) => { const t = e.target; lastHit = t && t.closest ? hitSel(t) : null;
    const sv = t && t.closest && t.closest('svg.inst'); if (sv && t !== sv && t.hasAttribute('tabindex')) roveTo(sv, t, false); });
  let pend = false; addEventListener('resize', () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; rows(root); fitCaptions(root); }); });
  labelNav();
}
/** Ruling 14 spellings in the Observatory's own HTML the kit embeds (components.js predates the ruling: it writes
    Viṃśottarī without the anusvāra and saṃkrānti with ṅ). HTML only (an SVG text is measured; its spelling is the
    page's or the Observatory's to fix). The page's own strings are never rewritten: the gate lints them as written.
    (The patterns are escapes so that the kit's own source passes the gate's spelling lint.) */
const IAST14 = [[/Vim\u015Bottar/g, 'Viṃśottar'], [/sa\u1E45kr\u0101nti/g, 'saṃkrānti'], [/Sa\u1E45kr\u0101nti/g, 'Saṃkrānti'], [/\u1E41/g, 'ṃ']];
const iast14 = (h) => IAST14.reduce((t, [a, b]) => t.replace(a, b), h);
function shell(o) {
  const c = raw(o.chart || state.c);
  return `<div class="app">${iast14(toolbar())}${iast14(header(c, o.section || 'Overview', '\u0000R\u0000')).replace('\u0000R\u0000', () => o.right || '')}
    <div class="main"><main class="canvas" aria-label="${esc(o.label || 'Instruments')}" style="--inset:17px">${o.canvas}</main><div class="ins-host" data-mount="inspector" style="display:contents"></div></div>${iast14(timebarHtml(c))}${iast14(J.statusbar(c))}</div>`;
}
async function fonts() {
  await Promise.all(['300 12px Inter', '400 12px Inter', '500 12px Inter', '600 12px Inter', '400 12px "Source Serif 4"', '500 12px "Source Serif 4"', '400 12px "Noto Sans Devanagari"', '500 12px "Noto Sans Devanagari"', '600 12px "Noto Sans Devanagari"']
    .map((f) => document.fonts.load(f, 'AaĀāśṣṅṇṭḍṛṃ°′″0123456789चंदशासूमंबुगुशुराकेलमेवृमिककसिकतुवृधमकुमी')));
  J.clearMetrics(); INK.clear();
}
/** boot(build, after, opts): fonts, the page HTML, I1 rows, every visible [data-mount], the kit's wiring, after(root),
    the page audits; data-ready = 1. opts.states: the states the page has data for (default ['ref']); any other
    ?chart= fails closed with a named error and an empty state (a gate failure). opts.instrumentView: the query that
    shows the instrument when the traditional view is the default (I1), e.g. { view: 'strata' }; the gate runs its whole
    plan on it as well, as its own loads. opts.gateModes: other modes the gate must load, each the full query of the
    mode (it does not inherit instrumentView), e.g. [{ mode: 'field' }, { mode: 'transit' }]; the full gate loads each
    at the reference chart, 1440 and 1280, both schemes, 2x, with every per-load check. */
function viewQuery(o, what) {
  const ok = o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length && Object.entries(o).every(([k, v]) => /^[\w-]+$/.test(k) && ['string', 'number', 'boolean'].includes(typeof v) && String(v) !== '');
  if (!ok) { err(`K.boot ${what}: ${JSON.stringify(o)} is not a query object ({ key: 'value', … }); the gate cannot load it`); return null; }
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)]));
}
async function boot(build, after, opts = {}) {
  PAINT.pre = Math.round((performance.now() - KIT_END) * 1000) / 1000; trapState();
  const states = opts.states || ['ref']; state.supported = states.slice(); const root = document.getElementById('root');
  const done = () => { window.__verify.readyMs = Math.round(performance.now() * 10) / 10; document.documentElement.dataset.ready = '1'; };
  const iv = opts.instrumentView ? viewQuery(opts.instrumentView, 'instrumentView') : null;
  if (opts.gateModes !== undefined && !Array.isArray(opts.gateModes)) err('K.boot gateModes: an array of query objects ([{ mode: \'field\' }, …])');
  const modes = (Array.isArray(opts.gateModes) ? opts.gateModes : []).map((m, i) => viewQuery(m, `gateModes[${i}]`)).filter(Boolean);
  window.__verify.state = { key: stateKey, query: stateQ, labels: LABELS, bare: qs.get('bare') === '1', style: chartStyle(), supported: states.slice(), instrumentView: iv, gateModes: modes };
  try {
    await fonts();
    if (!stateKey || !states.includes(stateKey)) {
      err(`state: ${surface()} has no data for ?chart=${stateQ} (${STATE_NOTE[stateKey] || 'not a state'}); it declares ${states.join(', ')} in K.boot`);
      const msg = `<div class="empty err" role="alert">${ico('x', 's14')}<span><b>No data for this state:</b> ${esc(STATE_NOTE[stateKey] || `?chart=${stateQ}`)}. This page declares ${esc(states.join(', '))}.</span></div>`;
      try { root.innerHTML = shell({ canvas: msg, label: 'Instruments' }); } catch (e) { root.innerHTML = msg; }
      done(); return;
    }
    const tb = performance.now(); root.innerHTML = build(); rows(root); root.getBoundingClientRect(); PAINT.build = Math.round((performance.now() - tb) * 1000) / 1000;
    mountAll(root); wireKit(root);
    if (after) after(root); fitCaptions(root); auditPage(root);
    const meta = state.meta; window.__verify.dataOk = !!(meta && meta.ok); if (!window.__verify.dataOk) err(`data: ${stateKey === 'ref' ? 'INST.meta' : `state ${stateKey}`} missing or a gen.py cross-check failed (run tools/gen.py)`);
    done();
  } catch (e) { err(String((e && e.stack) || e)); done(); }
}
K.shell = shell; K.header = header; K.instantChip = instantChip; K.card = card; K.MOUNTS = MOUNTS; K.mountAll = mountAll; K.fonts = fonts; K.boot = boot;
card.open = cardOpen; card.collapse = setCollapsed; K.layout = { rows, minOf, soloPick };
K.time = time; K.stepper = stepper; K.a11y = a11y; K.toolbar = toolbar; K.timebar = timebarHtml;
K.util = { r1, r3, mod360, sdiff, grow, clipT, pieces, qs, err };
const KIT_END = performance.now();
})();
