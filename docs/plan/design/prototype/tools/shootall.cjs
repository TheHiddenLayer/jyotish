// Usage: electron shootall.cjs <dir> <outdir> [names comma list] [schemes comma list]
const { app, BrowserWindow, nativeTheme } = require('electron'); const fs = require('fs'); const path = require('path');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !a.endsWith('shootall.cjs'));
const [dir, out, namesArg, schemesArg] = args;
const names = namesArg && namesArg !== 'all' ? namesArg.split(',') : fs.readdirSync(dir).filter((f) => /^\d\d-.*\.html$/.test(f)).map((f) => f.replace('.html', ''));
const schemes = schemesArg ? schemesArg.split(',') : ['light', 'dark'];
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1440, height: 900, useContentSize: true });
  for (const scheme of schemes) {
    nativeTheme.themeSource = scheme;
    for (const n of names) {
      for (let t = 0; t < 3; t++) { try { await win.loadFile(path.resolve(dir, n + '.html'), { query: { scheme } }); break; } catch (e) { await new Promise((r) => setTimeout(r, 300)); } }
      await new Promise((r) => setTimeout(r, 700));
      await win.webContents.executeJavaScript('document.fonts.ready.then(()=>1)');
      const img = await win.webContents.capturePage(); const o = path.join(out, `${n}-${scheme}.png`); fs.writeFileSync(o, img.toPNG());
      const info = await win.webContents.executeJavaScript('JSON.stringify({e:window.__errors,v:{charts:__verify.charts,tokens:__verify.tokens,chips:__verify.chips,problems:__verify.problems.length,lanes:__verify.lanes,clipped:__verify.clipped,now:__verify.nowMarks,hy:__verify.hyphen,sky:__verify.sky,wrapped:__verify.wrapped.length}, ov:[...document.querySelectorAll(".canvas,.dx-main,.ins-body,.today,.library,.sheet,.palette,.tree-scroll")].map(e=>e.className.split(" ")[0]+":"+e.scrollHeight+"/"+e.clientHeight)})').catch((e) => String(e));
      console.log(`${n}-${scheme}`, info);
    }
  }
  win.destroy(); app.quit();
});
