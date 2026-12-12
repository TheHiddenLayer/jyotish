/* =============================================================================================
   06 Sandhi Ladder (T1-06, INSTRUMENTS.md): within the birth time's tolerance, which facts of the chart could change,
   at which clock times, and for how long each recorded value holds. An Overview state: the three slots (D1, D9 and the
   varga whose Lagna flip is nearest t₀) stay on top and draw at the trial time while the probe is off t₀; the
   planet-table area is the ladder card. F4 on elapsed time: x = x₀ + P·(ms + W)/(2W) over [−W, +W].
   Data: K.state.page('sandhi') (tools/gen_06-sandhi-ladder.py, per state: the oracle's sensitivity windows (request
   BT1 emulated), the birthplace clock readings and their §1.4.7 labels (BT5), the Viṃśottarī seed sensitivity, the
   trial charts at every probe stop and their derived facts, and su: the SensitivityResult at the intake's U, checked
   against the engine). The page maps engine values to geometry and words; it computes no astrology and no clock label.
   States (SCOPE I7): the reference chart, the second chart (U 0: its time is recorded exact), a polar birthplace (no
   Lagna facts beyond the polar limit, no vāra without a sunrise: each row says so) and the unknown birth time (no
   SensitivityResult: the birth's civil day from the engine's unknownTime, unknownPage below).
   ============================================================================================= */
(function () {
'use strict';
const { J, K, INST } = window;
const ST = K.state;
if (ST.key === 'unknown') { unknownPage(); return; }
const c0 = ST.c; const D = ST.page('sandhi');
const { esc, sa, deva, SIGNS, NAK, VARA, VARGA, SHODASHA, PLANETS } = J;
const KL = K.label; const LANG = KL.lang; // ?labels=hi: drawn names in Devanagari (display.labels.script), lang sa-Deva
const { r3, qs, err } = K.util;
const ID = 'sandhi'; const MIN = 60000; const MINUS = '−';
/** The chart style the slots and the inspector's compact chart draw in: ?style= (the kit's frame setting, T-DIR) at
    load, then the view bar's Chart style control (the Overview's own, DESIGN §5). */
let STYLE = K.frame.chartStyle();
/** The planet table's density (the view bar's Density control, the Overview's): the table is back when the card is
    collapsed. */
let DENSITY = 'prac';
/** The Overview's view bar right side (DESIGN §5: style segmented · Lens · density segmented), in this state as on the
    Overview, then the collapsed card's holder. Lens is the Observatory's own control, unwired there and here. */
function viewbarRight(style, density) { // (a declaration: the unknown birth time's page uses it before this file's constants exist)
  return `${window.J.seg('Chart style', [['north', 'North', 'north'], ['south', 'South', 'south'], ['east', 'East', 'east']], style)}<span class="vdiv"></span>`
    + `<button class="ctl" title="Lens (L)"><span class="lbl">Lens</span>None<kbd>L</kbd></button><span class="vdiv"></span>${window.J.seg('Density', [['prac', 'Practitioner'], ['res', 'Research']], density)}`
    + '<span class="sl-vb"></span>';
}
/** The gate's own extra loads (K.boot gateModes: the full gate loads each at 1440 and 1280, both schemes, 2x, with every
    per-load check), for states its plain loads never reach: beyond the polar limit with two pins and the probe on one
    (the pin tags' rows: no key line there); the reference chart with pins and the probe on one (a tag's second place
    while the readout covers its first); the probe at +24:00, whose trial captions come within 0.1 px of their slot
    header's box at 1280 (fitSlotHeads measures fractionally). A declaration, so the unknown birth time's page declares
    the same set. */
function gateModes() { return [{ chart: 'polar', pins: '-360000,150000', probe: '-360000' }, { pins: '-360000,150000', probe: '150000' }, { probe: '1440000' }]; }
/** The fold cue of a scrolling body (both states' ladders): how many rows are under the fold and, where the key column
    (maxW) holds it, the groups they are in: “↓ 3 more rows: Moon, Day”, else “↓ 3 more rows”. measure(runs) → px. A
    declaration, so the unknown birth time's page uses it before this file's constants exist. */
function foldCue(groups, maxW, measure) {
  const n = groups.length; const head = `↓ ${n} more ${n === 1 ? 'row' : 'rows'}`; const F = '500 10px Inter';
  const full = [[`${head}: ${[...new Set(groups)].join(', ')}`, F]]; return measure(full) <= maxW ? full : [[head, F]];
}
/** A view-bar radiogroup: one tab stop, ← → / Home / End move and pick, a click picks (pick(i) applies it). */
function wireRadios(rg, pick) {
  if (!rg) return; const bs = [...rg.querySelectorAll('button')]; const sync = () => { const i = bs.findIndex((b) => b.getAttribute('aria-checked') === 'true'); bs.forEach((b, j) => { b.tabIndex = j === i ? 0 : -1; }); };
  const set = (i) => { bs.forEach((b, j) => b.setAttribute('aria-checked', String(j === i))); sync(); pick(i); };
  sync(); rg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && bs.includes(b)) set(bs.indexOf(b)); });
  rg.addEventListener('keydown', (e) => { const i = bs.findIndex((b) => b.getAttribute('aria-checked') === 'true'); let j = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(bs.length - 1, i + 1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, i - 1); else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = bs.length - 1;
    if (j === null) return; e.preventDefault(); if (j !== i) set(j); bs[j].focus(); });
}
/** ?bare=1, a blind read: the instrument alone (its captions, key line and the bracket's sentence are not drawn). */
const BARE = qs.get('bare') === '1';
/** The slot charts (the kit's companion-chart mounts, drawn here at the trial time). */
const SLOT_SEL = '.slots [data-mount="companionChart"]';
const p2 = (n) => (n < 10 ? '0' + n : String(n));
const REF = D.ref; const ZONE = J.zabbr(c0.time.zone);
const jdAt = (ms) => REF.jdUt + ms / 86400000;
const STOPS = D.stops.ms; const PT = D.stops.points;

/* Probe stops: a 10 s lattice over ±120 min, a 2 s lattice over ±5 min, and every flip (the trial chart exists at each). */
function stopIndex(ms) { let lo = 0, hi = STOPS.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (STOPS[m] === ms) return m; if (STOPS[m] < ms) lo = m + 1; else hi = m - 1; } return -1; }
function nearestStop(ms, lo = -Infinity, hi = Infinity) {
  let a = 0, b = STOPS.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (STOPS[m] <= ms) a = m; else b = m; }
  let i = Math.abs(STOPS[a] - ms) <= Math.abs(STOPS[b] - ms) ? a : b;
  while (i > 0 && STOPS[i] > hi) i--; while (i < STOPS.length - 1 && STOPS[i] < lo) i++; return STOPS[i];
}

/* ---------------------------------------------------------------------------------------------
   Time text: two engine rules, each where the engine uses it.
   - A clock time is an edge's astro-core §1.4.7 label: the birthplace second the instant falls in (floor(wall / 1000)).
     The generator emits it for every edge (prevLabel, nextLabel, changes[].label), tick and probe stop; the page only
     picks and formats it (D24). The spec's own example for this chart reads “D9 changes 04:40:14 / 04:54:33”.
   - An offset from t₀ is the §1.4.8 margin: the whole seconds of |ms|, truncated toward t₀, signed (“−6:01” = 6 min
     1 s before, the engine's warning text). So an edge at 04:45:58.731 reads 04:45:58 on the clock and −6:01 as an
     offset; the rule line states both rules.
   A span is written in one form, each edge by its label: “from 04:40:14 to 04:54:33” (“until …” / “from …” when the
   other edge lies beyond what is listed); the value holds on [start, end). A day other than the birth's is a trailing
   superscript on the time it belongs to (“03:14:27⁺¹ ᵈ”). A duration is the exact span floored to the second, like
   the labels (“14m 18s”); its exact value to 0.1 s, and each edge's instant to 0.1 s, are in the titles (the clock
   floors and the offset truncates toward t₀, so before t₀ they can differ by a second).
   --------------------------------------------------------------------------------------------- */
const mSec = (ms) => (ms < 0 ? -Math.floor(-ms / 1000) : Math.floor(ms / 1000));
function fOff(s) { const a = Math.abs(s); const h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), x = a % 60; return `${s < 0 ? MINUS : '+'}${h ? `${h}:${p2(m)}` : m}:${p2(x)}`; }
const off = (ms) => fOff(mSec(ms));
/** The unit note for offsets written by off(): h:min:s once any of them reaches an hour (“−4:08:03”), else min:s. */
const OFFU = (...ms) => (ms.some((m) => Math.abs(mSec(m)) >= 3600) ? 'h:min:s' : 'min:s');
function spokenOff(s) {
  const a = Math.abs(s); const h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), x = a % 60;
  const parts = [h && `${h} hour${h > 1 ? 's' : ''}`, m && `${m} minute${m > 1 ? 's' : ''}`, (x || (!h && !m)) && `${x} second${x === 1 ? '' : 's'}`].filter(Boolean);
  return `${s < 0 ? 'minus' : 'plus'} ${parts.join(' ')}`;
}
const dayTxt = (d) => (d ? ` (${d > 0 ? '+' : MINUS}${Math.abs(d)} d)` : '');
const T0LAB = REF.birthLabel, T0HM = REF.birthHm;
const stopLab = (ms) => { const i = stopIndex(ms); if (i < 0) { err(`sandhi: ${ms} ms is not a probe stop (no clock label)`); return '—'; } return D.stops.labels[i]; };
function fDur(ms) { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${p2(m)}m` : `${m}m ${p2(s % 60)}s`; }
/** Exact forms for titles: a duration or an offset to 0.1 s (truncated), a clock reading to 0.1 s (floored). */
function fTenths(ms) { const t = Math.floor(Math.abs(ms) / 100); const s = Math.floor(t / 10); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h ? `${h} h ` : ''}${h || m ? `${m} min ` : ''}${s % 60}.${t % 10} s`; }
const exactOff = (ms) => (ms === 0 ? 'at t₀' : `${fTenths(ms)} ${ms < 0 ? 'before' : 'after'} t₀`);
const exactClock = (label, wallMs) => `${label}.${Math.floor((((wallMs % 1000) + 1000) % 1000) / 100)}`;
/** “D45 Lagna changes at 04:51:42.0 IST, 17.9 s before t₀; the clock names the second the change falls in (04:51:42), the
    offset truncates toward t₀ (−0:17)” — the reconciliation of the two rules, one hover from the numbers. */
const edgeExact = (who, ms, label, wallMs, day) => `${who} changes at ${exactClock(label, wallMs)}${dayTxt(day)} ${ZONE}, ${exactOff(ms)}; the clock names the second the change falls in (${label}), the offset truncates toward t₀ (${off(ms)}), ${OFFU(ms)}`;
const wTxt = (w) => (w >= 120 ? `±${w / 60} h` : `±${w} min`);
const wSeg = (w) => (w >= 120 ? `±${w / 60}h` : `±${w}m`);
const wShown = (w) => (w >= 120 - 1e-6 ? `±${Math.round((w / 60) * 10) / 10} h` : `±${Math.round(w)} min`); // the drawn half-width, also mid-SHIFT (§1.2)

/* ---------------------------------------------------------------------------------------------
   Inputs. U comes from the chart's SensitivityResult (D.su, uncertaintySec), the one the intake's time confidence asks
   for (the tab's: c1 “±15m”, c2 “exact” = 0); a chart with no intake value (the polar tab) takes the engine's own
   (ChartResult.sensitivity, U from settings). The two must agree (a rule-line check). The variants in force are named
   from the chart's settings.
   --------------------------------------------------------------------------------------------- */
const CONF = J.APP.library.timeConfidence[ST.tab]; const mU = /^±(\d+)m$/.exec(CONF || '');
const U_INTAKE = CONF === 'exact' ? 0 : mU ? +mU[1] : null; const ENG_SU = c0.sensitivity || null;
const SU = D.su || null;
if (!SU) err('sandhi: no SensitivityResult (D.su) for this chart');
const U_MS = SU ? SU.uncertaintySec * 1000 : 0; const U_MIN = U_MS / MIN;
/** U on the face: “±15 min”, or “0” with the reason (the time is recorded exact). */
const UT = U_MIN ? `±${U_MIN} min` : '0', UTS = U_MIN ? `±${U_MIN} min` : '0 (recorded exact)';
const SUF = {}; if (SU) for (const f of SU.facts) SUF[f.fact === 'lagna' ? f.varga : f.fact] = f;
/** Beyond the polar limit the engine lists no Lagna facts (AC §1.4.4); with no sunrise, no vāra (SUNRISE_POLAR). */
const LAGNA_OK = !!SU && SU.lagnaComputed !== false;
const WARN = (code, re) => ((c0.warnings || []).find((w) => w.code === code && (!re || re.test(w.message))) || {}).message || '';
const W_LAGNA = WARN('SENSITIVITY_LAGNA_POLAR'), W_SUN = WARN('SUNRISE_POLAR', /vāra/);
const SET = c0.settings;
const SUNRISE = ({ hinduGeometric: ['Hindu geometric', 'the Sun’s disc centre on the horizon, no refraction, geocentric, ecliptic latitude ignored (SE_BIT_HINDU_RISING, astro-core §6.1)'] })[SET.core.sunrise.definition] || [SET.core.sunrise.definition, ''];
const AYAN = `${SET.core.ayanamsa.mode === 'LAHIRI' ? 'Lahiri' : SET.core.ayanamsa.mode} · ${SET.core.ayanamsa.display}`;
const D60_FROM = SET.vargas.d60.countFrom;
const DS = SET.dasha.dasha; // the Viṃśottarī variant the seed sensitivity depends on (dashas §1.8)
const BALANCE = ({ longitude: 'the Moon’s remaining longitude in its nakṣatra' })[DS.balanceMethod] || DS.balanceMethod;

const WINS = Object.keys(D.windows).map(Number).sort((a, b) => a - b);
const W_DEFAULT = U_MIN === 0 ? WINS[0] : WINS.find((w) => w > U_MIN) ?? WINS[WINS.length - 1]; // the smallest W > U (±5 when U = 0)
const FAULT = qs.get('fault');
const FACTS = {};
for (const w of WINS) { FACTS[w] = {}; for (const f of D.windows[w].facts) FACTS[w][f.fact === 'lagna' ? f.varga : f.fact] = f; }
const VARA_OK = !!FACTS[WINS[0]].vara;
if (FAULT === 'tile') for (const w of WINS) { const f = FACTS[w].D9; if (f && f.changes && f.changes.length > 1) { const cs = f.changes.map((x) => ({ ...x })); cs[1].from = (cs[1].from + 1) % 12; FACTS[w].D9 = { ...f, changes: cs }; } }

/* Rows (T1-06 table): LAGNA D1 · D9 · D10 (all 16 when expanded), MOON rāśi · nakṣatra · pāda (chart basis), DAY vāra.
   focus: the chart focus a row lights in the slots (a Lagna row: house 1 of its own varga's slot only; the Moon). */
const MOON = { kind: 'graha', id: 'Mo' }; const LAGNA = { kind: 'house', h: 1 };
/* A row the engine does not list says why in its lane (msg), never a guess: beyond the polar limit one Lagna row
   carries the engine's SENSITIVITY_LAGNA_POLAR; with no sunrise the vāra row its SUNRISE_POLAR. */
const LAGNA_ROWS = SHODASHA.map((k) => ({ id: k, group: 'lagna', key: k, name: VARGA[k][0], nameHi: VARGA[k][1], focus: LAGNA, spoken: `${k} Lagna` }));
const ROWS = [
  /* beyond the polar limit the engine lists no Lagna flips (its SENSITIVITY_LAGNA_POLAR); the slot charts still draw
     each trial chart's own Lagna (the oracle's per stop), so the row says what is not listed, not that nothing is computed */
  ...LAGNA_OK ? LAGNA_ROWS : [{ id: 'lagna', group: 'lagna', key: 'Lagna', name: '', focus: LAGNA, spoken: 'Lagna', msg: 'Lagna flips are not listed beyond the polar limit: the Lagna can move backwards or jump', why: W_LAGNA }],
  { id: 'moonSign', group: 'moon', key: 'Rāśi', focus: MOON, spoken: 'Moon rāśi' },
  { id: 'moonNakshatra', group: 'moon', key: 'Nakṣatra', focus: MOON, spoken: 'Moon nakṣatra' },
  { id: 'moonPada', group: 'moon', key: 'Pāda', focus: MOON, spoken: 'Moon pāda' },
  { id: 'vara', group: 'day', key: 'Vāra', focus: null, spoken: 'Vāra', ...VARA_OK ? {} : { msg: 'no sunrise this day at this place: no vāra', why: W_SUN } },
];
const ROW = Object.fromEntries(ROWS.map((r) => [r.id, r]));
/** The slot vargas' own Lagna rows (a hidden row of the 16, or, beyond the polar limit, a trial-chart-only fact). */
const SLOT_ROW = Object.fromEntries(LAGNA_ROWS.map((r) => [r.id, ROW[r.id] || { ...r, slotOnly: true }]));
const COLLAPSED = LAGNA_OK ? ['D1', 'D9', 'D10'] : ['lagna'];
const GROUP = { lagna: 'Lagna', moon: 'Moon', day: 'Day' };
const rowName = (r) => (r.msg && r.group === 'lagna' ? 'Lagna' : r.group === 'lagna' ? `${r.key} ${r.name} Lagna` : r.group === 'moon' ? `Moon ${r.key.toLowerCase()}` : 'Vāra');
const rowShort = (r) => (r.group === 'lagna' && !r.msg ? `${r.key} Lagna` : rowName(r));
/** A fact on screen by id: a ladder row, or a slot varga's own Lagna (beyond the polar limit D1 and D9 are slot-only). */
const rowOf = (id) => ROW[id] || SLOT_ROW[id] || null;
const BASIS = `the chart basis: the chart's own Moon (bodies.Mo under the chart's ayanāṃśa ${AYAN}), not the calendar basis`;
function rowTitle(r) {
  if (r.msg) return `${rowName(r)}: ${r.msg}${r.why ? ` (engine: ${r.why})` : ''}`;
  if (r.group === 'lagna') { const m = c0.vargas.charts[r.key] ? c0.vargas.charts[r.key].method : 'parashara';
    return `${r.key} ${r.name} Lagna: ${VARGA[r.key][2]} (${J.METHOD[m] || m}${r.key === 'D60' ? `; parts counted from the sign, vargas.d60.countFrom = ${D60_FROM}` : ''}); ayanāṃśa ${AYAN}`; }
  if (r.group === 'moon') return `${rowName(r)} in ${BASIS}`;
  return `Vāra: the weekday that began at the preceding sunrise; sunrise ${SUNRISE[0]} (${SUNRISE[1]}; core.sunrise.definition = ${SET.core.sunrise.definition}) · astro-core §1.4.5, §6.4.3`;
}

/* Value names. A label ladder per DESIGN §4.7.7: the full name, then the short form (never an ellipsis); a segment
   too narrow for its shortest form is fill only and named in its title and the inspector (§1.3 A1, third rung). */
const NAK_S = K.ring.NAK_SHORT_IAST;
const HI = KL.hi ? 1 : 0; const VARA_HI = KL.hi && INST.labels ? INST.labels.vara : null;
function names(r, v) {
  if (v === null || v === undefined) return { full: 'none', ladder: [['none', 0]] };
  if (r.group === 'lagna' || r.id === 'moonSign') return { full: SIGNS[v].iast, ladder: [[KL.signName(v), 1], [KL.sign(v), HI]] };
  if (r.id === 'moonNakshatra') return { full: NAK[v].iast, ladder: [[KL.nakName(v), 1], [HI ? KL.nak(v) : NAK_S[v], 1]] };
  if (r.id === 'moonPada') { const n = Math.floor(v / 4), p = (v % 4) + 1; return { full: `${NAK[n].iast} pāda ${p}`, ladder: [[`${KL.nakName(n)} ${p}`, 1], [`${HI ? KL.nak(n) : NAK_S[n]} ${p}`, 1], [String(p), 0]] }; }
  const t = VARA[v][0]; if (VARA_HI) return { full: t, ladder: [[VARA_HI[v].deva, 1]] };
  return { full: t, ladder: t.length > 5 ? [[t, 1], [`${t.slice(0, 3)}.`, 1]] : [[t, 1]] };
}

/* ---------------------------------------------------------------------------------------------
   State and query (?w ?probe ?expand ?focus ?pins ?to ?frame ?fault)
   --------------------------------------------------------------------------------------------- */
const st = { w: W_DEFAULT, wDisp: W_DEFAULT, ms: 0, expanded: qs.get('expand') === '1', pins: [], S: null, g: null, view: null, parts: null,
  kbd: {}, kbdFocus: null, hover: null, raf: 0, settle: 0, cut: false, dragging: false, barI: 0, optId: null, announced: null, rungs: new Map(),
  shiftLog: null, legendIn: 'slots', lastRo: null };
{ const w = +qs.get('w'); if (WINS.includes(w)) { st.w = w; st.wDisp = w; } }
const shownRows = () => ROWS.filter((r) => r.group !== 'lagna' || st.expanded || COLLAPSED.includes(r.id));
/** The slot vargas whose Lagna is not a ladder row (collapsed: the slot-3 varga; beyond the polar limit D1 and D9, from
    the trial charts only): shown as charts, so they are facts on screen. The Candra lagna is the Moon's rāśi row. */
const slotOnly = () => { const sr = shownRows(); return D.slots.filter((k) => SLOT_ROW[k]).map((k) => SLOT_ROW[k]).filter((r) => !sr.includes(r)); };
/** The preset window covering a half-width wd (ticks, flips for [ / ]). */
const reqWin = (wd) => WINS.find((w) => w >= wd - 1e-9) ?? WINS[WINS.length - 1];
const factOf = (r, w) => (!r.msg && FACTS[w] && FACTS[w][r.id]) || null;
/** The window whose facts draw row r at half-width wd: the smallest preset ≥ wd that lists the row's changes; else the
    widest preset that does (its segments fill ±that window; beyond it the lane reads “not listed”), so a row never
    changes kind mid-SHIFT. null when no window lists it. */
function rowWin(r, wd) { let best = null; for (const w of WINS) { const f = factOf(r, w); if (!f || f.changes === null) continue; if (w >= wd - 1e-9) return w; best = w; } return best; }
/** The widest preset (beyond w) whose facts for r are null: the engine cap the “not listed” note names. */
const nullWin = (r, w) => WINS.find((x) => x > w && factOf(r, x) && factOf(r, x).changes === null) ?? null;
const inWinMs = (ms, w) => ms >= -w * MIN && ms <= w * MIN;
const clampStop = (ms, w) => nearestStop(Math.max(-w * MIN, Math.min(w * MIN, ms)), -w * MIN, w * MIN);
{ const p = qs.get('probe'); if (p !== null && isFinite(+p)) st.ms = stopIndex(+p) >= 0 ? +p : nearestStop(+p); }
{ const p = qs.get('pins'); if (p) st.pins = p.split(',').map(Number).filter((ms) => isFinite(ms) && ms !== 0 && stopIndex(ms) >= 0).slice(0, 3); }
{ const f = qs.get('focus'); if (f && ROW[f]) K.bus.state.focus = { kind: 'fact', key: f }; }
K.bus.state.U = U_MS / 1000;

/* ---------------------------------------------------------------------------------------------
   Segments: constant values between the engine's flip instants, half-open [a, b), tiling a window [−W, W). la / lb are
   the §1.4.7 labels of the edges that are flips (null at the window's own edges).
   --------------------------------------------------------------------------------------------- */
const segCache = new Map();
function segsOf(f, w) {
  if (!f || f.changes === null) return null; let byW = segCache.get(f); if (!byW) segCache.set(f, (byW = {})); if (byW[w]) return byW[w];
  const lo = -w * MIN, hi = w * MIN; const cs = f.changes; let v = cs.length ? cs[0].from : f.value; let k = 0;
  while (k < cs.length && cs[k].atMs <= lo) { v = cs[k].to; k++; }
  const out = []; let a = lo, la = null;
  for (; k < cs.length && cs[k].atMs < hi; k++) { out.push({ a, b: cs[k].atMs, v, la, lb: cs[k].label }); a = cs[k].atMs; la = cs[k].label; v = cs[k].to; }
  out.push({ a, b: hi, v, la, lb: null });
  out.forEach((s, i) => { s.i = i; s.rec = s.a <= 0 && 0 < s.b; });
  return (byW[w] = out);
}
/** The span a segment's value holds: its own edges, or for the recorded value the engine's prevMs / nextMs (the
    stability window) with their labels; an end at the window's edge is unknown from this window. */
function segSpan(f, s, w) {
  const lo = -w * MIN, hi = w * MIN; const o = { a: s.a, b: s.b, la: s.la, lb: s.lb, da: 0, db: 0, ka: s.a > lo, kb: s.b < hi };
  if (s.rec && f.prevMs !== null) Object.assign(o, { a: f.prevMs, la: f.prevLabel, da: f.prevDay, ka: true });
  if (s.rec && f.nextMs !== null) Object.assign(o, { b: f.nextMs, lb: f.nextLabel, db: f.nextDay, kb: true });
  return o;
}
const spanText = (o) => (!o ? 'span not listed' : o.ka && o.kb ? `from ${o.la}${dayTxt(o.da)} to ${o.lb}${dayTxt(o.db)}` : o.kb ? `until ${o.lb}${dayTxt(o.db)}` : o.ka ? `from ${o.la}${dayTxt(o.da)}` : 'throughout the window');
const spanSpoken = (o) => (!o ? 'its span is not listed' : spanText(o));
const daySup = (d) => (d ? `\u00a0<span class="sl-day">${d > 0 ? '+' : MINUS}${Math.abs(d)} d</span>` : ''); // a small raised day note bound to its clock (no break): “03:14:27 +1 d”
const spanHtml = (o) => (!o ? 'span not listed' : o.ka && o.kb ? `from ${o.la}${daySup(o.da)} to ${o.lb}${daySup(o.db)}` : o.kb ? `until ${o.lb}${daySup(o.db)}` : o.ka ? `from ${o.la}${daySup(o.da)}` : 'throughout the window');
/** The value row r holds at ms: from the widest window that lists the row's changes and contains ms (closed at +W: a
    window lists the changes in (−W, W]); else, for a slot varga's Lagna or the Moon's sign, the trial chart's own sign
    at that stop (the oracle's positions, no span). null only when nothing on the page determines it. */
function holdOf(r, ms) {
  let w = null; for (const k of WINS) { const f = factOf(r, k); if (f && f.changes !== null && inWinMs(ms, k)) w = k; }
  if (w !== null) { const f = factOf(r, w); const sg = segsOf(f, w);
    const atW = ms === w * MIN ? f.changes.find((c) => c.atMs === ms) : null;
    if (atW) return { v: atW.to, span: { a: ms, la: atW.label, da: 0, ka: true, kb: false }, w, rec: false };
    const s = sg.find((x) => x.a <= ms && ms < x.b) || sg[sg.length - 1]; return { v: s.v, span: segSpan(f, s, w), w, rec: s.rec }; }
  const i = stopIndex(ms); if (i < 0) return null;
  const src = i === stopIndex(0) ? 'recorded' : 'trial'; // the chart the value is read from (at t₀ the trial chart is the recorded one)
  if (r.group === 'lagna' && D.slots.includes(r.id) && PT.As[r.id]) return { v: PT.As[r.id].s[i], span: null, w: null, rec: false, trial: true, src };
  if (r.id === 'moonSign') return { v: PT.Mo.D1.s[i], span: null, w: null, rec: false, trial: true, src };
  return null;
}
const unknownTxt = (r) => { if (r.msg) return r.msg; const w = rowWin(r, WINS[WINS.length - 1]); const n = w === null ? WINS[0] : nullWin(r, w); return `not listed here${n ? ` (more than ${D.cap} flips in ${wTxt(n)})` : ''}`; };
/** One row's values in window w (or the widest listed one), as the inspector lists them and the screen-reader list speaks them. */
function rowItems(r, w = st.w) {
  const wr = rowWin(r, w); if (wr === null) return null; const f = factOf(r, wr); const all = segsOf(f, wr); const wl = Math.min(w, wr) * MIN;
  const items = all.filter((s) => s.b > -wl && s.a < wl).map((s) => { const o = segSpan(f, s, wr);
    return { full: names(r, s.v).full, span: spanText(o), spanH: spanHtml(o), spoken: spanSpoken(o), dur: o.ka && o.kb ? fDur(o.b - o.a) : '', durX: o.ka && o.kb ? fTenths(o.b - o.a) : '', rec: s.rec, at: s.a <= st.ms && st.ms < s.b }; });
  return { items, w: Math.min(w, wr), short: wr < w, nul: wr < w ? nullWin(r, wr) : null };
}
const srItem = (it) => `${it.full}, ${it.spoken}${it.rec ? ', as recorded' : ''}`;
/** Flip instants the probe visits with [ and ]: every shown row's, and the Lagna flips of the slot vargas, over the
    listed span of each (a window lists the changes in (−W, +W], so a flip at +W itself is visited; a row listed only
    to a narrower window, “not listed” beyond it, offers no flips there: none is drawn). */
function flipsOf(w) {
  const lo = -w * MIN, hi = w * MIN; const out = new Set();
  for (const r of [...shownRows(), ...slotOnly()]) { const wr = rowWin(r, w); if (wr === null) continue; const f = factOf(r, wr); const l = Math.min(w, wr) * MIN;
    for (const ch of f.changes) if (ch.atMs > Math.max(lo, -l) && ch.atMs <= Math.min(hi, l)) out.add(ch.atMs); }
  return [...out].sort((a, b) => a - b);
}
/** Does a fact of row r change exactly at ms (any listed window)? */
/** Whether row r changes at ms: from any window that lists it, or, for a slot varga's Lagna, from the oracle's per-stop
    flags (the sign 1 ms before differs), which also cover the stops beyond the window that lists the row. */
const SLOT_FLIPS = Object.fromEntries(D.slots.map((k) => [k, new Set((D.stops.slotFlips || {})[k] || [])]));
const flipsAt = (r, ms) => WINS.some((w) => { const f = factOf(r, w); return !!(f && f.changes && f.changes.some((c) => c.atMs === ms)); })
  || (r.group === 'lagna' && D.slots.includes(r.id) && !!SLOT_FLIPS[r.id] && SLOT_FLIPS[r.id].has(stopIndex(ms)));
/** No listed flip in any window, collapsed or with all 16 Lagnas (beyond the polar limit no Lagna flip is listed and
    the Moon rows may hold through ±2 h): the Flip stepper says so and is aria-disabled, never a control that does
    nothing while looking live. */
const NO_FLIPS = (() => { const e0 = st.expanded; try { return [false, true].every((ex) => { st.expanded = ex; return WINS.every((w) => !flipsOf(w).length); }); } finally { st.expanded = e0; } })();
/** A fact with a stability window for the bracket: a row (the engine's prevMs / nextMs) or a point the slot charts
    draw (a graha's sign in a slot varga, the generator's §1.4.3 edges). who: its name on the face (“D45”, “D9 Mo”);
    long: in titles. */
const rowFact = (r) => ({ id: r.id, who: r.group === 'lagna' ? r.key : r.id === 'moonSign' ? 'Moon rāśi' : r.id === 'vara' ? 'vāra' : r.key.toLowerCase(), long: rowShort(r), f: factOf(r, WINS[0]) });
const SLOTN = (k) => (k === 'Chandra' ? ['Candra lagna', 'चन्द्र लग्न', 'Moon as lagna'] : VARGA[k]);
/** The stability bracket: the intersection of the stability windows (prevMs … nextMs) of a set of facts (§1.12). */
function stability(facts) {
  let A = -Infinity, B = Infinity, ra = null, rb = null;
  for (const x of facts) { const f = x.f; if (!f) continue; if (f.prevMs !== null && f.prevMs > A) { A = f.prevMs; ra = x; } if (f.nextMs !== null && f.nextMs < B) { B = f.nextMs; rb = x; } }
  return isFinite(A) && isFinite(B) ? { A, B, ra, rb } : null;
}
const ALL16 = LAGNA_OK ? stability(SHODASHA.map((k) => rowFact(ROW[k]))) : null;
/** The bracket's scope: the ladder's shown rows, exactly (a row the engine does not list, a message row, has no window
    and is not in it). The slot charts' own spans are stated per chart (slotSpan, the inspector). */
const scopeFacts = () => shownRows().filter((r) => !r.msg && factOf(r, WINS[0])).map(rowFact);
/** Who the bracket speaks for, on its face: the Moon rows alone (beyond the polar limit, no sunrise), else the shown rows. */
const scopeName = () => (scopeFacts().every((x) => MOON_ROWS.includes(x.id)) ? 'Moon rows' : 'Shown rows');
/** Slot chart k as recorded: the span where its Lagna and every graha's sign in it hold their recorded signs (the
    intersection of their stability windows). The Candra lagna is the Moon's rāśi with the D1 signs. A graha's sign
    windows are searched over the probe's range (±2 h, the generator's stops): one with no edge there holds through it,
    and no further is claimed, so a span that would reach past the range is open at that end (ka / kb false). Beyond
    the polar limit a slot varga's Lagna has no listed window: the span covers the grahas only, and says so. */
function slotSpan(k) {
  const vk = k === 'Chandra' ? 'D1' : k; const lr = k === 'Chandra' ? ROW.moonSign : SLOT_ROW[k]; const lf = lr ? rowFact(lr) : null;
  const pts = PLANETS.map((id) => ({ id: `${k}:${id}`, who: `${vk} ${id}`, long: `${J.GR[id].iast}’s sign in ${vk}`, f: D.slotPoints[vk][id] }));
  const lagna = !!(lf && lf.f); const lo = STOPS[0], hi = STOPS[STOPS.length - 1];
  let A = -Infinity, B = Infinity, ra = null, rb = null, capA = false, capB = false;
  for (const x of lagna ? [lf, ...pts] : pts) { const f = x.f; if (!f) continue; const pt = x !== lf;
    if (f.prevMs !== null) { if (f.prevMs > A) { A = f.prevMs; ra = x; } } else if (pt) capA = true;
    if (f.nextMs !== null) { if (f.nextMs < B) { B = f.nextMs; rb = x; } } else if (pt) capB = true; }
  const ka = !(A < lo && capA) && isFinite(A), kb = !(B > hi && capB) && isFinite(B);
  return { A: ka ? A : lo, B: kb ? B : hi, ka, kb, ra: ka ? ra : null, rb: kb ? rb : null, lagna };
}
const slotName = (k) => (k === 'Chandra' ? 'Candra lagna chart' : `${k} ${VARGA[k][0]} chart`);
const slotWhat = (sb, k) => (!sb.lagna ? 'the grahas’ signs (its Lagna has no listed window beyond the polar limit)' : k === 'Chandra' ? 'its Lagna (the Moon’s rāśi) and every graha’s sign' : 'its Lagna and every graha’s sign');
const slotEdges = (sb) => ({ a: sb.A, b: sb.B, la: sb.ka ? sb.ra.f.prevLabel : null, lb: sb.kb ? sb.rb.f.nextLabel : null, da: sb.ka ? sb.ra.f.prevDay : 0, db: sb.kb ? sb.rb.f.nextDay : 0, ka: sb.ka, kb: sb.kb });
/** The span's offsets: an open end is the searched range's (“before −2:00:00”, “after +2:00:00”). */
const slotOffs = (sb) => `${sb.ka ? off(sb.A) : `before ${off(sb.A)}`} to ${sb.kb ? off(sb.B) : `after ${off(sb.B)}`}`;
const slotSpanTxt = (sb) => (!sb.ka && !sb.kb ? `throughout the ${wTxt(STOPS[STOPS.length - 1] / MIN)} searched` : spanText(slotEdges(sb)));
const slotSpanH = (sb) => (!sb.ka && !sb.kb ? esc(slotSpanTxt(sb)) : spanHtml(slotEdges(sb)));
/** The spoken line for slot chart k (the spoken list, Copy as text). */
function slotSpanLine(k) {
  const sb = slotSpan(k); const end = (x, e, lab, day) => (x ? `${off(e)} (${x.long}, the change in ${lab}${dayTxt(day)})` : `${off(e)} or ${e < 0 ? 'earlier' : 'later'} (the probe's range: no change searched beyond it)`);
  return `${slotName(k)} as recorded: ${slotWhat(sb, k)} hold from ${end(sb.ra, sb.A, sb.ka && sb.ra.f.prevLabel, sb.ka && sb.ra.f.prevDay)} to ${end(sb.rb, sb.B, sb.kb && sb.rb.f.nextLabel, sb.kb && sb.rb.f.nextDay)}, ${OFFU(sb.A, sb.B)}: a range, not a likelihood.`;
}
/** The audit's own reading of slot k's span from the trial charts: every probe stop inside [A, B) draws the recorded
    Lagna (when listed) and graha signs in that chart (the oracle's per-stop signs, independent of the stability
    windows the span is computed from). Returns the stops checked and the first that differs. */
function slotSpanHolds(k, sb) {
  const vk = k === 'Chandra' ? 'D1' : k; const ids = [...(sb.lagna && k !== 'Chandra' ? ['As'] : []), ...PLANETS]; const i0 = stopIndex(0); let n = 0;
  for (let i = 0; i < STOPS.length; i++) { const ms = STOPS[i]; if (ms < sb.A || ms >= sb.B) continue; n++;
    for (const id of ids) if (PT[id][vk].s[i] !== PT[id][vk].s[i0]) return { n, bad: `${id} in ${vk} at ${off(ms)}` }; }
  return { n, bad: null };
}

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed): the shown rows tile [−W, W); the clock; U; the slot-3 edge; the generator and oracle
   --------------------------------------------------------------------------------------------- */
