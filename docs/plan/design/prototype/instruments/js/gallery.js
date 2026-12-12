/* =============================================================================================
   Instruments gallery (index.html). The ten Tier 1 prototypes (INSTRUMENTS.md §2) in the Observatory shell: the view
   bar lists them in surface order, each with its section's digit (the app's view key), and opens its page; the canvas
   shows one card per instrument with its question (INSTRUMENTS.md, verbatim), where it sits beside the traditional
   view, and a picture of its page's canvas (thumbs/, written by tools/thumbs.cjs at 1440 × 900).
   The gallery draws no astrology: the shell (identity row, time bar, status bar) is components.js on CHART1, and the
   only check it runs on data is the oracle's own (INST.meta). It fails closed on a missing or failed thumbnail.
   Keys: 1–8 move to that surface's card (again: the next card on the same surface), arrows move between cards,
   Enter opens. Hover reveals the card and its view-bar tab together; click opens.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window; const c = J.C1; const { esc, sa, deva } = J;
const T = window.THUMBS || null; const META = (window.INST || {}).meta;
const err = (m) => window.__errors.push(m);
const V = (window.__verify.gallery = { cards: 0, tabs: 0, thumbs: { expected: 0, loaded: 0, failed: [] }, rows: [] });

/* Surface order is the app's view order (1 Overview … 8 Pañcāṅga), then the Intake sheet (⌘N). Questions are
   INSTRUMENTS.md §2 "Question" verbatim; `where` is the instrument's placement beside its traditional companion. */
const G = [
  { slug: '08-bhavesha-web', id: 'T1-08', name: ['Bhāveśa', 'Web'], deva: 'भावेश', key: '1', surface: ['Overview'], query: 'slot2=bhavesha',
    q: 'Where does the lord of each bhāva sit, which bhāvas feed which, where do the chains of lordship end, and which lords fall 6/8/12 from their own house?',
    where: 'A choice of the third chart card (D9 by default); D1 and Candra keep the first two.' },
  { slug: '04-varga-strata', id: 'T1-04', name: ['Varga', 'Strata'], deva: 'वर्ग', key: '2', surface: ['Vargas'], query: 'view=strata',
    q: 'For each graha, which vargas carry its Viṃśopaka score and which pull it down, and how does the score add up?',
    where: 'The third segment of Grid · Matrix · Strata; Grid stays the default.' },
  { slug: '02-bhava-river', id: 'T1-02', name: ['Bhāva', 'River'], deva: 'भाव', key: '3', surface: ['Daśā'], query: 'lanes=bhava',
    q: 'In which Mahā-, Antar- and Pratyantardaśā does the running lord <b>rule or occupy</b> bhāva X, when are Guru and Śani transiting or aspecting X, and how sure are those dates?',
    where: 'The second segment of the lanes panel’s Periods · Bhāva; Periods stays the default, the treegrid below.' },
  { slug: '03-gocara-strands', id: 'T1-03', name: ['Gocara', 'Strands'], deva: 'गोचर', key: '4', surface: ['Transit'], query: 'view=strands',
    q: 'Over the next two years, when does each slow graha cross the natal Moon (and Lagna), how strong is it there by its own aṣṭakavarga, where does it turn retrograde, and when do Śani’s Moon-counted zones begin and end?',
    where: 'The second segment of Traditional · Strands, with the cakra and the ledger; Traditional stays the default.' },
  { slug: '05-kakshya-field', id: 'T1-05', name: ['Kakṣyā', 'Field'], deva: 'कक्ष्या', key: '5', surface: ['Strength', 'Aṣṭakavarga'],
    q: 'Where in the zodiac does each graha carry bindus, slot by slot, and when a graha transits a sign, is the 3°45′ kakṣyā it is in one that gave it a bindu?',
    where: 'Beside the aṣṭakavarga grid and the prastāra table.' },
  { slug: '10-suryantara-dial', id: 'T1-10', name: ['Sūryāntara', 'Dial'], deva: 'सूर्यान्तर', key: '5', surface: ['Strength', 'Gati'],
    q: 'How far is each graha from the Sun, and where in its own cycle with the Sun is it: near combustion, near its retrograde, on the near or far side?',
    where: 'Beside the motion table: From Sun, Motion, C, R, Ceṣṭā.' },
  { slug: '09-yoga-figures', id: 'T1-09', name: ['Yoga', 'Figures'], deva: 'योग', key: '6', surface: ['Yogas'],
    q: 'For the yoga selected, which grahas and bhāvas make it, which condition passes or fails, and what would cancel it?',
    where: 'Drawn on the chart’s own D1, between the yoga list and the clause table.' },
  { slug: '07-karaka-ladder', id: 'T1-07', name: ['Kāraka', 'Ladder'], deva: 'कारक', key: '7', surface: ['Jaimini'],
    q: 'How far apart are the grahas that decide the Cara kārakas, and could the Ātmakāraka (or any rank) swap within the birth-time tolerance?',
    where: 'Shares its rows with the Cara kāraka table.' },
  { slug: '01-pancanga-orrery', id: 'T1-01', name: ['Pañcāṅga', 'Orrery'], deva: 'पञ्चाङ्ग', key: '8', surface: ['Pañcāṅga'],
    q: 'Where are we in the lunation, which of the five limbs runs now and how much of it is left, and which tithis, nakṣatras and yogas of this cycle are kṣaya (no sunrise) or vṛddhi (two sunrises)?',
    where: 'Beside the limb list, the day scroll and the calendar lines.' },
  { slug: '06-sandhi-ladder', id: 'T1-06', name: ['Sandhi', 'Ladder'], deva: 'सन्धि', keys: ['⌘', 'N'], surface: ['Intake'],
    q: 'Within the birth time’s tolerance, which facts of this chart could change, at which clock times, and for how long does each recorded value hold?',
    where: 'Intake opens into Overview, with three linked chart slots.' },
];

