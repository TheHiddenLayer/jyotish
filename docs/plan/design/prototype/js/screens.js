/* =============================================================================================
   JYOTISH · FINAL — screens.js
   Screen composers (Home, Workspace N/S/E, Daśā explorer, Intake, Palette, Vargas) + mount-time
   renderers that need measured widths, + main(). Ports to src/renderer/views/*.tsx.
   ============================================================================================= */
(function () {
'use strict';
const J = window.J;
const { GR, PLANETS, SIGNS, NAK, VIM_YEARS, SIGN_LORD, DIGNITY, VARA, VARGA, SHODASHA, METHOD, YOGA, YOGA_DEVA, MASA, RITU, WEEKDAY, WD3, MONTH, MON3, EXALT_SIGN, DEBIL_SIGN,
  esc, sa, deva, num, kbds, p2, dms, dm, dmIn, absDms, absDm, truncFixed, coord, coordShort, wall, ymd, fDate, fTime, fDT, fProse, fOffset, fPanTime, fDur, durYmd, calDiff, fCal, civilDays, fHM,
  OFF, houseOf, vargaPos, childrenOf, chainAt, changesAfter, changesBetween, relPos, POS_NAME, ord, moonPhase, birthDay, karanaName, tithiName, sameAsD1, tw,
  r1, ico, isDark, zabbr, countdown, cdSpan, leftCal, moonDisc, toolbar, chartHeader, seg, timebar, statusbar, slotPanel, legend, planetTable, inspectorGraha, inspectorHouse,
  insHead, notesSection, birthFacts, stateTags, clusterMarks, markGlyph, auditMarks, clusterTitle, LVL_RANK } = J;
const APP = J.APP, NOW = J.NOW, C1 = J.C1, C2 = J.C2, PT = J.PT;
const NOW_OFF = APP.now.offsetMinutes;
let UID = 1000;
const LADDER = []; // Daśā-lane labels that stepped down the ladder to key-only (reported in __verify.lanes.keyOnly)
const pathHtml = (path) => path.map((k, i) => (i === path.length - 1 ? `<b>${k}</b>` : `<span class="t3">${k}</span>`)).join('<span class="pth">›</span>');
const LVL_NAME = { MD: 'Mahādaśā', AD: 'Antardaśā', PD: 'Pratyantardaśā' };

/* ---------------------------------------------------------------------------------------------
   Workspace (02 North, 03 South · Research, 07 East)
   --------------------------------------------------------------------------------------------- */
function workspace(style, o = {}) {
  const c = C1; const keys = o.keys || ['D1', 'Chandra', 'D9']; const density = o.density || 'prac';
  const focus = o.focus || { kind: 'graha', id: 'Mo' }; const focusId = focus.kind === 'graha' ? focus.id : null;
  const chips = o.chips ? ['D1', 'D9', 'D10', 'D7', 'D60'] : null;
  const ins = focus.kind === 'house' ? inspectorHouse(c, focus.h) : inspectorGraha(c, focus.id);
  return `<div class="app">${toolbar('c1')}${chartHeader(c, 'Overview', { kind: 'overview', style, density })}
    <div class="main"><main class="canvas${density === 'res' ? ' dense' : ''}" aria-label="Charts" style="--inset:17px">
      <div class="slots">${keys.map((k, i) => slotPanel(c, k, style, 324, { focus, idx: i, chips, kbdHouse: i === 0 ? o.kbdHouse : undefined })).join('')}</div>
      ${density === 'res' ? '' : legend()}
      <section class="panel lower" aria-label="Grahas">${density === 'res' ? '<div class="sky" data-mount="sky"></div>' : ''}${planetTable(c, focusId, density)}</section>
    </main>${ins}</div>${timebar(c)}${statusbar(c)}${o.overlay || ''}</div>`;
}

/* ---------------------------------------------------------------------------------------------
   Home (01): library, prep brief, activity lanes, recent activity, Today
   --------------------------------------------------------------------------------------------- */
function libraryRow(c, id, sel) {
  const dt = c.input.dateTime; const off = OFF(c); const { md, ad, pd } = chainAt(c, NOW); const F = birthFacts(c);
  const frac = (NOW - ad.startJdUt) / (ad.endJdUt - ad.startJdUt); const conf = APP.library.timeConfidence[id]; const tags = Object.entries(APP.library.tags).filter(([, v]) => v.includes(id)).map(([k]) => k);
  const mo = c.bodies.Mo; const ph = moonPhase(c);
  return `<div class="lrow" role="row" aria-selected="${sel}" tabindex="${sel ? 0 : -1}">
    <span title="Moon at birth: ${ph.waxing ? 'waxing' : 'waning'}, ${truncFixed(ph.k * 100, 1)}% lit">${moonDisc(c, 28)}</span>
    <div class="who"><b>${esc(c.input.name)}</b><span>${esc(c.input.place.name)}, ${esc(c.input.place.admin1)}${tags.length ? `<span class="sep">·</span>${tags.join(', ')}` : ''}</span></div>
    <div class="two"><span class="num">${ymd({ y: dt.year, m: dt.month, d: dt.day })} ${p2(dt.hour)}:${p2(dt.minute)}</span><span class="t3">${WD3[F.w.wd]} · ${num(fOffset(off))}${conf !== 'exact' ? ` · <span class="conf-c" title="Birth-time uncertainty">${conf}</span>` : ''}</span></div>
    <div class="two lm"><span><b class="lg">${SIGNS[c.lagna.sign].abbr}</b> ${sa(SIGNS[c.lagna.sign].iast)} lagna</span><span class="t3">Moon ${sa(NAK[mo.nakshatra.index].iast)} ${mo.nakshatra.pada}</span></div>
    <div class="das"><div class="dline"><span class="dpath"><b>${md.key}</b><span class="pth">›</span><b>${ad.key}</b><span class="pth">›</span><span class="t3">${pd.key}</span></span><span class="t3">AD to <span class="num">${fDate(ad.endJdUt, off)}</span></span></div><div class="mbar"><i style="width:${r1(frac * 100)}%"></i></div></div></div>`;
}
function prepBrief(c) {
  const off = OFF(c); const { md, ad, pd } = chainAt(c, NOW); const P = c.panchanga; const bd = birthDay(c);
  const line = (k, p) => { const f = (NOW - p.startJdUt) / (p.endJdUt - p.startJdUt);
    return `<div class="bline"><span class="tag">${k}</span><b>${p.key}</b><span class="num t1">${fDate(p.endJdUt, off)}</span><span class="num t3" title="${esc(countdown(p.endJdUt).title)}">${leftCal(p.endJdUt, off)} left</span><div class="el mbar" style="margin-top:0"><i style="width:${r1(f * 100)}%"></i></div></div>`; };
  const nx = changesAfter(c, NOW, 8).filter((e, i, a) => i === 0 || e.lvl !== 'PD').slice(0, 2);
  const tN = tithiName(P.tithi.index); const kN = karanaName(P.karana.index);
  const meanN = c.settings.core.nodes.type === 'mean';
  const comb = PLANETS.filter((id) => J.isCombust(c, id)); const retro = PLANETS.filter((id) => J.isRetro(c, id)); const y = (c.dignity.yuddha || [])[0];
  const strong = PLANETS.filter((id) => ['exalted', 'moolatrikona', 'own', 'debilitated'].includes(c.dignity.dignity[id]));
  const ak = Object.keys(c.karakas.byPlanet).find((id) => c.karakas.byPlanet[id] === 'AK');
  const states = [comb.length && `<span class="tag" title="Combust">C</span>${comb.join(', ')}`, retro.length && `<span class="tag" title="Retrograde">R</span>${retro.join(', ')}`,
    y && `<span class="tag" title="Graha yuddha">Yd</span>${y.winner} won over ${y.a === y.winner ? y.b : y.a}`, ...strong.map((id) => { const D = DIGNITY[c.dignity.dignity[id]]; return `<span>${id} <span class="t2" title="${esc(D[0])}">${sa(D[1])}</span></span>`; }), ak && `<span class="tag" title="Ātmakāraka">AK</span>${ak}`].filter(Boolean);
  return `<section class="brief" aria-label="Prep brief"><div class="bchart">${J.chart('north', c, 'D1', 196, { pad: 1, dark: isDark(), tabStop: false, a11y: false, label: `${c.input.name}, D1 Rāśi, North Indian` })}
      <div class="bcap">Lagna <span class="lg num">${SIGNS[c.lagna.sign].abbr} ${dmIn(c.lagna.degInSign)}</span><span class="sep">·</span>Moon <b class="num">${SIGNS[c.bodies.Mo.sign].abbr} ${dmIn(c.bodies.Mo.degInSign)}</b><br>Sun <b class="num">${SIGNS[c.bodies.Su.sign].abbr} ${dmIn(c.bodies.Su.degInSign)}</b><span class="sep">·</span>D1 ${sa('Rāśi')}, North</div></div>
    <div class="bbody"><div class="bhead"><h3>Prep brief · ${esc(c.input.name)}</h3><span class="t3" style="font-size:11px">for today’s session</span><span class="grow"></span><button class="btn outline" style="height:24px;font-size:12px">Open chart<kbd>↵</kbd></button></div>
      <div class="bsec"><div class="eyebrow">${sa('Vimśottarī')} now · ends</div>${line('MD', md)}${line('AD', ad)}${line('PD', pd)}
        <div class="eyebrow" style="margin:8px 0 2px">Next changes</div>
        ${nx.map((e) => `<div class="bline" style="height:20px"><span class="tag">${e.lvl}</span><b>${e.path[e.lvl === 'MD' ? 0 : e.lvl === 'AD' ? 1 : 2]}</b><span class="num t1">${fDate(e.jd, off)}</span>${cdSpan(e.jd, 't3')}</div>`).join('')}</div>
      <div class="bsec"><div class="eyebrow">Birth ${sa('pañcāṅga')}</div><dl class="kv2">
        <dt>Vāra</dt><dd>${sa(VARA[P.vara.index][0])}${bd.differs ? ' <span class="t3">· before sunrise</span>' : ''}</dd>
        <dt>Tithi</dt><dd>${sa(`${P.tithi.paksha === 'krishna' ? 'Kṛṣṇa' : 'Śukla'} ${tN[0]}`)}</dd>
        <dt>Nakṣatra</dt><dd>${sa(NAK[P.nakshatra.index].iast)} ${P.nakshatra.pada} <span class="t3">· lord ${P.nakshatra.lord}</span></dd>
        <dt>Yoga</dt><dd>${sa(YOGA[P.yoga.index])}</dd>
        <dt>Karaṇa</dt><dd>${sa(kN[0])}</dd></dl></div>
      <div class="bsec" style="grid-column:1/-1"><div class="eyebrow">States</div><div class="states">${states.map((x) => `<span class="st-i">${x}</span>`).join('')}</div></div>
    </div></section>`;
}
/** Library sidebar item. The label is its own span (.sb-t) so the compact tier's icon rail can hide it visually while
    it stays the button's accessible name; the count and shortcut go into the title. rail: an item only the rail shows
    (the Tags group collapses to one Tags button there). */
function sbItem(icon, label, count, o = {}) {
  const title = o.title || `${label}${count != null ? ` · ${count}` : ''}${o.keys ? ` (${o.keys.join('')})` : ''}`;
  return `<button class="sb-item${o.rail ? ' sb-rail' : ''}"${o.cur ? ' aria-current="true"' : ''} title="${esc(title)}"${o.keys ? ` aria-keyshortcuts="Meta+Shift+${o.keys.at(-1)}"` : ''}>${ico(icon, 's14')}<span class="sb-t">${esc(label)}</span><span class="grow"></span>${count != null ? `<span class="count">${count}</span>` : ''}${o.keys ? kbds(...o.keys) : ''}</button>`;
}
function homeScreen(o = {}) {
  const ev = [C1, C2].flatMap((c) => changesAfter(c, NOW, 4).map((e) => ({ ...e, c }))).filter((e) => e.jd <= NOW + 180).sort((a, b) => a.jd - b.jd).slice(0, 3);
  const actIco = { open: 'eye', verify: 'shield', note: 'note', copy: 'copy' };
  return `<div class="app home">${toolbar('home')}
    <div class="homegrid">
      <nav class="sidebar" aria-label="Library">
        <div class="sb-group">${sbItem('books', 'All charts', 2, { cur: true })}${sbItem('clock', 'Recent', 2)}${sbItem('pin', 'Pinned', 0)}${sbItem('note', 'With notes', 1)}</div>
        <div class="sb-group sb-tags"><div class="eyebrow">Tags</div>${Object.entries(APP.library.tags).map(([k, v]) => sbItem('tag', k, v.length)).join('')}
          ${sbItem('tag', 'Tags', null, { rail: true, title: `Tags: ${Object.entries(APP.library.tags).map(([k, v]) => `${k} ${v.length}`).join(' · ')}` })}</div>
        <div class="sb-group"><div class="eyebrow">Sky</div>${sbItem('compass', 'Sky now', null, { keys: ['⌘', '⇧', 'N'] })}</div>
        <div class="sb-group sb-end">${sbItem('trash', 'Trash', 0)}</div>
        <div class="sb-foot"><div class="eyebrow" style="margin-bottom:4px">Home place</div><b>${esc(PT.place.name)}</b>, ${esc(PT.place.admin1)}<br><span class="num t3">${coordShort(PT.place.lat, PT.place.lon)} · ${PT.place.elevation} m</span></div>
      </nav>
      <main class="library" aria-label="Library">
        <div class="lib-top"><div class="ttl"><h2>Library</h2><span class="count">2 charts</span></div><span class="grow"></span><button class="btn ghost">${ico('import', 's14')}Import</button><button class="btn primary">${ico('plus', 's14')}New chart${kbds('⌘', 'N')}</button></div>
        <div class="search" role="searchbox" aria-label="Search the library">${ico('search', 's14')}<span class="grow">Search names, places, tags — or filter</span><span class="facet">md:ve</span><span class="facet">lagna:cn</span>${kbds('⌘', 'L')}</div>
        <div class="lib-list" role="grid" aria-label="Charts">
          <div class="lhead" role="row"><span></span><span>Name</span><span>Born · local</span><span>Lagna · Moon</span><span>${sa('Daśā')} now · AD progress</span></div>
          ${libraryRow(C1, 'c1', true)}${libraryRow(C2, 'c2', false)}</div>
        ${prepBrief(C1)}
        <div class="home-lower">
          <section class="hl-col"><div class="act-h">${ico('timeline', 's14')}<span>${sa('Daśā')} activity</span><span class="grow"></span><span class="h-note">90 days back · 180 ahead</span></div>
            <div class="act-lanes" data-mount="actLanes"></div>
            <div class="act-h sub">${ico('layers', 's14')}<span>Coming up</span><span class="grow"></span><span class="h-note">next 180 days · all charts</span></div>
            <div class="act-list fill">${ev.map((e) => `<div class="act">${ico(e.lvl === 'PD' ? 'timeline' : 'layers', 's14')}<span><b>${esc(e.c.input.name)}</b> <span class="t3">· ${e.lvl}</span> <span class="dpath">${pathHtml(e.path.slice(0, LVL_RANK[e.lvl] + 1))}</span></span><span class="when"><span class="num">${fDate(e.jd, OFF(e.c))}</span> · ${cdSpan(e.jd)}</span></div>`).join('')}</div></section>
          <section class="hl-col"><div class="act-h">${ico('clock', 's14')}<span>Recent</span><span class="grow"></span><span class="h-note">this device</span></div>
            <div class="act-list fill">${APP.activity.map((a) => `<div class="act">${ico(actIco[a.kind] || 'dot', 's14')}<span>${a.chart ? `<b>${esc(a.chart === 'c1' ? C1.input.name : C2.input.name)}</b> <span class="t3">· ${esc(a.what)}</span>` : `<span class="t1">${esc(a.what.split(' · ')[0])}</span><br><span class="t3">${esc(a.what.split(' · ').slice(1).join(' · '))}</span>`}</span><span class="when num">${a.kind === 'verify' ? `<span class="okc">${ico('check', 's12')}</span> ` : ''}${a.when}</span></div>`).join('')}
              <div class="act-foot"><span>Activity log</span>${ico('arrowr', 's12')}<span class="grow"></span>${kbds('⌘', '⇧', 'A')}</div></div></section>
        </div>
      </main>
      ${todayPanel()}
    </div>${statusbar(C1)}${o.overlay || ''}</div>`;
}
function renderActLanes(el) {
  const W = el.clientWidth - 24; const G = 84; const a = NOW - 90, b = NOW + 180; const X = (jd) => G + ((jd - a) / (b - a)) * (W - G - 4);
  const charts = [C1, C2]; const LH = 30, y0 = 6; let g = '';
  const w0 = wall(a, NOW_OFF);
  for (let k = 0; k <= 9; k++) { const t = Date.UTC(w0.y, w0.m + k - 1 + 1, 1); const jd = 2440587.5 + t / 86400000 - NOW_OFF / 1440; if (jd < a || jd > b) continue; const x = Math.round(X(jd)) + 0.5; const d = new Date(t);
    g += `<line class="tick" x1="${x}" x2="${x}" y1="${y0}" y2="${y0 + charts.length * LH}"/>`; const lab = d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : MON3[d.getUTCMonth()];
    // a month label starts 3 px right of its tick and must end ≥ 4 px inside the panel (else it is dropped, not clipped)
    if (Math.abs(X(jd) - X(NOW)) > 24 && x + 3 + tw(lab, '400 10px Inter') <= W - 4) g += `<text class="tick-t" x="${x + 3}" y="${y0 + charts.length * LH + 12}">${lab}</text>`; }
  charts.forEach((c, i) => {
    const y = y0 + i * LH; const off = OFF(c); const cy = y + LH / 2 + 3;
    g += `<line class="row-l" x1="0" x2="${W}" y1="${y + LH + 0.5}" y2="${y + LH + 0.5}"/>`;
    g += `<text class="lane-n" x="0" y="${cy + 4}">${esc(c.input.name.replace(' (sample)', ''))}</text>`;
    // clustered markers (same rule as the time bar); labels right first, then left, never on a glyph or the now line
    const cls = clusterMarks(changesBetween(c, a, b), X); auditMarks(cls, `activity lane ${c.input.name}`); const placed = [];
    const dia = cls.map((cl) => [cl.x - cl.s - 2, cl.x + cl.s + 2]); const nowX = X(NOW); dia.push([nowX - 2, nowX + 2]);
    for (const cl of cls) { const e = cl.top; const x = cl.x, s = cl.s; const past = e.jd < NOW;
      g += markGlyph(cl, cy, `mk-${e.lvl.toLowerCase()}`, clusterTitle(cl, off), past ? 'mk-past' : '');
      const key = e.path[LVL_RANK[e.lvl]]; const lab = `${key} ${e.lvl}`; const lw = tw(lab, '600 10.5px Inter') + 2;
      const free = (l0) => l0 > G && l0 + lw < W && placed.every((p) => l0 > p[1] + 4 || l0 + lw < p[0] - 4) && dia.every((d) => l0 > d[1] || l0 + lw < d[0]);
      const lx = [x + s + 3, x - s - 3 - lw].find(free);
      if (lx !== undefined) { placed.push([lx, lx + lw]); g += `<text class="ev-t knock" x="${r1(lx)}" y="${cy + 4}"><tspan class="b">${key}</tspan> <tspan class="w">${e.lvl}</tspan></text>`; }
    }
  });
  const nx = Math.round(X(NOW)) + 0.5; const yb = y0 + charts.length * LH;
  g += `<line class="now" x1="${nx}" x2="${nx}" y1="${y0 - 2}" y2="${yb + 2}"/><text class="now-t" x="${nx}" y="${yb + 12}" text-anchor="middle">today</text>`;
  // key: glyph + word pairs laid out by measured width (14 px between items) so nothing collides at any width
  const dm = (cx, r, cls) => `<path class="${cls}" d="M${cx} ${-r}L${cx + r} 0L${cx} ${r}L${cx - r} 0Z"/>`;
  const keyItems = [[(x) => dm(x + 5, 5, 'mk-md'), 10, 'MD'], [(x) => dm(x + 4.2, 4.2, 'mk-ad'), 8.4, 'AD'], [(x) => dm(x + 3, 3, 'mk-pd'), 6, 'PD'],
    [(x) => `<path class="mk-stack" d="M${x + 7.2} -4.2L${x + 11.4} 0L${x + 7.2} 4.2L${x + 3} 0Z"/>${dm(x + 4.2, 4.2, 'mk-ad')}`, 11.4, 'stacked = several'], [() => '', -4, 'faded = passed']];
  let kx = 0, key = '';
  for (const [glyph, gw, word] of keyItems) { key += `${glyph(kx)}<text class="legend-t" x="${r1(kx + gw + 4)}" y="3.5">${word}</text>`; kx += gw + 4 + tw(word, '400 10px Inter') + 14; }
  if (G + kx - 14 > W) window.__errors.push(`activity lanes: key overruns the panel by ${r1(G + kx - 14 - W)} px`);
  g += `<g transform="translate(${G},${yb + 26})">${key}</g>`;
  const H = yb + 34; el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Daśā changes for each chart from 90 days ago to 180 days ahead">${g}</svg>`;
}
function todayPanel() {
  const off = PT.civilOffset.minutes; const day = PT.date; const w = wall(PT.sun.sunrise, off);
  const span = (x) => ({ ...x, startJdUt: x.start, endJdUt: x.end }); const cur = (arr) => J.at(arr.map(span), NOW) || arr[0];
  const ti = cur(PT.tithi), na = cur(PT.nakshatra), yo = cur(PT.yoga), ka = cur(PT.karana); const hora = cur(PT.horas);
  const nextOf = (arr, x) => arr[arr.findIndex((q) => q.start === x.start) + 1];
  const pada = na.padaEnds.findIndex((e) => NOW < e) + 1; const vara = VARA[PT.vara.index];
  const tN = tithiName(ti.index), tNext = nextOf(PT.tithi, ti);
  const kN = karanaName(ka.index), kNext = nextOf(PT.karana, ka), kNext2 = kNext && nextOf(PT.karana, kNext);
  const prevYoga = PT.yoga.filter((q) => q.end <= NOW).pop();
  // end time on the day's clock: `04:13 +1d` past midnight; the full date and zone go in title
  const ends = (jd, label = 'ends') => `<b class="num" title="${esc(`${fDate(jd, off)} ${fTime(jd, off)} ${zabbr(APP.now.zone)}`)}">${fPanTime(jd, off, day)}</b><span>${label}</span>`;
  const limb = (k, main, sub, end) => `<div class="limb"><span class="k">${k}</span><div class="v"><div class="main">${main}</div>${sub ? `<div class="next">${sub}</div>` : ''}</div><div class="end">${end}</div></div>`;
  const ltag = (t, title) => `<span class="ltag" title="${esc(title)}">${t}</span>`;
  const kal = (k, cls, x) => { const now = NOW >= x.start && NOW < x.end; const past = NOW >= x.end; const cd = countdown(x.start, off);
    return `<div class="kal"><span class="k"><i class="${cls}"></i>${k}</span><span class="v num">${fTime(x.start, off)}–${fTime(x.end, off)}<span class="state ${now ? 'now' : ''}" title="${esc(cd.title)}">${now ? 'now' : past ? 'passed' : cd.text}</span></span></div>`; };
  const moonSince = PT.moonRashi.find((m) => m.end > NOW); const moonPrev = PT.moonRashi.filter((m) => m.end <= NOW).pop();
  const ch = PT.choghadiya; const chNow = [...ch.day, ...ch.night].find((q) => q.start <= NOW && NOW < q.end); const chAll = [...ch.day, ...ch.night]; const chNext = chAll[chAll.indexOf(chNow) + 1];
  return `<aside class="today" aria-label="Today">
    <div class="today-h"><div class="top">${ico('sun', 's12')}<span>Today · ${sa('Pañcāṅga')}</span><span class="now"><span class="nowdot"></span>${fTime(NOW, off)} ${zabbr(APP.now.zone)}</span></div>
      <div class="date">${WEEKDAY[w.wd]}, ${w.d} ${MONTH[w.m - 1]} ${w.y}</div>
      <div class="vara">${deva(vara[1])}${sa(vara[0])}<span class="sep">·</span>${esc(PT.place.name)}<span class="sep">·</span>sunrise <b class="num">${fTime(PT.sun.sunrise, off)}</b> ${sa('Hindu')} geometric</div></div>
    <div class="dayscroll" data-mount="dayScroll"></div>
    <div class="limbs">
      ${limb('Horā', `<b>${hora.lord}</b> ${sa(GR[hora.lord].iast)}<span class="t3" style="font-size:11px">${PT.horas.indexOf(PT.horas.find((h) => h.start === hora.start)) + 1} of 24</span>`, `then ${nextOf(PT.horas, hora).lord} · vāra lord ${PT.vara.lord}`, ends(hora.end))}
      ${limb('Tithi', `${sa(`${ti.paksha === 'krishna' ? 'Kṛṣṇa' : 'Śukla'} ${tN[0]}`)}${deva(tN[1])}`, `then ${sa(tithiName(tNext.index)[0])}`, ends(ti.end))}
      ${limb('Nakṣatra', `${sa(NAK[na.index].iast)}${deva(NAK[na.index].deva)}<span class="t3" style="font-size:11px">· lord ${na.lord}</span>`, `pada ${pada}${pada > 1 ? ` since <b class="num">${fTime(na.padaEnds[pada - 2], off)}</b>` : ''} · then ${sa(NAK[nextOf(PT.nakshatra, na).index].iast)}`, ends(na.end))}
      ${limb('Yoga', `${sa(YOGA[yo.index])}${deva(YOGA_DEVA[yo.index])}`, prevYoga ? `${sa(YOGA[prevYoga.index])} ended <b class="num">${fTime(prevYoga.end, off)}</b>` : '', ends(yo.end))}
      ${limb('Karaṇa', `${sa(kN[0])}${deva(kN[1])}${kN[0] === 'Viṣṭi' ? ltag('Bhadrā', 'Viṣṭi karaṇa is Bhadrā') : ''}`, `then ${sa(karanaName(kNext.index)[0])}${kNext.kshaya ? ' ' + ltag('Kṣaya', `${karanaName(kNext.index)[0]} spans no sunrise (kṣaya)`) : ''} · ${sa(karanaName(kNext2.index)[0])}`, ends(ka.end))}
    </div>
    <div class="kalams">${kal('Rāhu kāla', 'av', PT.rahuKalam)}${kal('Yamagaṇḍa', 'av', PT.yamaganda)}${kal('Gulika kāla', 'av', PT.gulikaKalam)}${kal('Abhijit', 'fv', PT.abhijit)}</div>
    <div class="chog"><div class="chog-h"><span class="k">${sa('Choghaḍiyā')}</span><span class="grow"></span><span class="v">now <b>${sa(CHOG[chNow.name][0])}</b> <span class="t3">until</span> <b class="num">${fTime(chNow.end, off)}</b> <span class="t3">· then ${sa(CHOG[chNext.name][0])}</span></span></div>
      <div class="chog-s" data-mount="chog"></div></div>
    <div class="calline"><div><span>${sa(MASA[PT.masa.amanta.name])} <span class="t3">amānta</span></span><span>${sa(PT.paksha === 'krishna' ? 'Kṛṣṇa' : 'Śukla')} pakṣa</span><span>${sa(RITU[PT.ritu] || PT.ritu)}</span><span>${sa(PT.ayana === 'dakshinayana' ? 'Dakṣiṇāyana' : 'Uttarāyaṇa')}</span></div>
      <div><span>Sunset <b class="num">${fTime(PT.sun.sunset, off)}</b></span><span>day <b class="num">${fHM((PT.sun.sunset - PT.sun.sunrise) * 1440)}</b></span><span>night <b class="num">${fHM((PT.sun.nextSunrise - PT.sun.sunset) * 1440)}</b></span></div>
      <div><span>Moon <b>${SIGNS[moonSince.index].abbr}</b> <span class="t3">since</span> <span class="num">${fTime(moonPrev.end, off)}</span></span><span>Sun <b>${SIGNS[PT.sunRashi.index].abbr}</b>${PT.sunRashi.sankrantiToday ? ' <span class="t3">saṅkrānti today</span>' : ''}</span></div>
      <div><span>${sa('Śaka')} <b class="num">${PT.year.shaka}</b></span><span>VS <b class="num">${PT.year.vsChaitradi}</b></span><span>Kali <b class="num">${PT.year.kali}</b></span></div></div>
  </aside>`;
}
/* Choghaḍiyā (engine: 8 day + 8 night spans). Quality uses the day-scroll grammar: hatched = avoid,
   outlined = favour, plain = neutral (Cala); colour is never the signal. */
const CHOG = { Amrit: ['Amṛta', 'fav'], Shubh: ['Śubha', 'fav'], Labh: ['Lābha', 'fav'], Chal: ['Cala', ''], Rog: ['Roga', 'kal'], Kaal: ['Kāla', 'kal'], Udveg: ['Udvega', 'kal'] };
function renderChog(el) {
  // rows are keyed by a 14 px sun / moon glyph (titled Day / Night), so the 8 cells get the width a 9.5 px
  // “Udvega” needs (≥ 2 px clear each side); a word gutter would leave cells 4 px too narrow at 404 px
  const off = PT.civilOffset.minutes; const W = el.clientWidth; const G = 22, LH = 16, GAP = 4; let g = `<defs><pattern id="chhatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" style="stroke:var(--text-3)"/></pattern></defs>`; let y = 0;
  for (const [name, list] of [['Day', PT.choghadiya.day], ['Night', PT.choghadiya.night]]) {
    g += `<g class="chog-i" transform="translate(0 ${y + 1}) scale(0.875)"><title>${name}</title><path d="${J.IC[name === 'Day' ? 'sun' : 'moon']}"/></g>`; const cw = (W - G - 1) / list.length;
    list.forEach((q, i) => { const a = G + i * cw, b = a + cw; const [nm, kind] = CHOG[q.name]; const cur = q.start <= NOW && NOW < q.end; const past = q.end <= NOW;
      const x0 = Math.round(a) + 0.5, w = Math.round(b) - Math.round(a) - 1;
      g += `<rect class="${kind === 'kal' ? 'kal ch' : kind === 'fav' ? 'fav' : 'seg'}" x="${x0}" y="${y + 0.5}" width="${w}" height="${LH - 1}" rx="1.5"><title>${esc(`${nm} · ${fTime(q.start, off)}–${fTime(q.end, off)} · ${q.lord} · ${kind === 'kal' ? 'avoid' : kind === 'fav' ? 'favour' : 'neutral'}`)}</title></rect>`;
      if (cur) g += `<rect class="cur-o" x="${x0 - 1}" y="${y - 0.5}" width="${w + 2}" height="${LH + 1}" rx="2"/>`;
      const fw = tw(nm, '500 9.5px Inter'); if (fw > w - 4) window.__errors.push(`choghaḍiyā: ${nm} does not fit`);
      g += `<text class="k-t ${kind === 'kal' ? 'knock-ds' : ''} ${past ? 'prev' : ''} ${cur ? 'now' : ''}" x="${r1((a + b) / 2)}" y="${y + 11.5}" text-anchor="middle">${nm}</text>`; });
    y += LH + GAP;
  }
  const H = y - GAP; el.innerHTML = `<svg class="ds" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Choghaḍiyā: eight day and eight night periods; hatched avoid, outlined favour">${g}</svg>`;
}
function renderDayScroll(el) {
  const off = PT.civilOffset.minutes; const W = el.clientWidth; const G = 54; const sr = PT.sun.sunrise, ss = PT.sun.sunset, nsr = PT.sun.nextSunrise;
  const X = (jd) => G + ((Math.max(sr, Math.min(nsr, jd)) - sr) / (nsr - sr)) * (W - G - 1); const uid = ++UID;
  let g = `<defs><pattern id="dshatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" style="stroke:var(--text-3)"/></pattern></defs>`;
  const yAx = 10, yDN = 16, hDN = 6; let y = 30; const LH = 16, GAP = 4;
  // hour ticks on the local clock (every 3 h), sunrise/sunset/next sunrise labelled
  const w0 = wall(sr, off); let jd = sr - ((w0.mi * 60 + w0.ss) / 86400) + 1 / 24;
  const reserved = [X(sr), X(ss), X(NOW)];
  for (; jd < nsr; jd += 1 / 24) { const h = wall(jd, off).hh; const x = Math.round(X(jd)) + 0.5;
    g += `<line class="tick" x1="${x}" x2="${x}" y1="${yDN + hDN}" y2="${yDN + hDN + (h % 3 === 0 ? 4 : 2)}"/>`;
    if (h % 3 === 0 && reserved.every((r) => Math.abs(r - X(jd)) > 26)) g += `<text class="tick-t" x="${x}" y="${yAx}" text-anchor="middle">${p2(h)}</text>`; }
  g += `<rect class="bgl" x="${G}" y="${yDN}" width="${r1(X(ss) - G)}" height="${hDN}" rx="1"/><rect class="night" x="${r1(X(ss))}" y="${yDN}" width="${r1(W - 1 - X(ss))}" height="${hDN}" rx="1"/>`;
  g += `<text class="tick-t b" x="${G}" y="${yAx}">${fTime(sr, off)}</text><text class="tick-t b" x="${r1(X(ss))}" y="${yAx}" text-anchor="middle">${fTime(ss, off)}</text>`;
  g += `<text class="lane-n" x="0" y="${yDN + 6}">Day</text>`;
  const tbox = []; // every text box inside the lanes; the now line breaks around them
  const lane = (name, segs, o = {}) => {
    let s = `<text class="lane-n" x="0" y="${y + 11}">${name}</text><rect class="bgl" x="${G}" y="${y}" width="${W - G - 1}" height="${LH}" rx="2"/>`;
    for (const sg of segs) { const a = X(sg.start), b = X(sg.end); if (b - a < 0.5) continue; const isCur = sg.start <= NOW && NOW < sg.end;
      s += `<rect class="seg ${isCur ? 'cur' : ''}" x="${r1(a) + 0.5}" y="${y + 0.5}" width="${r1(Math.max(1, b - a - 1))}" height="${LH - 1}" rx="2"><title>${esc(sg.title || sg.label)}</title></rect>`;
      // label ladder — full → short (lane abbreviation) — never an ellipsis; a stub under 24 px that fits neither is
      // named in the limb list below (and in title); anything wider that fits neither is an error
      const font = o.font || '500 10px Inter'; const room = o.center ? b - a - 2 : b - a - 6;
      const lab = [sg.label, sg.short].filter(Boolean).find((l) => tw(l, font) <= room + 0.5);
      if (lab) { s += `<text class="seg-t ${sg.end <= NOW ? 'prev' : ''}" x="${r1(a + 3.5)}" y="${y + 11.5}">${esc(lab)}</text>`; tbox.push([a + 2.5, y + 2, a + 4.5 + tw(lab, font), y + LH - 2]); }
      else if (b - a >= 24) window.__errors.push(`day scroll: unlabeled ${name} segment ${sg.label}`);
      // tags use the .ltag form of the limb list (same word, same casing): outlined chip, 600 8.5 px
      if (lab && sg.tag) { const tgw = tw(sg.tag, '600 8.5px Inter') + 8; const tx = a + 3.5 + tw(lab, font) + 5;
        if (tx + tgw <= b - 3) { s += `<rect class="tag-r" x="${r1(tx) + 0.5}" y="${y + 2.5}" width="${r1(tgw)}" height="11" rx="2"/><text class="tag-t" x="${r1(tx + 4.5)}" y="${y + 11}">${sg.tag}</text>`; tbox.push([tx, y + 2, tx + tgw + 1, y + LH - 2]); } }
    }
    y += LH + GAP; return s;
  };
  // short forms: tithi “Kṛ 14” (Amāvāsyā “Amā”, Pūrṇimā “Pūr.”); every other lane the first three letters + “.”
  const abbr = (s) => (s.length <= 5 ? s : s.slice(0, 3) + '.'); const span = (q) => `${fPanTime(q.start, off, PT.date)}–${fPanTime(q.end, off, PT.date)}`;
  g += lane('Tithi', PT.tithi.map((t) => { const n = tithiName(t.index)[0]; const pk = t.paksha === 'krishna' ? 'Kṛ' : 'Śu'; const whole = t.numberInPaksha === 15;
    return { ...t, label: whole ? n : `${pk} ${t.numberInPaksha} ${n}`, short: whole ? (t.index === 29 ? 'Amā' : 'Pūr.') : `${pk} ${t.numberInPaksha}`, title: `${n} · ${t.paksha === 'krishna' ? 'Kṛṣṇa' : 'Śukla'} pakṣa ${t.numberInPaksha} · ${span(t)}` }; }));
  g += lane('Nakṣatra', PT.nakshatra.map((n) => ({ ...n, label: NAK[n.index].iast, short: abbr(NAK[n.index].iast), title: `${NAK[n.index].iast} · ${span(n)}` })));
  g += lane('Yoga', PT.yoga.map((q) => ({ ...q, label: YOGA[q.index], short: abbr(YOGA[q.index]), title: `${YOGA[q.index]} · ${span(q)}` })));
  g += lane('Karaṇa', PT.karana.map((k) => { const n = karanaName(k.index)[0]; return { ...k, label: n, short: abbr(n), tag: n === 'Viṣṭi' ? 'Bhadrā' : k.kshaya ? 'Kṣaya' : '', title: `${n}${n === 'Viṣṭi' ? ' (Bhadrā)' : k.kshaya ? ' (kṣaya)' : ''} · ${span(k)}` }; }));
  // kāla lane: avoid = hatch, favour = outline (neutral ink; pattern carries the meaning, plus initials)
  let s = `<text class="lane-n" x="0" y="${y + 11}">Avoid</text><rect class="bgl" x="${G}" y="${y}" width="${W - G - 1}" height="${LH}" rx="2"/>`;
  for (const [k, x] of [['Rāhu', PT.rahuKalam], ['Yama', PT.yamaganda], ['Gulika', PT.gulikaKalam]]) {
    const a = X(x.start), b = X(x.end); s += `<rect class="kal" x="${Math.round(a) + 0.5}" y="${y + 0.5}" width="${Math.max(1, Math.round(b - a) - 1)}" height="${LH - 1}" rx="1.5"><title>${k} · ${fTime(x.start, off)}–${fTime(x.end, off)}</title></rect>`;
    const ini = k.slice(0, 2); const iw = tw(ini, '600 9.5px Inter'); const ix = (a + b) / 2 - iw / 2;
    s += `<text class="k-t knock-ds" x="${r1(ix)}" y="${y + 11.5}">${ini}</text>`; tbox.push([ix - 1.5, y + 2, ix + iw + 1.5, y + LH - 2]);
    if (b - a < iw + 4) window.__errors.push(`day scroll: kāla ${k} too narrow for its initials`); }
  y += LH + GAP;
  s += `<text class="lane-n" x="0" y="${y + 11}">Favour</text><rect class="bgl" x="${G}" y="${y}" width="${W - G - 1}" height="${LH}" rx="2"/>`;
  { const x = PT.abhijit; const a = X(x.start), b = X(x.end); s += `<rect class="fav" x="${Math.round(a) + 0.5}" y="${y + 0.5}" width="${Math.max(1, Math.round(b - a) - 1)}" height="${LH - 1}" rx="1.5"><title>Abhijit · ${fTime(x.start, off)}–${fTime(x.end, off)}</title></rect><text class="k-t" x="${r1(b + 4)}" y="${y + 11.5}">Abhijit</text>`; tbox.push([b + 3, y + 2, b + 5 + tw('Abhijit', '500 9.5px Inter'), y + LH - 2]); }
  g += s; y += LH + 2;
  const nx = Math.round(X(NOW)) + 0.5; let y0 = yAx + 3;
  for (const bx of tbox.filter((q) => nx > q[0] && nx < q[2]).sort((p, q) => p[1] - q[1])) { if (bx[1] > y0) g += `<line class="now" x1="${nx}" x2="${nx}" y1="${y0}" y2="${bx[1]}"/>`; y0 = Math.max(y0, bx[3]); }
  g += `<line class="now" x1="${nx}" x2="${nx}" y1="${y0}" y2="${y}"/><text class="now-t" x="${nx}" y="${yAx}" text-anchor="middle">${fTime(NOW, off)}</text>`;
  const H = y; el.innerHTML = `<svg class="ds" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Today from sunrise ${fTime(sr, off)} to next sunrise ${fTime(nsr, off)}: tithi, nakṣatra, yoga, karaṇa and kāla lanes">${g}</svg>`;
}

/* ---------------------------------------------------------------------------------------------
   Daśā explorer (04)
   --------------------------------------------------------------------------------------------- */
function dashaScreen() {
  const c = C1, off = OFF(c), v = c.dashas.vimshottari; const { md, ad, pd } = chainAt(c, NOW); const Y = v.yearDays;
  const bw = wall(v.jdBirthUt, off); const isCur = (p) => p.startJdUt <= NOW && NOW < p.endJdUt;
  const life = [v.periods[0].startJdUt, v.periods.at(-1).endJdUt];
  const status = (p, lvl) => { if (p.endJdUt <= NOW) return '<span class="stt">past</span>'; if (isCur(p)) return lvl === 3 ? '<span><span class="nowtag">NOW</span></span>' : '<span class="stt run">running</span>';
    const d = civilDays(NOW, p.startJdUt, off); const cd = countdown(p.startJdUt, off); const cl = calDiff(wall(NOW, off), wall(p.startJdUt, off)); return `<span class="stt" title="${esc(cd.title)}">${d < 365 ? `in ${d} d` : `in ${cl.y}y ${cl.m}m`}</span>`; };
  const spanBar = (p, parent) => { const [a, b] = parent ? [parent.startJdUt, parent.endJdUt] : life; const P = (jd) => Math.max(0, Math.min(100, ((jd - a) / (b - a)) * 100));
    const l = P(p.startJdUt), w = Math.max(1.5, P(p.endJdUt) - l); return `<span class="span-bar" title="Position within ${parent ? `${parent.path.join(' › ')}` : 'the 120-year cycle'}"><i style="left:${r1(l)}%;width:${r1(w)}%"></i>${isCur(p) ? `<b style="left:${r1(P(NOW))}%"></b>` : ''}</span>`; };
  const age = (p) => (p.startJdUt < v.jdBirthUt ? '<span class="t3">before birth</span>' : num(fCal(calDiff(bw, wall(p.startJdUt, off)), { y: true })));
  const trow = (p, lvl, parent, o = {}) => { const past = p.endJdUt <= NOW; const cur = isCur(p); const b = c.bodies[p.key];
    return `<div class="trow l${lvl} ${cur ? 'cur' : ''} ${o.sel ? 'sel' : ''} ${past ? 'past' : ''} ${o.pin || ''}" role="row" aria-level="${lvl}" ${lvl < 3 ? `aria-expanded="${!!o.open}"` : ''} ${o.sel ? 'aria-selected="true"' : ''}>
      <span class="lordc"><span class="tw">${lvl < 3 ? J.ico(o.open ? 'chevd' : 'chevr', 's12') : ''}</span><b>${p.key}</b><span class="path">${sa(GR[p.key].iast)}${lvl === 1 ? ` · ${VIM_YEARS[p.key]} y` : ''}</span></span>
      <span class="t3">${['MD', 'AD', 'PD'][lvl - 1]}</span><span class="num">${SIGNS[b.sign].abbr} · H${c.houses.houseOf[p.key]}</span>
      <span class="num">${fDT(p.startJdUt, off)}</span><span class="num">${fDT(p.endJdUt, off)}</span><span class="num">${fDur(p.endJdUt - p.startJdUt, Y)}</span>
      <span>${age(p)}</span>${status(p, lvl)}${spanBar(p, parent)}<span class="src ${p.derived ? 'd' : ''}">${p.derived ? 'derived' : 'engine'}</span></div>`; };
  let rows = trow(md, 1, null, { open: true, pin: 'pin pin1' });
  for (const a of childrenOf(md)) { const open = a === ad; rows += trow(a, 2, md, { open, pin: open ? 'pin pin2' : '' }); if (open) for (const p of childrenOf(a)) rows += trow(p, 3, a, { sel: p === pd }); }
  for (const m of v.periods.slice(v.periods.indexOf(md) + 1)) rows += trow(m, 1, null, {});
  const balY = fDur(v.balanceYears * Y, Y);
  const toast = `<div class="toast" role="status">${J.ico('check', 's14')}<span>Note anchored to <b>${pd.path.join(' › ')}</b></span><button class="act-b">${J.ico('undo', 's12')}Undo${kbds('⌘', 'Z')}</button></div>`;
  return `<div class="app">${toolbar('c1')}${chartHeader(c, 'Daśā', { kind: 'dasha' })}
    <div class="main"><main class="dx-main" aria-label="Daśā explorer">
      <section class="panel lanes" aria-label="Daśā timelines"><div class="dx-head"><h2>${sa('Vimśottarī')}${deva('विंशोत्तरी')}</h2><span class="grow"></span><div class="factline">
          <span class="f">Seed <b>${sa(NAK[v.seedNakshatra].iast)}</b> ${num(truncFixed(v.elapsedAtBirth * 100, 2) + '%')} elapsed</span>
          <span class="f">Birth balance <b>${v.periods[0].key}</b> ${num(balY)}</span>
          <span class="f yr">Year <b class="num">${truncFixed(Y, 6)}</b> d ${v.yearLength}</span>
          <span class="f">MD · AD engine, PD derived</span>
          <span class="f">Times ${zabbr(c.time.zone)} ${num(fOffset(off))}</span></div></div>
        <div data-mount="lanes"></div></section>
      <section class="panel tree" aria-label="Daśā periods"><div class="tree-scroll" role="treegrid" aria-label="Vimśottarī periods" data-mount="treeScroll">
        <div class="trow h" role="row"><span>Period</span><span>Level</span><span>Lord natal</span><span>Start</span><span>End</span><span>Duration</span><span>Age at start</span><span>Status</span><span>Within parent</span><span>Source</span></div>
        ${rows}</div></section>
    </main>${dashaInspector(c, md, ad, pd)}</div>${timebar(c)}${statusbar(c)}${toast}</div>`;
}
const segHitsBox = J.segHitsBox;
function renderLanes(el, c) {
  const off = OFF(c), v = c.dashas.vimshottari; const W = el.clientWidth; const { md, ad } = chainAt(c, NOW); const uid = ++UID;
  const L = 104, R = W - 2; const texts = [], lines = [], pins = []; const F_SEG = '600 10.5px Inter', F_D = '400 9.5px Inter', F_TK = '400 9.5px Inter', F_NOW = '600 10px Inter';
  let g = `<defs><pattern id="pre-${uid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" style="stroke:var(--hatch)"/></pattern></defs>`;
  // texts: [x0, y0, x1, y1, string, behindPin] — behindPin marks a label drawn on a knock-out chip over the now stem
  const text = (x, y, s, cls, font, anchor = 'start', fs = 10, ko = false) => { const w = tw(s.replace(/<[^>]+>/g, ''), font); const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    texts.push([x0, y - fs * 0.78, x0 + w, y + fs * 0.24, s, ko]); return `<text class="${cls}" x="${r1(x)}" y="${y}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}>${s}</text>`; };
  const line = (x1, y1, x2, y2, cls) => { lines.push([x1, y1, x2, y2, cls]); return `<line class="${cls}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`; };
  const yearJd = (y, m = 1) => 2440587.5 + Date.UTC(y, m - 1, 1) / 86400000 - off / 1440;
  /** One lane. Segments are labelled at their start (x = a + 3) and labels never move: a label marks where its period
      begins. Paint order: fills, boundaries, lane outline, current-segment outline, now pin, labels. The now pin
      (J.nowPin) is a 2 px stem with a head, 3 px past the lane top and bottom, so inside the 1 px .cur-o it cannot
      read as a boundary. A label the stem would cross sits on a knock-out chip in its segment's fill (J.pinChip):
      the stem passes visibly behind it. */
  const lane = (y, h, list, t0, t1, two) => {
    const X = (jd) => L + ((jd - t0) / (t1 - t0)) * (R - L); let s = '', over = '', labs = ''; const nx = Math.round(X(NOW)); const pin = J.nowPin(nx, y, y + h); pins.push(pin);
    list.forEach((p, i) => {
      const a = Math.max(X(p.startJdUt), L), b = Math.min(X(p.endJdUt), R); if (b <= a) return; const past = p.endJdUt <= NOW, cur = p.startJdUt <= NOW && NOW < p.endJdUt;
      const fill = i % 2 ? 'seg-b' : 'seg-a';
      s += `<rect class="${fill}" x="${r1(a)}" y="${y}" width="${r1(b - a)}" height="${h}"/>`;
      if (p.startJdUt < v.jdBirthUt) s += `<rect class="pre" x="${r1(a)}" y="${y}" width="${r1(X(v.jdBirthUt) - a)}" height="${h}" style="fill:url(#pre-${uid})"><title>Before birth: the first MD began ${fDate(p.startJdUt, off)}; balance counts from birth</title></rect>`;
      if (i > 0) s += line(Math.round(a) + 0.5, y, Math.round(a) + 0.5, y + h, 'seg-o');
      // the current-segment outline is drawn AFTER the lane outline (else its top and bottom edges are overdrawn)
      if (cur) over += `<rect class="cur-o" x="${Math.round(a) + 0.5}" y="${y + 0.5}" width="${Math.round(b - a) - 1}" height="${h - 1}" rx="1"/>`;
      const tx = (p.startJdUt < v.jdBirthUt ? X(v.jdBirthUt) : a) + 3; const sd = wall(p.startJdUt, off); const ds = `${sd.y}-${p2(sd.m)}`;
      // label ladder (§4.7 rule 7): key over yyyy-mm → key alone, centred in the lane, its start date moving to the
      // <title> (a segment narrower than its date: Su AD in Ve MD below 1440) → error, never an ellipsis
      const needKey = tw(p.key, F_SEG) + 2, need = Math.max(needKey - 2, two ? tw(ds, F_D) : 0) + 2;
      const both = two && b - tx >= need;
      if (b - tx < (two ? needKey : need)) { window.__errors.push(`lanes: unlabeled sliver ${p.path.join("›")} room ${r1(b - tx)} need ${r1(needKey)}`); return; }
      if (two && !both) LADDER.push(`${p.path.join('›')} key only (room ${r1(b - tx)}, date needs ${r1(need)})`);
      const cls = `seg-t ${past ? 'past' : ''} ${cur ? 'cur' : ''}`;
      const rows = both ? [[tx, y + h / 2 - 1.5, p.key, F_SEG, 10.5, cls], [tx, y + h / 2 + 10, ds, F_D, 9.5, 'seg-d']] : [[tx, y + h / 2 + 4, p.key, F_SEG, 10.5, cls]];
      const ch = J.pinChip(pin, rows, fill); labs += ch.svg;
      // every segment label is a group whose <title> names the period and its start (the date a key-only rung hides)
      labs += `<g><title>${GR[p.key].iast} ${['MD', 'AD', 'PD'][p.path.length - 1]} · from ${fDate(p.startJdUt, off)}</title>`;
      rows.forEach(([x, yy, str, font, fs, cl], k) => { labs += text(x, yy, str, cl, font, 'start', fs, ch.hit[k]); });
      labs += '</g>';
    });
    s += `<rect class="seg-o" x="${L + 0.5}" y="${y + 0.5}" width="${R - L - 1}" height="${h - 1}" rx="1.5"/>` + over + pin.svg + labs;
    return { s, X, nx, pin };
  };
  const funnel = (xa, xb, y0, y1) => `<path class="zoom" d="M${r1(xa)} ${y0}L${L} ${y1}H${R}L${r1(xb)} ${y0}Z"/>` + line(xa, y0, L, y1, 'zoom-l') + line(xb, y0, R, y1, 'zoom-l');
  const gutter = (y, a, b) => text(0, y, a, 'lane-l', '600 10.5px Inter', 'start', 10.5) + text(0, y + 13, b, 'lane-s', '400 10px Inter');
  /** Axis tick reservation around a lane's pin head (7 px wide, 3 px above the lane): no tick, no tick label within 3 px. */
  const clearOfHead = (ln, x, w = 0) => Math.abs(x - ln.nx) >= w / 2 + J.PIN.head / 2 + 3;
  // axis rows sit ABOVE each lane; funnels run BELOW a lane into the next axis row's top edge
  const t0 = v.periods[0].startJdUt, t1 = v.periods.at(-1).endJdUt;
  let y = 12; const l1 = lane(y + 6, 20, v.periods, t0, t1, false);
  { const bx = l1.X(v.jdBirthUt), nx = l1.nx; const res = [[bx - 2, bx + tw(`birth ${wall(v.jdBirthUt, off).y}`, F_TK) + 4], [nx - 20, nx + 20]];
    g += text(bx, y, `birth ${wall(v.jdBirthUt, off).y}`, 'tick-t', F_TK, 'start', 9.5) + line(Math.round(bx) + 0.5, y + 3.5, Math.round(bx) + 0.5, y + 6, 'birth');
    g += text(nx, y, String(wall(NOW, off).y), 'now-t', F_NOW, 'middle');
    for (let yy = Math.ceil(wall(t0, off).y / 10) * 10; yearJd(yy) < t1; yy += 10) { const x = l1.X(yearJd(yy)); const w = tw(String(yy), F_TK);
      if (res.some((r) => x + w / 2 > r[0] - 4 && x - w / 2 < r[1] + 4)) continue; g += line(Math.round(x) + 0.5, y + 3.5, Math.round(x) + 0.5, y + 6, 'tick') + text(x, y, String(yy), 'tick-t', F_TK, 'middle', 9.5); } }
  g += gutter(y + 14, 'Life', 'Mahādaśā') + l1.s; y += 6 + 20;
  const y2 = y + 18 + 14; g += funnel(l1.X(md.startJdUt), l1.X(md.endJdUt), y, y + 18);
  const l2 = lane(y2, 28, childrenOf(md), md.startJdUt, md.endJdUt, true);
  for (let yy = wall(md.startJdUt, off).y + 1; yearJd(yy) < md.endJdUt; yy += 2) { const x = l2.X(yearJd(yy)); if (!clearOfHead(l2, x, tw(String(yy), F_TK))) continue;
    g += line(Math.round(x) + 0.5, y2 - 2, Math.round(x) + 0.5, y2, 'tick') + text(x, y2 - 5, String(yy), 'tick-t', F_TK, 'middle', 9.5); }
  g += gutter(y2 + 11, `${md.key} MD`, 'Antardaśā') + l2.s; y = y2 + 28;
  const y3 = y + 18 + 14; g += funnel(l2.X(ad.startJdUt), l2.X(ad.endJdUt), y, y + 18);
  const l3 = lane(y3, 28, childrenOf(ad), ad.startJdUt, ad.endJdUt, true);
  // the now label sits 1 px higher than the tick labels so its box clears the pin head below it
  { const nx = l3.nx; const nowLab = `now ${fDate(NOW, off)} ${fTime(NOW, off)}`; const nw = tw(nowLab, F_NOW); const res = [nx - nw / 2 - 6, nx + nw / 2 + 6];
    g += text(nx, y3 - 6, nowLab, 'now-t', F_NOW, 'middle');
    const sw = wall(ad.startJdUt, off); for (let k = 1; ; k++) { const mm = sw.m - 1 + k; const yy = sw.y + Math.floor(mm / 12), m = (mm % 12) + 1; if (m % 3 !== 1) continue; const jd = yearJd(yy, m); if (jd >= ad.endJdUt) break;
      const x = l3.X(jd); const lab = `${yy}-${p2(m)}`; const w = tw(lab, F_TK); if (x + w / 2 > res[0] && x - w / 2 < res[1]) continue; if (x - w / 2 < L || x + w / 2 > R) continue;
      g += line(Math.round(x) + 0.5, y3 - 2, Math.round(x) + 0.5, y3, 'tick') + text(x, y3 - 5, lab, 'tick-t', F_TK, 'middle', 9.5); } }
  g += gutter(y3 + 11, `${ad.key} AD`, 'Pratyantar') + l3.s; const H = y3 + 28 + 4;
  // audit: no stroke may cross text; no two labels overlap; the now pin (head and stem) touches no text except a
  // label drawn on its knock-out chip, and its tail stays inside the SVG
  for (const ln of lines) for (const t of texts) if (segHitsBox(ln[0], ln[1], ln[2], ln[3], [t[0] - 0.5, t[1], t[2] + 0.5, t[3]])) window.__errors.push(`lanes: ${ln[4]} line crosses text “${t[4]}”`);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) { const a = texts[i], b = texts[j]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) window.__errors.push(`lanes: text overlap “${a[4]}” / “${b[4]}”`); }
  for (const pn of pins) { if (pn.b > H) window.__errors.push('lanes: now pin runs past the panel');
    for (const [k, bx] of pn.boxes.entries()) for (const t of texts) if (!(k === 1 && t[5]) && bx[0] - 1 < t[2] && t[0] < bx[2] + 1 && bx[1] < t[3] && t[1] < bx[3]) window.__errors.push(`lanes: now pin ${k ? 'stem' : 'head'} touches text “${t[4]}”`); }
  window.__verify.lanes = { lines: lines.length, texts: texts.length, chips: texts.filter((t) => t[5]).length, keyOnly: LADDER.splice(0) };
  el.innerHTML = `<svg class="tl" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Vimśottarī: life, current mahādaśā and current antardaśā timelines">${g}</svg>`;
}
function dashaInspector(c, md, ad, pd) {
  const off = OFF(c); const v = c.dashas.vimshottari; const Y = v.yearDays; const f = (NOW - pd.startJdUt) / (pd.endJdUt - pd.startJdUt);
  const adDays = ad.endJdUt - ad.startJdUt; const pdDays = pd.endJdUt - pd.startJdUt;
  const relN = (a, b) => (c.dignity.relationships.natural[a] || {})[b]; const relC = (a, b) => (c.dignity.relationships.compound[a] || {})[b];
  const pair = (a, b) => { const r = relPos(c, a, b); const gl = POS_NAME[r.n];
    return `<div class="pair"><div class="pr-h"><b>${b}</b> from <b>${a}</b><span class="num pr-nm">${r.n}/${r.m}</span><span class="t3">${sa(gl)}</span></div>
      <div class="pr-r"><span class="t3">natural</span> ${a}→${b} ${J.relWord(relN(a, b))} · ${b}→${a} ${J.relWord(relN(b, a))}</div>
      <div class="pr-r"><span class="t3">compound</span> ${a}→${b} ${J.relWord(relC(a, b))} · ${b}→${a} ${J.relWord(relC(b, a))}</div>
      <div class="pr-r"><span class="t3">star lords</span> ${a} in ${sa(NAK[c.bodies[a].nakshatra.index].iast)} (${c.bodies[a].nakshatra.lord}) · ${b} in ${sa(NAK[c.bodies[b].nakshatra.index].iast)} (${c.bodies[b].nakshatra.lord})</div></div>`; };
  const lordRow = (id, lvl) => { const b = c.bodies[id]; const own = J.ownedSigns(id).map((s) => houseOf(s, c.lagna.sign)).sort((x, y) => x - y);
    return `<div class="lord-r"><span class="tag">${lvl}</span><b>${id}</b><span class="num">${SIGNS[b.sign].abbr} ${dmIn(b.degInSign)} · H${c.houses.houseOf[id]}</span><span class="t3">owns ${own.join(', ') || '—'}</span><span class="rt">${stateTags(c, id)}</span></div>`; };
  const nx = changesAfter(c, NOW, 4);
  const notesFor = (n) => n.chart === 'c1' && n.anchor.kind === 'period' && n.anchor.path.join() === pd.path.join();
  return `<aside class="inspector" aria-label="Inspector">${insHead('Period')}<div class="ins-body">
    <div class="ins-sec"><div class="ptitle"><span class="pp">${md.key}<span class="t3">›</span>${ad.key}<span class="t3">›</span><span class="acc">${pd.key}</span></span><span class="nowtag">NOW</span></div>
      <div class="h-note" style="margin-top:2px">${sa('Pratyantardaśā')} of ${sa(GR[pd.key].iast)} in ${sa(GR[ad.key].iast)} / ${sa(GR[md.key].iast)}</div>
      <dl class="kv" style="margin-top:10px"><dt>Starts</dt><dd>${num(fDT(pd.startJdUt, off))}</dd>
        <dt>Ends</dt><dd>${num(fDT(pd.endJdUt, off))}${cdSpan(pd.endJdUt, 't3', off).replace('class="num t3"', 'class="num t3" style="margin-left:6px"')}</dd>
        <dt>Duration</dt><dd>${num(fDur(pdDays, Y))}<span class="t3">${truncFixed(f * 100, 1)}% elapsed</span></dd>
        <dt>Remaining</dt><dd>${num(J.leftCal(pd.endJdUt, off))}<span class="t3">on the calendar</span></dd></dl>
      <div class="mbar" style="margin-top:10px;height:4px"><i style="width:${r1(f * 100)}%"></i></div></div>
    <div class="ins-sec"><h3>Derivation<span class="grow"></span><span class="h-note">MD, AD engine · PD derived</span></h3><div class="why">
      <div class="why-step"><span class="n">1</span><div><div class="q">${sa('Mahādaśā')} <b>${md.key}</b> <span class="src">engine</span></div>
        <div class="eq">${fDate(md.startJdUt, off)}<span class="op">→</span>${fDate(md.endJdUt, off)}<span class="op">=</span><span class="res">${fDur(md.endJdUt - md.startJdUt, Y)}</span></div></div></div>
      <div class="why-step"><span class="n">2</span><div><div class="q">${sa('Antardaśā')} <b>${ad.key}</b> in ${md.key} <span class="src">engine</span></div>
        <div class="eq">${fDate(ad.startJdUt, off)}<span class="op">→</span>${fDate(ad.endJdUt, off)}<span class="op">=</span><span class="res">${truncFixed(adDays, 2)} d</span></div></div></div>
      <div class="why-step"><span class="n">3</span><div><div class="q">${sa('Pratyantardaśā')} <b>${pd.key}</b> in ${ad.key} <span class="src d">derived</span></div>
        <div class="eq">${truncFixed(adDays, 2)} d<span class="op">×</span>${VIM_YEARS[pd.key]}/120<span class="op">=</span><span class="res">${truncFixed(pdDays, 2)} d</span></div>
        <div class="eq t3" style="font-size:11px">AD length × ${pd.key}’s ${VIM_YEARS[pd.key]} of 120 years</div>
        <div class="eq t3" style="font-size:11px">year ${truncFixed(Y, 6)} d · ${v.yearLength}</div></div></div></div></div>
    <div class="ins-sec"><h3>Between the lords<span class="grow"></span><span class="h-note">n/m = b from a / a from b</span></h3>${pair(md.key, ad.key)}${pair(ad.key, pd.key)}</div>
    ${notesSection(c, pd.path.join(' › '), notesFor)}
    <div class="ins-sec"><h3>Next changes<span class="grow"></span><span class="h-note">from today</span></h3>${nx.map((e) => `<div class="nx-r"><span class="tag">${e.lvl}</span><span class="dpath">${pathHtml(e.lvl === 'AD' ? e.path.slice(0, 2) : e.path)}</span><span class="num">${fDate(e.jd, off)}</span>${cdSpan(e.jd, 't3', off)}</div>`).join('')}</div>
    <div class="ins-sec"><h3>Lords in the natal chart<span class="grow"></span><span class="h-note">D1</span></h3>${lordRow(md.key, 'MD')}${lordRow(ad.key, 'AD')}${lordRow(pd.key, 'PD')}</div>
  </div></aside>`;
}

