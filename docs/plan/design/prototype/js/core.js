/* =============================================================================================
   JYOTISH · FINAL — core.js
   Pure layer: name catalogs, formatters, derived facts. No DOM. Ports 1:1 to
   src/renderer/lib/{catalog,format,derive}.ts (see DESIGN.md › Port map).
   Inputs are only the engine JSON (window.CHART1/CHART2/PANCH) and the shell clock (APP.now).
   ============================================================================================= */
(function () {
'use strict';
const J = (window.J = window.J || {});

/* ---------------------------------------------------------------------------------------------
   1. Catalogs (constants.ts; IAST uses ṃ for anusvāra, matching constants.ts “Siṃha”)
   --------------------------------------------------------------------------------------------- */
const GR = {
  As: { iast: 'Lagna', deva: 'लग्न', en: 'Ascendant' },
  Su: { iast: 'Sūrya', deva: 'सूर्य', en: 'Sun' },
  Mo: { iast: 'Candra', deva: 'चन्द्र', en: 'Moon' },
  Ma: { iast: 'Maṅgala', deva: 'मङ्गल', en: 'Mars' },
  Me: { iast: 'Budha', deva: 'बुध', en: 'Mercury' },
  Ju: { iast: 'Guru', deva: 'गुरु', en: 'Jupiter' },
  Ve: { iast: 'Śukra', deva: 'शुक्र', en: 'Venus' },
  Sa: { iast: 'Śani', deva: 'शनि', en: 'Saturn' },
  Ra: { iast: 'Rāhu', deva: 'राहु', en: 'Rahu' },
  Ke: { iast: 'Ketu', deva: 'केतु', en: 'Ketu' },
};
const PLANETS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'];
const SIGNS = [
  ['Ar', 'Meṣa', 'मेष', 'Aries'], ['Ta', 'Vṛṣabha', 'वृषभ', 'Taurus'], ['Ge', 'Mithuna', 'मिथुन', 'Gemini'],
  ['Cn', 'Karka', 'कर्क', 'Cancer'], ['Le', 'Siṃha', 'सिंह', 'Leo'], ['Vi', 'Kanyā', 'कन्या', 'Virgo'],
  ['Li', 'Tulā', 'तुला', 'Libra'], ['Sc', 'Vṛścika', 'वृश्चिक', 'Scorpio'], ['Sg', 'Dhanus', 'धनु', 'Sagittarius'],
  ['Cp', 'Makara', 'मकर', 'Capricorn'], ['Aq', 'Kumbha', 'कुम्भ', 'Aquarius'], ['Pi', 'Mīna', 'मीन', 'Pisces'],
].map(([abbr, iast, deva, en]) => ({ abbr, iast, deva, en }));
const NAK = [
  ['Aśvinī', 'अश्विनी', 'Ke'], ['Bharaṇī', 'भरणी', 'Ve'], ['Kṛttikā', 'कृत्तिका', 'Su'], ['Rohiṇī', 'रोहिणी', 'Mo'],
  ['Mṛgaśirā', 'मृगशिरा', 'Ma'], ['Ārdrā', 'आर्द्रा', 'Ra'], ['Punarvasu', 'पुनर्वसु', 'Ju'], ['Puṣya', 'पुष्य', 'Sa'],
  ['Āśleṣā', 'आश्लेषा', 'Me'], ['Maghā', 'मघा', 'Ke'], ['Pūrvaphalgunī', 'पूर्वफल्गुनी', 'Ve'], ['Uttaraphalgunī', 'उत्तरफल्गुनी', 'Su'],
  ['Hasta', 'हस्त', 'Mo'], ['Citrā', 'चित्रा', 'Ma'], ['Svātī', 'स्वाती', 'Ra'], ['Viśākhā', 'विशाखा', 'Ju'],
  ['Anurādhā', 'अनुराधा', 'Sa'], ['Jyeṣṭhā', 'ज्येष्ठा', 'Me'], ['Mūla', 'मूल', 'Ke'], ['Pūrvāṣāḍhā', 'पूर्वाषाढा', 'Ve'],
  ['Uttarāṣāḍhā', 'उत्तराषाढा', 'Su'], ['Śravaṇa', 'श्रवण', 'Mo'], ['Dhaniṣṭhā', 'धनिष्ठा', 'Ma'], ['Śatabhiṣaj', 'शतभिषज्', 'Ra'],
  ['Pūrvabhādrapadā', 'पूर्वभाद्रपदा', 'Ju'], ['Uttarabhādrapadā', 'उत्तरभाद्रपदा', 'Sa'], ['Revatī', 'रेवती', 'Me'],
].map(([iast, deva, lord]) => ({ iast, deva, lord }));
const VIM_YEARS = { Ke: 7, Ve: 20, Su: 6, Mo: 10, Ma: 7, Ra: 18, Ju: 16, Sa: 19, Me: 17 };
const VIM_ORDER = ['Ke', 'Ve', 'Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me'];
const SIGN_LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'];
const EXALT_SIGN = { Su: 0, Mo: 1, Ma: 9, Me: 5, Ju: 3, Ve: 11, Sa: 6 };
const DEBIL_SIGN = { Su: 6, Mo: 7, Ma: 3, Me: 11, Ju: 9, Ve: 5, Sa: 0 };
/* key → [English label, IAST term, kind]. “Mūlatrikoṇa” has no English equivalent and is shown in IAST. */
const DIGNITY = {
  exalted: ['Exalted', 'Ucca', 'ex'], moolatrikona: ['Mūlatrikoṇa', 'Mūlatrikoṇa', 'mt'], own: ['Own sign', 'Svakṣetra', 'own'],
  greatFriend: ['Great friend', 'Adhimitra', ''], friend: ['Friend', 'Mitra', ''], neutral: ['Neutral', 'Sama', ''],
  enemy: ['Enemy', 'Śatru', ''], greatEnemy: ['Great enemy', 'Adhiśatru', ''], debilitated: ['Debilitated', 'Nīca', 'db'],
};
const REL = { greatFriend: 'great friend', friend: 'friend', neutral: 'neutral', enemy: 'enemy', greatEnemy: 'great enemy' };
const KARAKA = { AK: 'Ātmakāraka', AmK: 'Amātyakāraka', BK: 'Bhrātṛkāraka', MK: 'Mātṛkāraka', PiK: 'Pitṛkāraka', PK: 'Putrakāraka', GK: 'Jñātikāraka', DK: 'Dārakāraka' };
const VARA = [['Ravivāra', 'रविवार'], ['Somavāra', 'सोमवार'], ['Maṅgalavāra', 'मङ्गलवार'], ['Budhavāra', 'बुधवार'], ['Guruvāra', 'गुरुवार'], ['Śukravāra', 'शुक्रवार'], ['Śanivāra', 'शनिवार']];
const TITHI = ['Pratipadā', 'Dvitīyā', 'Tṛtīyā', 'Caturthī', 'Pañcamī', 'Ṣaṣṭhī', 'Saptamī', 'Aṣṭamī', 'Navamī', 'Daśamī', 'Ekādaśī', 'Dvādaśī', 'Trayodaśī', 'Caturdaśī'];
const TITHI_DEVA = ['प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी'];
const YOGA = ['Viṣkambha', 'Prīti', 'Āyuṣmān', 'Saubhāgya', 'Śobhana', 'Atigaṇḍa', 'Sukarmā', 'Dhṛti', 'Śūla', 'Gaṇḍa', 'Vṛddhi', 'Dhruva', 'Vyāghāta', 'Harṣaṇa', 'Vajra', 'Siddhi', 'Vyatīpāta', 'Varīyān', 'Parigha', 'Śiva', 'Siddha', 'Sādhya', 'Śubha', 'Śukla', 'Brahmā', 'Indra', 'Vaidhṛti'];
const YOGA_DEVA = ['विष्कम्भ', 'प्रीति', 'आयुष्मान्', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति', 'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान्', 'परिघ', 'शिव', 'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'इन्द्र', 'वैधृति'];
const KARANA_MOV = [['Bava', 'बव'], ['Bālava', 'बालव'], ['Kaulava', 'कौलव'], ['Taitila', 'तैतिल'], ['Gara', 'गर'], ['Vaṇija', 'वणिज'], ['Viṣṭi', 'विष्टि']];
const MASA = ['Caitra', 'Vaiśākha', 'Jyeṣṭha', 'Āṣāḍha', 'Śrāvaṇa', 'Bhādrapada', 'Āśvina', 'Kārttika', 'Mārgaśīrṣa', 'Pauṣa', 'Māgha', 'Phālguna'];
const RITU = { Vasanta: 'Vasanta', Grishma: 'Grīṣma', Varsha: 'Varṣā', Sharad: 'Śarad', Hemanta: 'Hemanta', Shishira: 'Śiśira' };
const BALADI = { BALA: 'Bāla', KUMARA: 'Kumāra', YUVA: 'Yuvā', VRIDDHA: 'Vṛddha', MRITA: 'Mṛta' };
const JAGRAT = { JAGRAT: 'Jāgrat', SWAPNA: 'Svapna', SUSHUPTI: 'Suṣupti' };
const TARA = { Janma: 'Janma', Sampat: 'Sampat', Vipat: 'Vipat', Kshema: 'Kṣema', Pratyari: 'Pratyari', Sadhaka: 'Sādhaka', Vadha: 'Vadha', Mitra: 'Mitra', ParamaMitra: 'Parama-mitra' };
/* Ṣoḍaśavarga (BPHS 6.2–4): key → [IAST name, Devanagari, scheme note shown in headers] */
const VARGA = {
  D1: ['Rāśi', 'राशि', 'sign'], D2: ['Horā', 'होरा', 'Su/Mo halves'], D3: ['Drekkāṇa', 'द्रेष्काण', '1·5·9'],
  D4: ['Caturthāṃśa', 'चतुर्थांश', 'kendras'], D7: ['Saptāṃśa', 'सप्तांश', 'odd self · even 7th'],
  D9: ['Navāṃśa', 'नवांश', 'chara · sthira · dvi'], D10: ['Daśāṃśa', 'दशांश', 'odd self · even 9th'],
  D12: ['Dvādaśāṃśa', 'द्वादशांश', 'from sign'], D16: ['Ṣoḍaśāṃśa', 'षोडशांश', 'Ar · Le · Sg'],
  D20: ['Viṃśāṃśa', 'विंशांश', 'Ar · Sg · Le'], D24: ['Caturviṃśāṃśa', 'चतुर्विंशांश', 'Le · Cn'],
  D27: ['Bhāṃśa', 'भांश', 'Ar · Cn · Li · Cp'], D30: ['Triṃśāṃśa', 'त्रिंशांश', 'unequal'],
  D40: ['Khavedāṃśa', 'खवेदांश', 'Ar · Li'], D45: ['Akṣavedāṃśa', 'अक्षवेदांश', 'Ar · Le · Sg'],
  D60: ['Ṣaṣṭyaṃśa', 'षष्ट्यंश', 'from sign'],
};
const SHODASHA = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'];
const METHOD = { parashara: 'Parāśara', pvr: 'PVR', navaNavamsa: 'nava-navāṃśa' };
const PROFILE = 'Parāśarī-Lahiri v1';
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WD3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON3 = MONTH.map((m) => m.slice(0, 3));
function karanaName(index0) { // engine index is the 0-based slot (constants.ts karanaName)
  const slot = index0 + 1;
  if (slot === 1) return ['Kiṃstughna', 'किंस्तुघ्न'];
  if (slot === 58) return ['Śakuni', 'शकुनि'];
  if (slot === 59) return ['Catuṣpada', 'चतुष्पद'];
  if (slot === 60) return ['Nāga', 'नाग'];
  return KARANA_MOV[(slot - 2) % 7];
}
function tithiName(index0) { const n = index0 + 1; if (n === 15) return ['Pūrṇimā', 'पूर्णिमा']; if (n === 30) return ['Amāvāsyā', 'अमावस्या']; return [TITHI[(n - 1) % 15], TITHI_DEVA[(n - 1) % 15]]; }

/* ---------------------------------------------------------------------------------------------
   2. Formatters — exact port of format.ts. Angles are TRUNCATED, never rounded:
      29°59′59.9″ prints 29°59′59″; durations use Y/12 months with a ½-minute tolerance so exact
      engine periods (6 y, 20 × 17/120 y) never print as “5y 11m 30d”.
   --------------------------------------------------------------------------------------------- */
const DEG = '°', PR = '′', DPR = '″', MINUS = '−', FIG = ' ' /* U+2007 figure space */;
function norm360(x) { let y = x % 360; if (y < 0) y += 360; if (y >= 360) y = 0; return y; }
function splitZodiacal(ddegIn) {
  let ddeg = ddegIn; let sgn = Math.trunc(ddeg / 30); if (sgn === 12) sgn = 0;
  ddeg = ddeg % 30; const deg = Math.trunc(ddeg); ddeg -= deg; const min = Math.trunc(ddeg * 60); ddeg -= min / 60; const sec = Math.trunc(ddeg * 3600);
  return { sign: sgn, deg, min, sec };
}
function splitAbs(x) { let d = x; const deg = Math.trunc(d); d -= deg; const min = Math.trunc(d * 60); d -= min / 60; const sec = Math.trunc(d * 3600); return { deg, min, sec }; }
const p2 = (n) => (n < 10 ? '0' + n : String(n));
/** In-sign D°MM′SS″ of an absolute sidereal longitude. pad: figure-space pad to 2 degree digits. */
function dms(lon, o = {}) { const s = splitZodiacal(norm360(lon)); const d = o.pad && s.deg < 10 ? FIG + s.deg : String(s.deg); return `${d}${DEG}${p2(s.min)}${PR}${p2(s.sec)}${DPR}`; }
function dm(lon) { const s = splitZodiacal(norm360(lon)); return `${s.deg}${DEG}${p2(s.min)}${PR}`; }
function degOnly(inSign) { return `${Math.trunc(inSign)}${DEG}`; }
function dmIn(inSign) { const s = splitAbs(inSign); return `${s.deg}${DEG}${p2(s.min)}${PR}`; }
function absDms(x) { const s = splitAbs(Math.abs(x)); return `${x < 0 ? MINUS : ''}${s.deg}${DEG}${p2(s.min)}${PR}${p2(s.sec)}${DPR}`; }
function absDm(x) { const s = splitAbs(Math.abs(x)); return `${x < 0 ? MINUS : ''}${s.deg}${DEG}${p2(s.min)}${PR}`; }
function signed(x, f) { return (x < 0 ? MINUS : '+') + f(Math.abs(x)); }
/** Truncate (toward zero) to `dec` decimals; never rounds. */
function truncFixed(x, dec) { const sc = 10 ** dec; const a = Math.abs(x); let n = Math.floor(a * sc + 1e-9); if (n / sc > a + 1e-12) n -= 1; const i = Math.floor(n / sc); const f = n - i * sc; return (x < 0 && n > 0 ? MINUS : '') + i + (dec ? '.' + String(f).padStart(dec, '0') : ''); }
function coord(lat, lon) { const a = splitAbs(Math.abs(lat)), b = splitAbs(Math.abs(lon)); return `${a.deg}${DEG}${p2(a.min)}${PR}${p2(a.sec)}${DPR}${lat >= 0 ? 'N' : 'S'} ${b.deg}${DEG}${p2(b.min)}${PR}${p2(b.sec)}${DPR}${lon >= 0 ? 'E' : 'W'}`; }
function coordShort(lat, lon) { const a = splitAbs(Math.abs(lat)), b = splitAbs(Math.abs(lon)); return `${a.deg}${DEG}${p2(a.min)}${PR}${lat >= 0 ? 'N' : 'S'} ${b.deg}${DEG}${p2(b.min)}${PR}${lon >= 0 ? 'E' : 'W'}`; }
/** Wall-clock parts of a UT Julian day at a fixed offset (format.ts jdUtToWallPartsFixed). Seconds truncate. */
function wall(jd, off) { const ms = (jd - 2440587.5) * 86400000 + off * 60000; const d = new Date(Math.round(ms)); /* round to the ms (float noise), then truncate seconds */ return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mi: d.getUTCMinutes(), ss: d.getUTCSeconds(), wd: d.getUTCDay() }; }
const ymd = (w) => `${w.y}-${p2(w.m)}-${p2(w.d)}`;
function fDate(jd, off) { return ymd(wall(jd, off)); }
function fTime(jd, off, sec) { const w = wall(jd, off); return `${p2(w.hh)}:${p2(w.mi)}${sec ? ':' + p2(w.ss) : ''}`; }
function fDT(jd, off) { const w = wall(jd, off); return `${ymd(w)} ${p2(w.hh)}:${p2(w.mi)}`; }
function fProse(w) { return `${w.d} ${MON3[w.m - 1]} ${w.y}`; }
function fOffset(min) { const s = min < 0 ? MINUS : '+'; const a = Math.abs(min); return `UTC${s}${p2(Math.floor(a / 60))}:${p2(a % 60)}`; }
/** Pañcāṅga end time on the day's own clock: `04:13`, or `04:13 +1d` past midnight (the full date goes in title). */
function fPanTime(jd, off, dayIso) {
  const w = wall(jd, off); const t = `${p2(w.hh)}:${p2(w.mi)}`; if (ymd(w) === dayIso) return t;
  const [y, m, d] = dayIso.split('-').map(Number); const n = Math.round((Date.UTC(w.y, w.m - 1, w.d) - Date.UTC(y, m - 1, d)) / 86400000);
  return `${t} ${n < 0 ? MINUS : '+'}${Math.abs(n)}d`;
}
/** Period span in years / Y-12 months / days (format.ts durationYmd + tolerance of ½ minute). */
function durYmd(days, Y) {
  const eps = 0.5 / 1440; const MO = Y / 12;
  let y = Math.floor((days + eps) / Y); let r = days - y * Y; if (r < 0) r = 0;
  let m = Math.floor((r + eps) / MO); if (m === 12) { y += 1; m = 0; } r = Math.max(0, r - m * MO);
  const d = Math.floor(r + eps);
  return { y, m, d };
}
function fDur(days, Y) { const d = durYmd(days, Y); return d.y ? `${d.y}y ${d.m}m ${d.d}d` : d.m ? `${d.m}m ${d.d}d` : `${d.d}d`; }
/** Civil-calendar difference between two wall dates (y/m/d) — used for ages and “time left”. */
function calDiff(a, b) {
  if (ymd(b) < ymd(a)) return null;
  let y = b.y - a.y, m = b.m - a.m, d = b.d - a.d;
  if (d < 0) { m -= 1; const pm = b.m - 1 || 12; const py = pm === 12 ? b.y - 1 : b.y; d += new Date(Date.UTC(py, pm, 0)).getUTCDate(); }
  if (m < 0) { y -= 1; m += 12; }
  return { y, m, d };
}
function fCal(diff, o = {}) { if (!diff) return '—'; const { y, m, d } = diff; if (y || o.y) return `${y}y ${m}m ${d}d`; if (m) return `${m}m ${d}d`; return `${d}d`; }
/** Whole civil days between the dates of two instants in a zone — exact, nothing to round. */
function civilDays(jdA, jdB, off) { const a = wall(jdA, off), b = wall(jdB, off); return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000); }
/** Sub-day countdown, truncated: 2h 36m (exact seconds go to the title attribute). */
function fHM(minutes) { const t = Math.floor(minutes + 1e-9); const h = Math.floor(t / 60), m = t % 60; return h ? `${h}h ${p2(m)}m` : `${m}m`; }
function fHMS(minutes) { const s = Math.floor(minutes * 60 + 1e-6); return `${Math.floor(s / 3600)}h ${p2(Math.floor((s % 3600) / 60))}m ${p2(s % 60)}s`; }
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sa = (s, cls = '') => `<span class="sa ${cls}" lang="sa-Latn">${esc(s)}</span>`;
const deva = (s, cls = '') => `<span class="deva ${cls}" lang="sa-Deva">${esc(s)}</span>`;
const num = (s, cls = '') => `<span class="num ${cls}">${s}</span>`;
/** A key combination: kbds grouped 2 px apart, independent of the parent's flex gap. */
const kbds = (...keys) => `<span class="kbds">${keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>`;
/** Spoken form for screen readers: never °′″ (A11Y §8.6). */
function spokenDeg(inSign) { const s = splitAbs(inSign); return `${s.deg} degrees ${s.min} minutes`; }