const scheme = () => document.documentElement.dataset.theme;
const href = (g) => `${g.slug}.html?${new URLSearchParams(`scheme=${scheme()}${g.query ? `&${g.query}` : ''}`)}`;
const nameHtml = (g) => `<span class="nm">${sa(g.name[0])} ${esc(g.name[1])}</span>`;
const nameTxt = (g) => g.name.join(' ');
const surfHtml = (g) => g.surface.map((s) => sa(s)).join('<span class="sep">·</span>');
const surfTxt = (g) => g.surface.join(' · ');
const keyTxt = (g) => (g.key || g.keys.join(''));
const keyHtml = (g) => (g.key ? `<kbd>${esc(g.key)}</kbd>` : J.kbds(...g.keys));
/** ?fault=thumb points the first card at a picture that does not exist (the fail-closed state, for review). */
const FAULT = new URLSearchParams(location.search).get('fault');
/** A picture counts only if tools/thumbs.cjs shot the page at the query the card opens (the instrument it names). */
const sameQuery = (g, p) => (p && p.query) === (g.query || '');
const thumbOf = (g) => { const p = T && T.pages && T.pages[g.slug]; if (!(p && p.png && p.png[scheme()] && sameQuery(g, p))) return null;
  return { src: FAULT === 'thumb' && g === G[0] ? `thumbs/${g.slug}-${scheme()}-missing.png` : `thumbs/${g.slug}-${scheme()}.png`, wh: p.png[scheme()] }; };

/* ---------------------------------------------------------------------------------------------
   Header: the chart header (identity row) with the view bar's section tabs replaced by the instruments
   --------------------------------------------------------------------------------------------- */
function header() {
  const h = J.chartHeader(c, '', { kind: 'overview', style: 'north' }); const i = h.indexOf('<div class="viewbar">');
  if (i < 0) { err('gallery: chartHeader has no view bar'); return h; }
  const tabs = G.map((g) => `${g.key ? '' : '<span class="vdiv" aria-hidden="true"></span>'}<a class="sec" href="${esc(href(g))}" data-slug="${g.slug}"${g.key ? ` aria-keyshortcuts="${g.key}"` : ''} title="${esc(`${surfTxt(g)} (${keyTxt(g)}) · ${nameTxt(g)}`)}">${keyHtml(g)}${nameHtml(g)}</a>`).join('');
  // Scheme: icon-only (sun, moon), so the ten tabs keep their room at 1440; the word is the button's name and title.
  const right = `<div class="seg gscheme" role="radiogroup" aria-label="Scheme">${[['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']].map(([v, t, ic]) =>
    `<button role="radio" data-scheme="${v}" aria-checked="${v === scheme()}" aria-label="${t}" title="${t} scheme (this gallery and the pages it opens)">${J.ico(ic, 's12')}</button>`).join('')}</div>`;
  return `${h.slice(0, i)}<div class="viewbar"><nav class="gnav" aria-label="Instruments by surface">${tabs}</nav><span class="grow"></span>${right}</div></section>`;
}