/* ---------------------------------------------------------------------------------------------
   Intake sheet (05) — rendered over Home
   --------------------------------------------------------------------------------------------- */
function intakeSheet() {
  const c = C1, i = c.input, dt = i.dateTime, off = OFF(c); const F = birthFacts(c); const pl = i.place; const S = APP.sensitivity; const G = APP.gazetteer;
  const lmtMin = pl.lon * 4; const lmtS = J.splitAbs(lmtMin / 60); const behind = off - lmtMin; const bs = Math.floor(behind * 60 + 1e-6);
  const base = dt.hour * 3600 + dt.minute * 60 + dt.second; const civ = (m, sec = true) => { const t = Math.floor(base + m * 60 + 1e-9); return `${p2(Math.floor(t / 3600))}:${p2(Math.floor((t % 3600) / 60))}${sec ? ':' + p2(t % 60) : ''}`; };
  const v = c.dashas.vimshottari; const tN = tithiName(c.panchanga.tithi.index); const bd = birthDay(c);
  const res = (g, on) => `<div class="pres" role="option" aria-selected="${on}"><div><div class="nm"><u>${esc(g.name.slice(0, 4))}</u>${esc(g.name.slice(4))}${g.alt ? ` <span class="alt">· ${esc(g.alt)}</span>` : ''}</div><div class="sub">${esc(g.admin1)}, ${esc(g.country)} · ${esc(g.tz)} · pop. ${g.pop}</div></div><div class="co num">${coordShort(g.lat, g.lon)}<span>${g.elev} m</span></div></div>`;
  const d9 = vargaPos(c, 'D9'); const chg = S.lagnaD9.slice(1).map((s) => s.from);
  return `<div class="scrim"></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
    <div class="sheet-h">${J.ico('plus', 's14')}<div class="ttl"><h2 id="sheet-t">New chart</h2><span class="h-note">Nothing is saved until you create it</span></div><span class="grow"></span><span class="h-note">Draft kept if you close</span><kbd>esc</kbd></div>
    <div class="sheet-body"><div class="form">
      <div class="field"><label>Name</label><div><div class="input">${esc(i.name)}<span class="aside">${J.ico('check', 's12')} no duplicate found</span></div></div></div>
      <div class="field"><label>Date<span class="hint">any format</span></label><div><div class="input"><span class="num">${dt.day} aug ${dt.year}</span><span class="aside">read as day-month-year</span></div>
        <div class="echo"><span class="ok">${J.ico('check', 's12')}</span><span><b>${WEEKDAY[F.w.wd]}, ${dt.day} ${MONTH[dt.month - 1]} ${dt.year}</b> <span class="t3">· Gregorian</span></span></div></div></div>
      <div class="field"><label>Time<span class="hint">any format</span><span class="hint">with uncertainty</span></label><div><div class="row2"><div class="input" style="width:112px;flex:none"><span class="num">${dt.hour}:${p2(dt.minute)} am</span></div>
          ${seg('Birth-time uncertainty', [['0', 'exact'], ['5', '±5m'], ['15', '±15m'], ['30', '±30m'], ['60', '±60m'], ['w', 'window'], ['u', 'unknown']], '15')}</div>
        <div class="echo"><span class="ok">${J.ico('check', 's12')}</span><span><b class="num">${F.timeTxt}</b> <span class="t3">·</span> window <b class="num">${civ(-S.windowMin, false)}–${civ(S.windowMin, false)}</b> <span class="t3">· source</span> Hospital record ${J.ico('chevd', 's12')}</span></div>
        <div class="callout">${J.ico('info', 's14')}<span>Born <b class="num">${Math.floor(bd.minsToSunrise / 60)}h ${p2(Math.floor(bd.minsToSunrise % 60))}m</b> before sunrise (<span class="num">${fTime(c.panchanga.sun.nextSunrise, off)}</span>). The civil date stays <b>${WD3[F.w.wd]} ${dt.day} ${MON3[dt.month - 1]}</b>, but the ${sa('pañcāṅga')} day is still <b>${sa(VARA[bd.vara][0])}</b> (Saturday). Both are recorded.</span></div></div></div>
      <div class="field"><label>Place<span class="hint">name, or paste coordinates</span></label><div><div class="input focus">${J.ico('search', 's14')}<span>chen</span><span class="caret"></span><span class="aside">${num(G.length)} offline matches · gazetteer</span></div>
        <div class="results" role="listbox" aria-label="Places">${G.map((g, k) => res(g, k === 0)).join('')}<div class="res-foot">${J.ico('mappin', 's12')}Not listed? Paste coordinates in any format<span class="grow"></span><kbd>↑</kbd><kbd>↓</kbd><kbd>↵</kbd></div></div></div></div>
      <div class="field"><label>Tags</label><div><div class="input"><span class="chip" style="height:20px">client</span><span class="ph">Add tag</span></div></div></div>
      <div class="field"><label>Note<span class="hint">optional · private</span></label><div><div class="input" style="height:56px;align-items:flex-start;padding-top:8px"><span class="ph">Context for this consultation — anchored to the chart</span></div></div></div>
    </div>
    <div class="side">
      <div><h4>Resolved<span class="h-note">offline · tzdb ${c.time.tzdataVersion}</span></h4><dl class="resolved">
        <dt>Coordinates</dt><dd>${num(coord(pl.lat, pl.lon))}<span class="t3">${pl.elevation} m</span></dd>
        <dt>Zone</dt><dd>${esc(c.time.zone)}<span class="t3">${num(fOffset(off))} · ${zabbr(c.time.zone)} · no DST</span></dd>
        <dt>UTC instant</dt><dd>${num(c.time.utcIso.replace('T', ' ').replace('.000Z', ' UTC'))}<span class="t3">previous day</span></dd>
        <dt>LMT</dt><dd>${num(`+${p2(lmtS.deg)}:${p2(lmtS.min)}:${p2(lmtS.sec)}`)}<span class="t3">${Math.floor(bs / 60)}m ${p2(bs % 60)}s behind ${zabbr(c.time.zone)} · reference only</span></dd></dl>
        <div class="checks"><span>${J.ico('check', 's12')}post-1970 offset</span><span>${J.ico('check', 's12')}unambiguous</span><span>${J.ico('check', 's12')}in ephemeris range</span></div></div>
      <div><h4>Live preview<span class="h-note">updates as you type</span></h4><div class="prev"><div>${J.chart('north', c, 'D1', 204, { pad: 1, dark: isDark(), tabStop: false, a11y: false, label: 'Preview, D1 Rāśi' })}</div>
        <dl class="kv2" style="grid-template-columns:48px 1fr;font-size:11.5px">
          <dt>Lagna</dt><dd><b class="lagna-c">${SIGNS[c.lagna.sign].abbr}</b> ${num(dms(c.lagna.lon))}</dd>
          <dt>D9</dt><dd><b>${SIGNS[d9.As.sign].abbr}</b> ${num(dmIn(d9.As.deg))}</dd>
          <dt>Moon</dt><dd><b>${SIGNS[c.bodies.Mo.sign].abbr}</b> ${num(dms(c.bodies.Mo.lon))}</dd>
          <dt></dt><dd>${sa(NAK[c.bodies.Mo.nakshatra.index].iast)} ${c.bodies.Mo.nakshatra.pada}</dd>
          <dt>Sun</dt><dd><b>${SIGNS[c.bodies.Su.sign].abbr}</b> ${num(dms(c.bodies.Su.lon))}</dd>
          <dt>Tithi</dt><dd>${sa(`${c.panchanga.paksha === 'krishna' ? 'Kṛṣṇa' : 'Śukla'} ${tN[0]}`)}</dd>
          <dt>Daśā</dt><dd>${v.periods[0].key} <span class="num t3">${fDur(v.balanceYears * v.yearDays, v.yearDays)} left</span></dd></dl></div></div>
      <div><h4>Sensitivity<span class="h-note">±${S.windowMin} min window</span></h4><div class="sens" data-mount="sens"></div>
        <p class="sens-say">Within ±${S.windowMin} min the D1 lagna (${sa(SIGNS[S.lagnaD1[0].value].iast)}) and the Moon’s ${sa('nakṣatra')} (${sa(NAK[S.moonNakPada[0].value.nak].iast)} ${S.moonNakPada[0].value.pada}) hold. The ${sa('navāṃśa')} lagna does not: it is ${sa(SIGNS[S.lagnaD9[0].value].iast)} before <b class="num">${civ(chg[0])}</b> and ${sa(SIGNS[S.lagnaD9[2].value].iast)} after <b class="num">${civ(chg[1])}</b>.</p>
        <div class="callout">${J.ico('warn', 's14')}<span>Read D9 and finer vargas with caution until the time is confirmed — the recorded time is only <b class="num">${truncFixed(chg[1], 1)} min</b> from a D9 boundary.</span></div></div>
    </div></div>
    <div class="sheet-f"><span class="note">${J.ico('lock', 's12')}Stored encrypted in your vault</span><span class="grow"></span><button class="btn ghost">Cancel<kbd>esc</kbd></button><button class="btn primary">Create chart${kbds('⌘', '↵')}</button></div>
  </section>`;
}
function renderSens(el) {
  const c = C1, S = APP.sensitivity; const W = el.clientWidth - 84; const X = (m) => ((m + S.windowMin) / (2 * S.windowMin)) * (W - 1) + 0.5;
  const dt = c.input.dateTime; const base = dt.hour * 3600 + dt.minute * 60 + dt.second;
  const civ = (m, sec = true) => { const t = Math.floor(base + m * 60 + 1e-9); return `${p2(Math.floor(t / 3600))}:${p2(Math.floor((t % 3600) / 60))}${sec ? ':' + p2(t % 60) : ''}`; };
  const chg = S.lagnaD9.slice(1).map((s) => s.from);
  const lane = (label, segs, fmt) => { let g = ''; const h = 18;
    segs.forEach((s) => { const a = X(s.from), b = X(s.to); const cur = s.from <= 0 && 0 < s.to; g += `<rect class="${cur ? 's-c' : 's-a'}" x="${r1(a) + 0.5}" y="0.5" width="${r1(b - a - 1)}" height="${h - 1}" rx="2"/>`;
      const x0 = X(0); const tx = cur ? (x0 - a >= b - x0 ? (a + x0) / 2 : (x0 + b) / 2) : (a + b) / 2;
      if (b - a > 22) g += `<text class="${cur ? 's-ct' : 's-t'}" x="${r1(tx)}" y="12.5" text-anchor="middle">${fmt(s.value)}</text>`; });
    g += `<line class="birth" x1="${Math.round(X(0)) + 0.5}" x2="${Math.round(X(0)) + 0.5}" y1="-2" y2="${h + 2}"/>`;
    return `<div class="sens-row"><span>${label}</span><svg width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" style="overflow:visible">${g}</svg></div>`; };
  let out = lane('D1 lagna', S.lagnaD1, (v) => SIGNS[v].abbr) + lane('D9 lagna', S.lagnaD9, (v) => SIGNS[v].abbr) + lane('Moon', S.moonNakPada, (v) => `${NAK[v.nak].iast} ${v.pada}`);
  // axis: window ends, recorded time, and BOTH D9 boundaries (with seconds)
  let ax = `<text class="tt" x="0" y="11">${civ(-S.windowMin, false)}</text><text class="tt b" x="${r1(X(0))}" y="11" text-anchor="middle">${civ(0, false)}</text><text class="tt" x="${W}" y="11" text-anchor="end">${civ(S.windowMin, false)}</text>`;
  let cx = ''; for (const m of chg) { const x = Math.round(X(m)) + 0.5; cx += `<line class="chg" x1="${x}" x2="${x}" y1="-22" y2="-1"/><text class="tt c" x="${x}" y="11" text-anchor="middle">${civ(m)}</text>`; }
  out += `<div class="sens-row" style="height:18px"><span class="t3">window</span><svg width="${W}" height="14" viewBox="0 0 ${W} 14" style="overflow:visible">${ax}</svg></div>`;
  out += `<div class="sens-row" style="height:18px"><span class="t3">D9 changes</span><svg width="${W}" height="14" viewBox="0 0 ${W} 14" style="overflow:visible">${cx}</svg></div>`;
  el.innerHTML = out;
}

