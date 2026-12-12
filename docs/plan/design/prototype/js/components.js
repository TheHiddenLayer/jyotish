/* =============================================================================================
   JYOTISH · FINAL — components.js
   Shell + workspace components as HTML-string functions. Each maps 1:1 to a React component
   (DESIGN.md › Port map). Components read only engine JSON (via J), APP fixtures and props.
   ============================================================================================= */
(function () {
'use strict';
const J = window.J;
const { GR, PLANETS, SIGNS, NAK, VIM_YEARS, SIGN_LORD, DIGNITY, KARAKA, VARA, VARGA, METHOD, PROFILE, BALADI, JAGRAT, TARA, WEEKDAY, WD3, MONTH, MON3,
  esc, sa, deva, num, kbds, p2, DEG, PR, DPR, dms, dm, dmIn, degOnly, absDms, absDm, signed, truncFixed, coord, wall, ymd, fDate, fTime, fDT, fProse, fOffset, fDur, durYmd, calDiff, fCal,
  civilDays, fHM, fHMS, OFF, houseOf, vargaPos, isRetro, isCombust, ownedSigns, childrenOf, chainAt, changesAfter, changesBetween, related, relatedHouse, relPos, POS_NAME, ord,
  moonPhase, birthDay, tw } = J;
const APP = J.APP, NOW = J.NOW, C1 = J.C1, C2 = J.C2, PT = J.PT;
const r1 = (v) => Math.round(v * 10) / 10;
const ico = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 16 16" aria-hidden="true"><path d="${J.IC[n]}"/></svg>`;
const isDark = () => document.documentElement.dataset.theme !== 'light';
const ZONE_ABBR = { 'Asia/Kolkata': 'IST' };
const zabbr = (z) => ZONE_ABBR[z] || z;
const NOW_OFF = APP.now.offsetMinutes;
let UID = 0;
/** Countdown text (truncated) + exact title. ≥ 1 civil day: “in 30 d”; same day: “in 2h 36m” / “in 49m”. */
function countdown(jd, off = NOW_OFF) {
  const mins = (jd - NOW) * 1440; const days = civilDays(NOW, jd, off);
  const s = Math.floor(Math.abs(mins) * 60 + 1e-6); const exact = `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${p2(Math.floor((s % 3600) / 60))}m ${p2(s % 60)}s`;
  const at = `${fDate(jd, off)} ${fTime(jd, off, true)} ${zabbr(APP.now.zone)}`;
  if (mins < 0) return { text: days === 0 ? `${fHM(-mins)} ago` : `${-days} d ago`, title: `${at} · ${exact} ago` };
  return { text: days >= 1 ? `in ${days} d` : `in ${fHM(mins)}`, title: `${at} · ${exact} from now` };
}
const cdSpan = (jd, cls = '', off) => { const c = countdown(jd, off); return `<span class="num ${cls}" title="${esc(c.title)}">${c.text}</span>`; };
/** Remaining time on the civil calendar (“3m 9d”). */
const leftCal = (jd, off) => fCal(calDiff(wall(NOW, off), wall(jd, off)));

/* ---------------------------------------------------------------------------------------------
   Moon disc (avatar 28, porthole 56) and combustion dial — pictures of real geometry, labelled
   --------------------------------------------------------------------------------------------- */
/* The lit part is the brightest thing in the glyph in both themes: --moon-lit on an unlit disc (--moon-unlit) with a
   1 px --moon-rim on the disc only; the lit path is never stroked. A crescent or a gibbous dark limb never draws
   thinner than MIN_SLIVER px (the true fraction is in the aria-label and the caption), so a 2 % Moon still reads
   as "a sliver lit" at 16 px. */
const MIN_SLIVER = 1.5;
function moonDisc(c, size, o = {}) {
  const { k, waxing } = moonPhase(c); const glow = o.glow && isDark();
  const r = size / 2 - (o.glow ? 5 : 1), cx = size / 2, cy = size / 2; const kMin = MIN_SLIVER / (2 * r);
  // sliver width is 2kr (crescent) or 2(1 − k)r (dark limb of a gibbous Moon); exact new and full Moons stay exact
  const kd = k > 0.0005 && k < kMin ? kMin : k < 0.9995 && k > 1 - kMin ? 1 - kMin : k;
  const rx = Math.abs(1 - 2 * kd) * r;
  const s1 = waxing ? 1 : 0; const term = k < 0.5 ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
  const d = `M${cx} ${r1(cy - r)}A${r1(r)} ${r1(r)} 0 0 ${s1} ${cx} ${r1(cy + r)}A${r1(rx)} ${r1(r)} 0 0 ${term} ${cx} ${r1(cy - r)}Z`;
  const uid = ++UID;
  const defs = glow ? `<defs><radialGradient id="og-${uid}"><stop offset=".62" style="stop-color:var(--accent)" stop-opacity=".16"/><stop offset="1" style="stop-color:var(--accent)" stop-opacity="0"/></radialGradient>
      <filter id="gl-${uid}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter></defs><circle cx="${cx}" cy="${cy}" r="${size / 2}" style="fill:url(#og-${uid})"/>` : '';
  return `<svg class="orb" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Moon at birth: ${waxing ? 'waxing' : 'waning'}, ${truncFixed(k * 100, 1)} percent lit">${defs}
    <circle class="mdisc" cx="${cx}" cy="${cy}" r="${r1(r)}"/>${glow ? `<path d="${d}" class="lit" filter="url(#gl-${uid})" opacity=".7"/>` : ''}<path d="${d}" class="lit"/></svg>`;
}
function sunDial(c, id, size) {
  const cb = c.dignity.combustion[id]; const cx = size / 2, cy = size / 2, R = size / 2 - 6;
  const sep = J.norm360(c.bodies[id].lon - c.bodies.Su.lon); const signedSep = sep > 180 ? sep - 360 : sep;
  const k = Math.max(-1.35, Math.min(1.35, signedSep / cb.orbDeg)); const x = cx + k * R * 0.78;
  return `<svg class="orb" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${GR[id].en} ${absDm(Math.abs(signedSep))} from the Sun; combustion orb ${cb.orbDeg} degrees">
    <circle class="disc" cx="${cx}" cy="${cy}" r="${R}"/><circle cx="${cx}" cy="${cy}" r="${r1(R * 0.78)}" fill="none" style="stroke:var(--text-3)" stroke-dasharray="1.5 2.5"/>
    <line x1="${cx - R + 3}" x2="${cx + R - 3}" y1="${cy + 0.5}" y2="${cy + 0.5}" style="stroke:var(--line-strong)"/>
    <circle cx="${cx}" cy="${cy}" r="4.5" style="fill:var(--text-1)"/><circle cx="${r1(x)}" cy="${cy}" r="3" style="fill:var(--bg-surface);stroke:var(--text-1)" stroke-width="1.4"/></svg>`;
}

/* ---------------------------------------------------------------------------------------------
   Shell: toolbar (tab strip), chart header (identity + contextual view bar), time bar, status bar
   --------------------------------------------------------------------------------------------- */
function toolbar(active) {
  const tab = (c, id, n) => { const on = active === id; const conf = APP.library.timeConfidence[id]; const lg = SIGNS[c.lagna.sign], mo = SIGNS[c.bodies.Mo.sign];
    return `<button class="tab" role="tab" aria-selected="${on}" title="${esc(`${c.input.name} — ${lg.iast} lagna, Moon in ${mo.iast} · ⌘${n}`)}">
      ${moonDisc(c, 16)}<span>${esc(c.input.name)}</span><span class="tab-meta num">${lg.abbr} · ${mo.abbr}</span>${conf && conf !== 'exact' ? `<span class="tab-conf" title="Birth time ${conf}">${conf}</span>` : ''}<span class="tab-x" aria-hidden="true">${ico('x', 's12')}</span></button>`; };
  return `<header class="toolbar"><div class="traffic" aria-hidden="true"><i></i><i></i><i></i></div>
    <nav class="tabs" role="tablist" aria-label="Open charts"><button class="tab home" role="tab" aria-selected="${active === 'home'}" aria-label="Home · ⌘0">${ico('home')}</button><span class="tab-sep" aria-hidden="true"></span>
      ${tab(C1, 'c1', 1)}${tab(C2, 'c2', 2)}<button class="tab-new" aria-label="New chart (⌘N)">${ico('plus', 's14')}</button></nav>
    <button class="cmdk" aria-label="Command palette (⌘K)">${ico('search', 's14')}<span>Charts, vargas, periods, dates</span>${kbds('⌘', 'K')}</button></header>`;
}
function birthFacts(c) {
  const dt = c.input.dateTime, off = OFF(c); const w = wall(c.time.jdUt, off); const bd = birthDay(c);
  const vara = VARA[bd.vara][0];
  return { w, dt, off, bd, varaTxt: bd.differs && bd.preSunrise ? `${vara}, before sunrise` : vara,
    timeTxt: `${p2(dt.hour)}:${p2(dt.minute)}:${p2(dt.second)} ${zabbr(c.time.zone)}` };
}
const SECTIONS = ['Overview', 'Vargas', 'Daśā', 'Transit', 'Strength', 'Yogas', 'Jaimini', 'Pañcāṅga', 'Notes'];
function seg(label, items, cur) {
  return `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${items.map((it) => { const [v, txt, icon, key] = it;
    return `<button role="radio" aria-checked="${v === cur}"${key ? ` title="${esc(txt)} (${key})"` : ''}>${icon ? ico(icon, 's12') : ''}${txt}</button>`; }).join('')}</div>`;
}
function chartHeader(c, section, ctx = {}) {
  const pl = c.input.place; const F = birthFacts(c); const lg = SIGNS[c.lagna.sign], mo = c.bodies.Mo;
  const conf = APP.library.timeConfidence[c === C1 ? 'c1' : 'c2'];
  const notes = APP.notes.filter((n) => n.chart === (c === C1 ? 'c1' : 'c2')).length;
  const id = `<div class="idrow">
      <div class="id-name"><h1>${esc(c.input.name)}</h1>
        <div class="sub">${deva(`${lg.deva} लग्न`)}Lagna ${sa(lg.iast)} ${num(dmIn(c.lagna.degInSign))}<span class="sep">·</span>Moon ${sa(NAK[mo.nakshatra.index].iast)} ${num(mo.nakshatra.pada)}</div></div>
      <dl class="id-meta">
        <dt>Born</dt><dd>${WD3[F.w.wd]} ${num(fProse(F.w))}<span class="sep">·</span><b>${num(F.timeTxt)}</b><span class="sep">·</span>${num(fOffset(F.off))}<span class="sep">·</span>${sa(F.varaTxt)}</dd>
        <dt>Place</dt><dd>${esc(pl.name)}, ${esc(pl.admin1)}, ${esc(pl.countryCode)}<span class="sep">·</span>${num(coord(pl.lat, pl.lon))}<span class="sep">·</span>${num(pl.elevation + ' m')}</dd></dl>
      <span class="grow"></span>
      <div class="id-chips">${conf && conf !== 'exact' ? `<span class="chip" title="Birth time uncertainty recorded at intake">${ico('clock', 's12')}<span>Time</span><b class="num">${conf}</b></span>` : ''}
        <span class="chip" title="Lahiri ayanāṃśa (true) at birth"><span>Lahiri</span><b class="num">${absDms(c.ayanamsa.trueDeg)}</b></span>
        <button class="chip profile" title="Calculation profile">${ico('sliders', 's12')}<b>${sa(PROFILE)}</b>${ico('chevd', 's12')}</button></div></div>`;
  let right = '';
  if (ctx.kind === 'dasha') {
    right = `${seg('Daśā system', [['vim', 'Vimśottarī'], ['yog', 'Yoginī'], ['ash', 'Aṣṭottarī'], ['cara', 'Cara']], 'vim')}<span class="vdiv"></span>
      <button class="ctl" title="Previous / next sibling period"><span class="lbl">Sibling</span>${kbds('←', '→')}</button>
      <button class="ctl" title="Parent / child level"><span class="lbl">Level</span>${kbds('↑', '↓')}</button><span class="vdiv"></span>
      <button class="ctl" title="Jump to now">${ico('target', 's12')}Now<kbd>N</kbd></button>`;
  } else if (ctx.kind === 'vargas') {
    right = `${seg('Chart style', [['north', 'North', 'north'], ['south', 'South', 'south'], ['east', 'East', 'east']], ctx.style)}<span class="vdiv"></span>
      ${seg('Vargas view', [['grid', 'Grid', 'grid', 'G'], ['matrix', 'Matrix', 'matrix', 'M']], ctx.view || 'grid')}<span class="vdiv"></span>
      <button class="ctl"><span class="lbl">Scheme</span>${sa(METHOD.parashara)}${ico('chevd', 's12')}</button>`;
  } else {
    right = `${seg('Chart style', [['north', 'North', 'north'], ['south', 'South', 'south'], ['east', 'East', 'east']], ctx.style)}<span class="vdiv"></span>
      <button class="ctl" title="Lens (L)"><span class="lbl">Lens</span>None<kbd>L</kbd></button><span class="vdiv"></span>
      ${seg('Density', [['prac', 'Practitioner'], ['res', 'Research']], ctx.density || 'prac')}`;
  }
  const secs = SECTIONS.map((s, i) => `<button class="sec" role="tab" aria-selected="${s === section}" aria-keyshortcuts="${i + 1}" title="${esc(s)} (${i + 1})"><kbd>${i + 1}</kbd>${sa(s)}${s === 'Notes' && notes ? `<span class="t3 num">${notes}</span>` : ''}</button>`).join('');
  return `<section class="chead" aria-label="Chart header">${id}<div class="viewbar"><nav role="tablist" aria-label="Sections" style="display:flex;gap:2px">${secs}</nav><span class="grow"></span>${right}</div></section>`;
}

function timebar(c) {
  const off = OFF(c); const { md, ad, pd } = chainAt(c, NOW);
  const lvl = (k, p) => { const f = (NOW - p.startJdUt) / (p.endJdUt - p.startJdUt);
    return `<div class="lvl" title="${esc(`${k} ${GR[p.key].iast}: ${fDT(p.startJdUt, off)} – ${fDT(p.endJdUt, off)} · ${truncFixed(f * 100, 1)}% elapsed`)}"><div class="row"><span class="lk">${k}</span><span class="lord">${p.key}</span><span class="until">until <b class="num">${fDate(p.endJdUt, off)}</b></span></div><div class="el"><i style="width:${r1(f * 100)}%"></i></div></div>`; };
  return `<section class="timebar" aria-label="Time bar">
    <div class="chain" aria-label="Current Vimśottarī chain">${lvl('MD', md)}${lvl('AD', ad)}${lvl('PD', pd)}</div>
    <div class="tb-ribbon" data-mount="lifeRibbon" aria-label="Mahādaśās across the life"></div>
    <div class="tb-events" data-mount="changes24" aria-label="Daśā changes in the next 24 months"></div>
    <div class="cursor-pill" title="${esc(`Time cursor at ${APP.now.place}; it drives every view`)}"><span class="nowdot"></span><b>Now</b><span class="num">${fDate(NOW, NOW_OFF)} ${fTime(NOW, NOW_OFF)} ${zabbr(APP.now.zone)}</span><kbd>N</kbd></div>
    <div class="tb-nav"><button aria-label="Step back (shift ←)">${ico('arrowl', 's12')}</button><button aria-label="Step forward (shift →)">${ico('arrowr', 's12')}</button></div></section>`;
}
/* Now pin: the one form of "now" in a segmented timeline whose current segment is outlined (.cur-o, 1 px accent).
   A 2 px accent stem with a 7 × 3 px head, overhanging the lane by 3 px above and below, so it can never be read
   as an edge of that outline (1 px, exactly the lane height). x is the integer pixel boundary at the stem's centre,
   so the stem fills two whole device columns at 1× (four at 2×). Returns the path plus the boxes the audits use. */
const PIN = { stem: 2, head: 7, headH: 3, over: 3 };
function nowPin(x, yTop, yBot) {
  const t = yTop - PIN.over, b = yBot + PIN.over, hw = PIN.head / 2, sw = PIN.stem / 2;
  return {
    svg: `<path class="now-pin" d="M${x - hw} ${t}H${x + hw}L${x + sw} ${t + PIN.headH}V${b}H${x - sw}V${t + PIN.headH}Z"/>`,
    x0: x - sw, x1: x + sw, t, b,
    boxes: [[x - hw, t, x + hw, t + PIN.headH], [x - sw, t, x + sw, b]],
  };
}
/** A label the now pin's stem would cross keeps its place (labels mark segment starts and are never moved) and gets
    a knock-out chip in its segment's fill, drawn over the stem, so the stem visibly passes behind the label.
    rows: [[x, baseline, text, font, fontSize]]; returns the chip markup ('' when the stem misses) and per-row hits.
    Lane labels are keys, digits and hyphens: no descenders, so the ink box is cap height (.74 em) + 1 px. */
function pinChip(pin, rows, fillCls) {
  const ink = rows.map(([x, y, s, font, fs]) => [x - 1.5, y - fs * 0.74 - 1, x + tw(s, font) + 1.5, y + 1]);
  const hit = ink.map((bx) => pin.x1 + 1 > bx[0] && pin.x0 - 1 < bx[2]);
  const bs = ink.filter((_, k) => hit[k]); if (!bs.length) return { svg: '', hit };
  const u = [Math.min(...bs.map((q) => q[0])), Math.min(...bs.map((q) => q[1])), Math.max(...bs.map((q) => q[2])), Math.max(...bs.map((q) => q[3]))];
  return { svg: `<rect class="${fillCls} pin-ko" x="${r1(u[0])}" y="${r1(u[1])}" width="${r1(u[2] - u[0])}" height="${r1(u[3] - u[1])}"/>`, hit, box: u };
}
/* Time-bar strips share one vertical grid inside the 47 px content box (--h-timebar 48 − 1 px rule):
   caption baseline 10.5 (9 px, ink 4–10.5) · now-pin head 13–16 · ribbon band 16–30, birth line 14–33, now stem to 33
   · change labels baseline 21 · change markers on y 28 · axis labels baseline 43.5 (ink 36.6–43.5, 3.5 px above
   the status bar). */
const TB = { cap: 10.5, top: 16, h: 14, mid: 23, l0: 14, l1: 33, evLab: 21, ay: 28, lab: 43.5 };
function renderLifeRibbon(el, c) {
  const W = Math.floor(el.clientWidth - 24), H = el.clientHeight; const v = c.dashas.vimshottari; const off = OFF(c);
  const t0 = v.periods[0].startJdUt, t1 = v.periods[v.periods.length - 1].endJdUt; const X = (jd) => ((jd - t0) / (t1 - t0)) * W;
  const y0 = TB.top, h = TB.h; const uid = ++UID; const { md } = chainAt(c, NOW);
  const nxi = Math.round(X(NOW)); const pin = nowPin(nxi, y0, y0 + h);
  let g = `<defs><pattern id="pre-${uid}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" style="stroke:var(--hatch)"/></pattern></defs>`;
  g += `<text class="tick-t cap" x="0" y="${TB.cap}">Life · Mahādaśā</text>`;
  const room = (p) => X(p.endJdUt) - (p.startJdUt < v.jdBirthUt ? X(v.jdBirthUt) : X(p.startJdUt)) - 3.5;
  const fsz = [10, 9.5, 9, 8.5].find((f) => v.periods.every((p) => tw(p.key, `600 ${f}px Inter`) <= room(p))) || 8.5;
  let labs = '';
  v.periods.forEach((p, i) => {
    const a = X(p.startJdUt), b = X(p.endJdUt); const past = p.endJdUt <= NOW; const cur = p === md; const fill = i % 2 ? 'seg-b' : 'seg-a';
    g += `<rect class="${fill}" x="${r1(a)}" y="${y0}" width="${r1(b - a)}" height="${h}"/>`;
    if (p.startJdUt < v.jdBirthUt) g += `<rect x="${r1(a)}" y="${y0}" width="${r1(X(v.jdBirthUt) - a)}" height="${h}" style="fill:url(#pre-${uid})"/>`;
    g += `<line class="seg-o" x1="${Math.round(a) + 0.5}" x2="${Math.round(a) + 0.5}" y1="${y0}" y2="${y0 + h}"/>`;
    const tx = (p.startJdUt < v.jdBirthUt ? X(v.jdBirthUt) : a) + 2; const font = `600 ${fsz}px Inter`;
    if (tw(p.key, font) > room(p)) { window.__errors.push(`time bar: unlabeled MD ${p.key}`); return; }
    labs += pinChip(pin, [[tx, TB.mid + 3.5, p.key, font, fsz]], fill).svg;
    labs += `<text class="seg-t ${past ? 'past' : ''} ${cur ? 'cur' : ''}" x="${r1(tx)}" y="${TB.mid + 3.5}" style="font-size:${fsz}px"><title>${GR[p.key].iast} MD · ${fDate(p.startJdUt, off)} – ${fDate(p.endJdUt, off)}</title>${p.key}</text>`;
  });
  g += `<rect class="seg-o" x="0.5" y="${y0 + 0.5}" width="${W - 1}" height="${h - 1}" rx="1.5"/>`;
  g += `<rect class="cur-o" x="${Math.round(X(md.startJdUt)) + 0.5}" y="${y0 + 0.5}" width="${Math.round(X(md.endJdUt) - X(md.startJdUt)) - 1}" height="${h - 1}" rx="1.5"/>`;
  const bx = Math.round(X(v.jdBirthUt)) + 0.5;
  g += `<line class="birth" x1="${bx}" x2="${bx}" y1="${TB.l0}" y2="${TB.l1}"/>`;
  g += pin.svg + labs;
  const by = wall(v.jdBirthUt, off).y; g += `<text class="tick-t" x="${bx}" y="${TB.lab}" text-anchor="middle">${by}</text><text class="now-t" x="${nxi}" y="${TB.lab}" text-anchor="middle">${wall(NOW, off).y}</text>`;
  const ey = wall(t1, off).y; g += `<text class="tick-t" x="${W}" y="${TB.lab}" text-anchor="end">${ey}</text>`;
  el.innerHTML = `<svg class="tl" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
}
/* Change markers (time bar + Home activity lanes): one glyph per CLUSTER. Events whose diamonds would touch
   (centres closer than sᵢ + sⱼ + 2) merge; the cluster draws its highest-level diamond (MD > AD > PD, earliest
   wins a tie) and, when it holds more than one change, a hollow second diamond stacked 3 px behind-right (no
   vertical growth, so it never reaches a label row). Every member is listed in <title>. */
const MK_SIZE = { MD: 5, AD: 4.2, PD: 3 };
const LVL_RANK = { MD: 0, AD: 1, PD: 2 };
const STACK_DX = 3; // a cluster draws a second, hollow diamond 3 px behind-right: “several changes here”
function clusterMarks(events, X) {
  const out = []; const sz = (cl) => MK_SIZE[cl.top.lvl] + (cl.items.length > 1 ? STACK_DX : 0);
  for (const e of events) {
    let cl = { items: [e], top: e }; cl.x = X(e.jd); cl.s = sz(cl);
    while (out.length) { const p = out[out.length - 1]; if (cl.x - p.x >= p.s + cl.s + 2) break;
      out.pop(); const items = p.items.concat(cl.items); const top = items.reduce((a, b) => (LVL_RANK[b.lvl] < LVL_RANK[a.lvl] ? b : a));
      cl = { items, top }; cl.x = X(top.jd); cl.s = sz(cl); }
    out.push(cl);
  }
  return out;
}
function markGlyph(cl, cy, cls, title, gcls = '') {
  const x = cl.x, s = MK_SIZE[cl.top.lvl]; const d = (r) => `M${r1(x)} ${r1(cy - r)}L${r1(x + r)} ${r1(cy)}L${r1(x)} ${r1(cy + r)}L${r1(x - r)} ${r1(cy)}Z`;
  const back = (r) => `M${r1(x + STACK_DX)} ${r1(cy - r)}L${r1(x + STACK_DX + r)} ${r1(cy)}L${r1(x + STACK_DX)} ${r1(cy + r)}L${r1(x + STACK_DX - r)} ${r1(cy)}Z`;
  return `<g class="mkg ${gcls}"><title>${esc(title)}</title>${cl.items.length > 1 ? `<path class="mk-stack" d="${back(s)}"/>` : ''}<path class="${cls}" d="${d(s)}"/></g>`;
}
/** Marker audit: no two glyphs may touch (≥ 1 px between outlines). */
function auditMarks(list, where) { for (let i = 1; i < list.length; i++) if (list[i].x - list[i - 1].x < list[i - 1].s + list[i].s + 1) window.__errors.push(`${where}: markers touch at ${r1(list[i].x)}`); }
const clusterTitle = (cl, off) => cl.items.map((e) => `${e.lvl} ${e.path.join(' › ')} · ${fDate(e.jd, off)}`).join('\n');
function renderChanges24(el, c) {
  const W = Math.floor(el.clientWidth - 24), H = el.clientHeight; const off = OFF(c); const w0 = wall(NOW, off);
  const end = NOW + (Date.UTC(w0.y + 2, w0.m - 1, w0.d) - Date.UTC(w0.y, w0.m - 1, w0.d)) / 86400000;
  const X = (jd) => 9 + ((jd - NOW) / (end - NOW)) * (W - 15); const ev = changesBetween(c, NOW, end); const ay = TB.ay;
  let g = `<text class="tick-t cap" x="0" y="${TB.cap}">Next 24 months · changes</text>`;
  g += `<line class="axis" x1="0" x2="${W}" y1="${ay + 0.5}" y2="${ay + 0.5}"/>`;
  // month axis in ISO (yyyy-mm), the same grammar as the Daśā lanes; ticks cross the axis, labels sit on the bottom row
  for (let k = 6; k < 24; k += 6) { const t = Date.UTC(w0.y, w0.m - 1 + k, 1); const jd = 2440587.5 + t / 86400000 - off / 1440; const x = Math.round(X(jd)) + 0.5; const d = new Date(t);
    g += `<line class="tick" x1="${x}" x2="${x}" y1="${ay - 2}" y2="${ay + 3}"/><text class="tick-t" x="${x}" y="${TB.lab}" text-anchor="middle">${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}</text>`; }
  const cls = clusterMarks(ev, X); auditMarks(cls, 'time bar changes');
  // labels on their own row above the markers, centred on the glyph (clamped to the strip); MD and AD clusters
  // are always labelled, the next change too; a lower-priority label that would touch another (6 px) is dropped
  const placed = [];
  const order = cls.map((cl, i) => ({ cl, pri: cl.top.lvl === 'MD' ? 0 : cl.top.lvl === 'AD' ? 1 : i === 0 ? 2 : 3 })).filter((q) => q.pri < 3).sort((p, q) => p.pri - q.pri);
  let labs = '';
  for (const { cl, pri } of order) { const e = cl.top; const key = e.path[LVL_RANK[e.lvl]]; const lw = tw(`${key} ${e.lvl}`, '600 10px Inter');
    const l0 = Math.min(Math.max(0, cl.x - lw / 2), W - lw);
    if (placed.some((b) => l0 < b[1] + 6 && l0 + lw > b[0] - 6)) { if (pri < 2) window.__errors.push(`time bar: ${key} ${e.lvl} unlabeled`); continue; }
    placed.push([l0, l0 + lw]); labs += `<text class="ev-t" x="${r1(l0)}" y="${TB.evLab}"><tspan class="b">${key}</tspan> ${e.lvl}</text>`; }
  g += cls.map((cl) => markGlyph(cl, ay, `ev ${cl.top.lvl.toLowerCase()}`, clusterTitle(cl, off))).join('') + labs;
  g += `<path class="now-c" d="M0 ${ay - 4}l4 4-4 4z"/>`;
  el.innerHTML = `<svg class="tl" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
}
function statusbar(c) {
  const a = c || C1;
  // each item: optional icon + ONE inline run of text (flex gap only separates icon and text)
  return `<footer class="status" role="status">
    <span class="st"><span class="ok">${ico('lock', 's12')}</span><span>Vault encrypted · saved</span></span>
    <span class="st"><span>Profile <b>${sa(PROFILE)}</b></span></span>
    <span class="st"><span>${sa('Ayanāṃśa')} Lahiri <b class="num">${absDms(a.ayanamsa.trueDeg)}</b> true</span></span>
    <span class="st"><span>${a.settings.core.nodes.type === 'mean' ? 'Mean' : 'True'} nodes</span></span>
    <span class="st"><span>Whole-sign ${sa('rāśi')} · ${sa('Śrīpati')} ${sa('bhāva')}</span></span>
    <span class="st"><span>${sa('Daśā')} year <b class="num">${truncFixed(a.dashas.vimshottari.yearDays, 6)}</b> d sidereal</span></span>
    <span class="grow"></span>
    <span class="st" title="Every chart in the library was recomputed and compared at 09:02 today">${ico('check', 's12')}<span>Swiss Ephemeris ${num(a.meta.sweVersion)} · tzdb ${num(a.meta.tzdataVersion)} · verified</span></span></footer>`;
}

/* ---------------------------------------------------------------------------------------------
   Chart slot (chart card), legend, sr-only mirror
   --------------------------------------------------------------------------------------------- */
function captionOf(c, key) {
  const sc = J.chartTokens(c, key, null, null); const ll = sc.lagnaLord; const llH = houseOf(sc.pos[ll].sign, sc.lagnaSign); const moH = houseOf(sc.pos.Mo.sign, sc.lagnaSign);
  if (key === 'Chandra') return `Lagna = Moon <span class="lg">${SIGNS[sc.lagnaSign].abbr}</span><span class="sep">·</span>lord <b>${ll}</b> in ${llH}<span class="sep">·</span>Sun in ${houseOf(sc.pos.Su.sign, sc.lagnaSign)}`;
  return `Lagna <span class="lg num">${SIGNS[sc.pos.As.sign].abbr} ${dmIn(sc.pos.As.deg)}</span><span class="sep">·</span>lord <b>${ll}</b> in ${llH}<span class="sep">·</span>Moon in ${moH}`;
}
function srList(c, key) { return `<ol class="sr-only">${J.chartText(c, key).map((t) => `<li>${esc(t)}</li>`).join('')}</ol>`; }
function slotPanel(c, key, style, s, o = {}) {
  const vk = key === 'Chandra' ? 'D1' : key; const nm = key === 'Chandra' ? ['Candra lagna', 'चन्द्र लग्न', 'Moon as lagna'] : VARGA[vk];
  const scheme = key === 'Chandra' ? 'from Moon' : vk === 'D1' ? 'whole sign' : `${METHOD[c.vargas.charts[vk].method]} · ${nm[2]}`;
  // the method prefix is a separate span: the compact tier (< 1440) drops it (the Vargas view bar names the scheme)
  const schemeHtml = key === 'Chandra' || vk === 'D1' ? sa(scheme) : `<span class="m-pre">${sa(METHOD[c.vargas.charts[vk].method])} · </span>${sa(nm[2])}`;
  const name = `<span class="vname"><b>${key === 'Chandra' ? 'Mo' : vk}</b>&nbsp;${sa(nm[0])}${deva(nm[1])}</span>`;
  const r1row = o.chips
    ? `<div class="vchips" role="radiogroup" aria-label="Varga in slot ${o.idx + 1}">${o.chips.map((k) => `<button class="vchip" role="radio" aria-checked="${k === key}">${k}</button>`).join('')}<button class="vchip more" aria-label="All vargas">${ico('chevd', 's12')}</button></div><span class="grow"></span><span class="vname" title="${esc(`${nm[0]} ${nm[1]} · ${scheme}`)}">${sa(nm[0])}${deva(nm[1])}</span>`
    : `${name}<span class="grow"></span><span class="h-note" title="${esc(scheme)}">${schemeHtml}</span>`;
  const r2row = `<span class="cap">${captionOf(c, key)}</span>`;
  const job = chartJob(style, c, key, s, { focus: o.focus, dark: isDark(), kbdHouse: o.kbdHouse, pad: 1 }, 'var(--inset)');
  return `<section class="panel slot" aria-label="${esc(`Slot ${o.idx + 1}: ${nm[0]}`)}"><div class="slot-h"><div class="r1">${r1row}</div><div class="r2">${r2row}</div></div>
    <div class="chartwrap" data-mount="chart" data-chart="${job}"></div>${srList(c, key)}</section>`;
}
/* Measured chart edge. A chart is never scaled by CSS (its text would leave the size-class grid and blur): it is
   drawn at mount at s = min(ref, ⌊wrap − 2·inset − 2·pad⌋) and re-drawn when its wrap changes width, so a
   narrower window re-quantizes it into the next size class (§4.1) instead of squeezing it. ref is the edge the
   screen is designed around (324 in a workspace slot, 200 in a varga cell); inset is a CSS length. */
const CHART_JOBS = [];
function chartJob(style, c, key, ref, o, inset = '0px') { CHART_JOBS.push({ style, c, key, ref, o, inset }); return CHART_JOBS.length - 1; }
function mountChart(el) {
  // the inset probe is out of flow: as a flex item beside the previous drawing it would shrink and under-read the inset
  const j = CHART_JOBS[+el.dataset.chart]; const probe = document.createElement('div'); probe.style.cssText = `position:absolute;visibility:hidden;height:0;width:${j.inset}`; el.appendChild(probe);
  const inset = probe.getBoundingClientRect().width; probe.remove();
  const s = Math.min(j.ref, Math.floor(el.getBoundingClientRect().width - 2 * inset - 2 * (j.o.pad ?? 1))); // fractional box: never a ½ px over
  if (el.dataset.s === String(s)) return false;
  el.dataset.s = s; el.dataset.sc = J.sizeClass(s).k; el.innerHTML = J.chart(j.style, j.c, j.key, s, j.o); return true;
}
function legend(o = {}) {
  const sw = (inner, w = 18) => `<svg width="${w}" height="14" viewBox="0 0 ${w} 14" aria-hidden="true">${inner}</svg>`;
  const items = [
    [sw('<text class="lg-ab as" x="0" y="11">As</text>', 16), 'Lagna'],
    [sw('<text class="lg-ab" x="0" y="10">Mo</text><line class="lg-ll" x1="0" x2="16.5" y1="12.75" y2="12.75"/>', 17), 'lagna lord'],
    [sw('<text class="lg-ab" x="0" y="11">Ve</text><text class="lg-mk" x="14.5" y="6.5">C</text>', 21), '<b>R</b> retrograde · <b>C</b> combust'],
    [sw('<path class="lg-arw" d="M4 12V3M1.7 5.4 4 3l2.3 2.4"/><path class="lg-arw" d="M12 3v9M9.7 9.6 12 12l2.3-2.4"/>', 16), 'exalted · debilitated'],
    [sw('<rect class="lg-focus" x=".5" y="1.5" width="15" height="11" rx="2"/>', 16), `focus ${sa('bhāva')}`],
    ['<span class="lg-hatch" aria-hidden="true"></span>', `full ${sa('dṛṣṭi')} · D1, Candra`],
    [sw('<circle class="lg-ring" cx="7" cy="7" r="5.6"/><text class="lg-num" x="7" y="10" text-anchor="middle">4</text>', 14), 'Moon’s sign'],
    [sw('<text class="lg-ab" x="0" y="11">Ve</text><text class="lg-dg" x="16" y="11">5°</text>', 27), 'degrees truncated', 'deg'],
  ];
  // swatch + ONE inline text run per key: the flex gap separates only swatch and text
  // the degrees key carries .deg: a canvas whose charts are in a size class without degrees (S, XS) hides it
  return `<div class="legend" aria-label="Chart legend">${items.map(([s, t, k]) => `<span class="lk${k ? ` ${k}` : ''}">${s}<span>${t}</span></span>`).join('')}</div>`;
}

/* ---------------------------------------------------------------------------------------------
   Planet table (Practitioner / Research), sky strip, in-sign ruler
   --------------------------------------------------------------------------------------------- */
const arrowSvg = (dir) => `<svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true"><path d="${dir === 'up' ? 'M4 9V1.5M1.5 4 4 1.5 6.5 4' : 'M4 1v7.5M1.5 6 4 8.5 6.5 6'}" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function planetRuler(inSign, signStart, cls) {
  const W = 84, H = 12, X = (d) => 0.5 + (d / 30) * (W - 1); let g = `<line class="rl" x1="0" x2="${W}" y1="${H / 2 + 0.5}" y2="${H / 2 + 0.5}"/>`;
  for (let k = 0; k <= 9; k++) { const abs = signStart + k * (10 / 3); const isNak = Math.abs(abs / (40 / 3) - Math.round(abs / (40 / 3))) < 1e-9; const x = Math.round(X(k * (10 / 3))) + 0.5;
    g += isNak ? `<line class="rn" x1="${x}" x2="${x}" y1="2" y2="${H - 2}"/>` : `<line class="rp" x1="${x}" x2="${x}" y1="${H / 2 - 1.5}" y2="${H / 2 + 2.5}"/>`; }
  g += `<circle class="rm ${cls}" cx="${r1(X(inSign))}" cy="${H / 2 + 0.5}" r="2.6"/>`;
  return `<svg class="ruler" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
}
function stateTags(c, id) {
  if (id === 'As') return '';
  let t = '';
  if (isRetro(c, id)) t += '<span class="tag" title="Retrograde (vakrī)">R</span>';
  const cb = c.dignity.combustion[id];
  if (isCombust(c, id)) t += `<span class="tag" title="${esc(`Combust (asta): ${absDm(cb.distanceDeg)} from the Sun, orb ${cb.orbDeg}°`)}">C</span>`;
  const y = (c.dignity.yuddha || []).find((q) => q.a === id || q.b === id);
  if (y) { const other = y.a === id ? y.b : y.a; const won = y.winner === id;
    t += `<span class="tag" title="${esc(`Graha yuddha with ${GR[other].iast} (${absDm(y.separationDeg)} apart); ${GR[y.winner].iast} wins by northern latitude`)}">Yd<span class="sub">${won ? 'won' : 'lost'}</span></span>`; }
  if (c.vargas.vargottama.D9[id]) t += '<span class="tag" title="Vargottama (same sign in D1 and D9)">Vg</span>';
  return t;
}
/** Dignity in IAST (Svakṣetra, Sama, Adhiśatru…); the English gloss lives in title (DESIGN §2.2). */
function dignityCell(c, id) {
  if (id === 'As') return '<span class="t3">—</span>';
  const D = DIGNITY[c.dignity.dignity[id]]; if (!D) return '<span class="t3">—</span>';
  return `<span class="dig ${D[2]}" title="${esc(D[0])}">${D[2] === 'ex' ? arrowSvg('up') : D[2] === 'db' ? arrowSvg('down') : ''}${sa(D[1])}</span>`;
}
function planetTable(c, focusId, density = 'prac') {
  const res = density === 'res'; const d9 = c.vargas.charts.D9.positions;
  const row = (id) => {
    const isAs = id === 'As'; const b = isAs ? c.lagna : c.bodies[id]; const nk = b.nakshatra; const sg = SIGNS[b.sign]; const sel = focusId === id;
    const own = isAs ? '' : ownedSigns(id).map((s) => houseOf(s, c.lagna.sign)).sort((x, y) => x - y).join(', ');
    const kar = isAs ? '' : c.karakas.byPlanet[id] || '';
    const s9 = SIGNS[d9[id].sign];
    return `<tr class="${isAs ? 'lagna' : ''} ${sel ? 'sel' : ''} ${id === 'Ra' ? 'divider' : ''}" ${sel ? 'aria-selected="true"' : ''}>
      <td><span class="gab">${id}</span><span class="gname" title="${GR[id].en}">${sa(GR[id].iast)}</span></td>
      <td><b>${sg.abbr}</b> ${sa(sg.iast, 't3')}</td>
      <td class="r"><span class="num lon">${dms(b.lon, { pad: true })}</span></td>
      ${res ? `<td>${planetRuler(b.degInSign, b.sign * 30, isAs ? 'as' : sel ? 'sel' : '')}</td>` : ''}
      <td>${sa(NAK[nk.index].iast, sel ? 't1' : '')} <span class="num">${nk.pada}</span></td>
      <td>${nk.lord}</td><td class="r num">${c.houses.houseOf[id]}</td>
      <td>${dignityCell(c, id)}</td><td>${stateTags(c, id)}</td>
      <td>${kar ? `<span title="${esc(KARAKA[kar])}">${kar}</span>` : ''}</td>
      <td class="num owns">${own || (isAs ? '' : '<span class="t3">—</span>')}</td>
      <td><b>${s9.abbr}</b> ${sa(s9.iast, 't3')}</td>
      <td class="r mot">${isAs ? '<span class="t3">—</span>' : num(signed(b.speedLon, absDms))}</td></tr>`;
  };
  // widths include the 8 px outer padding of the first / last cell (the selection bar sits in it)
  const cols = res ? [104, 92, 86, 96, 128, 40, 44, 108, 92, 52, 52, 90, 0] : [120, 100, 90, 146, 38, 48, 112, 100, 52, 60, 100, 0];
  // compact tier (< 1440): Motion / day drops (the inspector's Motion row keeps it) and these widths apply; their sum
  // (Practitioner 912, Research 916) fits the 922 px table at 1280, fixed layout spreads any extra proportionally
  const colsC = res ? [92, 80, 78, 98, 128, 38, 46, 86, 84, 50, 46, 90, 0] : [112, 92, 86, 140, 38, 48, 100, 92, 52, 56, 96, 0];
  const heads = ['Graha', 'Rāśi', '<span class="r">Longitude</span>', ...(res ? ['0° · in sign · 30°'] : []), 'Nakṣatra · pada', 'Lord', 'Bhāva', 'Dignity', 'State', 'Kāraka', 'Owns', 'D9', 'Motion / day'];
  const thc = (h, i) => { const r = i === 2 || i === heads.length - 1 || h === 'Bhāva'; return `<th class="${r ? 'r' : ''}${i === heads.length - 1 ? ' mot' : ''}" scope="col">${h.replace(/<[^>]+>/g, '')}</th>`; };
  return `<table class="ptable ${res ? 'dense' : ''}" aria-label="Grahas"><colgroup>${cols.map((w, i) => (w ? `<col style="--w:${w}px;--wc:${colsC[i]}px">` : '<col class="mot">')).join('')}</colgroup>
    <thead><tr>${heads.map(thc).join('')}</tr></thead><tbody>${['As', ...PLANETS].map(row).join('')}</tbody></table>`;
}
/** Segment–rectangle intersection (Liang–Barsky): the line-versus-text audits of the lanes and the sky strip. */
function segHitsBox(x1, y1, x2, y2, b) {
  let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - b[0]], [dx, b[2] - x1], [-dy, y1 - b[1]], [dy, b[3] - y1]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; } else { const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } }
  return t0 < t1 - 1e-6;
}
/* Sky strip (Research): one vertical grid in the 45 px content box (.sky is 46 px with its 1 px bottom rule):
   sign labels baseline 9 (ink 2–9) · sign boundaries 3–31 · ecliptic 21.5 · a graha dot at 21.5 − latitude × 1.15,
   clamped to ±6 px (dots 15.5–27.5, ink ≤ 30.5) · leads drop to 30.5 then kink to 32 under the label centre
   · graha labels baseline 41 (ink 33.7–41; 4 px above the rule). Everything is audited against every text box. */
