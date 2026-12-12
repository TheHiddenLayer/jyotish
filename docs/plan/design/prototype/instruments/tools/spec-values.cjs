#!/usr/bin/env node
/* Ruling I3 for the spec: every reference-chart example value in INSTRUMENTS.md is derived here from the generated
   data (data/*.js: Swiss Ephemeris through the oracle, "generated, do not edit"), formatted as the app formats it
   (truncated angles, truncFixed scores), and must appear verbatim in the spec. Every other example is marked
   inline with ⟨format⟩ right after it (its code span, or the value itself): there is no blanket exemption. The
   scan below fails on an unmarked example that looks like a reference-chart fact: an angle that is not a division of
   the circle (13°20′, 3°45′ …), a code span naming a sign or nakṣatra with a number or a graha, a graha "in" a house,
   and a measured share ("about 19 %") that no script here derives. Ruling R-I: the SAV mean has one value, Σ/12
   truncated to one place as the app's Inspector prints it; every `mean <number>` and `average <number>` in the spec
   (integer or decimal, in any case, with spaces, a backtick, `:`, `=`, `≈`, `~`, `(` or the connective words `of`,
   `is`, `SAV` and `value` between the word and the number: the spec's only such phrase is the SAV mean), and every
   `<number> (SAV mean)` or `<number> (mean)`, must be exactly that value (so 28.08, 28.1, 28.2, 28, `Mean 28`,
   `mean ≈ 28.2`, `mean: 28.2`, SAV mean `28.2`, `SAV mean of 28.2`, `SAV mean is 28.2`, `mean SAV 28.2`,
   `average 28.2` and `28.2 (SAV mean)` fail), and any other decimal within 0.1 of Σ/12 fails wherever it stands.
   Fails closed: exit 1 on any missing value, unmarked example or second SAV mean.

   Usage: node tools/spec-values.cjs [--spec path/to/INSTRUMENTS.md] [--print]                                     */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const HERE = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const SPEC = path.resolve(args.includes('--spec') ? args[args.indexOf('--spec') + 1] : path.join(HERE, '../../../INSTRUMENTS.md'));