const ckMemo = new Map();
const valName = (r, v) => { try { return names(r, v).full; } catch (e) { return `value ${v}`; } }; // a fault can carry an index no table holds
function tileCheck(w) {
  const lo = -w * MIN, hi = w * MIN; const bad = [];
  for (const r of shownRows()) {
    if (r.msg) { if (FACTS[w][r.id]) bad.push(`${rowName(r)}: says “${r.msg}” but the engine lists it`); continue; }
    const f = factOf(r, w); if (!f) { bad.push(`${rowName(r)}: no fact`); continue; } if (f.changes === null) continue;
    let prev = null;
    for (const ch of f.changes) { if (prev !== null && ch.from !== prev) bad.push(`${rowName(r)}: the change at ${off(ch.atMs)} starts from ${valName(r, ch.from)} but the segment before it holds ${valName(r, prev)}`);
      if (!(ch.atMs > lo && ch.atMs <= hi)) bad.push(`${rowName(r)}: a change at ${off(ch.atMs)} lies outside (−W, W]`); prev = ch.to; }
    const sg = segsOf(f, w); let x = lo;
    for (const s of sg) { if (s.a !== x || !(s.b > s.a)) bad.push(`${rowName(r)}: gap or overlap at ${off(s.a)}`); x = s.b; }
    if (x !== hi) bad.push(`${rowName(r)}: segments end at ${off(x)}, not +W`);
    const s0 = sg.find((s) => s.rec); if (!s0 || s0.v !== f.value) bad.push(`${rowName(r)} holds ${s0 ? valName(r, s0.v) : 'nothing'} at t₀; the chart has ${valName(r, f.value)}`);
    if (f.prevMs !== null && f.prevMs > lo && !sg.some((s) => s.a === f.prevMs)) bad.push(`${rowName(r)}: the previous change (${off(f.prevMs)}) is not a segment edge`);
    if (f.nextMs !== null && f.nextMs < hi && !sg.some((s) => s.b === f.nextMs)) bad.push(`${rowName(r)}: the next change (${off(f.nextMs)}) is not a segment edge`);
  }
  return K.rule.check(`Segments tile ±${w} min`, !bad.length, bad.length ? `Segments do not tile: ${bad.join('; ')}` : `Every shown row tiles [−${w}, ${w}) min: no gap, no overlap, each change starts from the value before it, and the segment at t₀ holds the chart's value`);
}
function clockCheck() {
  const bad = []; let n = 0;
  for (const w of WINS) for (const f of D.windows[w].facts) { for (const ch of f.changes || []) { n++; if (ch.wallMs - ch.atMs !== REF.birthWallMs || !ch.label) bad.push(`${f.varga || f.fact} at ${off(ch.atMs)}`); }
    for (const [ms, wm, lb] of [[f.prevMs, f.prevWallMs, f.prevLabel], [f.nextMs, f.nextWallMs, f.nextLabel]]) if (ms !== null && Math.abs(ms) <= 120 * MIN) { n++; if (wm - ms !== REF.birthWallMs || !lb) bad.push(`${f.varga || f.fact} edge ${off(ms)}`); } }
  if (D.stops.labels.length !== STOPS.length) bad.push('probe stops without a clock label');
  return K.rule.check('Clock', !bad.length, bad.length ? `Clock offset or label missing at ${bad.slice(0, 4).join(', ')}` : n ? `All ${n} flip instants within ±120 min read on the birthplace clock at t₀'s offset (wallMs − atMs = birthWallMs), and each carries its §1.4.7 label (the second it falls in), as does every probe stop` : `No flip instant within ±120 min; every probe stop carries its §1.4.7 label (the second it falls in) on the birthplace clock`);
}
function uCheck() {
  const byIntake = U_INTAKE !== null;
  const ok = !!SU && (byIntake ? SU.uncertaintySec === U_INTAKE * 60 && SU.uncertaintySource === 'chart'
    : !!ENG_SU && SU.uncertaintySec === ENG_SU.uncertaintySec && SU.uncertaintySource === ENG_SU.uncertaintySource);
  const src = byIntake ? `the intake's time confidence ${CONF}` : `the engine's own (ChartResult.sensitivity: ${ENG_SU ? `${ENG_SU.uncertaintySec} s from ${ENG_SU.uncertaintySource}` : 'none'}; this chart has no intake confidence)`;
  return K.rule.check('U', ok, ok ? `U = ${SU.uncertaintySec} s from the SensitivityResult (source ${SU.uncertaintySource}) equals ${src}` : `The SensitivityResult's U does not match ${src}`);
}
const SLOT3 = D.slots[2]; const SLOT3F = LAGNA_OK ? FACTS[WINS[0]][SLOT3] : null;
/** The slot set in words (the collapsed control's title): slot 3 with its selection rule. */
const SLOT_SET = `${D.slots.slice(0, 2).join(', ')} and ${SLOT3 === 'Chandra' ? 'the Candra lagna (no varga Lagna flip is listed beyond the polar limit)' : `${SLOT3}, the varga whose Lagna flip is nearest t₀`}`;
function slotEdge() { if (!LAGNA_OK) return null; for (const w of WINS) { const f = factOf(ROW[SLOT3], w); if (f && f.changes) { const ch = f.changes.find((x) => x.atMs === D.slot3EdgeMs); if (ch) return ch; } } return null; }
function slotCheck() {
  if (!LAGNA_OK) { const ok = SLOT3 === 'Chandra' && D.slot3EdgeMs === null;
    return K.rule.check('Slot 3', ok, ok ? 'Slot 3 is the Candra lagna: beyond the polar limit no varga Lagna flip is listed, so the nearest-flip rule has nothing to pick' : `Slot 3 is ${SLOT3}, not the Candra lagna, with no Lagna facts`); }
  const ok = !!SLOT3F && (D.slot3EdgeMs === SLOT3F.prevMs || D.slot3EdgeMs === SLOT3F.nextMs) && !!slotEdge();
  return K.rule.check('Slot 3', ok, ok ? `Slot 3 (${SLOT3}) sits at ${off(D.slot3EdgeMs)}, its Lagna's own ${D.slot3EdgeMs === SLOT3F.prevMs ? 'previous' : 'next'} change, a listed flip` : `Slot 3's instant ${off(D.slot3EdgeMs)} is not a change of the ${SLOT3} Lagna`);
}
function genCheck() {
  const n = D.checks.length, ok = D.checks.filter((x) => x.ok).length;
  return K.rule.check(`Generator ${ok}/${n}`, D.ok && ok === n, `Prototype only (not carried into the shipped view): tools/gen_06-sandhi-ladder.py cross-checks against the chart, the engine's SensitivityResult and the kit's sens: ${D.checks.filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`);
}
function checks() {
  const key = `${st.w}|${st.expanded}`; if (ckMemo.has(key)) return ckMemo.get(key);
  const o = K.rule.STD.oracle(); o.detail = `Prototype only (not carried into the shipped view): ${o.detail}`;
  const cks = [tileCheck(st.w), clockCheck(), uCheck(), slotCheck(), o, genCheck()]; ckMemo.set(key, cks); return cks;
}
function ruleSpec(cks) {
  return { what: esc('Values hold on [start, end) · a clock time names the second a change falls in, an offset truncates toward t₀ · flips from the oracle (BT1)'), source: 'astro-core §1.4.3, §1.4.7–1.4.8',
    tags: [{ t: `U ${UT}`, short: U_MIN ? `U ±${U_MIN}m` : 'U 0', title: `U = birth-time uncertainty ${UTS}: SensitivityResult.uncertaintySec ${SU ? SU.uncertaintySec : '—'} s, source ${SU ? SU.uncertaintySource : '—'} (${U_INTAKE !== null ? `intake ${CONF}` : 'no intake confidence: the engine’s setting'}). The caution band, the resolution bar and its key use it.` },
      { t: 'basis: chart', title: `The Moon rows are in ${BASIS}` },
      { t: AYAN, short: AYAN.split(' · ')[0], title: `Ayanāṃśa ${AYAN} (core.ayanamsa): it sets every Lagna and Moon flip instant` },
      { t: `sunrise: ${SUNRISE[0]}`, short: 'Hindu sunrise', title: `Sunrise ${SUNRISE[0]}: ${SUNRISE[1]} (core.sunrise.definition = ${SET.core.sunrise.definition}). It sets the Vāra row's flips; a refracted or upper-limb sunrise moves them by minutes.${VARA_OK ? '' : ` This day has no sunrise at this place: ${W_SUN}`}` },
      { t: 'oracle · BT1', short: 'oracle', kind: 'unv', title: `Prototype only: the engine does not ship requests BT1 (sensitivityWindow, cap ${D.cap} flips) and BT5 (wallAt) yet; oracle/py/sensitivity.py emulates them, labels included (sensitivity.label, §1.4.7). Every flip here, the ±U facts included (su, checked against the engine's SensitivityResult), is oracle output.` }],
    checks: cks };
}
/** The rule line's own fit ladder (§1.9 keeps the source and the instrument's named check visible): the tags shorten,
    then the rule's wording shortens (the full wording stays in the title), then the checks collapse behind the first,
    named one (“Segments tile ±30 min ✓ · 5 more ✓”), then the wording takes its shortest rung, and only then do all
    checks collapse and the kit's ladder move the source into the title. */
const SOURCE_SHORT = 'astro-core §1.4'; // the rule line's narrowest citation (the section of §1.4.3, §1.4.7–1.4.8)
const WHAT_SHORT = ['Values hold on [start, end) · clock: the second a change falls in · offset: truncated toward t₀ · oracle flips (BT1)',
  'holds on [start, end) · clock = second of the flip · offset truncated toward t₀'];
function fitRuleLine(el, spec) {
  const fits = () => { const w = el.querySelector('.rl-what'); return el.scrollWidth <= el.clientWidth + 1 && (!w || w.scrollWidth <= w.clientWidth + 0.5); };
  if (fits()) return 0;
  el.querySelectorAll('.tag').forEach((t, i) => { if (spec.tags[i] && spec.tags[i].short) t.textContent = spec.tags[i].short; });
  if (fits()) return 1;
  const w = el.querySelector('.rl-what'); const src = w && w.querySelector('.rl-src');
  const what = (i) => { w.innerHTML = `<span class="rl-k">Rule</span><span class="rl-dot">·</span>${esc(WHAT_SHORT[i])}${src ? src.outerHTML : ''}`; };
  if (w) { what(0); if (fits()) return 2; }
  const cs = [...el.querySelectorAll('.rl-chk')]; const box = el.querySelector('.rl-checks'); const all = box ? box.innerHTML : '';
  const rest = cs.slice(1); const okRest = rest.every((c) => !c.classList.contains('fail'));
  if (box && cs.length > 1) box.innerHTML = `${cs[0].outerHTML}<span class="rl-chk${okRest ? '' : ' fail'}" title="${esc(rest.map((c) => c.title).join('\n'))}"><b>${rest.length} more</b>${J.ico(okRest ? 'check' : 'x', 's10')}</span>`;
  if (fits()) return 3;
  if (w) { what(1); if (fits()) return 4; }
  /* the citation stays on the face as long as it can: its section only (the full source stays in the rule's title) */
  const sh = w && w.querySelector('.rl-src'); if (sh) { sh.innerHTML = `<span class="rl-dot">·</span>${esc(SOURCE_SHORT)}`; if (fits()) return 5; }
  if (box) { box.innerHTML = all; const ok = cs.every((c) => !c.classList.contains('fail'));
    box.innerHTML = `<span class="rl-chk${ok ? '' : ' fail'}" title="${esc(cs.map((c) => c.title).join('\n'))}"><b>${cs.length} checks</b>${J.ico(ok ? 'check' : 'x', 's10')}</span>`; if (fits()) return 6; }
  return 7 + K.rule.fit(el); // the kit's last rung: the source leaves the face (it stays in the rule's title)
}

/* ---------------------------------------------------------------------------------------------
   Geometry. Columns: group captions at 0, keys at 44 to 188, plot x₀ = 200, P = body − 240 (T1-06: P = 826 at 1440,
   666 at 1280, with the card's 17 px inset, the Overview's planet-table inset). The minimal stack: 8 px clear of the
   card header's controls · the resolution bar 8–26 (its cells' 24 px hit buttons 5–29, I6) · its key line (centre
   34.5) · the clock axis (labels centre 50, ticks 58.5–63) · the lanes from 63 at 18 px (group gap 3) · ≥ 3 px · the
   bracket row (H − 14 to H: the bracket's line on its top edge, its sentence below it): 212 px with the collapsed
   rows, the Overview's body at 1440 × 900. Extra height goes to the header block first (2 px under the bar, 6 px
   above the axis), then to the lane pitch (≤ 26), then the group gaps. A body shorter than the stack (all 16 Lagnas
   at 1280 × 720) is never squeezed: the drawing keeps its stack and the body scrolls (render).
   --------------------------------------------------------------------------------------------- */
const KX = 44, KR = 188, X0 = 200, GAP = 3, BG = 3; // GAP: between row groups; BG: lanes to the bracket row
const SPEC_P = { 1440: 826, 1280: 666 }; // T1-06 columns: row keys 200 · plot P · 40 right margin
const BT = 8; // the bar's top: 8 px under the card header's controls, its 18 px cells centred in 24 px hit buttons
const TOP = () => (LAGNA_OK ? BT + 55 : 23); // beyond the polar limit no bar and no key line: the axis row is the top
const stackNeed = (nRows, nG) => TOP() + 18 * nRows + GAP * nG + BG + 14;
const groupsOf = (rows) => new Set(rows.map((r) => r.group)).size - 1;
function geometry(el) {
  /* W: the drawing (the body's client box); P from the body's outer width, so a scrollbar (a short body scrolls) comes
     out of the 40 px right margin and P stays the spec's at every height */
  const g = geometryAt(Math.floor(el.clientWidth), Math.floor(el.offsetWidth), Math.floor(el.clientHeight));
  g.fold = g.scroll ? foldOf(g, el.scrollTop, el.clientHeight) : null; // the footer's place and the rows below it at this scroll (build draws the fold cue from it)
  return g;
}
/** The geometry for a body of client box W × H0 (outer width Wo), the shown rows: pure (the audit's focus walk lays the
    ladder out at every scrolling height with it). */
function geometryAt(W, Wo, H0) {
  const rows = shownRows(); const nG = groupsOf(rows);
  const need = stackNeed(rows.length, nG); const H = Math.max(H0, need); let ex = H - need; const e1 = Math.min(2, ex); ex -= e1; const e2 = Math.min(6, ex);
  const yLg = BT + 26.5 + e1, yl = (LAGNA_OK ? BT + 42 : 10) + e1 + e2, LT = TOP() + e1 + e2, yBr = H - 14;
  const avail = yBr - BG - LT - GAP * nG;
  const h = Math.max(18, Math.min(26, Math.floor(avail / rows.length))); const left = avail - h * rows.length;
  const gx = nG ? Math.max(0, Math.min(6, Math.floor(left / nG))) : 0;
  const y = {}; let yy = LT, gp = null;
  for (const r of rows) { if (gp && r.group !== gp) yy += GAP + gx; y[r.id] = yy; yy += h; gp = r.group; }
  return { W, Wo, H, H0, scroll: H > H0, x0: X0, P: Wo - 240, KR, h, yBar: BT, hBar: 18, yLg, yl, tk: LT - 4.5, LT, bot: yy, yBr, yL: yBr, yT: H - 6.2, y, rows, need };
}

/* ---------------------------------------------------------------------------------------------
   Build one frame. view: { wDisp: the drawn half-width (min), ticksW: tick set, refA / refB: the windows whose cold
   layout names the labels before / after the SHIFT's label swap, p: the SHIFT's linear time (0..1), shifting, lite:
   the landing frame (titles and spoken lists follow on settle), noProbe: the probe-free layout (audit) }
   --------------------------------------------------------------------------------------------- */
const FV = '400 10.5px Inter', FVB = '600 10.5px Inter', F10 = '400 10px Inter', F10B = '600 10px Inter', F10M = '500 10px Inter';
/** A pin tag's nearest edge is at most PIN_NEAR px from its pin line, and PIN_CLR px clear of any other text (build, audit). */
const PIN_NEAR = 8, PIN_CLR = 12;
/** The fold cue's text for the rows ids under the fold (foldCue: in the footer row's key column, 0 to KR). */
const foldRuns = (ids) => foldCue(ids.map((id) => GROUP[ROW[id].group]), KR, tw);
const MS = new K.Scene('plan', 1, 1);
function plan(x, y, runs, anchor) { const t = MS.text('text', x, y, runs, '', { anchor, vc: true }); MS.L.text.length = 0; MS.texts.length = 0; return t; }
const tw = (runs) => MS.measure(runs).w;
const ov = (a, b, gap = 0) => a[0] - gap < b[2] && b[0] - gap < a[2] && a[1] < b[3] && b[1] < a[3];
const focusRow = () => { const fz = K.bus.state.focus; return fz && fz.kind === 'fact' && ROW[fz.key] ? fz.key : null; };
/** Rows a chart object relates to (slots → ladder): bhāva 1 or the Lagna → the Lagna rows; the Moon → the Moon rows. */
function rowsFor(o, rows) {
  if (!o || o.kind === 'fact') return new Set();
  const lag = (o.kind === 'house' && o.h === 1) || (o.kind === 'graha' && o.id === 'As'); const moon = o.kind === 'graha' && o.id === 'Mo';
  return new Set(rows.filter((r) => (lag && r.group === 'lagna') || (moon && r.group === 'moon')).map((r) => r.id));
}
const relatedRows = (rows) => rowsFor(K.bus.state.focus, rows);
const coldView = () => ({ wDisp: st.w, ticksW: st.w, refA: st.w, refB: st.w, p: 1, shifting: false });
const nearestPreset = (wd) => WINS.reduce((b, w) => (Math.abs(Math.log(w / wd)) < Math.abs(Math.log(b / wd)) ? w : b), WINS[0]);
/** A SHIFT frame at half-width wd on the way from → to (log W) at linear time p; refA: the preset whose cold labels show
    before the swap (the start window, or an interrupted SHIFT's current one). */
const shiftView = (wd, from, to, refA = from, p = 1, carry = null) => ({ wDisp: wd, ticksW: nearestPreset(wd), refA, refB: to, p, shifting: true, e0: carry ? carry.e0 : 0, a0: carry ? carry.a0 : 1 });
/** The SHIFT's label swap is a REVEAL pair on the SHIFT's own clock (§1.6: a label that changes value cross-fades):
    the outgoing labels leave over --dur-quick (--ease-exit) from the first frame, the incoming ones arrive over
    --dur-fast (--ease-enter) right after, so the swap lands near the log midpoint (p 0.25 of 320 ms ≈ e 0.58) and
    lasts 200 ms of wall time, whatever the SHIFT's easing. Reduced motion: the SHIFT is 0 ms, an instant swap. */
const cssEase = {}; function easeTok(name) { if (cssEase[name]) return cssEase[name]; const m = /cubic-bezier\(([^)]+)\)/.exec(getComputedStyle(document.documentElement).getPropertyValue(`--ease-${name}`)); return (cssEase[name] = K.bezier(...(m ? m[1].split(',').map(parseFloat) : [0.2, 0, 0, 1]))); }
function swapAt() { const D0 = K.motion.ms('SHIFT'); if (!(D0 > 0)) return [0, 0]; const q = K.motion.ms('REVEAL_OUT') / D0, f = K.motion.ms('REVEAL_IN') / D0; const k = Math.min(1, 1 / (q + f || 1)); return [q * k, (q + f) * k]; }
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** The SHIFT's label phase at linear time p: a / b the outgoing / incoming labels' opacity; ramp the fit margin that
    fades a label (8 px × sin πp, an interrupted SHIFT's ramp carried on: v.e0 at p 0, decaying); cold the weight of
    the cold rule (fits: 1) at either end (smoothstep over the first and last 30 %; none at the start of an
    interrupted SHIFT, which starts from what is on screen). An interrupted SHIFT's outgoing labels start at the
    opacity they had (v.a0), never back at 1. */
function labelPhase(v) {
  if (!v.shifting) return { a: 1, b: 1, ramp: 0, cold: 1 };
  const p = Math.max(0, Math.min(1, v.p)); const e0 = v.e0 || 0;
  const ramp = 8 * Math.max(Math.sin(Math.PI * p), e0 * (1 - p));
  const cold = Math.max(e0 > 0 ? 0 : 1 - smooth(p / 0.3), smooth((p - 0.7) / 0.3));
  if (v.refA === v.refB) return { a: 1, b: 1, ramp, cold };
  const [p1, p2] = swapAt(); const a0 = v.a0 === undefined ? 1 : v.a0;
  const a = p >= p1 ? 0 : a0 * (1 - easeTok('exit')(p / p1)); const b = p <= p1 ? 0 : p >= p2 ? 1 : easeTok('enter')((p - p1) / (p2 - p1));
  return { a, b, ramp, cold };
}
/** What an interrupted SHIFT carries into the next one: the ramp's envelope and the opacity of the labels on screen. */
function carryOf(v) { if (!v || !v.shifting) return null; const ph = labelPhase(v); const [p1] = swapAt(); return { e0: ph.ramp / 8, a0: v.refA === v.refB ? 1 : v.p < p1 ? ph.a : ph.b }; }
const viewRef = (v) => (!v ? st.w : !v.shifting ? v.refA : v.p < swapAt()[0] ? v.refA : v.refB); // the labels the last frame drew (an interrupted SHIFT keeps them; two steps in one frame start from the drawn window)

/** A row's label rung at window W's scale, one for the whole row (DESIGN §4.7.7 ladder: the full name, then the short
    form, never an ellipsis): the fullest rung that ≥ 90 % of the row's inner segments fit (400 weight, 3 px padding
    each side); else the shortest rung if ≥ 60 % fit; else null: the row is fill only, each value named in its
    segment's title and the inspector (§1.3 A1, third rung). Edge segments take the row's rung or nothing. */
function rungAt(r, W, P) {
  const key = `${r.id}|${W}|${P}`; if (st.rungs.has(key)) return st.rungs.get(key);
  const w = rowWin(r, W); let k = null;
  if (w !== null) { const Wm = W * MIN, wl = Math.min(W, w) * MIN; const all = segsOf(factOf(r, w), w);
    const vis = all.filter((s) => s.b > -wl && s.a < wl).map((s) => ({ v: s.v, w: (P * (Math.min(s.b, wl) - Math.max(s.a, -wl))) / (2 * Wm), inner: s.a > -wl && s.b < wl }));
    const set = vis.some((s) => s.inner) ? vis.filter((s) => s.inner) : vis; const L = Math.max(...set.map((s) => names(r, s.v).ladder.length));
    const fit = (kk) => set.filter((s) => { const lad = names(r, s.v).ladder; return tw([[lad[Math.min(kk, lad.length - 1)][0], FV]]) + 6 <= s.w; }).length;
    for (let kk = 0; kk < L && k === null; kk++) if (fit(kk) >= 0.9 * set.length) k = kk;
    if (k === null && fit(L - 1) >= 0.6 * set.length) k = L - 1; }
  st.rungs.set(key, k); return k;
}
/** The label a segment gets in window W's cold layout: the row's rung, or nothing; the recorded value 600 when that fits. */
const picks = new Map(); // a segment's cold label at window W and plot width P (a SHIFT asks the same two windows every frame)
function pickLabel(r, s, W, P) {
  const key = `${r.id}|${s.a}|${s.b}|${W}|${P}`; if (picks.has(key)) return picks.get(key); const L = pickLabel0(r, s, W, P); picks.set(key, L); return L;
}
function pickLabel0(r, s, W, P) {
  const w = rowWin(r, W); if (w === null) return null; const Wm = W * MIN, wl = Math.min(W, w) * MIN;
  const ww = (P * (Math.min(s.b, wl) - Math.max(s.a, -wl))) / (2 * Wm); if (!(ww > 0)) return null;
  const k = rungAt(r, W, P); if (k === null) return null; const nm = names(r, s.v); const [t, iast] = nm.ladder[Math.min(k, nm.ladder.length - 1)];
  const font = s.rec && tw([[t, FVB]]) + 6 <= ww ? FVB : FV; const need = tw([[t, font]]) + 6; return need <= ww ? { t, iast, font, need } : null;
}
function cellTitle(k, f) {
  const n = f.changes === null ? null : f.changes.length; const when = f.changes && f.changes.length ? ` (${f.changes.map((ch) => off(ch.atMs)).join(', ')})` : '';
  if (f.status === 'stable') return U_MIN ? `${k} ${VARGA[k][0]} Lagna holds ${SIGNS[f.value].iast} through ±${U_MIN} min` : `${k} ${VARGA[k][0]} Lagna ${SIGNS[f.value].iast} at the recorded time (U 0: the time is recorded exact)`;
  if (f.status === 'unstable') return `${k} ${VARGA[k][0]} Lagna changes ${n === null ? 'more than 16 times' : n === 1 ? 'once' : `${n} times`} within ±${U_MIN} min${when}`;
  return `${k} ${VARGA[k][0]} Lagna below resolution: the recorded ${SIGNS[f.value].iast} holds ${off(f.prevMs)} to ${off(f.nextMs)} (lasts ${fDur(f.nextMs - f.prevMs)}), under 2U = ${2 * U_MIN} min, so it changes within ±${U_MIN} min${when}`;
}
/** A segment's title (its row, value and span; a SCRUB frame redraws every segment, so each is written once) */
const segTitles = new WeakMap(); const jnTitles = new Map(); // (a junction's title, by its instant and rows)
function segTitle(r, f, s, w) {
  let m = segTitles.get(f); if (!m) segTitles.set(f, (m = new Map())); const k = `${w}|${s.i}`; let t = m.get(k);
  if (t === undefined) m.set(k, (t = esc(`${rowName(r)} ${names(r, s.v).full} · ${spanText(segSpan(f, s, w))}${s.rec ? ' · as recorded' : ''}`))); return t;
}
const segCls = (rec, font, r) => (rec ? `sl-v rec${font === FV ? ' w4' : ''}${r.group === 'lagna' ? ' lg' : ''}` : 'sl-v');
/** Shared flips: rows whose flips fall within 1 ms of each other (the sandhi's signature, T1-06), from the drawn edges. */
function sharedFlips(flips) {
  const fl = flips.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]); const out = [];
  for (const f of fl) { const G = out[out.length - 1]; if (G && f[0] - G.ms <= 1) G.rows.add(f[1]); else out.push({ ms: f[0], rows: new Set([f[1]]) }); }
  return out.filter((G) => G.rows.size > 1).map((G) => ({ ms: G.ms, idx: [...G.rows].sort((a, b) => a - b) }));
}

/** A lane tile (a segment's fill, the band's tint over it) as a subpath. A frame without titles (a SHIFT or landing
    frame) draws each row's tiles as one path per parity, a third of the nodes, so the 16-Lagna SHIFT keeps its frame
    budget; a settled frame draws one rect per tile, each with its title. */
const tile = (x, y, w, h) => { const ww = r3(w); return `M${r3(x)} ${y}h${ww}v${h}h-${ww}z`; }; // (y and h as the rect form writes them)
const TILE = /M(-?[\d.]+) (-?[\d.]+)h([\d.]+)v([\d.]+)h-([\d.]+)z/y;
/** The drawn tiles of class cls in row id (its tiles' top y), from either form, as [x0, x1, parity] sorted by x; a
    piece off the row's line, or a path that is not wholly tiles, reads as a broken tile (NaN), so the audits fail. */