/* ---------------------------------------------------------------------------------------------
   Command palette (06) — rendered over the North workspace
   --------------------------------------------------------------------------------------------- */
function palette() {
  const c = C1, c2 = C2; const d10 = vargaPos(c, 'D10'); const d10b = vargaPos(c2, 'D10');
  const u = (s) => s.replace(/D10/, '<u>D10</u>');
  const k = (...xs) => kbds(...xs);
  const item = (icon, main, sub, keys, on) => `<div class="pal-i" role="option" aria-selected="${!!on}">${J.ico(icon, 's14')}<span class="d"><span>${main}</span><span class="t3">${sub}</span></span><span class="keys">${keys}</span></div>`;
  const ll = SIGN_LORD[d10.As.sign]; const llH = houseOf(d10[ll].sign, d10.As.sign);
  const flags = PLANETS.map((id) => { const s = d10[id].sign; return EXALT_SIGN[id] === s ? `${id} ↑ ${SIGNS[s].abbr}` : DEBIL_SIGN[id] === s ? `${id} ↓ ${SIGNS[s].abbr}` : null; }).filter(Boolean);
  const posRows = ['As', ...PLANETS].map((id) => `<span><b class="${id === 'As' ? 'lagna-c' : ''}">${id}</b> ${SIGNS[d10[id].sign].abbr} <span class="num">${dmIn(d10[id].deg)}</span></span>`).join('');
  return `<div class="scrim"></div><section class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="pal-in">${J.ico('search')}<span class="q">d10</span><span class="caret"></span><span class="grow"></span><span class="scope">in ${esc(c.input.name)} ${k('⇥')} all charts</span></div>
    <div class="pal-body"><div class="pal-list" role="listbox" aria-label="Results">
      <div class="pal-g">Views</div>
      ${item('grid', `${u('D10')} · ${sa('Daśāṃśa')}`, 'show in focused slot, replaces D1', k('↵'), true)}
      ${item('layers', `${u('D10')} in slot 3`, `replaces D9 ${sa('Navāṃśa')}`, k('⌥', '3'))}
      ${item('grid', `Vargas · all 16`, `scroll to ${u('D10')}`, k('2'))}
      ${item('target', 'Lens · Career', `bhāvas 10 · 6 · 2 · 11 with ${u('D10')}`, k('L'))}
      <div class="pal-g">Charts</div>
      ${item('north', esc(c.input.name), `${u('D10')} lagna ${SIGNS[d10.As.sign].abbr} ${dmIn(d10.As.deg)} · this tab`, k('⌘', '1'))}
      ${item('north', esc(c2.input.name), `${u('D10')} lagna ${SIGNS[d10b.As.sign].abbr} ${dmIn(d10b.As.deg)}`, k('⌘', '2'))}
      <div class="pal-g">Commands</div>
      ${item('copy', `Copy ${u('D10')} as SVG`, 'chart only, no notes', k('⌘', '⇧', 'C'))}
      ${item('export', `Add ${u('D10')} to report`, 'Natal summary template', k('⌘', 'P'))}
    </div>
    <div class="pal-prev"><div class="pt"><span>D10</span>${sa('Daśāṃśa')}${deva('दशांश')}<span class="grow"></span><span class="h-note">${sa(METHOD[c.vargas.charts.D10.method])}</span></div>
      <div class="rule">${VARGA.D10[2]} · 3° parts</div>
      <div>${J.chart('north', c, 'D10', 266, { pad: 1, dark: isDark(), tabStop: false, a11y: false, label: 'Preview: D10 Daśāṃśa' })}</div>
      <div class="facts">Lagna <span class="lg num">${SIGNS[d10.As.sign].abbr} ${dmIn(d10.As.deg)}</span> · lord <b>${ll}</b> in ${llH}${flags.length ? ` · ${flags.join(' · ')}` : ''}</div>
      <div class="pgrid">${posRows}</div></div></div>
    <div class="pal-foot"><span>${k('↑', '↓')} move</span><span>${k('↵')} open</span><span>${k('⌘', '↵')} new slot</span><span class="grow"></span><span>Type <code>2031-05</code> to move the time cursor · <code>new …</code> creates a chart · <code>&gt;</code> commands</span><span>${k('esc')}</span></div></section>`;
}

