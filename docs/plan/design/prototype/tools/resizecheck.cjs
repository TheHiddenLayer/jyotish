// Usage: electron resizecheck.cjs <html> <w0> <w1> [scheme] — load at w0, live-resize to w1, then compare every
// measured mount against a fresh load at w1 (the ResizeObserver re-draw must equal a cold render) + shell overflow
const { app, BrowserWindow } = require('electron'); const path = require('path');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !a.endsWith('resizecheck.cjs'));
const [file, w0, w1, scheme = 'light'] = args;
const SNAP = `(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,
  mounts:[...document.querySelectorAll('[data-mount]')].filter(e=>e.dataset.mount!=='treeScroll').map(e=>e.dataset.mount+':'+(e.dataset.s||'')+':'+(e.querySelector('svg')?e.querySelector('svg').getAttribute('width'):'-')),
  err:window.__errors.slice()}))()`;
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const load = async (w) => { const win = new BrowserWindow({ show: false, width: +w, height: 900, useContentSize: true }); await win.loadFile(path.resolve(file), { query: { scheme } });
    await new Promise((r) => setTimeout(r, 600)); await win.webContents.executeJavaScript('document.fonts.ready.then(()=>1)'); return win; };
  const a = await load(w0); a.setContentSize(+w1, 900); await new Promise((r) => setTimeout(r, 800));
  const live = await a.webContents.executeJavaScript(SNAP); const b = await load(w1); const cold = await b.webContents.executeJavaScript(SNAP);
  const same = JSON.stringify(live.mounts) === JSON.stringify(cold.mounts);
  console.log(`${path.basename(file)} ${w0}→${w1}: live ${live.sw}/${live.cw} · mounts ${same ? 'match a cold render' : 'DIFFER'}`);
  if (!same) console.log(' live', live.mounts.join(' '), '\n cold', cold.mounts.join(' '));
  if (live.err.length) console.log(' errors', live.err);
  app.quit();
});