function tilesOf(svg, cls, id, y) {
  const out = []; const par = (n) => (n.classList.contains('pa') ? 'a' : 'b');
  for (const n of svg.querySelectorAll(`rect.${cls}`)) if (n.dataset.row === undefined ? +n.getAttribute('y') === y : n.dataset.row === id) { const x = +n.getAttribute('x'); out.push(+n.getAttribute('y') === y ? [x, x + +n.getAttribute('width'), par(n)] : [NaN, NaN, '?']); }
  for (const n of svg.querySelectorAll(`path.${cls}[data-row="${CSS.escape(id)}"]`)) { const d = n.getAttribute('d'); TILE.lastIndex = 0; let m;
    while (TILE.lastIndex < d.length && (m = TILE.exec(d))) out.push(+m[2] === y && m[3] === m[5] ? [+m[1], +m[1] + +m[3], par(n)] : [NaN, NaN, '?']);
    if (TILE.lastIndex !== d.length) out.push([NaN, NaN, '?']); }
  return out.sort((p, q) => p[0] - q[0]);
}
function build(g, v) {
  const S = new K.Scene(ID, g.W, g.H); const Wd = v.wDisp * MIN, lo = -Wd, hi = Wd; const x0 = g.x0, x1 = g.x0 + g.P;
  /* the bracket row's own layer (on top): its rule, its sentence and any pin tag on its row. When the body scrolls it is
     the body's footer: it stays at the visible bottom over a backing in the card's surface that also covers a lane cut
     by the fold (pinFoot), and sits at its own place when scrolled to the end */
  S.L.brow = g.scroll ? [`<rect class="sl-browbg" x="0" y="${r3(g.yBr - BG)}" width="${g.W}" height="${r3(g.H - g.yBr + BG)}"/>`] : [];
  const X = (ms) => x0 + (g.P * (ms + Wd)) / (2 * Wd);
  S.frame(K.frame.time({ name: 'time', x0, W: g.P, t0: jdAt(lo), t1: jdAt(hi) }));
  const jdA = (ms) => ` data-jd="${jdAt(ms)}" data-fr="time"`;
  const fr = focusRow(); const rel = relatedRows(g.rows); const titles = !v.shifting && !v.lite;
  const runsOf = new Map(); // every text's runs (the probe's knock-out mask redraws the glyphs it crosses)
  { const t0 = S.text.bind(S); S.text = (l, x, y, runs, cls, o = {}) => { const t = t0(l, x, y, runs, cls, titles ? o : { ...o, title: undefined }); runsOf.set(t, runs); t.cls = cls; return t; }; } // SHIFT and landing frames: titles follow on settle
  const info = { rows: {}, cells: [], probe: null, bracket: null, junctions: [], labels: [], recLabels: {}, kinds: {}, pinTags: [], t0: null, band: null };
  const inWin = (ms) => ms >= lo && ms <= hi; const trial = st.ms !== 0; const px = !v.noProbe && inWin(st.ms) ? X(st.ms) : null;
  const band = U_MS > 0; const ua = band ? Math.max(x0, Math.min(x1, X(-U_MS))) : 0, ub = band ? Math.max(x0, Math.min(x1, X(U_MS))) : 0;
  const ob = []; // boxes outside the lanes that the pin tags must clear (the axis row, the key line, the bracket row)

  /* 0 · the ±U band: --caution-wash, the bar's own below-resolution wash: one field from the tick row through the
     last lane (behind the lanes, so it shows in the gaps between them) and, in step 6, over each lane's segments in
     two steps: the recorded value's segment the stronger, every other value the plain wash (inside ±U the shade says
     “as recorded” or “differs”, never a parity; two neighbouring values that differ are parted by their flip). Its two
     edges are caps on the axis (step 6), not full-height lines: a full-height line is a flip or a junction. */
  if (band && ub > ua) { S.add('back', `<rect class="sl-band" x="${r3(ua)}" y="${r3(g.tk)}" width="${r3(ub - ua)}" height="${r3(g.bot - 1 - g.tk)}"/>`); info.band = { ua, ub }; }

  /* 1 · the varga resolution bar (INST.sens ±U statuses, T1-06): stable solid --text-2 (the fact holds), unstable a
     caution outline and its count, below resolution the wash and a dotted outline. One suffix rule per status: every
     cell keeps it with ≥ 4 px padding, or none does (each keeps it in its title). Selection is an inset accent ring. */
  const cw = (g.P - 15 * 4) / 16; const cellX = (i) => x0 + i * (cw + 4); const cnt = (f) => (f.changes === null ? '>16' : String(f.changes.length));
  const fitAll = (status, suf) => SHODASHA.filter((k) => SUF[k] && SUF[k].status === status).every((k) => tw([[k, F10B], [suf(SUF[k]), F10]]) + 8 <= cw);
  const showCnt = fitAll('unstable', (f) => ` ${cnt(f)}`), showU = fitAll('belowResolution', () => ' <2U'); // “lasts under 2U”: never read as a comparison with U
  const cell = (x, y, w, h, s) => {
    if (s === 'stable') S.add('fill', `<rect class="sl-cs" x="${r3(x)}" y="${y}" width="${r3(w)}" height="${h}" rx="2"/>`);
    else if (s === 'unstable') S.rect('line', x + 0.5, y + 0.5, w - 1, h - 1, 'sl-co', 2);
    else { S.add('fill', `<rect class="sl-cw" x="${r3(x)}" y="${y}" width="${r3(w)}" height="${h}" rx="2"/>`); S.rect('line', x + 0.5, y + 0.5, w - 1, h - 1, 'sl-cd', 2); } };
  SHODASHA.forEach((k, i) => {
    const f = SUF[k]; if (!f) return; const x = cellX(i), y = g.yBar, s = f.status === 'belowResolution' ? 'below' : f.status;
    cell(x, y, cw, g.hBar, s);
    const runs = [[k, F10B]]; if (s === 'unstable' && showCnt) runs.push([` ${cnt(f)}`, F10, 'ct']); if (s === 'below' && showU) runs.push([' <2U', F10, 'ct']);
    const title = cellTitle(k, f);
    S.text('text', x + cw / 2, y + g.hBar / 2, runs, `sl-c${s === 'stable' ? ' st' : ''}`, { anchor: 'middle', vc: true, title });
    if (fr === k) S.rect('ink', x + 0.75, y + 0.75, cw - 1.5, g.hBar - 1.5, 'sl-csel', 2);
    S.count('barCells'); S.count(`bar:${f.status}`); info.cells.push({ k, x, w: cw, y, h: g.hBar, s: f.status, title });
  });
  if (LAGNA_OK) S.text('text', 0, g.yBar + g.hBar / 2, [['Varga Lagnas', F10B]], 'sl-g', { vc: true, lang: 'sa-Latn', title: 'The 16 varga Lagnas within the birth-time uncertainty (INST.sens), in the chart’s varga order' });
  if (LAGNA_OK) S.text('text', g.KR, g.yBar + g.hBar / 2, [[`U ${UT}`, F10]], `sl-n${U_MIN ? ' cau' : ''}`, { anchor: 'end', vc: true, title: `U = birth-time uncertainty ${UTS} (SensitivityResult.uncertaintySec ${SU ? SU.uncertaintySec : '—'} s, source ${SU ? SU.uncertaintySource : '—'})` });
  /* the key line: the 16 Lagnas' own stability span (all of them, named as such: the bracket below names the shown
     facts), then the bar's key in the three real cell textures, right-aligned to x₁, each pair of rungs that fits */
  const LG0 = [
    { sw: 'stable', t: U_MIN ? [`holds through ±${U_MIN} min`, `holds through ±${U_MIN} min`, 'holds'] : ['holds at the recorded time (U 0)', 'holds at t₀ (U 0)', 'holds'], title: U_MIN ? `Stable: the varga Lagna keeps its recorded sign through the whole uncertainty ±${U_MIN} min` : 'Stable: with U 0 (the time recorded exact) every varga Lagna holds its recorded sign at t₀' },
    { sw: 'unstable', t: [`count = changes within ±${U_MIN} min`, 'count = changes within ±U', 'changes: count'], title: `Unstable: the Lagna changes within ±${U_MIN} min; the figure in the cell counts the changes` },
    { sw: 'below', t: [`${showU ? '<2U = ' : ''}recorded sign lasts under ${2 * U_MIN} min (2U), so it changes within ±${U_MIN} min`, `${showU ? '<2U = ' : ''}recorded sign lasts under 2U, so it changes within ±U`, showU ? '<2U = lasts under 2U' : 'recorded sign lasts < 2U'],
      title: `Below resolution: the recorded sign lasts less than 2U = ${2 * U_MIN} min (nextMs − prevMs < 2·U, astro-core §1.4.3), so it must change within ±${U_MIN} min, and no single time within ±U is sure of it. This class takes precedence over the count.` }];
  const SEEN = new Set(Object.values(SUF).filter((f) => f.fact === 'lagna').map((f) => (f.status === 'belowResolution' ? 'below' : f.status)));
  const LG = LG0.filter((it) => SEEN.has(it.sw)); // the key names only the textures the bar draws
  if (LAGNA_OK && !BARE) { const width = (j) => LG.reduce((s, it) => s + 20 + tw([[it.t[j], F10]]), 0) + 14 * Math.max(0, LG.length - 1);
    const A16 = ALL16 ? [[[['All 16 Lagnas hold as recorded from ', F10], [off(ALL16.A), F10B, 'b'], [' to ', F10], [off(ALL16.B), F10B, 'b'], [` (${OFFU(ALL16.A, ALL16.B)})`, F10, 'q']]],
      [[['All 16 Lagnas as recorded ', F10], [off(ALL16.A), F10B, 'b'], [' to ', F10], [off(ALL16.B), F10B, 'b']]], [[['All 16: ', F10], [off(ALL16.A), F10B, 'b'], [' to ', F10], [off(ALL16.B), F10B, 'b']]]].map((x) => x[0]) : [[]];
    let i = 0, j = 0; const room = (ii, jj) => (A16[ii].length ? tw(A16[ii]) + 16 : 0) + width(jj) <= g.P + (x0 - 0);
    outer: for (i = 0; i < A16.length; i++) for (j = 0; j < 3; j++) if (room(i, j)) break outer;
    if (i === A16.length) { i = A16.length - 1; j = 2; }
    if (ALL16) ob.push(S.text('text', 0, g.yLg, A16[i], 'sl-say cap-t', { vc: true,
      title: `All 16 varga Lagnas keep their recorded signs from the change in ${ALL16.ra.f.prevLabel}${dayTxt(ALL16.ra.f.prevDay)} to the change in ${ALL16.rb.f.nextLabel}${dayTxt(ALL16.rb.f.nextDay)} ${ZONE} (${off(ALL16.A)}, ${ALL16.ra.long}; ${off(ALL16.B)}, ${ALL16.rb.long}; offsets in ${OFFU(ALL16.A, ALL16.B)}): a range, not a likelihood. ${edgeExact(ALL16.ra.long, ALL16.A, ALL16.ra.f.prevLabel, ALL16.ra.f.prevWallMs, ALL16.ra.f.prevDay)}. ${edgeExact(ALL16.rb.long, ALL16.B, ALL16.rb.f.nextLabel, ALL16.rb.f.nextWallMs, ALL16.rb.f.nextDay)}.` }).box);
    let x = x1 - width(j); const yc = g.yLg, sy = yc - 5;
    for (const it of LG) { cell(x, sy, 16, 10, it.sw); ob.push([x, sy, x + 16, sy + 10]); const t = S.text('text', x + 20, yc, [[it.t[j], F10]], 'sl-lgd cap-t', { vc: true, title: it.title }); ob.push(t.box); x = t.box[2] + 14; } }

  /* 2 · the axis: birthplace clock labels (§1.4.7, from the generator). t₀'s label never moves and never hides; the
     probe's readout sits on the side away from t₀ and slides (never jumps) to clear t₀'s label and the plot's ends;
     the off-window trial chip; then the pin tags (step 5); tick labels drop on collision and snap to start / end
     anchors at the plot's edges */
  { const fo = J.fOffset(REF.zoneOffsetMinutesAtBirth); const wMin = Math.max(...WINS.map((w) => tw([[wShown(w), F10]]))), wMax = Math.max(...WINS.map((w) => tw([[`Window ${wShown(w)}`, F10]])));
    const KA = [`Times ${ZONE} ${fo}`, `Times ${fo}`, fo].map((t) => [[t, F10B]]); // a zone with no abbreviation (Europe/Oslo) takes the offset alone
    const kA = KA.find((k) => tw(k) + 8 + wMin <= g.KR) || KA[KA.length - 1]; const long = tw(kA) + 8 + wMax <= g.KR; // one form in every preset
    const wk = v.shifting ? wTxt(st.w) : wShown(v.wDisp); // a SHIFT names its destination from its first frame (§1.6: no ticker)
    ob.push(S.text('text', 0, g.yl, kA, 'sl-g', { vc: true, title: `Times are birthplace clock readings, ${c0.time.zone} ${J.fOffset(REF.zoneOffsetMinutesAtBirth)} (F4, §1.2); each names the second an instant falls in (astro-core §1.4.7)` }).box);
    ob.push(S.text('text', g.KR, g.yl, [[long ? `Window ${wk}` : wk, F10]], 'sl-n', { anchor: 'end', vc: true, title: `Shown window ${wk} around the recorded time` }).box); }
  const t0r = [[T0HM, F10B]];
  let t0box = null;
  if (inWin(0)) { const w = tw(t0r); t0box = S.text('text', Math.max(x0 - 6, Math.min(x1 + 6 - w, X(0) - w / 2)), g.yl, t0r, 'sl-ax t0', { vc: true, title: `t₀, the recorded time ${T0LAB} ${ZONE}` }).box; ob.push(t0box); }

  /* 3 · keys: group captions at 0, row keys at 44; the selected row's band (accent wash + 2 px rule), rows the chart
     focus relates to (bhāva 1 / the Lagna, the Moon) a quieter band without the rule (the charts' own h-rel tint) */
  let gp = null;
  for (const r of g.rows) {
    const y = g.y[r.id], yc = y + g.h / 2;
    if (fr === r.id) S.add('back', `<rect class="sl-selb" x="${KX - 8}" y="${y}" width="${r3(x1 - (KX - 8))}" height="${g.h}"/><rect class="sl-selr" x="${KX - 8}" y="${y}" width="2" height="${g.h}"/>`);
    else if (rel.has(r.id)) { S.add('back', `<rect class="sl-rel" x="${KX - 8}" y="${y}" width="${r3(x1 - (KX - 8))}" height="${g.h}"/>`); S.count('related'); }
    if (r.group !== gp) { S.text('text', 0, yc, [[GROUP[r.group], F10B]], 'sl-g', { vc: true, lang: r.group === 'lagna' ? 'sa-Latn' : undefined, title: r.group === 'moon' ? `The Moon rows are in ${BASIS} (rule line: basis: chart)` : undefined }); gp = r.group; }
    const runs = r.group === 'lagna' && !r.msg ? [[r.key, FVB], [` ${HI ? r.nameHi : r.name}`, FV, 'nm']] : [[r.key, FV, 'nm']];
    if (!(r.msg && r.key === GROUP[r.group])) S.text('text', KX, yc, runs, 'sl-k', { vc: true, lang: r.group === 'lagna' && !r.msg ? LANG : 'sa-Latn', title: rowTitle(r) }); // (a lone message row: its group caption names it)
  }

  /* 4 · rows: segments (fills alternate from the recorded one), value labels at a + 3 in one rung per row. Labels never
     move: the probe passes behind them (step 8). Each segment's text is its cold choice at the reference window; mid-
     SHIFT the outgoing choice leaves and the incoming one arrives (labelPhase), and a label shows only while it fits,
     its opacity ramping with its margin (8 px at mid-SHIFT, none at either end), so f0 and f1 equal the cold renders. */
  const labels = []; const drawn = []; const ph = labelPhase(v);
  /* a label's opacity mid-SHIFT: its margin over the ramp (8 px at the SHIFT's middle, an interrupted SHIFT's ramp
     carried on: ph.ramp), eased back to the cold rule (fits: 1) over the SHIFT's first and last 30 % (smoothstep), so
     the first and last frames equal the cold renders with no step and nothing snaps */
  const fitOp = (need, w) => { if (need > w + 1e-9) return 0; if (!(ph.ramp > 0)) return 1; const soft = Math.min(1, (w - need) / ph.ramp); return soft + (1 - soft) * ph.cold; };
  for (const r of g.rows) {
    const y = g.y[r.id], yc = y + g.h / 2;
    if (r.msg) { labels.push({ x: x0 + 6, yc, runs: [[r.msg, F10]], cls: 'sl-msg', keep: true, rowId: r.id }); info.rows[r.id] = { msg: true, yc }; info.kinds[r.id] = 'msg'; S.count('messages'); continue; }
    const w = rowWin(r, v.wDisp);
    if (w === null) { labels.push({ x: x0 + 6, yc, runs: [[`more than ${D.cap} flips in ${wTxt(WINS[0])} · not listed`, F10]], cls: 'sl-msg', keep: true, rowId: r.id }); info.rows[r.id] = { msg: true, yc }; info.kinds[r.id] = 'msg'; S.count('messages'); continue; }
    const f = factOf(r, w); const all = segsOf(f, w); const wl = Math.min(Wd, w * MIN); const iRec = all.findIndex((s) => s.rec);
    const segs = all.filter((s) => s.b > -wl && s.a < wl).map((s) => ({ ...s, xa: X(Math.max(s.a, -wl)), xb: X(Math.min(s.b, wl)), par: Math.abs(s.i - iRec) % 2 === 0 ? 'a' : 'b', bd: s.rec ? 'a' : 'b' }));
    info.kinds[r.id] = 'segs';
    const dP = { a: '', b: '' };
    for (const s of segs) {
      const par = s.par; const segW = s.xb - s.xa;
      if (titles) S.add('fill', `<rect class="sl-seg p${par}" x="${r3(s.xa)}" y="${y + 1}" width="${r3(segW)}" height="${g.h - 2}"><title>${segTitle(r, f, s, w)}</title></rect>`);
      else dP[par] += tile(s.xa, y + 1, segW, g.h - 2);
      S.count('segments');
      const LA = pickLabel(r, s, v.refA, g.P); const LB = v.refA === v.refB ? LA : pickLabel(r, s, v.refB, g.P);
      const same = LA && LB ? LA.t === LB.t && LA.font === LB.font : !LA && !LB;
      const cands = same ? [[LA, 1]] : [[LA, ph.a], [LB, ph.b]]; let shown = null;
      for (const [L, o] of cands) { if (!L) continue; const op = o * fitOp(L.need, segW); if (op <= 0.02) continue; shown = { L, op }; }
      if (s.rec) info.recLabels[r.id] = !shown ? null : shown.op < 1 ? '~' : shown.L.t;
      if (shown) labels.push({ x: s.xa + 3, yc, runs: [[shown.L.t, shown.L.font]], cls: segCls(s.rec, shown.L.font, r), lang: shown.L.iast ? LANG : undefined, rowId: r.id, rec: s.rec, op: shown.op < 1 ? shown.op : undefined });
    }
    for (const p of ['a', 'b']) if (dP[p]) S.add('fill', `<path class="sl-seg p${p}" data-row="${r.id}" d="${dP[p]}"/>`);
    const clip = wl < Wd - 1 ? { wl, nul: nullWin(r, w) } : null; // (1 ms: a SHIFT's exp(log W) is not W exactly)
    if (clip && clip.nul) { // beyond the listed window: a “not listed” lane; its note fades in as the outer band opens (the midlines are geometry, step 6)
      const runs = [[`more than ${D.cap} flips in ${wTxt(clip.nul)}`, F10]]; const bw = x1 - X(wl); const need = tw(runs) + 12; const op = Math.max(0, Math.min(1, (bw - need) / 24));
      if (op > 0.02) labels.push({ x: X(wl) + 6, yc, runs, cls: 'sl-msg', keep: true, rowId: r.id, op: op < 1 ? op : undefined, note: 'R' });
      /* the earlier unlisted region says so too (the reason once, on the right), so the two read alike */
      const runsL = [['not listed', F10]]; const opL = Math.max(0, Math.min(1, (X(-wl) - x0 - tw(runsL) - 12) / 24));
      if (opL > 0.02) labels.push({ x: x0 + 6, yc, runs: runsL, cls: 'sl-msg', keep: true, rowId: r.id, op: opL < 1 ? opL : undefined, note: 'L' }); }
    info.rows[r.id] = { segs, all, f, w, y, clip, wl }; drawn.push(r);
  }
  for (const L of labels) {
    const t = S.text('text', L.x, L.yc, L.runs, L.cls, { vc: true, lang: L.lang }); S.count(L.keep ? 'messageTexts' : 'labels'); L.t = t;
    if (L.op !== undefined) { const a = S.L.text; a[a.length - 1] = a[a.length - 1].replace('<text ', `<text opacity="${r3(L.op)}" `); S.count('labelsFading'); } // a fading label carries its own opacity (no wrapper group: a SHIFT frame redraws every label)
    if (!L.keep) info.labels.push({ row: L.rowId, t: L.runs[0][0], x: r3(L.x), cls: L.cls });
    if (L.keep && L.rowId && info.rows[L.rowId]) info.rows[L.rowId][L.note === 'L' ? 'tbL' : 'tb'] = t.box; }

  /* 5 · the bracket row (H − 14 … H): the stability bracket of the shown rows (the slot charts' own spans are stated
     per chart: slotSpan), a 2 px --text-1 rule with end ticks (an arrowhead where it runs past the window), and one
     sentence under it that names its scope, the fact that sets each end, its unit and what it is: “Shown rows hold as
     recorded from D10 −6:01 to +2:33 D9 · min:s · a range, not a likelihood”. Its rungs drop the unit first, then
     leading words; the scope and the caveat stay on every rung. Nothing here follows the probe; pins and the probe
     stop above it. */
  const SB = stability(scopeFacts());
  /* the fold cue (a scrolling body: the footer ends the visible stack on a whole lane, and the overlay scrollbar is
     invisible at rest, so a clean edge would read as the stack's end): “↓ 3 more rows” in the footer row's key column,
     the rows under the fold named in its title, on every frame until the scroll reaches the end. The column is the
     cue's whether it shows or not, so the bracket's sentence and the pin tags never move with the scroll */
  const L0 = g.scroll ? x0 : 0;
  if (g.scroll) { ob.push([0, g.yT - 7, g.KR, g.yT + 7]); const fb = g.fold ? g.fold.below : [];
    if (fb.length) { const nm = fb.map((id) => rowName(ROW[id])); const runs = foldRuns(fb);
      S.text('brow', 0, g.yT, runs, 'sl-fold', { vc: true, title: `${fb.length} more ${fb.length === 1 ? 'row' : 'rows'} under the fold: ${nm.join(', ')}. Scroll the ladder to see ${fb.length === 1 ? 'it' : 'them'}; the facts list (↑ / ↓) moves through every row.` });
      S.count('foldCue'); info.fold = { below: fb.slice(), text: runs[0][0] }; } }
  if (SB) {
    const xa = Math.max(x0, X(SB.A)), xb = Math.min(x1, X(SB.B)); const openA = X(SB.A) < x0, openB = X(SB.B) > x1;
    const nA = off(SB.A), nB = off(SB.B); const who = scopeName(); const unit = OFFU(SB.A, SB.B);
    const tA = edgeExact(SB.ra.long, SB.A, SB.ra.f.prevLabel, SB.ra.f.prevWallMs, SB.ra.f.prevDay), tB = edgeExact(SB.rb.long, SB.B, SB.rb.f.nextLabel, SB.rb.f.nextWallMs, SB.rb.f.nextDay);
    const scopeT = who === 'Moon rows' ? `The Moon rows (${scopeFacts().map((x) => x.long).join(', ')})` : `The shown rows (${scopeFacts().map((x) => x.long).join(', ')})`;
    const tt = `${scopeT} hold their recorded values from the change in ${SB.ra.f.prevLabel}${dayTxt(SB.ra.f.prevDay)} (${SB.ra.long}) to the change in ${SB.rb.f.nextLabel}${dayTxt(SB.rb.f.nextDay)} (${SB.rb.long}) ${ZONE}, ${nA} to ${nB} (${unit}): a range, not a likelihood. ${tA}. ${tB}.`;
    const A = [[`${SB.ra.who} `, F10, 'w'], [nA, F10B, 'b']], B = [[nB, F10B, 'b'], [` ${SB.rb.who}`, F10, 'w']], cav = [' · a range, not a likelihood', F10, 'q'];
    const R = [[[`${who} hold as recorded from `, F10], ...A, [' to ', F10], ...B, [` · ${unit}`, F10, 'q'], cav],
      [[`${who} hold as recorded from `, F10], ...A, [' to ', F10], ...B, cav],
      [[`${who} as recorded: `, F10], ...A, [' to ', F10], ...B, cav],
      [[`${who}: `, F10], ...A, [' to ', F10], ...B, cav]];
    /* bare (the T-COMP blind read: no captions or legend) keeps the bracket's figures, the end facts and their offsets,
       without the sentence's scope, unit and caveat words: “D10 −6:01 to +2:33 D9” */
    const runs = BARE ? [...A, [' to ', F10], ...B] : R.find((r) => tw(r) <= g.W - L0) || R[R.length - 1]; const w = tw(runs); const cx = (xa + xb) / 2;
    const lo = Math.max(L0, openA ? x0 + 6 : 0), hi = (openB ? x1 - 6 : g.W) - w; // an open end's arrowhead keeps its own column clear; a scrolling body's key column is the fold cue's
    const parts = [{ x: hi >= lo ? Math.max(lo, Math.min(hi, cx - w / 2)) : Math.max(L0, Math.min(g.W - w, cx - w / 2)), runs, title: tt }];
    const nums = []; let text = '';
    for (const pt of parts) { const t = S.text('brow', pt.x, g.yT, pt.runs, BARE ? 'sl-say' : 'sl-say cap-t', { vc: true, title: pt.title }); /* bare hides .cap-t: the figures are not a caption */ ob.push(t.box); nums.push(...pt.runs.filter((r) => r[2] === 'b').map((r) => r[0])); text = pt.runs.map((r) => r[0]).join(''); }
    info.bracket = { A: SB.A, B: SB.B, xa, xb, openA, openB, nums: [nA, nB], drawn: nums, who: [SB.ra.who, SB.rb.who], scope: scopeFacts().map((x) => x.id), scopeName: who, text };
  }

  /* pin tags (T1-06: dash 2/2 --text-2 with “P1 +4:12”): always beside the pin, never further than PIN_NEAR (its
     nearest edge 3 or 8 px from the pin line), so a tag never reads as another mark's words; and PIN_CLR clear of every
     other text (the key line's and the bracket's sentences included). In order: the full form in the axis row on the
     side away from t₀ (a pin is a probe set down: its tag sits where the probe's readout sat), then the other side,
     then the key line, then the bracket row; then the index form (“P1”) in the same places. With no such place the tag
     is not drawn: the inspector's Pins list names every pin (pins within 18 px share one tag). Their places never
     depend on the probe: the readout passes over them (below). */
  const pinsIn = st.pins.map((ms, i) => ({ ms, i })).filter((p) => inWin(p.ms)).sort((a, b) => a.ms - b.ms);
  const tags = []; const spots = [];
  /* a tag's rows are the ones this state draws: beyond the polar limit there is no key line (its y is the tick row and
     the Lagna's message lane), so the axis row and the bracket row only; and no tag ever enters the tick row or a lane
     (the stack from the ticks' top to the last lane is one box every tag clears) */
  const tagRows = LAGNA_OK ? [g.yl, g.yLg, g.yT] : [g.yl, g.yT];
  ob.push([0, g.tk - 1, g.W, g.bot]);
  for (const p of pinsIn) { const x = X(p.ms); const T = tags[tags.length - 1]; if (T && x - T.x1 < 18) { T.ps.push(p); T.x1 = x; } else tags.push({ ps: [p], x0: x, x1: x }); }
  const tagForms = (T) => [[[T.ps.map((p) => `P${p.i + 1} ${off(p.ms)}`).join(' · '), F10M]], [[T.ps.map((p) => `P${p.i + 1}`).join(' · '), F10M]]];
  const placeTag = (T, forms, rowsY) => { const away = (T.x0 + T.x1) / 2 >= X(0) ? 1 : -1;
    for (const [form, runs] of forms.entries()) { const w = tw(runs);
      for (const y of rowsY) for (const sd of [away, -away]) for (const d of [0, PIN_NEAR - 3]) {
        const a = sd > 0 ? T.x1 + 3 + d : T.x0 - 3 - d - w; const b = plan(a, y, runs, 'start').box;
        if (b[0] >= 0 && b[2] <= g.W && !ob.some((o) => ov(b, o, PIN_CLR))) return { runs, spot: [a, y], box: b, form }; } }
    return null; };
  for (const T of tags) { const P0 = placeTag(T, tagForms(T), tagRows);
    if (!P0) { spots.push({ T, dropped: true }); continue; } ob.push(P0.box); spots.push({ T, ...P0 }); }
  /* each tag's second place, for while the readout passes over its axis place (the readout only takes the axis row):
     beside the pin by the same rule, in the axis row's other side or the key line or the bracket row, the full form
     then the index; fixed like the first (never on the probe), so a tag cross-fades between its two places. A second
     place the readout also covers fades with it; with none, the tag yields and the inspector's Pins list names it. */
  for (const sp of spots) { if (sp.dropped || sp.spot[1] !== g.yl) continue; const P1 = placeTag(sp.T, tagForms(sp.T), tagRows); if (P1) { ob.push(P1.box); sp.alt = P1; } }

  /* the probe's readout (in the top layer: the text layer, 740 nodes with all 16 Lagnas, then stays as it is through a
     scrub and only this text is redrawn): always beside the stem, 4 px from it, on the side away from t₀; it slides
     against t₀'s label and the plot's ends ± 6 px (a clamp: it never moves further than the stem does, and never
     jumps past anything). A pin tag or a tick label in its way yields: it fades as the readout comes within 12 px and
     is gone while the readout covers it (the readout is the one moving thing; the tag's place never changes). */
  let roBox = null; let roA = null;
  if (px !== null && trial) {
    const runs = [[stopLab(st.ms), F10B]]; const w = tw(runs); const side = st.ms > 0 ? 1 : -1;
    let a = side > 0 ? px + 4 : px - 4 - w;
    if (t0box) a = side > 0 ? Math.max(a, t0box[2] + 6) : Math.min(a, t0box[0] - 6 - w);
    a = Math.max(x0 - 6, Math.min(x1 + 6 - w, a)); roA = { a, px, side, runs };
    roBox = plan(a, g.yl, runs, 'start').box;
  }
  const yieldOp = (b, gap0) => { if (!roBox || b[1] >= roBox[3] || roBox[1] >= b[3]) return 1; const gap = Math.max(b[0] - roBox[2], roBox[0] - b[2]); return gap < gap0 ? 0 : Math.min(1, (gap - gap0) / 12); };
  const fade = (op, layer = 'text') => { if (op < 1) { const a = S.L[layer]; a[a.length - 1] = a[a.length - 1].replace('<text ', `<text opacity="${r3(op)}" `); } };
  const layerAt = (y) => (y === g.yT ? 'brow' : 'text'); // a tag on the bracket row moves with it
  for (const sp of spots) { const T = sp.T;
    const title = T.ps.map((p) => `Pin ${p.i + 1}: ${stopLab(p.ms)} ${ZONE}, ${off(p.ms)} from t₀ (${OFFU(p.ms)})`).join('; ');
    if (sp.dropped) { info.pinTags.push({ pins: T.ps.map((p) => p.i), px: [r3(T.x0), r3(T.x1)], dropped: true }); S.count('pinTagsDropped'); continue; }
    const op = yieldOp(sp.box, 2);
    const rec = { pins: T.ps.map((p) => p.i), px: [r3(T.x0), r3(T.x1)], x: r3(sp.spot[0]), y: sp.spot[1], row: sp.spot[1] === g.yl ? 'axis' : sp.spot[1] === g.yLg ? 'key' : 'bracket', form: sp.form ? 'index' : 'full' };
    const oa = op < 1 && sp.alt ? (1 - op) * yieldOp(sp.alt.box, 2) : 0;
    if (oa > 0) { S.text(layerAt(sp.alt.spot[1]), sp.alt.spot[0], sp.alt.spot[1], sp.alt.runs, 'sl-pt', { vc: true, title }); fade(oa, layerAt(sp.alt.spot[1])); S.count('pinTagsAlt');
      rec.alt = { x: r3(sp.alt.spot[0]), y: sp.alt.spot[1], t: sp.alt.runs[0][0], op: r3(oa) }; }
    if (op <= 0) { info.pinTags.push({ ...rec, yielded: true, box: sp.box }); S.count('pinTagsYielded'); continue; }
    S.text(layerAt(sp.spot[1]), sp.spot[0], sp.spot[1], sp.runs, 'sl-pt', { vc: true, title }); fade(op, layerAt(sp.spot[1]));
    S.count('pinTags'); info.pinTags.push(rec);
  }
  /* the off-window chip at its end of the plot, clear of the axis row's fixed texts */
  const axisB = () => ob.filter((b) => b[1] < g.yl + 6 && b[3] > g.yl - 6); const hits = (a, w) => axisB().find((b) => a - 6 < b[2] && b[0] - 6 < a + w);
  if (!inWin(st.ms)) {
    const after = st.ms > hi; const runs = [[after ? `Trial ${off(st.ms)} →` : `← Trial ${off(st.ms)}`, F10B]]; const w = tw(runs); let a = after ? x1 - w : x0;
    for (let i = 0, h; i < 8 && (h = hits(a, w)); i++) a = after ? h[0] - 6 - w : h[2] + 6;
    ob.push(S.text('top', a, g.yl, runs, 'sl-ro', { vc: true, title: `The trial time ${stopLab(st.ms)} ${ZONE} (${off(st.ms)}) lies outside the shown window; the slots still show it. An arrow key or a click brings the probe in.` }).box);
  }
  if (roA) { S.text('top', roA.a, g.yl, roA.runs, 'sl-ro', { vc: true, title: `Probe ${off(st.ms)} · ${stopLab(st.ms)} ${ZONE}` }); info.readout = { a: roA.a, px: roA.px, side: roA.side, box: roBox }; }

  /* the axis ticks and their labels (after the fixed texts: t₀, the pin tags, the chip; which labels show never depends
     on the probe: the readout only fades those it reaches). Mid-SHIFT the start window's ticks leave and the
     destination's arrive on the lane labels' REVEAL pair (labelPhase: a, b), ticks common to both stay. */
  { const two = v.shifting && v.refA !== v.refB && D.windows[v.refA] && D.windows[v.refB];
    const A = D.windows[two ? v.refA : v.ticksW].ticks, B = two ? D.windows[v.refB].ticks : null;
    const major = new Map(); for (const t of A.major) major.set(t.ms, { t, op: two ? ph.a : 1 });
    if (B) for (const t of B.major) { const m = major.get(t.ms); if (m) m.op = 1; else major.set(t.ms, { t, op: ph.b }); }
    const minor = new Map(); for (const ms of A.minor) minor.set(ms, two ? ph.a : 1);
    if (B) for (const ms of B.minor) minor.set(ms, minor.has(ms) ? 1 : ph.b);
    const opA = (op) => (op < 1 ? ` opacity="${r3(op)}"` : '');
    let last = null;
    for (const { t, op } of [...major.values()].sort((p, q) => p.t.ms - q.t.ms)) {
      if (t.ms < lo - 1e-6 || t.ms > hi + 1e-6 || op <= 0.02) continue; const x = X(t.ms);
      if (t.ms !== 0) S.line('line', [x, g.tk], [x, g.LT], 'sl-tick', jdA(t.ms) + opA(op)); S.count('ticks');
      if (t.ms === 0) continue;
      const runs = [[t.label, F10]]; let p = plan(x, g.yl, runs, 'middle');
      if (p.box[0] < x0 - 0.01) p = plan(x, g.yl, runs, 'start'); else if (p.box[2] > x1 + 0.01) p = plan(x, g.yl, runs, 'end');
      if (ob.some((b) => ov(p.box, b, 6)) || (last && ov(p.box, last, 8))) continue;
      last = p.box; const yo = yieldOp(p.box, 4) * op; if (yo <= 0.02) { S.count('tickLabelsYielded'); continue; }
      S.text('text', p.box[0], g.yl, runs, 'sl-ax', { vc: true }); fade(yo);
    }
    for (const [ms, op] of minor) { if (ms < lo || ms > hi || op <= 0.02) continue; const x = X(ms); S.line('line', [x, g.LT - 2.5], [x, g.LT], 'sl-tick', jdA(ms) + opA(op)); S.count('ticks'); } }
  if (roBox) ob.push(roBox);

  /* 6 · strokes, broken around every label: lane outlines (--line-strong, the Daśā lanes' edge), the band's tint over
     each lane's segments (two caution-wash steps: as recorded, differs) and its edges (--caution caps on the axis's
     tick row only, so no full-height line but a flip or a junction), flip edges, the junction columns
     (the sandhi's signature: one 1 px --text-3 column per instant shared by two or more rows, from the first member's
     top to the last's bottom, behind the lanes, so it shows in the gaps and passes behind the rows that do not flip
     there), t₀ (one continuous 1 px --text-1 line from the tick row through the last lane, over the lanes, broken only
     around labels), the “not listed” midlines, pins, the bracket */
  const boxes = S.boxes(1.5); const atX = (x) => boxes.filter((b) => b[0] <= x + 0.01 && b[2] >= x - 0.01); // (a vertical stroke at x is broken only by the boxes over x: the same pieces, fewer tests)
  const flips = []; const bot = g.bot - 1; // the last lane's fill ends 1 px above g.bot
  for (const r of drawn) { const I = info.rows[r.id]; const y = I.y;
    if (band && ub > ua) { const dP = { a: '', b: '' };
      for (const s of I.segs) { const a = Math.max(ua, s.xa), b = Math.min(ub, s.xb); if (!(b - a > 0.01)) continue;
        if (titles) S.add('fill', `<rect class="sl-bandl p${s.bd}" data-row="${r.id}" x="${r3(a)}" y="${y + 1}" width="${r3(b - a)}" height="${g.h - 2}"/>`); else dP[s.bd] += tile(a, y + 1, b - a, g.h - 2); }
      for (const p of ['a', 'b']) if (dP[p]) S.add('fill', `<path class="sl-bandl p${p}" data-row="${r.id}" d="${dP[p]}"/>`); }
    S.rect('line', x0 + 0.5, y + 1.5, g.P - 1, g.h - 3, 'sl-lane'); S.count('lanes');
    for (const s of I.segs) { if (!(s.a > -I.wl && s.a < I.wl)) continue; const x = X(s.a);
      S.line('line', [x, y + 1.5], [x, y + g.h - 1.5], 'sl-e', jdA(s.a)); S.count('flips'); flips.push([s.a, g.rows.indexOf(r)]); }
    if (I.clip) { const ym = Math.round(y + g.h / 2) + 0.5;
      /* each unlisted region's midline starts one gap clear of its note (no stub before the text) and is drawn only where
         it is at least 12 px long */
      for (const [a, b] of [[I.tbL ? I.tbL[2] + 6 : x0 + 1, X(-I.clip.wl) - 2], [I.tb ? I.tb[2] + 6 : X(I.clip.wl) + 2, x1 - 1]]) if (b - a >= 12) S.broken('line', [a, ym], [b, ym], boxes, 'sl-mid'); S.count('clippedRows'); } }
  for (const G of sharedFlips(flips)) { const x = X(G.ms); const ra = g.rows[G.idx[0]], rb = g.rows[G.idx[G.idx.length - 1]]; const ya = g.y[ra.id] + 1, yb = g.y[rb.id] + g.h - 1;
    const n0 = S.strokes.length; S.broken('back', [x, ya], [x, yb], atX(x), 'sl-jn', `${jdA(G.ms)} data-jn="${G.idx.map((j) => g.rows[j].id).join(' ')}"`);
    S.count('junctions'); info.junctions.push({ ms: G.ms, rows: G.idx.map((j) => g.rows[j].id), ya, yb, pieces: S.strokes.length - n0 });
    if (titles) { const jk = `${G.ms}|${G.idx.map((j) => g.rows[j].id).join(' ')}`; let jt = jnTitles.get(jk);
      if (jt === undefined) { const ch = (() => { for (const j of G.idx) { const I = info.rows[g.rows[j].id]; const s = I && I.segs.find((q) => q.a === G.ms); if (s && s.la) return s.la; } return null; })();
        jnTitles.set(jk, (jt = esc(`Junction: ${G.idx.map((j) => rowShort(g.rows[j])).join(', ')} change within 1 ms of each other, in ${ch || '—'} ${ZONE} (${off(G.ms)})`))); }
      S.add('hit', `<rect class="sl-rugh" x="${r3(x - 2)}" y="${ya}" width="4" height="${r3(yb - ya)}"><title>${jt}</title></rect>`); } }
  if (band) for (const ms of [-U_MS, U_MS]) if (ms > lo && ms < hi) { S.line('line', [X(ms), g.tk - 1], [X(ms), g.LT], 'sl-ub', jdA(ms)); S.count('bandEdges'); } // caps on the axis
  for (const r of g.rows) { const I = info.rows[r.id]; if (I && I.msg && I.tb && I.tb[2] + 6 < x1) S.broken('line', [I.tb[2] + 6, Math.round(I.yc) + 0.5], [x1, Math.round(I.yc) + 0.5], boxes, 'sl-mid'); }
  if (inWin(0)) { const n0 = S.strokes.length; S.broken('line', [X(0), g.tk], [X(0), bot], atX(X(0)), 'sl-t0', jdA(0)); S.count('t0'); info.t0 = X(0); info.t0Pieces = S.strokes.length - n0; }
  for (const p of pinsIn) { S.broken('line', [X(p.ms), g.tk], [X(p.ms), g.bot + 2], atX(X(p.ms)), 'sl-pin', `${jdA(p.ms)} data-pin="${p.i + 1}"`); S.count('pins'); }
  if (info.bracket) { const b = info.bracket; const yL = g.yL; // a 2 px rule centred on yL; end ticks rise 2.5 px above it
    S.line('brow', [b.xa, yL], [Math.max(b.xb, b.xa + 0.01), yL], 'sl-br');
    const arrow = (xt, d) => { S.line('brow', [xt + 4 * d, yL - 3], [xt + 0.75 * d, yL], 'sl-bra'); S.line('brow', [xt + 0.75 * d, yL], [xt + 4 * d, yL + 3], 'sl-bra'); }; // open: the rule runs on past the window
    if (!b.openA) S.line('brow', [X(b.A), yL - 3.5], [X(b.A), yL + 1], 'sl-br', jdA(b.A)); else arrow(x0, 1);
    if (!b.openB) S.line('brow', [X(b.B), yL - 3.5], [X(b.B), yL + 1], 'sl-br', jdA(b.B)); else arrow(x1, -1);
    S.count('bracket'); }

  /* 7 · selection: the probed segment of the selected row gets the lane grammar's 1.5 px accent outline; the hover
     REVEAL group sits under the probe (applyHover fills it: an inset --text-3 outline, opacity only) */
  if (fr && px !== null && info.rows[fr] && info.rows[fr].segs) { const I = info.rows[fr]; const s = I.segs.find((x) => x.a <= st.ms && st.ms < x.b);
    if (s && s.xb - s.xa > 3) { S.rect('ink', s.xa + 0.75, I.y + 1.75, s.xb - s.xa - 1.5, g.h - 3.5, 'sl-sel', 1.5); S.count('selected'); } }
  S.add('ink', '<g class="sl-rv"></g>');

  /* 8 · the probe: the now-pin shape (2 px stem, 7 × 3 head overhanging 3 px), the only accent ink in the lanes. Labels
     never move for it (DESIGN §4.7 rule 3) and it never breaks: it runs whole from the head to under the last lane,
     and only what it crosses is knocked out of it: a short label's glyphs (a mask of those glyphs with a 1.5 px halo,
     so it passes behind each label exactly as the chart's .ko numerals sit over the hatch); a lane's message (a
     sentence) its whole box and 2 px around it, so a sentence is never cut through. */
  if (px !== null) {
    const top = g.LT - 3, pb = g.bot + 3;
    const ko = S.texts.filter((t) => t.box[0] - 1.5 < px + 1 && t.box[2] + 1.5 > px - 1 && t.box[3] + 1.5 > top + 3 && t.box[1] - 1.5 < pb);
    const d = `M${r3(px - 3.5)} ${top}H${r3(px + 3.5)}L${r3(px + 1)} ${top + 3}V${r3(pb)}H${r3(px - 1)}V${top + 3}Z`;
    S.add('ink', `<path class="sl-probe"${ko.length ? ' mask="url(#sl-pk)"' : ''} d="${d}" data-jd="${jdAt(st.ms)}"/>`); S.count('probe'); if (ko.length) S.count('probeKnockouts', ko.length);
    const mask = ko.map((t) => { const runs = runsOf.get(t) || [[t.s, FV]]; const op = labels.find((L) => L.t === t); const o = op && op.op !== undefined ? ` opacity="${r3(op.op)}"` : '';
      if (/\bsl-msg\b/.test(t.cls || '')) return `<rect data-ko="${esc(t.s)}" x="${r3(t.box[0] - 2)}" y="${r3(t.box[1] - 1)}" width="${r3(t.box[2] - t.box[0] + 4)}" height="${r3(t.box[3] - t.box[1] + 2)}"${o}/>`;
      return `<text data-ko="${esc(t.s)}" x="${r3(t.x0)}" y="${r3(t.base)}"${o}>${runs.map(([s, f]) => { const [wt, sz] = f.split(' '); return `<tspan font-weight="${wt}" font-size="${sz}">${esc(s.replace(/^ +| +$/g, (m) => ' '.repeat(m.length)))}</tspan>`; }).join('')}</text>`; }).join('');
    info.probe = { px, top, bot: pb, head: [px - 3.5, top, px + 3.5, top + 3], ko: ko.map((t) => ({ s: t.s, box: t.box })), mask: ko.length ? `<mask id="sl-pk" maskUnits="userSpaceOnUse" x="0" y="0" width="${g.W}" height="${g.H}"><rect width="${g.W}" height="${g.H}" fill="#fff"/><g class="ko sl-pkg">${mask}</g></mask>` : '' };
  }
  /* the bracket row's group goes last, in the kit's last layer (hit), as one <g>: its texts keep their order (the
     kit's plan check reads the texts by layer, then by creation) */
  for (const t of S.texts) if (t.layer === 'brow') t.layer = 'hit';
  S.L.hit.push(`<g class="sl-brow">${S.L.brow.join('')}</g>`); delete S.L.brow;
  S.info = info; S.X = X; S.lo = lo; S.hi = hi; S.v = v;
  return S;
}

/* ---------------------------------------------------------------------------------------------
   Spoken forms: the probe's aria-valuetext, the row lists (§1.7 “Copy as text”), the live region. Every fact on screen
   is spoken (the ladder's rows and, collapsed, the slot charts' own Lagna), the one that changes at the probe first.
   --------------------------------------------------------------------------------------------- */