/* ---------------------------------------------------------------------------------------------
   Vargas (08): all 16 Ṣoḍaśavarga charts, compact, titled with name + scheme
   --------------------------------------------------------------------------------------------- */
function vargasScreen(style = 'north') {
  const c = C1; const s = 200;
  const cells = SHODASHA.map((key) => { const nm = VARGA[key]; const pos = vargaPos(c, key);
    return `<div class="vcell"><div class="vcell-h" title="${esc(`${key} ${nm[0]} — ${METHOD[c.vargas.charts[key] ? c.vargas.charts[key].method : 'parashara']} · ${nm[2]}`)}"><span class="k">${key}</span><span class="n">${sa(nm[0])}</span><span class="sch">${sa(nm[2])}</span></div>
      <div class="vchart" data-mount="chart" data-chart="${J.chartJob(style, c, key, s, { pad: 1, dark: isDark(), label: `${key} ${nm[0]}, ${style} Indian, Lagna ${SIGNS[pos.As.sign].en}` })}"></div>${J.srList(c, key)}</div>`; }).join('');
  const vs = c.vargas.vimshopaka.shodasavarga; const ids = PLANETS.filter((id) => vs[id]);
  const vim = `<div class="vcell extra"><div class="vcell-h"><span class="k">Viṃśopaka</span><span class="sch">16 vargas · of 20</span></div><div class="xcard">
      ${ids.map((id) => `<div class="vb"><b>${id}</b><span class="bar">${[5, 10, 15].map((t) => `<s style="left:${t * 5}%"></s>`).join('')}<i style="width:${r1((vs[id].score / 20) * 100)}%"></i></span><span class="r num">${truncFixed(vs[id].score, 2)}</span></div>`).join('')}
      <div class="foot">${sa('Parāśara')} weights · ticks every 5</div></div></div>`;
  const same = `<div class="vcell extra"><div class="vcell-h"><span class="k">Same sign as D1</span><span class="sch">of 16</span></div><div class="xcard">
      ${['As', ...PLANETS].map((id) => { const s0 = id === 'As' ? c.lagna.sign : c.bodies[id].sign; const n = sameAsD1(c, id);
        return `<div class="sd"><b class="${id === 'As' ? 'lg' : ''}">${id}</b><span class="dots" aria-hidden="true">${SHODASHA.map((k) => `<i class="${vargaPos(c, k)[id].sign === s0 ? 'on' : ''}" title="${k}"></i>`).join('')}</span><span class="r num">${n}</span></div>`; }).join('')}
      <div class="foot"><kbd>M</kbd> matrix: every varga sign</div></div></div>`;
  return `<div class="app">${toolbar('c1')}${chartHeader(c, 'Vargas', { kind: 'vargas', style, view: 'grid' })}
    <div class="main noinspector"><main class="canvas" aria-label="Ṣoḍaśavarga"><div class="vgrid">${cells}${vim}${same}</div></main></div>${timebar(c)}${statusbar(c)}</div>`;
}