/* ---------------------------------------------------------------------------------------------
   3. Derived facts (pure; engine JSON in, view facts out)
   --------------------------------------------------------------------------------------------- */
const OFF = (c) => c.time.offsetMinutes;
function houseOf(sign, lagnaSign) { return ((sign - lagnaSign + 12) % 12) + 1; }
function vargaPos(c, key) {
  const out = {};
  for (const id of ['As', ...PLANETS]) {
    if (key === 'D1') { const b = id === 'As' ? c.lagna : c.bodies[id]; out[id] = { sign: b.sign, deg: b.degInSign }; }
    else { const v = c.vargas.charts[key].positions[id]; out[id] = { sign: v.sign, deg: v.vargaDeg }; }
  }
  return out;
}
const meanNodes = (c) => c.settings.core.nodes.type === 'mean';
function isRetro(c, id) { return id !== 'As' && c.bodies[id].retrograde && !((id === 'Ra' || id === 'Ke') && meanNodes(c)); }
function isCombust(c, id) { return id !== 'As' && !!(c.dignity.combustion[id] && c.dignity.combustion[id].combust); }
/** Chart markers. R/C only from D1 facts; ↑/↓ from the varga sign (exaltation/debility sign rule). */
function markers(c, id, key) {
  if (id === 'As') return { mk: '', arrow: null };
  let mk = ''; if (isRetro(c, id)) mk += 'R';
  const d1Like = key === 'D1' || key === 'Chandra';
  if (d1Like && isCombust(c, id)) mk += 'C';
  let arrow = null;
  if (d1Like) { const dg = c.dignity.dignity[id]; if (dg === 'exalted') arrow = 'up'; if (dg === 'debilitated') arrow = 'down'; }
  else { const sg = c.vargas.charts[key].positions[id].sign; if (EXALT_SIGN[id] === sg) arrow = 'up'; if (DEBIL_SIGN[id] === sg) arrow = 'down'; }
  return { mk, arrow };
}
function ownedSigns(id) { return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((s) => SIGN_LORD[s] === id); }
/** Vimśottarī sub-periods. Engine supplies MD/AD; deeper levels are a proportional split (labelled “derived”). */
const _sub = new WeakMap();
function subdivide(p) {
  if (_sub.has(p)) return _sub.get(p);
  const i0 = VIM_ORDER.indexOf(p.key); const dur = p.endJdUt - p.startJdUt; const out = []; let t = p.startJdUt;
  for (let k = 0; k < 9; k++) { const key = VIM_ORDER[(i0 + k) % 9]; const e = k === 8 ? p.endJdUt : t + (dur * VIM_YEARS[key]) / 120; out.push({ key, path: [...p.path, key], level: p.level + 1, startJdUt: t, endJdUt: e, derived: true }); t = e; }
  _sub.set(p, out); return out;
}
function childrenOf(p) { return p.children && p.children.length ? p.children : subdivide(p); }
const at = (list, jd) => list.find((p) => p.startJdUt <= jd && jd < p.endJdUt);
function chainAt(c, jd) { const md = at(c.dashas.vimshottari.periods, jd); const ad = at(childrenOf(md), jd); const pd = at(childrenOf(ad), jd); return { md, ad, pd }; }
/** Upcoming changes (PD/AD/MD) after `jd`, in order. */
function changesAfter(c, jd, n = 8) {
  const v = c.dashas.vimshottari; const out = [];
  for (const md of v.periods) { if (md.endJdUt <= jd) continue;
    for (const ad of childrenOf(md)) { if (ad.endJdUt <= jd) continue;
      for (const pd of childrenOf(ad)) { if (pd.startJdUt > jd) { const lvl = pd === childrenOf(ad)[0] ? (ad === childrenOf(md)[0] ? 'MD' : 'AD') : 'PD'; out.push({ lvl, p: lvl === 'MD' ? md : lvl === 'AD' ? ad : pd, jd: pd.startJdUt, path: pd.path }); if (out.length >= n) return out; } } } }
  return out;
}
/** Changes within [a, b] (used by Home activity lanes). */
function changesBetween(c, a, b) {
  const v = c.dashas.vimshottari; const out = [];
  for (const md of v.periods) { if (md.endJdUt < a || md.startJdUt > b) continue;
    if (md.startJdUt >= a && md.startJdUt <= b) out.push({ lvl: 'MD', jd: md.startJdUt, path: md.path });
    for (const ad of childrenOf(md)) { if (ad.endJdUt < a || ad.startJdUt > b) continue;
      if (ad.startJdUt >= a && ad.startJdUt <= b && ad.startJdUt !== md.startJdUt) out.push({ lvl: 'AD', jd: ad.startJdUt, path: ad.path });
      for (const pd of childrenOf(ad)) if (pd.startJdUt >= a && pd.startJdUt <= b && pd.startJdUt !== ad.startJdUt) out.push({ lvl: 'PD', jd: pd.startJdUt, path: pd.path }); } }
  return out.sort((x, y) => x.jd - y.jd);
}
/** related(graha) per NORTH-STAR §5.5: star lord, dispositor, full graha-dṛṣṭi partners. */
function related(c, focus) {
  const b = c.bodies[focus]; const set = new Set([focus]);
  set.add(b.nakshatra.lord); set.add(SIGN_LORD[b.sign]);
  const full = c.dignity.grahaAspects.filter((a) => a.grade === 1);
  const aspectsSigns = full.filter((a) => a.from === focus).map((a) => a.toSign);
  for (const id of PLANETS) if (aspectsSigns.includes(c.bodies[id].sign)) set.add(id);
  const aspectedBy = full.filter((a) => a.toSign === b.sign && a.from !== focus).map((a) => a.from);
  const partialBy = c.dignity.grahaAspects.filter((a) => a.toSign === b.sign && a.grade < 1 && a.from !== focus).map((a) => ({ from: a.from, grade: a.grade }));
  for (const a of aspectedBy) set.add(a);
  return { set, aspectsSigns, aspectedBy, partialBy };
}
/** related(house): sign, lord, occupants, aspecting grahas (§5.5). */
function relatedHouse(c, h) {
  const sign = (c.lagna.sign + h - 1) % 12; const lord = SIGN_LORD[sign];
  const occ = PLANETS.filter((id) => c.bodies[id].sign === sign);
  const full = c.dignity.grahaAspects.filter((a) => a.toSign === sign && a.grade === 1).map((a) => a.from);
  const partial = c.dignity.grahaAspects.filter((a) => a.toSign === sign && a.grade < 1).map((a) => ({ from: a.from, grade: a.grade }));
  const set = new Set([lord, ...occ, ...full]);
  return { sign, lord, occ, full, partial, set };
}
/** Relative position n/m: b counted from a (inclusive), and a from b. */
function relPos(c, a, b) { const n = ((c.bodies[b].sign - c.bodies[a].sign + 12) % 12) + 1; const m = ((c.bodies[a].sign - c.bodies[b].sign + 12) % 12) + 1; return { n, m }; }
const POS_NAME = { 1: 'same sign', 2: '2nd', 3: '3rd', 4: 'kendra', 5: 'trikoṇa', 6: 'duḥsthāna', 7: 'kendra', 8: 'duḥsthāna', 9: 'trikoṇa', 10: 'kendra', 11: '11th', 12: 'duḥsthāna' };
const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
/** Moon phase from Sun–Moon elongation (derived, labelled). */
function moonPhase(c) { const el = norm360(c.bodies.Mo.lon - c.bodies.Su.lon); return { el, k: (1 - Math.cos((el * Math.PI) / 180)) / 2, waxing: el < 180 }; }
/** Birth-day facts: vāra vs civil weekday, pre-sunrise. */
function birthDay(c) {
  const P = c.panchanga; const pre = c.time.jdUt < P.sun.nextSunrise && P.vara.differsFromCivil;
  return { civil: P.vara.civilWeekday, vara: P.vara.index, differs: P.vara.differsFromCivil, preSunrise: pre, minsToSunrise: (P.sun.nextSunrise - c.time.jdUt) * 1440 };
}
/** Count of vargas (of 16) in which a graha keeps its D1 sign — the matrix “same as D1” column. */
function sameAsD1(c, id) { const s0 = id === 'As' ? c.lagna.sign : c.bodies[id].sign; return SHODASHA.filter((k) => vargaPos(c, k)[id].sign === s0).length; }

