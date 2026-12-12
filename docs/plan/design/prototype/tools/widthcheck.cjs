// Usage: electron widthcheck.cjs <dir> <names comma|all> <widths comma> [schemes comma]
// Reports documentElement scrollWidth vs clientWidth, .app width, and any element whose right edge exceeds the viewport.
const { app, BrowserWindow, nativeTheme } = require('electron'); const fs = require('fs'); const path = require('path');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !a.endsWith('widthcheck.cjs'));
const [dir, namesArg, widthsArg, schemesArg] = args;
const names = namesArg && namesArg !== 'all' ? namesArg.split(',') : fs.readdirSync(dir).filter((f) => /^\d\d-.*\.html$/.test(f)).map((f) => f.replace('.html', ''));
const widths = (widthsArg || '1440').split(',').map(Number);
const schemes = schemesArg ? schemesArg.split(',') : ['light'];
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  let bad = 0;
  for (const scheme of schemes) for (const w of widths) {
    nativeTheme.themeSource = scheme;
    const win = new BrowserWindow({ show: false, width: w, height: 900, useContentSize: true });
    for (const n of names) {
      await win.loadFile(path.resolve(dir, n + '.html'), { query: { scheme } });
      await new Promise((r) => setTimeout(r, 600));
      await win.webContents.executeJavaScript('document.fonts.ready.then(()=>1)');
      const r = await win.webContents.executeJavaScript(`(()=>{const d=document.documentElement;const vw=d.clientWidth;const a=document.querySelector('.app');
        const over=[...document.querySelectorAll('body *')].filter(e=>{const b=e.getBoundingClientRect();if(!b.width)return false;let p=e;while(p&&p!==document.body){const cs=getComputedStyle(p);if(cs.position==='fixed'||cs.display==='none')return false;p=p.parentElement}return b.right>vw+0.01}).slice(0,6).map(e=>(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className||e.tagName)+'@'+e.getBoundingClientRect().right.toFixed(2));
        return {vw, sw:d.scrollWidth, bodySW:document.body.scrollWidth, app:a?a.getBoundingClientRect().width.toFixed(2):null, err:window.__errors, over}})()`);
      const ok = r.sw === r.vw && (!r.app || +r.app <= r.vw);
      if (!ok) bad++;
      console.log(`${ok ? 'OK ' : 'BAD'} ${n} ${scheme} @${w}`, JSON.stringify(r));
    }
    win.destroy();
  }
  console.log(bad ? `${bad} failing` : 'all clean');
  app.quit();
});
