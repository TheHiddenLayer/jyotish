/**
 * The varies mark's dotted rule as drawn (W18): the shared reader for the steps that hold the rule whole under its text,
 * clear of the Devanagari matras and inside its line (base.css `.vy`, `--vy-offset`). Read from device pixels, never
 * from computed style: skip-ink cuts and a rule through a matra are only seen on the screen.
 *
 * `varyMarks(arg)` runs in the page and returns one box per visible mark; `readRule(page, box)` captures the band under
 * its baseline and reads the rule; `ruleFaults(box, rule)` lists what is wrong with it. A marked state tag draws its
 * rule inside its own frame (base.css `.tag.vy`): `tagMarks(arg)` returns the tags of each group in the page,
 * `readTagRule(page, tag)` reads the rule between the code and the frame, `tagRuleFaults(tag, rule)` lists what is wrong.
 */
import { inflateSync } from 'node:zlib'

/** A PNG as Chromium's capture writes it (8-bit RGB or RGBA, not interlaced), decoded: `px(x, y)` is [r, g, b]. */
export function decodePng(buf) {
  let p = 8
  let w = 0
  let h = 0
  let ct = 0
  let bd = 0
  let il = 0
  const idat = []
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p)
    const type = buf.toString('latin1', p + 4, p + 8)
    const d = buf.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') [w, h, bd, ct, il] = [d.readUInt32BE(0), d.readUInt32BE(4), d[8], d[9], d[12]]
    else if (type === 'IDAT') idat.push(d)
    else if (type === 'IEND') break
    p += 12 + len
  }
  if (bd !== 8 || (ct !== 2 && ct !== 6) || il !== 0) throw new Error(`PNG: depth ${bd}, colour type ${ct}, interlace ${il} not read here`)
  const bpp = ct === 6 ? 4 : 3
  const stride = w * bpp
  const raw = inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(h * stride)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const src = y * (stride + 1) + 1
    const dst = y * stride
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[dst + x - bpp] : 0
      const b = y > 0 ? out[dst - stride + x] : 0
      const c = x >= bpp && y > 0 ? out[dst - stride + x - bpp] : 0
      let pr = 0
      if (f === 1) pr = a
      else if (f === 2) pr = b
      else if (f === 3) pr = (a + b) >> 1
      else if (f === 4) {
        const q = a + b - c
        const [pa, pb, pc] = [Math.abs(q - a), Math.abs(q - b), Math.abs(q - c)]
        pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      } else if (f !== 0) throw new Error(`PNG: filter ${f}`)
      out[dst + x] = (raw[src + x] + pr) & 255
    }
  }
  return { w, h, px: (x, y) => [out[y * stride + x * bpp], out[y * stride + x * bpp + 1], out[y * stride + x * bpp + 2]] }
}

/**
 * In the page: the visible marks matched by `arg.marks` (a selector), each with its drawn text's box (its spoken words
 * left out: a `.visually-hidden` tail, ui.tsx `SrText`'s `1 degree 15 minutes` inside a position, which sits elsewhere
 * on the screen), its baseline (a zero-size inline block's top), the box of the line it sits in (its closest
 * `arg.line`), its ink and the surface under it, whether it holds Devanagari, and its computed offset.
 */