Object.assign(J, {
  GR, PLANETS, SIGNS, NAK, VIM_YEARS, VIM_ORDER, SIGN_LORD, EXALT_SIGN, DEBIL_SIGN, DIGNITY, REL, KARAKA, VARA, YOGA, YOGA_DEVA, MASA, RITU, BALADI, JAGRAT, TARA,
  VARGA, SHODASHA, METHOD, PROFILE, WEEKDAY, WD3, MONTH, MON3, karanaName, tithiName,
  DEG, PR, DPR, MINUS, norm360, splitZodiacal, splitAbs, p2, dms, dm, degOnly, dmIn, absDms, absDm, signed, truncFixed, coord, coordShort,
  wall, ymd, fDate, fTime, fDT, fProse, fOffset, fPanTime, durYmd, fDur, calDiff, fCal, civilDays, fHM, fHMS, esc, sa, deva, num, kbds, spokenDeg,
  OFF, houseOf, vargaPos, isRetro, isCombust, markers, ownedSigns, subdivide, childrenOf, at, chainAt, changesAfter, changesBetween,
  related, relatedHouse, relPos, POS_NAME, ord, moonPhase, birthDay, sameAsD1,
  C1: window.CHART1, C2: window.CHART2, PT: window.PANCH, APP: window.APP, NOW: window.APP.now.jdUt,
});
})();
