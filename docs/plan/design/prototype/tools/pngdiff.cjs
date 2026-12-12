// Usage: electron pngdiff.cjs <dirA> <dirB> [outdir]  — per-file count of differing pixels + bounding box (2x px);
// with outdir, writes <name>-diff.png (changed pixels in magenta over a faded copy of B) for each differing pair
const { app, nativeImage } = require('electron'); const fs = require('fs'); const path = require('path');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--') && !a.endsWith('pngdiff.cjs'));
const [A, B, out] = args;
app.disableHardwareAcceleration();
app.whenReady().then(() => {
  for (const f of fs.readdirSync(B).filter((x) => x.endsWith('.png')).sort()) {
    if (!fs.existsSync(path.join(A, f))) { console.log(f, 'new'); continue; }
    const a = nativeImage.createFromPath(path.join(A, f)), b = nativeImage.createFromPath(path.join(B, f));
    const sa = a.getSize(), sb = b.getSize(); if (sa.width !== sb.width || sa.height !== sb.height) { console.log(f, 'size', sa, sb); continue; }
    const pa = a.toBitmap(), pb = b.toBitmap(); let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const W = sb.width;
    const o = out ? Buffer.from(pb) : null;
    for (let i = 0; i < pa.length; i += 4) { const d = Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]);
      if (o) { o[i] = (o[i] + 255 * 3) >> 2; o[i + 1] = (o[i + 1] + 255 * 3) >> 2; o[i + 2] = (o[i + 2] + 255 * 3) >> 2; }
      if (d > 24) { n++; const p = i / 4, x = p % W, y = (p / W) | 0; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; if (o) { o[i] = 255; o[i + 1] = 0; o[i + 2] = 255; } } }
    console.log(f, n ? `${n} px differ, bbox ${x0},${y0}–${x1},${y1}` : 'identical');
    if (o && n) fs.writeFileSync(path.join(out, f.replace('.png', '-diff.png')), nativeImage.createFromBitmap(o, { width: W, height: sb.height }).toPNG());
  }
  app.quit();
});