export function varyMarks(arg) {
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  // The surface under the mark: the first opaque background up the tree, with every translucent one between laid over
  // it (Updated, INT-R residue f2: a selected Home row's wash, `rgba(…, .08)`, was read as its colour at full strength,
  // a near-black surface, and the whole band under the mark as ink).
  const surface = (el) => {
    const layers = []
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (!bg || bg === 'transparent') continue
      const v = (bg.match(/[\d.]+/g) ?? []).map(Number)
      // `color(srgb r g b / a)` (a color-mix) gives its channels in 0–1
      if (bg.startsWith('color(srgb')) for (let i = 0; i < 3; i++) v[i] *= 255
      const a = v.length > 3 ? v[3] : 1
      if (a === 0) continue
      layers.push([v.slice(0, 3), a])
      if (a >= 1) break
    }
    if (!layers.length) return null
    let out = layers.at(-1)[0]
    for (const [c, a] of layers.slice(0, -1).reverse()) out = out.map((u, i) => c[i] * a + u * (1 - a))
    return out
  }
  return [...document.querySelectorAll(arg.marks)]
    .filter((m) => m.getClientRects().length > 0)
    .map((m) => {
      const hidden = m.querySelector(':scope > .visually-hidden')
      // the drawn text: every text node of the mark outside a visually hidden element, its boxes joined
      const shown = []
      const walk = document.createTreeWalker(m, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement.closest('.visually-hidden, .sr-text')) shown.push(n)
      const rg = document.createRange()
      const b = { left: Infinity, right: -Infinity }
      for (const n of shown) {
        rg.selectNodeContents(n)
        for (const q of rg.getClientRects()) if (q.width > 0) [b.left, b.right] = [Math.min(b.left, q.left), Math.max(b.right, q.right)]
      }
      const z = document.createElement('i')
      Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
      m.insertBefore(z, hidden)
      const base = z.getBoundingClientRect().top
      z.remove()
      const line = (m.closest(arg.line) ?? m).getBoundingClientRect()
      return {
        text: shown
          .map((n) => n.textContent)
          .join('')
          .replace(/\s+/g, ' ')
          .trim(),
        deva: Boolean(m.matches(':is([lang="sa-Deva"], [lang="hi"])') || m.querySelector(':is([lang="sa-Deva"], [lang="hi"])')),
        l: b.left,
        r: b.right,
        base,
        lineBottom: line.bottom,
        ink: rgb(getComputedStyle(m).color),
        surf: surface(m),
        offset: getComputedStyle(m).textUnderlineOffset,
        dpr: devicePixelRatio,
      }
    })
}

/**
 * A mark's dotted rule as drawn. The band from the baseline to 2 px under its line's box is captured in device pixels
 * (the 2 px show a rule that overflows its line; `margin` sets them where the next line's ink begins sooner, as under
 * a mark one Devanagari sign wide in a grid whose next row's matras rise into those 2 px: a rule cut off there still
 * reads its foot past the line); a pixel is ink when it lies past halfway from the surface toward the
 * mark's ink (past a fifth for "any ink"). The rule is the lowest pixel row a quarter or more ink across the text, its
 * band the rows above it as dense; the clear rows are the rows over the band with no ink at all (the letters' lowest
 * ink stands above them); the dots are read along the band's densest row. Returns the clear rows (device and CSS px),
 * the dots' runs in CSS px from the text's left edge, the widest gap between two dots, the text's width, the rule's top
 * and foot under the baseline and the line box's bottom under it (CSS px), or null when no rule is found.
 */