const SKY = { H: 45, sgn: 9, top: 3, bot: 31, yE: 21.5, k: 1.15, dyMax: 6, lead: 30.5, leadEnd: 32, lab: 41 };
function renderSky(el, c, focusId) {
  const W = el.clientWidth - 32, H = SKY.H; const X = (lon) => 0.5 + (lon / 360) * (W - 1); const yE = SKY.yE; let g = '';
  const lines = [], texts = [], dots = []; const L = (x1, y1, x2, y2, cls) => { lines.push([x1, y1, x2, y2, cls]); return `<line class="${cls}" x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}"/>`; };
  const T = (x, y, s, cls, font, fs) => { const w = tw(s, font); texts.push([x - w / 2, y - fs * 0.78, x + w / 2, y + fs * 0.24, s]); return `<text class="${cls}" x="${r1(x)}" y="${y}" text-anchor="middle">${s}</text>`; };
  const rel = focusId ? related(c, focusId) : null;
  if (focusId) { const n = c.bodies[focusId].nakshatra.index; const a = X((n * 40) / 3), b = X(((n + 1) * 40) / 3); g += `<rect class="nakband" x="${r1(a)}" y="12" width="${r1(b - a)}" height="${SKY.bot - 12}"/>`; }
  for (let s = 0; s <= 12; s++) { const a = Math.round(X(s * 30)) + 0.5; g += L(a, SKY.top, a, SKY.bot, 'sb');
    if (s < 12) g += T(X(s * 30 + 15), SKY.sgn, SIGNS[s].abbr, `sgn-t ${s === c.lagna.sign ? 'lg' : ''}`, `${s === c.lagna.sign ? 600 : 500} 9.5px Inter`, 9.5); }
  g += L(0, yE, W, yE, 'ecl');
  for (let n = 1; n < 27; n++) { if (n % 9 === 0) continue; const xx = Math.round(X((n * 40) / 3)) + 0.5; g += L(xx, yE - 2.5, xx, yE + 2.5, 'nb'); }
  const lx = Math.round(X(c.lagna.lon)) + 0.5; g += L(lx, 12, lx, SKY.bot, 'asl');
  const items = [{ id: 'As', lon: c.lagna.lon, lat: 0 }, ...PLANETS.map((id) => ({ id, lon: c.bodies[id].lon, lat: c.bodies[id].lat }))].map((it) => ({ ...it, x: X(it.lon), w: tw(it.id, '600 10px Inter') + 4 }));
  items.sort((a, b) => a.x - b.x); items.forEach((it) => (it.lx = it.x));
  for (let iter = 0; iter < 300; iter++) { let moved = false; for (let i = 1; i < items.length; i++) { const a = items[i - 1], b = items[i]; const need = (a.w + b.w) / 2 + 1; const d = b.lx - a.lx; if (d < need - 1e-6) { const sh = (need - d) / 2; a.lx -= sh; b.lx += sh; moved = true; } }
    for (const it of items) it.lx = Math.min(Math.max(it.lx, it.w / 2), W - it.w / 2); if (!moved) break; }
  let labs = '';
  for (const it of items) {
    const dy = Math.max(-SKY.dyMax, Math.min(SKY.dyMax, it.lat * SKY.k)); const y = yE - dy; const dim = rel && it.id !== 'As' && !rel.set.has(it.id);
    const r = it.id === 'Su' ? 3 : it.id === 'Mo' ? 2.7 : 2.1;
    if (it.id !== 'As') { const ys = Math.min(y + r + 1, SKY.lead);
      g += `<path class="lead" d="M${r1(it.x)} ${r1(ys)}V${SKY.lead}L${r1(it.lx)} ${SKY.leadEnd}"/>`; lines.push([it.x, ys, it.x, SKY.lead, 'lead'], [it.x, SKY.lead, it.lx, SKY.leadEnd, 'lead']);
      g += `<circle class="pt ${dim ? 'dim' : ''}" cx="${r1(it.x)}" cy="${r1(y)}" r="${r}"><title>${GR[it.id].en} ${it.lat >= 0 ? '+' : '−'}${truncFixed(Math.abs(it.lat), 2)}° latitude${Math.abs(it.lat * SKY.k) > SKY.dyMax ? ' (drawn at the strip edge)' : ''}</title></circle>`; dots.push([it.x - r, y - r, it.x + r, y + r, it.id]); }
    if (focusId === it.id) { g += `<circle class="sel-ring" cx="${r1(it.x)}" cy="${r1(y)}" r="5.5"/>`; dots.push([it.x - 6.1, y - 6.1, it.x + 6.1, y + 6.1, `${it.id} ring`]); }
    labs += T(it.lx, SKY.lab, it.id, `lab ${it.id === 'As' ? 'as' : dim ? 'dim' : ''}`, '600 10px Inter', 10);
  }
  g += labs;
  // audit (I6): no stroke crosses a label, the strip's bottom rule included; no dot touches a label; labels never overlap
  lines.push([0, H + 0.5, W, H + 0.5, 'border-bottom']);
  for (const ln of lines) for (const t of texts) if (segHitsBox(ln[0], ln[1], ln[2], ln[3], [t[0] - 0.5, t[1], t[2] + 0.5, t[3]])) window.__errors.push(`sky: ${ln[4]} crosses “${t[4]}”`);
  for (const d of dots) for (const t of texts) if (d[0] < t[2] && t[0] < d[2] && d[1] < t[3] && t[1] < d[3]) window.__errors.push(`sky: ${d[4]} dot touches “${t[4]}”`);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) { const a = texts[i], b = texts[j]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) window.__errors.push(`sky: labels overlap “${a[4]}” / “${b[4]}”`); }
  for (const t of texts) if (t[3] > H || t[1] < 0) window.__errors.push(`sky: “${t[4]}” leaves the strip`);
  if (el.clientHeight !== H) window.__errors.push(`sky: strip content is ${el.clientHeight} px, grid assumes ${H}`);
  window.__verify.sky = { lines: lines.length, texts: texts.length, dots: dots.length };
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sidereal ecliptic 0 to 360 degrees with each graha at its true longitude; height shows ecliptic latitude">${g}</svg>`;
}