const allFacts = () => [...shownRows(), ...slotOnly()];
const MOON_ROWS = ['moonSign', 'moonNakshatra', 'moonPada'];
/** The probe's aria-valuetext, re-read on every step, so short: the offset and clock, then only the facts that change
    at the probe or differ from the recorded time (the change first), then how many others are as recorded. The full
    list is the facts listbox (each option's label) and the polite live region on settle. */
function valueText(ms) {
  const parts = []; let same = 0; const differs = (r) => { const a = holdOf(r, ms), b = holdOf(r, 0); return !a || !b || a.v !== b.v; };
  for (const r of allFacts()) {
    if (r.id === 'moonNakshatra' || r.id === 'moonPada' || r.msg) continue; let t, fl, df, n = 1; // a message row never changes (it is in the spoken list)
    if (r.id === 'moonSign') { const s = holdOf(r, ms), p = holdOf(ROW.moonPada, ms); t = `Moon ${s ? SIGNS[s.v].iast : unknownTxt(r)}${p ? `, ${names(ROW.moonPada, p.v).full}` : ''}`; fl = MOON_ROWS.some((id) => flipsAt(ROW[id], ms)); df = MOON_ROWS.some((id) => differs(ROW[id])); n = MOON_ROWS.length; }
    else { const s = holdOf(r, ms); t = `${r.spoken} ${s ? names(r, s.v).full : unknownTxt(r)}`; fl = flipsAt(r, ms); df = differs(r); }
    if (fl || df) parts.push({ t: fl ? `${t} (flips here)` : t, fl: fl ? 1 : 0 }); else same += n;
  }
  parts.sort((a, b) => b.fl - a.fl);
  const rest = !same ? '' : parts.length ? `; ${same} other${same > 1 ? 's' : ''} as recorded` : `all ${same} facts as recorded`;
  return `${ms === 0 ? 'the recorded time' : spokenOff(mSec(ms))}, ${stopLab(ms)}: ${parts.map((p) => p.t).join(', ')}${rest}`;
}
/** One spoken line per shown row (K.a11y: the spoken list and Copy as text): its values over the window, each with
    its span by its clock labels, the recorded one marked. */
function rowLine(r) {
  if (r.msg) return `${rowName(r)}: ${r.msg}${r.why ? ` (${r.why})` : ''}`;
  const it = rowItems(r);
  if (!it) return `${rowName(r)}: more than ${D.cap} flips in ${wTxt(WINS[0])}, not listed`;
  return `${rowName(r)}, ${wTxt(it.w)}${it.short ? ` (beyond it more than ${D.cap} flips${it.nul ? ` in ${wTxt(it.nul)}` : ''})` : ''}: ${it.items.map(srItem).join('; ')}`;
}
/** The instrument's spoken list, from data (never from the drawing): what it shows, the bar, every row, the bracket,
    the Daśā seed's drift. It follows the window, the expansion and the chart; the probe has its own value text. */
function a11yLines() {
  const L = [`Sandhi Ladder: which facts of the chart may differ within the birth-time uncertainty U ${UTS} of ${T0LAB} ${ZONE}, on the birthplace clock; window ${wTxt(st.w)}.`];
  if (LAGNA_OK) { const by = { stable: [], unstable: [], belowResolution: [] };
    for (const k of SHODASHA) { const f = SUF[k]; if (f) by[f.status].push(f.status === 'unstable' ? `${k} (${f.changes === null ? 'more than 16 changes' : `${f.changes.length} change${f.changes.length > 1 ? 's' : ''}`})` : k); }
    L.push(`Varga Lagnas within U ${UTS}: ${[['holds', by.stable], ['changes', by.unstable], ['below resolution (its recorded sign lasts under 2U)', by.belowResolution]].filter(([, a]) => a.length).map(([w, a]) => `${w}: ${a.join(', ')}`).join('; ')}.`);
    if (ALL16) L.push(`All 16 varga Lagnas hold as recorded from ${off(ALL16.A)} (${ALL16.ra.long}, the change in ${ALL16.ra.f.prevLabel}${dayTxt(ALL16.ra.f.prevDay)}) to ${off(ALL16.B)} (${ALL16.rb.long}, the change in ${ALL16.rb.f.nextLabel}${dayTxt(ALL16.rb.f.nextDay)}), ${OFFU(ALL16.A, ALL16.B)}.`); }
  else L.push(`Varga Lagnas: their flips are not listed beyond the polar limit${W_LAGNA ? ` (${W_LAGNA})` : ''}; the slot charts draw each trial chart's own Lagna.`);
  for (const r of shownRows()) L.push(rowLine(r));
  const SB = stability(scopeFacts());
  if (SB) L.push(`${scopeName() === 'Moon rows' ? 'The Moon rows' : 'The shown rows'} hold their recorded values from ${off(SB.A)} (${SB.ra.long}, the change in ${SB.ra.f.prevLabel}${dayTxt(SB.ra.f.prevDay)}) to ${off(SB.B)} (${SB.rb.long}, the change in ${SB.rb.f.nextLabel}${dayTxt(SB.rb.f.nextDay)}), ${OFFU(SB.A, SB.B)}: a range, not a likelihood.`);
  if (!st.expanded) for (const k of D.slots) L.push(slotSpanLine(k));
  if (st.pins.length) L.push(`Pins: ${st.pins.map((ms, i) => `P${i + 1} ${off(ms)}, ${stopLab(ms)}`).join('; ')}.`);
  L.push(dashaSpoken());
  return L;
}
let a11ySig = ''; // K.a11y.set rewrites the list: only when it changed
function setA11y() { const L = a11yLines(); const sig = L.join('\n'); if (sig === a11ySig) return; a11ySig = sig; K.a11y.set(ID, L); }
function factsAt(ms) { const o = {}; for (const r of allFacts()) { const s = holdOf(r, ms); o[r.id] = s ? names(r, s.v).full : unknownTxt(r); } return o; }
const factsNow = () => factsAt(st.ms);
/** The live region's sentence for a step from facts prev to facts now at ms: the facts on screen by id (a slot-only
    varga's Lagna too: beyond the polar limit D1 and D9 are not rows); a fact that left the screen since the last
    announcement (the ladder collapsed) is not spoken. */
function announceText(prev, now, ms) {
  const ch = Object.keys(now).filter((k) => now[k] !== prev[k] && rowOf(k)).map((k) => ({ r: rowOf(k), fl: flipsAt(rowOf(k), ms) ? 1 : 0, v: now[k] })).sort((a, b) => b.fl - a.fl).map(({ r, fl, v }) => `${r.spoken} ${v}${fl ? ' (flips here)' : ''}`);
  return ch.length ? `${ms === 0 ? 'Recorded time' : `Trial ${off(ms)}`}, ${stopLab(ms)}: ${ch.join(', ')}` : '';
}
function announce() {
  const o = body() && body().querySelector('.sl-ov'); if (!o) return; const live = o.querySelector('[data-sl="live"]'); const now = factsNow(); const prev = st.announced; st.announced = now; if (!prev) return;
  const txt = document.activeElement && document.activeElement.classList.contains('sl-slider') ? '' : announceText(prev, now, st.ms); // the slider's own value text speaks
  if (live.textContent !== txt) live.textContent = txt; // cleared when nothing changed: a stale sentence is never re-read
}
/** Self-check of the spoken path (round 1: a slot-only fact crashed the announcement at a slot Lagna flip, so the
    audits never ran): at every flip [ / ] can reach in every window, collapsed and expanded, at every stop where a
    slot chart's own Lagna or the Moon's sign differs from the stop before (the trial charts' changes, which also
    cover the slot-only Lagnas beyond the polar limit, where no flip is listed), and at the stops either side of each,
    every fact spoken resolves to a row and the value text and the announcement build. */
function selfCheck() {
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); const bad = []; let n = 0; const ex0 = st.expanded;
  const trialEdges = new Set(); for (let i = 1; i < STOPS.length; i++) { if (PT.Mo.D1.s[i] !== PT.Mo.D1.s[i - 1]) trialEdges.add(STOPS[i]); for (const k of D.slots) if (PT.As[k] && PT.As[k].s[i] !== PT.As[k].s[i - 1]) trialEdges.add(STOPS[i]); }
  try {
    for (const ex of LAGNA_OK ? [false, true] : [false]) { st.expanded = ex; const seen = new Set();
      const edges = new Set(trialEdges); for (const w of WINS) for (const f of flipsOf(w)) edges.add(f);
      for (const f of edges) for (const d of [-1, 0, 1]) { const i = stopIndex(f) + d; if (i < 0 || i >= STOPS.length || seen.has(i)) continue; seen.add(i);
        const ms = STOPS[i], pm = STOPS[Math.max(0, i - 1)]; n++;
        try { const now = factsAt(ms); for (const k of Object.keys(now)) if (!rowOf(k)) bad.push(`${k} at ${off(ms)}: no row`); valueText(ms); announceText(factsAt(pm), now, ms); }
        catch (e) { bad.push(`${off(ms)}${ex ? ' (all 16)' : ''}: ${String(e && e.message || e)}`); } } }
  } finally { st.expanded = ex0; }
  V.spokenChecked = n; V.trialEdges = trialEdges.size; if (bad.length) err(`instrument ${ID}: the spoken path fails at ${bad.length} stop(s): ${bad.slice(0, 3).join('; ')}`);
}

/* ---------------------------------------------------------------------------------------------
   DOM. The card body holds the SVG (re-built per frame; each layer is replaced only when its markup changed; every
   layer aria-hidden: the overlay speaks) and a persistent overlay: the probe slider (the tab stop, focus kept across
   frames), the facts listbox over the row keys, the bar toolbar over the cells, the row lists and a polite live region.
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
const cardOpen = () => K.card.open(ID);
const LAYERS = ['back', 'fill', 'line', 'ink', 'text', 'top', 'hit']; // (hit: the junctions' title strips, apart from the readout in top, so a probe step rewrites neither)
function paint(el, S, label) {
  const L = S.L; const P = { defs: L.defs.join('') }; for (const k of LAYERS) P[k] = L[k].join('');
  const old = el.querySelector(':scope > .empty.err'); if (old) old.remove();
  let svg = el.querySelector(':scope > svg.inst');
  if (!svg || svg.getAttribute('width') !== String(S.W) || svg.getAttribute('height') !== String(S.H) || !st.parts) {
    const tmp = document.createElement('div');
    tmp.innerHTML = `<svg class="inst" width="${S.W}" height="${S.H}" viewBox="0 0 ${S.W} ${S.H}" role="img" aria-label="${esc(label)}" aria-describedby="sl-${ID}" data-inst="${ID}"><defs>${P.defs}</defs>${LAYERS.map((k) => `<g class="l-${k}" aria-hidden="true">${P[k]}</g>`).join('')}</svg>`;
    const neu = tmp.firstElementChild; if (svg) svg.replaceWith(neu); else el.insertBefore(neu, el.firstChild); st.parts = P; return neu;
  }
  if (P.defs !== st.parts.defs) svg.querySelector(':scope > defs').innerHTML = P.defs;
  for (const k of LAYERS) if (P[k] !== st.parts[k]) svg.querySelector(`:scope > g.l-${k}`).innerHTML = P[k];
  if (svg.getAttribute('aria-label') !== label) svg.setAttribute('aria-label', label);
  st.parts = P; return svg;
}
/** A scrolling body's footer: the bracket row's layer moves up to sit right under the last lane the body shows whole
    (a translate, no relayout), over a backing in the card's surface down to the visible bottom, so the visible lanes
    are always whole and the bracket's sentence stays in view. With no whole lane between the stack's top rows and a
    footer, the backing alone hides the lane cut by the fold and the sentence waits at its own place. Scrolled to the
    end, everything is at its own place. */
/** The footer's place at a scroll position: top, the bottom of the last lane the body shows whole with the footer row
    under it (the stack is exact when it scrolls: the bracket row's own top is the last lane's bottom), or of the axis
    row when no lane fits above the footer (1280 × 720: the footer and its cue, not a lane that reads as the last);
    mask when not even that fits (only the cut lane is hidden, the footer's texts wait); below, the rows under the fold
    (hidden by the footer's backing or past the visible bottom): the fold cue names them. */
function foldOf(g, sTop, cH) {
  const y0 = g.yBr - BG, vb = sTop + cH, rowH = g.H - y0;
  const ends = [g.LT, ...g.rows.map((r) => g.y[r.id] + g.h)].filter((b) => b > sTop + 1); // (the axis row's bottom too: a body too short for a lane and the footer shows the footer, never a lane with no cue under it)
  let top = Math.max(-Infinity, ...ends.filter((b) => b <= vb - rowH)); let mask = false;
  if (!(top > -Infinity)) { mask = true; top = Math.max(-Infinity, ...ends.filter((b) => b <= vb)); if (!(top > -Infinity)) top = vb; } // only the cut lane is hidden
  if (vb >= g.H - 0.5) { top = y0; mask = false; } // scrolled to the end: at its own place
  const below = mask ? [] : g.rows.filter((r) => g.y[r.id] + g.h > top + 0.5).map((r) => r.id);
  return { y0, vb, rowH, top, mask, below, sig: below.join(',') };
}
function pinFoot() {
  const el = body(); const g = st.g; const svg = el && el.querySelector(':scope > svg.inst'); const lay = svg && svg.querySelector(':scope > g.l-hit > g.sl-brow'); if (!lay) return;
  const bg = lay.querySelector('.sl-browbg');
  if (!g.scroll || !bg) { lay.style.transform = ''; lay.classList.remove('sl-mask'); st.foot = null; return; }
  const sTop = el.scrollTop; const F = foldOf(g, sTop, el.clientHeight); const { y0, vb, rowH, mask, top } = F;
  /* the fold cue (build) names the rows under the fold at the scroll the frame was drawn for: a scroll that changes them
     redraws the frame (a cold frame, then the settle audits), never a stale cue */
  if (g.fold && F.sig !== g.fold.sig && !st.foldRedraw) { st.foldRedraw = true; try { render({}); } finally { st.foldRedraw = false; } settleSoon(); return; }
  const dy = mask ? vb - g.H : top - y0; const hb = r3(Math.max(rowH, vb - top));
  lay.style.transform = dy ? `translateY(${r3(dy)}px)` : ''; lay.classList.toggle('sl-mask', mask);
  const yb = r3(mask ? top - dy : y0); if (bg.getAttribute('y') !== String(yb) || bg.getAttribute('height') !== String(hb)) { bg.setAttribute('y', yb); bg.setAttribute('height', hb); }
  st.foot = top < g.H - rowH - 0.5 || mask ? { top, mask } : null; st.sTop = sTop; st.footTop = top;
  ringFit();
}
/* ---------------------------------------------------------------------------------------------
   Keyboard focus in a scrolling body. The body rests only at its snap points (html: the stack's top and each lane's
   option box top, proximity snapping, clamped to the scroll range): a raw scroll delta between two of them snaps back.
   So a focused control is brought into view by moving to the rest stop nearest the current scroll at which its lane is
   whole above the pinned footer (keepInView), and every focus ring is cut at the footer's top (ringBoxes): a ring never
   lies on the footer's row, its fold cue or its bracket sentence.
   --------------------------------------------------------------------------------------------- */
/** A facts-list option's 24 px box top (content px): 3 px above its lane, its snap point. */
const optTop = (g, id) => g.y[id] + g.h / 2 - 12;
/** The shortest body that can show a lane whole above the footer: the option box's 3 px above it, the lane, the footer's
    row (38 px). Shorter (a window under every DESIGN size), no control can come into view and none is moved. */
const kbdMin = (g) => 3 + g.h + (g.H - (g.yBr - BG));
/** The scroll positions a scrolling body of client height cH rests at: its snap points clamped to the scroll range. */
function restStops(g, cH) { const max = Math.max(0, g.H - cH); return [...new Set([0, ...g.rows.map((r) => Math.max(0, Math.min(max, optTop(g, r.id))))])].sort((a, b) => a - b); }
/** What a focused overlay control needs whole in view: an option its box top and its lane; a bar cell its box; the probe
    slider a whole lane, any (its column runs through every lane). */
function wantOf(g, n) {
  if (n.classList.contains('sl-opt') && g.y[n.dataset.row] !== undefined) return { a: optTop(g, n.dataset.row), b: g.y[n.dataset.row] + g.h };
  if (n.classList.contains('sl-cb')) { const a = parseFloat(n.style.top); return { a, b: a + 24 }; }
  if (n.classList.contains('sl-slider')) return { lane: true };
  return null;
}
/** Whether want is whole in view at scroll s, the footer's top at ft: between the top edge and the footer's top. */
function inViewAt(g, s, ft, want) {
  return want.lane ? g.rows.some((r) => g.y[r.id] >= s - 0.01 && g.y[r.id] + g.h <= ft + 0.01) : want.a >= s - 0.01 && want.b <= ft + 0.01;
}
/** The scroll at which want is whole in view in a body of client height cH: s itself when it is a rest stop and shows
    it, else the rest stop nearest s that does (a scroll between stops is not kept: a layout change re-snaps it, as
    when the rows change under the focus), null when none does (a body too short for one lane and its footer).
    ftOf(t): the footer's top at scroll t (foldOf) and stops the rest stops (the audit's walk passes both, memoised). */
function viewScroll(g, cH, s, want, ftOf = (t) => foldOf(g, t, cH).top, stops = restStops(g, cH)) {
  if (stops.some((t) => Math.abs(t - s) < 0.5) && inViewAt(g, s, ftOf(s), want)) return s; let best = null;
  for (const t of stops) if (inViewAt(g, t, ftOf(t), want) && (best === null || Math.abs(t - s) < Math.abs(best - s))) best = t;
  return best;
}
/** The probe slider's and the options' boxes and rings in a scrolling body at scroll s, the footer's top at ft (content
    px). The boxes keep their size (I6: 24 px; an option's top is its snap point and never moves); the ring, drawn
    inside the box (html: ::after, inset by --sl-cut at the bottom), ends at the footer's top: box [top, bottom], ring
    bottom rb, hid. The slider's column runs over the lanes the body shows above the footer (its box at least 24 px
    tall); a ring whose lane is not whole above the footer is hidden, as its lane is (the footer's backing covers a cut
    lane); a key on it brings it back (keepInView). */
function ringBoxes(g, s, ft) {
  const t = Math.max(g.LT - 3, s), b = Math.max(t, Math.min(g.bot + 3, ft));
  return { slider: { box: [t, Math.max(b, t + 24)], rb: b, hid: b - t < g.h - 0.01 },
    opt: (id) => { const a = optTop(g, id), rb = Math.max(a, Math.min(a + 24, ft)); return { box: [a, a + 24], rb, hid: rb - a < g.h + 3 - 0.01 }; } };
}
/** The boxes and rings as ringBoxes says, at the scroll pinFoot last read (no layout read here: a scrub step runs it);
    without a scroll the slider's column is the lanes' and no ring is cut. */
function ringFit() {
  const g = st.g; const el = body(); const o = el && el.querySelector(':scope > .sl-ov'); if (!g || !o) return; const sl = o.querySelector(':scope > .sl-slider');
  const set = (n, R) => { const top = `${r3(R.box[0])}px`, h = `${r3(R.box[1] - R.box[0])}px`, cut = R.box[1] - R.rb > 0.001 ? `${r3(R.box[1] - R.rb)}px` : '';
    if (n.style.top !== top) n.style.top = top; if (n.style.height !== h) n.style.height = h; if (n.style.getPropertyValue('--sl-cut') !== cut) { if (cut) n.style.setProperty('--sl-cut', cut); else n.style.removeProperty('--sl-cut'); }
    if (n.classList.contains('sl-hid') !== R.hid) n.classList.toggle('sl-hid', R.hid); };
  if (!g.scroll || st.sTop === undefined) { if (sl) set(sl, { box: [g.LT - 3, g.bot + 3], rb: g.bot + 3, hid: false });
    if (st.ringClip) { st.ringClip = false; for (const n of o.querySelectorAll('.sl-opt')) { const a = optTop(g, n.dataset.row); set(n, { box: [a, a + 24], rb: a + 24, hid: false }); } } return; }
  const R = ringBoxes(g, st.sTop, st.footTop); if (sl) set(sl, R.slider);
  for (const n of o.querySelectorAll('.sl-opt')) set(n, R.opt(n.dataset.row)); st.ringClip = true;
}
/** A control the keyboard focused (or acted on) in a scrolling body comes whole into view above the footer: the body
    moves to the rest stop viewScroll names (then the footer and the rings follow at once, pinFoot), and two frames
    later the drawing is read back: the body still rests there and the control's ring lies between the top edge and
    the footer, unless a pointer or the wheel scrolled it since. */
function keepInView(n) {
  const el = body(); const g = st.g; if (!el || !n || !g || !g.scroll || !el.classList.contains('sl-scroll') || !n.isConnected) return;
  const want = wantOf(g, n); if (!want) return; const cH = el.clientHeight, cur = el.scrollTop; if (cH < kbdMin(g)) { st.kbdView = null; return; } const s = viewScroll(g, cH, cur, want);
  if (s === null) { err(`instrument ${ID}: keyboard focus on ${n.dataset.row || n.className} has no rest stop in a ${cH} px body that shows it above the footer`); return; }
  st.userScroll = false; st.kbdView = { n, s }; /* (st.kbd is the slot charts' keyboard house ring) */ if (Math.abs(s - cur) > 0.5) { el.scrollTop = s; pinFoot(); }
  requestAnimationFrame(() => requestAnimationFrame(() => { if (st.userScroll || document.activeElement !== n) return; const e2 = body(); if (!e2 || !st.g || !st.g.scroll) return;
    const at = e2.scrollTop; if (Math.abs(at - s) > 0.5) { err(`instrument ${ID}: keyboard focus on ${n.dataset.row || n.className}: the body came to rest at ${r3(at)}, not ${r3(s)} (a raw scroll the snap undid?)`); return; }
    const bad = ringOutOfView(e2, n); if (bad) err(`instrument ${ID}: keyboard focus on ${n.dataset.row || n.className}: ${bad}`); }));
}
/** Read from the page: a focused control's ring (its box less the cut at its bottom; a bar cell's ring 3 px outside its
    box) between the body's top edge and the top of the pinned footer's backing (the footer's row, its cue and its
    sentence), not hidden, and tall enough to frame its lane; null when it is. */
function ringOutOfView(el, n) {
  const q = el.getBoundingClientRect(), r = n.getBoundingClientRect(); const top = q.top + el.clientTop; const bg = el.querySelector(':scope > svg.inst .sl-browbg'); const fb = bg && bg.getBoundingClientRect();
  if (!fb) return 'the footer is not drawn'; const g = st.g; const cb = n.classList.contains('sl-cb'); const out = cb ? 3 : 0;
  const rt = r.top - out, rb = r.bottom + out - (parseFloat(n.style.getPropertyValue('--sl-cut')) || 0);
  if (n.classList.contains('sl-hid')) return 'its ring is hidden';
  if (rt < top - 0.5) return `its ring starts ${r3(top - rt)} px above the body's top edge`;
  if (rb > fb.top + 0.5) return `its ring runs ${r3(rb - fb.top)} px into the footer row (“${(el.querySelector('svg.inst text.sl-fold') || { textContent: '' }).textContent}”)`;
  if (rb - rt < (cb ? 24 : g.h) - 0.5) return `its ring is ${r3(rb - rt)} px tall, under its lane`;
  return null;
}
/** The keyboard's walk at every scrolling height (audit; the gate's own loads are 900 px tall, where nothing scrolls):
    for each body client height from the shortest that holds a lane and the footer (kbdMin, 38 px) to one under
    the stack, the facts list ↓ to its last row and ↑ back, End, Home, then the probe, a bar cell and the first row
    again, each step from the scroll the last one left. Every step comes to rest at a snap point (proximity snapping
    keeps it), with the focused control whole between the top edge and the pinned footer: an option's ring from its
    box top to the footer's top at most, framing its whole lane; the probe's ring over at least one whole lane; a bar
    cell's 24 px box; every box 24 px at least (I6), no ring hidden, none on the footer's row. Read from foldOf and
    ringBoxes at each height, not from viewScroll's own test. Cached per row set (the walk is the same at every width). */
function focusWalk() {
  const key = `${shownRows().map((r) => r.id).join(',')}|${LAGNA_OK}`; if (st.walk && st.walk.key === key) return st.walk;
  const bad = []; let heights = 0, steps = 0, moves = 0; const need = geometryAt(1000, 1000, 100000).need;
  for (let cH = kbdMin(geometryAt(1000, 1000, 0)); cH < need; cH++) {
    const g = geometryAt(1000, 1000, cH); if (!g.scroll) { bad.push(`${cH} px: the stack (${g.need}) does not scroll`); continue; } heights++;
    const stops = restStops(g, cH); const ids = g.rows.map((r) => r.id); let s = 0; const memo = new Map(); const ftOf = (t) => { let v = memo.get(t); if (v === undefined) { v = foldOf(g, t, cH).top; memo.set(t, v); } return v; };
    const mid = stops.length > 1 && stops[1] - stops[0] > 1 ? (stops[0] + stops[1]) / 2 : null; // a scroll between two stops (the user's, or a layout change's)
    const seq = [...ids, ...ids.slice(0, -1).reverse(), ids[ids.length - 1], ids[0], 'slider', ...LAGNA_OK ? ['cell'] : [], ids[0], ...mid === null ? [] : [...ids, 'slider'].map((k) => ({ k, from: mid }))];
    for (const q of seq) { steps++; const k = q.k || q; if (q.from !== undefined) s = q.from;
      const want = k === 'slider' ? { lane: true } : k === 'cell' ? { a: g.yBar + g.hBar / 2 - 12, b: g.yBar + g.hBar / 2 + 12 } : { a: optTop(g, k), b: g.y[k] + g.h };
      const s0 = s; const t = viewScroll(g, cH, s, want, ftOf, stops); const at = () => `${cH} px body, ${k} after scroll ${r3(s0)}`;
      if (t === null) { bad.push(`${at()}: no rest stop shows it`); continue; }
      if (!stops.includes(t)) bad.push(`${at()}: rests at ${r3(t)}, not a snap point (${stops.join(' ')})`);
      if (t !== s) moves++; s = t; const ft = ftOf(s); const R = ringBoxes(g, s, ft); // (ftOf: foldOf's own top, memoised per scroll)
      if (!(ft > s)) { bad.push(`${at()}: the footer is over the top edge (${r3(ft)} ≤ ${r3(s)})`); continue; }
      if (k === 'slider') { const { box: [a], rb: b, hid } = R.slider; const whole = g.rows.filter((r) => g.y[r.id] >= a && g.y[r.id] + g.h <= b).length;
        if (hid || a < s - 0.01 || b > ft + 0.01 || !whole || R.slider.box[1] - a < 24 - 0.01) bad.push(`${at()}: the probe's ring ${r3(a)}–${r3(b)}${hid ? ' hidden' : ''} (box to ${r3(R.slider.box[1])}) with ${whole} whole lanes, the view ${r3(s)}–${r3(ft)}`); }
      else if (k === 'cell') { if (want.a < s - 0.01 || want.b > ft + 0.01) bad.push(`${at()}: the bar cell's box ${want.a}–${want.b} is not in the view ${r3(s)}–${r3(ft)}`); }
      else { const { box: [a, z], rb: b, hid } = R.opt(k); const y = g.y[k];
        if (hid || a < s - 0.01 || b > ft + 0.01 || y < a || y + g.h > b + 0.01 || z - a < 24 - 0.01) bad.push(`${at()}: its ring ${r3(a)}–${r3(b)}${hid ? ' hidden' : ''} (box to ${r3(z)}), its lane ${y}–${y + g.h}, the view ${r3(s)}–${r3(ft)} (the footer's top)`); } } }
  st.walk = { key, heights, steps, moves, bad }; return st.walk;
}
function overlay(el) {
  if (!el) return null; let o = el.querySelector(':scope > .sl-ov'); if (o) return o;
  o = document.createElement('div'); o.className = 'sl-ov';
  o.innerHTML = `<div class="sl-bar" role="toolbar" aria-label="${esc(`Varga Lagnas within the birth-time uncertainty ${UT}`)}"></div>
    <div class="sl-facts" role="listbox" aria-label="Facts on the ladder"></div>
    <div class="sl-slider" role="slider" tabindex="0" aria-label="Trial birth time" aria-orientation="horizontal"></div>
    <div class="sr-only" role="status" aria-live="polite" data-sl="live"></div>`;
  el.appendChild(o); wireOverlay(o); return o;
}
const holdTxt = (r, s) => (s ? `${names(r, s.v).full}, ${s.trial ? `from the ${s.src} chart (no span listed)` : spanText(s.span)}` : unknownTxt(r));
const optLabel = (r) => `${rowName(r)}: ${holdTxt(r, holdOf(r, st.ms))}`;
function syncOverlay(cold) {
  const el = body(); const o = overlay(el); const g = st.g, S = st.S; if (!o || !g || !S) return; const fr = focusRow(); const act = document.activeElement;
  const bar = o.querySelector('.sl-bar'); const bsig = S.info.cells.map((c) => `${c.k}${r3(c.x)}`).join(',');
  if (bar.dataset.sig !== bsig) { const had = bar.contains(act);
    bar.innerHTML = S.info.cells.map((c, i) => `<button type="button" class="sl-cb" data-k="${c.k}" tabindex="${i === st.barI ? 0 : -1}" aria-label="${esc(c.title)}" style="left:${r3(c.x)}px;top:${c.y + c.h / 2 - 12}px;width:${r3(c.w)}px;height:24px"></button>`).join('');
    bar.dataset.sig = bsig; if (had && bar.children[st.barI]) { st.syncing = true; try { bar.children[st.barI].focus({ preventScroll: true }); } finally { st.syncing = false; } } }
  bar.querySelectorAll('.sl-cb').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === fr)));
  const fx = o.querySelector('.sl-facts'); const rows = g.rows; if (!rows.some((r) => r.id === st.optId)) st.optId = rows[0].id;
  const fsig = rows.map((r) => `${r.id}@${g.y[r.id]}`).join(',') + `|${g.h}`;
  if (fx.dataset.sig !== fsig) { const had = fx.contains(act);
    fx.innerHTML = rows.map((r) => `<div role="option" class="sl-opt" id="sl-o-${r.id}" data-row="${r.id}" tabindex="${r.id === st.optId ? 0 : -1}" style="left:${KX - 6}px;top:${r3(g.y[r.id] + g.h / 2 - 12)}px;width:${g.KR + 6 - (KX - 6)}px;height:24px"></div>`).join('');
    fx.dataset.sig = fsig; if (had) { const n = fx.querySelector(`[data-row="${st.optId}"]`); if (n) { st.syncing = true; try { n.focus({ preventScroll: true }); } finally { st.syncing = false; } } } }
  fx.querySelectorAll('.sl-opt').forEach((n) => n.setAttribute('aria-selected', String(n.dataset.row === fr)));
  if (cold) labelOptions(); else { const n = fx.contains(act) ? act : null; if (n && n.dataset.row) n.setAttribute('aria-label', optLabel(ROW[n.dataset.row])); } // the focused option is current on every frame
  const sl = o.querySelector('.sl-slider'); const P = S.info.probe; const x = P ? P.px : st.ms < S.lo ? g.x0 : g.x0 + g.P;
  sl.style.left = `${r3(x - 12)}px`; ringFit(); sl.classList.toggle('off', !P);
  const s = mSec(st.ms); sl.setAttribute('aria-valuemin', String(Math.min(-st.w * 60, s))); sl.setAttribute('aria-valuemax', String(Math.max(st.w * 60, s)));
  sl.setAttribute('aria-valuenow', String(s)); sl.setAttribute('aria-valuetext', valueText(st.ms));
}
function labelOptions() { const o = body() && body().querySelector('.sl-ov'); if (!o) return; o.querySelectorAll('.sl-opt').forEach((n) => n.setAttribute('aria-label', optLabel(ROW[n.dataset.row]))); }
/** Hover REVEAL (opacity only: --dur-fast in, --dur-quick out): the hovered segment's 1 px --text-3 frame (a fill
    path, on the lane's own edge, so the band and the lane fill keep their colour) and the row key's --bg-hover; a
    hovered bar cell's 1 px --text-3 ring (1 px outside the cell, so it reads on every cell texture); and the keys of
    the rows a hovered slot object relates to (the Lagna → the Lagna rows, the Moon → the Moon rows). */
function applyHover(instant) {
  const svg = body() && body().querySelector('svg.inst'); const gR = svg && svg.querySelector('g.sl-rv'); if (!gR || !st.g || !st.S) return; const h = st.hover; const g = st.g;
  const ring = (x0, y0, x1, y1) => `<path class="sl-rvo" fill-rule="evenodd" d="M${r3(x0)} ${r3(y0)}H${r3(x1)}V${r3(y1)}H${r3(x0)}Z M${r3(x0 + 1)} ${r3(y0 + 1)}V${r3(y1 - 1)}H${r3(x1 - 1)}V${r3(y0 + 1)}Z"/>`;
  let html = '', key = '';
  if (h && h.cell) { const c = st.S.info.cells.find((x) => x.k === h.cell); if (c) { html += ring(c.x - 2, c.y - 2, c.x + c.w + 2, c.y + c.h + 2); key += `c${c.k}${r3(c.x)}`; } }
  else if (h && g.y[h.id] !== undefined) { const y = g.y[h.id]; key += `${h.id}|${y}|${h.s ? `${r3(h.s.xa)}-${r3(h.s.xb)}` : ''}`;
    html += `<rect class="sl-rvk" x="${KX - 8}" y="${y}" width="${g.KR + 6 - (KX - 8)}" height="${g.h}"/>`;
    if (h.s && h.s.xb - h.s.xa > 3) html += ring(h.s.xa, y + 1, h.s.xb, y + g.h - 1); }
  const RV = K.bus.state.reveal; const fk = RV && RV.kind === 'fact' ? RV.key : null; // a fact REVEAL (a slot's As token, a bar cell): its own row and cell
  const rv = fk ? new Set(g.y[fk] !== undefined ? [fk] : []) : rowsFor(RV, g.rows); const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.revealRows = [...rv];
  if (fk && !(h && h.cell === fk)) { const c = st.S.info.cells.find((x) => x.k === fk); if (c) { html += ring(c.x - 2, c.y - 2, c.x + c.w + 2, c.y + c.h + 2); key += `|c${c.k}${r3(c.x)}`; } }
  V.revealCell = fk && st.S.info.cells.some((x) => x.k === fk) ? fk : null;
  for (const id of rv) if (!h || h.id !== id) { html += `<rect class="sl-rvk" x="${KX - 8}" y="${g.y[id]}" width="${g.KR + 6 - (KX - 8)}" height="${g.h}"/>`; key += `|r${id}@${g.y[id]}`; }
  if (!html) { gR.querySelectorAll('.on').forEach((r) => r.classList.remove('on', 'now')); gR.dataset.key = ''; return; }
  if (gR.dataset.key === key && !instant) return; gR.dataset.key = key;
  gR.innerHTML = html; const rs = gR.querySelectorAll('rect, path');
  if (instant) rs.forEach((r) => r.classList.add('on', 'now')); else { rs.forEach((r) => getComputedStyle(r).opacity); rs.forEach((r) => r.classList.add('on')); }
}
/** REVEAL in a chart (opacity only): the token id shown, every other token dims. */
function markReveal(svg, id) {
  svg.classList.toggle('sl-rv', !!id); svg.querySelectorAll('.sl-rv-on').forEach((e) => e.classList.remove('sl-rv-on')); if (!id) return; let on = false;
  for (const t of svg.querySelectorAll('text.tk, text.mk, path.arw, text.dg, line.ll')) { if (t.classList.contains('tk')) on = t.textContent === id; if (on) t.classList.add('sl-rv-on'); }
}
/** What the current REVEAL shows in the chart of varga k: a graha (slot hover, a Moon row: the Moon), the Lagna (bhāva 1
    or the As token; a Lagna row or bar cell: its own varga's chart only). */
function revealFor(k) {
  const rv = K.bus.state.reveal; if (!rv) return null;
  if (rv.kind === 'graha') return rv.id; if (rv.kind === 'house') return rv.h === 1 ? 'As' : null;
  if (rv.kind === 'fact') { const r = ROW[rv.key]; if (!r) return null; if (r.group === 'moon') return 'Mo'; if (r.group === 'lagna') return r.id === k ? 'As' : null; }
  return null;
}
function slotReveal() {
  document.querySelectorAll(`${SLOT_SEL}, .sl-ichart`).forEach((el) => el.querySelectorAll('svg.chart').forEach((svg) => markReveal(svg, revealFor(el.dataset.key))));
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.slotRevealed = [...document.querySelectorAll(SLOT_SEL)].map((el) => `${el.dataset.key}:${[...el.querySelectorAll('svg.chart:last-of-type .tk.sl-rv-on')].map((t) => t.textContent).join('+')}`);
}

/* ---------------------------------------------------------------------------------------------
   Render: a frame (cold, a SCRUB frame, a SHIFT frame or the SHIFT's lite landing). Audits run on settle (§1.11).
   --------------------------------------------------------------------------------------------- */
let ruleHtml = '';
/** The probe's knock-out mask lives in a 0 × 0 SVG of the overlay (outside the drawing, so the drawing's text audits see
    only the drawn labels); it is written before the drawing that references it. */