export async function readRule(page, b, { margin = 2, zoom = 1 } = {}) {
  // Updated (INT-R residue f2, the View menu's zoom): under a page zoom (`zoom`, the window's zoom factor: 109.5 % at
  // the zoom level 0.5) the screenshot's clip is in the window's unzoomed pixels, not CSS pixels (a clip at CSS (48, 120)
  // captured the window's (48, 120), 4.4 CSS px up and left of the mark at 109.5 %), so the clip is given scaled by the
  // zoom. And at a scale that is not a whole number (109.5 % of a 2x display: 2.19 device px a CSS px) a clip on whole
  // CSS pixels starts between device pixels; it is laid on whole device pixels (`b.dpr`, varyMarks), so the capture's
  // pixels are the screen's, and its scale is that ratio. At 100 % of a 1x or 2x display this is the clip on whole CSS
  // pixels it was.
  const dpr = b.dpr ?? 2
  const on = (v, f) => f(v * dpr) / dpr
  const whole = zoom === 1 && Number.isInteger(dpr)
  const clip = whole
    ? { x: Math.floor(b.l) - 2, y: Math.floor(b.base), width: Math.ceil(b.r) - Math.floor(b.l) + 4, height: Math.max(1, Math.ceil(b.lineBottom + margin) - Math.floor(b.base)) }
    : { x: on(b.l - 2, Math.floor), y: on(b.base, Math.floor), width: on(b.r + 2, Math.ceil) - on(b.l - 2, Math.floor), height: Math.max(1 / dpr, on(b.lineBottom + margin, Math.ceil) - on(b.base, Math.floor)) }
  const img = decodePng(await page.screenshot({ clip: whole ? clip : { x: clip.x * zoom, y: clip.y * zoom, width: clip.width * zoom, height: clip.height * zoom } }))
  const k = img.w / clip.width
  const d = b.ink.map((v, i) => v - b.surf[i])
  const dd = d.reduce((a, v) => a + v * v, 0) || 1
  const t = (x, y) => img.px(x, y).reduce((a, v, i) => a + (v - b.surf[i]) * d[i], 0) / dd
  const x0 = Math.max(0, Math.round((b.l - clip.x) * k))
  const x1 = Math.min(img.w, Math.round((b.r - clip.x) * k))
  const rows = []
  for (let y = 0; y < img.h; y++) {
    let on = 0
    let any = 0
    for (let x = x0; x < x1; x++) {
      const v = t(x, y)
      if (v > 0.5) on++
      if (v > 0.2) any++
    }
    rows.push({ on, any })
  }
  const dense = (y) => rows[y].on >= 0.25 * (x1 - x0)
  let low = rows.length - 1
  while (low >= 0 && !dense(low)) low--
  if (low < 0) return null
  let top = low
  while (top > 0 && dense(top - 1)) top--
  let ym = top
  for (let y = top; y <= low; y++) if (rows[y].on > rows[ym].on) ym = y
  // the rule's own antialiased fringe over the band: rows whose faint ink lies only over the dots
  const overDots = (y) => {
    for (let x = x0; x < x1; x++) if (t(x, y) > 0.2 && t(x, ym) <= 0.2) return false
    return true
  }
  let edge = top - 1
  while (edge >= 0 && rows[edge].any > 0 && overDots(edge)) edge--
  let clear = 0
  for (let y = edge; y >= 0 && rows[y].any === 0; y--) clear++
  // the foot: the band's last row with any ink, its antialiased fringe included
  let foot = low
  while (foot + 1 < img.h && rows[foot + 1].any > 0) foot++
  const runs = []
  let at = null
  for (let x = 0; x < img.w; x++) {
    const on = t(x, ym) > 0.5
    if (on && at === null) at = x
    if (!on && at !== null) {
      runs.push([at, x])
      at = null
    }
  }
  if (at !== null) runs.push([at, img.w])
  const r2 = (v) => Math.round(v * 100) / 100
  const css = (v) => r2(v / k + clip.x - b.l)
  const w = b.r - b.l
  // the dots under the text (the capture's 2 px margins can hold a neighbour's ink)
  const kept = runs.filter(([s, e]) => css(e) > 0 && css(s) < w)
  const cssRuns = kept.map(([s, e]) => [css(s), css(e)])
  const gaps = cssRuns.slice(1).map(([s], i) => r2(s - cssRuns[i][1]))
  return {
    clear,
    clearPx: r2(clear / k),
    runs: cssRuns,
    // the same dots in device pixels, cut to the text's own pixels (`continuous` reads them whole)
    dev: kept.map(([s, e]) => [Math.max(s, x0), Math.min(e, x1)]).filter(([s, e]) => e > s),
    devGaps: kept.slice(1).map(([s], i) => s - kept[i][1]),
    x0,
    maxGap: gaps.length ? Math.max(...gaps) : null,
    w: r2(w),
    top: r2(top / k + clip.y - b.base),
    foot: r2((foot + 1) / k + clip.y - b.base),
    lineFoot: r2(b.lineBottom - b.base),
    k,
  }
}