/* ---------------------------------------------------------------------------------------------
   Cards
   --------------------------------------------------------------------------------------------- */
function shotHtml(g) {
  const th = thumbOf(g); const p = T && T.pages && T.pages[g.slug];
  if (th) return `<img src="${esc(th.src)}" width="${th.wh[0]}" height="${th.wh[1]}" alt="" decoding="sync">`;
  const n = p && p.errors && p.errors[scheme()]; const inst = p && p.instruments && p.instruments[scheme()];
  const why = !T ? 'thumbs/thumbs.js is missing' : !p ? 'this page was never shot' : !sameQuery(g, p) ? `it was shot ${p.query ? `at ?${p.query}` : 'with no query'}, and the card opens ${g.query ? `?${g.query}` : 'the page with no query'}`
    : n ? `the page had ${n} error${n === 1 ? '' : 's'} when it was shot` : inst && !inst.length ? 'its canvas drew no instrument when it was shot' : 'the page was not shot in this scheme';
  return `<div class="empty err" role="alert">${J.ico('x', 's14')}<span><b>No picture:</b> ${esc(why)}. Run tools/thumbs.cjs.</span></div>`;
}
function card(g, k) {
  return `<li class="gcard" data-slug="${g.slug}" data-k="${k}">
    <div class="g-r1">${keyHtml(g)}<h2 class="g-t"><a class="g-link" href="${esc(href(g))}" aria-describedby="gs-${g.slug} gq-${g.slug} gw-${g.slug}">${nameHtml(g)}</a>${deva(g.deva)}</h2></div>
    <div class="g-r2"><span class="g-sf" id="gs-${g.slug}">${surfHtml(g)}</span><span class="grow"></span><span class="g-id num">${g.id}</span></div>
    <div class="g-shot">${shotHtml(g)}</div>
    <p class="g-q" id="gq-${g.slug}">${g.q.replace(/<(?!\/?b>)/g, '&lt;')}</p>
    <p class="g-w" id="gw-${g.slug}">${g.where.replace(/</g, '&lt;')}</p></li>`;
}

/* The canvas foot: the gallery's own provenance line, in the instrument rule-line grammar (§1.9). The visible words fit
   the 1280 canvas (the longer account is the title); data-role puts the line in the page's clipped audit (kit.js
   CLIP_SCOPE), which measures it in fractions, so a cut line is an error at every width. */
function checks() {
  const pages = G.map((g) => ({ g, p: T && T.pages && T.pages[g.slug] }));
  const shot = pages.filter(({ g, p }) => p && p.png && p.png.light && p.png.dark && !p.errors.light && !p.errors.dark && sameQuery(g, p));
  const miss = pages.filter((x) => !shot.includes(x)).map(({ g }) => g.slug);
  const out = [K.rule.check(`Pictures ${shot.length}/${G.length}`, !miss.length, miss.length
    ? `tools/thumbs.cjs did not find these pages clean (empty __errors and an instrument drawn, at the card's query, in light and dark at 1440 × 900): ${miss.join(', ')}`
    : 'tools/thumbs.cjs found every page clean (empty __errors and an instrument drawn, at the card\'s query) in light and dark at 1440 × 900 when it shot them')];
  if (META) out.push(K.rule.STD.oracle(META)); else out.push(K.rule.check('Oracle', false, 'data/meta.js is missing'));
  return out;
}
function foot(cks) {
  const ok = cks.map((k) => `<span class="rl-chk${k.ok ? '' : ' fail'}" title="${esc(k.detail || k.label)}"><b>${esc(k.label)}</b>${J.ico(k.ok ? 'check' : 'x', 's10')}</span>`).join('');
  return `<div class="ic-rule" data-rule="gallery" data-role="foot"><span class="rl-what" title="Gallery · design references (frozen) · ten Tier 1 instruments in surface order; each is a lens beside the traditional view it serves, never in its place (INSTRUMENTS.md §1.1, §2) · the Pictures check says only that each page was shot clean; gate and convergence state: INSTRUMENTS-PORT.md §9.2"><span class="rl-k">Gallery</span><span class="rl-dot">·</span>design references (frozen)<span class="rl-dot">·</span>gate and convergence state: INSTRUMENTS-PORT.md §9.2</span><span class="grow"></span><span class="rl-checks" aria-label="Checks">${ok}</span></div>`;
}

