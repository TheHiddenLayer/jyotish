// Usage: electron evalpage.cjs <html> <scheme> <js-expression>
const { app, BrowserWindow } = require('electron'); const path = require('path');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !a.endsWith('evalpage.cjs'));
const [file, scheme, expr] = args;
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1440, height: 900, useContentSize: true });
  await win.loadFile(path.resolve(file), { query: { scheme } });
  await new Promise((r) => setTimeout(r, 600));
  await win.webContents.executeJavaScript('document.fonts.ready.then(()=>1)');
  const out = await win.webContents.executeJavaScript(expr).catch((e) => 'ERR ' + e);
  console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
  app.quit();
});