/**
 * What is wrong with a mark's rule: none found; fewer than three dots; a gap wider than one pattern gap (a dotted 1 px
 * rule's gaps are 1 px; skip-ink's cut around a matra is 4 px or more); a first dot more than 1.5 px in from the text's
 * left edge or a last one more than 2.5 px short of its right (a dot's pitch and its phase); under Devanagari, no clear
 * pixel row between the letters' lowest ink and the rule (the matras would fill its cuts on the row it is read on);
 * with `inLine`, a foot under its line's box; and with `continuous`, the pattern broken inside the text: a dot longer
 * than one dot and a half (two dots touching, where a text decoration's pattern restarts at the edge of a text
 * fragment, Chromium's per-fragment dash gap; QA final 812 and 225; or a dot one device pixel wider than the next, where
 * a tile that is a fraction of device pixels drifts across the device grid) or a gap under three quarters of one (the
 * next fragment's first dot crowding the last). base.css's rule is one tile from the mark's left edge, so every dot and
 * every gap under the text is one width (INT-R residue, W18).
 * Updated (INT-R residue f2, the View menu's zoom): "one dot" and "one gap" are one device-snapped width, `n` device
 * pixels where n is the capture's scale rounded (base.css snaps the tile to whole device pixels, 2 × 1 px at 100 % of a
 * 2x display: n = 2, 1 CSS px). The dots and gaps are read in device pixels against n, so at 100 % the faults are the
 * ones they were (a gap over 2 device px, a dot over 3, a gap under 1.5), and at the menu's 109.5 % (scale 2.19, n = 2:
 * 0.913 CSS px) and 131.5 % (2.63, n = 3: 1.141 CSS px) a dot or a gap is judged against the width the tile draws there,
 * never against a CSS pixel the device grid cannot draw (QA finINT-R-q1: at 109.5 % the unsnapped tile drew dots of 1
 * and 2 device px and gaps of 2 and 3, which the 1 CSS px limits passed).
 */
export function ruleFaults(b, r, { inLine = false, continuous = false } = {}) {
  if (!r) return ['no dotted rule found under it']
  const first = r.runs.find(([, e]) => e > 0)
  const last = r.runs.filter(([s]) => s < r.w).at(-1)
  const bad = []
  if (b.deva && r.clear < 1) bad.push('touches the matras')
  if (r.runs.length < 3) bad.push(`${r.runs.length} dots`)
  // a reading built by a step's own reader (overview.mjs `wrapGap`) carries its dots in CSS px only, read at 100 %
  if (!r.dev) {
    if (continuous) bad.push('no device-pixel reading to judge the pattern by (read it with readRule)')
    if (r.maxGap !== null && r.maxGap > 1) bad.push(`a ${r.maxGap} px gap`)
  }
  const n = Math.max(1, Math.round(r.k ?? 2))
  const cssOf = (d) => Math.round(((d - (r.x0 ?? 0)) / r.k) * 100) / 100
  const wide = (r.devGaps ?? []).filter((g) => g > n)
  if (wide.length) bad.push(`a ${r.maxGap} px gap (${Math.max(...wide)} device px; one gap is ${n})`)
  if (!first || first[0] > 1.5) bad.push(`starts ${first?.[0] ?? '—'} px in`)
  if (!last || last[1] < r.w - 2.5) bad.push(`ends ${last ? Math.round((r.w - last[1]) * 100) / 100 : '—'} px short`)
  if (inLine && r.foot > r.lineFoot + 0.01) bad.push(`its foot ${r.foot} px under the baseline, past its line's box (${r.lineFoot})`)
  if (continuous && r.dev) {
    // under the text only (`dev` is cut to the text's pixels): the capture's 2 px margins can hold a neighbour's ink,
    // joined to the first or last dot
    const long = r.dev.filter(([s, e]) => e - s > 1.5 * n)
    if (long.length) bad.push(`${long.length} dash${long.length > 1 ? 'es' : ''} where one dot belongs (${long.map(([s, e]) => `${e - s} device px at ${cssOf(s)} px`).join(', ')}; one dot is ${n})`)
    const narrow = r.dev.slice(1).map(([s], i) => s - r.dev[i][1]).filter((g) => g < 0.75 * n)
    if (narrow.length) bad.push(`${narrow.length} gap${narrow.length > 1 ? 's' : ''} under one gap (${narrow.join(', ')} device px; one gap is ${n})`)
    // one width: every dot whole inside the text the same width, every gap the same (the first and last dots may be cut
    // by the text's edge)
    const inner = r.dev.slice(1, -1).map(([s, e]) => e - s)
    const uneven = [...new Set(inner)].filter((d) => d !== n)
    if (uneven.length) bad.push(`dots of ${[...new Set(inner)].sort().join(' and ')} device px (one dot is ${n})`)
  }
  return bad
}