/* ---------------------------------------------------------------------------------------------
   Mount + main
   --------------------------------------------------------------------------------------------- */
const MOUNTS = {
  chart: (el) => { if (!J.mountChart(el)) return; const cv = el.closest('.canvas'); if (cv) cv.dataset.deg = J.sizeClass(+el.dataset.s).dg ? '1' : '0'; },
  lifeRibbon: (el) => J.renderLifeRibbon(el, C1), changes24: (el) => J.renderChanges24(el, C1), sky: (el) => J.renderSky(el, C1, null),
  actLanes: renderActLanes, dayScroll: renderDayScroll, chog: renderChog, lanes: (el) => renderLanes(el, C1), sens: renderSens,
  treeScroll: (el) => {
    // open with the running AD's children in view: the row after the pinned AD sits flush under the pins
    const rows = [...el.querySelectorAll('.trow:not(.h)')]; const pin2 = el.querySelector('.trow.pin2'); if (!pin2) return;
    const top = (r) => r.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    const pins = [el.querySelector('.trow.h'), el.querySelector('.trow.pin1'), pin2].reduce((s, r) => s + (r ? r.offsetHeight : 0), 0);
    const next = rows[rows.indexOf(pin2) + 1]; if (next) el.scrollTop = Math.round(top(next) - pins); },
};
/** Mounts that draw at a measured width re-draw when their box changes width (window resize, inspector toggle):
    nothing measured is ever CSS-scaled. The shell never takes its width from them (`.app` is minmax(0, 1fr), the
    time-bar strips are contain: inline-size), so a re-draw cannot feed back into the size it was drawn for. */