function build() {
  const cks = checks(); for (const k of cks) if (!k.ok) err(`gallery check failed: ${k.label}: ${k.detail}`);
  V.checks = cks.map((k) => ({ label: k.label, ok: k.ok }));
  const canvas = `<ol class="ggrid" aria-label="Instruments">${G.map(card).join('')}</ol>${foot(cks)}`;
  return `<div class="app">${J.toolbar('c1')}${header()}
    <div class="main noinspector"><main class="canvas" aria-label="Instruments gallery">${canvas}</main></div>${J.timebar(c)}${J.statusbar(c)}</div>`;
}

/* ---------------------------------------------------------------------------------------------
   Behaviour: reveal (hover / focus) links a card and its tab; keys; the scheme switch re-targets every link and picture
   --------------------------------------------------------------------------------------------- */
function wire(root) {
  const bySlug = (s) => root.querySelectorAll(`[data-slug="${s}"]`);
  let rv = null; const reveal = (s) => { if (s === rv) return; if (rv) bySlug(rv).forEach((e) => e.classList.remove('rv')); rv = s; if (s) bySlug(s).forEach((e) => e.classList.add('rv')); };
  root.addEventListener('pointerover', (e) => { const t = e.target.closest('.gcard, a.sec[data-slug]'); reveal(t ? t.dataset.slug : null); });
  root.addEventListener('pointerleave', () => reveal(null));
  root.addEventListener('focusin', (e) => { const t = e.target.closest('.gcard, a.sec[data-slug]'); reveal(t ? t.dataset.slug : null); });
  const links = () => [...root.querySelectorAll('.gcard .g-link')];
  const go = (L, k) => { L[k].focus(); reveal(G[k].slug); };   // reveal here too: focusin is not sent while the window lacks focus
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const L = links(); const at = L.indexOf(document.activeElement);
    if (/^[1-8]$/.test(e.key)) { const same = G.map((g, k) => (g.key === e.key ? k : -1)).filter((k) => k >= 0); if (!same.length) return;
      const nx = same.includes(at) ? same[(same.indexOf(at) + 1) % same.length] : same[0]; go(L, nx); e.preventDefault(); return; }
    if (at < 0) return; const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 }[e.key]; if (!step) return;
    const nx = at + step; if (nx >= 0 && nx < L.length) { go(L, nx); e.preventDefault(); }
  });
  root.addEventListener('click', (e) => { const b = e.target.closest('.gscheme button'); if (!b) return;
    const s = b.dataset.scheme; if (s === scheme()) return;
    document.documentElement.dataset.theme = s; const qs = new URLSearchParams(location.search); qs.set('scheme', s); history.replaceState(null, '', `?${qs}`);
    b.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    for (const g of G) { for (const a of root.querySelectorAll(`[data-slug="${g.slug}"] .g-link, a.sec[data-slug="${g.slug}"]`)) a.setAttribute('href', href(g));
      root.querySelector(`.gcard[data-slug="${g.slug}"] .g-shot`).innerHTML = shotHtml(g); }
    for (const el of root.querySelectorAll('.timebar [data-mount]')) K.MOUNTS[el.dataset.mount](el);
    pictures(root).then(() => audit(root));
  });
}