/** One line of a mark's reading for a check's message. */
export function ruleSaid(b, r) {
  return r ? `“${b.text}” ${r.top}–${r.foot} px under the baseline (offset ${b.offset}; line box to ${r.lineFoot}), ${r.clearPx} px clear, ${r.runs.length} dots, widest gap ${r.maxGap} px over ${r.w} px` : `“${b.text}”: no rule`
}

/**
 * In the page: the state tags (`.tag`) and badges (`.badge`) under each element matched by `arg.scope`, grouped by that
 * element, each with
 * its frame (the tag's border box; its 1 px inset ring's inside is 1 px in), its code (the `aria-hidden` span: its
 * drawn text's box and its baseline, a zero-size inline block's top inside it), the code's ink, the tag's fill, the
 * third text ink as computed there (`grey`: the code's ink is it), whether the tag is marked (`.vy`), whether its code
 * is Devanagari (`deva`: `lang` or `.deva` on the code, as PlanetTable StateTags writes व, अ, वर्गो) and the code's
 * computed decoration. The shared mark on a tag or badge (base.css `:is(.tag, .badge).vy`, W16) is read by
 * `readTagRule`.
 */
export function tagMarks(arg) {
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  return [...document.querySelectorAll(arg.scope)]
    .filter((g) => g.getClientRects().length > 0)
    .map((g) => ({
      id: g.getAttribute('data-case') ?? '',
      tags: [...g.querySelectorAll('.tag, .badge')].map((tag) => {
        const c = tag.querySelector(':scope > [aria-hidden="true"]') ?? tag
        const rg = document.createRange()
        rg.selectNodeContents(c)
        const b = { left: Infinity, right: -Infinity }
        for (const q of rg.getClientRects()) if (q.width > 0) [b.left, b.right] = [Math.min(b.left, q.left), Math.max(b.right, q.right)]
        const z = document.createElement('i')
        Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
        c.appendChild(z)
        const base = z.getBoundingClientRect().top
        z.remove()
        const probe = document.createElement('span')
        probe.style.color = 'var(--text-3)'
        tag.appendChild(probe)
        const text3 = rgb(getComputedStyle(probe).color)
        probe.remove()
        const t = tag.getBoundingClientRect()
        const cs = getComputedStyle(c)
        const ink = rgb(cs.color)
        return {
          key: tag.getAttribute('data-tag') ?? '',
          open: tag.classList.contains('vy'),
          deva: c.matches(".deva, [lang='hi'], [lang='sa'], [lang='sa-Deva']"),
          text: (c.textContent ?? '').replace(/\s+/g, ' ').trim(),
          l: b.left,
          r: b.right,
          base,
          top: t.top,
          bottom: t.bottom,
          ink,
          surf: rgb(getComputedStyle(tag).backgroundColor),
          grey: ink.join() === text3.join(),
          line: cs.textDecorationLine,
          style: cs.textDecorationStyle,
          skip: cs.textDecorationSkipInk,
          offset: cs.textUnderlineOffset,
          tagLine: getComputedStyle(tag).textDecorationLine,
        }
      }),
    }))
}