/* ---------------------------------------------------------------------------------------------
   Inspectors: graha, bhāva (house), period
   --------------------------------------------------------------------------------------------- */
function insHead(kind) {
  return `<div class="ins-h"><span class="k">Focus</span><span class="v">${kind}</span><span class="grow"></span><button class="btn ghost" style="height:22px;padding:0 6px;font-size:11px">Clear<kbd>esc</kbd></button></div>`;
}
const relWord = (r) => (r ? J.REL[r] || r : '—');
function notesSection(c, anchorTxt, matches, noun = 'graha') {
  const list = APP.notes.filter(matches);
  if (!list.length) return `<div class="ins-sec"><h3>Notes<span class="grow"></span><span class="h-note">anchored to ${anchorTxt}</span></h3>
      <div class="empty">${ico('note', 's14')}<span>No notes on ${anchorTxt} yet. Press <kbd>;</kbd> to write one; it stays attached to this ${noun} in every view.</span></div></div>`;
  return `<div class="ins-sec"><h3>Notes<span class="grow"></span><span class="h-note">${list.length} · <kbd>;</kbd> add</span></h3>${list.map((n) => `<div class="note-card">${esc(n.text)}<div class="meta">${ico('link', 's12')}<span>${n.anchor.path ? n.anchor.path.join(' › ') : ''}</span><span class="sep">·</span><span class="num">${n.created}</span><span class="sep">·</span><span>${n.visibility}</span></div></div>`).join('')}</div>`;
}
/** An exact grid boundary from integer arc-seconds (sign 108000″, nakṣatra 48000″, pāda / navāṃśa 12000″, any division
    that is a whole number of arc-seconds), never a split float: k·40/3 truncates one unit low (226°39′ for Jyeṣṭhā's
    226°40′; 6 of the 27 nakṣatra starts, 32 of the 108 pāda starts). Engine longitudes keep the truncation rule (dm,
    dms). o.sec: true always prints seconds, false never; by default only when they are not zero. o.inSign: within its
    sign (with o.end a sign's own end prints 30°00′). Shared by the instrument kit (K.fmt) and its audit. */