function setMask(el, html) {
  const o = overlay(el); if (!o) return; let m = o.querySelector(':scope > svg.sl-mk');
  if (!m) { o.insertAdjacentHTML('afterbegin', '<svg class="sl-mk" width="0" height="0" aria-hidden="true" focusable="false"><defs></defs></svg>'); m = o.querySelector(':scope > svg.sl-mk'); }
  const d = m.firstElementChild; if (d.__h !== html) { d.innerHTML = html || ''; d.__h = html; }
}
function render(o = {}) {
  const el = body(); if (!el || !cardOpen() || !el.clientWidth) return;
  { const rows = shownRows(); const sc = Math.floor(el.clientHeight) < stackNeed(rows.length, groupsOf(rows)); // a body shorter than the stack scrolls (before the width is read: a scrollbar takes it)
    if (el.classList.contains('sl-scroll') !== sc) el.classList.toggle('sl-scroll', sc); }
  const g = geometry(el);
  const run = !o.view && !o.cold && (K.motion.frame !== null || K.motion.active.has(`${ID}:shift`)); const L0 = st.shiftLog;
  const mid = run && st.view && st.view.shifting; // a redraw mid-SHIFT keeps the SHIFT's frame
  const pend = run && !mid && L0 && L0.to === st.w && st.wDisp !== st.w; // a SHIFT started, its first frame not drawn yet: a redraw (a probe step in the same frame) draws that first frame, never the destination
  const v = o.view || (mid ? st.view : pend ? shiftView(st.wDisp, L0.fromWd, st.w, L0.refA, 0, L0.carry) : o.lite ? { ...coldView(), lite: true } : coldView());
  const cks = checks();
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); const spec = ruleSpec(cks); const rh = K.rule.line(spec);
  if (rh !== ruleHtml || !ruleEl.firstChild) { ruleEl.innerHTML = rh; fitRuleLine(ruleEl, spec); ruleHtml = rh; } // (a collapse empties the rule line)
  if (K.rule.withhold(ID, el, cks, 'beside it')) {
    /* fail closed, and say only what is true: the probe goes back to t₀ through the normal path, so the slots, the
       inspector, the status bar and the caption all show the recorded chart the message names (T-EQ then runs on a
       consistent state) */
    const sp = el.querySelector('.empty.err > span'); if (sp) sp.innerHTML = sp.innerHTML.replace(/The table beside it is the engine's output\./, 'The charts above and the inspector show the chart at the recorded time.');
    const was = st.ms; st.S = null; st.parts = null; st.ms = 0; st.hover = null;
    if (!st.withheld || was !== 0) { st.withheld = true; if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; } drawSlots('cut'); chrome(); settleSoon(); }
    return;
  }
  st.withheld = false;
  const S = build(g, v); const g0 = st.g; st.g = g; st.view = v; st.S = S;
  /* the readout never jumps: between two painted frames it moves no further than the stem (same side, same size) */
  { const R = S.info.readout, L = st.lastRo; const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {});
    if (R && L && R.side === L.side && L.W === g.W && L.P === g.P) { V.readoutSteps = (V.readoutSteps || 0) + 1;
      if (Math.abs(R.a - L.a) > Math.abs(R.px - L.px) + 0.51) err(`instrument ${ID}: the readout moved ${r3(R.a - L.a)} px while the stem moved ${r3(R.px - L.px)} (it slides, never jumps)`); }
    st.lastRo = R ? { a: R.a, px: R.px, side: R.side, W: g.W, P: g.P } : null; }
  if (st.hover && st.hover.s) { const I = S.info.rows[st.hover.id]; st.hover.s = (I && I.segs && I.segs.find((q) => q.a === st.hover.s.a)) || null; }
  setMask(el, S.info.probe && S.info.probe.mask);
  const svg = paint(el, S, `Sandhi Ladder: ${g.rows.length} facts against the birthplace clock, ${v.shifting ? wTxt(st.w) : wShown(v.wDisp)} around ${T0HM} ${ZONE}; ${U_MIN ? `caution band ±${U_MIN} min` : 'U 0: the time is recorded exact'}`);
  pinFoot(); syncOverlay(!!o.cold && !v.lite); if (st.hover || K.bus.state.reveal) applyHover(true);
  /* a layout change (a resize, all 16 Lagnas on or off) under keyboard focus: the focused control comes back into view
     once this frame is drawn (keepInView), unless the user had scrolled it away */
  if (g.scroll && (!g0 || g0.H0 !== g.H0 || g0.need !== g.need)) { const a = document.activeElement; if (a && el.contains(a) && a.closest('.sl-ov') && a.matches(':focus-visible') && !st.userScroll) queueMicrotask(() => keepInView(a)); }
  if (o.force || o.cold) svg.getBoundingClientRect();
  if (o.audit) audit();
}
/** Settle after input: 150 ms after the last step; under reduced motion in the next frame (after the slots' own frame),
    so a step lands whole and nothing changes after it (§1.6). */
function settleSoon() { if (window.__perfRun) return; clearTimeout(st.settle); clearTimeout(st.settle2); cancelAnimationFrame(st.settleRaf);
  if (K.motion.reduced()) st.settleRaf = requestAnimationFrame(settle); else st.settle = setTimeout(settle, 150); }
/** Settle, in two tasks so a resumed scrub never waits on the audits: first the landing frame's titles, option labels,
    spoken lists and the live region (a full cold render); then, in the next task unless input resumed, the audits. */
function settle() {
  if (st.S && st.view && st.view.lite) render({ cold: true }); else if (st.S) labelOptions();
  announce(); setA11y(); st.settle2 = setTimeout(() => { audit(); auditEq(); auditWithheld(); }, 0);
}
/** While withheld, the slots, the inspector, the caption and the status bar say the recorded time (the message's claim). */
function auditWithheld() {
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); if (!st.withheld) { V.withheldConsistent = null; return; } V.window = st.w; V.probeMs = st.ms;
  const bad = []; if (st.ms !== 0) bad.push(`probe at ${off(st.ms)}`);
  document.querySelectorAll('.slot-h .r2').forEach((r) => { if (r.querySelector('.trial') || /Trial/.test(r.textContent)) bad.push(`slot head “${r.textContent.trim()}”`); });
  if (document.querySelector('.status .sl-trial')) bad.push('status bar trial item'); const cap = capEl(); if (cap && cap.classList.contains('trial')) bad.push('card caption');
  const pos = document.querySelector('.inspector .hero .pos'); if (pos && pos.textContent.indexOf(T0LAB) !== 0) bad.push(`inspector hero ${pos.textContent}`);
  V.withheldConsistent = !bad.length; if (bad.length) err(`instrument ${ID}: withheld, yet not at the recorded time: ${bad.join('; ')}`);
}
/** Whether n is wholly on screen as the page opens: inside the viewport and inside every clipping ancestor's box at
    its scrollTop 0 (the inspector's body, the canvas), not hidden. */
function onScreen(n) {
  if (!n || n.hidden || !n.getClientRects().length || getComputedStyle(n).visibility === 'hidden') return false;
  const r = n.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; let top = r.top, bot = r.bottom;
  for (let a = n.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (!/(auto|scroll|hidden)/.test(cs.overflowY)) continue;
    const q = a.getBoundingClientRect(); top += a.scrollTop; bot += a.scrollTop; if (top < q.top - 0.5 || bot > q.bottom + 0.5) return false; }
  return top >= -0.5 && bot <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
}
/** Audits: the kit's instrument audit (overlap, clipping, crossings, T-TIME, T-COUNT, nodes), then this page's own. */
function audit() {
  const el = body(); const svg = el && el.querySelector('svg.inst'); const S = st.S; if (!svg || !S) return;
  const g = st.g, v = st.view;
  K.audit.instrument(ID, svg, S, { expect: { barCells: LAGNA_OK ? 16 : 0 } });
  const V = window.__verify.instruments[ID]; const bad = (m) => err(`instrument ${ID}: ${m}`);
  /* the columns (T1-06): P = 826 at 1440, 666 at 1280 (row keys 200, 40 right margin) */
  const wantP = SPEC_P[innerWidth]; if (wantP !== undefined && g.P !== wantP) bad(`plot width P = ${g.P}, spec ${wantP} at ${innerWidth}`);
  /* T-COUNT: segments per row = the changes inside the row's drawn span + 1 (a clipped row: inside its listed window) */
  let rowsChecked = 0, clippedRows = 0;
  for (const r of g.rows) { const I = S.info.rows[r.id]; if (!I || !I.segs) continue; const wl = I.wl;
    const want = I.f.changes.filter((ch) => ch.atMs > -wl && ch.atMs < wl).length + 1; const got = I.segs.length; rowsChecked++; if (I.clip) clippedRows++;
    const ts = tilesOf(svg, 'sl-seg', r.id, I.y + 1); const drawnN = ts.every((t) => t[0] === t[0]) ? ts.length : -1; // (a broken tile: −1)
    if (got !== want || drawnN !== want) bad(`T-COUNT ${r.id}: ${drawnN} segments drawn, ${want} expected (changes + 1 inside ${off(-wl)} … ${off(wl)})`); }
  for (const c of S.info.cells) { const f = SUF[c.k]; if (!f || f.status !== c.s) bad(`T-COUNT bar ${c.k}: drawn ${c.s}, engine ${f && f.status}`); }
  /* T-COUNT junctions (T1-06 “one full-height column per shared flip”): from the listed changes of the drawn rows,
     every instant shared (within 1 ms) by two or more rows has exactly one column, spanning its first member's top
     to its last member's bottom and crossing every member's lane */
  const want = []; { const fl = [];
    g.rows.forEach((r, i) => { const I = S.info.rows[r.id]; if (!I || !I.segs) return; const wr = rowWin(r, v.wDisp); const f = factOf(r, wr); const wl = Math.min(v.wDisp, wr) * MIN;
      for (const ch of f.changes) if (ch.atMs > -wl && ch.atMs < wl) fl.push([ch.atMs, i]); });
    fl.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let G = null;
    for (const [ms, i] of fl) { if (G && ms - G.ms <= 1) G.idx.add(i); else { G = { ms, idx: new Set([i]) }; want.push(G); } } }
  const groups = want.filter((G) => G.idx.size > 1); const cols = new Map();
  for (const n of svg.querySelectorAll('line.sl-jn')) { const k = `${n.dataset.jd}|${n.dataset.jn}`; const c = cols.get(k) || { rows: n.dataset.jn.split(' '), ys: [] }; c.ys.push([+n.getAttribute('y1'), +n.getAttribute('y2')]); cols.set(k, c); }
  if (cols.size !== groups.length) bad(`T-COUNT junctions: ${cols.size} columns drawn, ${groups.length} shared flips`);
  for (const G of groups) { const ids = [...G.idx].sort((a, b) => a - b).map((i) => g.rows[i].id); const c = [...cols.values()].find((x) => x.rows.join(' ') === ids.join(' '));
    if (!c) { bad(`junction at ${off(G.ms)} (${ids.join(', ')}) has no column`); continue; }
    for (const id of ids) { const y = g.y[id]; if (!c.ys.some(([a, b]) => a <= y + 2 && b >= y + g.h - 2)) bad(`junction at ${off(G.ms)} does not cross the ${id} lane`); } }
  const texts = [...svg.querySelectorAll('text')].map((t) => { const b = t.getBBox(); return { s: t.textContent, cls: t.getAttribute('class') || '', box: [b.x, b.y, b.x + b.width, b.y + b.height] }; });
  /* the probe: whole from the head to under the last lane; its head clear of every label; every label its stem crosses
     is knocked out of it (the mask holds exactly those glyphs: the one registered exception to “strokes never cross
     text”), so it is never cut */
  const P = S.info.probe; let probeHits = 0, knocked = 0;
  if (P) { for (const t of texts) if (ov(P.head, t.box)) { probeHits++; bad(`probe head touches “${t.s}”`); }
    const col = texts.filter((t) => ov([P.px - 1, P.top + 3, P.px + 1, P.bot], t.box));
    const ks = P.ko.map((k) => k.s); const mk = [...document.querySelectorAll('#sl-pk [data-ko]')].map((t) => t.getAttribute('data-ko').replace(/\u00a0/g, ' '));
    for (const t of col) if (!ks.includes(t.s)) { probeHits++; bad(`probe stem crosses “${t.s}” without a knock-out`); }
    if (mk.join('|') !== ks.join('|').replace(/\u00a0/g, ' ')) bad(`probe mask holds “${mk.join('” “')}”, expected “${ks.join('” “')}”`);
    const pe = svg.querySelector('path.sl-probe'); if (ks.length && pe.getAttribute('mask') !== 'url(#sl-pk)') bad('probe crosses labels without its mask');
    if ((pe.getAttribute('d').match(/M/g) || []).length !== 1) bad('the probe is drawn in pieces'); knocked = ks.length; }
  /* SCRUB constancy (DESIGN §4.7 rule 3): the lane labels, the pin tags and the bracket row equal the probe-free frame's */
  let scrubChecked = 0;
  if (P && !v.shifting) { const S2 = build(g, { ...v, noProbe: true });
    /* (a pin tag's second place shows only while the readout covers its first: the tags are compared by their first
       places, and the second place is fixed, checked below, never on the probe) */
    const altB = new Set(S.info.pinTags.filter((t) => t.alt).map((t) => `${t.alt.x}|${t.alt.t}`));
    const sig = (X) => JSON.stringify([X.info.labels, X.info.pinTags.map((t) => [t.pins, t.x, t.y, t.row]), X.texts.filter((t) => t.box[1] >= g.bot - 0.01 && !altB.has(`${r3(t.x0)}|${t.s}`)).map((t) => [t.s, r3(t.box[0]), r3(t.box[1])])]);
    scrubChecked = S.info.labels.length; if (sig(S) !== sig(S2)) bad('SCRUB: a lane label, a pin tag’s place or the bracket row differs from the probe-free frame (moved, shortened or dropped for the probe)'); }
  /* the readout beside the stem: 4 px from it on the side away from t₀, or slid against t₀'s label or a plot end (never
     past anything); a pin tag yields (is not drawn) only while the readout covers it */
  const RO = S.info.readout;
  if (RO) { const want = RO.side > 0 ? RO.px + 4 : RO.px - 4 - (RO.box[2] - RO.box[0]);
    if (Math.abs(RO.a - want) > 0.01) { const t0b = texts.find((t) => t.cls === 'sl-ax t0'); const atT0 = t0b && (RO.side > 0 ? Math.abs(RO.a - (t0b.box[2] + 6)) < 0.6 : Math.abs(RO.box[2] - (t0b.box[0] - 6)) < 0.6);
      const atEnd = Math.abs(RO.a - (g.x0 - 6)) < 0.01 || Math.abs(RO.box[2] - (g.x0 + g.P + 6)) < 0.01; if (!atT0 && !atEnd) bad(`readout at ${r3(RO.a)}, not beside the stem (${r3(want)}) nor slid against t₀'s label or a plot end`); } }
  for (const T of S.info.pinTags.filter((t) => t.yielded)) { const gap = RO ? Math.max(T.box[0] - RO.box[2], RO.box[0] - T.box[2]) : Infinity; if (!(RO && T.box[1] < RO.box[3] && RO.box[1] < T.box[3] && gap < 2)) bad(`pin tag P${T.pins.map((i) => i + 1).join('·P')} yielded with no readout over it`); }
  /* the readout is the probe stop's §1.4.7 label (generator), the off-window chip names the trial offset; t₀ keeps its label */
  const ro = texts.filter((t) => t.cls === 'sl-ro');
  if (st.ms !== 0) { const inW = st.ms >= S.lo && st.ms <= S.hi; const want0 = inW ? stopLab(st.ms) : null;
    if (inW ? !ro.some((t) => t.s === want0) : !ro.some((t) => t.s.indexOf(`Trial ${off(st.ms)}`) >= 0)) bad(`readout ${ro.map((t) => t.s).join(' / ') || 'missing'} ≠ ${inW ? want0 : `Trial ${off(st.ms)}`}`); }
  else if (ro.length) bad('a readout at the recorded time');
  if (0 >= S.lo && 0 <= S.hi && !texts.some((t) => t.cls === 'sl-ax t0' && t.s === T0HM)) bad('t₀ has no label');
  /* pin tags: every pin in the window has exactly one tag record (drawn, yielded to the readout, or not drawn for want
     of a place beside it); a drawn tag reads “P1 −1:00” (its index alone only in its index form) and sits beside its
     own pin line, read from the drawing: its nearest edge within PIN_NEAR px of it; every pin is named in the
     inspector's Pins list (with its offset), so a tag that is not drawn still names its pin */
  const pinsIn = st.pins.map((ms, i) => ({ ms, i })).filter((p) => p.ms >= S.lo && p.ms <= S.hi); const tagged = S.info.pinTags.flatMap((t) => t.pins);
  const quiet = S.info.pinTags.filter((t) => t.yielded || t.dropped).flatMap((t) => t.pins); let pinTagsNear = 0;
  for (const p of pinsIn) { const n = tagged.filter((i) => i === p.i).length; if (n !== 1) bad(`pin ${p.i + 1} has ${n} tags`);
    const T = S.info.pinTags.find((t) => t.pins.includes(p.i)); const want = T && T.form === 'index' ? `P${p.i + 1}` : `P${p.i + 1} ${off(p.ms)}`; // the index form only where the full one has no place
    if (!quiet.includes(p.i) && !texts.some((t) => t.cls === 'sl-pt' && t.s.split(' · ').includes(want))) bad(`pin ${p.i + 1}'s tag does not read “${want}”`); }
  for (const n of svg.querySelectorAll('text.sl-pt')) { const ids = [...n.textContent.matchAll(/P(\d+)/g)].map((m) => m[1]); const bb = n.getBBox(); const xs = [];
    for (const id of ids) for (const l of svg.querySelectorAll(`line.sl-pin[data-pin="${id}"]`)) xs.push(+l.getAttribute('x1'));
    if (!xs.length) { bad(`pin tag “${n.textContent}” has no pin line drawn`); continue; }
    const gap = Math.min(...xs.map((x) => (x < bb.x ? bb.x - x : x > bb.x + bb.width ? x - (bb.x + bb.width) : 0)));
    if (gap > PIN_NEAR + 0.5) bad(`pin tag “${n.textContent}” sits ${r3(gap)} px from its pin line (at most ${PIN_NEAR})`); else pinTagsNear++; }
  const insPins = st.booted && !BARE && (!K.bus.state.focus || K.bus.state.focus.kind === 'fact') ? document.querySelector('.inspector [data-pins]') : undefined;
  if (insPins !== undefined && st.pins.length) { if (!insPins) bad('the inspector has no Pins list');
    else st.pins.forEach((ms, i) => { const dd = insPins.querySelector(`dd[data-pin="${i + 1}"]`); if (!dd || dd.textContent.replace(/\u00a0/g, ' ').indexOf(off(ms)) < 0) bad(`the inspector's Pins list does not name pin ${i + 1} at ${off(ms)}`); }); }
  /* the bracket: its scope (the shown rows, exactly: every listed row is in it and nothing else), one sentence under
     it that names the scope, both end facts, both numbers and the caveat (every rung) */
  const b = S.info.bracket; const sb = stability(scopeFacts());
  const listed = g.rows.filter((r) => !r.msg && factOf(r, WINS[0])).map((r) => r.id);
  if (b && sb) { if (b.A !== sb.A || b.B !== sb.B) bad('bracket is not the intersection of the shown rows');
    if (b.scope.join(',') !== listed.join(',')) bad(`bracket scope ${b.scope.join(', ')} ≠ the shown listed rows ${listed.join(', ')}`);
    { if (b.drawn.join('|') !== b.nums.join('|')) bad(`bracket numbers ${b.drawn.join(' / ')} ≠ ${b.nums.join(' / ')}`); // bare included: its figures stay
      const bt = texts.filter((t) => /\bsl-say\b/.test(t.cls) && t.box[1] >= g.yL).map((t) => t.s.replace(/\u00a0/g, ' ')).join(' ');
      if (bt !== b.text.replace(/\u00a0/g, ' ')) bad(`bracket row reads “${bt}”, built “${b.text}”`);
      for (const w of [...b.who, ...BARE ? [] : [b.scopeName, 'a range, not a likelihood']]) if (bt.indexOf(w) < 0) bad(`bracket sentence does not name “${w}”`); } }
  else if (sb) bad('bracket missing');
  /* the slot charts as recorded (the inspector states each): the span equals the intersection of the chart's Lagna and
     graha sign windows, and every probe stop inside it draws the recorded signs in that chart */
  let slotSpans = 0; const insNow = st.booted && !BARE && !!document.querySelector('.inspector'); // the inspector exists once the page has booted (chrome)
  if (!slotsHidden() && insNow && (!K.bus.state.focus || K.bus.state.focus.kind === 'fact')) for (const k of D.slots) { const sb2 = slotSpan(k); const dd = document.querySelector(`.inspector dd[data-slot="${k}"]`);
    if (!dd) { bad(`the inspector does not state the ${k} chart's span`); continue; } slotSpans++;
    const t = dd.textContent.replace(/\u00a0/g, ' '); const want = [sb2.ka || sb2.kb ? slotOffs(sb2) : slotSpanTxt(sb2), ...(sb2.ka ? [sb2.ra.f.prevLabel] : []), ...(sb2.kb ? [sb2.rb.f.nextLabel] : [])];
    if (want.some((w) => t.indexOf(w) < 0)) bad(`${k} chart span reads “${t}”, expected ${want.join(' / ')}`);
    const hv = slotSpanHolds(k, sb2); if (hv.bad) bad(`${k} chart: the trial charts change inside its stated span (${hv.bad})`); }
  /* on screen, unscrolled (I1, PORT §2.1): the chart legend (under the slots, or the inspector's key above its fold) and a
     chart at the trial time (the slots, or with all 16 Lagnas the inspector's compact chart); collapsed, the control's
     own audit (layout: collapsedAudit) */
  const lgAt = onScreen(document.querySelector('.sl-lg')) ? 'slots' : onScreen(document.querySelector('.inspector .sl-ilg')) ? 'inspector' : null;
  const plain = !K.bus.state.focus || K.bus.state.focus.kind === 'fact';
  if (insNow && !BARE && !lgAt && plain) bad(`the chart legend is not on screen (${st.legendIn === 'slots' ? 'under the slots' : 'the inspector’s key is below its fold'})`);
  const chartAt = slotsHidden() ? (onScreen(document.querySelector('.inspector .sl-ichart')) ? 'inspector' : null) : [...document.querySelectorAll('.slots .slot')].every((n) => onScreen(n)) ? 'slots' : null;
  if (insNow && !BARE && !chartAt && plain) bad(slotsHidden() ? 'with all 16 Lagnas, the compact chart at the trial time is below the inspector’s fold' : 'a slot chart is not wholly on screen');
  /* I6, WCAG 2.5.8 equivalent: the ladder's rows are 18 px apart; each shown row is also a ≥ 24 × 24 button in the
     inspector's facts list */
  let equiv = 0;
  if (insNow && (!K.bus.state.focus || K.bus.state.focus.kind === 'fact')) for (const r of g.rows) { const n = document.querySelector(`.inspector .sl-fb[data-row="${CSS.escape(r.id)}"]`); const rc = n && n.getBoundingClientRect();
    if (!rc || rc.width < 23.99 || rc.height < 23.99) bad(`row ${r.id}: no ≥ 24 px equivalent button in the inspector (${rc ? `${r3(rc.width)} × ${r3(rc.height)}` : 'none'})`); else equiv++; }
  /* the ±U band: carried through every drawn lane and the tick row, its edges whole from the tick row to the last lane */
  /* …tinting every drawn lane over exactly its listed part within ±U, segment by segment (no gap, no overlap), each
     piece in its step: the stronger one exactly on the recorded value's segment */
  if (S.info.band) { const { ua, ub } = S.info.band; let lanesTinted = 0;
    for (const [id, I] of Object.entries(S.info.rows)) { if (!I.segs) continue; const want = [Math.max(ua, S.X(-I.wl)), Math.min(ub, S.X(I.wl))]; if (!(want[1] - want[0] > 0.01)) continue;
      const rs = tilesOf(svg, 'sl-bandl', id, I.y + 1);
      let x = want[0], ok = rs.length > 0; for (const [a, b2, par] of rs) { if (Math.abs(a - x) > 0.01) ok = false; const sg = I.segs.find((q) => q.xa <= a + 0.01 && b2 <= q.xb + 0.01); if (!sg || sg.bd !== par || (par === 'a') !== !!sg.rec) ok = false; x = b2; }
      if (Math.abs(x - want[1]) > 0.01) ok = false; if (!ok) bad(`band: the ${id} lane is not tinted exactly over its part within ±U, segment by segment`); else lanesTinted++; }
    V.bandLanes = lanesTinted; }
  /* the fold cue: a scrolling body never ends on a clean edge with rows under it (the overlay scrollbar is invisible at
     rest): the footer names how many rows are under the fold at this scroll until it reaches the end (read back) */
  let foldChecked = 0;
  if (g.scroll) { const F = foldOf(g, el.scrollTop, el.clientHeight); const cue = svg.querySelector('text.sl-fold'); const want = F.below.length ? foldRuns(F.below)[0][0] : null;
    if ((cue ? cue.textContent.replace(/\u00a0/g, ' ') : null) !== want) bad(`fold cue reads ${cue ? `“${cue.textContent}”` : 'nothing'}; the fold hides ${F.below.length} rows (${F.below.join(', ') || 'none'})`); else foldChecked = F.below.length; }
  fitSl3(); // the note follows st.ms; the boot audit can run before chrome()
  const h3 = document.querySelector('[data-sl3]');
  if (LAGNA_OK) { const want3 = SL3_RUNGS().map((p) => `${p} · ${off(D.slot3EdgeMs)}`);
    if (h3 && !want3.includes(h3.textContent.replace(/\s+/g, ' ').trim())) bad(`slot 3 header “${h3.textContent}” is none of “${want3.join('” / “')}”`);
    if (h3 && !/nearest flip/.test(h3.textContent)) bad('slot 3 header lost its selection rule (“nearest flip”)');
    if (D.slot3EdgeMs !== SLOT3F.prevMs && D.slot3EdgeMs !== SLOT3F.nextMs) bad('slot 3 edge is not its prevMs / nextMs'); }
  for (const hn of document.querySelectorAll('.slot-h .h-note')) if (hn.scrollWidth > hn.clientWidth + 0.5) bad(`slot header note “${hn.textContent}” is cut (${hn.scrollWidth} in ${hn.clientWidth} px)`);
  /* keyboard focus in a scrolling body: the walk at every scrolling height (focusWalk); and here, a control the
     keyboard brought into view (keepInView), unless the user scrolled since, read back from the drawing: the body
     still where it was sent, the ring whole above the footer (ringOutOfView) */
  const FW = focusWalk(); for (const m of FW.bad.slice(0, 3)) bad(`keyboard focus in a scrolling body: ${m}`); if (FW.bad.length > 3) bad(`keyboard focus in a scrolling body: … and ${FW.bad.length - 3} more steps`);
  { const a = document.activeElement; if (g.scroll && st.kbdView && st.kbdView.n === a && a.isConnected && !st.userScroll) { const m = Math.abs(el.scrollTop - st.kbdView.s) > 0.5 ? `the body rests at ${r3(el.scrollTop)}, not ${r3(st.kbdView.s)}` : ringOutOfView(el, a); if (m) bad(`keyboard focus on ${a.dataset.row || a.className}: ${m}`); } }
  /* a11y: the drawing is silent (the overlay speaks), three tab stops in the body (slider, facts, bar) */
  for (const gg of svg.querySelectorAll(':scope > g')) if (gg.getAttribute('aria-hidden') !== 'true') bad(`layer ${gg.getAttribute('class')} is not aria-hidden`);
  const wantStops = LAGNA_OK ? 3 : 2; const tabStops = el.querySelectorAll('.sl-ov [tabindex="0"]').length; if (tabStops !== wantStops) bad(`${tabStops} tab stops in the ladder body (${wantStops}: probe, facts${LAGNA_OK ? ', bar' : ''})`);
  /* the spoken row list against the inspector: same values, same clock labels, same recorded mark */
  let srChecked = 0; const fr = focusRow(); const tok = (s) => (s.match(/\d\d:\d\d:\d\d|[+−]\d+ d\b|throughout the window/g) || []).join(' ');
  if (fr && ROW[fr] && !ROW[fr].msg) { const line = K.a11y.lines(ID).find((l) => l.startsWith(`${rowName(ROW[fr])}, `)); const lis = [...document.querySelectorAll('.inspector .sl-list li')];
    if (line && lis.length) { const items = line.slice(line.indexOf(': ') + 2).split('; ').map((t) => `${t.slice(0, t.indexOf(', '))}|${tok(t)}|${/, as recorded$/.test(t)}`);
      const bI = lis.map((li) => `${li.children[0].textContent}|${tok(li.children[1].textContent)}|${li.classList.contains('rec')}`);
      srChecked = items.length; if (items.join(';') !== bI.join(';')) bad(`spoken line for ${fr} differs from the inspector: ${items.join('; ')} ≠ ${bI.join('; ')}`); } }
  /* SHIFT: the first frame equals the cold start, the last the cold destination (labels by row, text and x) */
  let shiftChecked = 0; const L = st.shiftLog;
  if (L && !L.checked && !v.shifting) { L.checked = true; const lab = (X) => JSON.stringify(X.info.labels);
    const cold = (w) => build(g, { ...coldView(), wDisp: w, ticksW: w, refA: w, refB: w });
    if (K.motion.ms('SHIFT') > 0 && WINS.includes(L.fromWd) && !L.carry && lab(build(g, shiftView(L.fromWd, L.fromWd, L.to, L.refA, 0))) !== lab(cold(L.fromWd))) bad(`SHIFT ${L.fromWd}→${L.to}: the first frame's labels differ from the cold ${L.fromWd} render`);
    if (lab(build(g, shiftView(L.to, L.fromWd, L.to, L.refA, 1))) !== lab(cold(L.to))) bad(`SHIFT ${L.fromWd}→${L.to}: the last frame's labels differ from the cold ${L.to} render`);
    L.n = 2; }
  if (L && L.n) shiftChecked = L.n;
  Object.assign(V, { rowsCounted: rowsChecked, clippedRows, barChecked: S.info.cells.length, probeHits, probeKnockouts: knocked, scrubChecked, shiftChecked, tabStops, window: st.w, wDisp: v.wDisp, probeMs: st.ms,
    rowsShown: g.rows.length, junctions: S.info.junctions.length, junctionsWanted: groups.length, srChecked, rowPitch: g.h, need: g.need, bodyH: g.H, bodyW: g.W, plotP: g.P,
    bracket: b ? `${b.who[0]} ${b.nums[0]} … ${b.nums[1]} ${b.who[1]} (${b.scope.length} facts)` : null, pinTags: S.info.pinTags, pinTagsNear,
    labels: S.info.labels.length, recLabels: S.info.recLabels, legend: lgAt, trialChart: chartAt, slotSpans, equivalentButtons: equiv, scroll: g.scroll, t0Pieces: S.info.t0Pieces || 0, foldBelow: foldChecked,
    focusWalk: { heights: FW.heights, steps: FW.steps, moves: FW.moves, bad: FW.bad.length } });
}
/** The mount (also the kit's ResizeObserver): a cold render, or the SHIFT's own frame while one runs. Audited here
    after boot (an expand, a resize); the boot's own mount is audited once by K.boot's after-callback, which runs before
    the first frame (the same drawing, after the header and the chrome are fitted), not twice. */
K.MOUNTS[ID] = () => { const mid = st.view && st.view.shifting && (K.motion.frame !== null || K.motion.active.has(`${ID}:shift`));
  if (!st.laidOut) { st.laidOut = true; layout(); } // the first mount (a card that boots collapsed mounts on expand) lays the canvas out first
  const audit = !!st.booted; render(mid ? { audit } : { audit, cold: true }); if (st.booted) { fitCaption(); chrome(); auditEq(); } }; // (an expand re-fits the header)

/* ---------------------------------------------------------------------------------------------
   The slots at the trial time. The trial chart is CHART1 with the oracle's positions at the probe stop: D1 signs and
   degrees of the Lagna and the nine grahas, their signs and degrees in the slot vargas (degrees stored as whole
   arcseconds, read back at the half second so a truncated D°M′S″ is exact). Fields the oracle does not supply are
   dropped (the Lagna's nakṣatra, MC, ARMC; the bodies' speeds), except what the generator checks holds at every stop
   (retrograde flags, D1 signs, combustion) and the D1 nakṣatras: the recorded one where it holds over ±120 min, else
   the oracle's per stop (index, pāda, star lord: chart.js lights a focused graha's star lord). At t₀ it is the chart
   itself. The Candra lagna slot is drawn by chart.js from the D1 signs.
   --------------------------------------------------------------------------------------------- */
const UNIT = D.stops.degUnit, HALF = D.stops.degOffset;
const trialCache = new Map();
function trialChart(ms) {
  if (ms === 0) return c0; if (trialCache.has(ms)) return trialCache.get(ms);
  const i = stopIndex(ms); if (i < 0) { err(`sandhi: no trial chart at ${ms} ms`); return c0; }
  const at = (id, k) => { const p = PT[id][k]; return { s: p.s[i], d: (p.d[i] + HALF) * UNIT }; };
  const a = at('As', 'D1'); const lagna = { id: 'As', sign: a.s, degInSign: a.d, lon: a.s * 30 + a.d };
  const NK = D.stops.nakshatra || {};
  const bodies = {}; for (const id of PLANETS) { const p = at(id, 'D1'); const b = c0.bodies[id]; const nk = NK[id];
    bodies[id] = { id, sign: p.s, degInSign: p.d, lon: p.s * 30 + p.d, retrograde: b.retrograde, nakshatra: nk ? { index: nk.index[i], pada: nk.pada[i], lord: nk.lord[i] } : b.nakshatra }; }
  const charts = {};
  for (const k of D.slots) { if (k === 'D1' || k === 'Chandra') continue; const src = c0.vargas.charts[k]; const pos = {};
    for (const id of ['As', ...PLANETS]) { const p = at(id, k); pos[id] = { varga: k, method: src.positions[id].method, sign: p.s, vargaDeg: p.d }; }
    charts[k] = { key: k, method: src.method, experimental: src.experimental, unverified: src.unverified, positions: pos, lagnaSign: pos.As.sign }; }
  const c = { ...c0, lagna, bodies, vargas: { ...c0.vargas, charts } }; if (trialCache.size > 96) trialCache.clear(); trialCache.set(ms, c); return c;
}
/** The chart focus slot k draws: a Lagna row lights bhāva 1 in its own varga's slot only; a Moon row the Moon. */
const slotFocus = (k) => { const fz = K.bus.state.focus;
  if (fz && fz.kind === 'fact') { const r = ROW[fz.key]; if (!r || (r.group === 'lagna' && r.id !== k)) return null; return k === 'Chandra' && r.group === 'moon' ? LAGNA : r.focus; }
  return K.companion.chartFocus(); };
const trialNote = () => `<b>Trial ${off(st.ms)}</b> · not the recorded time`;
/** A slot's r2 line: the chart's own caption (Lagna sign and degree, its lord's house, the Moon's house: the
    traditional reading of the chart drawn). Off t₀ it is the trial chart's, marked “Trial” in --caution (the offset
    and “not the recorded time” are in the card header, the inspector, the status bar and the chart's name); where the
    line is narrow it drops its trailing parts (Moon, then the lord), never the Lagna (rung: fitSlotHeads). */
function slotHead(c, k, rung = 0) {
  const parts = J.captionOf(c, k).split('<span class="sep">·</span>'); const keep = parts.slice(0, Math.max(1, parts.length - rung)).join('<span class="sep">·</span>');
  if (st.ms !== 0) return `<span class="cap"><b class="sl-tr" title="${esc(`Trial ${off(st.ms)}: not the recorded time`)}">Trial</b><span class="sep">·</span>${keep}</span>`;
  return `<span class="cap">${keep}</span>`;
}
/** Write the slots' r2 lines, each at the shortest rung that fits (a longer rung only with 8 px to spare: no flicker in
    a scrub). “Fits” is measured fractionally, as the kit's clipped audit measures (K.audit.textFit: the text's Range
    against the content box): whole-pixel scrollWidth / clientWidth called a caption 0.1 px too wide a fit (273 = 273).
    The slots are fitted together, in rounds: every slot's trial rung is written, then all are read (one layout a round
    for the three, never one per slot and rung). A longer rung is tried when it may fit: never measured at this shape
    (its text with the figures as 0, the tabular figures' one advance, at this slot width), or measured with 8 px to
    spare; the try itself is measured. Each line ends at a rung measured to fit, or the error names the cut. */