const BY_WIDTH = new Set(['chart', 'lifeRibbon', 'changes24', 'sky', 'actLanes', 'dayScroll', 'chog', 'lanes', 'sens']);
function runMount(el) { const f = MOUNTS[el.dataset.mount]; if (!f) return; el.dataset.mw = Math.round(el.clientWidth); f(el); }
function afterMount(root) {
  const els = [...root.querySelectorAll('[data-mount]')]; els.forEach(runMount);
  if (!window.ResizeObserver) return;
  let queued = new Set(); const ro = new ResizeObserver((entries) => {
    for (const en of entries) if (Math.round(en.target.clientWidth) !== +en.target.dataset.mw) queued.add(en.target);
    if (queued.size) requestAnimationFrame(() => { const q = queued; queued = new Set(); q.forEach(runMount); });
  });
  els.filter((el) => BY_WIDTH.has(el.dataset.mount)).forEach((el) => ro.observe(el));
}
function selfCheck() {
  for (const c of [C1, C2]) for (const id of ['As', ...PLANETS]) {
    const b = id === 'As' ? c.lagna : c.bodies[id];
    if (Math.trunc(J.norm360(b.lon) / 30) !== b.sign) window.__errors.push(`${id} sign split mismatch`);
    if (houseOf(b.sign, c.lagna.sign) !== c.houses.houseOf[id]) window.__errors.push(`${id} D1 house mismatch`);
    if (Math.floor(b.lon / (40 / 3)) !== b.nakshatra.index) window.__errors.push(`${id} nakshatra mismatch`);
  }
  // overflow audit: no element's text may clip (scrollWidth > clientWidth on nowrap cells is a layout bug)
  // both axes: a cell can clip sideways (nowrap) or, when it hides overflow, vertically (a key cap taller than its
  // line, a squeezed flex row); an intentional overhang on an overflow-visible element (a now tick) is not a clip
  const clipped = [...document.querySelectorAll('.ptable td, .trow > span, .kv dd, .limb .main, .act, .vcell-h, .lrow .who > *, .lrow .two, .slot-h .r2, .calline > div, .xcard .foot, .xcard .sd, .xcard .vb')]
    .filter((e) => e.scrollWidth > e.clientWidth + 1 || (e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== 'visible'));
  window.__verify.clipped = clipped.map((e) => `${e.className}: ${e.textContent.trim().slice(0, 40)} (${e.scrollWidth}×${e.scrollHeight} in ${e.clientWidth}×${e.clientHeight})`);
  // wrap audit: single-line controls (buttons, tabs, pills, keys, headers) never break onto a second line
  const wrapped = [...document.querySelectorAll('.cmdk > span, .btn, .sb-item, .sb-t, .tab, .facet, kbd, .tag, .chip, .eyebrow, .act-h > span, .h-note, .lvl, .ltag, .status > *')].filter((e) => {
    const tops = new Set(); for (const t of e.childNodes) if (t.nodeType === 3 && t.nodeValue.trim()) { const rg = document.createRange(); rg.selectNodeContents(t); for (const q of rg.getClientRects()) if (q.width > 0.5) tops.add(Math.round(q.top)); }
    return tops.size > 1; });
  window.__verify.wrapped = wrapped.map((e) => `${e.className}: ${e.textContent.trim().slice(0, 40)}`);
  for (const w of window.__verify.wrapped) window.__errors.push(`wrapped single-line control ${w}`);
  // squeeze audit: fixed (non-scrolling) panels and the blocks inside them never cut content vertically
  for (const e of document.querySelectorAll('.library, .today, .canvas, .dx-main, .sheet, .palette, .lib-list, .brief, .brief > *, .home-lower, .hl-col, .act-list, .act-lanes, .today > *, .timebar, .status, .toolbar, .xcard, .xcard > *, .lower, .sky'))
    if (e.scrollHeight > e.clientHeight + 1) window.__errors.push(`squeezed: .${String(e.className).split(' ')[0]} needs ${e.scrollHeight} px, has ${e.clientHeight}`);
  // children of a fixed-height card never shrink (flex: none): shrinking clips rows without any overflow showing,
  // while an unshrinkable row that does not fit overflows the card, which the squeeze audit above reports
  for (const e of document.querySelectorAll('.xcard > *')) if (getComputedStyle(e).flexShrink !== '0') window.__errors.push(`squeezable: .${String(e.className).split(' ')[0]} in a fixed card must be flex: none`);
  // shell audit: the window never scrolls sideways, and no chrome row spills past its own box (the defect this
  // catches: a grid track sized by a drawn SVG's min-content pushed the inspector 0.76 px off a 1440 window)
  const de = document.documentElement; if (de.scrollWidth > de.clientWidth) window.__errors.push(`shell: page scrolls sideways by ${de.scrollWidth - de.clientWidth} px at ${de.clientWidth}`);
  for (const e of document.querySelectorAll('.toolbar, .idrow, .viewbar, .slot-h .r1, .legend, .dx-head, .timebar, .chain, .status, .lib-top, .lhead, .lrow, .sidebar, .vcell-h, .bline, .today-h'))
    if (e.scrollWidth > e.clientWidth + 1) window.__errors.push(`spill: .${String(e.className).split(' ')[0]} needs ${e.scrollWidth} px, has ${e.clientWidth}`);
  nowAudit(); hyphenAudit();
  typeAudit(document.getElementById('root'));
}
/** Now-versus-edge audit (all timelines): inside an outlined current segment (.cur-o, or the day scroll's .seg.cur)
    no vertical line may share the outline's stroke width and lane extent, or it reads as a boundary that splits the
    current period in two. Pieces of one line broken around labels are read as one line (same class, same x: their
    union is tested). A now mark there must be the pin (2 px, 3 px past the lane) or a rule running ≥ 3 px past the
    outline at both ends. */