/**
 * A marked tag's dotted rule as drawn inside its frame (`readRule`'s reading on a band from the code's baseline to the
 * frame's 1 px ring, the ring left out): a pixel is ink past halfway from the tag's fill toward the code's ink (past a
 * fifth for "any ink"); the rule is the lowest pixel row over the ring a quarter or more ink across the code.
 * `clear`: the device rows with no ink between the code's lowest ink (the g's tail of `Vg`) and the rule; `below`:
 * those between the rule's foot and the ring. The dots' runs in CSS px from the code's left edge, the widest gap, the
 * rule's top and foot and the ring under the baseline (CSS px). `over`: the device rows with no ink between the frame's
 * top ring and the code's highest ink (the reph and the ो of वर्गो), 0 when the code's ink reaches the ring or lies on
 * it (`onRing`: a ring row inside the code's span holding a pixel a fifth or more of the way past the row's own median
 * toward the code's ink). Null when no rule lies inside the frame (the rule is looked for under the baseline only).
 */
export async function readTagRule(page, b) {
  const clip = { x: Math.floor(b.l) - 1, y: Math.floor(b.top), width: Math.ceil(b.r) - Math.floor(b.l) + 2, height: Math.max(1, Math.ceil(b.bottom) - Math.floor(b.top)) }
  const img = decodePng(await page.screenshot({ clip }))
  const k = img.w / clip.width
  const d = b.ink.map((v, i) => v - b.surf[i])
  const dd = d.reduce((a, v) => a + v * v, 0) || 1
  const t = (x, y) => img.px(x, y).reduce((a, v, i) => a + (v - b.surf[i]) * d[i], 0) / dd
  const x0 = Math.max(0, Math.round((b.l - clip.x) * k))
  const x1 = Math.min(img.w, Math.round((b.r - clip.x) * k))
  // the bottom ring's first device row: from here down is the frame; the top ring's rows, and the baseline's row
  const ring = Math.min(img.h, Math.round((b.bottom - 1 - clip.y) * k))
  const ringTop = [Math.max(0, Math.round((b.top - clip.y) * k)), Math.round((b.top + 1 - clip.y) * k)]
  const baseRow = Math.max(0, Math.round((b.base - clip.y) * k))
  const rows = []
  for (let y = 0; y < ring; y++) {
    let on = 0
    let any = 0
    for (let x = x0; x < x1; x++) {
      const v = t(x, y)
      if (v > 0.5) on++
      if (v > 0.2) any++
    }
    rows.push({ on, any })
  }
  let onRing = 0
  for (let y = ringTop[0]; y < ringTop[1]; y++) {
    const v = []
    for (let x = x0; x < x1; x++) v.push(t(x, y))
    v.sort((p, q) => p - q)
    const med = v[Math.floor(v.length / 2)] ?? 0
    if (v.some((u) => u > med + 0.2)) onRing++
  }
  let over = 0
  for (let y = ringTop[1]; y < baseRow && rows[y].any === 0; y++) over++
  if (onRing > 0) over = 0
  const dense = (y) => rows[y].on >= 0.25 * (x1 - x0)
  let low = rows.length - 1
  while (low >= baseRow && !dense(low)) low--
  if (low < baseRow) return null
  let top = low
  while (top > baseRow && dense(top - 1)) top--
  let ym = top
  for (let y = top; y <= low; y++) if (rows[y].on > rows[ym].on) ym = y
  const overDots = (y) => {
    for (let x = x0; x < x1; x++) if (t(x, y) > 0.2 && t(x, ym) <= 0.2) return false
    return true
  }
  let edge = top - 1
  while (edge >= baseRow && rows[edge].any > 0 && overDots(edge)) edge--
  let clear = 0
  for (let y = edge; y >= baseRow && rows[y].any === 0; y--) clear++
  let foot = low
  while (foot + 1 < rows.length && rows[foot + 1].any > 0) foot++
  const runs = []
  let at = null
  for (let x = 0; x < img.w; x++) {
    const on = t(x, ym) > 0.5
    if (on && at === null) at = x
    if (!on && at !== null) {
      runs.push([at, x])
      at = null
    }
  }
  if (at !== null) runs.push([at, img.w])
  const r2 = (v) => Math.round(v * 100) / 100
  const css = (v) => r2(v / k + clip.x - b.l)
  const w = b.r - b.l
  const cssRuns = runs.map(([s, e]) => [css(s), css(e)]).filter(([s, e]) => e > 0 && s < w)
  const gaps = cssRuns.slice(1).map(([s], i) => r2(s - cssRuns[i][1]))
  return {
    clear,
    clearPx: r2(clear / k),
    below: ring - (foot + 1),
    runs: cssRuns,
    maxGap: gaps.length ? Math.max(...gaps) : null,
    w: r2(w),
    top: r2(top / k + clip.y - b.base),
    foot: r2((foot + 1) / k + clip.y - b.base),
    ring: r2(ring / k + clip.y - b.base),
    over,
    overPx: r2(over / k),
    onRing,
    at: r2(top / k + clip.y),
    k,
  }
}

