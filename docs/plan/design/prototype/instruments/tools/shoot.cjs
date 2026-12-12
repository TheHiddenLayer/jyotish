// Shoot instrument pages: pages × schemes × widths × frames, at 2x, and print each page's __errors / __verify.
// Usage (from the repo root):
//   node_modules/.bin/electron docs/plan/design/prototype/instruments/tools/shoot.cjs --out <dir>
//     [--pages 00-kit,...]        default: every NN-*.html in instruments/
//     [--schemes light,dark]      default: light,dark
//     [--widths 1440,1280]        default: 1440,1280 (height 900, content size)
//     [--frames 0,0.25,0.5,1]     default: none (cold render); with frames each page loads with ?frame=<first> and
//                                 moves with window.__setFrame(f) for the rest (T-MOTION strips)
//     [--query k=v&k2=v2]         extra query (e.g. fault=nodes)
//     [--scale 2]                 device scale factor (default 2, as the DESIGN shots)
// Writes <out>/<page>-<scheme>-<width>[-f<frame>].png and <out>/report.json; exits 1 when any page has __errors.
const { app, BrowserWindow, nativeTheme } = require('electron'); const fs = require('fs'); const path = require('path');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const INST = path.resolve(__dirname, '..');
const out = path.resolve(opt('out', path.join(process.cwd(), 'inst-shots')));
const pages = (opt('pages') ? opt('pages').split(',') : fs.readdirSync(INST).filter((f) => /^\d\d-.*\.html$/.test(f)).map((f) => f.replace(/\.html$/, '')));
const schemes = opt('schemes', 'light,dark').split(','); const widths = opt('widths', '1440,1280').split(',').map(Number);
const frames = opt('frames') ? opt('frames').split(',').map(Number) : [null]; const extra = Object.fromEntries(new URLSearchParams(opt('query', '')));
const scale = Number(opt('scale', '2'));
app.commandLine.appendSwitch('force-device-scale-factor', String(scale));
app.commandLine.appendSwitch('high-dpi-support', '1');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ready(wc) {
  for (let i = 0; i < 200; i++) { if (await wc.executeJavaScript("document.documentElement.dataset.ready === '1'").catch(() => false)) break; await sleep(25); }
  await wc.executeJavaScript('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))');
}
/** A hidden window can hand back an unpainted (uniform) frame right after a theme or size change: repaint and retry. */
function blank(img) { const b = img.toBitmap(); const seen = new Set(); for (let i = 0; i < b.length; i += 4 * 9973) { seen.add(`${b[i]},${b[i + 1]},${b[i + 2]}`); if (seen.size > 3) return false; } return true; }
async function capture(win) {
  let img; for (let t = 0; t < 8; t++) { img = await win.webContents.capturePage(); if (!blank(img)) return img; win.webContents.invalidate(); await sleep(150 + 100 * t); }
  console.log('  warning: capture still uniform after 8 tries'); return img;
}
const SUMMARY = `(() => { const V = window.__verify || {}; const I = V.instruments || {};
  return { errors: window.__errors.slice(), instruments: Object.fromEntries(Object.entries(I).map(([k, v]) => [k, { texts: v.texts, strokes: v.strokes, overlaps: v.overlaps, clipped: v.clipped, crossings: v.crossings,
    angleErrMax: v.angleErrMax, timeErrMax: v.timeErrMax, widthErrMax: v.widthErrMax, planDriftMax: v.planDriftMax, unregistered: v.unregistered, nodes: v.nodes, eqChecked: v.eqChecked,
    counts: v.counts, checks: v.checks, withheld: v.withheld, paintMs: v.paintMs, frames: (v.frameMs || []).length }])),
    page: { clipped: (V.clipped || []).length, wrapped: (V.wrapped || []).length, nowMarks: V.nowMarks, hyphen: V.hyphen, type: V.type, charts: V.charts, chartProblems: (V.problems || []).length, dataOk: V.dataOk },
    size: [innerWidth, innerHeight, devicePixelRatio] }; })()`;
app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true }); const report = []; let bad = 0;
  for (const scheme of schemes) {
    nativeTheme.themeSource = scheme;
    for (const width of widths) {
      const win = new BrowserWindow({ show: false, width, height: 900, useContentSize: true, webPreferences: { backgroundThrottling: false } });
      for (const page of pages) {
        for (let k = 0; k < frames.length; k++) {
          const fr = frames[k];
          if (k === 0) { const query = { scheme, ...extra, ...(fr !== null ? { frame: String(fr) } : {}) };
            for (let t = 0; t < 3; t++) { try { await win.loadFile(path.join(INST, `${page}.html`), { query }); break; } catch (e) { await sleep(300); } }
            await ready(win.webContents); }
          else { await win.webContents.executeJavaScript(`window.__setFrame(${fr})`); await win.webContents.executeJavaScript('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); }
          const name = `${page}-${scheme}-${width}${fr !== null ? `-f${fr}` : ''}`;
          const img = await capture(win); fs.writeFileSync(path.join(out, `${name}.png`), img.toPNG());
          const info = await win.webContents.executeJavaScript(SUMMARY).catch((e) => ({ errors: [`summary failed: ${e}`] }));
          const sz = img.getSize(); info.png = [sz.width, sz.height]; info.name = name; report.push(info);
          if (info.errors.length) bad++;
          console.log(`${name}  errors ${info.errors.length}${info.errors.length ? '  ' + JSON.stringify(info.errors.slice(0, 8)) : ''}`);
          for (const [id, v] of Object.entries(info.instruments || {})) console.log(`  ${id}: texts ${v.texts} strokes ${v.strokes} overlaps ${v.overlaps} clipped ${v.clipped} crossings ${v.crossings} angleErr ${v.angleErrMax} timeErr ${v.timeErrMax} widthErr ${v.widthErrMax && v.widthErrMax.toFixed(3)} drift ${v.planDriftMax && v.planDriftMax.toFixed(3)} unreg ${v.unregistered} nodes ${v.nodes} T-EQ ${v.eqChecked} withheld ${v.withheld || '-'} paint ${v.paintMs} ms`);
          console.log(`  page: ${JSON.stringify(info.page)} png ${info.png}`);
        }
      }
      win.destroy();
    }
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  console.log(`${report.length} shots, ${bad} with errors → ${out}`);
  app.exit(bad ? 1 : 0);
});