function nowAudit() {
  const E = window.__errors; let n = 0;
  for (const o of document.querySelectorAll('svg .cur-o, svg .seg.cur')) {
    const ox = +o.getAttribute('x'), oy = +o.getAttribute('y'), ow = +o.getAttribute('width'), oh = +o.getAttribute('height'); const osw = parseFloat(getComputedStyle(o).strokeWidth);
    const runs = new Map();
    for (const ln of o.ownerSVGElement.querySelectorAll('line')) {
      const x1 = +ln.getAttribute('x1'); if (x1 !== +ln.getAttribute('x2') || x1 <= ox + 1 || x1 >= ox + ow - 1) continue;
      const k = `${ln.getAttribute('class')}@${x1}`; const ya = Math.min(+ln.getAttribute('y1'), +ln.getAttribute('y2')), yb = Math.max(+ln.getAttribute('y1'), +ln.getAttribute('y2'));
      const r = runs.get(k) || { x1, cls: ln.getAttribute('class'), sw: parseFloat(getComputedStyle(ln).strokeWidth), ya, yb }; r.ya = Math.min(r.ya, ya); r.yb = Math.max(r.yb, yb); runs.set(k, r); }
    for (const r of runs.values()) { if (r.yb <= oy || r.ya >= oy + oh) continue; n++; const overhang = Math.min(oy - r.ya, r.yb - (oy + oh));
      if (Math.abs(r.sw - osw) < 0.5 && overhang < 3) E.push(`now audit: .${r.cls} at x ${r.x1} inside .${String(o.getAttribute('class')).trim().replace(/ +/g, '.')} matches its ${osw} px edge (overhang ${r1(overhang)} px)`); }
    for (const p of o.ownerSVGElement.querySelectorAll('.now-pin')) { const b = p.getBBox(); if (b.x + b.width < ox || b.x > ox + ow) continue; n++;
      if (b.y > oy - 2.5 || b.y + b.height < oy + oh + 2.5) E.push('now audit: the now pin does not overhang the current segment'); }
  }
  window.__verify.nowMarks = n;
}
/** The bundled Inter is patched (tools/patch-inter.py) so `tnum` leaves the hyphen proportional, in prose and between
    figures (where calt first makes it hyphen.case): an ISO date sets as 2027-08-27, not 2027 - 08 - 27. Fails if the
    unpatched face is loaded. Probes at 13 px: ten bare hyphens, and the two hyphens inside a date. */
