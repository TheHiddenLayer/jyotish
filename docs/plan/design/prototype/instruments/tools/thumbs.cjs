// Gallery thumbnails: each instrument page's canvas at 1440×900 (2x), light and dark, for index.html.
// Usage (from the repo root):
//   node_modules/.bin/electron docs/plan/design/prototype/instruments/tools/thumbs.cjs [--pages 01-pancanga-orrery,...]
// Writes thumbs/<page>-<scheme>.png (the page's .canvas box, 10 px canvas padding included, scaled to THUMB_W px wide)
// and thumbs/thumbs.js (window.THUMBS: what was shot, at which query, and each page's __errors count). A page that has
// __errors is not shot: its old thumbnail is removed and the gallery shows that page as failed. So is a page whose
// canvas, at the query shot, draws no visible instrument (no `svg.inst` with an area): its picture would show only the
// traditional view, not the instrument the card names. Exits 1 if any page failed. The query per page is the page's
// own (VIEW below), and index.html's card for the page opens that same query (gallery.js checks the two agree).
const { app, BrowserWindow, nativeTheme } = require('electron'); const fs = require('fs'); const path = require('path');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const INST = path.resolve(__dirname, '..'); const OUT = path.join(INST, 'thumbs');
const ALL = fs.readdirSync(INST).filter((f) => /^\d\d-.*\.html$/.test(f) && !f.startsWith('00-')).map((f) => f.replace(/\.html$/, '')).sort();
const pages = opt('pages') ? opt('pages').split(',') : ALL;
/** Tradition first (I1): where a page opens on its traditional view, the thumbnail is taken at the page's own declared
    instrumentView (K.boot), which must equal the entry here: the Daśā lanes panel opens on Periods (R11; ?lanes=bhava is
    the River), Transit on the gocara table (?view=strands), Vargas on Grid (?view=strata), and Overview's third chart
    card on D9 (?slot2=bhavesha puts the web there, R4). The Orrery's declared view (?view=sun) is a second frame of an
    instrument its default already draws, so it is not used here. */
const VIEW = { '02-bhava-river': { lanes: 'bhava' }, '03-gocara-strands': { view: 'strands' }, '04-varga-strata': { view: 'strata' }, '08-bhavesha-web': { slot2: 'bhavesha' } };
/** The instrument each card names: its svg.inst card id must be drawn, visible, in the canvas at the query shot. */
const NAMED = { '01-pancanga-orrery': 'icb-orrery', '02-bhava-river': 'icb-bhava-river', '03-gocara-strands': 'icb-gocara', '04-varga-strata': 'icb-strata',
  '05-kakshya-field': 'icb-kakshya', '06-sandhi-ladder': 'icb-sandhi', '07-karaka-ladder': 'icb-karaka', '08-bhavesha-web': 'icb-bhavesha',
  '09-yoga-figures': 'icb-yogaFig', '10-suryantara-dial': 'icb-suryantara' };
const W = 1440, H = 900, SCALE = 2, THUMB_W = 560;
/** The gate's frozen clock (tools/gate.cjs FROZEN, I5): Date only; pages draw "now" from their data. */
const FROZEN = Date.UTC(2026, 11, 8, 6, 30, 0);
function freeze(T) { const RD = Date; function FD(...a) { if (!new.target) return new RD(T).toString(); return a.length ? new RD(...a) : new RD(T); }
  FD.prototype = RD.prototype; FD.now = () => T; FD.UTC = RD.UTC; FD.parse = RD.parse; window.Date = FD; }