/** Wait for every picture to decode; a picture that fails is an error (fail closed, the card says why). */
function pictures(root) {
  const imgs = [...root.querySelectorAll('.g-shot img')]; V.thumbs = { expected: G.length, loaded: 0, failed: [] };
  return Promise.all(imgs.map((im) => im.decode().then(() => { V.thumbs.loaded++; }, () => { const g = G.find((x) => im.closest(`[data-slug="${x.slug}"]`)); V.thumbs.failed.push(g ? g.slug : im.src);
    err(`gallery: picture ${im.getAttribute('src')} did not load`); im.closest('.g-shot').innerHTML = `<div class="empty err" role="alert">${J.ico('x', 's14')}<span><b>No picture:</b> ${esc(im.getAttribute('src'))} did not load. Run tools/thumbs.cjs.</span></div>`; })))
    .then(() => { if (V.thumbs.loaded + V.thumbs.failed.length !== G.length) err(`gallery: ${G.length - V.thumbs.loaded - V.thumbs.failed.length} cards have no picture`); });
}

/** The gallery's own audit, on top of the page audits (K.audit.page): every card holds its five rows without
    overflow, the single-line rows never spill, the shot well keeps a usable height, and the tabs fit the view bar. */
function audit(root) {
  const R = (e) => e.getBoundingClientRect(); V.rows = [];
  const cards = [...root.querySelectorAll('.gcard')]; V.cards = cards.length; V.tabs = root.querySelectorAll('.gnav a.sec').length;
  if (V.cards !== G.length || V.tabs !== G.length) err(`gallery: ${V.cards} cards and ${V.tabs} tabs; expected ${G.length} of each`);
  for (const cd of cards) {
    const s = cd.dataset.slug; const box = R(cd); const shot = cd.querySelector('.g-shot');
    for (const el of cd.querySelectorAll('.g-r1, .g-r2')) if (el.scrollWidth > el.clientWidth + 0.5) err(`gallery: ${s} ${el.className} spills (${el.scrollWidth} in ${el.clientWidth})`);
    for (const el of cd.querySelectorAll('.g-r1, .g-r2, .g-shot, .g-q, .g-w')) { const b = R(el); if (b.bottom > box.bottom - 12 + 0.5 || b.top < box.top + 12 - 0.5) err(`gallery: ${s} ${el.className} leaves the card's content box`); }
    const q = R(cd.querySelector('.g-q')), w = R(cd.querySelector('.g-w')); if (w.top < q.bottom + 8 - 0.5) err(`gallery: ${s} placement line overlaps the question`);
    if (shot.clientHeight < 96) err(`gallery: ${s} shot well is ${shot.clientHeight} px high (min 96)`);
    V.rows.push({ slug: s, w: Math.round(box.width), h: Math.round(box.height), shot: [shot.clientWidth, shot.clientHeight], q: Math.round(q.height), where: Math.round(w.height) });
  }
  const nav = root.querySelector('.gnav'), vb = root.querySelector('.viewbar');
  if (nav && nav.scrollWidth > nav.clientWidth + 0.5) err(`gallery: the instrument tabs need ${nav.scrollWidth} px, have ${nav.clientWidth}`);
  if (vb && vb.scrollWidth > vb.clientWidth + 1) err(`gallery: the view bar needs ${vb.scrollWidth} px, has ${vb.clientWidth}`);
  V.viewbar = { tabs: nav ? nav.scrollWidth : 0, room: nav ? nav.clientWidth : 0, bar: vb ? vb.clientWidth : 0 };
}

/* Boot: fonts, the page, the mounts (time bar), every picture decoded, then the page audits and the gallery's; ready. */
(async function boot() {
  try {
    await K.fonts(); const root = document.getElementById('root'); root.innerHTML = build(); K.mountAll(root); wire(root);
    await pictures(root); K.audit.page(root); audit(root);
    window.__verify.dataOk = !!(META && META.ok); if (!window.__verify.dataOk) err('data: INST.meta missing or a gen.py cross-check failed (run tools/gen.py)');
    window.__verify.readyMs = Math.round(performance.now() * 10) / 10; document.documentElement.dataset.ready = '1';
  } catch (e) { err(String((e && e.stack) || e)); document.documentElement.dataset.ready = '1'; }
})();
})();