const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['labels', 'natal', 'today', '01-pancanga-orrery', '04-varga-strata', '05-kakshya-field', '06-sandhi-ladder', '07-karaka-ladder', '10-suryantara-dial'])
  vm.runInContext(fs.readFileSync(path.join(HERE, 'data', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
const I = ctx.window.INST, L = I.labels, N = I.natal, T = I.today;

// formatting exactly as DESIGN §2.2 and the app: truncated angles, U+2212 minus, truncFixed for scores
const MINUS = '−';
const dm = (x) => { const s = x < 0 ? MINUS : ''; x = Math.abs(x); const d = Math.floor(x + 1e-12), m = Math.floor((x - d) * 60 + 1e-9); return `${s}${d}°${String(m).padStart(2, '0')}′`; };
const dms = (x) => { const s = x < 0 ? MINUS : ''; x = Math.abs(x); const d = Math.floor(x), mm = (x - d) * 60, m = Math.floor(mm + 1e-9), ss = Math.floor((mm - m) * 60 + 1e-6); return `${s}${d}°${String(m).padStart(2, '0')}′${String(ss).padStart(2, '0')}″`; };
const truncFixed = (v, n) => { const p = 10 ** n; return (Math.trunc(v * p + (v >= 0 ? 1e-9 : -1e-9)) / p).toFixed(n); };
const norm = (x) => ((x % 360) + 360) % 360;
const signOf = (lon) => Math.floor(norm(lon) / 30);
const ist = (jd) => { const d = new Date(Math.round((jd - 2440587.5) * 864e5 + T.tzOffsetMinutes * 6e4)); return { date: d.toISOString().slice(0, 10), hm: d.toISOString().slice(11, 16) }; };

// the reference instant: linear interpolation of the 10-minute Sun/Moon series (Hermite-checked to 0.005° by gen.py)
const S = T.sunMoon, now = T.nowJdUt; let k = 0; while (S.jdUt[k + 1] <= now) k++;
const f = (now - S.jdUt[k]) / (S.jdUt[k + 1] - S.jdUt[k]);
const at = (a) => { let d = a[k + 1] - a[k]; if (d < -180) d += 360; if (d > 180) d -= 360; return norm(a[k] + f * d); };
const E = at(S.elong), SU = at(S.sunLon), MO = at(S.moonLon), Y = at(S.yogaSum);
const tithi0 = Math.floor(E / 12), kar0 = Math.floor(E / 6), nak0 = Math.floor(MO / (40 / 3)), pada = Math.floor((MO % (40 / 3)) / (10 / 3)) + 1, yoga0 = Math.floor(Y / (40 / 3));
const tithiName = (i) => (i === 14 ? L.purnima.iast : i === 29 ? L.amavasya.iast : `${(i < 15 ? L.paksha.shukla : L.paksha.krishna).iast} ${L.tithi[i % 15].iast}`);
const karanaName = (c) => (c === 0 ? L.karanaFixed[0].iast : c >= 57 ? L.karanaFixed[c - 56].iast : L.karanaMovable[(c - 1) % 7].iast);
const t = ist(now), sr = ist(T.day.sun.sunriseJdUt);
// the tithi elements the engine solved must agree with the interpolated instant (a cross-check, not a source)
const el = T.day.elements, cur = (a) => a.find((x) => x.startJdUt <= now && now < x.endJdUt);
const cross = [[cur(el.tithi).index, tithi0, 'tithi'], [cur(el.nakshatra).index, nak0, 'nakṣatra'], [cur(el.yoga).index, yoga0, 'yoga'], [cur(el.karana).index, kar0, 'karaṇa']];

// Daśā seed rate (oracle dashas §1.8, gen_06), the birth balance (dashas §2.2: years of yearDays, months of yearDays/12)
const dpm = I.sandhi.seed.daysPerMinute;
const md0 = N.vimshottari.periods[0], bal = md0.endJdUt - N.jdUt, YD = N.vimshottari.yearDays;
const by = Math.floor(bal / YD), bm = Math.floor((bal - by * YD) / (YD / 12)), bd = Math.floor(bal - by * YD - bm * YD / 12);

// Varga strata: Jupiter in D9 under Ṣoḍaśavarga (gen_04, vargas §6)
const st = I.strata, juD9 = st.cells.Ju.D9, wD9 = st.weights.shodasavarga.D9;
const juScore = (st.score || {}).shodasavarga ? st.score.shodasavarga.Ju : findScore(st, 'shodasavarga', 'Ju');
function findScore(o, scheme, g) { for (const v of Object.values(o)) if (v && typeof v === 'object') { if (v[scheme] && typeof v[scheme][g] === 'number') return v[scheme][g]; const r = findScore(v, scheme, g); if (r !== undefined) return r; } return undefined; }

// The grade band of that score (R9, the row name): the bands and their edges from the generated data (the app's
// GRADE_BANDS for the grading in force), the band's range worded as the app's gradeBandsTitle words it, and the grade
// in the app's words (GRADE_WORDS, read from src/renderer/src/model/vargaView.ts: the shipped source, never retyped)
const GB = st.engine && st.engine.gradeBands; const gbEdges = GB ? GB.edges : [];
const inBand = (s, lo, hi) => (!lo || s > lo.x || (s === lo.x && lo.upperIncl)) && (!hi || s < hi.x || (s === hi.x && !hi.upperIncl));
const juBand = GB ? GB.bands.findIndex((_, i) => inBand(+truncFixed(juScore, 2), gbEdges[i - 1], gbEdges[i])) : -1;
const bandWords = (i) => { const lo = gbEdges[i - 1], hi = gbEdges[i];
  return !lo ? `under ${hi.x}` : !hi ? (lo.upperIncl ? `${lo.x} and over` : `over ${lo.x}`) : `${lo.upperIncl ? '' : 'over '}${lo.x} to ${hi.upperIncl ? 'under ' : ''}${hi.x}`; };
const VV = path.join(HERE, '../../../../../src/renderer/src/model/vargaView.ts');
const GW = (() => { try { const m = /const GRADE_WORDS[^{]*\{([^}]*)\}/.exec(fs.readFileSync(VV, 'utf8')); const o = {};
  if (m) for (const kv of m[1].matchAll(/(\w+):\s*'([^']*)'/g)) o[kv[1]] = kv[2]; return o; } catch { return {}; } })();
const juGrade = juBand >= 0 ? GW[GB.bands[juBand].grade] : undefined;
const juRowName = juBand >= 0 && juGrade ? `Jupiter: ${truncFixed(juScore, 2)}, ${juGrade}, band ${juBand + 1} of ${GB.bands.length} (${bandWords(juBand)})`
  : 'the grade band could not be derived (data gradeBands or vargaView.ts GRADE_WORDS missing)';

// Kakṣyā field: natal SAV and Jupiter's BAV in Meṣa
const av = N.ashtakavarga, savSum = av.sav.reduce((a, b) => a + b, 0);
// The SAV mean (ruling R-I): one value everywhere, truncated to one place as the app's Inspector prints it
// (Inspector.tsx: Math.floor(savMean * 10) / 10), so 337 / 12 prints 28.0, never 28.08 or 28.1
const savMean = savSum / 12, savMean1 = truncFixed(savMean, 1);
// Kakṣyā field accessibility (gen_05, natal prastāra): Jupiter's aṣṭakavarga in Meṣa, the kakṣyās (kakṣyā order) whose
// lord gives a bindu there; the transit marker of Jupiter at the reference instant (its initial slot)
const KO = I.kakshya.order; const gEn = (g) => (g === 'As' ? 'Lagna' : L.graha[g].en);
const juMesha = KO.filter((g) => av.prastara.Ju[g][0] === 1).map(gEn); const juNow = I.kakshya.slots.Ju.initial;
// Sandhi ladder (gen_06): the stability bracket of the default rows (LAGNA D1 D9 D10, MOON sign nakṣatra pāda, DAY
// vāra) in the ±5 min window, and the probe's facts at the spec's stated offset (+4:12)
const SW = I.sandhi.windows; const rowsOf = (w) => w.facts.filter((x) => (x.fact === 'lagna' && ['D1', 'D9', 'D10'].includes(x.varga)) || ['moonSign', 'moonNakshatra', 'moonPada', 'vara'].includes(x.fact));
const msLabel = (ms) => { const s = ms < 0 ? MINUS : '+'; const a = Math.trunc(Math.abs(ms) / 1000); return `${s}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`; };
const r5 = rowsOf(SW['5']); const brLo = Math.max(...r5.map((x) => (x.prevMs === null ? -Infinity : x.prevMs))), brHi = Math.min(...r5.map((x) => (x.nextMs === null ? Infinity : x.nextMs)));
const valueAt = (fact, ms) => { let v = fact.value; const ch = fact.changes.slice().sort((p, q) => p.atMs - q.atMs);
  if (ms >= 0) { for (const c of ch) if (c.atMs > 0 && c.atMs <= ms) v = c.to; } else { for (const c of ch.slice().reverse()) if (c.atMs <= 0 && c.atMs > ms) v = c.from; }
  const lim = ms >= 0 ? fact.nextMs : fact.prevMs; if (lim !== null && (ms >= 0 ? ms >= lim : ms < lim) && !ch.some((c) => (ms >= 0 ? c.atMs === lim : c.atMs === lim))) return null; return v; };
const PROBE = 4 * 60000 + 12000; const fx = (f, v) => SW['5'].facts.find((x) => x.fact === f && (!v || x.varga === v));
const ticks30 = SW['30'].ticks.major.filter((x) => Math.abs(x.ms) <= 30 * 60000).map((x) => x.label).join(' · ');
// (T1-06, as the page says them) the bracket names the rows at its two ends; the key line is the 16 Lagnas' own bracket;
// the probe's valuetext names the offset, the clock, then only the shown rows and slot charts that differ from t₀
const SX = I.sandhi; const who = (x) => (x.fact === 'lagna' ? x.varga : x.fact === 'moonSign' ? 'Moon rāśi' : x.fact === 'vara' ? 'vāra' : x.fact.replace(/^moon/, '').toLowerCase());
const brA = r5.find((x) => x.prevMs === brLo), brB = r5.find((x) => x.nextMs === brHi);
const L16 = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'].map((v) => fx('lagna', v));
const k16Lo = Math.max(...L16.map((x) => x.prevMs)), k16Hi = Math.min(...L16.map((x) => x.nextMs));
const diffs = r5.filter((x) => valueAt(x, PROBE) !== valueAt(x, 0)); const s3 = SX.slots[2]; const s3f = fx('lagna', s3);
const sgn = (v) => L.sign[v].iast.replace(/ \(.*\)$/, ''); // the app's sign name (labels.js adds the variant in parentheses)
const vName = (x, v) => (x.fact === 'lagna' || x.fact === 'moonSign' ? sgn(v) : x.fact === 'moonNakshatra' ? L.nakshatra[v].iast : String(v));
const probeSaid = [...diffs, ...(valueAt(s3f, PROBE) !== valueAt(s3f, 0) && !r5.includes(s3f) ? [s3f] : [])].map((x) => `${x.varga} Lagna ${vName(x, valueAt(x, PROBE))}`).join(', ');
const probeClock = SX.stops.labels[SX.stops.ms.indexOf(PROBE)]; const shU = SX.seed.shiftAtU[`U${SX.timeAccuracyMin}`];
const d9w = SW['30'].facts.find((x) => x.fact === 'lagna' && x.varga === 'D9'); const d9c = d9w.changes.filter((c) => Math.abs(c.atMs) < 30 * 60000);
const d9items = []; for (let i = 0; i <= d9c.length && (i === 0 || d9c[i - 1].atMs <= 0); i++) { const a = d9c[i - 1], b = d9c[i]; const v = b ? b.from : a.to;
  d9items.push(`${sgn(v)}, ${a ? (b ? `from ${a.label} to ${b.label}` : `from ${a.label}`) : `until ${b.label}`}${v === d9w.value ? ', as recorded' : ''}`); }
// Kāraka ladder: the eight-kāraka advancements (gen_07), AK and AmK
const adv = I.karaka.chart.schemes.eight.assignments.map((a) => a.advancement);
const kkm = I.karaka.chart.schemes.eight.karakamsha.candidates; // [{planet, d9Sign}]: every one on a tie
const ak = I.karaka.chart.schemes.eight.assignments[0];
// Sūryāntara: Mercury and Moon at birth (gen_10)
const me = I.sury.birth.rows.Me, moE = norm(N.bodies.Mo.lon - N.bodies.Su.lon); const moSigned = moE >= 180 ? moE - 360 : moE;

const sign = (lon) => L.sign[signOf(lon)].iast;
// Pañcāṅga Year scope (PA3, gen_01): the 2026 acceptance at the reference place under each ayanāṃśa
const YA = I.orrery.year.acceptance, lah = YA.find((a) => a.ayanamsa === 'LAHIRI');
const adhikaNew = I.orrery.year.newMoons.find((n) => Math.abs(n.after.hours - lah.hours) < 1e-6 || Math.abs(n.before.hours - lah.hours) < 1e-6);
const others = YA.filter((a) => a !== lah).map((a) => `${L.adhika.iast} ${L.masa[a.adhika].iast}`);
const V = [
  ['T1-01 readout: instant', `${t.date} ${t.hm} IST · instant`],
  ['T1-01 readout: elongation, Sun, Moon', `Elongation ${dm(E)} · Sun ${sign(SU)} ${dm(SU % 30)} · Moon ${sign(MO)} ${dm(MO % 30)}`],
  ['T1-01 readout: sunrise', `sunrise ${sr.hm}`],
  ['T1-01 label: tithi and its angular share', `${tithiName(tithi0)}, ${truncFixed(((E % 12) / 12) * 100, 1)} percent elapsed`],
  ['T1-01 label: nakṣatra, yoga, karaṇa, Sun', `nakṣatra ${L.nakshatra[nak0].iast} pāda ${pada}; yoga ${L.yoga[yoga0].iast}; karaṇa ${karanaName(kar0)}; Sun in ${sign(SU)}`],
  ['T1-01 label: cells', `E = ${dm(E)} lies in tithi cell ${tithi0} and ${karanaName(kar0).replace(/ \(.*\)$/, '')} cell ${kar0}; Y = ${dm(Y)} in yoga ${yoga0 + 1}`],
  ['T1-01 Year scope: Lahiri adhika and margin', `new moon ${truncFixed(lah.hours, 2)} h before ${L.sign[adhikaNew ? (adhikaNew.after.hours === lah.hours ? adhikaNew.after.sign : adhikaNew.before.sign) : 0].iast}\nsaṃkrānti\`) as callouts. Acceptance: 2026 at Delhi, Lahiri, shows ${L.adhika.iast} ${L.masa[lah.adhika].iast} with that margin (${truncFixed(lah.arcmin, 1)}′)`],
  ['T1-01 Year scope: the other ayanāṃśas agree', others.every((x) => x === others[0]) ? `True Puṣya it shows ${others[0]}` : 'the other ayanāṃśas disagree'],
  ['T1-02 header: Daśā seed rate', `boundaries move ${MINUS}${truncFixed(Math.abs(dpm), 1)} d per +1 min`],
  ['T1-02 balance chip', `${md0.key} ${by}y ${bm}m ${bd}d`],
  ['T1-06 Daśā fact chip', `Daśā dates ${MINUS}${truncFixed(Math.abs(dpm), 1)} d per +1 min · ${shU.minus > 0 && shU.plus < 0 ? '∓' : '±'}${truncFixed(Math.abs(shU.minus), 0)} d at ±${SX.timeAccuracyMin} min`],
  ['T1-04 score (truncFixed 2, as the Vargas table)', `the score \`${truncFixed(juScore, 2)}\``],
  ['T1-04 cell name', `Jupiter in D9: ${L.sign[juD9.sign].iast},\nviśva ${juD9.vishwa} of 20, weight ${wD9}, ${truncFixed((juD9.vishwa / 20) * wD9, 3)} points`],
  ['T1-04 row name', `Jupiter: ${truncFixed(juScore, 2)}, <grade>`],
  ['T1-04 row name with its grade band (R9; GRADE_WORDS, gradeBandsTitle)', juRowName],
  ['T1-05 sign band', `\`${L.sign[0].abbrEn} ${av.sav[0]}\``],
  ['T1-05 SAV mean (the sum it divides)', `(Σ ${savSum} / 12, truncated to one place`],
  ['T1-05 loupe lines (the graha count names its table: BAV)', `${L.sign[0].abbrEn} · SAV ${av.sav[0]}\` over \`Ju BAV ${av.bav.Ju[0]}`],
  ['T1-05 mean label (truncFixed 1, as the Inspector; R-I)', `labelled once \`mean ${savMean1}\``],
  ['T1-02 promise card: SAV mean note (truncFixed 1, as the Inspector; R-I)', `the note \`mean ${savMean1}\``],
  ['T1-05 cell name', `Jupiter's aṣṭakavarga in ${L.sign[0].iast}: ${av.bav.Ju[0]} bindus; kakṣyās with a bindu: ${juMesha.join(', ')}`],
  ['T1-05 transit marker', `transit Jupiter in ${L.sign[juNow.sign].iast}, kakṣyā of ${gEn(juNow.lord)}, ${juNow.bindu ? 'bindu' : 'no bindu'}`],
  ['T1-06 axis (±30 min, birthplace clock)', ticks30],
  ['T1-06 key line (the 16 Lagnas)', `All 16 Lagnas hold as recorded from ${msLabel(k16Lo)} to ${msLabel(k16Hi)} (min:s)`],
  ['T1-06 stability bracket (the shown rows)', `Shown rows hold as recorded from ${who(brA)} ${msLabel(brLo)} to ${msLabel(brHi)} ${who(brB)} · min:s · a range, not a likelihood`],
  ['T1-06 probe at +4:12', `aria-valuetext="plus 4 minutes 12 seconds, ${probeClock}: ${probeSaid}; ${r5.length - diffs.length} others as recorded"`],
  ['T1-06 spoken row (D9, ±30 min)', `D9 Navāṃśa Lagna, ±30 min: ${d9items.join('; ')};`],
  ['T1-07 AK advancement', `\`${dms(adv[0])}\``],
  ['T1-07 margin AK to AmK', `Δ ${dm(adv[0] - adv[1])}`],
  ['T1-07 Kārakāṃśa row', `Kārakāṃśa · ${ak.karaka} ${kkm.map((c) => `${c.planet} → D9 ${L.sign[c.d9Sign].abbrEn} ${L.sign[c.d9Sign].iast}`).join(' · ')}`],
  ['T1-07 row name', `advancement ${dm(adv[0])}, margin to next ${dm(adv[0] - adv[1])}`],
  ['T1-10 Moon from the Sun', `Moon \`${dm(moSigned)}\``],
  ['T1-10 Mercury label', `Mercury ${dm(me.e)} ${me.e >= 0 ? 'east' : 'west'} of the Sun, ${me.leg} side, ${me.retro ? 'retrograde' : 'direct'}${me.combust ? ', combust' : ''}`],
];

const spec = fs.readFileSync(SPEC, 'utf8').replace(/\r/g, '');
const flat = spec.replace(/\s*\n\s*/g, ' '); // the spec wraps at 120 columns: compare with line breaks folded
let bad = 0;
for (const [a, b, what] of cross) if (a !== b) { bad++; console.log(`FAIL cross-check: the engine's ${what} ${a} ≠ ${b} from the interpolated series`); }
for (const [name, val] of V) {
  const ok = flat.includes(val.replace(/\s*\n\s*/g, ' '));
  if (!ok) bad++;
  if (!ok || args.includes('--print')) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${val.replace(/\n/g, ' ')}`);
}
console.log(`${V.length} reference values from data/*.js; ${bad ? bad + ' missing from' : 'all present in'} ${path.relative(process.cwd(), SPEC)}`);

// Ruling R-I: the SAV mean has one value. Every decimal figure in the spec that stands for it (within 0.1 of Σ/12)
// must be the truncated one-place figure; a rounded (28.1) or longer (28.08) form fails, wherever it stands.
let meanBad = 0;
spec.split('\n').forEach((ln, i) => { for (const m of ln.matchAll(/(?<![\d.])\d+\.\d+(?![\d])/g)) {
  if (Math.abs(+m[0] - savMean) < 0.1 && m[0] !== savMean1) { meanBad++; console.log(`FAIL SAV mean, ${path.basename(SPEC)}:${i + 1}: “${m[0]}” stands for Σ ${savSum} / 12; the one value is ${savMean1} (truncated to one place, as the app's Inspector; ruling R-I)`); } } });
// ... and every `mean <number>` and `average <number>` (integer or decimal, in any case, across a line break too, with
// spaces, a backtick, `:`, `=`, `≈`, `~`, `(` or the connective words `of`, `is`, `SAV` and `value` between them), and
// every `<number> (SAV mean)` or `<number> (mean)`, is exactly the derived figure: a rounded (28.1), longer (28.08),
// wrong (28.2) or whole (28) mean fails, however far it lies from Σ/12 and however it is written (`Mean 28`,
// `mean ≈ 28.2`, `mean: 28.2`, SAV mean `28.2`, `SAV mean of 28.2`, `SAV mean is 28.2`, `mean SAV 28.2`,
// `average 28.2`, `28.2 (SAV mean)`; spec round 3 and its fix-ups)
const GAP = '[\\s`:=≈~(]*', LINK = '(?:of|is|SAV|value)(?![\\p{L}\\p{M}])';
const MEAN_RES = [
  new RegExp(`(?<![\\p{L}\\p{M}])(?:mean|average)(?:${GAP}${LINK})*${GAP}(\\d+(?:\\.\\d+)?)(?!\\d)`, 'giu'),
  /(?<![\d.])(\d+(?:\.\d+)?)\s*\(\s*(?:the\s+)?(?:SAV\s+)?(?:mean|average)\s*\)/giu, // the reverse form
];
let meanN = 0;
for (const re of MEAN_RES) for (const m of spec.matchAll(re)) { meanN++;
  if (m[1] !== savMean1) { meanBad++; const ln = spec.slice(0, m.index).split('\n').length;
    console.log(`FAIL SAV mean, ${path.basename(SPEC)}:${ln}: “${m[0].replace(/\s+/g, ' ')}”; the one value is mean ${savMean1} (Σ ${savSum} / 12 truncated to one place, as the app's Inspector; ruling R-I)`); } }
if (!meanN) { meanBad++; console.log(`FAIL SAV mean: no “mean ${savMean1}” in ${path.basename(SPEC)} (T1-02 and T1-05 state it)`); }
console.log(`${meanBad ? `${meanBad} SAV mean figure${meanBad === 1 ? '' : 's'} not ${savMean1} in` : `the SAV mean is ${savMean1} everywhere (${meanN} “mean <number>”) in`} ${path.relative(process.cwd(), SPEC)}`);
bad += meanBad;

// The rule itself: the preamble defines the inline mark (no blanket "every other number is format-only")
let unmarked = 0;
if (!/⟨format⟩/.test(spec.split('\n').slice(0, 40).join('\n'))) { unmarked++; console.log('FAIL preamble: the inline ⟨format⟩ mark is not defined in the first 40 lines; a blanket format-only exemption does not satisfy I3'); }
// The scan: an example that looks like a reference-chart fact is either derived above (inside a matched value) or
// marked ⟨format⟩ right after it (after its code span when it sits in one)
const lines = spec.split('\n'); const vals = V.map(([, v]) => v.replace(/\s*\n\s*/g, ' '));
const names = (list, k) => list.map((x) => x[k]).filter(Boolean);
const SIGNW = [...names(L.sign, 'iast'), ...names(L.sign, 'en')], NAKW = names(L.nakshatra, 'iast');
const GRW = [...Object.keys(L.graha), ...Object.values(L.graha).flatMap((g) => [g.en, g.iast.split(' ')[0]])];
const has = (s, ws) => ws.some((w) => new RegExp(`(^|[^\\p{L}\\p{M}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{M}])`, 'u').test(s));
const circle = (m) => { const a = /^−?(\d+)°(\d{2})′$/.exec(m); if (!a) return false; const min = +a[1] * 60 + +a[2]; return min > 0 && 21600 % min === 0; };
lines.forEach((ln, i) => {
  const spans = [...ln.matchAll(/`([^`]+)`/g)].map((m) => ({ s: m.index, e: m.index + m[0].length, t: m[1] }));
  const marked = (at, end) => { const sp = spans.find((x) => x.s <= at && at < x.e); const from = sp ? sp.e : end; return /^\s*⟨format⟩/.test(ln.slice(from)); };
  const derived = (t) => vals.some((v) => v.includes(t.trim()) && flat.includes(v));
  const flag = (what, t, at, end) => { if (marked(at, end) || derived(t)) return; unmarked++; console.log(`FAIL unmarked example, ${path.basename(SPEC)}:${i + 1}: ${what} “${t}” (derive it in spec-values.cjs or mark it ⟨format⟩)`); };
  for (const m of ln.matchAll(/−?\d{1,3}°\d{2}′(\d{2}″)?/g)) if (!circle(m[0])) { const sp = spans.find((x) => x.s <= m.index && m.index < x.e); flag('angle', sp ? sp.t : m[0], m.index, m.index + m[0].length); }
  for (const sp of spans) { const t = sp.t; if (/°\d{2}′/.test(t)) continue; // the angle rule has it
    // a fact pairs a sign or nakṣatra with a number or a graha in one clause; a menu of options (`Ref Candra · Lagna · Meṣa`) does not
    if (t.split(/\s·\s|;|,/).some((c) => (has(c, SIGNW) || has(c, NAKW)) && (/\d/.test(c) || has(c, GRW)))) flag('sign or nakṣatra fact', t, sp.s, sp.e);
    else if (has(t, GRW) && /\bin \d+\b/.test(t)) flag('graha in a house', t, sp.s, sp.e); }
  for (const sent of ln.split(/(?<=\.)\s+/)) if (/(about|≈|~|roughly)\s?\d/.test(sent)) for (const m of sent.matchAll(/\d+(\.\d+)?\s?%/g)) { const at = ln.indexOf(sent) + m.index; flag('measured share', m[0], at, at + m[0].length); }
});
console.log(`${unmarked ? `${unmarked} unmarked example${unmarked === 1 ? '' : 's'} (or rule) in` : 'no unmarked example in'} ${path.relative(process.cwd(), SPEC)}`);
process.exit(bad || unmarked ? 1 : 0);