app.commandLine.appendSwitch('force-device-scale-factor', String(SCALE));
app.commandLine.appendSwitch('high-dpi-support', '1');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ready(wc) {
  for (let i = 0; i < 400; i++) { if (await wc.executeJavaScript("document.documentElement.dataset.ready === '1'").catch(() => false)) break; await sleep(25); }
  await wc.executeJavaScript('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))');
}
function blank(img) { const b = img.toBitmap(); const seen = new Set(); for (let i = 0; i < b.length; i += 4 * 9973) { seen.add(`${b[i]},${b[i + 1]},${b[i + 2]}`); if (seen.size > 3) return false; } return true; }
async function capture(win, rect) {
  let img; for (let t = 0; t < 8; t++) { img = await win.webContents.capturePage(rect); if (!blank(img)) return img; win.webContents.invalidate(); await sleep(150 + 100 * t); }
  return img;
}
app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const prev = fs.existsSync(path.join(OUT, 'thumbs.js')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'thumbs.js'), 'utf8').replace(/^[\s\S]*?window\.THUMBS = /, '').replace(/;\s*$/, '')) : { pages: {} };
  const man = { generator: 'tools/thumbs.cjs', window: [W, H], scale: SCALE, thumbWidth: THUMB_W, pages: { ...prev.pages } };
  let bad = 0;
  for (const page of pages) man.pages[page] = { query: new URLSearchParams(VIEW[page] || {}).toString(), png: {}, errors: {}, instruments: {} };
  for (const scheme of ['light', 'dark']) {
    nativeTheme.themeSource = scheme;
    // As the gate: a fresh in-memory storage partition (no card collapsed by an earlier session) and the gate's frozen clock
    const win = new BrowserWindow({ show: false, width: W, height: H, useContentSize: true, webPreferences: { backgroundThrottling: false, partition: `thumbs-${process.pid}-${scheme}` } });
    await win.loadURL('about:blank'); win.webContents.debugger.attach('1.3'); await win.webContents.debugger.sendCommand('Page.enable');
    await win.webContents.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: `(${freeze.toString()})(${FROZEN});` });
    for (const page of pages) {
      const m = man.pages[page]; const file = path.join(OUT, `${page}-${scheme}.png`);
      for (let t = 0; t < 3; t++) { try { await win.loadFile(path.join(INST, `${page}.html`), { query: { scheme, ...(VIEW[page] || {}) } }); break; } catch (e) { await sleep(300); } }
      await ready(win.webContents);
      const info = await win.webContents.executeJavaScript(`(() => { const c = document.querySelector('.canvas'); const b = c ? c.getBoundingClientRect() : null;
        const inst = c ? [...c.querySelectorAll('svg.inst')].filter((s) => { const r = s.getBoundingClientRect(); const x0 = Math.max(r.left, b.left), x1 = Math.min(r.right, b.right), y0 = Math.max(r.top, b.top), y1 = Math.min(r.bottom, b.bottom);
          return x1 - x0 >= 48 && y1 - y0 >= 48 && getComputedStyle(s).visibility !== 'hidden'; }).map((s) => (s.closest('[id]') || s).id) : [];
        return { errors: window.__errors.slice(0, 6), n: window.__errors.length, rect: b && [b.x, b.y, b.width, b.height].map(Math.round), inst, title: document.title,
          iv: (window.__verify && window.__verify.state && window.__verify.state.instrumentView) || null }; })()`);
      m.errors[scheme] = info.n; m.instruments[scheme] = info.inst;
      const why = [];
      if (info.n) why.push(`${info.n} errors ${JSON.stringify(info.errors)}`);
      if (!info.rect) why.push('no .canvas');
      if (!info.inst.includes(NAMED[page])) why.push(`the named instrument ${NAMED[page] || '(none listed in NAMED)'} is not drawn in the canvas at this query (drawn: ${info.inst.join(', ') || 'none'})`);
      if (VIEW[page] && JSON.stringify(VIEW[page]) !== JSON.stringify(info.iv)) why.push(`VIEW ${JSON.stringify(VIEW[page])} is not the page's declared instrumentView ${JSON.stringify(info.iv)}`);
      if (why.length) { bad++; if (fs.existsSync(file)) fs.rmSync(file); delete m.png[scheme];
        console.log(`${page} ${scheme}: NOT SHOT: ${why.join('; ')}`); continue; }
      const [x, y, w, h] = info.rect; m.canvas = info.rect;
      const img = (await capture(win, { x, y, width: w, height: h })).resize({ width: THUMB_W, quality: 'best' });
      fs.writeFileSync(file, img.toPNG()); const sz = img.getSize(); m.png[scheme] = [sz.width, sz.height];
      console.log(`${page} ${scheme}: canvas ${info.rect.join(',')} → ${sz.width}×${sz.height} · ${info.inst.join(', ')}`);
    }
    win.destroy();
  }
  fs.writeFileSync(path.join(OUT, 'thumbs.js'), `/* generated by tools/thumbs.cjs, do not edit */\nwindow.THUMBS = ${JSON.stringify(man)};\n`);
  console.log(`${pages.length} pages × 2 schemes, ${bad} not shot → ${OUT}`);
  app.exit(bad ? 1 : 0);
});
