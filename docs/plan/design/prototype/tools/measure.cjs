// Usage: electron measure.cjs <html> <width> <scheme> <js-expression>   (evalpage at an arbitrary window width)
const { app, BrowserWindow } = require('electron'); const path = require('path');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !a.endsWith('measure.cjs'));
const [file, w, scheme, expr] = args;
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: +w, height: 900, useContentSize: true });
  await win.loadFile(path.resolve(file), { query: { scheme } });
  await new Promise((r) => setTimeout(r, 600));
  await win.webContents.executeJavaScript('document.fonts.ready.then(()=>1)');
  const out = await win.webContents.executeJavaScript(expr).catch((e) => 'ERR ' + e);
  console.log(typeof out === 'string' ? out : JSON.stringify(out));
  app.quit();
});