function fitSlotHeads(list) {
  if (!list.length) return;
  const slack = (e) => { const f = K.audit.textFit(e); return !f ? Infinity : f.over > 0.04 ? -Infinity : f.have - f.need; }; // (the audit fails over 0.05)
  const room = (r2) => Math.min(slack(r2), r2.firstElementChild ? slack(r2.firstElementChild) : Infinity);
  const shape = (hh, w) => `${Math.round(w * 100)}|${hh.replace(/\d/g, '0')}`;
  const L = list.map(([r2, c, k, w]) => ({ r2, c, k, w, n: Math.min(r2.__rung || 0, 2), t: null, ok: false, memo: r2.__fitMemo || (r2.__fitMemo = new Map()) }));
  const put = (s, n) => { const hh = slotHead(s.c, s.k, n); s.hh = hh; if (s.r2.__slHtml !== hh) { s.r2.innerHTML = hh; s.r2.__slHtml = hh; } };
  const longer = (s) => { if (s.n <= 0) return null; const m = s.memo.get(shape(slotHead(s.c, s.k, s.n - 1), s.w)); return m === undefined || m >= 8 ? s.n - 1 : null; };
  for (const s of L) { s.t = longer(s); put(s, s.t ?? s.n); }
  let live = L;
  for (let round = 0; live.length && round < 8; round++) {
    const m = live.map((s) => room(s.r2)); // the reads, together
    const next = [];
    live.forEach((s, i) => { if (s.memo.size > 64) s.memo.clear(); s.memo.set(shape(s.hh, s.w), m[i]);
      if (s.t !== null) { // a longer rung, tried: kept with 8 px to spare (then a longer one still may fit), else back
        if (m[i] >= 8) { s.n = s.t; s.t = longer(s); if (s.t !== null) { put(s, s.t); next.push(s); } else s.ok = true; }
        else { s.t = null; put(s, s.n); next.push(s); }
        return; }
      if (m[i] >= 0) s.ok = true; else if (s.n < 2) { put(s, ++s.n); next.push(s); } });
    live = next;
  }
  for (const s of L) { s.r2.__rung = s.n;
    if (!s.ok) { const f = K.audit.textFit(s.r2.firstElementChild || s.r2); err(`sandhi: the ${s.k} slot's caption “${s.r2.textContent.trim()}” is cut at its last rung (${f ? `${r3(f.need)} px in ${r3(f.have)} px` : 'not laid out'})`); } } // every redraw, a resize included
}
function stopTween(key) { const tw0 = K.motion.active.get(key); if (tw0) { tw0.cancelled = true; if (tw0.raf) cancelAnimationFrame(tw0.raf); K.motion.active.delete(key); } }
/** Cross-fade when a fact changed (§1.6, --dur-fast). A token-level change (a graha's sign, an arrow): the outgoing
    chart stays as it is underneath and only the new one fades in on top, so the unchanged frame never dips. A Lagna
    change re-lays the whole chart (every house moves): the outgoing layers fade out over --dur-quick from the opacity
    they have while the new one fades in, so two layouts never sit at full strength together. Interrupted, every
    layer keeps the opacity it has (nothing pops) and the new one fades in over them; the layers under it go when it
    lands. At most two layers wait under the new one (a third, under two, is all but covered). */
function crossFade(el, k, html, relayout) {
  const key = `${ID}:xf:${k}`, keyO = `${ID}:xfo:${k}`; stopTween(key); stopTween(keyO);
  const olds = [...el.querySelectorAll(':scope > svg.chart')]; while (olds.length > 2) olds.shift().remove();
  for (const n of olds) n.classList.add('sl-old');
  const tmp = document.createElement('div'); tmp.innerHTML = html; const neu = tmp.firstElementChild; neu.style.opacity = '0'; el.appendChild(neu);
  if (relayout) { const o0 = olds.map((n) => (n.style.opacity === '' ? 1 : +n.style.opacity)); K.motion.run(keyO, 'REVEAL_OUT', 1, 0, (x) => { olds.forEach((n, i) => { n.style.opacity = String(o0[i] * x); }); }); }
  K.motion.run(key, 'REVEAL_IN', 0, 1, (x) => { neu.style.opacity = String(x); }, () => { stopTween(keyO); olds.forEach((n) => n.remove()); neu.style.opacity = ''; });
}
/** Draw slot el at the trial time. drawSlots passes the width it read with the others' (all reads before any write) and
    collects the r2 lines to fit together; a single slot (its mount, its keyboard focus) reads and fits its own. */
function drawSlot(el, mode, w0, heads) {
  const w = w0 ?? el.getBoundingClientRect().width; if (w < 60) return; const k = el.dataset.key; const c = trialChart(st.ms);
  const s = Math.min(324, Math.floor(w - 2 * 17 - 2)); const kb = st.kbd[k] || undefined; const z = J.sizeClass(s); const foc = slotFocus(k);
  const cv = el.closest('.canvas'); if (cv && cv.dataset.deg !== (z.dg ? '1' : '0')) cv.dataset.deg = z.dg ? '1' : '0'; // the legend's degrees key follows the slots' size class
  const tk = J.chartTokens(c, k, foc, z);
  const factSig = [tk.lagnaSign, ...tk.toks.map((t) => `${t.id}${t.sign}${t.arrow || ''}${t.mk}`)].join(',');
  const drawSig = `${factSig}|${STYLE}|${s}|${J.isDark()}|${K.bus.key(foc)}|${kb}|${degSig(k, z, tk)}`;
  /* the drawn degree text (degSig): a degree that moves under an unchanged picture only re-says the house labels
     (below). chart.js writes the hits in house order in the North chart and in sign order (Meṣa first) in the South
     and East charts, and chartText in house order: a hit takes its own house's line (the Lagna sign is unchanged
     here, so each hit's house is) */
  const tops = el.querySelectorAll(':scope > svg.chart'); const top = tops[tops.length - 1];
  if (top && el.dataset.drawSig === drawSig) { // the same picture: only the spoken house labels move (minutes)
    if (z.marks === 'RC') { const L = J.chartText(c, k); const bySign = STYLE !== 'north';
      top.querySelectorAll('.hits > .hit').forEach((h, i) => { const lab = L[bySign ? (i - tk.lagnaSign + 12) % 12 : i]; if (h.getAttribute('aria-label') !== lab) h.setAttribute('aria-label', lab); }); } }
  else { const html = J.chart(STYLE, c, k, s, { focus: foc, dark: J.isDark(), pad: 1, kbdHouse: kb, tabStop: kb ? false : undefined });
    if (mode === 'fade' && top && el.dataset.factSig && el.dataset.factSig !== factSig) crossFade(el, k, html, el.dataset.factSig.split(',')[0] !== String(tk.lagnaSign));
    else { stopTween(`${ID}:xf:${k}`); stopTween(`${ID}:xfo:${k}`); setChart(el, html); } }
  el.dataset.factSig = factSig; el.dataset.drawSig = drawSig; el.dataset.s = s;
  const svg = [...el.querySelectorAll(':scope > svg.chart')].pop(); // the chart's name says it is a trial, not the recorded time
  if (svg) { if (svg.dataset.l0 === undefined) svg.dataset.l0 = svg.getAttribute('aria-label') || ''; const lab = st.ms !== 0 ? `Trial ${off(st.ms)}, not the recorded time: ${svg.dataset.l0}` : svg.dataset.l0;
    if (svg.getAttribute('aria-label') !== lab) svg.setAttribute('aria-label', lab); markReveal(svg, revealFor(k)); }
  const panel = el.closest('.slot'); const head = [panel.querySelector('.slot-h .r2'), c, k, w]; if (heads) heads.push(head); else fitSlotHeads([head]);
  patchOuter(panel.querySelector('ol.sr-only'), J.srList(c, k)); // the spoken list: only its changed text is touched per probe step
  if (st.kbdFocus === k) { const n = el.querySelector(':scope > svg.chart:last-of-type .hit[tabindex="0"]'); if (n && document.activeElement !== n) { st.redrawing = true; n.focus({ preventScroll: true }); st.redrawing = false; } }
}
/* the slots are the kit's companion-chart mounts (data-style: the ?style= frame setting, T-DIR), drawn here at the
   trial time; this page has no other companion chart */
K.MOUNTS.companionChart = (el) => { if (el.closest('.slots')) drawSlot(el, 'cut'); };
/** Put a chart's html into el: patched in place (morph) when el holds one chart, so a probe step that moves a drawn
    degree touches that text only and the drawing is not parsed, styled and laid out anew (~2 charts a step: the D9's
    and the nearest-flip varga's minutes move with every stop); else written whole. */
function setChart(el, html) {
  const cur = el.childElementCount === 1 && el.firstElementChild.nodeName === 'svg' ? el.firstElementChild : null;
  if (cur) { const t = document.createElement('template'); t.innerHTML = html; const nw = t.content.firstElementChild;
    if (t.content.childNodes.length === 1 && nw && nw.nodeName === 'svg' && nw.getAttribute('class') === cur.getAttribute('class')) { morph(cur, nw); return; } }
  el.innerHTML = html;
}
function drawSlots(mode) {
  const els = [...document.querySelectorAll(SLOT_SEL)]; const ws = els.map((el) => el.getBoundingClientRect().width); // the widths first: one layout for the three
  const heads = []; els.forEach((el, i) => drawSlot(el, mode, ws[i], heads)); fitSlotHeads(heads);
}
/** T-EQ: each slot's spoken text at the probe names the same Lagna sign as that varga's fact (a ladder row, or the
    slot-only varga's listed fact), the D1 slot the same Moon sign as the Moon row; and the slots' derived facts (lagna
    lord and its house, Moon's house, every point's house, the varga dignity arrows) equal the generator's per-stop
    derived table (oracle dignity.py rules). */