function boundDms(sec, o = {}) {
  if (!Number.isInteger(sec) || sec < 0) throw new Error(`boundDms: ${sec} is not a whole number of arc-seconds ≥ 0 (a grid boundary is exact)`);
  let x = sec; if (o.inSign) { x = sec % 108000; if (x === 0 && o.end && sec > 0) x = 108000; }
  const s = x % 60; if (o.sec === false && s) throw new Error(`boundDms: ${sec}″ is not whole arc-minutes`);
  return `${Math.floor(x / 3600)}${DEG}${p2(Math.floor((x % 3600) / 60))}${PR}${o.sec === true || (o.sec !== false && s) ? `${p2(s)}${DPR}` : ''}`;
}
function inspectorGraha(c, id) {
  const b = c.bodies[id]; const nk = b.nakshatra; const N = NAK[nk.index]; const off = OFF(c); const v = c.dashas.vimshottari;
  const cb = c.dignity.combustion[id]; const kar = c.karakas.byPlanet[id]; const dg = DIGNITY[c.dignity.dignity[id]]; const house = c.houses.houseOf[id];
  const nakStart = (nk.index * 40) / 3; const elapsed = b.lon - nakStart; const rel = related(c, id); const ph = moonPhase(c);
  const own = ownedSigns(id); const mdOf = v.periods.filter((p) => p.key === id && p.endJdUt > v.jdBirthUt);
  const hero = id === 'Mo' ? moonDisc(c, 56, { glow: true }) : sunDial(c, id, 56);
  const heroSub = id === 'Mo' ? `${ph.waxing ? 'Waxing' : 'Waning'} · ${num(truncFixed(ph.k * 100, 1) + '%')} lit at birth` : `${num(absDm(cb.distanceDeg))} from the Sun · orb ${num(cb.orbDeg + '°')}`;
  // nakshatra ruler
  const RW = 256, rx0 = 0.5, rx1 = RW - 0.5; const RX = (f) => rx0 + f * (rx1 - rx0);
  let rg = `<rect class="pr-band" x="${rx0}" y="14.5" width="${rx1 - rx0}" height="12" rx="2"/>`;
  for (let p = 1; p < 4; p++) { const x = Math.round(RX(p / 4)) + 0.5; rg += `<line class="pr-div" x1="${x}" x2="${x}" y1="15" y2="26"/>`; }
  const pi = nk.pada - 1; rg += `<rect class="pr-on" x="${r1(RX(pi / 4) + 1)}" y="15.5" width="${r1(RX(0.25) - rx0 - 2)}" height="10" rx="1.5"/>`;
  // markers run unbroken through the ruler; a pada label that a marker would pierce moves to the half of its
  // segment the marker leaves free (centre → left half → right half), clearing every marker by ≥ 3 px
  const fx = RX(nk.fraction); const marks = [fx]; const lfx = c.lagna.nakshatra.index === nk.index ? RX(c.lagna.nakshatra.fraction) : null; if (lfx !== null) marks.push(lfx);
  for (let p = 0; p < 4; p++) { const lab = `pada ${p + 1}`; const lw = tw(lab, '500 9px Inter'); const a = RX(p / 4) + 1, b = RX((p + 1) / 4) - 1;
    const cx = [(a + b) / 2, a + 3 + lw / 2, b - 3 - lw / 2].find((x) => marks.every((m) => Math.abs(m - x) >= lw / 2 + 3)) ?? (a + b) / 2;
    if (marks.some((m) => Math.abs(m - cx) < lw / 2 + 3)) window.__errors.push(`pada ruler: marker crosses “${lab}”`);
    rg += `<text class="pr-t${p === pi ? ' on' : ''}" x="${r1(cx)}" y="23.5" text-anchor="middle">${lab}</text>`; }
  rg += `<line class="pr-m" x1="${r1(fx)}" x2="${r1(fx)}" y1="8" y2="31"/><circle class="pr-dot" cx="${r1(fx)}" cy="7" r="2.4"/><text class="pr-g" x="${r1(fx - 5)}" y="10" text-anchor="end">${id}</text>`;
  if (lfx !== null) rg += `<line class="pr-m as" x1="${r1(lfx)}" x2="${r1(lfx)}" y1="11" y2="31"/><text class="pr-g as" x="${r1(lfx + 5)}" y="10">As</text>`;
  rg += `<text class="pr-ax" x="0" y="42">${boundDms(nk.index * 48000)}</text><text class="pr-ax" x="${RW}" y="42" text-anchor="end">${boundDms((nk.index + 1) * 48000)}</text>`;
  const ruler = `<svg width="${RW}" height="45" viewBox="0 0 ${RW} 45" role="img" aria-label="${esc(N.iast)}: four padas; ${GR[id].en} in pada ${nk.pada}">${rg}</svg>`;
  const bal = (1 - v.elapsedAtBirth) * VIM_YEARS[nk.lord]; const firstMd = v.periods[0];
  const partial = rel.partialBy;
  const frac = (g) => ({ 0.25: '¼', 0.5: '½', 0.75: '¾' }[g] || g);
  const yd = (c.dignity.yuddha || []).find((q) => q.a === id || q.b === id);
  return `<aside class="inspector" aria-label="Inspector">${insHead('Graha')}<div class="ins-body">
    <div class="ins-sec"><div class="hero">${hero}<div><div class="nm">${sa(GR[id].iast)}${deva(GR[id].deva)}<span class="en">${GR[id].en}</span></div>
      <div class="pos"><span class="sg">${SIGNS[b.sign].abbr}</span>${dms(b.lon)}</div>
      <div class="pos-sub">${heroSub}</div></div></div></div>
    <div class="ins-sec"><dl class="kv">
      <dt>Bhāva</dt><dd>${num(house)}<span class="t3">${sa(SIGNS[b.sign].iast)} · lord ${SIGN_LORD[b.sign]}</span></dd>
      <dt>Nakṣatra</dt><dd>${sa(N.iast)} ${num(nk.pada)}${deva(N.deva)}<span class="t3">· lord ${nk.lord}</span></dd>
      <dt>Dignity</dt><dd>${dg ? sa(dg[1]) : '—'}${dg && dg[0] !== dg[1] ? `<span class="t3">${esc(dg[0].toLowerCase())}</span>` : ''}</dd>
      <dt>Kāraka</dt><dd>${kar || '—'}${kar ? `<span class="t3">${sa(KARAKA[kar])}</span>` : ''}</dd>
      <dt>Motion</dt><dd>${num(signed(b.speedLon, absDms))}<span class="t3">per day${b.retrograde ? ' · retrograde' : ''}</span></dd>
      <dt>Latitude</dt><dd>${num(signed(b.lat, absDms))}<span class="t3">${b.lat >= 0 ? 'north' : 'south'} of ecliptic</span></dd>
      <dt>From Sun</dt><dd>${num(absDms(cb.distanceDeg))}<span class="t3">${cb.combust ? `combust · orb ${cb.orbDeg}°` : `clear of ${cb.orbDeg}° orb`}</span></dd>
      ${yd ? `<dt>Yuddha</dt><dd>with ${yd.a === id ? yd.b : yd.a}<span class="t3">${yd.winner === id ? 'won' : 'lost'} · ${absDm(yd.separationDeg)} apart · northern latitude</span></dd>` : ''}
      <dt>Avasthā</dt><dd>${sa(BALADI[c.avasthas.baladi[id]] || '—')}<span class="t3">${sa(JAGRAT[c.avasthas.jagradadi[id]] || '—')} · Tārā ${sa(TARA[c.tara[id].name] || c.tara[id].name)}</span></dd></dl></div>
    <div class="ins-sec"><h3>Related<span class="grow"></span><span class="h-note">lit in every slot</span></h3><div class="related">
      <span class="rchip"><span class="sw wash"></span>Bhāva ${house}</span>
      ${rel.aspectsSigns.map((s) => `<span class="rchip"><span class="sw hatch"></span>Aspects ${houseOf(s, c.lagna.sign)}<span class="k">${SIGNS[s].abbr}</span></span>`).join('')}
      <span class="rchip"><span class="k">Star lord</span>${nk.lord}</span>
      <span class="rchip"><span class="k">Dispositor</span>${SIGN_LORD[b.sign]}${SIGN_LORD[b.sign] === id ? '<span class="k">self</span>' : ''}</span>
      ${own.map((s) => `<span class="rchip"><span class="k">Owns</span>${houseOf(s, c.lagna.sign)}<span class="k">${SIGNS[s].abbr}</span></span>`).join('')}
      ${mdOf.slice(0, 1).map((p) => `<span class="rchip"><span class="k">MD</span>${num(`${wall(p.startJdUt, off).y}–${wall(p.endJdUt, off).y}`)}</span>`).join('')}</div>
      <div class="rel-note">${rel.aspectedBy.length ? `Full ${sa('dṛṣṭi')} from <b>${rel.aspectedBy.join(', ')}</b>. ` : `No full ${sa('dṛṣṭi')} falls on ${SIGNS[b.sign].abbr}. `}${partial.length ? `Partial: <b>${partial.map((p) => `${p.from} ${frac(p.grade)}`).join(' · ')}</b> — partial, not drawn.` : ''}</div></div>
    <div class="ins-sec"><h3><span>Why ${sa(N.iast)} ${nk.pada}?</span><span class="grow"></span><span class="h-note">derivation</span></h3><div class="why">
      <div class="why-step"><span class="n">1</span><div><div class="q">Sidereal = tropical − Lahiri ${sa('ayanāṃśa')}</div><div class="eq">${absDms(b.tropicalLon)}<span class="op">−</span>${absDms(c.ayanamsa.trueDeg)}<span class="op">=</span><span class="res">${absDms(b.lon)}</span></div></div></div>
      <div class="why-step"><span class="n">2</span><div><div class="q">${sa('Nakṣatra')} № ${nk.index + 1} spans ${boundDms(nk.index * 48000)}–${boundDms((nk.index + 1) * 48000)}; each pada is 3°20′</div><div class="eq">${absDms(elapsed)}<span class="op">÷</span>13°20′<span class="op">=</span><span class="res">${truncFixed(nk.fraction * 100, 1)}%</span><span class="op">→</span><span class="res">pada ${nk.pada}</span></div>${ruler}</div></div>
      ${id === 'Mo' ? `<div class="why-step"><span class="n">3</span><div><div class="q">Seeds ${sa('Vimśottarī')}: ${sa(N.iast)} → <b>${nk.lord}</b>, ${VIM_YEARS[nk.lord]} years</div><div class="eq">(1<span class="op">−</span>${truncFixed(v.elapsedAtBirth, 4)})<span class="op">×</span>${VIM_YEARS[nk.lord]} y<span class="op">=</span><span class="res">${fDur(bal * v.yearDays, v.yearDays)}</span></div><div class="eq"><span class="t3">balance; ${firstMd.key} MD ends</span> ${fDate(firstMd.endJdUt, off)}</div></div></div>` : ''}
    </div></div>
    ${notesSection(c, GR[id].iast, (n) => n.anchor.kind === 'graha' && n.anchor.id === id)}
  </div></aside>`;
}
const BHAVA_NAME = [null, 'Tanu', 'Dhana', 'Sahaja', 'Sukha', 'Putra', 'Ari', 'Kalatra', 'Āyu', 'Dharma', 'Karma', 'Lābha', 'Vyaya'];
function inspectorHouse(c, h) {
  const R = relatedHouse(c, h); const sg = SIGNS[R.sign]; const lb = c.bodies[R.lord]; const bh = c.houses.bhava;
  const frac = (g) => ({ 0.25: '¼', 0.5: '½', 0.75: '¾' }[g] || g);
  const sav = c.ashtakavarga.sav[R.sign]; const savAvg = c.ashtakavarga.sav.reduce((a, x) => a + x, 0) / 12;
  const zd = (lon) => `${SIGNS[Math.trunc(J.norm360(lon) / 30)].abbr} ${dm(lon)}`;
  const chalitOcc = Object.entries(c.houses.chalit.bhavaOf).filter(([k, v]) => v === h && k !== 'As').map(([k]) => k);
  return `<aside class="inspector" aria-label="Inspector">${insHead('Bhāva')}<div class="ins-body">
    <div class="ins-sec"><div class="hero"><div class="hnum" aria-hidden="true">${h}</div>
      <div><div class="nm"><span lang="sa-Latn">${BHAVA_NAME[h]} bhāva</span><span class="en">house ${h}</span></div>
      <div class="pos"><span class="sg">${sg.abbr}</span>${sa(sg.iast)}${deva(sg.deva)}</div>
      <div class="pos-sub">madhya ${num(zd(bh.madhyas[h - 1]))} · ${sa('Śrīpati')}</div></div></div></div>
    <div class="ins-sec"><dl class="kv">
      <dt>Lord</dt><dd><b>${R.lord}</b> in ${num(c.houses.houseOf[R.lord])}<span class="t3">${SIGNS[lb.sign].abbr} ${num(dmIn(lb.degInSign))}${isCombust(c, R.lord) ? ' · combust' : ''}</span></dd>
      <dt>Occupants</dt><dd>${R.occ.length ? R.occ.map((id) => `<b>${id}</b>${isRetro(c, id) ? '<sup class="mk-r">R</sup>' : ''} <span class="num t3">${dmIn(c.bodies[id].degInSign)}</span>`).join(', ') : '<span class="t3 solo">none</span>'}</dd>
      <dt>Full ${sa('dṛṣṭi')}</dt><dd>${R.full.length ? R.full.join(', ') : '<span class="t3 solo">none</span>'}</dd>
      <dt>Partial</dt><dd>${R.partial.length ? R.partial.map((p) => `<span class="nw">${p.from} ${frac(p.grade)}</span>`).join(' · ') : '—'}<span class="t3 nw">not drawn</span></dd>
      <dt>Sarvāṣṭaka</dt><dd>${num(sav)} bindus<span class="t3">mean ${truncFixed(savAvg, 1)}</span></dd>
      <dt>Span</dt><dd>${num(zd(bh.sandhis[h - 1]))} – ${num(zd(bh.sandhis[h % 12]))}</dd>
      <dt>Chalit</dt><dd>${chalitOcc.length ? chalitOcc.join(', ') : '—'}<span class="t3">${chalitOcc.join() === R.occ.join() ? 'same as rāśi' : 'differs from rāśi'}</span></dd></dl></div>
    <div class="ins-sec"><h3>Related<span class="grow"></span><span class="h-note">lit in D1</span></h3><div class="related">
      <span class="rchip"><span class="sw wash"></span>Bhāva ${h}<span class="k">${sg.abbr}</span></span>
      <span class="rchip"><span class="k">Lord</span>${R.lord}<span class="k">in ${c.houses.houseOf[R.lord]}</span></span>
      ${R.occ.map((id) => `<span class="rchip"><span class="k">In</span>${id}</span>`).join('')}</div>
      <div class="rel-note">In D9 and D10 the ${ord(h)} is counted from each chart's own lagna. ${R.full.length ? '' : `No graha casts a full ${sa('dṛṣṭi')} on ${sg.abbr}; `}partial aspects are listed, not drawn.</div></div>
    <div class="ins-sec"><h3>Keyboard<span class="grow"></span></h3><div class="rel-note" style="margin-top:0">This chart holds one Tab stop. <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move between bhāvas, <kbd>Enter</kbd> focuses, <kbd>esc</kbd> clears. Screen readers hear “House ${h}, ${sg.iast}, lord ${GR[R.lord].en} in house ${c.houses.houseOf[R.lord]}…”.</div></div>
    ${notesSection(c, `bhāva ${h}`, (n) => n.anchor.kind === 'house' && n.anchor.h === h, 'bhāva')}
  </div></aside>`;
}

Object.assign(J, { boundDms, r1, segHitsBox, SKY, ico, isDark, zabbr, countdown, cdSpan, leftCal, moonDisc, MIN_SLIVER, sunDial, toolbar, chartHeader, seg, timebar, nowPin, pinChip, PIN, renderLifeRibbon, renderChanges24, statusbar, TB, MK_SIZE, LVL_RANK, clusterMarks, markGlyph, auditMarks, clusterTitle,
  captionOf, srList, slotPanel, chartJob, mountChart, legend, planetTable, renderSky, planetRuler, stateTags, dignityCell, insHead, notesSection, inspectorGraha, inspectorHouse, birthFacts, BHAVA_NAME, arrowSvg, relWord });
})();