function hyphenAudit() {
  const m = (t, v) => { const e = document.createElement('span'); e.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-size:13px;font-variant-numeric:${v}`; e.textContent = t; document.body.appendChild(e); const w = e.getBoundingClientRect().width; e.remove(); return w; };
  const prop = m('-', 'normal'), bare = m('----------', 'tabular-nums') / 10, inDate = (m('2027-01-06', 'tabular-nums') - m('20270106', 'tabular-nums')) / 2;
  window.__verify.hyphen = { prop: r1(prop * 100) / 100, bare: r1(bare * 100) / 100, inDate: r1(inDate * 100) / 100, date: r1(m('2027-01-06', 'tabular-nums')) };
  if (Math.abs(bare - prop) > 0.05 || Math.abs(inDate - prop) > 0.05) window.__errors.push(`hyphen audit: tnum hyphen ${r1(bare)} px bare, ${r1(inDate)} px in a date; proportional ${r1(prop)} px (unpatched Inter?)`);
}
/** I1 / I6 type audits (ported to E2E):
    1. lint: no `font` shorthand (it resets font-variant-numeric) in any stylesheet rule or inline style, except `font: inherit`;
    2. every rendered text node holding a digit computes tabular-nums;
    3. no SVG glyph carries a stroke unless it is a knock-out class (.ko .oh .knock .knock-ds) — a stray stroke smears text;
    4. every chart token's rendered advance equals the width the packer assumed (data-w) within 0.25 px. */
function typeAudit(root) {
  const E = window.__errors; const V = (window.__verify.type = { tnumNodes: 0, strokes: 0, widths: 0 });
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; }
    for (const r of rules) for (const m of r.cssText.matchAll(/(?:^|[;{\s])font:\s*([^;}]+)/g)) if (m[1].trim() !== 'inherit') E.push(`I1 lint: font shorthand in “${(r.selectorText || r.cssText).slice(0, 60)}”`); }
  for (const el of root.querySelectorAll('[style]')) if (/(^|;)\s*font\s*:/.test(el.getAttribute('style'))) E.push(`I1 lint: inline font shorthand on <${el.tagName.toLowerCase()}>`);
  const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!/\d/.test(n.nodeValue)) continue; const el = n.parentElement; if (!el || el.closest('.sr-only, title, style, script')) continue;
    V.tnumNodes++; if (!getComputedStyle(el).fontVariantNumeric.includes('tabular-nums')) E.push(`I1: proportional digits in “${n.nodeValue.trim().slice(0, 24)}” (<${el.tagName.toLowerCase()} class="${el.getAttribute('class') || ''}">)`); }
  for (const t of root.querySelectorAll('svg text, svg tspan')) { const cs = getComputedStyle(t); if (cs.stroke === 'none' || parseFloat(cs.strokeWidth) === 0) continue; V.strokes++;
    if (!t.closest('.ko, .oh, .knock, .knock-ds')) E.push(`glyph stroke on “${t.textContent.slice(0, 20)}” (${t.getAttribute('class')})`); }
  for (const t of root.querySelectorAll('svg.chart text[data-w]')) { V.widths++; const w = t.getComputedTextLength(); if (Math.abs(w - +t.dataset.w) > 0.25) E.push(`chart width: “${t.textContent}” renders ${r1(w)} px, packed as ${t.dataset.w}`); }
}
async function main() {
  await Promise.all(['300 12px Inter', '400 12px Inter', '500 12px Inter', '600 12px Inter', '400 12px "Source Serif 4"', '500 12px "Source Serif 4"', '400 12px "Noto Sans Devanagari"', '500 12px "Noto Sans Devanagari"']
    .map((f) => document.fonts.load(f, 'AaĀāśṣṅṇṭḍṛṃ°′″0123456789चंदशा')));
  J.clearMetrics();
  const screen = document.body.dataset.screen; const root = document.getElementById('root'); let html = '';
  if (screen === 'home') html = homeScreen();
  else if (screen === 'ws-north') html = workspace('north');
  else if (screen === 'ws-south') html = workspace('south', { keys: ['D1', 'D9', 'D10'], chips: true, density: 'res', focus: { kind: 'house', h: 10 }, kbdHouse: 10 });
  else if (screen === 'ws-east') html = workspace('east', { focus: { kind: 'graha', id: 'Ve' } });
  else if (screen === 'dashas') html = dashaScreen();
  else if (screen === 'intake') html = homeScreen({ overlay: intakeSheet() });
  else if (screen === 'palette') html = workspace('north', { overlay: palette() });
  else if (screen === 'vargas') html = vargasScreen('north');
  root.innerHTML = html;
  afterMount(root); selfCheck();
  document.documentElement.dataset.ready = '1';
}
Object.assign(J, { workspace, homeScreen, dashaScreen, intakeSheet, palette, vargasScreen, renderLanes, segHitsBox, selfCheck });
main().catch((e) => { window.__errors.push(String((e && e.stack) || e)); });
})();