function auditEq() {
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); let n = 0, nd = 0; const bad = (m) => err(`instrument ${ID}: T-EQ ${m} at ${off(st.ms)}`);
  /* the slot charts; with the slots off screen (all 16 Lagnas), the inspector's compact chart at the
     trial time, against the same rows */
  const ic = slotsHidden() ? document.querySelector('.inspector .sl-ichart') : null;
  const targets = [...[...document.querySelectorAll(SLOT_SEL)].map((el) => [el, el.closest('.slot')]), ...ic ? [[ic, ic.parentElement]] : []];
  for (const [el, box] of targets) {
    const k = el.dataset.key; const lis = [...box.querySelectorAll('ol.sr-only li')].map((li) => li.textContent); if (!lis.length || el.getBoundingClientRect().width < 60) continue;
    const lr = k === 'Chandra' ? ROW.moonSign : SLOT_ROW[k] || ROW[k]; // the Candra lagna is the Moon's rāśi
    const m = /^House 1, ([^ (]+)/.exec(lis[0]); const s = lr && holdOf(lr, st.ms); if (s && !s.trial && m) { n++; if (SIGNS[s.v].iast !== m[1]) bad(`${k} ${k === 'Chandra' ? '(Moon rāśi row)' : 'Lagna row'} ${SIGNS[s.v].iast} ≠ slot ${m[1]}`); }
    if (k === 'D1') { const mo = lis.find((t) => /(^|, )Moon /.test(t.split('; ').slice(1).join('; '))); const mm = mo && /^House \d+, ([^ (]+)/.exec(mo); const sm = holdOf(ROW.moonSign, st.ms);
      if (mm && sm && !sm.trial) { n++; if (SIGNS[sm.v].iast !== mm[1]) bad(`Moon row ${SIGNS[sm.v].iast} ≠ D1 slot ${mm[1]}`); } }
  }
  const i = stopIndex(st.ms);
  if (i >= 0) for (const k of D.slots) { const row = D.derived[k].table[D.derived[k].index[i]]; const tk = J.chartTokens(trialChart(st.ms), k, null, null); const pos = tk.pos; nd++;
    const hs = D.stops.pointIds.map((id) => J.houseOf(pos[id].sign, tk.lagnaSign)); const ar = D.stops.arrowIds.map((id) => { const t = tk.toks.find((x) => x.id === id); return t.arrow === 'up' ? 'u' : t.arrow === 'down' ? 'd' : ''; });
    if (tk.lagnaSign !== row.lagna || tk.lagnaLord !== row.lord || J.houseOf(pos[row.lord].sign, tk.lagnaSign) !== row.lordHouse || J.houseOf(pos.Mo.sign, tk.lagnaSign) !== row.moonHouse) bad(`${k} lagna / lord / Moon house differ from the derived table`);
    if (hs.join(',') !== row.houses.join(',')) bad(`${k} houses ${hs.join(',')} ≠ derived ${row.houses.join(',')}`);
    if (ar.join(',') !== row.arrows.join(',')) bad(`${k} arrows ${ar.join(',')} ≠ derived ${row.arrows.join(',')}`); }
  V.eqChecked = n; V.derivedChecked = nd; return n;
}

/* ---------------------------------------------------------------------------------------------
   Chrome that follows the probe: the card caption (its own fit ladder, never an ellipsis), the slot-3 note, the status
   bar and the inspector
   --------------------------------------------------------------------------------------------- */
/** The caption's rungs: every rung keeps its subject and verb (“facts that may differ”); the last leaves U to the bar's
    own key right under it (“U ±15 min”) and to the caption's title. */
const capRungs = () => (U_MIN ? [`which facts may differ within ±${U_MIN} min of ${T0HM} ${ZONE}`, `facts that may differ within ±${U_MIN} min`, 'facts that may differ']
  : [`where each fact of ${T0HM} ${ZONE} would change`, 'where each fact would change', 'where facts change']);
const capEl = () => document.querySelector(`.icard[data-inst="${ID}"] .ic-h .h-note`);
/** The trial caption's ladder (never an ellipsis): measured, not laid out, so a probe step costs no reflow. */
const TRIAL_TAIL = [' · not the recorded time', ' · not recorded', ''];
function trialCap() {
  const o = `Trial ${off(st.ms)}`; const f = st.capFont || ['400', '12px'];
  const t = TRIAL_TAIL.find((x) => !st.capW || tw([[o, `600 ${f[1]} Inter`], [x, `${f[0]} ${f[1]} Inter`]]) <= st.capW - 1) ?? '';
  return `<b>${o}</b>${esc(t)}`;
}
/** The card header's fit ladder (never an ellipsis, never a spill): the caption's rungs with the full Daśā chip and the
    header's key hints; then the chip's short form (“Daśā dates −3.8 d per +1 min”: the drift over ±U goes, the subject stays); then without the key hints (the
    inspector's Keys list keeps them). The caption's last rung always stays. */
const TIGHT = [[], ['sl-short'], ['sl-short', 'sl-nokbd']];
function fitCaption() {
  const cap = capEl(); if (!cap || !cardOpen() || !cap.getClientRects().length) return; // collapsed: the header keeps its fit
  const card = cap.closest('.icard'); const hd = card.querySelector('.ic-h'); const R = capRungs(); const keep = cap.innerHTML; let k = R.length - 1;
  const fits = () => cap.scrollWidth <= cap.clientWidth + 1 && hd.scrollWidth <= hd.clientWidth + 1;
  let t = 0;
  outer: for (t = 0; t < TIGHT.length; t++) { card.classList.remove('sl-short', 'sl-nokbd'); card.classList.add(...TIGHT[t]);
    for (let i = 0; i < R.length; i++) { cap.textContent = R[i]; if (fits()) { k = i; break outer; } } }
  if (t === TIGHT.length) card.classList.add(...TIGHT[TIGHT.length - 1]); // nothing fits: the tightest header (the clipped audit names the cut)
  cap.textContent = R[k]; st.capW = cap.clientWidth; const cs = getComputedStyle(cap); st.capFont = [cs.fontWeight, cs.fontSize];
  st.capI = k; cap.innerHTML = keep; cap.__h = null; cap.title = R[0]; delete cap.dataset.full;
}
/** Slot 3's note, its own fit ladder (never an ellipsis, and the selection rule “nearest flip” always stays): “t₀’s
    nearest flip of 16 · −0:17” (trial), “nearest flip of 16 · −0:17”, “nearest flip · −0:17”. */
function SL3_RUNGS() { return st.ms !== 0 ? ['t₀’s nearest flip of 16', 'nearest flip of 16', 'nearest flip'] : ['nearest flip of 16', 'nearest flip']; }
/** Whether an element's text is wider than its content box, measured fractionally (a Range, as the clipped audit does). */
function overflows(el) { const r = document.createRange(); r.selectNodeContents(el); const cs = getComputedStyle(el);
  return r.getBoundingClientRect().width > el.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.04; }
/** …and when even “nearest flip · −0:17” does not fit (a long varga name at 1280), the slot title's Devanagari goes first
    (its IAST name and key stay; the panel's label keeps the full name). */
function fitSl3() {
  const pre = document.querySelector('[data-sl3] .sl3-p'); if (!pre) return; const h3 = pre.parentElement; const slot = h3.closest('.slot'); const R = SL3_RUNGS();
  /* the rung found last stands while the rungs, the header line's width and its type are the same and it still fits
     (one read; a probe step changes none of them): the search writes and reads each rung */
  const key = `${R.join('|')}|${h3.parentElement.getBoundingClientRect().width}|${getComputedStyle(h3).fontSize}`; const M = fitSl3.memo;
  if (M && M.key === key && pre.textContent === M.txt && slot.classList.contains('sl-nodeva') === M.nd && !overflows(h3)) return;
  fitSl3.memo = null;
  for (const nd of [false, true]) { slot.classList.toggle('sl-nodeva', nd);
    for (let i = 0; i < R.length; i++) { if (pre.textContent !== R[i]) pre.textContent = R[i]; if (!overflows(h3)) { fitSl3.memo = { key, txt: R[i], nd }; return; } } }
}
function chrome() {
  const cap = capEl();
  if (cap) { cap.classList.toggle('trial', st.ms !== 0); const h = st.ms !== 0 ? trialCap() : esc(capRungs()[st.capI || 0]);
    if (cap.__h !== h) { cap.innerHTML = h; cap.__h = h; cap.dataset.full = h; } } // the kit's fitCaption (settle, resize) restarts from data-full
  /* the status bar's trial item takes the room of the lowest-priority items (house system, profile, nodes) when the bar
     is full; the daśā year stays (the chip's variant). The writes first, then the reads (slot 3's note, the bar), so a
     probe step lays the page out once here: the items hidden last stand while the bar's text has the same shape (its
     figures as 0: tabular, one advance) at the same width and the bar still fits; else they are searched again. */
  const bar = document.querySelector('.status'); let items = null, bkey = null, hid = null;
  if (bar) { let it = bar.querySelector('.sl-trial'); if (st.ms === 0) { if (it) it.remove(); }
    else { if (!it) { it = document.createElement('span'); it.className = 'st sl-trial'; bar.insertBefore(it, bar.querySelector('.grow')); } const ih = `<span>${trialNote()}</span>`; if (it.__h !== ih) { it.innerHTML = ih; it.__h = ih; } }
    items = [...bar.querySelectorAll(':scope > .st')]; bkey = st.ms !== 0 ? `${innerWidth}|${bar.textContent.replace(/\d/g, '0')}` : null;
    hid = bkey && st.barMemo && st.barMemo.key === bkey ? st.barMemo.hid : [];
    items.forEach((e, i) => { const h = hid.includes(i); if (h && !e.dataset.slHid) { e.style.display = 'none'; e.dataset.slHid = '1'; } else if (!h && e.dataset.slHid) { e.style.display = ''; delete e.dataset.slHid; } }); }
  /* slot 3's note: the longest prefix that fits the header line, never an ellipsis through the offset (the compact
     tier hides .m-pre altogether, jyotish.css) */
  fitSl3();
  if (bar && bkey) { const fitsBar = () => bar.scrollWidth <= bar.clientWidth && document.documentElement.scrollWidth <= document.documentElement.clientWidth;
    if (!(st.barMemo && st.barMemo.key === bkey && fitsBar())) {
      items.forEach((e) => { if (e.dataset.slHid) { e.style.display = ''; delete e.dataset.slHid; } }); const h = [];
      for (const i of [4, 1, 3]) { if (fitsBar()) break; const e = items[i]; if (e && !e.classList.contains('sl-trial')) { e.style.display = 'none'; e.dataset.slHid = '1'; h.push(i); } }
      st.barMemo = { key: bkey, hid: h }; } }
  const ins = document.querySelector('[data-mount="inspector"]');
  if (ins) { const html = inspectorHtml(); const P = inspectorHtml.last; const cur = ins.firstElementChild;
    if (cur && cur.__slHtml === html) return; // nothing to say
    /* patch in place: only changed text and attributes are touched, so the compact chart, the scroll position and any
       focused control survive a probe step (a whole-panel innerHTML costs ~2 ms of style and layout per frame); and
       only the parts whose html changed (a probe step: the hero, the facts at the probe, the resolved times), when the
       live panel is the one this page wrote last (its parts as written; the kit's own focus draw replaces it) */
    const O = cur && cur.__slParts; const hd = cur && cur.querySelector(':scope > .ins-h'); const bd = cur && cur.querySelector(':scope > .ins-body'); let patched = false;
    if (P && O && hd && bd && O.body.length === P.body.length && bd.children.length === P.body.length) {
      const jobs = []; if (P.head !== O.head) jobs.push([hd, P.head]); P.body.forEach((h, i) => { if (h !== O.body[i]) jobs.push([bd.children[i], h]); });
      const nws = jobs.map(([, h]) => { const t = document.createElement('template'); t.innerHTML = h; return t.content.childElementCount === 1 ? t.content.firstElementChild : null; });
      if (nws.every((nw, j) => nw && nw.nodeName === jobs[j][0].nodeName && nw.className === jobs[j][0].className)) { jobs.forEach(([x], j) => morph(x, nws[j])); patched = true; } }
    if (!patched) { const t = document.createElement('template'); t.innerHTML = html; const nw = t.content.firstElementChild;
      if (cur && nw && cur.nodeName === nw.nodeName && cur.className === nw.className) morph(cur, nw);
      else { const ob = ins.querySelector('.ins-body'); const top = ob ? ob.scrollTop : 0; ins.innerHTML = html; const nb = ins.querySelector('.ins-body'); if (nb && top) nb.scrollTop = top; } }
    if (ins.firstElementChild) { ins.firstElementChild.__slHtml = html; ins.firstElementChild.__slParts = P; } fillIChart(); const ic = ins.querySelector('.sl-ichart svg.chart'); if (ic) markReveal(ic, revealFor(ic.closest('.sl-ichart').dataset.key)); }
}
/** Replace el by html (one root element), patching in place when the root matches. */
function patchOuter(el, html) {
  if (!el || el.__slHtml === html) return; const t = document.createElement('template'); t.innerHTML = html; const nw = t.content.firstElementChild;
  if (nw && nw.nodeName === el.nodeName && t.content.childElementCount === 1) { morph(el, nw); el.__slHtml = html; } else el.outerHTML = html;
}
/** Make live node a match parsed node b: same-position nodes of the same kind are patched, others replaced (b's
    nodes move into a). Once b's attributes are set on a, a holds every name b has: the same count is the same set, so
    only a longer list is searched for names to remove. */
function morph(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  const ba = b.attributes, aa = a.attributes;
  for (let i = 0; i < ba.length; i++) { const at = ba[i]; if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value); }
  if (aa.length !== ba.length) for (let i = aa.length - 1; i >= 0; i--) { const n = aa[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
  if (a.classList.contains('sl-ichart')) return; // the compact chart's drawing is fillIChart's (re-drawn only when its signature changes)
  let x = a.firstChild, y = b.firstChild;
  while (y) { const yn = y.nextSibling;
    if (!x) a.appendChild(y);
    else if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { const xn = x.nextSibling; a.replaceChild(y, x); x = xn; }
    else { morph(x, y); x = x.nextSibling; }
    y = yn; }
  while (x) { const xn = x.nextSibling; a.removeChild(x); x = xn; }
}
/** The compact chart's drawing signature (as drawSlot's): it is re-drawn only when what it draws changed. */
function ichartSig(c, k) { const foc = slotFocus(k); const z = J.sizeClass(ICHART); const tk = J.chartTokens(c, k, foc, z);
  return [k, STYLE, J.isDark(), K.bus.key(foc), tk.lagnaSign, ...tk.toks.map((t) => `${t.id}${t.sign}${t.arrow || ''}${t.mk}`), degSig(k, z, tk)].join(','); }
/** The degree texts a chart draws, as chart.js writes them: each token's (degText: D°MM′ or D°, in a size class that
    draws degrees) and the South and East charts' centre line (“Lagna Cp 18°06′”, every size class but XS; the Candra
    lagna's names the sign only). A chart is re-drawn when any of them changes, so no slot keeps a degree of another
    stop (the centre line was missing here: a South slot said its Lagna's degree at an earlier stop). */
function degSig(k, z, tk) {
  const toks = z.dg ? tk.toks.map((t) => (z.details.includes('dm') ? J.dmIn(t.deg) : J.degOnly(t.deg))).join(',') : '';
  return `${toks}|${STYLE !== 'north' && k !== 'Chandra' && z.k !== 'XS' ? J.dmIn(tk.toks[0].deg) : ''}`; // (toks[0]: the As token, chart.js's sc.pos.As)
}
const ICHART = 256;
/** Fill the inspector's compact chart placeholder when its signature changed (a probe step that changes nothing in the
    chart costs nothing; morph leaves the placeholder's drawing alone). */
function fillIChart() {
  const el = document.querySelector('.inspector .sl-ichart'); if (!el || el.__drawn === el.dataset.sig) return; const k = el.dataset.key; const c = trialChart(st.ms);
  setChart(el, J.chart(STYLE, c, k, ICHART, { focus: slotFocus(k), dark: J.isDark(), pad: 1, tabStop: false })); el.__drawn = el.dataset.sig;
  const svg = el.querySelector('svg.chart'); if (svg) markReveal(svg, revealFor(k));
}
/** The Observatory's chart legend where the slots' own legend row has no room (layout): the keys of what the charts draw. */
function legendHtml() { const deg = slotsHidden() ? J.sizeClass(ICHART).dg : (document.querySelector('.canvas') || {}).dataset?.deg === '1';
  const h = J.legend().replace(/^\s*<div class="legend"/, '<div class="legend sl-ilg" data-role="legend"'); return deg ? h : h.replace(/<span class="lk deg">.*?<\/span><\/span>/, ''); }
function inspectorHtml() {
  const fz = K.bus.state.focus; const trial = st.ms !== 0;
  if (fz && (fz.kind === 'graha' || fz.kind === 'house')) { // graha / bhāva facts are the recorded chart's: say so while the slots show a trial
    const h = K.inspector.html(c0, fz); inspectorHtml.last = null;
    return trial ? h.replace('<div class="ins-body">', `<div class="ins-body"><div class="ins-sec"><div class="callout sl-rec">${J.ico('warn', 's14')}<span>At the recorded time ${T0LAB} ${ZONE} · the slots show <b class="num">Trial ${off(st.ms)}</b></span></div></div>`) : h;
  }
  const row = fz && fz.kind === 'fact' ? ROW[fz.key] : null; const i = stopIndex(st.ms);
  const head = `<div class="ins-h"><span class="k">Focus</span><span class="v">${row ? sa(rowName(row)) : 'Birth time'}</span><span class="grow"></span>${row ? '<button class="btn ghost sl-clear">Clear<kbd>esc</kbd></button>' : ''}</div>`;
  /* the hero's own time actions; off t₀ only (aria-disabled, so a focused button keeps the focus when it stops applying) */
  const dis = trial ? '' : ' aria-disabled="true"';
  const hero = `<div class="ins-sec"><div class="hero"><div><div class="nm">${sa('Janma-kāla')}${deva('जन्मकाल')}<span class="en">birth time</span></div>
    <div class="pos">${stopLab(st.ms)}<span class="sl-z">${ZONE}</span></div>
    <div class="pos-sub${trial ? ' trial' : ''}">${trial ? trialNote() : `Recorded · U ${UTS} · source: ${SU ? SU.uncertaintySource : '—'}`}</div>
    <div class="sl-hb"><button type="button" class="btn ghost" data-act="pin"${dis} title="Pin the trial time on the ladder (P); three at most${trial ? '' : ': move the probe off t₀ first'}">Pin<kbd>P</kbd></button><button type="button" class="btn ghost" data-act="rec"${dis} title="The probe back to the recorded time t₀ (Home)${trial ? '' : ': the probe is at t₀'}">Back to t₀<kbd>Home</kbd></button></div></div></div></div>`;
  /* tradition first: with the slots off the canvas (all 16 Lagnas), a compact chart at the trial time opens the
     inspector, the chart key under it; with the slots on the canvas (the ladder open) the key follows the hero (its
     one home while the ladder is open: layout). Both sit above the inspector's fold at every DESIGN height (audit: onScreen). */
  let top = '', sec = '';
  if (slotsHidden()) {
    const k = row && row.group === 'lagna' && (st.ms === 0 || D.slots.includes(row.id)) ? row.id : 'D1'; const c = trialChart(st.ms);
    top = K.inspector.section(`${k} ${sa(VARGA[k][0])}`, trial ? `<span class="sl-tn">Trial ${off(st.ms)}</span>` : 'as recorded', `<div class="sl-ichart" data-key="${k}" data-sig="${esc(ichartSig(c, k))}"></div>${J.srList(c, k)}${row && row.group === 'lagna' && k !== row.id ? `<p class="sl-inote">${esc(`The ${row.id} chart is drawn at the recorded time only; the trial charts cover the slot vargas (${D.slots.join(', ')}).`)}</p>` : ''}${legendHtml()}`);
  } else if (st.legendIn === 'inspector') sec += K.inspector.section('Chart key', 'the slot charts', legendHtml());
  /* the pins (P, three at most): each by its tag's name, offset and clock, in or out of the shown window; a tag the
     ladder has no place for beside its pin, or that yields to the readout, is named here */
  if (st.pins.length) sec += K.inspector.section('Pins', `${st.pins.length} of 3 · from t₀`, `<dl class="kv sl-kv" data-pins>${st.pins.map((ms, i) => `<dt>P${i + 1}</dt><dd data-pin="${i + 1}"><span class="num">${off(ms)}</span><span class="sp num">${stopLab(ms)} ${ZONE}</span></dd>`).join('')}</dl>`);
  if (row) { const it = rowItems(row);
    const li = it ? it.items.map((x) => `<li class="${x.rec ? 'rec' : ''}${x.at && trial ? ' at' : ''}"><span lang="sa-Latn">${esc(x.full)}</span><span>${x.spanH}</span><span${x.durX ? ` title="${esc(`${x.durX} exactly (floored to the second, like the clock times; the edges' instants are in the segment titles)`)}"` : ''}>${x.dur}</span></li>`).join('') : '';
    const note = it && it.short ? `<p class="sl-inote">${esc(`Listed to ${wTxt(it.w)}: the engine lists at most ${D.cap} flips per window${it.nul ? `, and ${wTxt(it.nul)} holds more` : ''}.`)}</p>` : '';
    sec += K.inspector.section(sa(rowName(row)), `${wTxt(it ? it.w : st.w)} · ${it ? `${it.items.length} value${it.items.length > 1 ? 's' : ''}` : `more than ${D.cap} flips`}`,
      it ? `<ul class="sl-list">${li}</ul>${note}` : `<div class="empty"><span>More than ${D.cap} flips in ${wTxt(WINS[0])}: no window lists this row.</span></div>`); }
  /* every fact on screen; each ladder row is also a 24 px button here (the ladder's rows are 18 px apart: WCAG 2.5.8's
     equivalent control for selecting a row) */
  const fr = focusRow();
  const kv = allFacts().map((r) => { const s = holdOf(r, st.ms);
    const dt = ROW[r.id] ? `<button type="button" class="sl-fb" data-row="${r.id}" aria-pressed="${fr === r.id}" title="${esc(shownRows().includes(r) ? `Select the ${rowShort(r)} row on the ladder` : `Show all 16 Lagnas and select the ${rowShort(r)} row`)}">${sa(rowShort(r))}</button>` : sa(rowShort(r));
    return `<dt>${dt}</dt><dd>${s ? `${sa(names(r, s.v).full)}<span class="sp ln num">${s.trial ? `${s.src} chart · no span listed` : spanHtml(s.span)}</span>` : `<span class="t3 solo">${esc(unknownTxt(r))}</span>`}</dd>`; }).join('');
  sec += K.inspector.section(trial ? 'At the probe' : 'As recorded', `${stopLab(st.ms)}${trial ? ` · ${off(st.ms)}` : ''}`, `<dl class="kv sl-kv">${kv}</dl>`);
  if (!slotsHidden()) { // each slot chart as recorded: where its Lagna and graha signs hold (the bracket speaks for the rows)
    const sk = D.slots.map((k) => { const sb = slotSpan(k); return `<dt>${esc(k === 'Chandra' ? 'Candra lagna' : `${k} chart`)}</dt><dd data-slot="${k}" title="${esc(slotSpanLine(k))}">${esc(sb.lagna ? 'Lagna and grahas' : 'Grahas (Lagna not listed)')}<span class="sp ln num">${slotSpanH(sb)}</span>${sb.ka || sb.kb ? `<span class="sp ln num">${esc(slotOffs(sb))}</span>` : ''}</dd>`; }).join('');
    sec += K.inspector.section('Slot charts as recorded', '', `<dl class="kv sl-kv">${sk}</dl><p class="sl-inote">Where each chart’s Lagna and graha signs hold their recorded signs: a range, not a likelihood.</p>`); }
  /* Resolved: the birthplace, the zone, and this stop's UTC and local mean time (generator labels, §1.4.7 floors) */
  const pl = c0.input.place; const alts = c0.time.historicalAlternatives || []; const bh = REF.lmtBehindSec;
  sec += K.inspector.section('Resolved', `offline · tzdb ${esc(c0.time.tzdataVersion)}`, `<dl class="kv sl-kv">
    <dt>Place</dt><dd>${esc(pl.name)}<span class="sp ln num">${J.coord(pl.lat, pl.lon)}</span></dd>
    <dt>Zone</dt><dd>${esc(c0.time.zone)}<span class="sp ln num">${J.fOffset(REF.zoneOffsetMinutesAtBirth)} · ${ZONE}</span></dd>
    <dt>UTC</dt><dd class="num">${i >= 0 ? D.stops.utc[i] : '—'}</dd>
    <dt>LMT</dt><dd><span class="num">${i >= 0 ? D.stops.lmt[i] : '—'}</span><span class="sp num">${esc(REF.lmtOffsetLabel)}</span><span class="sp ln num">${Math.floor(Math.abs(bh) / 60)}m ${p2(Math.abs(bh) % 60)}s ${bh >= 0 ? 'behind' : 'ahead of'} ${ZONE} · not used</span></dd>
    <dt>Alternatives</dt><dd>${alts.length ? alts.map((a) => esc(a.label || String(a.offsetMinutes))).join(', ') : 'none<span class="sp">for this zone and date</span>'}</dd></dl>`);
  const warns = SU ? SU.warnings || [] : [];
  if (warns.length) { const nCh = SHODASHA.filter((k) => SUF[k] && SUF[k].status !== 'stable').length; // scope the quote: the engine names the vargas it warns on, the bar shows all 16
    sec += K.inspector.section('Warnings', `engine · ${UT}`, warns.map((w) => `<div class="callout">${J.ico('warn', 's14')}<span>${esc(w.message)}</span></div>`).join('')
      + (LAGNA_OK ? `<p class="sl-inote">${esc(`The engine's warning, quoted as written, names the vargas it warns on. The bar on the ladder covers all 16 varga Lagnas: ${nCh} of 16 ${nCh === 1 ? 'changes' : 'change'} within ${UT}.`)}</p>` : '')); }
  sec += K.inspector.section('Keys', '', `<dl class="sl-keys"><dt>${J.kbds('←', '→')}</dt><dd>probe ±1 min</dd><dt>${J.kbds('⇧', '←', '→')}</dt><dd>probe ±10 s (drag: 2 s within ±5 min)</dd><dt>${J.kbds('[', ']')}</dt><dd>${NO_FLIPS ? `previous / next flip: none listed within ${wTxt(WINS[WINS.length - 1])} here${LAGNA_OK ? '' : ' (beyond the polar limit no Lagna flip is listed)'}` : 'previous / next flip (rows and slots)'}</dd>
    <dt><kbd>Home</kbd></dt><dd>back to the recorded time</dd><dt><kbd>P</kbd></dt><dd>pin the probe</dd><dt>${J.kbds('+', '−')}</dt><dd>narrower / wider window</dd>${LAGNA_OK ? '<dt><kbd>E</kbd></dt><dd>all 16 varga Lagnas as rows; press again for D1, D9 and D10</dd>' : ''}<dt>${J.kbds('↑', '↓')}</dt><dd>facts list: row; <kbd>Enter</kbd> selects</dd><dt><kbd>esc</kbd></dt><dd>back to t₀, then clear, then close</dd></dl>`);
  /* its parts (the header line, then each section: K.inspector.section's one .ins-sec root), for chrome's patch */
  const body = [top, hero, ...sec.split('<div class="ins-sec">').filter(Boolean).map((x) => `<div class="ins-sec">${x}`)].filter(Boolean); inspectorHtml.last = { head, body };
  return `<aside class="inspector" aria-label="Inspector">${head}<div class="ins-body">${body.join('')}</div></aside>`;
}

/* ---------------------------------------------------------------------------------------------
   Motion and input. Probe: SCRUB (one frame per input, never tweened; the slots follow in the next animation frame and
   cross-fade only when a fact changes, never during a drag). Window preset: SHIFT, interpolated in log W (equal time,
   equal zoom ratio; --dur-shift, ease-standard), the probe's trial time kept; the lane labels switch from the start
   window's to the destination's at the log midpoint (opacity only). Nothing else moves.
   --------------------------------------------------------------------------------------------- */
function afterProbe() { st.raf = 0; drawSlots(st.cut || st.dragging || window.__perfRun ? 'cut' : 'fade'); st.cut = false; chrome(); }
function setProbe(ms, o = {}) {
  if (stopIndex(ms) < 0) ms = nearestStop(ms);
  if (ms === st.ms && !o.force) return; st.ms = ms; if (o.cut) st.cut = true;
  K.motion.scrub(`${ID}:scrub`, () => render({ force: !!window.__perfRun }));
  if (o.sync || window.__perfRun) { if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; } afterProbe(); } else if (!st.raf) st.raf = requestAnimationFrame(afterProbe);
  settleSoon();
}
function stepBy(d) { setProbe(clampStop(clampStop(st.ms, st.w) === st.ms ? st.ms + d : clampStop(st.ms, st.w), st.w)); }
function toFlip(dir) {
  const fl = flipsOf(st.w); const base = inWinMs(st.ms, st.w) ? st.ms : clampStop(st.ms, st.w);
  const t = dir > 0 ? fl.find((x) => x > base) : [...fl].reverse().find((x) => x < base); if (t !== undefined) setProbe(t);
}
function pin() { if (st.ms === 0 || st.pins.includes(st.ms)) return; st.pins.push(st.ms); if (st.pins.length > 3) st.pins.shift(); render({}); chrome(); settleSoon(); }
function updateRadios() { document.querySelectorAll(`.icard[data-inst="${ID}"] [aria-label="Window"] button`).forEach((b, i) => { const on = WINS[i] === st.w; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); }
function setWindow(w) {
  if (!WINS.includes(w) || w === st.w) return; const fromWd = st.wDisp; const v0 = st.view;
  const refA = viewRef(v0); // the labels on screen: an interrupted SHIFT keeps them
  const carry = K.motion.active.has(`${ID}:shift`) ? carryOf(v0) : null; // …at the opacity and ramp they have
  st.w = w; updateRadios(); st.shiftLog = { fromWd, to: w, refA, carry, checked: false };
  setA11y(); // the spoken list follows the chosen window at once, as the inspector does
  const key = `${ID}:shift`; const running = K.motion.active.has(key);
  K.motion.run(key, 'SHIFT', running ? null : Math.log(fromWd), Math.log(w), (lx, p) => {
    st.wDisp = p >= 1 ? w : Math.exp(lx);
    /* the landing is lite and settle completes it; with no SHIFT (reduced motion: --dur-shift 0) the step lands whole
       in one frame and nothing changes after it (§1.6) */
    if (p >= 1) { const whole = K.motion.ms('SHIFT') <= 0; render({ cold: true, lite: !whole }); settleSoon(); if (K.motion.frame !== null) settle(); }
    else render({ view: shiftView(st.wDisp, fromWd, w, refA, p, carry), audit: K.motion.frame !== null });
  });
  chrome();
}
/** Whether the view bar holds its controls with the section tabs at least 24 px clear of the right side's first one. */
function vbFits(bar) { const nav = bar.querySelector('nav'); const first = bar.querySelector('.viewbar > .grow + *');
  return bar.scrollWidth <= bar.clientWidth && (!nav || !first || first.getBoundingClientRect().left - nav.getBoundingClientRect().right >= 24); }
/** The collapsed control (I1 “keeps its title and stays one Tab stop”, I6 “a collapsed instrument still copies”, I9):
    its full name, its Devanagari and Copy as text on screen, one tab stop for expand; in the view bar, clear of the tabs. */
function collapsedAudit(card, bar) {
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); const bad = [];
  const t = card.querySelector('.ic-t'); const name = t ? t.innerText.replace(/\s+/g, ' ').trim() : '';
  if (name !== 'Sandhi Ladder सन्धि') bad.push(`its title reads “${name}”`);
  const shown = (n) => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden' && n.getBoundingClientRect().width >= 23.99 && n.getBoundingClientRect().height >= 23.99;
  if (!shown(card.querySelector('[data-copy]'))) bad.push('Copy as text is not on screen at ≥ 24 px');
  if (!shown(card.querySelector('[data-collapse]'))) bad.push('Expand is not on screen at ≥ 24 px');
  const r = card.getBoundingClientRect(); if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5) bad.push('it is off screen');
  const where = card.closest('.viewbar') ? 'viewbar' : card.closest('.canvas') ? 'canvas' : null; if (!where) bad.push('it is neither in the view bar nor on the canvas');
  if (where === 'viewbar' && !vbFits(bar)) bad.push('the view bar overflows or its section tabs come within 24 px of the right side');
  V.collapsedControl = { where, name, keycaps: !(bar && bar.classList.contains('sl-nokc')) };
  if (bad.length) err(`instrument ${ID}: the collapsed control: ${bad.join('; ')}`);
}
/** Layout by the canvas's height (I1: the traditional view first, at its designed size; never a squeeze).
    Open: the slots at their designed size, always on the canvas; their legend row under them when the ladder's
    minimal stack still fits below it, else the legend is the inspector's Chart key (after the hero, above the fold);
    a card body shorter than the stack scrolls (render: stack-or-scroll), the slots never do. All 16 Lagnas: the
    ladder takes the canvas and the inspector opens on a compact chart at the trial time with the legend.
    Collapsed: the card is its title row in full (“Sandhi Ladder सन्धि” and Copy as text at every width, I9 / I6): in
    the view bar where it fits (it takes no canvas height), else under the planet table as the canvas's last row, and
    the canvas is the Overview's layout: the slots, the legend and the planet table at its height. The slots stay the ladder's set
    (D1, D9, the nearest-flip varga), at t₀: collapsing leaves the companion unchanged (T-TRAD), so slot 3 is not
    swapped back to the Overview's Candra lagna; its header keeps its rule and the collapsed control's title says so. */
function layout() {
  const cv = document.querySelector('.canvas'); const el = body(); const lg = document.querySelector('.sl-lg'); const pt = document.querySelector('.sl-ptab');
  const card = document.querySelector(`.icard[data-inst="${ID}"]`); const vb = document.querySelector('.sl-vb');
  if (!cv || !lg || !pt || !card) return;
  const col = !K.card.open(ID); const act = document.activeElement; const had = act && card.contains(act);
  /* collapsed, the control's place, monotonic in width (it never sheds its name or Copy as text): the view bar as the
     Overview's right side's last control, at least 24 px clear of the section tabs; else the view bar with the section
     keycaps gone (jyotish.css's compact tier, which already applies below 1440: the digit stays in each tab's title and
     aria-keyshortcuts); else the canvas's last row, under the planet table (1280) */
  const bar = vb && vb.closest('.viewbar'); if (bar) bar.classList.remove('sl-nokc');
  if (col && vb && bar) { if (card.parentElement !== vb) vb.appendChild(card);
    if (!vbFits(bar)) bar.classList.add('sl-nokc');
    if (!vbFits(bar)) { bar.classList.remove('sl-nokc'); cv.appendChild(card); } }
  else if (col && card.parentElement !== cv) cv.appendChild(card);
  else if (!col && card.nextElementSibling !== pt) cv.insertBefore(card, pt);
  if (had && document.activeElement !== act) act.focus({ preventScroll: true }); // a DOM move drops the focus: give it back
  /* the chart legend has one home per state, never one that moves with the window's height: collapsed, the Overview's
     own row under the slots; open, the inspector's Chart key (after the hero, above its fold) */
  const lgIn = col ? 'slots' : 'inspector';
  /* the collapsed control's title (the kit's, after its toggle) names the slot set the canvas keeps */
  const cb = card.querySelector('[data-collapse]'); if (cb) cb.title = col ? `Expand (kept for this surface). The slots keep the ladder's set at t₀: ${SLOT_SET}` : 'Collapse (kept for this surface)';
  lg.hidden = lgIn !== 'slots'; pt.hidden = !col; st.legendIn = lgIn; ptable();
  if (el && el.clientWidth) { el.dataset.mw = Math.round(el.clientWidth); el.dataset.mh = Math.round(el.clientHeight); } // this caller re-renders; the kit's observer need not
  if (col) collapsedAudit(card, bar);
}
/** The slots are off the canvas (all 16 Lagnas): the inspector opens on a compact chart at the trial time. */
const slotsHidden = () => st.expanded;
/** Focus that sat in a region about to hide moves to the control that hid it (never to <body>). */
function keepFocus(region, to) { const a = document.activeElement; if (a && region && region.contains(a) && to) to.focus({ preventScroll: true }); }
function setExpanded(on) {
  if (on) keepFocus(document.querySelector('.canvas > .sl-trad'), document.querySelector('.sl-expand')); // E from a slot chart: focus stays on the toggle
  st.expanded = on; const cv = document.querySelector('.canvas'); cv.classList.toggle('sl-expanded', on);
  const b = document.querySelector('.sl-expand'); if (b) b.setAttribute('aria-pressed', String(on));
  const shifting = st.view && st.view.shifting && (K.motion.frame !== null || K.motion.active.has(`${ID}:shift`));
  layout(); fitCaption(); render(shifting ? {} : { cold: true }); if (!on) drawSlots('cut'); chrome(); settleSoon(); // mid-SHIFT: the SHIFT's own frame, as on resize
}
/** The card collapsed or expanded (the kit's control, its handler first): collapsed, the probe goes back to t₀ (the
    ladder that set it is gone) and the Overview's planet table returns; expanded, the kit mounts and audits the card. */
function onCollapse() {
  if (!K.card.open(ID) && st.ms !== 0) { st.ms = 0; st.cut = true; st.announced = null; }
  layout(); drawSlots('cut'); chrome(); if (K.card.open(ID)) { fitCaption(); } settleSoon();
}
function select(f) { K.bus.select(f, 'click'); }
/** The Overview's planet table under a collapsed card follows the graha focus, as on the Overview. */
function ptable() { const pt = document.querySelector('.sl-ptab'); if (!pt || pt.hidden) return; const fz = K.bus.state.focus; const h = J.planetTable(c0, fz && fz.kind === 'graha' ? fz.id : null, DENSITY); if (pt.__h !== h) { pt.innerHTML = h; pt.__h = h; } }
/** Focus the facts list's option for row id (after its Clear button leaves); the probe when the row is not shown. */
function focusOpt(id) {
  requestAnimationFrame(() => { const o = body() && body().querySelector('.sl-ov'); if (!o) return; const n = o.querySelector(`.sl-opt[data-row="${CSS.escape(id || '')}"]`);
    if (n) { st.optId = id; o.querySelectorAll('.sl-opt').forEach((x) => { x.tabIndex = x === n ? 0 : -1; }); n.focus({ preventScroll: true }); } else { const sl = o.querySelector('.sl-slider'); if (sl) sl.focus({ preventScroll: true }); } });
}
function escape() {
  if (st.ms !== 0) { setProbe(0); return; } if (K.bus.state.focus) { select(null); return; }
  location.href = '../02-workspace-north.html'; // close: back to the Overview
}
/** The global shortcuts (also reached from the overlay's own handlers for the keys their roles do not own). */
function globalKey(e) {
  const k = e.key; if (!cardOpen()) return false; // a collapsed ladder takes no keys
  if (k === 'ArrowLeft' || k === 'ArrowRight') { const d = k === 'ArrowLeft' ? -1 : 1; stepBy(e.shiftKey ? d * 10000 : d * MIN); return true; }
  if (k === '[' || k === ']') { toFlip(k === ']' ? 1 : -1); return true; }
  if (k === 'Home') { setProbe(0); return true; }
  if (k === 'p' || k === 'P') { pin(); return true; }
  if ((k === 'e' || k === 'E') && LAGNA_OK) { setExpanded(!st.expanded); return true; }
  if (k === '+' || k === '=') { setWindow(WINS[Math.max(0, WINS.indexOf(st.w) - 1)]); return true; }
  if (k === '-' || k === '_' || k === '−') { setWindow(WINS[Math.min(WINS.length - 1, WINS.indexOf(st.w) + 1)]); return true; }
  if (k === 'Escape') { escape(); return true; }
  return false;
}
/** Probe position → the nearest stop in the shown window (2 s apart within ±5 min, 10 s beyond); flips pull within 4 px. */
function msAtX(x) {
  const g = st.g; const wd = (st.view ? st.view.wDisp : st.w) * MIN; const ms = ((x - g.x0) / g.P) * 2 * wd - wd; const lo = -wd, hi = wd;
  let best = nearestStop(Math.max(lo, Math.min(hi, ms)), lo, hi); let dmin = 4;
  for (const f of flipsOf(reqWin(st.view ? st.view.wDisp : st.w))) { if (f <= lo || f >= hi) continue; const d = Math.abs(st.S.X(f) - x); if (d <= dmin) { dmin = d; best = f; } }
  return best;
}
function hitAt(cx, cy) {
  const svg = body() && body().querySelector('svg.inst'); if (!svg || !st.S) return null; const rc = svg.getBoundingClientRect(); const x = cx - rc.left, y = cy - rc.top; const g = st.g, S = st.S;
  /* the pointer targets are the overlay's own boxes (I6): a bar cell's 24 px button (its cell's width, 24 px tall about
     its centre), the probe's 24 px column (the slider), the facts list's rows (each the row's band: rows are 18 px
     apart, so the facts list in the inspector repeats each row as a 24 px button, WCAG 2.5.8's equivalent), and the
     plot: one scrub surface (lanes, ticks and the bracket row) */
  if (st.foot && y >= st.foot.top) return x >= g.x0 - 6 && x <= g.x0 + g.P + 6 ? { kind: 'plot', x } : null; // the pinned footer (the bracket row) covers the lanes under it
  for (const c of S.info.cells) { const yc = c.y + c.h / 2; if (x >= c.x && x <= c.x + c.w && y >= yc - 12 && y <= yc + 12) return { kind: 'cell', k: c.k, x }; }
  const P = S.info.probe; if (P && Math.abs(x - P.px) <= 12 && y >= P.top && y <= P.bot) return { kind: 'probe', x };
  for (const r of g.rows) { const y0 = g.y[r.id]; if (y < y0 || y >= y0 + g.h) continue;
    if (x < g.KR + 6) return { kind: 'row', id: r.id, x };
    if (x >= g.x0 && x <= g.x0 + g.P) { const I = S.info.rows[r.id]; const ms = ((x - g.x0) / g.P) * 2 * S.hi - S.hi; const s = I && I.segs ? I.segs.find((q) => q.a <= ms && ms < q.b && ms >= -I.wl && ms <= I.wl) || null : null; return { kind: 'seg', id: r.id, s, x }; } }
  if (x >= g.x0 - 6 && x <= g.x0 + g.P + 6 && y >= g.tk - 6 && y <= g.H) return { kind: 'plot', x };
  return null;
}
function segMid(s) { const lo = Math.max(s.a, st.S.lo), hi = Math.min(s.b, st.S.hi); const m = nearestStop((lo + hi) / 2, lo, hi); return m >= s.a && m < s.b ? m : stopIndex(s.a) >= 0 ? s.a : m; }
function moveInRow(id, dir) { // the facts list's ← / →: the probe to the midpoint of the neighbouring segment in that row
  const I = st.S && st.S.info.rows[id]; if (!I || !I.segs) return; const i = I.segs.findIndex((s) => s.a <= st.ms && st.ms < s.b);
  const j = i < 0 ? (dir > 0 ? 0 : I.segs.length - 1) : i + dir; if (j < 0 || j >= I.segs.length) return; setProbe(segMid(I.segs[j]));
}
function selectCell(k) { if (!shownRows().some((r) => r.id === k) && LAGNA_OK) setExpanded(true); const fz = K.bus.state.focus; select(fz && fz.kind === 'fact' && fz.key === k ? null : { kind: 'fact', key: k }); }
function wireOverlay(o) {
  o.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target; const k = e.key; let done = false;
    if (t.classList.contains('sl-slider')) {
      if (k === 'ArrowUp') { stepBy(MIN); done = true; } else if (k === 'ArrowDown') { stepBy(-MIN); done = true; }
      else if (k === 'PageUp' || k === 'PageDown') { stepBy((k === 'PageUp' ? 1 : -1) * 10 * MIN); done = true; } else done = globalKey(e);
    } else if (t.classList.contains('sl-opt')) {
      const opts = [...o.querySelectorAll('.sl-opt')]; const i = opts.indexOf(t); const go = (j) => { const n = opts[Math.max(0, Math.min(opts.length - 1, j))]; st.optId = n.dataset.row; opts.forEach((x) => { x.tabIndex = x === n ? 0 : -1; }); n.focus({ preventScroll: true }); };
      if (k === 'ArrowDown') { go(i + 1); done = true; } else if (k === 'ArrowUp') { go(i - 1); done = true; } else if (k === 'Home') { go(0); done = true; } else if (k === 'End') { go(opts.length - 1); done = true; }
      else if (k === 'Enter' || k === ' ') { const fz = K.bus.state.focus; select(fz && fz.kind === 'fact' && fz.key === t.dataset.row ? null : { kind: 'fact', key: t.dataset.row }); done = true; }
      else if (k === 'ArrowLeft' || k === 'ArrowRight') { moveInRow(t.dataset.row, k === 'ArrowLeft' ? -1 : 1); done = true; } else done = globalKey(e);
    } else if (t.classList.contains('sl-cb')) {
      const bs = [...o.querySelectorAll('.sl-cb')]; const i = bs.indexOf(t); const go = (j) => { st.barI = Math.max(0, Math.min(bs.length - 1, j)); bs.forEach((x, n) => { x.tabIndex = n === st.barI ? 0 : -1; }); bs[st.barI].focus({ preventScroll: true }); };
      if (k === 'ArrowRight') { go(i + 1); done = true; } else if (k === 'ArrowLeft') { go(i - 1); done = true; } else if (k === 'Home') { go(0); done = true; } else if (k === 'End') { go(bs.length - 1); done = true; }
      else if (k === 'Enter' || k === ' ') { st.barI = i; selectCell(t.dataset.k); done = true; } else done = globalKey(e);
    }
    if (done) { e.preventDefault(); e.stopPropagation(); const a = document.activeElement; if (a && o.contains(a)) keepInView(a); } // a key on a control the body was scrolled away from brings it back
  });
  /* keyboard focus (focus-visible: Tab, the arrows, a key that moved it) brings the control whole into view; a pointer's
     focus (the probe's column, grabbed) never scrolls the body under the pointer */
  o.addEventListener('focusin', (e) => { if (e.target.classList.contains('sl-opt')) st.optId = e.target.dataset.row; if (e.target.classList.contains('sl-cb')) st.barI = [...o.querySelectorAll('.sl-cb')].indexOf(e.target);
    if (e.target.matches(':focus-visible')) { const t = e.target; if (st.syncing) queueMicrotask(() => keepInView(t)); else keepInView(t); } }); // (focus given back mid-render: once the frame is drawn)
}
/** The chart's hit shape under a client point: the topmost .hit whose fill holds it, in its own user space. */
/** The chart object under a client point (the chart's marks sit under pointer-events: none, which hit testing skips,
    so they are tested by geometry): a graha token's glyph box (2 px slack) first, then the house whose fill holds
    it. The As token is the Lagna, bhāva 1. Returns a focus object or null. */
function chartHitAt(svg, cx, cy) {
  const top = [...svg.parentElement.querySelectorAll(':scope > svg.chart')].pop() || svg; // the visible layer of a cross-fade
  for (const t of top.querySelectorAll('text.tk')) { const m = t.getScreenCTM(); if (!m) continue; const p = new DOMPoint(cx, cy).matrixTransform(m.inverse()); const b = t.getBBox();
    if (p.x >= b.x - 2 && p.x <= b.x + b.width + 2 && p.y >= b.y - 2 && p.y <= b.y + b.height + 2) { const id = t.textContent.trim(); return id === 'As' ? { kind: 'house', h: 1, tok: 'As' } : PLANETS.includes(id) ? { kind: 'graha', id } : null; } }
  const hs = [...top.querySelectorAll('.hits > .hit')];
  for (let i = hs.length - 1; i >= 0; i--) { const h = hs[i]; const m = h.getScreenCTM(); if (!m || typeof h.isPointInFill !== 'function') continue;
    if (h.isPointInFill(new DOMPoint(cx, cy).matrixTransform(m.inverse()))) return K.companion.focusOf(h); }
  return null;
}
const OWN = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Enter', ' ']);
/** The ladder hover's REVEAL to the slots (sent only while it changes): a Moon row reveals the Moon in every slot; a
    Lagna row or bar cell reveals the Lagna in its own varga's slot (revealFor). */
function hoverReveal(hv) {
  let want = null; if (hv && hv.cell) want = { kind: 'fact', key: hv.cell }; else if (hv && ROW[hv.id]) { const r = ROW[hv.id]; want = r.group === 'moon' ? MOON : r.group === 'lagna' ? { kind: 'fact', key: r.id } : null; }
  if (want || st.revealing) { K.bus.reveal(want, 'hover'); st.revealing = !!want; }
}
function wire(root) {
  K.bus.on((type) => { if (type === 'focus') { render({}); drawSlots('cut'); ptable(); chrome(); settleSoon(); } else if (type === 'reveal') { slotReveal(); applyHover(); } });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-collapse]')) { onCollapse(); return; } // the kit's handler ran first and toggled the card
    const tr = e.target.closest('.sl-ptab tbody tr'); if (tr) { const id = ['As', ...PLANETS][[...tr.parentElement.children].indexOf(tr)]; const fz = K.bus.state.focus; select(fz && fz.kind === 'graha' && fz.id === id ? null : { kind: 'graha', id }); return; }
    const fb = e.target.closest('.sl-fb'); if (fb) { const id = fb.dataset.row; const fz = K.bus.state.focus; if (ROW[id]) select(fz && fz.kind === 'fact' && fz.key === id ? null : { kind: 'fact', key: id }); else selectCell(id); return; }
    if (e.target.closest('.slots')) { // a graha token or a house, by geometry (chartHitAt): the slots are peers in the selection
      const svg = e.target.closest('svg.chart'); const f = svg ? chartHitAt(svg, e.clientX, e.clientY) : null; if (f) { delete f.tok; select(f); } return; }
    const wb = e.target.closest('[aria-label="Window"] button'); if (wb) { setWindow(WINS[[...wb.parentNode.children].indexOf(wb)]); return; }
    if (e.target.closest('.sl-expand')) { setExpanded(!st.expanded); return; }
    if (e.target.closest('.sl-clear')) { const id = focusRow(); select(null); focusOpt(id); return; } // the button leaves with the focus: focus goes to the cleared row
    const a = e.target.closest('[data-act]'); if (a) { const act = a.dataset.act; if (a.getAttribute('aria-disabled') === 'true') return;
      if (act === 'back' || act === 'fwd') stepBy((act === 'back' ? -1 : 1) * (e.shiftKey ? 10000 : MIN)); else if (act === 'prev' || act === 'next') toFlip(act === 'next' ? 1 : -1);
      else if (act === 'pin') pin(); else if (act === 'rec') setProbe(0); }
  });
  /* the view bar (the Overview's): the chart style redraws the slots and the inspector's compact chart in it (I2: the
     ladder is a time frame, no wheel to turn); the density sets the planet table's (back when the card is collapsed) */
  const STYLES = ['north', 'south', 'east'];
  wireRadios(root.querySelector('.viewbar [aria-label="Chart style"]'), (i) => { if (STYLES[i] === STYLE) return; STYLE = STYLES[i];
    document.querySelectorAll(SLOT_SEL).forEach((el) => { el.dataset.style = STYLE; }); drawSlots('cut'); chrome(); settleSoon(); });
  wireRadios(root.querySelector('.viewbar [aria-label="Density"]'), (i) => { DENSITY = ['prac', 'res'][i]; ptable(); });
  /* the Window radiogroup: one tab stop, arrows change the window */
  const rg = root.querySelector(`.icard[data-inst="${ID}"] [aria-label="Window"]`); updateRadios();
  if (rg) rg.addEventListener('keydown', (e) => { const i = WINS.indexOf(st.w); let j = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(WINS.length - 1, i + 1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, i - 1); else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = WINS.length - 1;
    if (j === null) return; e.preventDefault(); setWindow(WINS[j]); rg.children[j].focus(); });
  /* the slot charts: arrows move a keyboard house ring, Enter / Space select it; hover REVEALs the object under the
     pointer (a graha token or a house) in the slots and lights the ladder rows it relates to */
  const slots = root.querySelector('.slots');
  if (slots) { slots.addEventListener('pointermove', (e) => { const svg = e.target.closest && e.target.closest('svg.chart'); let f = svg ? chartHitAt(svg, e.clientX, e.clientY) : null;
      if (f && f.tok === 'As') f = { kind: 'fact', key: svg.closest('[data-key]').dataset.key }; else if (f) delete f.tok; // a slot's As token is that varga's Lagna: its row and bar cell
      st.slotHover = !!f; K.bus.reveal(f, 'hover'); });
    slots.addEventListener('pointerleave', () => { if (st.slotHover) { st.slotHover = false; K.bus.reveal(null, 'hover'); } }); slots.addEventListener('keydown', (e) => { const el = e.target.closest && e.target.closest('[data-mount="companionChart"]'); if (!el) return; const k = el.dataset.key; const kb = st.kbd[k];
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
        st.kbd[k] = !kb ? 1 : fwd ? (kb % 12) + 1 : ((kb + 10) % 12) + 1; st.kbdFocus = k; drawSlot(el, 'cut'); }
      else if ((e.key === 'Enter' || e.key === ' ') && kb) { e.preventDefault(); select({ kind: 'house', h: kb }); } });
    slots.addEventListener('focusout', (e) => { if (st.redrawing) return; const el = e.target.closest && e.target.closest('[data-mount="companionChart"]'); if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
      const k = el.dataset.key; if (st.kbd[k]) { delete st.kbd[k]; if (st.kbdFocus === k) st.kbdFocus = null; requestAnimationFrame(() => drawSlot(el, 'cut')); } }); }
  /* the time bar's ⇧← / ⇧→ belong to the probe while the ladder is open (spec question for the owner) */
  root.querySelectorAll('.timebar [aria-label*="(shift"]').forEach((b) => b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/ \(shift [←→]\)/, '')));
  /* pointer: geometry hits on the card body */
  const el = body(); let drag = null;
  el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const h = hitAt(e.clientX, e.clientY); if (!h) return;
    drag = { id: e.pointerId, x: e.clientX, h, moved: h.kind === 'probe' };
    try { el.setPointerCapture(e.pointerId); } catch (_) { /* pointer already released */ }
    if (['probe', 'plot', 'seg'].includes(h.kind)) { const sl = el.querySelector('.sl-slider'); if (sl) sl.focus({ preventScroll: true }); }
    if (drag.moved) { st.dragging = true; st.hover = null; applyHover(); hoverReveal(null); setProbe(msAtX(h.x), { cut: true }); } e.preventDefault(); });
  el.addEventListener('pointermove', (e) => {
    if (!drag) { const h = hitAt(e.clientX, e.clientY); el.dataset.cur = h ? h.kind : ''; const hv = h && (h.kind === 'seg' || h.kind === 'row') ? { id: h.id, s: h.s || null } : h && h.kind === 'cell' ? { cell: h.k } : null;
      const hk = (x) => (!x ? '' : x.cell ? `c${x.cell}` : `${x.id}|${x.s ? x.s.a : ''}`);
      if (hk(hv) !== hk(st.hover)) { st.hover = hv; applyHover(); } hoverReveal(hv); return; }
    if (e.pointerId !== drag.id) return; const svg = el.querySelector('svg.inst'); const x = e.clientX - svg.getBoundingClientRect().left;
    if (!drag.moved && Math.abs(e.clientX - drag.x) > 3 && ['seg', 'plot'].includes(drag.h.kind)) { drag.moved = true; st.dragging = true; st.hover = null; applyHover(); hoverReveal(null); }
    if (drag.moved) setProbe(msAtX(x), { cut: true }); });
  const up = (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; st.dragging = false;
    if (d.moved) { settleSoon(); return; } const h = d.h;
    if (h.kind === 'seg') { const fz = K.bus.state.focus; if (!(fz && fz.kind === 'fact' && fz.key === h.id)) select({ kind: 'fact', key: h.id }); setProbe(msAtX(h.x)); } // a click in a lane: the probe where the pointer is, the row selected
    else if (h.kind === 'row') { const fz = K.bus.state.focus; select(fz && fz.kind === 'fact' && fz.key === h.id ? null : { kind: 'fact', key: h.id }); }
    else if (h.kind === 'cell') selectCell(h.k);
    else if (h.kind === 'plot') setProbe(msAtX(h.x)); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('scroll', () => pinFoot(), { passive: true }); // a scrolling body keeps its footer at the visible bottom
  for (const ev of ['wheel', 'pointerdown', 'touchstart']) el.addEventListener(ev, () => { st.userScroll = true; }, { passive: true }); // (keepInView's read-back skips a scroll the user made)
  el.addEventListener('pointerleave', () => { if (!drag && st.hover) { st.hover = null; applyHover(); } hoverReveal(null); el.dataset.cur = ''; });
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target;
    if (t.closest && t.closest('input, textarea, select, [contenteditable="true"], .sl-ov')) return; // the overlay's handler already ran
    // composite widgets and scroll areas own their arrows, Home / End, Enter and Space; other shortcuts stay global
    if (OWN.has(e.key) && t.closest && t.closest('[role="radiogroup"], [role="tablist"], [role="toolbar"], [role="listbox"], [role="menu"], .timebar, .slots, .ins-body')) return;
    if (globalKey(e)) e.preventDefault();
  });
  let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { layout(); fitCaption(); chrome(); render(st.view && st.view.shifting ? {} : { cold: true }); drawSlots('cut'); settleSoon(); }); });
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
function slotHtml(k, i) {
  const nm = SLOTN(k); const scheme = k === 'D1' ? 'whole sign' : k === 'Chandra' ? 'from Moon' : `${J.METHOD[c0.vargas.charts[k].method]} · ${nm[2]}`;
  let note;
  if (k === 'Chandra') note = `<span class="h-note" title="${esc(`Candra lagna (the Moon's rāśi as bhāva 1, the D1 signs): beyond the polar limit no varga Lagna flip is listed, so the third slot shows the chart the Moon rows hold (${W_LAGNA})`)}">${sa('from Moon')}</span>`;
  else if (i === 2) { const ch = slotEdge(); const before = D.slot3EdgeMs <= 0;
    const what = ch ? (before ? `entered ${SIGNS[ch.to].iast} (from ${SIGNS[ch.from].iast}) in ${ch.label} ${ZONE}` : `leaves ${SIGNS[ch.from].iast} for ${SIGNS[ch.to].iast} in ${ch.label} ${ZONE}`) : '';
    // its own ladder (fitSl3), not .m-pre (the compact tier hides that whole): the rule “nearest flip” never goes
    const ex = ch ? `. ${edgeExact(`${k} Lagna`, ch.atMs, ch.label, ch.wallMs, 0)}` : '';
    note = `<span class="h-note" data-sl3 title="${esc(`${k} Lagna ${what} (${off(D.slot3EdgeMs)}, ${OFFU(D.slot3EdgeMs)}): of the 16 varga Lagnas, the flip nearest the recorded time t₀ · ${scheme}${ex}`)}"><span class="sl3-p">${SL3_RUNGS()[0]}</span> · <span class="num">${off(D.slot3EdgeMs)}</span></span>`; }
  else note = k === 'D1' ? `<span class="h-note" title="${esc(scheme)}">${sa(scheme)}</span>` : `<span class="h-note" title="${esc(scheme)}"><span class="m-pre">${sa(J.METHOD[c0.vargas.charts[k].method])} · </span>${sa(nm[2])}</span>`;
  return `<section class="panel slot" data-min-w="${SLOT_MIN}" aria-label="${esc(`Slot ${i + 1}: ${nm[0]}`)}"><div class="slot-h"><div class="r1"><span class="vname"><b>${k === 'Chandra' ? 'Mo' : k}</b>&nbsp;${sa(nm[0])}${deva(nm[1])}</span><span class="grow"></span>${note}</div>
    <div class="r2"></div></div><div class="chartwrap sl-cw" data-mount="companionChart" data-style="${STYLE}" data-key="${k}"></div><ol class="sr-only"></ol></section>`;
}
/** The slots' designed width (I1): three across the canvas at 1280 (306.7 px each), the Overview's own slot row. */
const SLOT_MIN = 306;
/** The Viṃśottarī seed chip: the dates' drift per minute and over ±U, with the variant it holds for (dashas §1.8). */
function dashaChip() {
  const sd = D.seed; const offM = sd.measuredOffsetMinutes; const sh = sd.shiftAtU[`U${U_MIN}`]; // the zone's offset at the first MD end (generator), not the birth's
  if (sd.method !== DS.balanceMethod) err(`sandhi: seed measured with balance ${sd.method}, chart uses ${DS.balanceMethod}`);
  if (DS.yearLength === 'sidereal' && Math.abs(sd.yearDaysEff - DS.customYearDays) > 1e-9) err(`sandhi: seed year ${sd.yearDaysEff} d ≠ chart year ${DS.customYearDays} d`);
  const yr = `${DS.yearLength} year ${J.truncFixed(sd.yearDaysEff, 6)} d`;
  const sg = (x) => `${x > 0 ? '+' : ''}${J.truncFixed(x, 1)}`;
  let over = '';
  /* ∓ (U+2213) is in none of the faces the page loads (the Inter subsets stop at U+2212): it is set in the face the
     system's fallback finds for it (.sl-mp, Lucida Grande on macOS), named, so the first layout opens that one face
     rather than searching the system's whole fallback cascade (~7 ms of the first paint) for one glyph */
  const MP = '<span class="sl-mp">∓</span>';
  if (sh) { const a = J.truncFixed(Math.abs(sh.minus), 0), b = J.truncFixed(Math.abs(sh.plus), 0); const pm = sh.minus > 0 && sh.plus < 0 ? MP : sh.minus < 0 && sh.plus > 0 ? '±' : null;
    over = pm && a === b ? ` · ${pm}${a} d at ±${U_MIN} min` : ` · ${sg(sh.minus)} / ${sg(sh.plus)} d at ${MP}${U_MIN} min`; }
  const title = `Viṃśottarī, ${yr} (dasha.yearLength = ${DS.yearLength}), balance from ${BALANCE} (dasha.balanceMethod = ${DS.balanceMethod}): moving the birth time by +1 min moves the end of the first Mahādaśā (${sd.firstMdKey}, ${J.fDT(sd.measuredAt, offM)} ${ZONE}, ${J.fOffset(offM)}) by ${J.truncFixed(sd.daysPerMinute, 3)} days.`
    + (sh ? ` Over the uncertainty it moves ${sg(sh.minus)} d at −${U_MIN} min and ${sg(sh.plus)} d at +${U_MIN} min (oracle dashas.py at t₀ ± U; figures truncated).` : '')
    + ' Seed sensitivity measured at the first MD end (oracle dashas.py, request DashaTree.seedSensitivity); the drift sawtooth waits for request BT4';
  DASHA_TITLE = title;
  return `<span class="chip sl-dasha" title="${esc(title)}"><span>${sa('Daśā')} dates</span><b class="num">${J.truncFixed(sd.daysPerMinute, 1)} d</b><span>per +1 min<span class="f">${over}</span></span><span class="sr-only">${esc(` (${title})`)}</span></span>`;
}
let DASHA_TITLE = '';
const dashaSpoken = () => `Daśā dates: ${DASHA_TITLE}`;
/** The page: the Overview's slots and legend (the traditional view, first and at their designed width, I1) above the
    ladder card, as on the Overview (not an .irow: the slots are the Overview's chart.js charts, whose R / C markers
    and S-class numerals are under 10 px, the companion-chart case the gate notes as the owner's I4 decision; see the
    report); the card's header carries its own event stepper (Flip [ ], I5) and the window, never a second instant;
    pin and back-to-t₀ live with the trial time in the inspector's hero. */
function page() {
  let flip = K.stepper({ id: ID, event: 'Flip', keys: ['[', ']'], onStep: (d) => { if (!NO_FLIPS) toFlip(d); } });
  if (NO_FLIPS) flip = flip.replace(/<button data-dir="(-?1)" aria-label="([^"]*)" title="[^"]*"/g, (m, d, a) => `<button data-dir="${d}" aria-label="${a}" aria-disabled="true" title="${esc(`${a}: none is listed within ${wTxt(WINS[WINS.length - 1])} at this birthplace${LAGNA_OK ? '' : ' (beyond the polar limit no Lagna flip is listed)'}`)}"`);
  const controls = `${dashaChip()}${J.seg('Window', WINS.map((w) => [String(w), wSeg(w)]), String(st.w))}${flip}${LAGNA_OK ? `<button class="ctl sl-expand" aria-pressed="${st.expanded}" title="All 16 varga Lagnas as rows: the ladder takes the whole canvas and a compact chart stays in the inspector; press again for D1, D9 and D10 (E)">All 16 Lagnas<kbd>E</kbd></button>` : ''}`;
  const card = K.card({ id: ID, title: 'Sandhi Ladder', deva: 'सन्धि', caption: capRungs()[0], controls, aria: 'Sandhi Ladder: birth-time sensitivity' }).replace(/^(\s*<section class="icard)/, '$1 sl-card');
  if (card.indexOf('sl-card') < 0) err('sandhi: K.card() markup changed; the card is not styled');
  const lg = J.legend().replace(/^\s*<div class="legend"/, '<div class="legend sl-lg" data-role="legend" hidden');
  if (lg.indexOf('sl-lg') < 0) err('sandhi: J.legend() markup changed; the slot legend is not placed');
  /* the Overview's planet table (the area the ladder card takes): back, at the Overview's height, when the card is
     collapsed into the view bar's holder (right) */
  const ptab = `<section class="panel lower sl-ptab" aria-label="Grahas" hidden>${J.planetTable(c0, null, 'prac')}</section>`;
  const html = K.shell({ canvas: `<div class="sl-trad" role="group" aria-label="The slot charts at the trial time"><div class="slots">${D.slots.map(slotHtml).join('')}</div></div>${lg}${card}${ptab}`, right: viewbarRight(STYLE, DENSITY), label: 'Birth-time sensitivity', section: 'Overview' });
  return st.expanded ? html.replace('<main class="canvas"', '<main class="canvas sl-expanded"') : html;
}
K.boot(page, (root) => {
  wire(root); if (!st.laidOut) { st.laidOut = true; layout(); } if (cardOpen() && !document.querySelector(`[data-mount="${ID}"] > svg.inst`)) render({ cold: true, audit: true });
  fitCaption(); chrome(); st.booted = true; if (cardOpen()) audit(); auditEq(); setA11y(); st.announced = factsNow(); selfCheck();
  window.__sandhi = { st, render, setProbe, setWindow, setExpanded, audit, auditEq, settle, trialChart, FACTS, hitAt, valueText, rowItems, flipsOf, holdOf, off, stopLab, build, geometry, shiftView, coldView };
  const ease = K.bezier(0.2, 0, 0, 1);
  window.__perf = { id: ID,
    /* step i of n across the window, at the middle of its 1/n part (so step 1 of 2 is off t₀, as a scrub is) */
    scrub: (i, n) => { setProbe(clampStop(-st.w * MIN + (2 * st.w * MIN * (i + 0.5)) / n, st.w), { sync: true, force: true }); document.body.getBoundingClientRect(); },
    morph: (p) => { const x = Math.exp(Math.log(30) + (Math.log(60) - Math.log(30)) * ease(p)); render({ view: shiftView(x, 30, 60, 30, p), force: true }); document.body.getBoundingClientRect(); },
    /* (own driver) the expanded ±60 → ±2 h SHIFT's interior, and the lite landing frame */
    shiftX: (p) => { const x = Math.exp(Math.log(60) + (Math.log(120) - Math.log(60)) * ease(p)); render({ view: shiftView(x, 60, 120, 60, p), force: true }); document.body.getBoundingClientRect(); },
    landing: () => { render({ cold: true, lite: true, force: true }); document.body.getBoundingClientRect(); },
    reset: () => { setProbe(0, { sync: true, force: true }); render({ cold: true, audit: true }); } };
  /* the motions a user can start (the gate's reduced-motion pass runs each): the window SHIFT to the next preset */
  window.__motion = { shift: () => setWindow(WINS[(WINS.indexOf(st.w) + 1) % WINS.length]) };
  const to = +qs.get('to'); if (WINS.includes(to) && to !== st.w) setWindow(to); // with ?frame=f: the SHIFT frozen at f
}, { states: ['ref', 'c2', 'polar', 'unknown'], gateModes: gateModes() });

/* ---------------------------------------------------------------------------------------------
   Unknown birth time (SCOPE I7; unknown-time S4). The engine returns no SensitivityResult (ChartResult.sensitivity is
   null): there is no recorded time to probe around. The ladder becomes the birth's civil day, 00:00 to 24:00 on the
   birthplace clock (F4 on the engine's unknownTime window, generated by tools/gen_06-sandhi-ladder.py and re-found on
   the oracle): a fact that holds all day is one bar; a fact that changes is its segments, each edge a flip, and edges
   shared by rows a junction (the Moon's nakṣatra and the daśā seeds it sets). The Moon's pāda and the vāra are
   undetermined for the chart (c.indeterminate) yet known at every clock time of the day: they are day rows like the
   nakṣatra. A fact that no time of the day fixes says so in its lane, never a noon value: the Lagna (its own group)
   and the Cara seed (under Daśā; its seed is the Lagna). Above it, the traditional view: the Candra lagna chart and
   the graha table, the kit's (no Lagna; the Moon as its day range). A body shorter than the rows' stack scrolls (the
   companions never do). Static: no probe, no motion. Reads only J, K and this state's data (it runs before the rest
   of this file's constants exist).
   --------------------------------------------------------------------------------------------- */
function unknownPage() {
  const ID = 'sandhi'; const { esc, sa, deva, GR, SIGNS, NAK, VARA } = J; const KLu = K.label; const r3u = K.util.r3;
  const c = ST.raw(ST.c); const DU = ST.page('sandhi'); const zone = J.zabbr(c.time.zone); const OFFu = J.OFF(c);
  const UDm = ST.undetermined().Mo; // the Moon's day range and candidates exactly as the kit's graha table writes them
  if (!UDm) throw new Error('sandhi: unknown state without an undetermined Moon (c.indeterminate has no bodies.Mo.*)');
  const DAY = J.fDate(DU.window.start + 1 / 24, OFFu); const R = DU.rows; const UNK = 'undetermined: the birth time is unknown';
  const FVu = '400 10.5px Inter', F10u = '400 10px Inter', F10Bu = '600 10px Inter';
  const HIu = KLu.hi; const LANGu = KLu.lang;
  const sysName = { vimshottari: 'Viṃśottarī', yogini: 'Yoginī', ashtottari: 'Aṣṭottarī' };
  const yrs = (n) => `${n} year${n === 1 ? '' : 's'}`;
  /* names: drawn (the label script) and spoken (IAST, with the graha's English name) */
  const VHu = HIu && window.INST.labels ? window.INST.labels.vara : null; const pq = (v) => [Math.floor(v / 4), (v % 4) + 1]; // pāda: (nakṣatra, quarter)
  const drawn = (id, s) => (id === 'moonSign' ? KLu.signName(s.value) : id === 'moonNakshatra' ? KLu.nakName(s.value)
    : id === 'moonPada' ? `${KLu.nakName(pq(s.value)[0])} ${pq(s.value)[1]}` : id === 'vara' ? (VHu ? VHu[s.value].deva : VARA[s.value][0])
      : id === 'yogini' ? `${HIu ? s.deva : s.iast} · ${KLu.graha(s.planet)}` : KLu.grahaName(s.value));
  const spoken = (id, s) => (id === 'moonSign' ? SIGNS[s.value].iast : id === 'moonNakshatra' ? NAK[s.value].iast
    : id === 'moonPada' ? `${NAK[pq(s.value)[0]].iast} pāda ${pq(s.value)[1]}` : id === 'vara' ? VARA[s.value][0]
      : id === 'yogini' ? `${s.iast} (${GR[s.planet].iast}, ${yrs(s.years)})` : `${s.value} (${GR[s.value].iast}, ${yrs(s.years)})`);
  const spanOf = (s) => (s.fromDayStart && s.toDayEnd ? 'all day' : s.fromDayStart ? `until ${s.endLabel}` : s.toDayEnd ? `from ${s.startLabel}` : `${s.startLabel} to ${s.endLabel}`);
  const spanSay = (s) => (s.fromDayStart && s.toDayEnd ? 'all day' : `from ${s.fromDayStart ? '00:00' : s.startLabel} to ${s.toDayEnd ? '24:00' : s.endLabel}`);
  const unav = (DU.unavailable || []).find((u) => u.system === 'chara');
  /* T-STATE in the Candra lagna chart: chart.js speaks each graha with its degree (the house labels and the panel's
     sr-only list: “Moon 22 degrees 25 minutes”), and with the birth time unknown that degree is the engine's noon working
     value. For a graha whose facts change during the birth day (K.state.undetermined: here the Moon and Mars) the page
     says its day range there instead, as the graha table and the ladder do (“Moon 16 degrees 28 minutes to 28 degrees
     23 minutes during the birth day”), and drops a drawn degree after its token (text.dg). The kit's withoutLagna takes
     out only the Lagna (kit request). A graha whose sign is undetermined would sit in its noon sign: that fails closed.
     Every mount is checked: no noon phrase is left and each such graha is spoken with its range. */
  const UDA = ST.undetermined(); const errU = K.util.err;
  for (const id of Object.keys(UDA)) if (UDA[id].sign) errU(`sandhi: ${id}'s sign is undetermined with the birth time unknown; the Candra lagna chart would draw it in its noon sign`);
  const inSign = (x) => (((x % 30) + 30) % 30);
  const NOON = Object.keys(UDA).map((id) => { const u = UDA[id];
    return { id, en: GR[id].en, noon: J.spokenDeg(c.bodies[id].degInSign), range: u.lo === null ? `${UNK}` : `${J.spokenDeg(inSign(u.lo))} to ${J.spokenDeg(inSign(u.hi))} during the birth day` }; });
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const daySpoken = (s) => NOON.reduce((t, n) => t.replace(new RegExp(`(^|; |, )(${reEsc(n.en)}(?: retrograde)?(?: combust)?) (\\d+ degrees \\d+ minutes)(?=,|$)`, 'g'), (m, p, who, deg) => {
    if (deg !== n.noon) errU(`sandhi: the Candra lagna chart speaks ${n.en} at ${deg}, not its noon degree ${n.noon}: chart.js changed (the day range replaces only the noon value)`);
    return `${p}${who} ${n.range}`; }), s);
  function dayRanges(panel) {
    if (!panel || !NOON.length) return;
    for (const n of panel.querySelectorAll('[aria-label], [title]')) for (const a of ['aria-label', 'title']) { const v = n.getAttribute(a); if (!v) continue; const w = daySpoken(v); if (w !== v) n.setAttribute(a, w); }
    for (const n of panel.querySelectorAll('li, title')) { const v = n.textContent; const w = daySpoken(v); if (w !== v) n.textContent = w; }
    for (const t of panel.querySelectorAll('svg.chart text.tk')) if (UDA[t.textContent.trim()]) for (let s = t.nextElementSibling; s && !s.matches('text.tk'); s = s.nextElementSibling) if (s.matches('text.dg')) { s.remove(); break; }
    const said = [...panel.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label')).concat([...panel.querySelectorAll('li, title')].map((n) => n.textContent));
    for (const n of NOON) { const noon = new RegExp(`\\b${reEsc(n.en)}(?: retrograde)?(?: combust)? ${n.noon}\\b`);
      if (said.some((s) => noon.test(s))) errU(`sandhi: the Candra lagna chart speaks ${n.en}'s noon degree (${n.noon}) with the birth time unknown`);
      if (!said.some((s) => s.indexOf(`${n.en}`) >= 0 && s.indexOf(n.range) >= 0)) errU(`sandhi: the Candra lagna chart does not speak ${n.en} with its day range (${n.range})`); }
  }
  { const kitChart = K.MOUNTS.companionChart; // the kit's mount, then the day ranges (the kit's focus redraw calls this too)
    K.MOUNTS.companionChart = (el) => { kitChart(el); dayRanges(el.closest('.panel')); }; }
  /* the rows, grouped as on the ladder: the Lagna (no time of the day fixes it: its own group, a message lane); the
     Moon and the daśā seeds it sets (one junction runs through them), the Cara seed among the seeds (not computed: its
     seed is the Lagna); then the vāra, which turns at the day's sunrise. The Moon's pāda and the vāra are undetermined
     for the chart (c.indeterminate) yet known at each clock time: day rows, as the nakṣatra is */
  const ROWSu = [
    { id: 'lagna', group: 'Lagna', key: 'Lagna', name: 'Lagna', msg: UNK, why: 'c.indeterminate: lagna, houses' },
    { id: 'moonSign', group: 'Moon', key: 'Rāśi', name: 'Moon rāśi' },
    { id: 'moonNakshatra', group: 'Moon', key: 'Nakṣatra', name: 'Moon nakṣatra' },
    R.moonPada ? { id: 'moonPada', group: 'Moon', key: 'Pāda', name: 'Moon pāda' } : { id: 'moonPada', group: 'Moon', key: 'Pāda', name: 'Moon pāda', msg: UNK, why: 'c.indeterminate: bodies.Mo.pada' },
    ...['vimshottari', 'yogini', 'ashtottari'].map((k) => ({ id: k, group: 'Daśā', key: sysName[k], name: `${sysName[k]} seed` })),
    ...unav ? [{ id: 'chara', group: 'Daśā', key: 'Cara', name: 'Cara seed', msg: unav.reason === 'lagnaSeed' ? 'not computed: its seed is the Lagna, undetermined' : `not computed (${unav.reason})`, why: `unknownTime.unavailable: chara (${unav.reason})` }] : [],
    R.vara ? { id: 'vara', group: 'Day', key: 'Vāra', name: 'Vāra' } : { id: 'vara', group: 'Day', key: 'Vāra', name: 'Vāra', msg: 'undetermined: it turns at sunrise, and the birth time is unknown', why: 'c.indeterminate: panchanga.vara' },
  ];
  /* the spoken list (Copy as text): what the day shows, every row with its segments and edges, the Moon's day range */
  const moonLine = () => { const [lo, hi] = UDm.lonKey.split('..').map(Number);
    return `Moon (Candra) during the birth day: from ${J.dm(lo)} to ${J.dm(hi)} ${UDm.sign ? 'over its candidate signs' : `in ${SIGNS[c.bodies.Mo.sign].iast}`}; nakṣatra ${R.moonNakshatra.map((s) => `${NAK[s.value].iast} ${spanSay(s)}`).join(', then ')}; ${R.moonPada ? `pāda changes at ${R.moonPada.slice(1).map((s) => s.startLabel).join(', ')} (the Moon pāda row)` : `pāda ${UNK}`}.`; };
  const lines = () => [
    `Sandhi Ladder, birth time unknown: the facts of the civil day ${DAY}, 00:00 to 24:00 on the birthplace clock (${c.time.zone}, ${zone}). There is no recorded time and no sensitivity window (ChartResult.sensitivity is null).`,
    ...ROWSu.map((r) => (r.msg ? `${r.name}: ${r.msg}.` : `${r.name}: ${R[r.id].map((s) => `${spoken(r.id, s)} ${spanSay(s)}`).join(', then ')}.`)),
    moonLine(),
    ...junctions().map((j) => `Junction at ${j.label} ${zone}: ${j.rows.map((id) => ROWSu.find((r) => r.id === id).name).join(', ')} change together.`)];
  function junctions() {
    const by = new Map();
    for (const r of ROWSu) if (!r.msg) for (const s of R[r.id].slice(1)) { const k = s.startJd.toFixed(9); if (!by.has(k)) by.set(k, { jd: s.startJd, a: s.a, label: s.startLabel, rows: [] }); by.get(k).rows.push(r.id); }
    return [...by.values()].filter((j) => j.rows.length > 1);
  }
  /* the drawing: F4 on the civil day; rows as on the ladder (keys 0 / 44, plot from 200, 40 px right margin) */
  /* the minimal stack: the axis row (labels centre 10, ticks 21.5–26), the rows at 18 px, 4 px between groups, 4 below */
  const LTu = 26, GAPu = 4; const groupsU = [...new Set(ROWSu.map((r) => r.group))]; const needU = LTu + 18 * ROWSu.length + GAPu * (groupsU.length - 1) + 4;
  /* a scrolling body's footer band under the stack (FOOTU px): the fold cue's own place, so it never sits on a row */
  const FOOTU = 14; const cueRuns = (ids) => foldCue(ids.map((id) => ROWSu.find((r) => r.id === id).group), 188, (runs) => MSu.measure(runs).w); const MSu = new K.Scene('plan', 1, 1);
  /* the rows under the fold at a scroll position: the backing runs from the bottom of the last row the body shows whole
     with the footer band under it (or of the axis row) to the visible bottom; scrolled to the end, none */
  function foldU(G, sTop, cH) {
    const vb = sTop + cH; const ends = [G.LT, ...ROWSu.map((r) => G.y[r.id] + G.h)]; const end = vb >= G.H - 0.5;
    const top = end ? G.H : Math.max(0, ...ends.filter((e) => e <= vb - FOOTU + 0.01)); const below = end ? [] : ROWSu.filter((r) => G.y[r.id] + G.h > top + 0.5).map((r) => r.id);
    return { vb, top, end, below, sig: below.join(',') };
  }
  function build(el) {
    const sc = Math.floor(el.clientHeight) < needU; // never squeezed: a shorter body scrolls (render), with the footer band under the stack
    const W = Math.floor(el.clientWidth), Hs = Math.max(Math.floor(el.clientHeight), needU), H = sc ? needU + FOOTU : Hs; const S = new K.Scene(ID, W, H);
    const x0 = 200, P = Math.floor(el.offsetWidth) - 240, x1 = x0 + P; // P from the outer width: a scrollbar comes out of the right margin, as on the ladder
    S.frame(K.frame.time({ name: 'day', x0, W: P, t0: DU.window.start, t1: DU.window.end })); // F4 on the civil day: every data-jd mark below is read back through it (T-TIME)
    const jdA = (jd) => ` data-jd="${jd}" data-fr="day"`;
    const groups = groupsU; const LT = LTu; const yl = 10, tk = LT - 4.5;
    const avail = Hs - LT - 4 - GAPu * (groups.length - 1); const h = Math.max(18, Math.min(26, Math.floor(avail / ROWSu.length)));
    const gx = Math.max(0, Math.min(6, Math.floor((avail - h * ROWSu.length) / Math.max(1, groups.length - 1))));
    const y = {}; let yy = LT, gp = null; for (const r of ROWSu) { if (gp && r.group !== gp) yy += GAPu + gx; y[r.id] = yy; yy += h; gp = r.group; }
    const X = (a) => x0 + a * P;
    /* axis row: the day's caption and zone, the 3 h ticks */
    S.text('text', 0, yl, [['Birth day', F10Bu]], 'sl-g', { vc: true, title: `The civil date ${DAY} on the birthplace clock: unknownTime.window, ${c.time.zone} (F4)` });
    S.text('text', 188, yl, [[zone, F10u]], 'sl-n', { anchor: 'end', vc: true, title: `Birthplace clock ${c.time.zone}` });
    let last = null;
    for (const t of DU.ticks) { const x = X(t.a); S.line('line', [x, tk], [x, LT], 'sl-tick', jdA(DU.window.start + t.a * (DU.window.end - DU.window.start))); S.count('ticks');
      const runs = [[t.label, F10u]]; const w = S.measure(runs).w; let a = x - w / 2; if (a < x0 - 6) a = x0 - 6; if (a + w > x1 + 6) a = x1 + 6 - w;
      if (last && a < last + 8) continue; S.text('text', a, yl, runs, 'sl-ax', { vc: true }); last = a + w; }
    /* keys: group captions at 0 (the Moon's carries the Moon's day range: T-EQ with the graha table), row keys at 44 */
    gp = null;
    for (const r of ROWSu) { const yc = y[r.id] + h / 2;
      if (r.group !== gp) { gp = r.group;
        const moon = r.group === 'Moon'; if (r.group) S.text('text', 0, yc, [[r.group, F10Bu]], 'sl-g', moon ? { vc: true, data: { id: 'Mo', lon: UDm.lonKey, sign: UDm.signKey, nak: UDm.nakKey }, title: moonLine() } : { vc: true }); }
      if (r.key && r.key !== r.group) S.text('text', 44, yc, [[r.key, FVu, 'nm']], 'sl-k', { vc: true, lang: 'sa-Latn', title: r.msg ? `${r.name}: ${r.msg} (${r.why})` : `${r.name} during the birth day (unknownTime)` }); }
    /* rows: segments (alternating fills), each label in its segment when it fits; a first segment too narrow for its
       name is named in the next segment's label (“Āśleṣā from 00:23:50, after Puṣya”), at the edge between them, never
       in the key column; a message row says why in its lane */
    const segInfo = []; const labels = [];
    for (const r of ROWSu) { const y0 = y[r.id], yc = y0 + h / 2;
      if (r.msg) { labels.push({ x: x0 + 6, yc, runs: [[r.msg, F10u]], cls: 'sl-msg', title: `${r.name}: ${r.msg} (${r.why})`, msgRow: r.id }); S.count('messages'); continue; }
      let before = null; // the unlabelled first segment's name, carried into the next label
      R[r.id].forEach((s, i) => { const xa = X(s.a), xb = X(s.b); const wseg = xb - xa;
        S.add('fill', `<rect class="sl-seg p${i % 2 ? 'b' : 'a'}" x="${r3u(xa)}" y="${y0 + 1}" width="${r3u(wseg)}" height="${h - 2}"><title>${esc(`${r.name} ${spoken(r.id, s)} ${spanSay(s)} ${zone}`)}</title></rect>`); S.count('segments');
        const nm = drawn(r.id, s); const lang = HIu && r.id !== 'yogini' ? LANGu : 'sa-Latn';
        const full = [[nm, FVu], [` ${spanOf(s)}`, FVu, 'q']]; const short = [[nm, FVu]]; const aft = before ? [[', after ', FVu, 'q'], [before, FVu]] : null;
        const pick = [...aft ? [[...full, ...aft], [...short, ...aft]] : [], full, short].find((rr) => S.measure(rr).w + 6 <= wseg);
        if (pick) labels.push({ x: xa + 3, yc, runs: pick, cls: 'sl-v', lang });
        before = !pick && i === 0 && s.fromDayStart ? nm : null;
        segInfo.push({ r, s, xa, xb, y0 }); }); }
    for (const L of labels) { const a = L.x;
      const t = S.text('text', a, L.yc, L.runs, L.cls, { vc: true, lang: L.lang, title: L.title }); S.count(L.msgRow ? 'messageTexts' : 'labels'); if (L.msgRow) L.box = t.box; }
    /* strokes, broken around every label: lanes, flip edges, the junction columns (behind the lanes), message midlines */
    const boxes = S.boxes(1.5);
    for (const r of ROWSu) { if (r.msg) continue; const y0 = y[r.id]; S.rect('line', x0 + 0.5, y0 + 1.5, P - 1, h - 3, 'sl-lane'); S.count('lanes'); }
    for (const q of segInfo) if (!q.s.fromDayStart) { S.line('line', [q.xa, q.y0 + 1.5], [q.xa, q.y0 + h - 1.5], 'sl-e', jdA(q.s.startJd)); S.count('flips'); }
    for (const j of junctions()) { const ids = j.rows; const ya = y[ids[0]] + 1, yb = y[ids[ids.length - 1]] + h - 1;
      S.broken('back', [X(j.a), ya], [X(j.a), yb], boxes, 'sl-jn', `${jdA(j.jd)} data-jn="${ids.join(' ')}"`); S.count('junctions'); }
    for (const L of labels) if (L.msgRow && L.box && L.box[2] + 6 < x1) { const ym = Math.round(L.yc) + 0.5; S.broken('line', [L.box[2] + 6, ym], [x1, ym], boxes, 'sl-mid'); S.count('midlines'); }
    /* a scrolling body's fold backing (ufold), over everything (it starts empty at the stack's bottom), and the fold cue
       in the footer band's key column: “↓ 2 more rows”, the rows under the fold named in its title, moved to the
       visible bottom (ufold) on every scroll until the end; a scroll that changes the rows under the fold redraws */
    S.ug = { y, h, LT, H, sc }; S.ug.fold = sc ? foldU(S.ug, el.scrollTop, el.clientHeight) : null;
    if (sc) { S.L.hit.push(`<rect class="sl-browbg sl-ufold" x="0" y="${H}" width="${W}" height="0"/>`); S.L.ufoot = [];
      const fb = S.ug.fold.below; if (fb.length) { const nm = fb.map((id) => ROWSu.find((r) => r.id === id).name);
        S.text('ufoot', 0, needU + FOOTU / 2, cueRuns(fb), 'sl-fold', { vc: true, title: `${fb.length} more ${fb.length === 1 ? 'row' : 'rows'} under the fold: ${nm.join(', ')}. Scroll the ladder to see ${fb.length === 1 ? 'it' : 'them'}.` }); S.count('foldCue'); }
      for (const t of S.texts) if (t.layer === 'ufoot') t.layer = 'hit'; // (the kit's plan check reads the texts by layer)
      S.L.hit.push(`<g class="sl-ufoot">${S.L.ufoot.join('')}</g>`); delete S.L.ufoot; }
    return S;
  }
  /* the reference state's whole-lane rule (pinFoot) without a footer: in a scrolling body a backing in the card's own
     surface runs from the bottom of the last row the body shows whole (or of the axis row) to the visible bottom, so the
     fold never cuts a lane, a key or a label; scrolled to the end it is empty. Snap points sit on the stack's top and on
     each row's top (render) */
  let UG = null; let redrawing = false;
  function ufold(el) {
    const bg = el && el.querySelector(':scope > svg.inst .sl-ufold'); if (!bg || !UG || !UG.fold) return;
    const F = foldU(UG, el.scrollTop, el.clientHeight);
    if (F.sig !== UG.fold.sig && !redrawing) { redrawing = true; try { draw(el); } finally { redrawing = false; } return; } // the cue names other rows now
    const hb = r3u(Math.max(0, Math.min(UG.H, F.vb) - F.top));
    if (bg.getAttribute('y') !== String(r3u(F.top)) || bg.getAttribute('height') !== String(hb)) { bg.setAttribute('y', r3u(F.top)); bg.setAttribute('height', hb); }
    const ft = el.querySelector(':scope > svg.inst g.sl-ufoot'); const dy = F.end ? 0 : r3u(F.vb - UG.H); const tf = dy ? `translateY(${dy}px)` : '';
    if (ft && ft.style.transform !== tf) ft.style.transform = tf;
    UG.foldAt = { top: F.top, vb: F.vb, below: F.below };
  }
  /* the companions yield before the ladder scrolls: the Candra lagna chart gives up height down to the graha table's own
     (below it the row's height is the table's, so nothing is gained) and never below 216 (size class S, chart.js
     sizeClass: the same tokens and marks as at refU); with room again it grows back to refU. The panel's height is its
     chart's plus a constant (the header), re-measured after each step in case the caption re-wraps. The panel stays as
     wide as its header's text needs (the chart is centred in it), never clipping the scheme note or the caption */
  const hdrFits = (pan) => [...pan.querySelectorAll('.slot-h .vname, .slot-h .h-note, .slot-h .cap')].every((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width <= e.getBoundingClientRect().width + 0.04; });
  function fitChart(el) { // el null: the card is collapsed, the chart back at refU
    const wrap = document.querySelector('.sl-utrad [data-mount="companionChart"]'); const pan = wrap && wrap.closest('.panel.slot'); const gt = document.querySelector('.sl-utrad > .sl-gt');
    for (let i = 0; i < 3 && wrap && pan && gt; i++) {
      const pH = pan.getBoundingClientRect().height, T = gt.getBoundingClientRect().height; if (!pH || !T) return;
      const cur = +wrap.dataset.ref; const k = pH - cur; const base = el ? Math.floor(el.clientHeight) + Math.max(0, pH - T) : Infinity; // the body with the row at the table's height
      const lo = Math.max(Math.min(216, refU), Math.ceil(T - k)); const want = Math.min(refU, Math.max(lo, Math.floor(T - k + base - needU)));
      if (want === cur) return;
      wrap.dataset.ref = want; wrap.dataset.minW = want + 36; let w = want + 36; pan.style.width = `${w}px`;
      while (w < refU + 36 && !hdrFits(pan)) { w += 2; pan.style.width = `${w}px`; }
      K.MOUNTS.companionChart(wrap);
    }
  }
  function render() {
    const el = document.querySelector(`[data-mount="${ID}"]`); if (!el) return; if (!K.card.open(ID)) { fitChart(null); return; }
    const n = DU.checks.length, nok = DU.checks.filter((x) => x.ok).length; const o = K.rule.STD.oracle(); o.detail = `Prototype only (not carried into the shipped view): ${o.detail}`;
    const cks = [K.rule.check(`Generator ${nok}/${n}`, DU.ok && nok === n, `Prototype only (not carried into the shipped view): tools/gen_06-sandhi-ladder.py cross-checks the engine's unknownTime against the oracle: ${DU.checks.filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`), o];
    const ruleEl = document.querySelector(`[data-rule="${ID}"]`);
    /* the rule line's own ladder (§1.9: never an ellipsis): the wording shortens (the full one stays in the title), then the kit's */
    const WHAT = ['Values hold on [start, end) · a clock time names the second a change falls in · the day from the engine’s unknownTime, its edges re-found on the oracle',
      'Values hold on [start, end) · the birth day from the engine’s unknownTime · edges re-found on the oracle', 'Values hold on [start, end) · the birth day from unknownTime'];
    /* the variants the drawn edges depend on, named as on the ladder: the ayanāṃśa (every Moon edge), the sunrise (the
       vāra edge) and the daśā seed settings (the seed rows; generator: dashaSettings, the chart's settings.dasha) */
    const SETu = c.settings; const ayU = SETu.core.ayanamsa.mode === 'LAHIRI' ? 'Lahiri' : SETu.core.ayanamsa.mode; const dsU = DU.dashaSettings || {};
    const seedT = `Viṃśottarī seed ${dsU['dasha.vimshottari.seed']}, start star ${dsU['dasha.vimshottari.startStar']}; Aṣṭottarī nakṣatra scheme ${dsU['dasha.ashtottari.nakshatraScheme']}`;
    const tagsU = [{ t: 'time unknown', title: 'input.timeKnown = false: no Lagna, no bhāvas, no SensitivityResult; the facts of the birth day only (unknown-time S4)', kind: 'var' }, { t: 'basis: chart', title: 'The Moon rows are in the chart basis (bodies.Mo under the chart’s ayanāṃśa)' },
      { t: ayU, title: `Ayanāṃśa ${ayU} · ${SETu.core.ayanamsa.display} (core.ayanamsa.mode = ${SETu.core.ayanamsa.mode}), geocentric Moon (core.positions.topocentric = ${SETu.core.positions.topocentric}): they set every Moon edge and so the daśā seed edges` },
      ...R.vara ? [{ t: SETu.core.sunrise.definition === 'hinduGeometric' ? 'Hindu sunrise' : `sunrise: ${SETu.core.sunrise.definition}`, title: `Sunrise ${SETu.core.sunrise.definition} (core.sunrise.definition): it sets the Vāra row's edge; a refracted or upper-limb sunrise moves it by minutes` }] : [],
      (() => { const L = DU.dashaSettingLabels; if (!L) throw new Error('sandhi: the unknown state has no dashaSettingLabels (run tools/gen_06-sandhi-ladder.py)');
        const ss = L['dasha.vimshottari.startStar'], ns = L['dasha.ashtottari.nakshatraScheme']; // the settings sheet's own words (settingsMeta/dasha.ts)
        return { t: `seeds: ${ss.name.toLowerCase()} ${ss.value} · ${sysName.ashtottari} ${ns.value}`, short: `seeds: ${ss.value} · ${ns.value}`, title: `The daśā seed rows follow the chart's daśā settings: ${ss.name} ${ss.value}; ${ns.name} ${ns.value} (${seedT}); the Yoginī seed has no setting (nakṣatra + 3, mod 8)` }; })()];
    /* rungs: the wording, then the seed tag's short form (the settings sheet's value labels alone; its title keeps all) */
    const tagsS = tagsU.map((t) => (t.short ? { ...t, t: t.short } : t));
    for (const [w, tags] of WHAT.flatMap((x) => [[x, tagsU], [x, tagsS]])) { ruleEl.innerHTML = K.rule.line({ what: esc(w), source: 'astro-core §1.4.7, unknown-time S4',
      tags, checks: cks }); K.rule.fit(ruleEl); const we = ruleEl.querySelector('.rl-what'); we.title = `Rule · ${WHAT[0]} · astro-core §1.4.7, unknown-time S4`;
      const r = document.createRange(); r.selectNodeContents(we); if (r.getBoundingClientRect().width <= we.getBoundingClientRect().width + 0.04 && ruleEl.scrollWidth <= ruleEl.clientWidth + 1) break; }
    if (K.rule.withhold(ID, el, cks, 'above it')) return;
    fitChart(el);
    { const sc = Math.floor(el.clientHeight) < needU; if (el.classList.contains('sl-scroll') !== sc) el.classList.toggle('sl-scroll', sc); } // before the width is read: a scrollbar takes it
    draw(el);
  }
  /* the drawing, its fold and its audits. A redraw at the same size (a scroll that moved the fold) patches only the layers
     that changed (the fold cue's), so the body keeps its scroll; the audits run on every drawing */
  function draw(el) {
    const S = build(el); const html = S.svg({ cls: 'sl-u', label: `Sandhi Ladder: the birth day ${DAY}, 00:00 to 24:00 ${zone}; the birth time is unknown` }); UG = S.ug;
    const old = el.querySelector(':scope > svg.inst');
    const tmp = document.createElement('div'); tmp.innerHTML = html; const neu = tmp.firstElementChild;
    const same = old && old.getAttribute('width') === String(S.W) && old.getAttribute('height') === String(S.H) && old.getAttribute('aria-label') === neu.getAttribute('aria-label') && old.children.length === neu.children.length
      && [...neu.children].every((n, i) => old.children[i].tagName === n.tagName && old.children[i].getAttribute('class') === n.getAttribute('class'));
    if (same) [...neu.children].forEach((n, i) => { const o = old.children[i]; if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML; });
    else el.innerHTML = html;
    const snaps = el.classList.contains('sl-scroll') ? `<i style="top:0px"></i>${ROWSu.map((r) => `<i style="top:${UG.y[r.id]}px"></i>`).join('')}` : null; let sn = el.querySelector(':scope > .sl-usnap');
    if (snaps === null) { if (sn) sn.remove(); } else { if (!sn) { el.insertAdjacentHTML('beforeend', '<div class="sl-usnap" aria-hidden="true"></div>'); sn = el.querySelector(':scope > .sl-usnap'); } if (sn.innerHTML !== snaps) sn.innerHTML = snaps; }
    ufold(el);
    const svg = el.querySelector(':scope > svg.inst');
    K.audit.instrument(ID, svg, S, { expect: { lanes: ROWSu.filter((r) => !r.msg).length, messages: ROWSu.filter((r) => r.msg).length, junctions: junctions().length } });
    /* the fold cue, read back: a scrolling body names the rows under its fold until the end (the overlay scrollbar is
       invisible at rest: a clean edge would read as the day ladder's end) */
    if (UG.sc) { const F = foldU(UG, el.scrollTop, el.clientHeight); const cue = svg.querySelector('text.sl-fold'); const want = F.below.length ? cueRuns(F.below)[0][0] : null;
      const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.foldBelow = F.below.slice();
      if ((cue ? cue.textContent.replace(/\u00a0/g, ' ') : null) !== want) K.util.err(`instrument ${ID}: fold cue reads ${cue ? `“${cue.textContent}”` : 'nothing'}; the fold hides ${F.below.length} rows (${F.below.join(', ') || 'none'})`); }
    const tb = document.querySelector('.sl-trad [data-companion="grahas"]'); if (tb) K.audit.eq(ID, svg, tb, ['lon', 'sign', 'nak']);
  }
  K.MOUNTS[ID] = render;
  /* the companions' size: the chart at the Overview's measured size for the space above the ladder's minimum */
  const refU = Math.max(200, Math.min(280, Math.floor((innerHeight - 560) / 1.2) + 200));
  K.boot(() => {
    K.a11y.set(ID, lines());
    const card = K.card({ id: ID, title: 'Sandhi Ladder', deva: 'सन्धि', caption: `Birth time unknown · the facts of the birth day · ${esc(DAY)}`, aria: 'Sandhi Ladder: the birth day, birth time unknown', mount: ID }).replace(/^(\s*<section class="icard)/, '$1 sl-card');
    const chart = K.companion.panel(c, { key: 'Chandra', ref: refU, table: false }).replace('<section class="panel slot', `<section style="width:${refU + 36}px" class="panel slot`);
    const tmin = innerWidth >= 1440 ? 456 : 376; // the kit's graha-table track (K.companion: 456 at 1440, 376 below)
    const table = `<section class="panel slot sl-gt" aria-label="Grahas during the birth day"><div class="slot-h"><div class="r1"><span class="vname">${sa('Graha')}</span><span class="grow"></span><span class="h-note">during the birth day · ${esc(zone)}</span></div></div><div class="lower" data-companion="grahas" data-min-w="${tmin}">${K.companion.grahaTable(c)}</div></section>`;
    return K.shell({ canvas: `<div class="irow sl-row sl-urow"><div class="sl-trad sl-utrad" role="group" aria-label="The Candra lagna chart and the grahas">${chart}${table}</div>${card}</div>`, right: viewbarRight(K.frame.chartStyle(), 'prac'), label: 'Birth-time sensitivity', section: 'Overview' });
  }, (root) => {
    K.companion.link(root, c, () => render());
    { const ub = root.querySelector(`[data-mount="${ID}"]`); if (ub) ub.addEventListener('scroll', () => ufold(ub), { passive: true }); } // the fold follows the scroll
    root.addEventListener('click', (e) => { if (e.target.closest('[data-collapse]') && !K.card.open(ID)) fitChart(null); }); // collapsed (the kit's handler ran first): the kit mounts nothing, so the chart takes refU back here; expanded, render fits it again
    /* the view bar (the Overview's): the chart style redraws the Candra lagna chart in it (the day ladder is a time
       frame, no wheel to turn); the density is the Observatory's own control (this state has no planet table) */
    const STYLESu = ['north', 'south', 'east'];
    wireRadios(root.querySelector('.viewbar [aria-label="Chart style"]'), (i) => { root.querySelectorAll('.sl-trad [data-mount="companionChart"]').forEach((el) => { if (el.dataset.style !== STYLESu[i]) { el.dataset.style = STYLESu[i]; K.MOUNTS.companionChart(el); } }); });
    wireRadios(root.querySelector('.viewbar [aria-label="Density"]'), () => {});
    window.__sandhi = { build, render, lines, junctions };
    window.__perf = { id: ID, scrub: null, morph: null, reset: render }; window.__motion = {};
  }, { states: ['ref', 'c2', 'polar', 'unknown'], gateModes: gateModes() });
  void deva;
}
})();