/**
 * What is wrong with a marked tag (base.css `.tag.vy`): its code not in the third text ink; its code not dotted 1 px
 * (skip-ink off) or the tag itself decorated (a second rule); no rule inside the frame; fewer than three dots; a gap
 * wider than one pattern gap; a first dot more than 1.5 px in from the code's left edge or a last one more than 2.5 px
 * short of its right; less than half a CSS px (one device row at 2x) clear between the code's lowest ink and the rule;
 * no clear device row between the rule's foot and the frame; no clear device row between the frame's top ring and the
 * code's highest ink, or ink on the ring (the reph and the ो of a lifted वर्गो, QA reqU3-f3 289).
 */
export function tagRuleFaults(b, r) {
  const bad = []
  if (!b.grey) bad.push(`ink ${b.ink.join(',')}, not the third text ink`)
  if (!(b.line.includes('underline') && b.style === 'dotted' && b.skip === 'none')) bad.push(`its code drawn ${b.line} ${b.style}, skip-ink ${b.skip}`)
  if (b.tagLine !== 'none') bad.push(`the tag itself decorated (${b.tagLine}): a second rule`)
  if (!r) return [...bad, 'no rule found inside the frame']
  const first = r.runs[0]
  const last = r.runs.at(-1)
  if (r.runs.length < 3) bad.push(`${r.runs.length} dots`)
  if (r.maxGap !== null && r.maxGap > 1) bad.push(`a ${r.maxGap} px gap (cut)`)
  if (!first || first[0] > 1.5) bad.push(`starts ${first?.[0] ?? '—'} px in`)
  if (!last || last[1] < r.w - 2.5) bad.push(`ends ${last ? Math.round((r.w - last[1]) * 100) / 100 : '—'} px short`)
  if (r.clearPx < 0.5) bad.push(`${r.clearPx} px clear of the code (touches it)`)
  if (r.below < 1) bad.push(`its foot meets the frame (${r.foot} px, the ring at ${r.ring} px)`)
  if (r.onRing > 0) bad.push(`its code's ink on the frame's top ring (${r.onRing} ring row(s))`)
  else if (r.over < 1) bad.push(`its code's highest ink meets the frame's top ring (0 clear device rows)`)
  return bad
}

/** One line of a marked tag's reading for a check's message. */
export function tagRuleSaid(b, r) {
  return r
    ? `“${b.text}” rule ${r.top}–${r.foot} px under the baseline, ${r.clear} clear device row(s) (${r.clearPx} px) over it, ${r.below} under it to the ring (${r.ring} px), ${r.over} clear device row(s) (${r.overPx} px) from the top ring to the code${r.onRing ? ` (ink on ${r.onRing} ring row(s))` : ''}, ${r.runs.length} dots, widest gap ${r.maxGap} px over ${r.w} px`
    : `“${b.text}”: no rule`
}
