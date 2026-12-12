// Usage: electron crop.cjs <html> <scheme> <outprefix> x,y,w,h [x,y,w,h …]  → <outprefix>-<i>.png at device scale (2x)
const { app, BrowserWindow, nativeTheme } = require('electron'); const fs = require('fs'); const path = require('path');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !a.endsWith('crop.cjs'));
const [file, scheme, prefix, ...rects] = args;
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  nativeTheme.themeSource = scheme;
  const win = new BrowserWindow({ show: false, width: 1440, height: 900, useContentSize: true });
  await win.loadFile(path.resolve(file), { query: { scheme } });
  await new Promise((r) => setTimeout(r, 700));
  await win.webContents.executeJavaScript('document.fonts.ready.then(()=>1)');
  let i = 0;
  for (const r of rects) { const [x, y, width, height] = r.split(',').map(Number); const img = await win.webContents.capturePage({ x, y, width, height }); fs.writeFileSync(`${prefix}-${i++}.png`, img.toPNG()); }
  const e = await win.webContents.executeJavaScript('JSON.stringify(window.__errors)');
  console.log('errors', e);
  app.quit();
});
