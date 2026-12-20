/**
 * Overview (U3; plan-redesign "U3 e2e", DESIGN §5 Chart card / Legend / Planet table / Inspector): North / South /
 * East in English, then the IAST and Devanagari label modes (the state tags' marker letters); the Grahas table above
 * the fold, with the chart's warning banner (the charts stay 324 M, the table panel's rows scroll under their sticky
 * header, a graha chosen in a chart brings its row into view) and without it; its sorting (the header row does not
 * move, Reset sort hands keyboard focus to the Graha header) and its row → inspector link; the slot's varga switcher
 * and its menu (every item reachable over the charts, APG keys); the legend at 150 % and 200 % zoom; the inspector's
 * focus kinds and the birth pañcāṅga's named reckonings; one angle rule for the table and the inspector under the
 * display's Angles are / Decimals on seconds; screenshots in both themes at the reference width (1440 × 900) and the
 * compact tier (1280 × 900) with the Moon focused, and the Bhāva column against the widest chalit pair. Details as the
 * window draws them (capturePage): the node divider in line-strong, a row rule in line-faint, the header's rule centred
 * on its edge, the legend's lagna-lord rule clear of the ु; no sort order and no banner state grows the workspace a
 * scrollbar; baselines (every text of every Grahas row, kv in Devanagari at a 21 px pitch); the inspector's one list
 * grammar (no unit split, no line opening with `·`, one word space before every `·`, the empty token `—`), the hero's
 * English gloss, the chalit's muted half, the Rāśi focus (and its header) from a varga slot and the Candra slot, the ⌄
 * menu's groups without a scrollbar, with the banner too, the rows' whole-row viewport and thin scrollbar under the
 * banner, the focus rings of Reset sort and the first and last rows drawn whole, Latitude's side and phrase, the
 * legend's marker sample by size class, the third slot centred at 150 %; the inspector hero's rows in one box in every
 * label script; `pāda` and Sarvāṣṭaka `points` (rekhā) as the lead review words them; the slot headings' Devanagari
 * tagged sa-Deva; the ⌄ menu's first and last items' rings whole.
 */
import { decodePng, readRule, ruleFaults, ruleSaid, varyMarks } from '../lib/varies.mjs'

const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
/** The grahas' English names, as a combustion dial speaks them (the convention, written out here). */
const GRAHA_EN = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn', Ra: 'Rahu', Ke: 'Ketu' }

/**
 * The title of an inspector value R-U leaves `undetermined` (model/vargaView `UNDETERMINED_TITLE`: no value is shown, so
 * the varies mark's `this is the working chart's value` would be false).
 */
const UNDETERMINED_VALUE_TITLE = 'The birth time is unknown: this changes within the birth day, so no value is shown.'

/** The title of every `undetermined` (model/compare `UNDETERMINED_TITLE`; Compare's step reads the same words, W16). */
const UNDETERMINED_TITLE = 'The birth time is unknown: this holds at some times of that day and not at others.'

/** The title of the Puṣkara row's joiners' aside (planetFacts `PUSHKARA_MAY_TITLE`, in ASPECT_MAY_TITLE's form). */
const PUSHKARA_MAY_TITLE = 'The birth time is unknown: at another birth time each point named here is in a puṣkara navāṃśa, which it is not at the working moment.'

async function setWindow(ctx, w, h, zoom = 1) {
  const { app, page } = ctx
  await app.evaluate(
    ({ BrowserWindow }, [cw, ch, z]) => {
      const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
      win.setContentSize(cw, ch)
      win.webContents.setZoomFactor(z)
    },
    [w, h, zoom],
  )
  await page.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, { ww: w / zoom, hh: h / zoom }, { timeout: 5_000 }).catch(() => undefined)
  await page.waitForTimeout(300)
  return page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
}

/** The showing Overview canvas (other chart tabs keep theirs mounted, hidden). */
const canvas = (page) => page.locator('.tab-panel:visible .view-overview.ov-canvas')
const inspectorShown = (page) => page.locator('aside.inspector').isVisible()
async function setInspector(page, open) {
  if ((await inspectorShown(page)) === open) return
  await page.locator('.workspace').focus()
  await page.keyboard.press('Alt+Meta+KeyI')
  await page.waitForFunction((want) => !!document.querySelector('aside.inspector') === want, open, { timeout: 3_000 })
}
/** Row order of the showing table, by data-graha. */
const rowOrder = (page) => canvas(page).locator('table.planets tbody tr [data-graha]').evaluateAll((els) => els.map((e) => e.getAttribute('data-graha')))
/** The header cells' boxes, rounded to a tenth of a pixel. */
const headBoxes = (page) =>
  canvas(page)
    .locator('table.planets thead th')
    .evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => ['x', 'y', 'width', 'height'].map((k) => Math.round(e.getBoundingClientRect()[k] * 10) / 10).join(',')))
/** The workspace's vertical overflow, in px. */
const overflow = (page) => page.locator('.workspace').evaluate((ws) => ws.scrollHeight - ws.clientHeight)

/**
 * The canvas fit (DESIGN §3, §4.1): the slot charts' size classes, the workspace's overflow and scrollbar, where the
 * table panel ends against the canvas padding, and how far the Grahas rows scroll under their header.
 */
const fitState = (page) =>
  page.evaluate(() => {
    const ws = document.querySelector('.workspace')
    const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
    const wrap = c.querySelector('.ptable-wrap')
    const pad = ws.getBoundingClientRect().top + ws.clientTop + ws.clientHeight - parseFloat(getComputedStyle(ws).paddingBottom)
    return {
      figs: [...c.querySelectorAll('.slots figure.chart')].map((f) => `${f.getAttribute('data-s')}${f.getAttribute('data-sc')}`),
      slot: Math.round(c.querySelector('.slot').getBoundingClientRect().width * 10) / 10,
      scroll: ws.scrollHeight - ws.clientHeight,
      scrollbar: ws.offsetWidth - ws.clientWidth,
      gap: Math.round((pad - c.querySelector('.lower').getBoundingClientRect().bottom) * 10) / 10,
      rows: wrap.scrollHeight - wrap.clientHeight,
    }
  })

/**
 * The workspace against the canvas's `--fill` (Overview.tsx): the workspace's laid-out height (fractional under a banner
 * of fractional height) and its rounded `clientHeight`, its overflow and its scrollbar, and the canvas's `--fill`. A
 * `--fill` taken from the rounded `clientHeight` can end the canvas half a pixel past the content box, and the
 * workspace's auto scrollbar (11 px) then takes the slots' width (S2 found it in Yogas: QA S2-q1).
 */
const wsFit = (page) =>
  page.evaluate(() => {
    const ws = document.querySelector('.workspace')
    const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
    const banner = [...document.querySelectorAll('.wbanner')].find((b) => b.getClientRects().length > 0)
    const cs = getComputedStyle(ws)
    const wr = ws.getBoundingClientRect()
    const pb = parseFloat(cs.paddingBottom) || 0
    const top = c ? c.getBoundingClientRect().top - wr.top - ws.clientTop + ws.scrollTop : 0
    const box = wr.height - (parseFloat(cs.borderTopWidth) || 0) - (parseFloat(cs.borderBottomWidth) || 0) - pb - top
    return {
      // how far a canvas measured from the rounded clientHeight (the former formula) would end past the content box
      oldPast: Math.round((Math.floor(ws.clientHeight - pb - top) - box) * 1000) / 1000,
      h: Math.round(wr.height * 1000) / 1000,
      ch: ws.clientHeight,
      scroll: ws.scrollHeight - ws.clientHeight,
      scrollbar: ws.offsetWidth - ws.clientWidth,
      fill: c?.style.getPropertyValue('--fill') ?? null,
      banner: banner ? Math.round(banner.getBoundingClientRect().height * 1000) / 1000 : null,
    }
  })
const wsFitText = (m) => `workspace ${m.h} px laid out (clientHeight ${m.ch}), --fill ${m.fill}, banner ${m.banner ?? 'none'} px, overflow ${m.scroll} px, scrollbar ${m.scrollbar} px; the clientHeight measure would end ${m.oldPast} px past the content box`

/**
 * The legend against the slot charts (DESIGN §5 Legend: "it explains only what the slots draw"): which of the style's
 * own marks, the lagna lord's rule, the R and C marker letters, the ↑ and ↓ arrows, the focus bhāva's fill and the
 * dṛṣṭi hatch the figures draw, and which the legend keys, both ways (round 2 keyed `C combust` on a chart with no
 * combust graha, and the focus swatch and hatch with nothing focused). The ring is North's (D1 and the varga; never the
 * Candra slot), the slash South's lagna mark, the edge East's; North draws `.lagna-mark` bars too, which the legend
 * does not key (house 1 is fixed), so the slash is South's alone. An arrow's direction is its stem's (`M x y1 V y2`:
 * up when y2 < y1); the hover hatch (`.hh`) is a preview the legend does not key.
 */
const legendVsCharts = (page) =>
  page.evaluate(() => {
    const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
    const figs = [...c.querySelectorAll('.slots figure.chart')]
    const lg = c.querySelector('.chart-legend')
    const style = figs[0]?.className.match(/chart-(north|south|east)/)?.[1] ?? '?'
    const has = (sel) => figs.some((f) => f.querySelector(sel))
    const all = (sel) => figs.flatMap((f) => [...f.querySelectorAll(sel)])
    const shown = [...lg.querySelectorAll('.lk')].filter((k) => getComputedStyle(k).display !== 'none')
    const mk = all('text.mk').map((t) => t.textContent).join('')
    const dirs = all('path.arw').map((a) => {
      const m = /^M\s*[-\d.]+[ ,]([-\d.]+)\s*V\s*([-\d.]+)/.exec(a.getAttribute('d') ?? '')
      return m ? (Number(m[2]) < Number(m[1]) ? 'up' : 'down') : '?'
    })
    const words = shown.map((k) => k.textContent).join(' | ')
    return {
      style,
      drawn: {
        ring: has('circle.cring'),
        slash: style === 'south' && has('line.lagna-mark'),
        edge: has('polygon.lagna-edge'),
        rule: has('line.ll'),
        R: /[Rव]/.test(mk),
        C: /[Cअ]/.test(mk),
        up: dirs.includes('up'),
        down: dirs.includes('down'),
        focus: has('polygon.h-rel'),
        hatch: has('polygon.hatch'),
      },
      keyed: {
        ring: !!lg.querySelector('.lg-ring'),
        slash: !!lg.querySelector('.lg-slash'),
        edge: !!lg.querySelector('.lg-edge'),
        rule: !!lg.querySelector('.lg-ll'),
        R: /\bretrograde\b/.test(words),
        C: /\bcombust\b/.test(words),
        up: !!lg.querySelector('.lg-arw[data-dir="up"]') && /\bexalted\b/.test(words),
        down: !!lg.querySelector('.lg-arw[data-dir="down"]') && /\bdebilitated\b/.test(words),
        focus: !!lg.querySelector('.lk[data-key="focus"]'),
        hatch: !!lg.querySelector('.lk[data-key="hatch"]'),
      },
      // the key's words (its swatch's own text, the ring's numeral, left out)
      mark: shown.find((k) => k.querySelector('.lg-ring, .lg-slash, .lg-edge'))?.lastElementChild?.textContent.trim() ?? null,
      keys: shown.map((k) => k.textContent.trim()),
    }
  })

/** One check that the legend keys the style's own mark, the rule, the markers and the arrows exactly as drawn. */
async function checkLegendKeys(ctx, context) {
  const r = await legendVsCharts(ctx.page)
  const say = (o) => Object.entries(o).filter(([, v]) => v).map(([k]) => k).join(' ') || 'none'
  // Lagna is the term's own capital (cohesion #23, U2's legend key `Lagna sign`; it read `lagna sign`)
  const want = { north: 'Moon’s sign', south: 'Lagna sign', east: 'Lagna sign' }[r.style]
  console.log(`    ${context} legend: ${r.keys.join(' | ')}; drawn ${say(r.drawn)}; keyed ${say(r.keyed)}`)
  const off = Object.keys(r.drawn).filter((k) => r.keyed[k] !== r.drawn[k])
  ctx.check(
    off.length === 0 && r.mark === want,
    `${context}: the legend keys the ${r.style} style's own mark ("${r.mark}") and the marks the slot charts draw, nothing they do not (drawn: ${say(r.drawn)}; keyed: ${say(r.keyed)}${off.length ? `; differ: ${off.join(', ')}` : ''})`,
  )
  return r
}

/**
 * The widest Bhāva cell a chart can show (U3.md §2): a chalit pair of two-digit houses (`11 → 12`), in Latin and in
 * Devanagari figures, measured in the column's own cell. The chart's own chalit cell is cloned with those houses and
 * set in its place for the measurement (then removed, the original shown again), so the figures, the arrow and the
 * gaps are the column's real ones. Null when this chart has no chalit pair to clone.
 */
const widestChalit = (page) =>
  canvas(page)
    .locator('table.planets')
    .evaluate((table) => {
      const span = table.querySelector('tbody .chalit')
      if (!span) return null
      const td = span.closest('td')
      const cs = getComputedStyle(td)
      const box = td.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const out = []
      for (const [a, b] of [
        ['10', '11'],
        ['11', '12'],
        ['12', '11'],
        ['१०', '११'],
        ['११', '१२'],
        ['१२', '११'],
      ]) {
        const c = span.cloneNode(true)
        const texts = [...c.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
        texts[0].textContent = a
        c.querySelector('.ch').textContent = b
        span.style.display = 'none'
        td.appendChild(c)
        out.push({ text: `${a} → ${b}`, w: Math.round(c.getBoundingClientRect().width * 10) / 10, cut: td.scrollWidth > td.clientWidth })
        c.remove()
        span.style.display = ''
      }
      return { box: Math.round(box * 10) / 10, cell: Math.round(td.getBoundingClientRect().width * 10) / 10, out }
    })

/**
 * The widest Longitude and Motion figures the display's format can write (U3.md §2 Widths), measured in the columns'
 * own cells: every Longitude cell and every shown Motion cell has its figures replaced by the widest of the same shape
 * (degrees `29` in the sign, `359` absolute or decimal; the Moon's `+15` a day; every other figure `9`, tabular figures
 * being one width) and is checked for an ellipsis cut, then restored. Returns the cut cells and the widest content.
 */
const widestAngles = (page) =>
  canvas(page)
    .locator('table.planets')
    .evaluate((table) => {
      const absolute = /^Sidereal longitude(,| in degrees)/.test([...table.querySelectorAll('thead th')].find((t) => t.textContent.trim() === 'Longitude')?.title ?? '')
      const cut = []
      let lon = 0
      let mot = 0
      for (const tr of table.querySelectorAll('tbody tr')) {
        for (const [sel, widen] of [
          ['.lon', (t) => t.replace(/^\d+/, absolute ? '359' : '29').replace(/\d/g, (d, i) => (i < (absolute ? 3 : 2) ? d : '9'))],
          ['td.mot', (t) => (/^[+−]\d/.test(t) ? t.replace(/^([+−])\d+/, '$115').replace(/(?<=°.*)\d/g, '9') : t)],
        ]) {
          const el = tr.querySelector(sel)
          if (!el || !el.getClientRects().length) continue
          const node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
          if (!node) continue
          const was = node.textContent
          node.textContent = widen(was)
          const td = el.closest('td')
          const range = document.createRange()
          range.selectNodeContents(node)
          const w = range.getBoundingClientRect().width
          if (sel === '.lon') lon = Math.max(lon, w)
          else mot = Math.max(mot, w)
          if (td.scrollWidth > td.clientWidth) cut.push(node.textContent)
          node.textContent = was
        }
      }
      const box = (sel) => {
        const td = table.querySelector(`tbody ${sel}`)?.closest('td')
        if (!td || !td.getClientRects().length) return null
        const cs = getComputedStyle(td)
        return Math.round((td.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 10) / 10
      }
      const wrap = table.closest('.ptable-wrap')
      return { cut, lon: Math.round(lon * 10) / 10, mot: Math.round(mot * 10) / 10, lonBox: box('.lon'), motBox: box('td.mot'), bar: wrap.offsetWidth - wrap.clientWidth, rows: wrap.scrollHeight - wrap.clientHeight }
    })

/**
 * Sorts by every shown column, each way, then back to graha order (Reset sort), reading the workspace after each:
 * returns the keys and every order under which the workspace scrolls or shows a scrollbar.
 */
async function sortEveryKey(ctx) {
  const { page } = ctx
  const keys = await canvas(page)
    .locator('table.planets thead button.th-sort')
    .evaluateAll((els) => els.filter((b) => b.getClientRects().length).map((b) => b.getAttribute('data-sort')))
  const bad = []
  const ws = () => page.locator('.workspace').evaluate((w) => ({ sh: w.scrollHeight, ch: w.clientHeight, bar: w.offsetWidth - w.clientWidth }))
  for (const key of keys) {
    for (const way of ['first', 'second']) {
      await canvas(page).locator(`table.planets thead button.th-sort[data-sort="${key}"]`).click()
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const m = await ws()
      if (m.sh !== m.ch || m.bar !== 0) bad.push(`${key} (${way} click) ${m.sh}/${m.ch}, bar ${m.bar}`)
    }
  }
  const reset = canvas(page).locator('.reset-sort')
  if (await reset.count()) await reset.click()
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const m = await ws()
  if (m.sh !== m.ch || m.bar !== 0) bad.push(`graha order again ${m.sh}/${m.ch}, bar ${m.bar}`)
  return { keys, bad }
}

/**
 * Device pixels of a CSS rect of the window as the window draws them (Electron's capturePage, at the display's scale
 * factor; BGRA). `px(x, y)` returns [r, g, b] at device pixel (x, y) of the rect.
 */
async function capture(ctx, r) {
  const img = await ctx.app.evaluate(async ({ BrowserWindow, screen }, rect) => {
    const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
    const im = await win.webContents.capturePage(rect)
    const sf = screen.getDisplayMatching(win.getBounds()).scaleFactor
    const size = im.getSize()
    return { sf, w: size.width, h: size.height, data: im.toBitmap({ scaleFactor: sf }).toString('base64') }
  }, r)
  const buf = Buffer.from(img.data, 'base64')
  if (buf.length !== img.w * img.h * 4) throw new Error(`capturePage: ${buf.length} bytes for ${img.w} × ${img.h}`)
  return {
    sf: img.w / r.width,
    w: img.w,
    h: img.h,
    px: (x, y) => {
      const i = (y * img.w + x) * 4
      return [buf[i + 2], buf[i + 1], buf[i]]
    },
  }
}
const dist = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`

/**
 * The Grahas table's rules as drawn (DESIGN §5 Planet table; U3.md §2): one device column through the right padding of
 * the row cells across the Ve | Sa rule and the Sa | Ra node divider, and one through a header cell across its bottom
 * edge. For each rule, the device rows that differ from the row surface, their colour, and the token it is nearest.
 */
async function tableRules(ctx) {
  // the pointer off the table (a hovered row would change its surface)
  await ctx.page.mouse.move(1, 1)
  await ctx.page.waitForTimeout(150)
  const g = await ctx.page.evaluate(() => {
    const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
    const tr = (p) => c.querySelector(`button.row-btn[data-graha="${p}"]`).closest('tr').getBoundingClientRect()
    const tok = (v) => {
      const d = document.createElement('div')
      d.style.background = `var(${v})`
      c.appendChild(d)
      const rgb = getComputedStyle(d).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number)
      d.remove()
      return rgb
    }
    const th = [...c.querySelectorAll('table.planets thead th')].find((t) => t.getClientRects().length && !t.classList.contains('sorted') && t.textContent.trim().startsWith('Nakṣatra'))
    const hb = th.getBoundingClientRect()
    const sa = tr('Sa')
    return {
      x: Math.round(sa.right - 4),
      rule: tr('Ve').bottom,
      divider: sa.bottom,
      dividerIsRa: c.querySelector('button.row-btn[data-graha="Ra"]').closest('tr').classList.contains('divider'),
      head: hb.bottom,
      hx: Math.round(hb.left + hb.width / 2),
      tokens: { 'line-strong': tok('--line-strong'), 'line-faint': tok('--line-faint'), line: tok('--line'), accent: tok('--accent') },
    }
  })
  const at = async (x, yLine) => {
    const y0 = Math.floor(yLine) - 3
    const cap = await capture(ctx, { x: x - 1, y: y0, width: 2, height: 6 })
    // the surfaces above and below the edge (a header cell and a row, or two rows); the line differs from both
    const bg = cap.px(1, 0)
    const below = cap.px(1, cap.h - 1)
    const rows = []
    for (let y = 0; y < cap.h; y++) if (dist(cap.px(1, y), bg) > 2 && dist(cap.px(1, y), below) > 2) rows.push(y)
    const colour = rows.length ? cap.px(1, rows[Math.floor(rows.length / 2)]) : bg
    const near = Object.entries(g.tokens).sort((a, b) => dist(a[1], colour) - dist(b[1], colour))[0]
    // where the line sits against the edge, in CSS px (+ below it): its rows' centre minus the edge's device row
    const centre = rows.length ? Math.round(((rows[0] + rows[rows.length - 1] + 1) / 2 / cap.sf - (yLine - y0)) * 100) / 100 : null
    return { rows: rows.length, colour: hex(colour), bg: hex(bg), near: near[0], off: dist(near[1], colour), centre, sf: cap.sf }
  }
  return { dividerIsRa: g.dividerIsRa, tokens: Object.fromEntries(Object.entries(g.tokens).map(([k, v]) => [k, hex(v)])), rule: await at(g.x, g.rule), divider: await at(g.x, g.divider), head: await at(g.hx, g.head) }
}

/**
 * The inspector's lists and asides as laid out (U3.md §3 one list grammar): every unbroken unit (`.nw`, the Why
 * equation's `.tm`) on one line, and every `·` on the line of the text before it (no line starts with a separator).
 */
const wrapAudit = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('aside.inspector .ins-body')
    // drawn text only: not the words a screen reader hears, nor a `lines` list's copy-only separator (`.copy-sep`,
    // clipped to nothing: its text box still sits where a drawn `·` would, at the line's end, U3-f2 item 9)
    const shown = (n) => {
      const el = n.nodeType === Node.TEXT_NODE ? n.parentElement : n
      return !!el && !el.closest('.visually-hidden, .copy-sep') && el.getClientRects().length > 0
    }
    // on two lines: one of the unit's boxes lies wholly below another (boxes on one line overlap vertically)
    const lines = (e) => {
      const rs = [...e.getClientRects()].filter((r) => r.width > 0)
      return rs.some((a) => rs.some((b) => a.top >= b.bottom - 1))
    }
    const split = [...root.querySelectorAll('.nw, .tm')].filter(shown).filter(lines).map((e) => e.textContent)
    const texts = []
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (shown(n)) texts.push(n)
    const rectOf = (n, i) => {
      const r = document.createRange()
      r.setStart(n, i)
      r.setEnd(n, i + 1)
      return r.getClientRects()[0] ?? null
    }
    // the rect of the last visible character before text node k's offset i (spaces and no-break spaces skipped)
    const before = (k, i) => {
      for (let kk = k, j = i - 1; kk >= 0; kk--, j = kk >= 0 ? texts[kk].textContent.length - 1 : -1) {
        const t = texts[kk].textContent
        for (; j >= 0; j--) if (/\S/.test(t[j])) return rectOf(texts[kk], j)
      }
      return null
    }
    const mid = (r) => (r.top + r.bottom) / 2
    const lead = []
    let dots = 0
    texts.forEach((n, k) => {
      const t = n.textContent
      for (let i = t.indexOf('·'); i >= 0; i = t.indexOf('·', i + 1)) {
        dots++
        const d = rectOf(n, i)
        const p = before(k, i)
        if (d && p && Math.abs(mid(d) - mid(p)) > 3) lead.push(t.slice(Math.max(0, i - 12), i + 12))
      }
    })
    // a literal "none" where the empty token belongs (the words a screen reader hears are not counted)
    const literalNone = [...root.querySelectorAll('dd')]
      .filter((dd) => {
        const c = dd.cloneNode(true)
        c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
        return /\bnone\b/i.test(c.textContent)
      })
      .map((dd) => dd.textContent)
    // nothing runs past its value column: every shown text box of a kv value ends inside the value's box, and the body
    // never scrolls sideways (an unbroken `Pi −28 min 27 s +1 h 11 min 10 s holds` ran past the panel's edge, U3-f)
    const overrun = []
    for (const dd of root.querySelectorAll('dl.kv dd')) {
      const right = dd.getBoundingClientRect().right
      for (let n = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT), t = n.nextNode(); t; t = n.nextNode()) {
        if (!shown(t) || !t.textContent.trim()) continue
        const r = document.createRange()
        r.selectNodeContents(t)
        const over = Math.max(0, ...[...r.getClientRects()].map((b) => b.right - right))
        if (over > 0.5) overrun.push(`${t.textContent.trim()} (${Math.round(over * 10) / 10} px)`)
      }
    }
    // each key on its value's first line: the key's baseline and the first visible text of its value's (a two-line
    // inline-block first item sat on its last line, so `Kuja` stood beside the reading's second line, U3-f)
    const baseline = (node) => {
      const s = document.createElement('span')
      s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
      node.parentNode.insertBefore(s, node)
      const y = s.getBoundingClientRect().bottom
      s.remove()
      return y
    }
    const firstText = (el) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim() && shown(n) && !/flex|grid/.test(getComputedStyle(n.parentElement).display)) return n
      return null
    }
    const keyOff = []
    for (const dt of root.querySelectorAll('dl.kv > dt')) {
      if (!shown(dt)) continue
      const a = firstText(dt)
      const b = dt.nextElementSibling ? firstText(dt.nextElementSibling) : null
      if (!a || !b) continue
      const d = Math.round((baseline(a) - baseline(b)) * 100) / 100
      if (Math.abs(d) > 0.5) keyOff.push(`${dt.textContent.trim()} ${d} px`)
    }
    return { units: root.querySelectorAll('.nw, .tm').length, dots, split, lead, literalNone, overrun, keyOff, sideways: root.scrollWidth - root.clientWidth }
  })

/**
 * Baselines (a zero-size inline-block set just before a text): every shown text of every Grahas row (the row button's
 * abbreviation and name, every cell's words, figures and tags) against the row's Longitude figure, and each inspector
 * kv key against its value, with the kv rows' pitch. A row's offenders are listed as `text d`.
 */
const baselines = (page) =>
  page.evaluate(() => {
    // A text that is a flex item of its own (the chalit pair's `6` in `6 → 7`) is measured inside a span standing in
    // for its anonymous item: a probe set beside it would be a flex item itself, centred, not on a baseline.
    const at = (node) => {
      const s = document.createElement('span')
      s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
      let wrap = null
      if (node.nodeType === Node.TEXT_NODE && /flex|grid/.test(getComputedStyle(node.parentElement).display)) {
        wrap = document.createElement('span')
        node.parentNode.insertBefore(wrap, node)
        wrap.append(s, node)
      } else if (node.nodeType === Node.TEXT_NODE) node.parentNode.insertBefore(s, node)
      else node.prepend(s)
      const y = s.getBoundingClientRect().bottom
      s.remove()
      if (wrap) wrap.replaceWith(node)
      return y
    }
    const texts = (el) => {
      const out = []
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const p = n.parentElement
        if (n.textContent.trim() && !p.closest('.visually-hidden, svg') && p.getClientRects().length) out.push(n)
      }
      return out
    }
    const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
    const rows = [...c.querySelectorAll('table.planets tbody tr')].map((tr) => {
      const ref = at(texts(tr.querySelector('.lonc'))[0])
      const all = texts(tr).map((n) => ({ t: n.textContent.trim().slice(0, 10), d: Math.round((at(n) - ref) * 100) / 100 }))
      return { p: tr.querySelector('[data-graha]').getAttribute('data-graha'), n: all.length, off: all.filter((x) => Math.abs(x.d) > 0.01).map((x) => `${x.t} ${x.d}`) }
    })
    const dts = [...document.querySelectorAll('aside.inspector dl.kv:not(.panchanga-dl) > dt')].filter((d) => d.getClientRects().length)
    const kv = dts.map((dt) => {
      const dd = dt.nextElementSibling
      return { k: dt.textContent.trim(), d: Math.round((at(dt) - at(dd)) * 100) / 100, top: dt.getBoundingClientRect().top, h: Math.round(dd.getBoundingClientRect().height * 10) / 10 }
    })
    const pitch = kv.slice(1).map((r, i) => ({ k: kv[i].k, one: kv[i].h <= 21, p: Math.round((r.top - kv[i].top) * 100) / 100 }))
    return { rows, kv: kv.map(({ k, d, h }) => ({ k, d, h })), pitch }
  })

/**
 * The keyboard focus ring of `sel` as the window draws it (`capturePage`): along the middle 60 % of each side of the
 * element's box (4 px around it), the share of device columns (top, bottom) or rows (left, right) that hold a pixel of
 * the ring's colour. A ring painted over (by the table panel, the sticky header, a clip) shows less than 1 there. The
 * colour is the element's outline, or its ::before's where the face draws the ring.
 */
async function ringSeen(ctx, sel) {
  const { page } = ctx
  await page.keyboard.press('Shift')
  await page.locator(sel).first().evaluate((el) => el.focus())
  await page.mouse.move(1, 1)
  await page.waitForTimeout(120)
  const g = await page.locator(sel).first().evaluate((el) => {
    const b = el.getBoundingClientRect()
    const pe = getComputedStyle(el, '::before')
    const src = pe.outlineStyle !== 'none' ? pe : getComputedStyle(el)
    return { x: b.left, y: b.top, w: b.width, h: b.height, fv: el.matches(':focus-visible'), c: src.outlineColor.match(/[\d.]+/g).slice(0, 3).map(Number) }
  })
  const pad = 4
  const img = await capture(ctx, { x: Math.floor(g.x - pad), y: Math.floor(g.y - pad), width: Math.ceil(g.w + 2 * pad), height: Math.ceil(g.h + 2 * pad) })
  const band = Math.round((pad + 5) * img.sf)
  const hit = (x, y) => dist(img.px(x, y), g.c) <= 40
  const share = (from, to, test) => {
    let n = 0
    let k = 0
    for (let i = Math.round(from); i < Math.round(to); i++, n++) if (test(i)) k++
    return Math.round((k / n) * 100) / 100
  }
  const any = (a, b, f) => {
    for (let j = a; j < b; j++) if (f(j)) return true
    return false
  }
  const x0 = img.w * 0.2
  const x1 = img.w * 0.8
  const y0 = img.h * 0.2
  const y1 = img.h * 0.8
  return {
    fv: g.fv,
    top: share(x0, x1, (x) => any(0, band, (y) => hit(x, y))),
    bottom: share(x0, x1, (x) => any(img.h - band, img.h, (y) => hit(x, y))),
    left: share(y0, y1, (y) => any(0, band, (x) => hit(x, y))),
    right: share(y0, y1, (y) => any(img.w - band, img.w, (x) => hit(x, y))),
  }
}
const ringWhole = (r) => r.fv && r.top >= 0.95 && r.bottom >= 0.95 && r.left >= 0.95 && r.right >= 0.95
const ringSaid = (r) => `top ${r.top}, bottom ${r.bottom}, left ${r.left}, right ${r.right}${r.fv ? '' : ', not :focus-visible'}`

/**
 * The Grahas rows' viewport (U3.md §1): its height against the header and the row pitch, the rows cut at its end, the
 * scrollbar's width and the snap type.
 */
const rowViewport = (page) =>
  page.evaluate(() => {
    const w = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas .ptable-wrap')
    const t = w.querySelector('table')
    const head = t.tHead.getBoundingClientRect().height
    const pitch = t.tBodies[0].rows[0].getBoundingClientRect().height
    const end = w.getBoundingClientRect().top + w.clientTop + w.clientHeight
    const rowsShown = Math.round(((w.clientHeight - head) / pitch) * 1000) / 1000
    const lower = w.closest('.lower').getBoundingClientRect()
    return {
      ch: w.clientHeight,
      head,
      pitch,
      rowsShown,
      whole: Math.abs(rowsShown - Math.round(rowsShown)) < 0.01,
      rest: Math.round((lower.bottom - parseFloat(getComputedStyle(w.closest('.lower')).paddingBottom || '0') - w.getBoundingClientRect().bottom) * 100) / 100,
      cut: [...t.tBodies[0].rows].filter((r) => { const b = r.getBoundingClientRect(); return b.top < end - 0.5 && b.bottom > end + 0.5 }).map((r) => r.querySelector('[data-graha]').getAttribute('data-graha')),
      bar: w.offsetWidth - w.clientWidth - w.clientLeft * 2,
      st: w.scrollTop,
      snap: getComputedStyle(w).scrollSnapType,
    }
  })
/** The open ⌄ menu: overflow, scrollbar, its last item, and items whose right end is hidden (the workspace clips). */
const menuFit = (page) =>
  page.getByRole('menu').evaluate((m) => {
    const items = [...m.querySelectorAll('[role="menuitemradio"]')]
    const cutRight = items
      .filter((it) => {
        const b = it.getBoundingClientRect()
        const top = document.elementFromPoint(b.right - 3, b.top + b.height / 2)
        return !top || !it.contains(top)
      })
      .map((it) => it.querySelector('.k')?.textContent)
    return {
      over: m.scrollHeight - m.clientHeight,
      bar: m.offsetWidth - m.clientWidth - parseFloat(getComputedStyle(m).borderLeftWidth) - parseFloat(getComputedStyle(m).borderRightWidth),
      last: items.at(-1)?.querySelector('.k')?.textContent,
      cutRight,
    }
  })
/**
 * The space before every `·` of the inspector's lists (the gap from the ink before it to its own ink, on one line):
 * one list grammar draws one word space there, whether the separator ends a fact or leads a muted aside.
 */
const dotGaps = (page) =>
  page.evaluate(() => {
    const out = []
    for (const dd of document.querySelectorAll('aside.inspector .ins-view dl.kv dd')) {
      const chars = []
      const tw = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT)
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        // drawn separators only (a `lines` list's `.copy-sep` is copy-only, clipped to nothing: U3-f2 item 9)
        if (n.parentElement.closest('.visually-hidden, .copy-sep')) continue
        for (let i = 0; i < n.textContent.length; i++) {
          if (/\s/.test(n.textContent[i])) continue
          const r = document.createRange()
          r.setStart(n, i)
          r.setEnd(n, i + 1)
          const b = r.getBoundingClientRect()
          if (b.width) chars.push({ c: n.textContent[i], l: b.left, r: b.right, t: b.top })
        }
      }
      for (let i = 1; i < chars.length; i++) {
        const [p, d] = [chars[i - 1], chars[i]]
        if (d.c === '·' && Math.abs(p.t - d.t) < 6) out.push({ k: dd.previousElementSibling?.textContent.trim(), at: `${p.c}·`, gap: Math.round((d.l - p.r) * 100) / 100 })
      }
    }
    return out
  })
const gapsSaid = (g) => [...new Set(g.map((x) => x.gap))].join('/')

/**
 * The inspector's Latitude row: the figure, the side phrase, whether the phrase is one line on the figure's, and the
 * room it takes (figure's left to phrase's right) in the value column's width.
 */
const latitudeRow = (page) =>
  page.locator('aside.inspector dl.kv dt', { hasText: 'Latitude' }).evaluate((dt) => {
    const dd = dt.nextElementSibling
    const num = dd.querySelector('.num')
    const ph = dd.querySelector('.solo')
    const lines = [...ph.getClientRects()].filter((r) => r.width > 0)
    const r2 = (x) => Math.round(x * 10) / 10
    const used = lines.length ? r2(lines[lines.length - 1].right - num.getBoundingClientRect().left) : null
    return { fig: num.textContent, phrase: ph.textContent, oneLine: lines.length === 1 && Math.abs(lines[0].top - num.getBoundingClientRect().top) < 3, used, room: r2(dd.getBoundingClientRect().width) }
  })
/**
 * The side follows the figure as shown: `+` north, `−` south; a figure of all zeros unsigned, "on the ecliptic". The
 * sides are the prototype's words (components.js: `north of ecliptic`); this check expected the port's `north of the
 * ecliptic`, which at two decimals on the seconds (194.9 px in the 190 px column) could not share the figure's line.
 */
const latitudeOk = (l) => {
  const zero = !/[1-9१-९]/.test(l.fig)
  const side = zero ? 'on the ecliptic' : l.fig.startsWith('+') ? 'north of ecliptic' : l.fig.startsWith('−') ? 'south of ecliptic' : null
  return l.oneLine && l.phrase === side && !(zero && /^[+−]/.test(l.fig))
}
const latitudeSaid = (l) => `${l.p ?? ''} ${l.fig} ${l.phrase}${l.oneLine ? '' : ' (wrapped)'}${l.used !== null ? ` ${l.used} px in ${l.room}` : ''}`.trim()

/**
 * What a copy of each inspector kv value holds (base.css: a copy holds what is seen; U3 QA round 4 copied
 * `Śatruenemy`, `+14°56′51″per day`, `—none`, where a value and its muted aside were set apart by a CSS margin alone):
 * - `copied`: the selection's text of the dd (selectNodeContents, as a drag across it), and `shown`, its visible words
 *   (text outside `.visually-hidden`) with every run of white space one space; a copy must equal `shown`, with single
 *   spaces (a no-break space counts as one) and no line break;
 * - `glued`: two visible text runs that meet without white space although the ink between them is apart (more than
 *   1.5 px on one line, half a word space: the retrograde mark's 1 px is kerning, not a gap; or a line break): words a
 *   copy would run together;
 * - `gaps`: the drawn gap before each muted aside (`.t3` that is not `solo`, `lead`, nested or the empty token) and
 *   before the Latitude's side (after `.pre-aside`): 5 px, its no-break word space plus its margin; before a Devanagari
 *   gloss: base.css's 0.38em at 11 px, 4.18 px. Measured from the last visible grapheme before it to its first.
 */
const copyAudit = (page) =>
  page.evaluate(() => {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    const out = []
    for (const dd of document.querySelectorAll('aside.inspector .ins-view dl.kv dd')) {
      const key = dd.previousElementSibling?.textContent.replace(/\s+/g, ' ').trim()
      const sel = window.getSelection()
      sel.removeAllRanges()
      const rg = document.createRange()
      rg.selectNodeContents(dd)
      sel.addRange(rg)
      const copied = sel.toString()
      sel.removeAllRanges()
      const texts = []
      const tw = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT)
      // a range's drawn arrow (`.rng-arw`, the shared SVG `arrowr`) is seen, and its word ("to") is what a copy holds
      // for it, as the intake's range arrow: its hidden word counts as shown
      const seen = (el) => !el.closest('.visually-hidden') || !!el.closest('.rng-arw')
      for (let n = tw.nextNode(); n; n = tw.nextNode()) if (seen(n.parentElement) && n.parentElement.getClientRects().length && n.textContent) texts.push(n)
      const shown = texts.map((n) => n.textContent).join('').replace(/[\s\u00a0]+/g, ' ').trim()
      // every visible grapheme in order, white space included, with its box (none for white space)
      const gs = []
      for (const n of texts) {
        for (const s of seg.segment(n.textContent)) {
          const ws = /^[\s\u00a0]+$/.test(s.segment)
          let b = null
          if (!ws) {
            const r = document.createRange()
            r.setStart(n, s.index)
            r.setEnd(n, s.index + s.segment.length)
            b = r.getBoundingClientRect()
          }
          gs.push({ n, i: s.index, ws, b, g: s.segment })
        }
      }
      const oneLine = (a, b) => Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 8
      const r2 = (x) => Math.round(x * 100) / 100
      const glued = []
      for (let k = 1; k < gs.length; k++) {
        const [p, d] = [gs[k - 1], gs[k]]
        if (p.ws || d.ws || p.n === d.n) continue
        const apart = !oneLine(p.b, d.b) ? 'a line break' : d.b.left - p.b.right > 1.5 ? `${r2(d.b.left - p.b.right)} px` : null
        if (apart) glued.push(`${p.g}|${d.g} (${apart})`)
      }
      // the drawn gap before an element: from the last visible grapheme before its first to that first
      const before = (el, want) => {
        const k = gs.findIndex((x) => !x.ws && el.contains(x.n))
        let j = k - 1
        while (j >= 0 && gs[j].ws) j--
        if (k < 0 || j < 0 || !oneLine(gs[j].b, gs[k].b)) return null
        return { at: `${gs[j].g}|${gs[k].g}`, gap: r2(gs[k].b.left - gs[j].b.right), want }
      }
      const gaps = []
      for (const t of dd.querySelectorAll('.t3:not(.solo):not(.lead):not(.none):not(.none > .t3)')) if (!t.parentElement.closest('.t3')) gaps.push(before(t, 5))
      for (const t of dd.querySelectorAll('.pre-aside + .solo')) gaps.push(before(t, 5))
      for (const t of dd.querySelectorAll('.deva-gloss')) gaps.push(before(t, 4.18))
      out.push({ key, copied, shown, glued, gaps: gaps.filter(Boolean) })
    }
    return out
  })
/**
 * Cohesion U3-q1 item 4: a greyed value's dotted "varies" rule ends at its glyphs. The rule a box draws reaches every
 * piece of text inside it, word spaces included, but never into an atomic inline (an icon, a tag, an inline-block):
 * so a word space between the dotted text and such a mark draws a stub of rule with nothing above it (the Moon range's
 * `Aq 17°16′ → Pi 2°29′`: 3 px each side of the plain arrow; a special point's value before its Unverified tag). For
 * every atomic mark that sits in dotted text and draws no rule of its own, the shown text right before and right after
 * it must not end or start with a white-space character that the rule reaches. `marks` counts the marks checked.
 */
const stubAudit = (page) =>
  page.locator('aside.inspector .ins-view').evaluate((root) => {
    const hiddenEl = (el) => !!el.closest('.visually-hidden') || el.getClientRects().length === 0
    const atomic = (el) => (el instanceof SVGElement ? el.ownerSVGElement === null : /^inline-(block|flex|grid|table)$/.test(getComputedStyle(el).display))
    const underlined = (el) => getComputedStyle(el).textDecorationLine.includes('underline')
    // the box whose underline reaches the inside of `el` (null: none, or stopped at an atomic or out-of-flow box)
    const ruleAt = (el) => {
      for (let e = el; e && root.contains(e); e = e.parentElement) {
        if (underlined(e)) return e
        const cs = getComputedStyle(e)
        if (atomic(e) || cs.position === 'absolute' || cs.position === 'fixed' || cs.float !== 'none') return null
      }
      return null
    }
    const texts = []
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (n.textContent && !hiddenEl(n.parentElement)) texts.push(n)
    const shown = (el) => (el.closest('dd, .pos, .pos-sub')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)
    const faults = []
    let marks = 0
    for (const el of root.querySelectorAll('*')) {
      if (!atomic(el) || hiddenEl(el) || !el.parentElement || !ruleAt(el.parentElement)) continue
      // a mark that draws its own rule (a chip dotted itself) continues the line, so a space beside it is no stub
      if (underlined(el) || [...el.querySelectorAll('*')].some(underlined)) continue
      marks += 1
      const outside = texts.filter((t) => !el.contains(t))
      const before = outside.filter((t) => t.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).pop()
      const after = outside.find((t) => t.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)
      if (before && ruleAt(before.parentElement) && /\s$/.test(before.textContent)) faults.push(`a rule under the space before ${el.className.baseVal ?? el.className} in “${shown(el)}”`)
      if (after && ruleAt(after.parentElement) && /^\s/.test(after.textContent)) faults.push(`a rule under the space after ${el.className.baseVal ?? el.className} in “${shown(el)}”`)
    }
    return { marks, faults }
  })

/** The rows whose copy is not their visible words with single spaces, or whose drawn aside gap moved. */
const copyFaults = (rows) =>
  rows.flatMap((r) => {
    const f = []
    if (/\n|[\s\u00a0]{2,}|^[\s\u00a0]|[\s\u00a0]$/.test(r.copied) || r.copied.replace(/\u00a0/g, ' ') !== r.shown) f.push(`copies “${r.copied.replace(/\n/g, '⏎')}”, shows “${r.shown}”`)
    if (r.glued.length) f.push(`runs together ${r.glued.join(', ')}`)
    const off = r.gaps.filter((g) => Math.abs(g.gap - g.want) > 0.05)
    if (off.length) f.push(`aside gap ${off.map((g) => `${g.at} ${g.gap} px (want ${g.want})`).join(', ')}`)
    return f.length ? [`${r.key}: ${f.join('; ')}`] : []
  })
const copySaid = (rows) => {
  const g = rows.flatMap((r) => r.gaps.map((x) => x.gap))
  const eg = (rows.some((r) => r.gaps.length) ? rows.filter((r) => r.gaps.length) : rows).slice(0, 3)
  return `${rows.length} rows, ${g.length ? `${g.length} aside gaps ${[...new Set(g)].join('/')} px` : 'no aside'}; e.g. ${eg.map((r) => `“${r.copied.replace(/\u00a0/g, ' ')}”`).join(', ')}`
}

/**
 * The nakṣatra as the Graha inspector names it in three places (the kv row, "Why <nakṣatra> <pada>?", the Moon's
 * "Seeds Viṃśottarī: <nakṣatra>"): each name's text, lang and face, and the heading's and the seed line's heights
 * (a Devanagari run must not grow its line: 18 px heading, 16 px per question line).
 */
const nakNames = (page) =>
  page.locator('aside.inspector').evaluate((ins) => {
    const said = (e) => (e ? { text: e.textContent.trim(), lang: e.getAttribute('lang'), deva: e.classList.contains('deva') } : null)
    const names = (el) => [...el.children].filter((c) => c.tagName === 'SPAN' && !c.classList.contains('num') && !c.classList.contains('op'))
    const dt = [...ins.querySelectorAll('dl.kv dt')].find((d) => d.textContent.trim() === 'Nakṣatra')
    const h2 = [...ins.querySelectorAll('.sec-h h2')].find((h) => /^Why\b/.test(h.textContent.trim()))
    const q = [...ins.querySelectorAll('.why-step .q')].find((x) => /^Seeds\b/.test(x.textContent.trim()))
    const h = (e) => (e ? Math.round(e.getBoundingClientRect().height * 100) / 100 : null)
    return { kv: said(dt?.nextElementSibling?.firstElementChild ?? null), why: h2 ? said(names(h2)[0] ?? null) : null, seed: q ? said(names(q)[1] ?? null) : null, h2: h(h2), q: h(q) }
  })
/**
 * Devanagari's language tag (DESIGN I8: IAST `sa-Latn`, Devanagari `sa-Deva`; model/names `langOf`). Round 3 tagged
 * Devanagari `hi`; the checks below expected that retired tag.
 */
const DEVA = 'sa-Deva'
/** One spelling and one tag for the nakṣatra in the three places, the label mode's (`lang`: sa-Deva, sa-Latn). */
const nakNamesOk = (n, lang) =>
  !!n.kv && !!n.why && !!n.seed && n.kv.text === n.why.text && n.kv.text === n.seed.text && [n.kv, n.why, n.seed].every((x) => x.lang === lang && x.deva === (lang === DEVA)) && n.h2 === 18 && n.q !== null && n.q > 0 && n.q % 16 === 0
const nakNamesSaid = (n) => `kv ${n.kv?.text} (${n.kv?.lang ?? 'no lang'}), heading “Why ${n.why?.text} …?” (${n.why?.lang ?? 'no lang'}, ${n.h2} px), seed “${n.seed?.text}” (${n.seed?.lang ?? 'no lang'}, line ${n.q} px)`

/**
 * The chart header's Born / Place rows (U1b's ChartHeader, shell.css `.id-meta`): the Born row's height and the
 * Place row's top from the list's top, to the hundredth of a px.
 */
const headerRows = (page) =>
  page.evaluate(() => {
    const dl = document.querySelector('.chart-meta')
    const dd = [...(dl?.querySelectorAll('dd') ?? [])]
    if (!dl || dd.length < 2) return null
    const r = (e) => e.getBoundingClientRect()
    const k = (x) => Math.round(x * 100) / 100
    return { born: k(r(dd[0]).height), place: k(r(dd[1]).top - r(dl).top), vara: [...dd[0].querySelectorAll('[lang]')].pop()?.textContent ?? '' }
  })

/**
 * The inspector hero's lines (U3.md §4 Hero), each from the top of the hero's section, to the hundredth of a px: the
 * hero's disc (the Moon porthole or the numeral), the name row's height and baseline, the position row's height and the
 * baseline of its figures (else of its first run), the subline's top and baseline, and the first kv row's top. One
 * baseline box in every label script (U3 q3: a Devanagari `कुं` set the figures 3.5 px low and the kv body 6 px).
 * A baseline is a zero-size inline-block set at the start of a row's flex item, so it sits on that item's line.
 */
const heroBox = (page) =>
  page.locator('aside.inspector').evaluate((ins) => {
    const at = (el) => {
      const s = document.createElement('span')
      s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
      el.prepend(s)
      const y = s.getBoundingClientRect().bottom
      s.remove()
      return y
    }
    const hero = ins.querySelector('.hero')
    if (!hero) return null
    const top = hero.closest('.ins-sec').getBoundingClientRect().top
    const k = (y) => Math.round((y - top) * 100) / 100
    const h = (e) => Math.round(e.getBoundingClientRect().height * 100) / 100
    const nm = hero.querySelector('.nm')
    const pos = hero.querySelector('.pos')
    const sub = hero.querySelector('.pos-sub')
    const dt = ins.querySelector('.ins-sec + .ins-sec dl.kv dt')
    return {
      disc: k(hero.firstElementChild.getBoundingClientRect().top),
      nmH: h(nm),
      nm: k(at(nm.firstElementChild)),
      posH: pos ? h(pos) : null,
      pos: pos ? k(at(pos.querySelector(':scope > .num') ?? pos.firstElementChild)) : null,
      sub: sub ? k(sub.getBoundingClientRect().top) : null,
      subB: sub ? k(at(sub)) : null,
      kv: dt ? k(dt.getBoundingClientRect().top) : null,
      text: hero.querySelector('.hero-t').textContent.replace(/\s+/g, ' ').trim(),
    }
  })
/** The fields two hero boxes must share (every one but the text). */
const heroSame = (a, b) => !!a && !!b && ['disc', 'nmH', 'nm', 'posH', 'pos', 'sub', 'subB', 'kv'].every((f) => a[f] === b[f])
const heroSaid = (r) => (r ? `“${r.text}”: disc ${r.disc}, name ${r.nmH} px at ${r.nm}, position ${r.posH ?? '—'} px at ${r.pos ?? '—'}, subline ${r.sub ?? '—'} (baseline ${r.subB ?? '—'}), kv ${r.kv ?? '—'}` : 'no hero')

/**
 * The signs' Devanagari names (display §2.2; @shared/constants SIGN_NAMES), index = sign 0..11, and the two whose
 * Devanagari abbreviation is the whole name (कर्क, कन्या): the Grahas table and the inspector write those once.
 */
const SIGN_HI = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन']
const SIGN_HI_WHOLE = ['कर्क', 'कन्या']
/**
 * Every inspector line that can name a sign (the hero's name, position and sub lines; each kv value, keyed by its kv
 * key) as a reader sees it, screen-reader words left out: `twice`, the lines holding one sign word more than once
 * (U3 q2: the D9 row `कन्या कन्या`, the Bhāva hero `कर्क कर्क`); `whole`, the lines holding a whole-name sign once, so
 * the check can say it met them.
 */
const signLines = (page) =>
  page.locator('aside.inspector .ins-view').evaluate(
    (v, [names, wholes]) => {
      const shown = (el) => {
        const c = el.cloneNode(true)
        c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
        return c.textContent.replace(/\s+/g, ' ').trim()
      }
      const lines = [...v.querySelectorAll('.hero .nm, .hero .pos, .hero .pos-sub')].map((el) => ({ k: `hero ${el.className}`, t: shown(el) }))
      for (const dd of v.querySelectorAll('dl.kv dd')) lines.push({ k: dd.previousElementSibling?.textContent.replace(/\s+/g, ' ').trim() ?? '?', t: shown(dd) })
      const twice = []
      const whole = []
      for (const l of lines) {
        const w = l.t.match(/[ऀ-ॿ]+/g) ?? []
        const count = (x) => w.filter((y) => y === x).length
        if (names.some((x) => count(x) > 1)) twice.push(`${l.k}: “${l.t}”`)
        if (wholes.some((x) => count(x) === 1)) whole.push(`${l.k}: “${l.t}”`)
      }
      return { lines: lines.length, twice, whole }
    },
    [SIGN_HI, SIGN_HI_WHOLE],
  )

/**
 * The inspector's D9 row as a reader sees it (screen-reader words left out), and each of its Sanskrit terms
 * (`[data-d9-term]`: vargottama, the puṣkara navāṃśa) with its words and `lang`; null where the focus has no D9 row.
 */
const d9Row = (page) =>
  page.locator('aside.inspector .ins-view').evaluate((v) => {
    const dd = [...v.querySelectorAll('dl.kv dt')].find((d) => d.textContent.trim() === 'D9')?.nextElementSibling
    if (!dd) return null
    const c = dd.cloneNode(true)
    c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
    return {
      text: c.textContent.replace(/\s+/g, ' ').trim(),
      terms: [...dd.querySelectorAll('[data-d9-term]')].map((e) => ({ term: e.dataset.d9Term, t: e.textContent.trim(), lang: e.querySelector('[lang]')?.getAttribute('lang') ?? '' })),
    }
  })
/** The D9 row's terms in Devanagari (the label mode changes the script of Sanskrit terms, as षष्ट्यंश and वर्गो). */
const D9_TERM_HI = { vargottama: 'वर्गोत्तम', pushkara: 'पुष्कर नवांश' }

/**
 * The inspector's Sarvāṣṭaka row: its words (hidden words left out), the count's title, and whether any of the
 * inspector's text, titles or labels says "bindu" (the Aṣṭakavarga view counts points (rekhā), lead review).
 */
const savRow = (page) =>
  page.locator('aside.inspector').evaluate((ins) => {
    const dt = [...ins.querySelectorAll('dl.kv dt')].find((d) => d.textContent.trim() === 'Sarvāṣṭaka')
    const dd = dt?.nextElementSibling
    const unit = dd?.querySelector('[title]')
    const said = [ins.textContent, ...[...ins.querySelectorAll('[title], [aria-label]')].map((e) => `${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`)].join(' ')
    return {
      unit: unit ? unit.textContent.replace(/\s+/g, ' ').trim() : null,
      title: unit?.getAttribute('title') ?? null,
      aside: dd?.querySelector(':scope > .t3')?.textContent.trim() ?? null,
      // on one line: no box of the unit lies wholly below another (a culled inline's rects are its runs', one each)
      oneLine: unit ? ((rs) => rs.length > 0 && !rs.some((x) => rs.some((y) => x.top >= y.bottom - 1)))([...unit.getClientRects()].filter((r) => r.width > 0)) : false,
      bindu: /bindu/i.test(said),
    }
  })
const savSaid = (r) => `“${r.unit}”${r.aside ? ` then “${r.aside}”` : ''} (title “${r.title}”${r.oneLine ? '' : ', split across lines'}${r.bindu ? '; “bindu” still in the inspector' : ''})`

/**
 * The quarter of a nakṣatra as the inspector and the Grahas table write it (lead review: `pāda`, as the Pañcāṅga
 * does): the table's header, the Why step's words and result, the ruler's labels and name, and every text, title or
 * label of the inspector and the table that still says `pada` (the ārūḍha pada is Jaimini's, never shown here).
 * Where the derivation states the quarter as a value (the result, the ruler's labels) its word follows the label mode,
 * as the Pañcāṅga's (`पाद 1` in Devanagari, U3 QA): each with its term's `lang`. The equation line's height, and each
 * ruler label as drawn (its advance centred on its x) against its quarter of the band and every marker line.
 */
const paadaWords = (page) =>
  page.evaluate(() => {
    const ins = document.querySelector('aside.inspector')
    const table = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas table.planets')
    const said = (root) => [root.textContent, ...[...root.querySelectorAll('[title], [aria-label]')].map((e) => `${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`)].join(' ')
    const ruler = ins.querySelector('svg.pada-ruler')
    const res = [...ins.querySelectorAll('.why-step .res')].find((b) => /^(p\S*da|पाद) /.test(b.textContent.replace(/\s+/g, ' ').trim())) ?? null
    const k = (x) => Math.round(x * 100) / 100
    const band = ruler?.querySelector('rect.pr-band')
    const marks = ruler ? [...ruler.querySelectorAll('line.pr-m')].map((l) => Number(l.getAttribute('x1'))) : []
    const labels = ruler
      ? [...ruler.querySelectorAll('text.pr-t')].map((t, p) => {
          const x = Number(t.getAttribute('x'))
          const len = t.getComputedTextLength()
          const bx = Number(band.getAttribute('x'))
          const bw = Number(band.getAttribute('width'))
          const [a, b] = [bx + (p * bw) / 4, bx + ((p + 1) * bw) / 4]
          const [l, r] = [x - len / 2, x + len / 2]
          // r1 rounds the label's and the marker's x to 0.1 px each: 0.1 of slack on the 3 px clearance
          return { t: t.textContent, lang: t.getAttribute('lang'), inBand: l >= a && r <= b, clear: k(Math.min(Infinity, ...marks.map((m) => (m < x ? l - m : m - r)))) }
        })
      : []
    return {
      head: [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim()).find((t) => t.startsWith('Nakṣatra')) ?? null,
      headLang: [...([...table.querySelectorAll('thead th')].find((th) => th.textContent.trim().startsWith('Nakṣatra'))?.querySelectorAll('[lang="sa-Latn"]') ?? [])].map((e) => e.textContent).join(' | '),
      step: [...ins.querySelectorAll('.why-step .q')].map((q) => q.textContent.replace(/\s+/g, ' ').trim()).find((t) => /^Nakṣatra \S+ spans/.test(t)) ?? null,
      res: res ? res.textContent.replace(/\s+/g, ' ').trim() : null,
      resLang: res?.firstElementChild?.getAttribute('lang') ?? null,
      eqH: res ? k(res.closest('.eq').getBoundingClientRect().height) : null,
      ruler: labels.map((x) => x.t),
      rulerLang: [...new Set(labels.map((x) => x.lang))].join(' | '),
      rulerFit: labels.every((x) => x.inBand && x.clear >= 2.9),
      rulerClear: labels.map((x) => `${x.t} ${x.clear === Infinity ? 'no marker' : `${x.clear} px`}${x.inBand ? '' : ' (outside its quarter)'}`).join(', '),
      rulerName: ruler?.getAttribute('aria-label') ?? null,
      pada: /\bpadas?\b/.test(`${said(ins)} ${said(table)}`),
    }
  })

/**
 * The inspector's Related chips, part by part (U3.md §3 Graha, "One space inside a chip"): each chip's parts (swatch
 * or muted key, label, figure, aside: an element by its box, a figure by its text's range) and the space between each
 * part and the next. One space between parts, the chip's 6 px flex gap; a label sharing a text run with its figure is
 * one part with a word space in it (`Aspects 6`: 5 CSS px ink to ink, against `Owns 5`'s 8, U3 QA).
 */
const relatedChips = (page) =>
  page.locator('aside.inspector').evaluate((ins) =>
    [...ins.querySelectorAll('.related .rchip')].map((chip) => {
      const parts = [...chip.childNodes].flatMap((nd) => {
        if (nd.nodeType === Node.ELEMENT_NODE) {
          const r = nd.getBoundingClientRect()
          return r.width > 0 ? [{ t: nd.textContent.trim() || '▫', text: false, l: r.left, r: r.right }] : []
        }
        if (nd.nodeType !== Node.TEXT_NODE || !nd.textContent.trim()) return []
        const rg = document.createRange()
        rg.selectNodeContents(nd)
        const rs = [...rg.getClientRects()].filter((x) => x.width > 0)
        return rs.length ? [{ t: nd.textContent.trim(), text: true, l: Math.min(...rs.map((x) => x.left)), r: Math.max(...rs.map((x) => x.right)) }] : []
      })
      return {
        said: parts.map((p) => p.t).join('|'),
        gap: parseFloat(getComputedStyle(chip).columnGap),
        shared: parts.filter((p) => p.text && /\s/.test(p.t)).map((p) => p.t),
        gaps: parts.slice(1).map((p, i) => Math.round((p.l - parts[i].r) * 100) / 100),
      }
    }),
  )
/** Every chip's parts at its gap (within LayoutUnit rounding), no label in its figure's text run. */
const relatedOk = (cs, min) => cs.length >= min && cs.every((c) => c.gap === 6 && c.shared.length === 0 && c.gaps.length >= 1 && c.gaps.every((g) => Math.abs(g - c.gap) <= 0.05))
const relatedSaid = (cs) => cs.map((c) => `${c.said} [${c.gaps.join(', ')}]${c.shared.length ? ` (one run: ${c.shared.join(', ')})` : ''}`).join('; ')

/**
 * The sign columns' name track (U3-f item 12): per Rāśi and D9 column, each row's name's left edge (the element after
 * the abbreviation box) with the name and whether the cell writes it once (`कर्क`, `कन्या`: the abbreviation is the
 * name), how far the names spread, the names that end past their cell's content box, the window's width and the theme.
 */
const signTracks = (page) =>
  page.locator('.tab-panel:visible .view-overview.ov-canvas table.planets').evaluate((t) =>
    ['rasi', 'd9'].map((col) => {
      const xs = []
      const rows = []
      const over = []
      let once = 0
      for (const td of t.querySelectorAll(`tbody td[data-col="${col}"]`)) {
        const name = td.querySelector(':scope > .sab.trk + *')
        if (!name) continue
        const one = !td.querySelector(':scope > .sab.trk').textContent
        if (one) once += 1
        const nb = name.getBoundingClientRect()
        const cs = getComputedStyle(td)
        const tb = td.getBoundingClientRect()
        const x = Math.round((nb.left - tb.left) * 100) / 100
        xs.push(x)
        rows.push({ name: name.textContent.trim(), x, once: one })
        const edge = tb.left + td.clientLeft + td.clientWidth - parseFloat(cs.paddingRight)
        if (nb.right > edge + 0.01) over.push(`${name.textContent} ${Math.round((nb.right - edge) * 100) / 100} px`)
      }
      return {
        col,
        n: xs.length,
        once,
        rows,
        spread: xs.length ? Math.round((Math.max(...xs) - Math.min(...xs)) * 100) / 100 : 0,
        x: xs[0] ?? null,
        over,
        track: t.style.getPropertyValue(`--sab-${col}`),
        width: innerWidth,
        theme: document.documentElement.dataset.theme ?? '',
      }
    }),
  )
async function checkSignTracks(ctx, what) {
  const cols = await signTracks(ctx.page)
  ctx.check(
    cols.length === 2 && cols.every((c) => c.n >= 10 && c.spread <= 0.01 && c.over.length === 0 && c.track !== ''),
    `${what}: each sign column's names start at one x, inside their cells (${cols.map((c) => `${c.col}: ${c.n} names at ${c.x} px, spread ${c.spread} px, box ${c.track || 'unset'}${c.once ? `, ${c.once} written once` : ''}${c.over.length ? `; past the cell: ${c.over.join(', ')}` : ''}`).join('; ')})`,
  )
  return cols
}

/**
 * W24 (w2r #44): in Devanagari the D9 cell writes a sign whose abbreviation is its name (`कर्क`, `कन्या`) once, after
 * the empty abbreviation box (PlanetTable `SignCell` track), so its name starts at the column's one x with the others.
 * Measured on the Devanagari table: every D9 name's left edge in its cell, the once-written ones among them, within
 * 0.5 CSS px of each other (by design; recorded with the figures). `cols`: `checkSignTracks`'s measurement.
 */
function checkD9OnceAligned(ctx, what, cols) {
  const d9 = cols.find((c) => c.col === 'd9')
  const xs = d9 ? d9.rows.map((r) => r.x) : []
  const spread = xs.length ? Math.round((Math.max(...xs) - Math.min(...xs)) * 100) / 100 : null
  ctx.check(
    !!d9 && d9.once > 0 && spread !== null && spread <= 0.5,
    `W24, ${what} (${d9?.width ?? '?'} px, ${d9?.theme ?? '?'}): the D9 names start within 0.5 CSS px of one x, the once-written ones included (${(d9?.rows ?? []).map((r) => `${r.name} ${r.x}${r.once ? ' (once)' : ''}`).join(', ')}; spread ${spread} px)`,
  )
}

/**
 * A raw rule ID in a title (`KUJA-X-LEO-AQ`, `KOOTA-GANA-DM`): the engine's key, never words a reader is shown (U3-f2
 * item 2: the Kuja reading's "Cancelled by KUJA-X-…" title). Every title on the Overview and in the inspector.
 */
const RULE_ID = /\b[A-Z]+(-[A-Z0-9]+){2,}\b/
const ruleIdTitles = (page) =>
  page.evaluate(
    (src) => {
      const re = new RegExp(src)
      return [...document.querySelectorAll('aside.inspector [title], .tab-panel:not([hidden]) .view-overview [title]')].map((e) => e.getAttribute('title')).filter((t) => re.test(t))
    },
    RULE_ID.source,
  )

/**
 * The inspector's one-item-per-line lists (PanchangaBlock `Units lines`: the Yogas present, the Kuja readings, Also
 * lit): no line ends in a visible `·` (the separator is copy-only, `.copy-sep`, clipped to nothing), and an item that
 * wraps hangs, its continuation lines starting 1em right of its first (U3-f2 item 9).
 */
const linesAudit = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('aside.inspector .kv dd .ln')].map((ln) => {
      const em = parseFloat(getComputedStyle(ln).fontSize)
      const seps = [...ln.querySelectorAll(':scope > .copy-sep')].map((x) => x.getBoundingClientRect())
      const shown = [...ln.childNodes]
        .filter((n) => !(n.nodeType === 1 && (n.classList.contains('copy-sep') || n.classList.contains('visually-hidden'))))
        .map((n) => (n.nodeType === 1 ? [...n.querySelectorAll('.visually-hidden')].reduce((t, h) => t.replace(h.textContent, ''), n.textContent) : n.textContent))
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
      // the item's line boxes: its fragments (text runs, inline boxes; not the 1 px clipped copy-only and spoken
      // spans) clustered by top within most of a line's height, each line's leftmost x
      const lh = parseFloat(getComputedStyle(ln).lineHeight) || em * 1.5
      const r = document.createRange()
      r.selectNodeContents(ln)
      const frags = [...r.getClientRects()].filter((q) => q.width > 1.5 && q.height > 1.5).sort((x, y) => x.top - y.top)
      const lefts = []
      let top = -Infinity
      for (const q of frags) {
        if (q.top > top + lh * 0.6) {
          lefts.push(q.left)
          top = q.top
        } else lefts[lefts.length - 1] = Math.min(lefts[lefts.length - 1], q.left)
      }
      return {
        text: shown,
        trailingDot: /·$/.test(shown),
        sepShown: seps.some((q) => q.width > 1 || q.height > 1),
        lines: lefts.length,
        hang: lefts.length > 1 ? Math.round((Math.min(...lefts.slice(1)) - lefts[0]) * 100) / 100 : null,
        em,
      }
    }),
  )
const linesFaults = (ls) =>
  ls.flatMap((l) => [...(l.trailingDot ? [`“${l.text}” ends in ·`] : []), ...(l.sepShown ? [`“${l.text}”: its separator is drawn`] : []), ...(l.hang !== null && Math.abs(l.hang - l.em) > 0.5 ? [`“${l.text}”: continuation ${l.hang} px in, not 1em (${l.em} px)`] : [])])

/**
 * The birth-time strip's status words (`holds over ±5 min`, `changes within ±5 min`, `lasts under the ±5 min window`;
 * final nits: `shorter than the ±5 min window` read as if the window were short, where the sign's stretch is):
 * one line of their own under the edges, never broken mid-phrase (U3-f2 item 8: the status wrapped after `the`).
 */
const statusAudit = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('aside.inspector [data-sec="sensitivity"] [data-status-words]')].map((st) => {
      const dd = st.closest('dd')
      const r = document.createRange()
      r.selectNodeContents(st)
      const qs = [...r.getClientRects()].filter((q) => q.width > 1.5 && q.height > 1.5)
      const tops = qs.map((q) => q.top)
      const lh = parseFloat(getComputedStyle(st).lineHeight) || 20
      const ddLeft = dd.getBoundingClientRect().left + parseFloat(getComputedStyle(dd).paddingLeft)
      return {
        varga: dd.getAttribute('data-varga'),
        text: st.textContent.replace(/\s+/g, ' ').trim(),
        oneLine: qs.length > 0 && Math.max(...tops) - Math.min(...tops) < lh * 0.6,
        ownLine: qs.length > 0 && Math.abs(Math.min(...qs.map((q) => q.left)) - ddLeft) < 0.5,
      }
    }),
  )

/**
 * The strip's head note against the chart's banner (W9): the head names the window in the banner's word (`assumed ±5
 * min` where the banner says "the assumed ±5 min birth-time uncertainty"), each row's two edges are set apart by the
 * list grammar's ` · ` (final nits: `मी −28 min 27 s +1 h 11 min 10 s` ran them together), and each status says what
 * the engine's status (`data-status`) means. The banner's words are the engine's sensitivity warning for the shown chart
 * (the banner is dismissed earlier in the run; it shows that message, intakeView `sensitivityWarningsOf`).
 */
const stripHeadAudit = (page, name) =>
  page.evaluate(async (nm) => {
    const sec = document.querySelector('aside.inspector [data-sec="sensitivity"]')
    const api = window.jyotish
    const f = await api.loadChart((await api.listCharts()).value.find((c) => c.name === nm)?.id)
    const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
    const w = r.ok ? r.value.warnings.find((x) => /birth-time uncertainty/.test(x.message)) : null
    return {
      head: sec?.querySelector('.sec-h .h-note')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
      banner: w ? w.message.replace(/\s+/g, ' ').trim() : '',
      rows: sec
        ? [...sec.querySelectorAll('dd[data-varga]')].map((dd) => ({
            varga: dd.getAttribute('data-varga'),
            status: dd.getAttribute('data-status'),
            edges: [...dd.childNodes]
              .filter((n) => !(n.nodeType === 1 && n.hasAttribute('data-status-words')))
              .map((n) => n.textContent)
              .join('')
              .replace(/\s+/g, ' ')
              .trim(),
            words: dd.querySelector('[data-status-words]')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
          }))
        : [],
    }
  }, name)
const STRIP_STATUS = (u) => ({ stable: `holds over ${u}`, unstable: `changes within ${u}`, belowResolution: `lasts under the ${u} window` })

/** The no-focus inspector's sections below the fold, each shot whole (the Birth block and the viewport shot show the top). */
const NO_FOCUS_SECS = ['sensitivity', 'flags', 'points', 'panchanga']
async function shotSections(ctx, ins, prefix, secs) {
  for (const sec of secs) {
    const s = ins.locator(`[data-sec="${sec}"]`)
    if (!(await s.count())) continue
    await s.evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await ctx.shot(`${prefix}-${sec}`, s)
  }
  await ins.evaluate((el) => el.querySelectorAll('*').forEach((x) => x.scrollTop > 0 && x.scrollTo(0, 0)))
}

/**
 * The karaṇas 0..57 in IAST, as the shared table names them under either `panchanga.karana.fixedOrder` (display §2.4):
 * Kiṃstughna, the movable seven repeating, Śakuni (58 and 59 depend on that setting). Written out here, so the
 * topocentric karaṇa is checked against the convention, not against the renderer's own lookup.
 */
const MOVABLE_KARANA = ['Bava', 'Bālava', 'Kaulava', 'Taitila', 'Gara', 'Vaṇija', 'Viṣṭi']
const karanaIast = (i) => (i === 0 ? 'Kiṃstughna' : i === 57 ? 'Śakuni' : i < 57 ? MOVABLE_KARANA[(i - 1) % 7] : null)

const UT_SHEET = '.view-birthform .bf-sheet'
const UT_NAME = 'E2E Overview unknown time'
const UT_E2E_CHART = 'E2E Chennai 1980'

/** The saved chart computed again through the API: its indeterminate keys (UT-7), its day's alternatives (UT-5). */
const utOverviewEngine = (page, name) =>
  page.evaluate(async (nm) => {
    const api = window.jyotish
    const id = (await api.listCharts()).value.find((c) => c.name === nm)?.id
    const f = await api.loadChart(id)
    const s = await api.getSettings()
    const r = await api.computeChart({ input: f.value.input, settings: s.value.calc })
    if (!r.ok) throw new Error(r.error.message)
    const c = r.value
    return {
      timeKnown: !c.unknownTime,
      keys: c.indeterminate ?? [],
      // the node type: a mean node's daily motion is the same all day (IN-bhavesha §9)
      nodes: c.settings.core.nodes.type,
      sensitivity: c.sensitivity ?? null,
      moonSigns: c.unknownTime?.moonSigns.length ?? 0,
      moonNakshatras: c.unknownTime?.moonNakshatras.length ?? 0,
      // each graha's combustion orb (null: never combust), for the hero's combustion dial
      orbs: Object.fromEntries(Object.entries(c.dignity.combustion).map(([p, cb]) => [p, cb.orbDeg])),
      // UT-8: each graha's longitude over the day (its ends at the window's start and end, its stations) and its motion
      arcs: c.unknownTime?.arcs ?? {},
      retro: Object.fromEntries(Object.entries(c.bodies).map(([p, b]) => [p, b.retrograde === true])),
      // UT-6: the day's Viṃśottarī seeds, in time order
      vimSeeds: (c.unknownTime?.dashaCandidates ?? []).filter((x) => x.system === 'vimshottari').map((x) => x.seedLord),
      // points §6: the puṣkara-navāṃśa membership at the working moment
      pushkara: c.points?.pushkara ?? {},
      // the points with a D9 position (their `vargas.D9.<P>` keys carry the navāṃśa membership is computed from)
      d9: Object.keys(c.vargas.charts.D9?.positions ?? {}),
      anchor: c.unknownTime?.anchorUsed ?? null,
      // yogas §5.3 / §4.1: the count (null on an unknown time), each item the Flags line names (present at the working
      // moment, no cancellation applying) by family with whether its outcome can change over the birth day, and
      // whether any item's can (model/yogas `presenceVaries`: undetermined and not decided over the day)
      presentCount: c.yogas?.presentCount ?? null,
      yogas: (c.yogas?.yogas ?? [])
        .filter((y) => y.present && y.applicable !== false && !y.cancellations.some((x) => x.applies))
        .map((y) => ({ key: y.key, id: y.id, varies: y.applicable === 'undetermined' && y.presenceVaries !== false })),
      yogasAnyVaries: (c.yogas?.yogas ?? []).some((y) => y.applicable === 'undetermined' && y.presenceVaries !== false),
    }
  }, name)

/**
 * In the page: the State tags of a graha's row in the showing Grahas table, each with its frame (the tag's border box;
 * its 1 px inset ring's inside is 1 px in), its code's drawn box and baseline (a zero-size inline block's top), its ink,
 * the tag's fill, whether it is open (`.vy`) and its code's computed decoration; with the row's height. Null when the
 * row is absent.
 */
function stateTagBoxes(code) {
  const tr = [...document.querySelectorAll('.tab-panel .view-overview.ov-canvas table.planets tbody tr')].find((t) => t.getClientRects().length > 0 && t.querySelector(`button.row-btn[data-graha="${code}"]`))
  if (!tr) return null
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const heights = [...tr.parentElement.querySelectorAll(':scope > tr')].map((x) => x.getBoundingClientRect().height)
  return {
    row: tr.getBoundingClientRect().height,
    rows: heights,
    tags: [...tr.querySelectorAll('.tag[data-tag]')].map((tag) => {
      const c = tag.querySelector(':scope > [aria-hidden="true"]')
      const rg = document.createRange()
      rg.selectNodeContents(c)
      const b = rg.getBoundingClientRect()
      const z = document.createElement('i')
      Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
      c.appendChild(z)
      const base = z.getBoundingClientRect().top
      z.remove()
      const t = tag.getBoundingClientRect()
      const cs = getComputedStyle(c)
      return {
        key: tag.getAttribute('data-tag'),
        open: tag.classList.contains('vy'),
        text: c.textContent.replace(/\s+/g, ' ').trim(),
        deva: c.matches('[lang="hi"], [lang="sa-Deva"]'),
        l: b.left,
        r: b.right,
        base,
        top: t.top,
        bottom: t.bottom,
        ink: rgb(cs.color),
        surf: rgb(getComputedStyle(tag).backgroundColor),
        line: cs.textDecorationLine,
        style: cs.textDecorationStyle,
        skip: cs.textDecorationSkipInk,
        offset: cs.textUnderlineOffset,
      }
    }),
  }
}

/**
 * An open state tag's dotted rule as drawn, read inside its frame (lib/varies.mjs `readRule`'s reading, on a band from
 * the code's baseline to the frame's inside, the tag's 1 px ring left out): a pixel is ink past halfway from the tag's
 * fill toward the code's ink (past a fifth for "any ink"); the rule is the lowest pixel row over the ring a quarter or
 * more ink across the code. `clear`: the device rows with no ink between the code's lowest ink (the g's tail of `Vg`)
 * and the rule; `below`: those between the rule's foot and the ring. The dots' runs in CSS px from the code's left
 * edge, the widest gap, the rule's top and foot and the ring's inside under the baseline (CSS px). Null without a rule.
 */
async function tagRule(page, b) {
  const clip = { x: Math.floor(b.l) - 1, y: Math.floor(b.base), width: Math.ceil(b.r) - Math.floor(b.l) + 2, height: Math.max(1, Math.ceil(b.bottom) - Math.floor(b.base)) }
  const img = decodePng(await page.screenshot({ clip }))
  const k = img.w / clip.width
  const d = b.ink.map((v, i) => v - b.surf[i])
  const dd = d.reduce((a, v) => a + v * v, 0) || 1
  const t = (x, y) => img.px(x, y).reduce((a, v, i) => a + (v - b.surf[i]) * d[i], 0) / dd
  const x0 = Math.max(0, Math.round((b.l - clip.x) * k))
  const x1 = Math.min(img.w, Math.round((b.r - clip.x) * k))
  // the ring's first device row: from here down is the frame
  const ring = Math.min(img.h, Math.round((b.bottom - 1 - clip.y) * k))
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
  const dense = (y) => rows[y].on >= 0.25 * (x1 - x0)
  let low = rows.length - 1
  while (low >= 0 && !dense(low)) low--
  if (low < 0) return null
  let top = low
  while (top > 0 && dense(top - 1)) top--
  let ym = top
  for (let y = top; y <= low; y++) if (rows[y].on > rows[ym].on) ym = y
  const overDots = (y) => {
    for (let x = x0; x < x1; x++) if (t(x, y) > 0.2 && t(x, ym) <= 0.2) return false
    return true
  }
  let edge = top - 1
  while (edge >= 0 && rows[edge].any > 0 && overDots(edge)) edge--
  let clear = 0
  for (let y = edge; y >= 0 && rows[y].any === 0; y--) clear++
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
    below: ring - (foot + 1),
    runs: cssRuns,
    maxGap: gaps.length ? Math.max(...gaps) : null,
    w: r2(w),
    top: r2(top / k + clip.y - b.base),
    foot: r2((foot + 1) / k + clip.y - b.base),
    ring: r2(ring / k + clip.y - b.base),
    k,
  }
}

/**
 * In the page: each inspector kv value and Related note that holds a Devanagari varies mark and wraps (W18; QA shot 222:
 * the Bhāva focus's Partial row `सू ¾ · चं ½ · बु ½ ·` over `शु ¼ (listed, not drawn)`, line 1's rule 0.5 px over line
 * 2's ink). Its key (the kv key, or `note`), its first line's baseline (a zero-size inline block's top, put first in the
 * box), the drawn extent of the marks' text on line 1 and of all its text on line 2 (the drawn text boxes grouped into
 * lines by their vertical middles: a Latin and a Devanagari box on one line start at different tops), the first
 * Devanagari mark's rule depth (its computed offset, px), its ink and the surface under it (`deva: false`: any mark,
 * the first's). A kv value's key that wraps too (`64th navāṃśa`) gives `keyLines`: its line count k, its last line's
 * baseline under its first's, and the value's line k under its line 1 (the value's baseline pitch, line 1 to its last
 * line, times k − 1). `{ tag: true }` names each such box (`data-e2e-wrap`, 0…) and returns their count; `{ only: i }`
 * reads the box named i (scrolled into view).
 */
function wrappedVaries(arg) {
  const ins = [...document.querySelectorAll('aside.inspector')].find((e) => e.getClientRects().length > 0)
  if (!ins) return arg.tag ? 0 : []
  const deva = ':is(.deva, [lang="hi"], [lang="sa"], [lang="sa-Deva"])'
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const surface = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) return rgb(bg)
    }
    return null
  }
  const textRects = (root, only) => {
    const out = []
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      if (!t.textContent.trim() || t.parentElement.closest('.visually-hidden, .sr-text')) continue
      if (only && !only(t.parentElement)) continue
      const rg = document.createRange()
      rg.selectNodeContents(t)
      out.push(...[...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 1))
    }
    return out
  }
  const out = []
  let n = 0
  // a Roles value is chips, each its own box and line with its rule inside it (the chips' check reads them)
  for (const box of ins.querySelectorAll(arg.tag ? '.kv dd:not(:has(> .roles)), .rel-note' : `[data-e2e-wrap="${arg.only}"]`)) {
    const marks = [...(box.matches('.vy') ? [box] : []), ...box.querySelectorAll('.vy')]
    const dm = arg.deva === false ? marks[0] : marks.find((m) => m.matches(deva) || m.querySelector(deva))
    if (!dm) continue
    const lines = []
    for (const q of textRects(box).sort((a, b) => a.top + a.bottom - b.top - b.bottom)) {
      const mid = (q.top + q.bottom) / 2
      const ln = lines.find((x) => Math.abs(x.mid - mid) < 6)
      if (ln) Object.assign(ln, { l: Math.min(ln.l, q.left), r: Math.max(ln.r, q.right), bottom: Math.max(ln.bottom, q.bottom) })
      else lines.push({ mid, l: q.left, r: q.right, bottom: q.bottom })
    }
    if (lines.length < 2) continue
    lines.sort((a, b) => a.mid - b.mid)
    const m1 = { l: Infinity, r: -Infinity }
    // the outermost marks with text on line 1: one alone draws one rule there (the Partial row's grades), several draw
    // a rule each with the plain words between them unruled (the Yogī row's `वृष 0°27′` and `कृत्तिका`)
    const on1 = new Set()
    for (const q of textRects(box, (el) => !!el.closest('.vy'))) if (Math.abs((q.top + q.bottom) / 2 - lines[0].mid) < 6) [m1.l, m1.r] = [Math.min(m1.l, q.left), Math.max(m1.r, q.right)]
    const tw1 = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    for (let t = tw1.nextNode(); t; t = tw1.nextNode()) {
      const m = t.parentElement.closest('.vy')
      if (!m || !t.textContent.trim() || t.parentElement.closest('.visually-hidden, .sr-text')) continue
      let top = m
      for (let e = m.parentElement; e && box.contains(e); e = e.parentElement) if (e.matches('.vy')) top = e
      const rg = document.createRange()
      rg.selectNodeContents(t)
      if ([...rg.getClientRects()].some((q) => q.width > 0.5 && Math.abs((q.top + q.bottom) / 2 - lines[0].mid) < 6)) on1.add(top)
    }
    if (m1.r <= m1.l) continue
    if (arg.tag) {
      box.setAttribute('data-e2e-wrap', String(n++))
      continue
    }
    // a zero-size inline block's top is the baseline of the line it sits on: first in a box, its first line's; last, its
    // last line's
    const baseAt = (el, first) => {
      const z = document.createElement('i')
      Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
      if (first) el.insertBefore(z, el.firstChild)
      else el.appendChild(z)
      const y = z.getBoundingClientRect().top
      z.remove()
      return y
    }
    const base = baseAt(box, true)
    const dt = box.matches('dd') && box.previousElementSibling?.matches('dt') ? box.previousElementSibling : null
    let keyLines = null
    if (dt) {
      const r2 = (v) => Math.round(v * 100) / 100
      const kStep = baseAt(dt, false) - baseAt(dt, true)
      const k = Math.round(kStep / parseFloat(getComputedStyle(dt).lineHeight)) + 1
      const pitch = (baseAt(box, false) - base) / (lines.length - 1)
      if (k >= 2 && k <= lines.length) keyLines = { k, key: r2(kStep), value: r2((k - 1) * pitch) }
    }
    out.push({
      key: box.matches('dd') ? (box.previousElementSibling?.textContent ?? '').replace(/\s+/g, ' ').trim() : 'note',
      text: box.textContent.replace(/\s+/g, ' ').trim(),
      base,
      m1,
      l2: lines[1],
      single: on1.size === 1 && !on1.has(box),
      keyLines,
      offset: parseFloat(getComputedStyle(dm).textUnderlineOffset) || 0,
      ink: rgb(getComputedStyle(dm).color),
      surf: surface(box),
    })
  }
  return arg.tag ? n : out
}

/**
 * The wrapped values and notes of the showing inspector that hold a varies mark (`deva`: a Devanagari one, at the shared
 * Devanagari depth; else any), each scrolled into view, read (`wrappedVaries`, `wrapGap`) and shot (`<shot>-<key>`):
 * its line-1 rule whole where one mark draws it (ruleFaults), line 2's ink 1.5 px or more under the rule's foot, and a
 * wrapped key's lines on the value's (within 0.5 px). Readings go to `seen`, faults to `off`, each led by `focus`.
 */
async function readWraps(page, ins, ctx, shot, focus, deva, seen, off) {
  const n = await page.evaluate(wrappedVaries, { tag: true, deva })
  for (let i = 0; i < n; i++) {
    await ins.locator(`[data-e2e-wrap="${i}"]`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const [w] = await page.evaluate(wrappedVaries, { only: String(i), deva })
    if (!w) continue
    const g = await wrapGap(page, w)
    if (!g || !g.rule) {
      seen.push(`${focus} ${w.key}: no line-1 rule over line 2's columns`)
      continue
    }
    // one mark on line 1 draws one rule, whole (ruleFaults); several marks, or a value marked whole (its rule steps
    // over an aside's margin and stops at a badge), leave their plain words and margins unruled
    const bad = w.single ? ruleFaults({ deva: false }, g.r) : []
    if (g.gap < 1.5) bad.push(`line 2's ink ${g.gap} px under the rule's foot`)
    // a key that wraps beside it keeps the value's lines: its line k on the value's line k (overview.css W18)
    const kl = w.keyLines
    if (kl && Math.abs(kl.key - kl.value) > 0.5) bad.push(`the key's line ${kl.k} ${kl.key} px under its first, the value's ${kl.value}`)
    seen.push(`${focus} ${w.key} “${w.text}”: rule ${g.top}–${g.foot} px under line 1's baseline, line 2's ink ${g.gap} px under its foot${w.single ? `, ${g.r.runs.length} dots, widest gap ${g.r.maxGap} px` : ''}${kl ? `, the key's line ${kl.k} ${kl.key} px under its first (the value's ${kl.value})` : ''}`)
    if (bad.length) off.push(`${focus} ${w.key}: ${bad.join(', ')}`)
    await ctx.shot(`${shot}-${w.key.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, ins.locator(`[data-e2e-wrap="${i}"]`))
  }
  await ins.locator('.ins-view').evaluate((root) => root.querySelectorAll('[data-e2e-wrap]').forEach((el) => el.removeAttribute('data-e2e-wrap')))
}

/**
 * A wrapped value's line-1 rule and the gap under it to line 2's ink (W18), from device pixels over the columns where
 * line 1's marks and line 2's text both lie: the rule is the first dense run of rows (a quarter or more ink across)
 * within a pixel of its depth under line 1's baseline, its foot the last row of its antialiased fringe; the gap is the
 * rows with no ink between that foot and line 2's first ink. Returns `{ rule: false }` where line 1 draws no rule over
 * those columns, else the rule's top and foot under the baseline, the gap (CSS px) and readRule's dot reading (for
 * ruleFaults).
 */
async function wrapGap(page, w) {
  const xa = Math.max(w.m1.l, w.l2.l)
  const xb = Math.min(w.m1.r, w.l2.r)
  if (xb - xa < 4) return null
  const clip = { x: Math.ceil(xa), y: Math.floor(w.base), width: Math.max(1, Math.floor(xb) - Math.ceil(xa)), height: Math.max(1, Math.ceil(w.l2.bottom) - Math.floor(w.base)) }
  const img = decodePng(await page.screenshot({ clip }))
  const k = img.w / clip.width
  const d = w.ink.map((v, i) => v - w.surf[i])
  const dd = d.reduce((a, v) => a + v * v, 0) || 1
  const t = (x, y) => img.px(x, y).reduce((a, v, i) => a + (v - w.surf[i]) * d[i], 0) / dd
  const rows = []
  for (let y = 0; y < img.h; y++) {
    let on = 0
    let any = 0
    for (let x = 0; x < img.w; x++) {
      const v = t(x, y)
      if (v > 0.5) on++
      if (v > 0.2) any++
    }
    rows.push({ on, any })
  }
  const dense = (y) => rows[y].on >= 0.25 * img.w
  const y0 = Math.max(0, Math.floor((w.base + w.offset - 1 - clip.y) * k))
  const y1 = Math.min(img.h, Math.ceil((w.base + w.offset + 2 - clip.y) * k))
  let top = -1
  for (let y = y0; y < y1 && top < 0; y++) if (dense(y)) top = y
  if (top < 0) return { rule: false }
  let low = top
  while (low + 1 < img.h && dense(low + 1)) low++
  let ym = top
  for (let y = top; y <= low; y++) if (rows[y].on > rows[ym].on) ym = y
  const underDots = (y) => {
    for (let x = 0; x < img.w; x++) if (t(x, y) > 0.2 && t(x, ym) <= 0.2) return false
    return true
  }
  let foot = low
  while (foot + 1 < img.h && rows[foot + 1].any > 0 && underDots(foot + 1)) foot++
  let gap = 0
  for (let y = foot + 1; y < img.h && rows[y].any === 0; y++) gap++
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
  const cssRuns = runs.map(([s, e]) => [r2(s / k), r2(e / k)])
  const gaps = cssRuns.slice(1).map(([s], i) => r2(s - cssRuns[i][1]))
  return {
    rule: true,
    top: r2(top / k + clip.y - w.base),
    foot: r2((foot + 1) / k + clip.y - w.base),
    gap: r2(gap / k),
    // readRule's shape, for ruleFaults (no clear rows or line box read here)
    r: { runs: cssRuns, maxGap: gaps.length ? Math.max(...gaps) : null, w: r2(clip.width), clear: 1, foot: 0, lineFoot: 0 },
  }
}

/**
 * The engine's indeterminate keys (UT-7.2) behind one State tag of a graha, written out here (the convention, as
 * unknown-time UT-7.2 names them): R and St its motion pair, Vg its D9 vargottama, C its combust flag
 * (`dignity.combustion.<P>`), Yd its yuddha entries (`dignity.yuddha.<P>`). Never the whole `dignity` record (W8: it
 * marked a C for grahas that cannot be combust that day; this read it until the engine keyed combustion per graha).
 */
const tagKeys = (p, t) =>
  t === 'R' || t === 'St' ? [`bodies.${p}.motion`] : t === 'Vg' ? [`vargas.vargottama.D9.${p}`] : t === 'C' ? [`dignity.combustion.${p}`] : [`dignity.yuddha.${p}`]

/**
 * A graha-focus kv row as drawn (W8: each part greyed by its own key): whether the whole value is greyed, its words as
 * seen (the screen reader's words left out), the runs of them inside a greyed part (`.vy`) in order, whether every such
 * part draws the dotted rule and says "varies" to a screen reader (`unsaid`: the greyed parts that do not, as seen;
 * R-U's `undetermined` says it in its word, so it adds no "varies"), and the Avasthā row's states (`[title*="avasthā"]`:
 * the scheme from the title, the name, greyed or not). Null when the row is absent.
 */
const kvRuns = (ins, key) =>
  ins.evaluate((el, key) => {
    const dt = [...el.querySelectorAll('dl.kv dt')].find((d) => d.textContent.replace(/\s+/g, ' ').trim() === key)
    const dd = dt?.nextElementSibling
    if (!dd) return null
    const segs = []
    const tw = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n.parentElement.closest('.visually-hidden')) continue
      const vy = !!n.parentElement.closest('.vy')
      const last = segs[segs.length - 1]
      if (last && last.vy === vy) last.text += n.textContent
      else segs.push({ text: n.textContent, vy })
    }
    const norm = (x) => x.replace(/\s+/g, ' ').trim()
    const parts = [...dd.querySelectorAll('.vy'), ...(dd.classList.contains('vy') ? [dd] : [])]
    const seen = (x) => {
      const c = x.cloneNode(true)
      c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
      return norm(c.textContent)
    }
    return {
      whole: dd.classList.contains('vy'),
      words: norm(segs.map((x) => x.text).join('')),
      marked: segs.filter((x) => x.vy).map((x) => norm(x.text)),
      ruled: parts.every((x) => getComputedStyle(x).textDecorationLine.includes('underline') && getComputedStyle(x).textDecorationStyle === 'dotted'),
      said: parts.every((x) => [...x.children].some((c) => c.classList.contains('visually-hidden') && c.textContent === ', varies with birth time')),
      unsaid: parts.filter((x) => ![...x.children].some((c) => c.classList.contains('visually-hidden') && c.textContent === ', varies with birth time')).map(seen),
      states: [...dd.querySelectorAll('[title*="avasthā"]')].map((x) => ({ scheme: /^(\S+) avasthā/.exec(x.title)?.[1] ?? '', name: seen(x), vy: x.classList.contains('vy') })),
    }
  }, key)

/**
 * The Overview's charts against the engine's indeterminate keys (W8; lib/charts `verifyChartVaries`, ctx-wired): at
 * 1440 × 900 and 1280 × 800 in both themes, then once under Increase Contrast (`hc-light`, data-contrast="more", where
 * the grey is the ink and the dotted rules alone say a mark is open); each pass's Overview shot. Leaves the light theme
 * at 1440 × 900. `focus`: the graha focused for the pass (its pill: an open letter takes text-2 there), named in shots.
 */
async function chartVariesPass(ctx, context, keys, focus = null) {
  const { page } = ctx
  const tag = context.replace(/\s+/g, '-')
  for (const [w, h] of [
    [1440, 900],
    [1280, 800],
  ]) {
    await setWindow(ctx, w, h)
    for (const theme of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(theme)
      await page.evaluate(() => document.fonts.ready)
      await ctx.verifyChartVaries(`${context}${focus ? `, ${focus} focused` : ''}, ${w} ${theme.split('-')[1]}`, keys)
      await ctx.shot(`${tag}${focus ? `-${focus}` : ''}-${w}-${theme.split('-')[1]}-D1`, canvas(page).locator('figure.chart[data-chart-id="ov-D1"]'))
    }
  }
  await setWindow(ctx, 1440, 900)
  await ctx.setTheme('hc-light')
  await page.waitForFunction(() => document.documentElement.dataset.contrast === 'more', null, { timeout: 5_000 })
  await page.evaluate(() => document.fonts.ready)
  await ctx.verifyChartVaries(`${context}${focus ? `, ${focus} focused` : ''}, Increase Contrast`, keys)
  await ctx.shot(`${tag}${focus ? `-${focus}` : ''}-1440-hc-D1`, canvas(page).locator('figure.chart[data-chart-id="ov-D1"]'))
  await ctx.setTheme('parchment-light')
}

/**
 * A longitude as the inspector writes an arc's end under the default angle rule (truncated to the minute): the sign's
 * abbreviation and the in-sign degrees, `Le 9°12′` (the convention, written out here).
 */
const SIGN_AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const arcEnd = (lon) => {
  const x = ((lon % 360) + 360) % 360
  const sg = Math.floor(x / 30)
  const am = Math.floor((x - sg * 30) * 60 + 1e-9)
  return `${SIGN_AB[sg]} ${Math.floor(am / 60)}°${String(am % 60).padStart(2, '0')}′`
}

/**
 * Each graha's distance from the Sun (`dignity.combustion.<P>.distanceDeg`) on a saved chart of unknown time, computed
 * as a known time at 00:00, 00:30 … 23:30 and 23:59 of its civil day (the API): the instants a From Sun day range must
 * hold (R-K: under an unknown time the row gives the day's range of the distance, never the working moment's figure).
 */
const sunDistancesOverDay = (page, name, codes) =>
  page.evaluate(
    async ([nm, cs]) => {
      const api = window.jyotish
      const f = await api.loadChart((await api.listCharts()).value.find((c) => c.name === nm)?.id)
      const s = (await api.getSettings()).value.calc
      const { timeKnown: _unknown, ...input } = f.value.input
      const out = Object.fromEntries(cs.map((p) => [p, []]))
      for (let i = 0; i <= 48; i++) {
        const [hour, minute] = i === 48 ? [23, 59] : [Math.floor(i / 2), (i % 2) * 30]
        const r = await api.computeChart({ input: { ...input, dateTime: { ...input.dateTime, hour, minute, second: 0 } }, settings: s })
        if (!r.ok) throw new Error(r.error.message)
        for (const p of cs) out[p].push(r.value.dignity.combustion[p].distanceDeg)
      }
      return out
    },
    [name, codes],
  )

/**
 * Whether a From Sun day range as written (`4°50′–6°41′`, each end truncated) holds the day's samples: every sampled
 * distance in [lo, hi + 1′), and neither end more than 30′ beyond them (half-hourly samples miss at most a quarter
 * degree of the Moon's run; a range of another graha or another day misses them by far more).
 */
const holdsDay = (words, samples) => {
  const m = /^(\d+)°(\d\d)′–(\d+)°(\d\d)′$/.exec(words ?? '')
  if (!m || !samples?.length) return false
  const lo = Number(m[1]) * 60 + Number(m[2])
  const hi = Number(m[3]) * 60 + Number(m[4])
  const am = samples.map((d) => d * 60)
  return lo <= hi && am.every((d) => d >= lo && d < hi + 1) && Math.min(...am) - lo <= 30 && hi - Math.max(...am) <= 30
}

/** A day's sampled distances as `0.250° to 14.480°`, for a check's words. */
const sampledSpan = (samples) => (samples?.length ? `${Math.min(...samples).toFixed(3)}° to ${Math.max(...samples).toFixed(3)}°` : 'none sampled')

/**
 * The saved chart's yogas as the Yogas list names its rows (views/Yogas: the family and model/yogas `instanceOf` of the
 * engine's key, `neechabhanga:Ma` ⇒ Ma): for each family the flags line counts (present, applicable, no cancellation in
 * force), its instances in the engine's order, each the key's grahas joined by an en dash.
 */
const flagsEngine = (page, name) => flagsEngineOf(page, { name })
/** The same for a saved chart by name (`{ name }`) or for an input (`{ input }`: the sample chart is not saved). */
const flagsEngineOf = (page, which) =>
  page.evaluate(async (w) => {
    const api = window.jyotish
    const input = w.input ?? (await api.loadChart((await api.listCharts()).value.find((c) => c.name === w.name)?.id)).value.input
    const s = await api.getSettings()
    const r = await api.computeChart({ input, settings: s.value.calc })
    if (!r.ok) throw new Error(r.error.message)
    const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    const out = {}
    for (const y of r.value.yogas?.yogas ?? []) {
      if (!(y.present && y.applicable === true && !y.cancellations.some((c) => c.applies))) continue
      const i = y.key.indexOf(':')
      const inst = i < 0 ? '' : y.key.slice(i + 1).split('-').filter((g) => GRAHAS.includes(g)).join('–')
      ;(out[y.id] ??= []).push({ key: y.key, inst, grahas: i < 0 ? [] : y.key.slice(i + 1).split('-').filter((g) => GRAHAS.includes(g)), participants: y.participants.join('–'), uv: y.flags.some((f) => f.startsWith('unverified:')) })
    }
    return out
  }, which)

/** The sample chart's input (model/sample.ts SAMPLE_INPUT, display §13.3 Chart A): it opens unsaved at the first run. */
const SAMPLE_INPUT = {
  name: 'Delhi 2000 (sample)',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Delhi' },
  timeMode: 'zone',
  offsetChoice: null,
}

/** The grahas' Devanagari names, as the names-only rule writes them (model/nameForms `grahaName`: Guru without its alias). */
const GRAHA_DEVA = { Su: 'सूर्य', Mo: 'चन्द्र', Ma: 'मङ्गल', Me: 'बुध', Ju: 'गुरु', Ve: 'शुक्र', Sa: 'शनि', Ra: 'राहु', Ke: 'केतु' }

/**
 * The flags' yogas as drawn: per family its id, its instances' words (the Unverified tags left out), each graha run's
 * language tag, and where its Unverified tags sit: after the family's name (`family`) or after an instance (by key).
 */
const flagsShown = (ins) =>
  ins.locator('[data-sec="flags"] [data-flags="yogas"] [data-yoga]').evaluateAll((els) =>
    els.map((e) => {
      const t2 = e.querySelector(':scope > .t2')
      const words = (el) => {
        if (!el) return ''
        const c = el.cloneNode(true)
        for (const u of c.querySelectorAll('.uv')) u.remove()
        return c.textContent.replace(/\s+/g, ' ').trim()
      }
      const badge = (uv) => (uv ? { text: uv.textContent.trim(), title: uv.getAttribute('title') ?? '', shared: !!uv.querySelector(':scope > .badge.badge-unverified') } : null)
      return {
        id: e.getAttribute('data-yoga'),
        inst: words(t2),
        instLang: t2 ? [...t2.querySelectorAll('[lang]')].map((x) => x.getAttribute('lang')) : [],
        family: badge(e.querySelector(':scope > .nw > .uv')),
        instances: t2 ? [...t2.querySelectorAll('[data-instance]')].map((x) => ({ key: x.getAttribute('data-instance'), tag: badge(x.querySelector('.uv')) })) : [],
        tags: e.querySelectorAll('.uv').length,
      }
    }),
  )

/** W6 placement faults of the flags' Unverified tags against the engine's per-item flags (`flagsEngine`). */
function flagsUnverifiedFaults(fl, fe, perInstance, seen) {
  const bad = []
  const ok = (b) => b !== null && b.text === 'Unverified' && b.shared && /^Unverified: \S/.test(b.title)
  for (const x of fl) {
    const items = fe[x.id] ?? []
    const flagged = items.filter((i) => i.uv)
    const whole = flagged.length > 0 && (!perInstance(x.id) || (items.length > 1 && flagged.length === items.length))
    if (whole) {
      if (!ok(x.family) || x.tags !== 1) bad.push(`${x.id}: ${x.tags} tags, family tag ${JSON.stringify(x.family)}`)
      else seen.push(`${x.id} after its name`)
    } else {
      if (x.family !== null) bad.push(`${x.id}: a family tag`)
      // a family drawn without its instances (`yogaPerInstance` false: Sunaphā, Budhāditya, …) and none of them flagged
      // has nothing to tag beside an instance: only the tag count below applies
      if (!perInstance(x.id) && x.instances.length > 0) bad.push(`${x.id}: ${x.instances.length} instances drawn`)
      for (const i of perInstance(x.id) ? items : []) {
        const shown = x.instances.find((y) => y.key === i.key)
        if (!shown || (i.uv ? !ok(shown.tag) : shown.tag !== null)) bad.push(`${i.key}: ${i.uv ? 'flagged' : 'not flagged'}, tag ${JSON.stringify(shown?.tag ?? 'no instance')}`)
        else if (i.uv) seen.push(`${i.key} after its instance`)
      }
      if (x.tags !== flagged.length) bad.push(`${x.id}: ${x.tags} tags for ${flagged.length} flagged`)
    }
  }
  return bad
}

/**
 * The special points' Unverified tags: per row, its tag's text, whether the tag looks as the shared tag drawn outside
 * any view (controls.css `.badge`: box, face, ink, ring), the reason in its title, the row's height inside its padding
 * and the row's own line height (16 px; 18 px for a value with a varies mark, 20 px under a Devanagari one, overview.css
 * W18: those lines open so a wrapped line clears the rule above it, so the stale fixed 16 px no longer holds).
 */
const unverifiedTags = (ins) =>
  ins.locator('[data-sec="points"]').evaluate((sec) => {
    const probe = document.createElement('span')
    probe.className = 'badge badge-unverified'
    probe.textContent = 'Unverified'
    document.body.appendChild(probe)
    const look = (el) => {
      const cs = getComputedStyle(el)
      return [cs.height, cs.fontFamily, cs.fontSize, cs.fontWeight, cs.letterSpacing, cs.color, cs.backgroundColor, cs.boxShadow, cs.borderRadius, cs.paddingLeft].join(' | ')
    }
    const want = look(probe)
    probe.remove()
    return [...sec.querySelectorAll('dd')].map((dd) => {
      const b = dd.querySelector('.uv > .badge.badge-unverified')
      const cs = getComputedStyle(dd)
      const lines = dd.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      const lh = parseFloat(cs.lineHeight)
      return { key: dd.previousElementSibling?.textContent.trim(), uv: !!dd.querySelector('.uv'), text: b?.textContent ?? null, same: b ? look(b) === want : null, look: b ? look(b) : null, want, lines, lh, title: dd.querySelector('.uv')?.getAttribute('title') ?? null }
    })
  })
/** The rows whose tag is not the shared Unverified tag, has no reason, or grew its row's lines (a whole number of them). */
const unverifiedFaults = (uvs) =>
  uvs.filter((x) => x.uv && (x.text !== 'Unverified' || !x.same || !/^Unverified: /.test(x.title ?? '') || !(x.lh >= 16) || Math.round(x.lines) % x.lh !== 0)).map((x) => `${x.key} “${x.text}”${x.same ? '' : ` look ${x.look} ≠ ${x.want}`} ${x.title ?? 'no title'} ${Math.round(x.lines)} px of ${x.lh} px lines`)

export async function run(ctx) {
  const { page } = ctx
  await ctx.step('Overview (North, English, light)', async () => {
    await ctx.setTheme('parchment-light')
    await ctx.setStyle('North')
    await ctx.setMode('English')
    await ctx.openTab('Overview')
    await page.evaluate(() => document.fonts.ready)
    await ctx.shot('overview-north-en-light')
    await ctx.shot('overview-north-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
    await ctx.verifyCharts('overview north')
    await checkLegendKeys(ctx, 'overview north')
    await ctx.verifyTable('overview table')
    await checkSignTracks(ctx, 'English')
    await ctx.verifyNoOverflow('overview')
    await ctx.verifyFonts('overview english')
    await ctx.verifyNoDevStrings('overview')
    await ctx.verifyTabularNums('overview')
    await ctx.verifyTypeAudit('overview')
    await ctx.verifyNoClipping('overview')
    await ctx.verifyHitTargets('overview')
    await ctx.selfTestHitTargets('overview')
  })

  for (const [style, label] of [
    ['south', 'South'],
    ['east', 'East'],
  ]) {
    await ctx.step(`Overview ${label}`, async () => {
      await ctx.setStyle(label)
      await page.waitForSelector(`figure.chart-${style}`)
      await ctx.shot(`overview-${style}-en-light`)
      await ctx.shot(`overview-${style}-D1-closeup`, page.locator('figure.chart[data-varga="D1"]').first())
      await ctx.verifyCharts(`overview ${style}`)
      await checkLegendKeys(ctx, `overview ${style}`)
      await ctx.shot(`overview-${style}-legend`, page.locator('.tab-panel:not([hidden]) .view-overview .ov-mid'))
    })
  }

  await ctx.step('label mode IAST', async () => {
    await ctx.setStyle('North')
    await ctx.setMode('IAST')
    await ctx.shot('overview-north-iast')
    await checkSignTracks(ctx, 'IAST')
    await ctx.verifyCharts('overview north iast')
    await ctx.verifyFonts('overview iast')
    await ctx.verifyIast('overview iast')
  })

  await ctx.step('label mode Devanagari', async () => {
    await ctx.setMode('hi')
    await page.evaluate(() => document.fonts.ready)
    await ctx.shot('overview-north-devanagari')
    checkD9OnceAligned(ctx, 'Devanagari table', await checkSignTracks(ctx, 'Devanagari'))
    await ctx.shot('overview-north-devanagari-table', canvas(page).locator('table.planets'))
    await ctx.shot('overview-north-devanagari-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
    await ctx.verifyCharts('overview north devanagari')
    await ctx.verifyFonts('overview devanagari')
    await ctx.verifyNoDevStrings('overview devanagari')
    await ctx.verifyTabularNums('overview devanagari')
    await ctx.verifyTypeAudit('overview devanagari')
    // The birth pañcāṅga's Saṃvat row in one script (cohesion QA: `Śaka 1943 · Vikrama 2078 चैत्रादि`): the eras are
    // Sanskrit names in a value, so they are written in Devanagari beside the Devanagari reckoning, each tagged sa-Deva
    // (planetFacts `eraName`); the kv key stays the UI's IAST, as every key.
    const pdl = page.locator('aside.inspector dl.panchanga-dl')
    const samvatHi = (await pdl.count())
      ? await pdl.evaluate((dl, deva) => {
          const dd = [...dl.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Saṃvat')?.nextElementSibling
          return { text: dd?.textContent.replace(/\s+/g, ' ').trim() ?? '', names: [...(dd?.querySelectorAll(`[lang="${deva}"]`) ?? [])].map((e) => e.textContent.trim()) }
        }, DEVA)
      : { text: 'no birth pañcāṅga in the inspector', names: [] }
    ctx.check(
      /^शक [0-9०-९]+ · विक्रम [0-9०-९]+ चैत्रादि$/.test(samvatHi.text) && samvatHi.names.join(' ') === 'शक विक्रम चैत्रादि',
      `Devanagari, nothing focused: the Saṃvat row in one script (“${samvatHi.text}”; ${DEVA}: ${samvatHi.names.join(', ')})`,
    )
    // State tags: R and C in the charts' Devanagari marker letters (व, अ), each tag named in words for a screen reader.
    const tags = await canvas(page)
      .locator('table.planets .tag')
      .evaluateAll((els) => els.map((e) => ({ code: e.querySelector('[aria-hidden]')?.textContent ?? '', lang: e.querySelector('[aria-hidden]')?.getAttribute('lang') ?? '', said: e.querySelector('.visually-hidden')?.textContent ?? '', title: e.title })))
    console.log(`    state tags: ${tags.map((t) => `${t.code} (${t.said})`).join(', ')}`)
    const retro = tags.filter((t) => t.said === 'retrograde')
    const combust = tags.filter((t) => t.said === 'combust')
    const vg = tags.filter((t) => t.said === 'vargottama')
    ctx.check(
      tags.length > 0 && tags.every((t) => t.said) && !tags.some((t) => /^(R|C|Vg)$/.test(t.code)) && retro.every((t) => t.code === 'व' && t.lang === DEVA) && combust.every((t) => t.code === 'अ' && t.lang === DEVA) && vg.every((t) => t.code === 'वर्गो' && t.lang === DEVA && /^Vargottama/.test(t.title)),
      `Devanagari state tags: R as व, C as अ, Vg as वर्गो (lang="${DEVA}", "Vargottama …" kept in the title), every tag named in words (${retro.length} retrograde, ${combust.length} combust, ${vg.length} vargottama of ${tags.length})`,
    )
    // Rāśi and D9 in Devanagari: an abbreviation that is the whole name (कन्या, कर्क) is written once, in the name's
    // style (weight 400), never as a lone bold abbreviation. A cell's abbreviation box (`.sab.trk`, the column's name
    // track, U3-f item 12) is empty there: a lone bold abbreviation is a `.sab` with text (this read any `.sab`).
    const signCells = await canvas(page)
      .locator('table.planets')
      .evaluate((t, deva) => {
        const sel = `[lang="${deva}"]`
        const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim())
        const cols = ['Rāśi', 'D9'].map((h) => heads.indexOf(h)).filter((i) => i >= 0)
        const cells = [...t.querySelectorAll('tbody tr')].flatMap((tr) => cols.map((i) => tr.children[i])).filter((td) => td && td.querySelector(sel))
        return {
          n: cells.length,
          lone: cells.filter((td) => [...td.querySelectorAll('.sab')].some((b) => b.textContent.trim()) && td.querySelectorAll(sel).length === 1).map((td) => td.textContent.trim()),
          twice: cells.filter((td) => { const l = [...td.querySelectorAll(sel)]; return l.length === 2 && l[0].textContent === l[1].textContent }).map((td) => td.textContent.trim()),
          once: cells.filter((td) => td.querySelectorAll(sel).length === 1).map((td) => `${td.textContent.trim()} ${getComputedStyle(td.querySelector(sel)).fontWeight}`),
        }
      }, DEVA)
    ctx.check(signCells.n >= 10 && signCells.lone.length === 0 && signCells.twice.length === 0 && signCells.once.every((x) => / 400$/.test(x)), `Devanagari Rāśi and D9 cells: a whole-name abbreviation written once in the name's weight (${signCells.once.join(', ') || 'none in this chart'})${signCells.lone.length ? `; lone bold: ${signCells.lone.join(', ')}` : ''}${signCells.twice.length ? `; twice: ${signCells.twice.join(', ')}` : ''}`)
    await ctx.setStyle('South')
    await ctx.shot('overview-south-devanagari-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
    await ctx.verifyCharts('overview south devanagari')
    await ctx.setStyle('East')
    await ctx.shot('overview-east-devanagari-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
    await ctx.verifyCharts('overview east devanagari')
    // North at 1280 (U2 requests): the Overview's slots are S-class charts there (270 and 300 px), the class whose
    // Devanagari cells the `शव` fix targets (retrograde Saturn read as one word; chartScene SUP_RISE): the e2e chart's
    // Leo run `रा मंव गुव शव` in D1 house 6. Every chart verified and the D1 and the D9 shot in both themes, then the
    // window this step started at.
    const w0 = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    const ins0 = await inspectorShown(page)
    await ctx.setStyle('North')
    try {
      await setWindow(ctx, 1280, 800)
      await setInspector(page, true)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        const t = theme.split('-')[1]
        const sizes = await canvas(page)
          .locator('.slots figure.chart svg.chart-svg')
          .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))
        // S: an edge of 216 px up to 324 (chartScene SIZE_TABLE)
        ctx.check(sizes.length === 3 && sizes.every((s) => s >= 216 && s < 324), `Devanagari North at 1280, ${t}: the three slots are S-class charts (${sizes.join(', ')} px)`)
        await ctx.verifyCharts(`overview north devanagari 1280 ${t}`)
        await ctx.shot(`overview-north-devanagari-1280-${t}-D1`, canvas(page).locator('figure.chart[data-chart-id="ov-D1"]'))
        await ctx.shot(`overview-north-devanagari-1280-${t}-D9`, canvas(page).locator('figure.chart[data-varga="D9"]').first())
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, w0.w, w0.h)
      await setInspector(page, ins0)
    }
  })

  // ------------------------------------------------------------------------------------------- U3 additions
  const start = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
  const startInspector = await inspectorShown(page)
  const engine = ctx.engine

  await ctx.step('Overview: the Grahas table is above the fold (1440 × 920, inspector closed)', async () => {
    await ctx.setStyle('North')
    await ctx.setMode('IAST')
    // This chart's warning banner (its varga lagnas change within the ±5 min time uncertainty) sits under the identity
    // row and takes its height from the workspace. The canvas takes it from the table panel, whose rows then scroll
    // under their sticky header, never from the charts and never by scrolling the workspace (a classic scrollbar's
    // 11 px would drop all three slots to 320 S, degrees gone; U3.md §1 Canvas fit).
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    const banner = page.locator('.wbanner')
    if (await banner.isVisible()) {
      await page.locator('.workspace').evaluate((el) => (el.scrollTop = 0))
      const bh = await banner.evaluate((el) => {
        const cs = getComputedStyle(el)
        return Math.round((el.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom)) * 10) / 10
      })
      const m = await fitState(page)
      console.log(`    banner ${bh} px: slots ${m.slot} px, charts ${m.figs.join(' ')}, workspace overflow ${m.scroll} px (scrollbar ${m.scrollbar} px), table panel ends ${m.gap} px above the canvas padding, rows scroll ${m.rows} px`)
      await ctx.shot('overview-1440-banner')
      ctx.check(
        m.figs.length === 3 && m.figs.every((x) => x === '324M') && m.scroll <= 0 && m.scrollbar === 0,
        `1440 × 900 with the chart's warning banner (${bh} px): every slot chart stays 324M (${m.figs.join(' ')}) and nothing scrolls the workspace (overflow ${m.scroll} px, scrollbar ${m.scrollbar} px)`,
      )
      // The compact tier's short window under the same banner (owners S2 request: the canvas measured from the rounded
      // clientHeight could end half a pixel past the content box): no workspace scrollbar, no overflow.
      for (const [w, h] of [
        [1280, 800],
        [1440, 900],
      ]) {
        await setWindow(ctx, w, h)
        await page.evaluate(() => document.fonts.ready)
        const f = await wsFit(page)
        ctx.check(f.banner !== null && f.scroll <= 0 && f.scrollbar === 0, `${w} × ${h} with the sensitivity banner: no workspace scrollbar (${wsFitText(f)})`)
      }
      // A workspace of fractional height (a zoomed window: 900 device px at 115 % is 782.6 CSS px): `clientHeight` rounds
      // it up, so the former measure ended the canvas past the content box and the workspace drew its auto scrollbar
      // (S2's Yogas case, QA S2-q1). Still the designed tier (1600 device px at 115 % is 1391 CSS px), and tall enough
      // for the canvas's minimum (the panel keeps its header and four rows): 1500 × 800 at 110 % is 727 CSS px tall,
      // where the canvas overflows the workspace by design ("only a shorter window lets the canvas overflow", U3 Canvas
      // fit), so the second case is 1500 × 900 (818 CSS px).
      for (const [w, h, z] of [
        [1600, 900, 1.15],
        [1500, 900, 1.1],
      ]) {
        await setWindow(ctx, w, h, z)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(200)
        const f = await wsFit(page)
        ctx.check(f.h % 1 !== 0 && f.scroll <= 0 && f.scrollbar === 0, `${w} × ${h} at ${z * 100} % (a fractional workspace) with the banner: no workspace scrollbar (${wsFitText(f)})`)
        if (z === 1.15) await ctx.shot('overview-fractional-workspace-115')
      }
      await setWindow(ctx, 1440, 900)
      const vp = await rowViewport(page)
      ctx.check(Math.abs(m.gap) <= 0.5 && m.rows > 0 && m.rows <= bh + vp.pitch, `the banner's height comes from the table panel: it still meets the canvas padding (${m.gap} px) and its rows scroll ${m.rows} px (≤ the banner's ${bh} and the row snapped off, ${vp.pitch})`)
      // The rows' viewport holds whole 24 px rows under the header (the rest of the panel is left below it), its thin
      // scrollbar (6 px, as the palette's), and a wheel turn comes to rest on a row's top: no half row at the panel's
      // end. Shots at 2x: the panel's end and the bar.
      ctx.check(vp.whole && vp.cut.length === 0 && vp.bar > 0 && vp.bar <= 6 && vp.snap === 'y mandatory', `with the banner, the rows' viewport is ${vp.rowsShown} whole rows (${vp.ch} px: header ${vp.head} + rows of ${vp.pitch}; ${vp.rest} px of panel left below)${vp.cut.length ? `, cut: ${vp.cut.join(' ')}` : ''}; scrollbar ${vp.bar} px; snap ${vp.snap}`)
      const wb = await canvas(page).locator('.ptable-wrap').boundingBox()
      await page.mouse.move(wb.x + wb.width / 2, wb.y + wb.height / 2)
      await page.mouse.wheel(0, 37)
      await page.waitForTimeout(600)
      const vw = await rowViewport(page)
      ctx.check(vw.st > 0 && Math.abs(vw.st / vw.pitch - Math.round(vw.st / vw.pitch)) < 0.02 && vw.cut.length === 0, `a wheel turn of 37 px comes to rest on a row's top (scrollTop ${vw.st}), no row cut at the panel's end`)
      await ctx.shot('overview-1440-banner-rows-snapped')
      await page.mouse.move(1, 1)
      await canvas(page).locator('.ptable-wrap').evaluate((w) => (w.scrollTop = 0))
      // The ⌄ menu with the banner up, at both tiers: every item shows, no scrollbar (608 px of list in 609).
      for (const w of [1280, 1440]) {
        await setWindow(ctx, w, 900)
        await canvas(page).getByRole('button', { name: 'All vargas' }).click()
        const mm = await menuFit(page)
        await ctx.shot(`overview-${w}-banner-menu`)
        await page.keyboard.press('Escape')
        await page.getByRole('menu').waitFor({ state: 'detached' })
        ctx.check(mm.over <= 0 && mm.bar <= 0 && mm.cutRight.length === 0, `${w} × 900 with the banner: the ⌄ menu shows every item down to ${mm.last} (overflow ${mm.over} px, scrollbar ${mm.bar} px)${mm.cutRight.length ? `; cut at the right: ${mm.cutRight.join(' ')}` : ''}`)
      }
      // The rows scrolled to their end: the header stays on top (sticky, and what the window draws there), the last
      // row ends inside the panel.
      const end = await canvas(page)
        .locator('.ptable-wrap')
        .evaluate((w) => {
          w.scrollTop = w.scrollHeight
          const th = w.querySelector('thead th')
          const hb = th.getBoundingClientRect()
          const wb = w.getBoundingClientRect()
          const rows = [...w.querySelectorAll('tbody tr')]
          return {
            head: Math.round((hb.top - wb.top - w.clientTop) * 10) / 10,
            onTop: document.elementFromPoint(hb.left + hb.width / 2, hb.top + hb.height / 2)?.closest('th') === th,
            last: Math.round((wb.top + w.clientTop + w.clientHeight - rows[rows.length - 1].getBoundingClientRect().bottom) * 10) / 10,
            scrolled: w.scrollTop,
            // the header's rule moves with it (a collapsed border would stay behind with the table): drawn by the
            // header cell's own ::after, 1 px centred on its bottom edge
            rule: (() => {
              const cs = getComputedStyle(th)
              const a = getComputedStyle(th, '::after')
              return { border: parseFloat(cs.borderBottomWidth), after: a.content === 'none' ? 'none' : `${a.position} bottom ${a.bottom} height ${a.height}` }
            })(),
          }
        })
      await ctx.shot('overview-1440-banner-rows-end')
      ctx.check(end.scrolled > 0 && Math.abs(end.head) <= 0.5 && end.onTop && end.last >= -0.5, `scrolled to the last row (${end.scrolled} px): the header stays on top (${end.head} px, drawn over the rows: ${end.onTop}) and the last row ends ${end.last} px inside the panel`)
      ctx.check(end.rule.border === 0 && end.rule.after === 'absolute bottom -0.5px height 1px', `the sticky header draws its rule on itself, so it stays under the header while the rows scroll (border ${end.rule.border} px; ::after ${end.rule.after})`)
      ctx.check((await headBoxes(page)).length >= 11, 'the sticky header keeps its cells')
      // A graha chosen in a chart whose row is out of view: its row comes into view inside the table (the canvas does
      // not move).
      await canvas(page)
        .locator('.ptable-wrap')
        .evaluate((w) => (w.scrollTop = 0))
      const hidden = await canvas(page)
        .locator('.ptable-wrap')
        .evaluate((w) => {
          const rows = [...w.querySelectorAll('tbody tr')]
          const bottom = w.getBoundingClientRect().top + w.clientTop + w.clientHeight
          return rows.filter((r) => r.getBoundingClientRect().bottom > bottom + 0.5).map((r) => r.querySelector('[data-graha]').getAttribute('data-graha'))
        })
      const target = hidden[hidden.length - 1]
      if (target) {
        // The chart takes its clicks on the <svg> and hit-tests the point (its token boxes first), so the click goes to
        // the token's drawn centre, not to the label element.
        const tb = await canvas(page).locator(`figure.chart[data-chart-id="ov-D1"] g.lbl[data-point="${target}"]`).first().boundingBox()
        if (!tb) throw new Error(`no ${target} token drawn in the D1 chart`)
        await page.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2)
        await canvas(page).locator(`button.row-btn[data-graha="${target}"][aria-pressed="true"]`).waitFor({ timeout: 3_000 })
        await page.waitForTimeout(100)
        const shown = await canvas(page)
          .locator('.ptable-wrap')
          .evaluate((w, g) => {
            const r = w.querySelector(`button.row-btn[data-graha="${g}"]`).closest('tr').getBoundingClientRect()
            const wb = w.getBoundingClientRect()
            const head = w.querySelector('thead').getBoundingClientRect().height
            return { top: r.top - (wb.top + w.clientTop + head), bottom: wb.top + w.clientTop + w.clientHeight - r.bottom }
          }, target)
        ctx.check(shown.top >= -0.5 && shown.bottom >= -0.5 && (await overflow(page)) <= 0, `${target} chosen in the D1 chart (its row was below the panel): the row scrolls into view under the header (${shown.top.toFixed(1)} px below it, ${shown.bottom.toFixed(1)} px above the panel's end)`)
        await ctx.shot('overview-1440-banner-row-revealed')
        await page.locator('aside.inspector .ins-clear').click()
      }
      // Sorting with the banner showing (the rows scrolled): no sort order grows the workspace a scrollbar (the canvas
      // is layout-contained and the table's visually hidden words resolve inside its scroller; U3.md §1).
      const grown = await sortEveryKey(ctx)
      ctx.check(grown.keys.length >= 10 && grown.bad.length === 0, `with the banner, sorted by each of ${grown.keys.join(' ')}: the workspace never scrolls (scrollHeight = clientHeight, no scrollbar)${grown.bad.length ? `; grew: ${grown.bad.join('; ')}` : ''}`)
      await banner.getByRole('button', { name: 'Dismiss' }).click()
      await banner.waitFor({ state: 'detached' })
      // The canvas re-measures on the workspace's resize (a ResizeObserver, after layout): two frames, then up to 2 s.
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await page
        .waitForFunction(() => {
          const w = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas .ptable-wrap')
          return w.scrollHeight <= w.clientHeight
        }, null, { timeout: 2_000 })
        .catch(() => undefined)
      const d = await fitState(page)
      ctx.check(d.scroll === 0 && d.scrollbar === 0 && d.rows <= 0 && d.figs.every((x) => x === '324M') && Math.abs(d.gap) <= 0.5, `the banner dismissed: the rows no longer scroll (${d.rows} px), nothing overflows (${d.scroll} px, scrollbar ${d.scrollbar} px), the charts are ${d.figs.join(' ')}, the panel meets the canvas padding (${d.gap} px)`)
    } else console.log('    note: this chart shows no warning banner')
    await setWindow(ctx, 1440, 920)
    await setInspector(page, false)
    await page.locator('.workspace').evaluate((el) => (el.scrollTop = 0))
    const measure = () =>
      page.evaluate(() => {
        const ws = document.querySelector('.workspace')
        const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
        const rows = [...c.querySelectorAll('table.planets tbody tr')].filter((tr) => tr.getClientRects().length)
        const last = rows[rows.length - 1]
        const b = ws.getBoundingClientRect()
        const h = (sel) => Math.round((c.querySelector(sel)?.getBoundingClientRect().height ?? 0) * 10) / 10
        return {
          rows: rows.length,
          last: last ? last.getBoundingClientRect().bottom : null,
          fold: b.top + ws.clientTop + ws.clientHeight,
          scroll: ws.scrollHeight - ws.clientHeight,
          w: innerWidth,
          h: innerHeight,
          parts: `canvas ${ws.clientHeight} = slot ${h('.slot')} · legend ${h('.chart-legend')} · thead ${h('table.planets thead tr')} · row ${h('table.planets tbody tr')} · panel ${h('.lower')}`,
        }
      })
    const r = await measure()
    console.log(`    ${r.parts}`)
    ctx.check(r.rows === 10 && r.last !== null && r.last <= r.fold + 0.5, `at ${r.w} × ${r.h} the last Grahas row ends at ${r.last?.toFixed(1)} ≤ the workspace bottom ${r.fold.toFixed(1)} (${r.rows} rows)`)
    // The reference window (1440 × 900, inspector open): logged against the design's 703 px canvas.
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    const r9 = await measure()
    console.log(`    1440 × 900, inspector open: last row ${r9.last?.toFixed(1)}, workspace bottom ${r9.fold.toFixed(1)}; ${r9.parts}`)
    ctx.check(r9.scroll <= 0 && r9.last !== null && r9.last <= r9.fold - 10 + 0.5, `at the reference 1440 × 900 (inspector open) the canvas fits without scrolling (overflow ${r9.scroll} px; last row ${r9.last?.toFixed(1)}, canvas padding at ${(r9.fold - 10).toFixed(1)})`)
    await setInspector(page, false)
    await setWindow(ctx, 1440, 920)
  })

  await ctx.step('Overview: the Ju row, then ⌥⌘I, shows Jupiter in the inspector', async () => {
    await canvas(page).locator('button.row-btn[data-graha="Ju"]').click()
    ctx.check((await canvas(page).locator('button.row-btn[data-graha="Ju"]').getAttribute('aria-pressed')) === 'true', 'the Ju row button is pressed')
    await setInspector(page, true)
    const ins = page.locator('aside.inspector')
    await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor({ timeout: 3_000 })
    const text = (await ins.textContent()) ?? ''
    ctx.check(/Jupiter/.test(text), `the inspector shows Jupiter (focus ${await ins.locator('.ins-h .v').textContent()})`)
    ctx.check(/Why\s+\S+\s+\d\?/.test(text), 'the inspector derives the nakṣatra and pada ("Why … ?")')
    const avastha = await ins.locator('dt', { hasText: 'Avasthā' }).count()
    ctx.check(avastha === 1, 'the inspector has its Avasthā row')
    await setWindow(ctx, start.w, start.h)
  })

  await ctx.step('Overview: sorting by a column header, then Reset sort', async () => {
    // At the reference window (1440 × 900, inspector open): sorting adds nothing to the canvas's height.
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    await page.locator('.workspace').evaluate((el) => (el.scrollTop = 0))
    const lonOf = (p) => (p === 'As' ? engine.lagna.lon : engine.bodies[p].lon)
    const header = (name) => canvas(page).locator('table.planets thead button.th-sort', { hasText: name })
    const status = canvas(page).locator('.lower [role="status"]')
    const before = await headBoxes(page)
    await header('Longitude').click()
    let order = await rowOrder(page)
    const asc = order.slice(1).map(lonOf)
    ctx.check(order[0] === 'As' && asc.every((v, i) => i === 0 || asc[i - 1] <= v), `longitude ascending, Lagna first: ${order.join(' ')}`)
    ctx.check(/^Sorted by longitude, ascending$/.test(((await status.textContent()) ?? '').trim()), `the sort is announced in words ("${(await status.textContent())?.trim()}")`)
    const after = await headBoxes(page)
    ctx.check(before.join(' ') === after.join(' '), `the header row keeps every cell's box when sorted (${after.length} cells)`)
    const resetBox = await canvas(page).locator('.reset-sort').boundingBox()
    ctx.check(!!resetBox && resetBox.height >= 24 && resetBox.width >= 24, `Reset sort shows on the legend line, ${resetBox?.width.toFixed(1)} × ${resetBox?.height.toFixed(1)} px`)
    ctx.check((await overflow(page)) <= 0, `sorted at 1440 × 900 the canvas still fits (overflow ${await overflow(page)} px)`)
    // The chevron sits inside its own header cell, for every sortable column.
    const chevrons = await canvas(page)
      .locator('table.planets thead button.th-sort')
      .evaluateAll((els) =>
        els
          .filter((b) => b.getClientRects().length)
          .map((b) => b.getAttribute('data-sort'))
          .filter(Boolean),
      )
    const outside = []
    for (const key of chevrons) {
      if (key === 'lon') continue
      await canvas(page).locator(`table.planets thead button.th-sort[data-sort="${key}"]`).click()
      // Graha order ascending is the table's own order (no chevron); the second click sorts it descending.
      if (key === 'canonical') await canvas(page).locator('table.planets thead button.th-sort[data-sort="canonical"]').click()
      const r = await canvas(page)
        .locator(`table.planets thead button.th-sort[data-sort="${key}"]`)
        .evaluate((b) => {
          const th = b.closest('th').getBoundingClientRect()
          const c = b.querySelector('.sort-chev')?.getBoundingClientRect()
          return c ? { ok: c.left >= th.left - 0.5 && c.right <= th.right + 0.5 && c.top >= th.top - 0.5 && c.bottom <= th.bottom + 0.5, c: `${c.left.toFixed(1)}–${c.right.toFixed(1)}`, th: `${th.left.toFixed(1)}–${th.right.toFixed(1)}` } : { ok: false, c: 'none', th: '' }
        })
      if (!r.ok) outside.push(`${key} chevron ${r.c} in th ${r.th}`)
    }
    const grown = await sortEveryKey(ctx)
    ctx.check(grown.keys.length >= 10 && grown.bad.length === 0, `at 1440 × 900, sorted by each of ${grown.keys.join(' ')} and back: the workspace never scrolls (scrollHeight = clientHeight, no scrollbar)${grown.bad.length ? `; grew: ${grown.bad.join('; ')}` : ''}`)
    ctx.check(chevrons.length >= 10 && outside.length === 0, `every sortable header (${chevrons.join(' ')}) draws its chevron inside its cell${outside.length ? ` (outside: ${outside.join('; ')})` : ''}`)
    ctx.check((await headBoxes(page)).join(' ') === before.join(' '), 'the header row has not moved after sorting by every column')
    await header('Longitude').click()
    await header('Longitude').click()
    order = await rowOrder(page)
    const desc = order.slice(1).map(lonOf)
    ctx.check(desc.every((v, i) => i === 0 || desc[i - 1] >= v), `longitude descending on the second click: ${order.join(' ')}`)
    const sortTh = await canvas(page).locator('table.planets thead th[aria-sort]').evaluateAll((els) => els.map((e) => `${e.textContent}:${e.getAttribute('aria-sort')}`))
    ctx.check(sortTh.length === 1 && /descending$/.test(sortTh[0]), `aria-sort on the sorted header only (${sortTh.join(', ')})`)
    // Motion / day (present at ≥ 1440): sorts by the engine's daily motion.
    if (await header('Motion').isVisible()) {
      await header('Motion').click()
      order = await rowOrder(page)
      const sp = order.slice(1).map((p) => engine.bodies[p].speedLon)
      ctx.check(sp.every((v, i) => i === 0 || sp[i - 1] <= v), `motion per day ascending: ${order.join(' ')}`)
    }
    await ctx.verifyHitTargets('overview sorted')
    await ctx.verifyNoDevStrings('overview sorted')
    await ctx.verifyNoClipping('overview sorted')
    await ctx.shot('overview-sorted')
    // Ra's divider (the nodes after the seven grahas) is drawn in graha order only.
    ctx.check((await canvas(page).locator('table.planets tbody tr.divider').count()) === 0, 'no node divider while sorted')
    // Reset sort's ring, round its 18 px face, whole: not under the table panel below the legend line.
    const rr = await ringSeen(ctx, '.tab-panel:visible .view-overview.ov-canvas .reset-sort')
    await ctx.shot('overview-reset-sort-focus', canvas(page).locator('.ov-mid'))
    ctx.check(ringWhole(rr), `Reset sort's focus ring is drawn whole (${ringSaid(rr)})`)
    // Reset sort by keyboard: the button unmounts, focus moves to the Graha header, not the page body (WCAG 2.4.3).
    await canvas(page).locator('.reset-sort').focus()
    await page.keyboard.press('Enter')
    const focused = await page.evaluate(() => {
      const a = document.activeElement
      return a ? `${a.tagName.toLowerCase()}${a.classList.length ? `.${[...a.classList].join('.')}` : ''}[data-sort=${a.getAttribute('data-sort')}]` : 'none'
    })
    ctx.check(focused.startsWith('button.th-sort') && focused.endsWith('[data-sort=canonical]'), `after Reset sort by keyboard, focus is on the Graha header (${focused})`)
    order = await rowOrder(page)
    ctx.check(order.join(' ') === 'As Su Mo Ma Me Ju Ve Sa Ra Ke' && !(await canvas(page).locator('.reset-sort').count()), `Reset sort restores graha order: ${order.join(' ')}`)
    ctx.check(((await status.textContent()) ?? '').trim() === 'Graha order', `the return to graha order is announced ("${(await status.textContent())?.trim()}")`)
    ctx.check((await canvas(page).locator('table.planets tbody tr.divider').count()) === 1, 'the node divider is back in graha order')
    // The first and last rows' buttons: the ring whole, clear of the sticky header's rule and the panel's clip.
    for (const g of ['As', 'Ke']) {
      const r = await ringSeen(ctx, `.tab-panel:visible .view-overview.ov-canvas button.row-btn[data-graha="${g}"]`)
      ctx.check(ringWhole(r), `the ${g} row button's focus ring is drawn whole (${ringSaid(r)})`)
    }
    await ctx.shot('overview-row-focus-ke', canvas(page).locator('.lower'))
    await setWindow(ctx, start.w, start.h)
  })

  await ctx.step('Overview: the slot’s varga switcher and the Candra slot', async () => {
    const group = canvas(page).getByRole('radiogroup', { name: 'Varga in this slot' })
    await group.getByRole('radio', { name: 'D10' }).click()
    await canvas(page).locator('figure.chart[data-chart-id="ov-D10"]').waitFor({ timeout: 3_000 })
    ctx.check((await group.getByRole('radio', { name: 'D10' }).getAttribute('aria-checked')) === 'true', 'D10 is shown and checked in the slot')
    const more = canvas(page).getByRole('button', { name: 'All vargas' })
    await more.click()
    const menu = page.getByRole('menu')
    await menu.waitFor()
    const items = await menu.getByRole('menuitemradio').count()
    ctx.check(items >= 10, `the ⌄ menu lists the charted vargas (${items})`)
    ctx.check((await page.evaluate(() => document.activeElement?.getAttribute('aria-checked'))) === 'true', 'the menu opens on its checked item')
    // Every item is on top where it is drawn (not under the next slot's chart) and at least 24 px high.
    const hits = []
    for (let i = 0; i < items; i++) {
      const item = menu.getByRole('menuitemradio').nth(i)
      await item.scrollIntoViewIfNeeded()
      const r = await item.evaluate((el) => {
        const b = el.getBoundingClientRect()
        const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
        return { hit: !!top && el.contains(top), h: Math.round(b.height * 10) / 10, k: el.querySelector('.k')?.textContent }
      })
      if (!r.hit || r.h < 24) hits.push(`${r.k} ${r.hit ? '' : 'covered '}${r.h} px`)
    }
    ctx.check(hits.length === 0, `every menu item is uncovered and ≥ 24 px high${hits.length ? ` (${hits.join('; ')})` : ''}`)
    // Two groups: the sixteen of BPHS ch. 6 (D1 has its own slot), then the extras under a rule and their caption; every item shows without
    // a scrollbar at this window; each code (`D108`, `D150`) fits its 36 px column, so the names align.
    const mg = await menu.evaluate((m) => {
      const gs = [...m.querySelectorAll(':scope > [role="group"]')]
      const ks = [...m.querySelectorAll('.vmenu-item .k')]
      const names = [...m.querySelectorAll('.vmenu-item [lang="sa-Latn"]')].map((e) => Math.round(e.getBoundingClientRect().left * 10) / 10)
      return {
        groups: gs.map((g) => `${g.getAttribute('aria-label')} ${g.querySelectorAll('[role="menuitemradio"]').length}${g.querySelector('.vmenu-cap') ? ` "${g.querySelector('.vmenu-cap').textContent}"` : ''}`),
        rule: gs[1] ? getComputedStyle(gs[1]).borderTopWidth : 'none',
        first: gs[0]?.querySelector('[role="menuitemradio"] .k')?.textContent,
        second: gs[1]?.querySelector('[role="menuitemradio"] .k')?.textContent,
        bar: m.offsetWidth - m.clientWidth - parseFloat(getComputedStyle(m).borderLeftWidth) - parseFloat(getComputedStyle(m).borderRightWidth),
        over: m.scrollHeight - m.clientHeight,
        kw: [...new Set(ks.map((k) => Math.round(k.getBoundingClientRect().width * 10) / 10))],
        kcut: ks.filter((k) => k.scrollWidth > k.clientWidth + 0.5).map((k) => k.textContent),
        nameX: [...new Set(names)],
        win: `${innerWidth} × ${innerHeight}`,
      }
    })
    console.log(`    menu groups: ${mg.groups.join(' | ')}; rule ${mg.rule}; .k ${mg.kw.join('/')} px; names at x ${mg.nameX.join('/')}`)
    ctx.check(mg.groups.length === 2 && /^Ṣoḍaśavarga 15$/.test(mg.groups[0]) && /^Other vargas \d+ "Other vargas"$/.test(mg.groups[1]) && mg.rule === '1px' && mg.first === 'D2' && mg.second === 'D5', `the ⌄ menu groups the Ṣoḍaśavarga, then "Other vargas" under a rule and its caption (${mg.groups.join(' | ')})`)
    ctx.check(mg.over <= 0 && mg.bar <= 0, `at ${mg.win} every menu item shows without a scrollbar (overflow ${mg.over} px, scrollbar ${mg.bar} px)`)
    ctx.check(mg.kw.length === 1 && mg.kw[0] === 36 && mg.kcut.length === 0 && mg.nameX.length === 1, `every varga code fits its 36 px column (${mg.kw.join('/')} px${mg.kcut.length ? `; cut ${mg.kcut.join(' ')}` : ''}), the names align (x ${mg.nameX.join('/')})`)
    await ctx.shot('overview-varga-menu')
    await ctx.verifyHitTargets('overview varga menu')
    await page.keyboard.press('Escape')
    await menu.waitFor({ state: 'detached' })
    ctx.check((await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'All vargas', 'Escape closes the menu back to its button')
    // APG menu button: ↑ on the button opens on the last item; Tab closes the menu and moves on.
    await page.keyboard.press('ArrowUp')
    await menu.waitFor()
    const last = await menu.getByRole('menuitemradio').last().textContent()
    ctx.check((await page.evaluate(() => document.activeElement?.textContent)) === last, `↑ on the button opens the menu on its last item (${last})`)
    // The keyboard ring of the last and the first item, whole inside the scrolling list (its 3 px ends clipped the
    // global ring's outer pixel: the ring is inset now, U3 q3).
    const lastSel = '.tab-panel:visible .view-overview.ov-canvas [role="menu"] .vmenu-group:last-child .vmenu-item:last-child'
    const firstSel = '.tab-panel:visible .view-overview.ov-canvas [role="menu"] .vmenu-group:first-child .vmenu-item:first-child'
    const rLast = await ringSeen(ctx, lastSel)
    await ctx.shot('overview-varga-menu-last-focus', page.getByRole('menu'))
    await page.keyboard.press('Home')
    const rFirst = await ringSeen(ctx, firstSel)
    await ctx.shot('overview-varga-menu-first-focus', page.getByRole('menu'))
    ctx.check(ringWhole(rLast) && ringWhole(rFirst), `the ⌄ menu's first and last items draw their focus ring whole inside the list (last: ${ringSaid(rLast)}; first: ${ringSaid(rFirst)})`)
    await page.keyboard.press('Tab')
    await menu.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => undefined)
    ctx.check((await menu.count()) === 0 && (await more.getAttribute('aria-expanded')) === 'false', 'Tab closes the menu')
    // The same rings in the dark theme and at the compact tier (the list moves left at 1280; the ring stays inset).
    for (const [w, theme] of [
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
      [1280, 'parchment-dark'],
    ]) {
      await setWindow(ctx, w, 900)
      await ctx.setTheme(theme)
      await more.focus()
      await page.keyboard.press('ArrowUp')
      await menu.waitFor()
      const a = await ringSeen(ctx, lastSel)
      await ctx.shot(`overview-${w}-${theme.split('-')[1]}-varga-menu-last-focus`, page.getByRole('menu'))
      await page.keyboard.press('Home')
      const b = await ringSeen(ctx, firstSel)
      ctx.check(ringWhole(a) && ringWhole(b), `${w} ${theme}: the ⌄ menu's first and last items draw their focus ring whole (last: ${ringSaid(a)}; first: ${ringSaid(b)})`)
      await page.keyboard.press('Escape')
      await menu.waitFor({ state: 'detached' })
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, start.w, start.h)
    await group.getByRole('radio', { name: 'D9' }).click()
    await canvas(page).locator('figure.chart[data-chart-id="ov-D9"]').waitFor({ timeout: 3_000 })
    // The three slots (DESIGN §5 Chart card): D1, the Candra lagna (house 1 is the engine's Moon sign), the varga.
    const ids = await canvas(page).locator('.slots figure.chart').evaluateAll((els) => els.map((e) => e.getAttribute('data-chart-id')))
    ctx.check(ids.join(' ') === 'ov-D1 ov-moon ov-D9', `the slots are D1, Candra, D9 (${ids.join(' ')})`)
    const moonSign = SIGN_EN[engine.bodies.Mo.sign]
    const label = (await canvas(page).locator('figure.chart[data-chart-id="ov-moon"] polygon.cell-hit[aria-label^="House 1,"]').getAttribute('aria-label')) ?? ''
    ctx.check(label.includes(`(${moonSign})`), `the Candra slot's house 1 is the Moon's sign ${moonSign} (${label.split(';')[0]})`)
    const heads = await canvas(page).locator('.slots .chart-h .r1').evaluateAll((els) => els.map((e) => e.textContent?.replace(/\s+/g, ' ').trim()))
    console.log(`    slot headings: ${heads.join(' | ')}`)
    // `Candra Lagna`, the term's own capital (cohesion #23, U2's CANDRA_NAME; it read `Candra lagna`)
    ctx.check(/Candra Lagna/.test(heads[1] ?? '') && /from Moon/.test(heads[1] ?? ''), `the Candra slot names itself and its reference (“${heads[1]}”)`)
    // DESIGN §5 Chart card r1: the D1 card's method is its house rule, `whole sign` (the reference renders' words; the
    // Vargas tile's `sign` is the D1 mapping), set as the Candra card sets `from Moon`: the same face, the same top,
    // flush right; and the two names on one line.
    ctx.check(/^D1 Rāśi ?राशि ?whole sign$/.test(heads[0] ?? ''), `the D1 slot reads "D1 Rāśi राशि … whole sign" (${heads[0]})`)
    // DESIGN I8: a Devanagari gloss is tagged sa-Deva (the bare `sa` named the language, not the script). The D1 and
    // varga slots' r1 are Overview's own; the Candra card's is ChartView's (U2, logged).
    const glossLangs = await canvas(page)
      .locator('.slots .chart-h .r1')
      .evaluateAll((els) => els.map((r) => [...r.querySelectorAll('[lang]')].filter((e) => /[ऀ-ॿ]/.test(e.textContent)).map((e) => `${e.textContent.trim()} ${e.getAttribute('lang')}`)))
    console.log(`    slot headings' Devanagari: ${glossLangs.map((g) => g.join(', ') || 'none').join(' | ')}`)
    ctx.check([glossLangs[0], glossLangs[2]].every((g) => !!g && g.length >= 1 && g.every((x) => x.endsWith(' sa-Deva'))), `the D1 and varga slots' Devanagari glosses are tagged sa-Deva (${glossLangs[0]?.join(', ')} | ${glossLangs[2]?.join(', ')})`)
    const hn = await canvas(page)
      .locator('.slots .chart-h .r1')
      .evaluateAll((els) =>
        els.slice(0, 2).map((r) => {
          const n = r.querySelector('.h-note')
          const b = n.getBoundingClientRect()
          const cs = getComputedStyle(n)
          const r1 = (v) => Math.round(v * 100) / 100
          const key = r.querySelector('b')
          const iast = r.querySelector('b ~ span[lang="sa-Latn"]')
          return {
            text: n.textContent,
            title: n.title,
            top: r1(b.top),
            h: r1(b.height),
            inset: r1(r.getBoundingClientRect().right - b.right),
            cut: n.scrollWidth > n.clientWidth || getComputedStyle(n).textOverflow === 'ellipsis',
            face: `${cs.fontSize} ${cs.fontWeight} ${cs.lineHeight} ${cs.color}`,
            name: r1(key.getBoundingClientRect().top),
            gap: r1(iast.getBoundingClientRect().left - key.getBoundingClientRect().right),
          }
        }),
      )
    console.log(`    slot notes: ${hn.map((n) => `"${n.text}" top ${n.top} h ${n.h} inset ${n.inset} (${n.face}); name top ${n.name}, key to name ${n.gap} px`).join(' | ')}`)
    ctx.check(
      hn.length === 2 && hn[0].top === hn[1].top && hn[0].h === hn[1].h && hn[0].face === hn[1].face && hn[0].inset === hn[1].inset && hn[0].name === hn[1].name && hn[0].gap === hn[1].gap && hn[0].gap >= 7 && !hn[0].cut && hn[0].title === hn[0].text,
      `the D1 note "${hn[0]?.text}" is set as the Candra note "${hn[1]?.text}": top ${hn[0]?.top} / ${hn[1]?.top}, inset ${hn[0]?.inset} / ${hn[1]?.inset}, one face, the names on one line with the same space after the key (${hn[0]?.gap} / ${hn[1]?.gap} px), uncut, its words in its title`,
    )
    const iast = await canvas(page).locator('.slots .chart-h [lang="sa-Latn"]').count()
    ctx.check(iast >= 3, `every slot's varga name is tagged sa-Latn (${iast})`)
  })

  for (const zoom of [1.5, 2]) {
    await ctx.step(`Overview: the legend at ${zoom * 100} % zoom (1440 × 900)`, async () => {
      await setWindow(ctx, 1440, 900, zoom)
      await page.evaluate(() => document.fonts.ready)
      // The legend scrolled to the middle of the window: every key lies inside the canvas and inside its own line (not
      // under the table panel), and is what the window draws at its centre (elementFromPoint).
      await canvas(page)
        .locator('.ov-mid')
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      const r = await page.evaluate(() => {
        const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
        const cb = c.getBoundingClientRect()
        const mid = c.querySelector('.ov-mid').getBoundingClientRect()
        const lower = c.querySelector('.lower').getBoundingClientRect()
        const lg = c.querySelector('.chart-legend')
        const keys = [...lg.querySelectorAll('.lk')].filter((k) => getComputedStyle(k).display !== 'none')
        const out = keys.filter((k) => {
          const b = k.getBoundingClientRect()
          const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
          return b.left < cb.left - 0.5 || b.right > cb.right + 0.5 || b.bottom > mid.bottom + 0.5 || b.bottom > lower.top + 0.5 || !top || !k.contains(top)
        })
        return {
          w: innerWidth,
          keys: keys.length,
          lines: new Set(keys.map((k) => Math.round((k.getBoundingClientRect().top + k.getBoundingClientRect().bottom) / 2))).size,
          out: out.map((k) => k.textContent?.trim()),
          clip: lg.scrollWidth - lg.clientWidth,
          mid: Math.round(mid.height * 10) / 10,
        }
      })
      // Captured from Electron (Playwright's capture clips a zoomed page).
      await ctx.shot(`overview-zoom-${zoom * 100}`, 'window')
      // Added (INT-R q2): with two chart tabs at 200 % the ⌘K placeholder's column was under 1 px and showed a sliver of
      // its `C`; it is hidden whole, or has room for its first word and the ellipsis.
      const ph = await ctx.cmdkPlaceholder()
      const tabsOpen = await page.locator('.ctab:not(.home)').count()
      ctx.check(!!ph && ph.ok, `at ${zoom * 100} % with ${tabsOpen} chart tabs the ⌘K placeholder is ${ph?.say}`)
      await page.locator('.workspace').evaluate((el) => (el.scrollTop = 0))
      ctx.check(
        r.keys >= 7 && r.out.length === 0 && r.clip <= 0,
        `at ${zoom * 100} % (${r.w} CSS px) all ${r.keys} legend keys show inside the canvas on ${r.lines} line(s), the line ${r.mid} px high above the table panel${r.out.length ? ` (hidden or outside: ${r.out.join(', ')})` : ''}`,
      )
      // Below 1280 CSS px the slots wrap two across: the third, alone on its row, is centred under the two at their
      // width (U3.md §1), with the inspector open or closed.
      if (zoom === 1.5) {
        const was = await inspectorShown(page)
        for (const open of [was, !was]) {
          await setInspector(page, open)
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
          const sl = await canvas(page)
            .locator('.slots')
            .evaluate((g) => {
              const b = [...g.children].map((e) => e.getBoundingClientRect())
              const gb = g.getBoundingClientRect()
              const r1 = (v) => Math.round(v * 10) / 10
              return { cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, w: b.map((x) => r1(x.width)), off: b[2] ? r1((b[2].left + b[2].right) / 2 - (gb.left + gb.right) / 2) : null, row2: b[2] ? b[2].top > b[0].bottom : false }
            })
          const two = sl.cols === 2
          console.log(`    150 %, inspector ${open ? 'open' : 'closed'}: ${sl.cols} slot column(s), widths ${sl.w.join(' ')}, third slot centre ${sl.off} px off the slots' centre`)
          if (two) ctx.check(sl.row2 && sl.off !== null && Math.abs(sl.off) <= 0.5 && Math.abs(sl.w[2] - sl.w[0]) <= 0.5, `at 150 % (inspector ${open ? 'open' : 'closed'}) the third slot sits alone, centred (${sl.off} px) at the others' width (${sl.w.join(' ')})`)
          if (open === !was) await ctx.shot(`overview-zoom-150-inspector-${open ? 'open' : 'closed'}`, 'window')
        }
        await setInspector(page, was)
      }
      // Page-wide at 150 %; at 200 % (720 CSS px) the shell's tab strip ellipsizes chart names by design of its own
      // (U1b's), so the check there is the canvas's: no Overview text is cut.
      if (zoom < 2) await ctx.verifyNoClipping(`overview zoom ${zoom * 100}`)
      else {
        const cut = await page.evaluate(() => {
          const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
          return [...c.querySelectorAll('*')]
            .filter((e) => e.children.length === 0 && e.textContent?.trim() && e.getClientRects().length && !e.closest('svg') && !e.closest('.visually-hidden'))
            .filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible')
            .map((e) => e.textContent.trim())
        })
        ctx.check(cut.length === 0, `at 200 % no Overview text is cut${cut.length ? ` (${cut.slice(0, 6).join('; ')})` : ''}`)
      }
    })
  }
  await setWindow(ctx, start.w, start.h)

  // Added (INT-R q3): whether the chart runs on the default or a custom calculation is always on the screen (U1 §1.3),
  // in the calculation chip or the status bar. Two cases escaped: the sample chart (the first chart every user sees),
  // whose save state "Vault encrypted · sample chart, not saved" is the longest, at 200 % (its `lean` row drew the chip
  // as its icon, and the bar dropped the profile to keep the save state); and a short window (under 600 CSS px high)
  // whose chart header, scrolling with the content, had left the screen while the bar still let go first the profile and
  // the ayanāṃśa "the header says" (the legend steps' 150 % captures above). Both charts, both themes, 1440 × 900 at
  // 150 % and 1280 × 800 at 150 % and 200 %: at the top of the content, and scrolled past the header. Updated (INT-R
  // q1): the ayanāṃśa's value is checked the same way.
  await ctx.step('Overview: zoomed in, the profile and the ayanāṃśa are on the screen, on the sample chart and with the chart header scrolled away', async () => {
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const sampleTab = tabs.getByRole('tab', { name: /\(sample\)/ })
    const back = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
    const charts = [
      ['the sample chart', sampleTab],
      [back, tabs.getByRole('tab', { name: back, exact: true })],
    ]
    if (!ctx.check((await sampleTab.count()) === 1, `the sample chart's tab is open beside ${back} (${await tabs.getByRole('tab').allInnerTexts()})`)) return
    try {
      for (const theme of ['parchment-light', 'parchment-dark']) {
        const t = theme.replace('parchment-', '')
        await ctx.setTheme(theme)
        for (const [what, tab] of charts) {
          await tab.click()
          await ctx.openTab('Overview')
          for (const [w, h, z] of [
            [1440, 900, 1.5],
            [1280, 800, 1.5],
            [1280, 800, 2],
          ]) {
            await ctx.setWindow(w, h, z)
            const at = `${what}, ${w} × ${h} at ${z * 100} % ${t}`
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
            await page.waitForTimeout(300) // the chips' observer and the bar's measure follow the scroll
            const form = await page.evaluate(() => [...document.querySelector('.idrow').classList].filter((c) => c !== 'idrow' && c !== 'chart-header').join(' ') || 'full')
            const top = await ctx.statusGiveWay()
            ctx.check(
              (top.profile.header !== null || top.profile.status !== null) && top.prefix && (top.profile.header === null || /^(Default|Custom)( calculation)?$/.test(top.profile.header)),
              `${at}, at the top (${form} row): the profile's name is on the screen (${top.profile.header !== null ? `chip “${top.profile.header}”` : top.profile.status !== null ? `status bar “${top.profile.status}”` : `nowhere; the chip's tooltip “${top.profile.tooltip}”`}); status order ${top.order.join(', ')}, gave way: ${top.out.join(', ') || 'nothing'}`,
            )
            // Added (INT-R q1): the ayanāṃśa's value has the profile's guarantee (U1 §1.3).
            ctx.check(top.ayanamsa.header !== null || top.ayanamsa.status !== null, `${at}, at the top (${form} row): the chart's ayanāṃśa value is drawn on the screen (${top.ayanamsa.said})`)
            if (what === 'the sample chart' && z === 2) await ctx.shot(`overview-sample-200-top-${t}`, 'window')
            // Past the header: the content region scrolled until the chart header (identity row, banner, view bar) is
            // above its top edge.
            const scrolled = await page.locator('.workspace').evaluate((ws) => {
              const ch = ws.querySelector('.chead')
              if (!ch) return null
              const edge = () => ch.getBoundingClientRect().bottom - (ws.getBoundingClientRect().top + ws.clientTop)
              ws.scrollTo(0, ws.scrollTop + edge() + 40)
              return Math.round(edge())
            })
            await page.waitForTimeout(300)
            const gw = await ctx.statusGiveWay()
            // Updated (INT-R q1): the ayanāṃśa was required only at 1440 × 900 at 150 %; at 1280 at 150 % and 200 % it
            // gave way (`gave way: ayanamsa, nodes, houses, dasha`) and its value was on no part of the screen. It is
            // required at every size now, as the profile is; the versions give way before them where all three do not fit.
            ctx.check(
              gw.headerIn && scrolled !== null && scrolled <= 0 && !gw.restated.profile && !gw.restated.ayanamsa && gw.prefix && gw.profile.status !== null && gw.ayanamsa.status !== null,
              `${at}, scrolled past the header (its bottom ${scrolled} px from the content's top): the status bar keeps the profile (“${gw.profile.status}”) and the ayanāṃśa's value (${gw.ayanamsa.said}) and gives way in its own order (the header says ${['profile', 'ayanamsa'].filter((k) => gw.restated[k]).join(' and ') || 'nothing'}; order ${gw.order.join(', ')}; gave way: ${gw.out.join(', ') || 'nothing'})`,
            )
            // Added (INT-R q1): a rule only between two drawn items, none before the first (at the top and scrolled).
            for (const [where, g] of [['at the top', top], ['scrolled', gw]])
              ctx.check(!!g.lead && !g.lead.rule, `${at}, ${where}: the status bar draws no rule before its first item (${g.lead ? `${g.lead.key}${g.lead.rule ? ' AFTER A RULE' : ''}` : 'no item drawn'}; gave way: ${g.out.join(', ') || 'nothing'})`)
            if (what === 'the sample chart' && (z === 2 || w === 1440)) await ctx.shot(`overview-sample-${w}-${z * 100}-scrolled-${t}`, 'window')
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          }
          await ctx.setWindow(1440, 900)
        }
      }
    } finally {
      await ctx.setWindow(1440, 900)
      await ctx.setTheme('parchment-light')
      await tabs.getByRole('tab', { name: back, exact: true }).click()
      await ctx.openTab('Overview')
    }
  })

  // Added (INT-R q3): the ⌘K placeholder's column between 1 and 58 px wide, with two real chart tabs: hidden whole, its
  // ellipsis with it (harness cmdkPlaceholder reads the boxes that could draw one and the column's pixels). The column
  // came to 39.8 px at 167 % and 10.6 px at 175 % of 1280 × 800, and 17.8 px at 200 % of 1480 × 800.
  await ctx.step('Overview: the ⌘K placeholder with two chart tabs at in-between widths draws nothing when hidden', async () => {
    const n = await page.locator('.ctab:not(.home)').count()
    ctx.check(n >= 2, `two chart tabs are open (${n})`)
    try {
      for (const theme of ['parchment-light', 'parchment-dark']) {
        const t = theme.replace('parchment-', '')
        await ctx.setTheme(theme)
        for (const [w, z] of [
          [1280, 1.67],
          [1280, 1.75],
          [1460, 2],
          [1480, 2],
          [1500, 2],
          [1520, 2],
          [1560, 2],
        ]) {
          await ctx.setWindow(w, 800, z)
          const ph = await ctx.cmdkPlaceholder()
          ctx.check(!!ph && ph.ok, `${w} × 800 at ${Math.round(z * 100)} % ${t}, ${n} chart tabs: the ⌘K placeholder is ${ph?.say}`)
          if ((w === 1280 && z === 1.75) || w === 1480) await ctx.shot(`cmdk-${w}-${Math.round(z * 100)}-${t}`, 'window')
        }
      }
      // The check catches the defect it was written for: with the column's own ellipsis put back (the q3 stylesheet:
      // the words inline in a column that clips and ellipsizes), both of its readings fail, the box that draws an
      // ellipsis of its own and the column's pixels, at 175 % (a 10.6 px column) and at 167 % (39.8 px).
      const seed = await page.addStyleTag({
        content: '.app-toolbar .cmdk .cmdk-t { overflow-x: clip !important; text-overflow: ellipsis !important; white-space: nowrap !important } .app-toolbar .cmdk .cmdk-t > span { display: inline !important; overflow: visible !important; text-overflow: clip !important }',
      })
      try {
        for (const z of [1.75, 1.67]) {
          await ctx.setWindow(1280, 800, z)
          const ph = await ctx.cmdkPlaceholder()
          ctx.check(
            !!ph && !ph.shown && !ph.ok && ph.stray.includes('.cmdk-t') && !!ph.pixels && ph.pixels.diff > 2,
            `seeded defect (the column's own ellipsis) at ${Math.round(z * 100)} %: the check fails it (${ph?.say})`,
          )
        }
      } finally {
        await seed.evaluate((el) => el.remove())
      }
    } finally {
      await ctx.setWindow(1440, 900)
      await ctx.setTheme('parchment-light')
    }
  })

  await ctx.step('Overview: inspector focus kinds (Graha, Bhāva, none)', async () => {
    // With nothing focused the legend keys no focus swatch and no hatch: no slot draws either. The steps before leave a
    // graha focused (the Ju row, the zoom steps), so the focus is cleared first (the inspector's Clear).
    await setInspector(page, true)
    const ins = page.locator('aside.inspector')
    if (((await ins.locator('.ins-h .v').textContent()) ?? '').trim() !== 'None') {
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
    }
    const idle = await checkLegendKeys(ctx, 'nothing focused')
    ctx.check(!idle.keyed.focus && !idle.keyed.hatch, `nothing focused: no focus-bhāva or hatch key (keys: ${idle.keys.join(' | ')})`)
    await canvas(page).locator('button.row-btn[data-graha="Mo"]').click()
    await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor()
    // A graha focused: its sign's fill in every slot and its dṛṣṭi hatched in D1 and Candra, so both keys show.
    const moFocus = await checkLegendKeys(ctx, 'graha focus Mo')
    ctx.check(moFocus.keyed.focus && moFocus.keyed.hatch, `graha focus Mo: the focus-bhāva and hatch keys show (keys: ${moFocus.keys.join(' | ')})`)
    ctx.check(/Moon/.test((await ins.locator('.nm').first().textContent()) ?? ''), 'Mo row: the inspector names the Moon')
    ctx.check((await ins.locator('svg.moon-hero').count()) === 1, 'the Moon hero porthole is drawn')
    // The Why step's share of the nakṣatra is cut to 0.01 %, the precision the Daśā view's seed line gives the same
    // quantity (formatPercent(·, 2): this chart's 0.985162 is 98.51 % in both, never 98.5 % beside 98.51 %).
    const cut2 = (f) => {
      const k = Math.floor(100 * f * 100 + 1e-9)
      return `${Math.floor(k / 100)}.${String(k % 100).padStart(2, '0')}%`
    }
    const whyPct = (await ins.locator('.why .why-step b.num.res', { hasText: '%' }).first().textContent())?.trim() ?? ''
    const nakPct = cut2(engine.bodies.Mo.nakshatra.fraction)
    // the Daśā view's seed line reads the Viṃśottarī tree's elapsedAtBirth (ctx.engine carries no daśā tree)
    const seedElapsed = await page.evaluate(async () => {
      const api = window.jyotish
      const s = await api.getSettings()
      const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
      const place = places.value.find((p) => p.name === 'Chennai')
      const r = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings: s.value.calc })
      return r.ok ? r.value.dashas.vimshottari.elapsedAtBirth : null
    })
    const seedPct = seedElapsed === null ? 'none' : cut2(Math.min(1, Math.max(0, seedElapsed)))
    ctx.check(whyPct === nakPct && whyPct === seedPct, `Why Mo: the nakṣatra share reads ${whyPct}, the engine's fraction cut to 0.01 % (${nakPct}) and the Daśā seed line's (${seedPct})`)
    // The Lagna row says Lagna, as the inspector and the chart captions do (never "Ascendant" in the cell); dignity is
    // its arrow and word in the row's own colour (DESIGN §5 Matrix: colour is not used for dignity).
    const rowWords = await page.evaluate(() => {
      const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
      const as = c.querySelector('button.row-btn[data-graha="As"]')
      const digs = [...c.querySelectorAll('table.planets tbody .dig')].map((d) => ({ dig: getComputedStyle(d).color, td: getComputedStyle(d.closest('td')).color, text: d.textContent.trim() }))
      return { as: as?.textContent.replace(/\s+/g, ' ').trim() ?? '', asTitle: as?.getAttribute('title') ?? '', digs }
    })
    ctx.check(/^(As\s*Lagna|ल\s*लग्न)$/.test(rowWords.as) && /Ascendant/.test(rowWords.asTitle), `the Lagna row's Graha cell reads “${rowWords.as}”, Ascendant in its title (“${rowWords.asTitle}”)`)
    const tinted = rowWords.digs.filter((d) => d.dig !== d.td)
    ctx.check(rowWords.digs.length > 0 && tinted.length === 0, `dignity in the row's colour, never tinted (${rowWords.digs.length} cells${tinted.length ? `; tinted: ${tinted.map((d) => `${d.text} ${d.dig}`).join(', ')}` : ''})`)
    // A house by keyboard (DESIGN §6: the chart is one Tab stop; Enter focuses the house under the roving focus).
    await canvas(page).locator('figure.chart[data-chart-id="ov-D1"] polygon.cell-hit[aria-label^="House 1,"]').focus()
    await page.keyboard.press('Enter')
    await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
    ctx.check((await ins.locator('.hnum').textContent())?.trim() === '1', 'house 1 in D1: the Bhāva focus shows 1')
    // A house focused: the fill, no hatch (a bhāva focus hatches nothing).
    const hFocus = await checkLegendKeys(ctx, 'bhāva focus 1')
    ctx.check(hFocus.keyed.focus && !hFocus.keyed.hatch, `bhāva focus: the focus-bhāva key shows, the hatch key does not (keys: ${hFocus.keys.join(' | ')})`)
    await ctx.shot('overview-inspector-bhava')
    await ctx.verifyNoDevStrings('overview bhava focus')
    // W17: one partial-dṛṣṭi wording on both focuses (Inspector `PARTIAL_NOTE`): the Bhāva's Partial row and the Graha
    // note of a graha in that bhāva (Su, in 1) name the same grahas and grades and end in the one `(listed, not drawn)`
    const seenText = (loc) =>
      loc.evaluate((el) => {
        const c = el.cloneNode(true)
        c.querySelectorAll('.visually-hidden, .copy-sep').forEach((e) => e.remove())
        return c.textContent.replace(/\s+/g, ' ').trim()
      })
    const bhPartial = await ins.evaluate((el) => {
      const dd = [...el.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Partial')?.nextElementSibling
      return dd ? dd.textContent.replace(/\s+/g, ' ').trim() : null
    })
    await canvas(page).locator('button.row-btn[data-graha="Su"]').click()
    await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor()
    const suNote = await seenText(ins.locator('.rel-note').first())
    const suPartial = /Partial: (.+?) \(listed, not drawn\)\./.exec(suNote)
    ctx.check(
      suPartial !== null && bhPartial === `${suPartial[1]} (listed, not drawn)` && /^(\S+ [¼½¾] · )*\S+ [¼½¾]$/.test(suPartial[1]),
      `W17: the partial dṛṣṭis read one way on both focuses (Bhāva 1's Partial “${bhPartial}”; Su's note “${suNote}”)`,
    )
    await ctx.shot('overview-inspector-su-partial-note', ins.locator('.rel-note').first())
    await ins.getByRole('button', { name: /^Clear/ }).click()
    await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
    const birth = (await ins.textContent()) ?? ''
    ctx.check(/Sunrise/.test(birth) && /pañcāṅga/.test(birth), 'nothing focused: the birth facts and the birth pañcāṅga')
    // A muted aside after a word space takes no aside margin on top of it (one word space, as the Māsa row's
    // reckoning; round 4's `Siddhārthī  south` and `2036  Caitrādi` showed a doubled gap).
    const doubled = await ins.evaluate((el) =>
      [...el.querySelectorAll('dl.kv dd .t3')]
        .filter((t) => {
          const prev = t.previousSibling
          return prev && prev.nodeType === 3 && /\s$/.test(prev.textContent) && parseFloat(getComputedStyle(t).marginLeft) > 0
        })
        .map((t) => `${t.closest('dd')?.previousElementSibling?.textContent.trim()}: ${t.textContent.trim()}`),
    )
    ctx.check(doubled.length === 0, `nothing focused: every muted aside after a word space sits one word space from its value${doubled.length ? `; doubled: ${doubled.join(' | ')}` : ''}`)
    // Ayana and Ṛtu name the system they are reckoned by (types/panchanga: "the UI names the system"), as the
    // Pañcāṅga view does; the saṃvatsaras name their rule in their titles, in the Pañcāṅga view's order (south, then
    // north) and words; the eras in its order and spelling (Śaka, then Vikrama with its Caitrādi reckoning).
    const pq = await ins.locator('dl.panchanga-dl').evaluate((dl) => {
      const dd = (k) => [...dl.querySelectorAll('dt')].find((d) => d.textContent.trim() === k)?.nextElementSibling
      const sam = dd('Saṃvatsara')
      const titled = [...(sam?.querySelectorAll('[title$="saṃvatsara"], [title*="saṃvatsara:"]') ?? [])].map((e) => e.title)
      return {
        // the aside's words (it opens with its no-break word space, PanchangaBlock `Aside`: these reads took the whole
        // text when the space was a CSS margin)
        ritu: dd('Ṛtu')?.querySelector('.t3')?.textContent.trim() ?? '',
        ayana: dd('Ayana')?.querySelector('.t3')?.textContent.trim() ?? '',
        north: sam?.querySelector('[title^="Northern saṃvatsara"]')?.title ?? '',
        south: sam?.querySelector('[title^="Southern saṃvatsara"]')?.title ?? '',
        order: titled.map((t) => t.split(' ')[0]).join(' '),
        sa: [...(dd('Ayana')?.querySelectorAll('.t3 [lang="sa-Latn"]') ?? [])].map((e) => e.textContent).join(' '),
        eras: dd('Saṃvat')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        eraSa: [...(dd('Saṃvat')?.querySelectorAll('[lang="sa-Latn"]') ?? [])].map((e) => e.textContent).join(' '),
      }
    })
    // The engine's own record of the open chart (new-chart.mjs: Chennai 1980-03-15 06:45), through the bridge: the
    // systems its pañcāṅga was reckoned by and the settings' north saṃvatsara rule.
    const ep = await page.evaluate(async () => {
      const api = window.jyotish
      const s = await api.getSettings()
      const place = (await api.searchPlaces({ query: 'Chennai', limit: 5 })).value.find((p) => p.name === 'Chennai')
      const r = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings: s.value.calc })
      if (!r.ok) throw new Error(r.error.message)
      const p = r.value.panchanga
      return { rituSystem: p.rituSystem, ayanaSystem: p.ayanaSystem, ayana: p.ayana, north: r.value.settings.panchanga.samvatsara.north }
    })
    const rituSystem = { lunar: 'by lunar month', solarSidereal: 'by the sidereal Sun', solarTropical: 'by the tropical Sun' }[ep.rituSystem]
    const ayanaWords = {
      sidereal: { uttarayana: 'from Makara saṃkrānti', dakshinayana: 'from Karka saṃkrānti' },
      tropical: { uttarayana: 'from the December solstice', dakshinayana: 'from the June solstice' },
    }[ep.ayanaSystem]?.[ep.ayana]
    // SCOPE's IAST rule: the anusvāra is always ṃ (saṃkrānti, never saṅkrānti), as the Pañcāṅga view writes it.
    const northRule = { jovianAtMeshaSankranti: /Jovian year current at Meṣa saṃkrānti/, fixedOffset: /fixed offset from the Vikrama year/ }[ep.north]
    ctx.check(
      !!rituSystem && pq.ritu === rituSystem && !!ayanaWords && pq.ayana === ayanaWords && /^Northern saṃvatsara: /.test(pq.north) && !!northRule && northRule.test(pq.north) && /^Southern saṃvatsara: /.test(pq.south),
      `the birth pañcāṅga names its reckonings: Ṛtu "${pq.ritu}" (engine ${ep.rituSystem}), Ayana "${pq.ayana}" (engine ${ep.ayanaSystem} ${ep.ayana}); saṃvatsara titles "${pq.north}" (setting ${ep.north}) / "${pq.south}"`,
    )
    // The IAST term inside the English phrase is one sa-Latn run (`from` + `Makara saṃkrānti`), not just its marked word.
    if (ep.ayanaSystem === 'sidereal') ctx.check(pq.sa === ayanaWords?.replace(/^from /, ''), `the Ayana qualifier's IAST term is one sa-Latn run ("${pq.sa}")`)
    ctx.check(
      pq.order === 'Southern Northern' && /^Śaka \d+ · Vikrama \d+ (Caitrādi|Chaitradi)$/.test(pq.eras) && pq.eraSa.startsWith('Śaka Vikrama'),
      `the birth pañcāṅga's eras and saṃvatsaras read as the Pañcāṅga view's: "${pq.eras}" (sa-Latn: ${pq.eraSa}); saṃvatsaras ${pq.order}`,
    )
    // End times on the birth day's clock, as the Pañcāṅga view and Today write them (`until 05:52`, `until 05:52 +1d`),
    // the full date (the display's ISO format), the time to the second and the zone in the title; never `upto` or a
    // month name.
    const ends = await ins.locator('dl.panchanga-dl').evaluate((dl) =>
      ['Tithi', 'Nakṣatra', 'Yoga', 'Karaṇa'].map((k) => {
        const dd = [...dl.querySelectorAll('dt')].find((d) => d.textContent.trim() === k)?.nextElementSibling
        const t = dd?.querySelector('.t3 .num')
        return { k, aside: dd?.querySelector('.t3')?.textContent.replace(/\s+/g, ' ').trim() ?? '', time: t?.textContent ?? '', title: t?.title ?? '' }
      }),
    )
    ctx.check(
      ends.every((e) => /^until \d{2}:\d{2}( [+−]\d+d)?\b/.test(e.aside) && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [A-Z]{2,5}$/.test(e.title) && !/upto|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/.test(e.aside)),
      `the birth pañcāṅga's end times read on the day's clock: ${ends.map((e) => `${e.k} "${e.aside}" (${e.title})`).join('; ')}`,
    )
    // English mode writes every Sanskrit name and term in IAST (model/names sanskritMode: one transliteration in the
    // app), so the block reads as in IAST mode except where English has a name of its own: the weekday and the signs.
    const panchangaRows = () =>
      ins.locator('dl.panchanga-dl').evaluate((dl) => Object.fromEntries([...dl.querySelectorAll('dt')].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.replace(/\s+/g, ' ').trim() ?? ''])))
    await ctx.setMode('English')
    const rowsEn = await panchangaRows()
    await ctx.setMode('IAST')
    const rowsIast = await panchangaRows()
    const differ = Object.keys(rowsIast).filter((k) => !['Vāra', 'Moon', 'Sun'].includes(k) && rowsEn[k] !== rowsIast[k])
    ctx.check(
      Object.keys(rowsEn).join() === Object.keys(rowsIast).join() && differ.length === 0,
      `English mode: the birth pañcāṅga writes its Sanskrit names and terms as IAST mode does (Vāra “${rowsEn['Vāra']}”, Moon “${rowsEn.Moon}”)${differ.length ? `; differ: ${differ.map((k) => `${k} “${rowsEn[k]}” / “${rowsIast[k]}”`).join('; ')}` : ''}`,
    )
    // The empty state says how to focus something on this view (planetFacts noFocusHint('overview', true): a known
    // time, so the time bar's arrows step); the Daśā view's own hint (its tree, lanes and keys) is checked by dashas.mjs.
    const hint = await ins.evaluate((el) => ({ text: el.querySelector('.empty-well p')?.textContent ?? '', sa: [...el.querySelectorAll('.empty-well [lang="sa-Latn"]')].map((e) => e.textContent) }))
    ctx.check(
      hint.text === 'Select a graha or a bhāva in a chart or the table, or step through daśā changes with the time bar’s arrows.' && hint.sa.join(' ') === 'graha bhāva daśā',
      `nothing focused on Overview: the hint names its charts and table (“${hint.text}”; tagged sa-Latn: ${hint.sa.join(', ')})`,
    )
    await ctx.verifyNoDevStrings('overview no focus')
    await ctx.verifyHitTargets('overview no focus')
    // No title shows the engine's rule keys (U3-f2 item 2): a cancelled Kuja reading is titled by each rule's words and
    // source (model/compare ruleCopy), never `Cancelled by KUJA-X-…`.
    const idTitles = await ruleIdTitles(page)
    const kujaTitles = await ins.locator('[data-sec="flags"] [data-kuja][title]').evaluateAll((els) => els.map((e) => e.getAttribute('title')))
    // each cancelled reading's title: `Cancelled: <rule> (<source>)`, one part per rule
    const cancelled = kujaTitles.filter((t) => /^Cancelled/.test(t))
    ctx.check(
      idTitles.length === 0 && cancelled.length > 0 && cancelled.every((t) => /^Cancelled: /.test(t) && t.replace(/^Cancelled: /, '').split('; ').every((x) => /^[^(]+ \(.+\)$/.test(x))),
      `nothing focused: no title shows a raw rule ID (${idTitles.length ? idTitles.join(' | ') : 'none'}); the Kuja readings' titles: ${kujaTitles.join(' | ') || 'none titled'}`,
    )
    // The flags name each yoga instance as the Yogas list names its row (cohesion review: the flags wrote a
    // nīcabhaṅga by the rule's participants, `Nīcabhaṅga Mo–Ma–Ve`, beside the list's `Nīcabhaṅga Ma`): a family named
    // per instance carries the engine keys' instances, in order; any other family no grahas.
    const shownName = ((await page.locator('.chart-header .chart-name').first().textContent()) ?? '').trim()
    const fe = await flagsEngine(page, shownName)
    const fl = await flagsShown(ins)
    const PER_INSTANCE = (id) => id === 'raja' || id === 'dhana' || id === 'neechabhanga' || id.startsWith('parivartana.')
    const flWrong = fl.filter((x) => x.inst !== (PER_INSTANCE(x.id) ? (fe[x.id] ?? []).map((i) => i.inst).join(', ') : ''))
    ctx.check(
      fl.length === Object.keys(fe).length && fl.length > 0 && flWrong.length === 0,
      `the flags name each yoga instance as the Yogas list does (${shownName}: ${fl.map((x) => `${x.id}${x.inst ? ` ${x.inst}` : ''}`).join('; ')})${flWrong.length ? `; wrong: ${flWrong.map((x) => `${x.id} “${x.inst}” (list ${(fe[x.id] ?? []).map((i) => i.inst).join(', ')})`).join('; ')}` : ''}`,
    )
    // W17: in the Yogas list's order, the engine's (`flagsEngine` keeps its families in the order the engine lists them;
    // the sample chart below holds a minor one before a counted one)
    ctx.check(fl.map((x) => x.id).join() === Object.keys(fe).join(), `the flags list the yogas in the Yogas list's order (${fl.map((x) => x.id).join(', ')}; the list's ${Object.keys(fe).join(', ')})`)
    // W6: what the engine flags unverified is never a plain fact here either: the shared Unverified tag (the Yogas list's
    // row tag), beside what it qualifies: after the family's name when every one of its instances carries it (Dhana: the
    // spec flags every dhana item), else after the instance. The oracle is the engine's `flags` per item.
    const uvSeen = []
    const flUvWrong = flagsUnverifiedFaults(fl, fe, PER_INSTANCE, uvSeen)
    ctx.check(
      uvSeen.length > 0 && flUvWrong.length === 0,
      `the flags tag what the engine flags unverified with the shared Unverified tag, beside what it qualifies (${uvSeen.join('; ')})${flUvWrong.length ? `; wrong: ${flUvWrong.join('; ')}` : ''}`,
    )
    // W1: one name per instance in every label mode. In Devanagari the flags write each instance's grahas by name, as the
    // Yogas list does (`GrahaShort` under the names-only rule: `राज चन्द्र–बुध`), never the charts' short forms
    // (`राज चं–बु`, shot 42 of the Wave 2A final). The names are written out here (the convention, not the renderer's
    // lookup).
    await ctx.setMode('hi')
    const flHi = await flagsShown(ins)
    // W1 in the rest of the block: the Kuja readings' `(Ma in 7)` and the Roles chips write their grahas as the yoga
    // instances do, by name in Devanagari (`(मङ्गल in 7)`, `राजयोगकारक मङ्गल, गुरु`, as the Yogas view's Functional
    // natures), never the charts' short forms (`(मं in 7)`, `मं, गु`: the block mixed two forms for one graha). Each chip
    // stays one unbroken box inside the inspector at 1440 and at 1280.
    const GRAHA_SHORT_DEVA = ['सू', 'चं', 'मं', 'बु', 'गु', 'शु', 'श', 'रा', 'के']
    const flagNames = await ins.locator('[data-sec="flags"]').evaluate((s) => ({
      kuja: [...s.querySelectorAll('[data-kuja] .t3.solo.nw')].map((x) => ({ text: x.textContent.replace(/\s+/g, ' ').trim(), lang: [...x.querySelectorAll('[lang]')].map((e) => e.getAttribute('lang')) })),
      roles: [...s.querySelectorAll('.rchip[data-role]')].map((c) => ({
        role: c.getAttribute('data-role'),
        grahas: [...c.querySelectorAll(':scope > span:not(.k)')].map((e) => e.textContent.trim()),
        lang: [...c.querySelectorAll(':scope > span:not(.k)')].map((e) => e.getAttribute('lang')),
      })),
    }))
    const deva = new Set(Object.values(GRAHA_DEVA))
    const kujaWrong = flagNames.kuja.filter((x) => !new RegExp(`^\\(${GRAHA_DEVA.Ma} in \\d+\\)$`).test(x.text) || x.lang[0] !== 'sa-Deva')
    const rolesWrong = flagNames.roles.filter((c) => c.grahas.length === 0 || c.grahas.some((g) => !deva.has(g) || GRAHA_SHORT_DEVA.includes(g)) || c.lang.some((l) => l !== 'sa-Deva'))
    ctx.check(
      flagNames.kuja.length > 0 && flagNames.roles.length > 0 && kujaWrong.length === 0 && rolesWrong.length === 0,
      `Devanagari: the Kuja readings and the Roles chips name their grahas as the yoga instances do (${flagNames.kuja.map((x) => x.text).join(', ')}; ${flagNames.roles.map((c) => `${c.role} ${c.grahas.join(', ')}`).join('; ')})${kujaWrong.length || rolesWrong.length ? `; wrong: ${[...kujaWrong.map((x) => x.text), ...rolesWrong.map((c) => `${c.role} ${c.grahas.join(', ')} [${c.lang.join(',')}]`)].join('; ')}` : ''}`,
    )
    for (const [w, h] of [
      [1280, 800],
      [1440, 900],
    ]) {
      await setWindow(ctx, w, h)
      await page.evaluate(() => document.fonts.ready)
      const chipBoxes = await ins.locator('[data-sec="flags"]').evaluate((s) => {
        const dd = s.querySelector('.rchip')?.closest('dd')
        const edge = dd ? dd.getBoundingClientRect().right : 0
        return [...s.querySelectorAll('.rchip[data-role]')].map((c) => ({ role: c.getAttribute('data-role'), boxes: c.getClientRects().length, over: Math.round((c.getBoundingClientRect().right - edge) * 10) / 10 }))
      })
      const chipWrong = chipBoxes.filter((c) => c.boxes !== 1 || c.over > 0.5)
      ctx.check(chipBoxes.length > 0 && chipWrong.length === 0, `Devanagari at ${w}: each Roles chip one unbroken box inside its column (${chipBoxes.map((c) => `${c.role} ${c.over <= 0 ? 'in' : `+${c.over}px`}`).join(', ')})${chipWrong.length ? `; wrong: ${chipWrong.map((c) => `${c.role} ${c.boxes} boxes, ${c.over} px past`).join('; ')}` : ''}`)
      if (w === 1280) {
        await ins.locator('[data-sec="flags"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          await ctx.shot(`overview-inspector-none-devanagari-1280-${theme.split('-')[1]}-flags`, ins.locator('[data-sec="flags"]'))
        }
        await ctx.setTheme('parchment-light')
      }
    }
    await ins.locator('[data-sec="flags"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    for (const theme of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(theme)
      await page.evaluate(() => document.fonts.ready)
      await ctx.shot(`overview-inspector-none-devanagari-${theme.split('-')[1]}-flags`, ins.locator('[data-sec="flags"]'))
    }
    await ctx.setTheme('parchment-light')
    await ins.evaluate((el) => el.querySelectorAll('*').forEach((x) => x.scrollTop > 0 && x.scrollTo(0, 0)))
    await ctx.setMode('IAST')
    const hiWrong = flHi.filter((x) => x.inst !== (PER_INSTANCE(x.id) ? (fe[x.id] ?? []).map((i) => i.grahas.map((g) => GRAHA_DEVA[g]).join('–')).join(', ') : '') || x.instLang.some((l) => l !== 'sa-Deva'))
    ctx.check(
      flHi.length === fl.length && flHi.some((x) => x.inst !== '') && hiWrong.length === 0,
      `Devanagari: the flags write each instance's grahas by name, as the Yogas list does (${flHi.map((x) => `${x.id}${x.inst ? ` ${x.inst}` : ''}`).join('; ')})${hiWrong.length ? `; wrong: ${hiWrong.map((x) => `${x.id} “${x.inst}” [${x.instLang.join(',')}]`).join('; ')}` : ''}`,
    )
    // W6 on the sample chart (Delhi 2000, the boot step's tab): its nīcabhaṅga of Saturn holds by rule f alone, so its tag
    // follows that instance; its two Dhana instances share the pair-table flag, so one tag follows the family's name.
    {
      const tabs = page.getByRole('tablist', { name: 'Open charts' })
      const back = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
      const sampleTab = tabs.getByRole('tab', { name: /\(sample\)/ })
      if (ctx.check((await sampleTab.count()) === 1, `the sample chart's tab is open beside ${back}`)) {
        await sampleTab.click()
        await ctx.openTab('Overview')
        const clr = page.locator('aside.inspector .ins-clear')
        if (await clr.count()) await clr.click()
        await ins.locator('[data-sec="flags"] [data-flags="yogas"]').waitFor()
        const feS = await flagsEngineOf(page, { input: SAMPLE_INPUT })
        const flS = await flagsShown(ins)
        const seenS = []
        const wrongS = flagsUnverifiedFaults(flS, feS, PER_INSTANCE, seenS)
        await ins.locator('[data-sec="flags"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          await ctx.shot(`overview-sample-inspector-none-${theme.split('-')[1]}-flags`, ins.locator('[data-sec="flags"]'))
        }
        await ctx.setTheme('parchment-light')
        await ins.evaluate((el) => el.querySelectorAll('*').forEach((x) => x.scrollTop > 0 && x.scrollTo(0, 0)))
        await tabs.getByRole('tab', { name: back, exact: true }).click()
        await ctx.openTab('Overview')
        // W17: the sample chart's Budhāditya (minor) stands third, where the Yogas list has it, before the Rāja and the
        // Dhana it preceded in the list and followed in the flags (shot 637: fifth in the list, last in the inspector)
        const orderS = Object.keys(feS)
        ctx.check(
          flS.map((x) => x.id).join() === orderS.join() && orderS.includes('budhaditya') && orderS.indexOf('budhaditya') < orderS.length - 1,
          `the sample chart's flags list the yogas in the Yogas list's order, the minor Budhāditya in its place (${flS.map((x) => x.id).join(', ')}; the list's ${orderS.join(', ')})`,
        )
        ctx.check(
          seenS.some((x) => /^neechabhanga:\w+ after its instance$/.test(x)) && seenS.includes('dhana after its name') && wrongS.length === 0,
          `the sample chart's flags: the Unverified tags beside what they qualify (${seenS.join('; ')}; ${flS.map((x) => `${x.id}${x.inst ? ` ${x.inst}` : ''}`).join('; ')})${wrongS.length ? `; wrong: ${wrongS.join('; ')}` : ''}`,
        )
      }
    }
    // W6 and the rulings (a DISPUTED reading is never hidden): a Graha focus's Functional row marks a record that rests
    // on a disputed reading with the shared Disputed badge after the verdict, its dispute in the title, and a table /
    // derivation conflict with the `differs` tag, as the Yogas view's Functional natures do (Jupiter for this chart's Mīna
    // Lagna read `Auspicious · Rājayoga-kāraka` here and `Auspicious [Disputed]` there). The oracle is the engine's
    // functional record (its `disputed` trace line, its `conflict`).
    {
      const fnEng = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const input = (await api.loadChart((await api.listCharts()).value.find((c) => c.name === nm)?.id)).value.input
        const s = await api.getSettings()
        const r = await api.computeChart({ input, settings: s.value.calc })
        if (!r.ok) throw new Error(r.error.message)
        return Object.fromEntries(Object.entries(r.value.functional?.byPlanet ?? {}).map(([p, rec]) => [p, { disputed: rec.trace.some((l) => l.startsWith('disputed ')), differs: rec.conflict }]))
      }, UT_E2E_CHART)
      const fnSeen = []
      const fnWrong = []
      for (const code of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']) {
        const b = canvas(page).locator(`button.row-btn[data-graha="${code}"]`)
        if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
        await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor()
        await canvas(page).locator(`button.row-btn[data-graha="${code}"][aria-pressed="true"]`).waitFor()
        const fr = await ins.evaluate((el) => {
          const dd = [...el.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Functional')?.nextElementSibling
          if (!dd) return null
          const badge = dd.querySelector(':scope > .mk[data-note="disputed"]')
          const tag = dd.querySelector(':scope > .mk[data-note="differs"]')
          const first = dd.firstElementChild
          return {
            text: dd.textContent.replace(/\s+/g, ' ').trim(),
            disputed: !!badge && !!badge.querySelector(':scope > .badge.badge-disputed') && /^Disputed: \S/.test(badge.getAttribute('title') ?? ''),
            differs: !!tag && tag.getAttribute('title') === 'Table and derivation differ',
            // right after the verdict, on its baseline, 5 px from it
            after: [badge, tag].filter(Boolean).every((x) => x.previousElementSibling === first || x.previousElementSibling?.classList.contains('mk')),
            gap: badge ? Math.round((badge.querySelector('.badge').getBoundingClientRect().left - first.getBoundingClientRect().right) * 10) / 10 : null,
            // the roles after a note: where they open the next line, they start flush with the value's column (the
            // aside's no-break space after the note's box drew a one-space indent there)
            indent: (() => {
              const role = dd.querySelector(':scope > .t3 [title]')
              if (!role) return null
              const r = role.getBoundingClientRect()
              return r.top > first.getBoundingClientRect().bottom - 2 ? Math.round((r.left - dd.getBoundingClientRect().left) * 10) / 10 : null
            })(),
          }
        })
        const want = fnEng[code]
        fnSeen.push(`${code} “${fr?.text}”${fr?.indent !== null && fr?.indent !== undefined ? ` (roles on line 2 at +${fr.indent} px)` : ''}`)
        if (!fr || fr.disputed !== want.disputed || fr.differs !== want.differs || !fr.after || (fr.gap !== null && (fr.gap < 4 || fr.gap > 6)) || (fr.indent !== null && Math.abs(fr.indent) > 0.5)) fnWrong.push(`${code} ${JSON.stringify(fr)} (engine ${JSON.stringify(want)})`)
        if (code === 'Ju' && fr?.disputed) {
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.evaluate(() => document.fonts.ready)
            await ctx.shot(`overview-inspector-ju-functional-disputed-${theme.split('-')[1]}`, ins.locator('dl.kv').first())
          }
          await ctx.setTheme('parchment-light')
        }
      }
      ctx.check(
        fnEng.Ju?.disputed === true && fnWrong.length === 0,
        `the Functional row marks each disputed record and table–derivation conflict as the engine records them (${fnSeen.join('; ')})${fnWrong.length ? `; wrong: ${fnWrong.join('; ')}` : ''}`,
      )
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
    }
    // The special points' Unverified mark is the shared tag (controls.css `.badge`), as the Yogas, Compare and Pañcāṅga
    // views draw it (cohesion review: a plain muted `unverified`, its ink alone, here): the same box, face and ink as a
    // tag drawn outside any view, and it does not grow its row's 16 px line.
    const uvs = await unverifiedTags(ins)
    const marked = uvs.filter((x) => x.uv)
    const uvWrong = unverifiedFaults(uvs)
    ctx.check(
      marked.length === 6 && uvWrong.length === 0 && !uvs.some((x) => !x.uv && x.text !== null),
      `the special points' unverified rules carry the shared Unverified tag (${marked.map((x) => `${x.key} ${Math.round(x.lines)} px`).join(', ')})${uvWrong.length ? `; wrong: ${uvWrong.join('; ')}` : ''}`,
    )
    // The Kuja and Yogas lists, one item per line: no visible trailing ·, a wrapped item hanging 1em (U3-f2 item 9).
    const ls = await linesAudit(page)
    const lf = linesFaults(ls)
    const sts = await statusAudit(page)
    ctx.check(sts.length === 3 && sts.every((x) => x.oneLine && x.ownLine), `nothing focused: each birth-time status is one line of its own (${sts.map((x) => `${x.varga} “${x.text}”${x.oneLine ? '' : ' broken'}${x.ownLine ? '' : ' beside the edges'}`).join('; ')})`)
    // The head says "assumed" as the banner beside it does (the chart records no accuracy: the Settings default), never
    // "recorded" (W9; DESIGN.md: one word for one thing); shell.mjs checks "recorded ±15 min" on a chart that records it.
    const sh = await stripHeadAudit(page, ((await page.locator('.chart-header .chart-name').first().textContent()) ?? '').trim())
    const shBad = sh.rows.filter((r) => r.edges.split(' · ').length !== 2 || !/ −\d/.test(r.edges.split(' · ')[0]) || !/^\+\d/.test(r.edges.split(' · ')[1] ?? '') || r.words !== STRIP_STATUS('±5 min')[r.status])
    ctx.check(
      sh.head === 'assumed ±5 min' && sh.banner.includes('the assumed ±5 min') && sh.rows.length === 3 && shBad.length === 0,
      `nothing focused: the Birth time head “${sh.head}” beside the banner's “${(/the (assumed )?±\S+ \S+/.exec(sh.banner) ?? ['no window'])[0]}” (the engine's warning: “${sh.banner.slice(0, 90)}”); each row's edges set apart by · and its status in words (${sh.rows.map((r) => `${r.varga} “${r.edges}” ${r.status} “${r.words}”`).join('; ')})${shBad.length ? `; wrong: ${shBad.map((r) => r.varga).join(', ')}` : ''}`,
    )
    ctx.check(ls.length >= 2 && lf.length === 0, `nothing focused: ${ls.length} one-per-line items, none ending in a drawn ·, each wrapped one hanging 1em (${ls.map((l) => `“${l.text}” ${l.lines} line${l.lines === 1 ? '' : 's'}${l.hang !== null ? `, ${l.hang} px in` : ''}`).join('; ')})${lf.length ? `; ${lf.join(' | ')}` : ''}`)
    for (const theme of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(theme)
      await page.evaluate(() => document.fonts.ready)
      await ctx.shot(`overview-inspector-none-${theme.split('-')[1]}`)
      // the sections below the viewport shot's fold, each whole (U3-f2 item 12: the shots showed neither the special
      // points nor the birth pañcāṅga)
      await shotSections(ctx, ins, `overview-inspector-none-${theme.split('-')[1]}`, NO_FOCUS_SECS)
    }
    await ctx.setTheme('parchment-light')
    // A period focused from the time bar while Overview shows: U4's period inspector (DESIGN §5 Inspector · Period:
    // the level line, Starts / Ends with their times, the Derivation with its sources, Next changes), not a stub that
    // dropped the times and the sections (QA 0).
    await page.getByRole('button', { name: 'Next daśā change' }).click()
    await ins.locator('.dx-ins .ins-h3', { hasText: 'Next changes' }).waitFor({ timeout: 8_000 }).catch(() => undefined)
    await page.waitForTimeout(200)
    const per = await ins.evaluate((el) => ({
      kind: el.querySelector('.ins-h .v')?.textContent.trim(),
      heads: [...el.querySelectorAll('.dx-ins .ins-h3')].map((h) => h.childNodes[0]?.textContent.trim() ?? ''),
      kv: Object.fromEntries([...el.querySelectorAll('.dx-ins .ins-kv dt')].map((dt) => [dt.textContent.trim(), dt.nextElementSibling?.querySelector('.num')?.textContent ?? ''])),
      sub: el.querySelector('.dx-ins .ins-sub')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      steps: el.querySelectorAll('.dx-ins .why-step').length,
      src: [...el.querySelectorAll('.dx-ins .why-step .src')].map((e) => e.textContent.trim()),
    }))
    const dt = /^\d{4}-\d\d-\d\d \d\d:\d\d$/
    ctx.check(
      per.kind === 'Period' && ['Derivation', 'Next changes', 'Lords in the natal chart'].every((h) => per.heads.includes(h)) && dt.test(per.kv.Starts ?? '') && dt.test(per.kv.Ends ?? '') && !!per.kv.Duration && /^(Mahādaśā|Antardaśā|Pratyantardaśā) of .+ · Viṃśottarī$/.test(per.sub) && per.steps >= 1 && per.src.length === per.steps,
      `a period focused from the time bar on Overview opens the period inspector: “${per.sub}”; Starts ${per.kv.Starts}, Ends ${per.kv.Ends}, Duration ${per.kv.Duration}; sections ${per.heads.join(', ')}; derivation ${per.steps} steps (${per.src.join(', ')})`,
    )
    await ctx.verifyNoDevStrings('overview period focus')
    await ctx.verifyTabularNums('overview period focus')
    for (const theme of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(theme)
      await page.evaluate(() => document.fonts.ready)
      await ctx.shot(`overview-inspector-period-${theme.split('-')[1]}`)
    }
    await ctx.setTheme('parchment-light')
    await ins.getByRole('button', { name: /^Clear/ }).click()
    await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
  })

  await ctx.step('Overview: one angle rule for the table and the inspector (Settings: Longitude, Angles are, Decimals on seconds)', async () => {
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    /** The Moon's row chosen, its Graha focus in the inspector. */
    const focusMoon = async () => {
      const mo = canvas(page).locator('button.row-btn[data-graha="Mo"]')
      if ((await mo.getAttribute('aria-pressed')) !== 'true') await mo.click()
      await page.locator('aside.inspector .ins-h .v', { hasText: 'Graha' }).waitFor({ timeout: 3_000 })
    }
    /**
     * Sets a display.format setting in Settings (null: back to its default), then returns to the chart's Overview with
     * the Moon focused. The format settings are in the section "Names and formats".
     */
    const setFormat = async (key, label) => {
      await ctx.openSettings()
      await page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { name: 'Names and formats' }).click()
      const row = page.locator(`.view-settings .st-row[data-key="display.format.${key}"]`)
      await row.waitFor({ timeout: 3_000 })
      if (label === null) {
        if (await row.locator('.st-reset').count()) await row.locator('.st-reset').click()
      } else {
        const value = await row.locator('select').evaluate((sel, l) => [...sel.options].find((o) => o.textContent.startsWith(l))?.value ?? null, label)
        if (value === null) throw new Error(`no option "${label}" for display.format.${key}`)
        await row.locator('select').selectOption(value)
      }
      await page.waitForTimeout(250)
      await ctx.openTab('Overview')
      await focusMoon()
    }
    /** The Moon's longitude and motion as the table and the inspector write them. */
    const read = () =>
      page.evaluate(() => {
        const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
        const tr = c.querySelector('button.row-btn[data-graha="Mo"]').closest('tr')
        const ins = document.querySelector('aside.inspector')
        const shown = (el) => el?.querySelector(':scope > [aria-hidden="true"]')?.textContent ?? null
        const kv = (k) => [...ins.querySelectorAll('dl.kv dt')].find((d) => d.textContent.trim() === k)?.nextElementSibling
        const th = [...c.querySelectorAll('table.planets thead th')]
        return {
          table: tr.querySelector('.lon').textContent,
          motionCol: tr.querySelector('td.mot').textContent,
          hero: shown(ins.querySelector('.hero .pos .num')),
          why: shown(ins.querySelector('.why .why-step b.res')),
          motion: kv('Motion')?.querySelector('.num')?.textContent ?? null,
          lonTitle: th.find((t) => t.textContent.trim() === 'Longitude')?.title ?? '',
          motTitle: th.find((t) => t.classList.contains('mot'))?.title ?? '',
        }
      })
    const same = (r) => r.table === r.hero && !!r.why && r.why.slice(r.why.indexOf('°')) === r.table.slice(r.table.indexOf('°')) && r.motionCol === r.motion
    const said = (r) => `table ${r.table} · hero ${r.hero} · why ${r.why} · Motion column ${r.motionCol} · Motion row ${r.motion}`
    try {
      await focusMoon()
      const r0 = await read()
      ctx.check(same(r0) && /truncated to the second$/.test(r0.lonTitle) && /truncated to the second$/.test(r0.motTitle), `by default (truncated): ${said(r0)}; titles "${r0.lonTitle}" / "${r0.motTitle}"`)
      await setFormat('angleRounding', 'Rounded to the second')
      const r1 = await read()
      ctx.check(same(r1) && /rounded to the second$/.test(r1.lonTitle) && /rounded to the second$/.test(r1.motTitle), `rounded to the second, every Moon angle reads the same: ${said(r1)}; titles "${r1.lonTitle}" / "${r1.motTitle}"`)
      await ctx.shot('overview-1440-angles-rounded')
      await setFormat('angleRounding', null)
      await setFormat('secondsDecimals', 'Two')
      const r2 = await read()
      ctx.check(same(r2) && /\.\d\d″$/.test(r2.table) && /\.\d\d″$/.test(r2.motionCol) && /truncated to 0\.01″$/.test(r2.lonTitle) && /truncated to 0\.01″$/.test(r2.motTitle), `two decimals on the seconds, everywhere: ${said(r2)}; titles "${r2.lonTitle}" / "${r2.motTitle}"`)
      await ctx.shot('overview-1440-angles-two-decimals')
      // The longest Latitude row (two decimals at 1440): the phrase stays whole on the figure's line.
      const lat2 = []
      for (const p of ['Su', 'Mo', 'Ma', 'Ju', 'Sa']) {
        await canvas(page).locator(`button.row-btn[data-graha="${p}"]`).click()
        await page.waitForTimeout(80)
        lat2.push({ p, ...(await latitudeRow(page)) })
      }
      await focusMoon()
      ctx.check(lat2.every(latitudeOk), `two decimals at 1440: every Latitude phrase whole on its figure's line, its side the shown figure's (${lat2.map(latitudeSaid).join('; ')})`)
      await ctx.verifyNoClipping('overview two decimals')
      // The widest figure of each format, at both tiers: at 900 px high; in a shorter window whose rows scroll beside
      // their classic scrollbar (the banner's case); and in the shortest windows (1440 × 740; 1280 × 720 is the
      // smallest window), at the canvas's minimum, where the workspace may scroll too (1440 × 740: 2 px). Longitude
      // widens and other columns give the room (U3.md §2 Widths, counted beside both scrollbars), so no angle is cut
      // and the table never scrolls sideways.
      const widest = async (what) => {
        for (const [w, h, both] of [
          [1440, 900, false],
          [1280, 900, false],
          [1440, 860, false],
          [1280, 800, false],
          [1440, 740, true],
          [1280, 720, true],
        ]) {
          await setWindow(ctx, w, h)
          const m = await widestAngles(page)
          const ws = await overflow(page)
          const at = `${w} × ${h}${m.rows > 0 ? `, rows scrolling beside a ${m.bar} px scrollbar` : ''}${ws > 0 ? `, the workspace scrolling ${ws} px` : ''}`
          console.log(`    ${what} at ${at}: widest Longitude ${m.lon} px in ${m.lonBox}, Motion ${m.mot} px in ${m.motBox ?? '(dropped)'}`)
          ctx.check(
            m.cut.length === 0 && m.lon > 0 && (w < 1440 || m.mot > 0) && (h >= 900 ? m.rows <= 0 : m.rows > 0 && m.bar > 0) && (both || ws <= 0),
            `${what} at ${at}: the widest figures fit their cells uncut (Longitude ${m.lon} in ${m.lonBox}${w >= 1440 ? `, Motion ${m.mot} in ${m.motBox}` : ''})${m.cut.length ? `; cut: ${m.cut.join(', ')}` : ''}`,
          )
          await ctx.verifyNoClipping(`overview ${what} ${w} × ${h}`)
          const sideways = await canvas(page).locator('.ptable-wrap').evaluate((x) => x.scrollWidth - x.clientWidth)
          ctx.check(sideways <= 0, `${what} at ${w} × ${h}: the table does not scroll sideways (${sideways} px)`)
        }
        await setWindow(ctx, 1440, 900)
      }
      await widest('two decimals in the sign')
      await setFormat('longitude', '256°30′56″')
      await widest('two decimals, absolute')
      await ctx.shot('overview-1440-angles-absolute-two-decimals')
      await setFormat('longitude', '256.515696')
      await widest('decimal degrees, two decimals on motion')
      await setFormat('longitude', null)
      await setFormat('secondsDecimals', null)
      const r3 = await read()
      ctx.check(r3.table === r0.table && r3.hero === r0.hero && r3.motionCol === r0.motionCol, `back to the default rule (${r3.table}, ${r3.motionCol})`)
    } finally {
      // Whatever failed, the run goes on from the chart's Overview at 1440 × 900 with the default format.
      await setWindow(ctx, 1440, 900)
      for (const key of ['angleRounding', 'secondsDecimals', 'longitude']) {
        await ctx.openSettings()
        await page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { name: 'Names and formats' }).click()
        const reset = page.locator(`.view-settings .st-row[data-key="display.format.${key}"] .st-reset`)
        if (await reset.count()) await reset.click()
      }
      await ctx.openTab('Overview')
    }
  })

  await ctx.step('Overview: detail (baselines, list grammar, empty token, hero gloss, chalit, Rāśi focus, Devanagari legend and Kāraka)', async () => {
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    const ins = page.locator('aside.inspector')
    const choose = async (p) => {
      const b = canvas(page).locator(`button.row-btn[data-graha="${p}"]`)
      if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
      await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor({ timeout: 3_000 })
      await page.waitForTimeout(80)
    }
    /** A copy of every kv value is its visible words with single spaces, and each aside keeps its drawn gap. */
    const copyCheck = async (what, asides = true) => {
      const rows = await copyAudit(page)
      const f = copyFaults(rows)
      ctx.check(rows.length >= 2 && f.length === 0 && (!asides || rows.some((r) => r.gaps.length)), `${what}: a copy of each kv value holds its visible words, one space apart, and each aside keeps its drawn gap (${copySaid(rows)})${f.length ? `; ${f.join(' | ')}` : ''}`)
    }
    /** Every unit on one line and no line opening with `·`; no literal "none" (the empty token is `—`). */
    const audit = async (what) => {
      const a = await wrapAudit(page)
      ctx.check(
        a.split.length === 0 && a.lead.length === 0 && a.literalNone.length === 0 && a.overrun.length === 0 && a.keyOff.length === 0 && a.sideways <= 0,
        `${what}: ${a.units} unbroken units each on one line, ${a.dots} separators each on the line of what precedes it, no literal "none", no value past its column (body scrolls sideways by ${a.sideways} px), each key on its value's first line${a.split.length ? `; split: ${a.split.join(' | ')}` : ''}${a.lead.length ? `; a line opens with ·: ${a.lead.join(' | ')}` : ''}${a.literalNone.length ? `; literal none: ${a.literalNone.join(' | ')}` : ''}${a.overrun.length ? `; past its column: ${a.overrun.slice(0, 8).join(' | ')}` : ''}${a.keyOff.length ? `; off its value's first line: ${a.keyOff.join(' | ')}` : ''}`,
      )
    }
    try {
      // English: one spelling of the nakṣatra in the kv row, the Why heading and the seed. model/names now writes the
      // English mode's nakṣatra in IAST like every Sanskrit proper name (`nakshatraNameMode`: simple → iast), so the
      // tag is sa-Latn there too (this check expected the retired ASCII spelling, untagged).
      await ctx.setMode('English')
      await choose('Mo')
      const nkEn = await nakNames(page)
      ctx.check(nakNamesOk(nkEn, 'sa-Latn'), `English, Graha focus Mo: one spelling of the nakṣatra in the inspector: ${nakNamesSaid(nkEn)}`)
      await copyCheck('English, Graha focus Mo')
      const heroEn = await heroBox(page)
      // The Avasthā row: each state with its scheme in the title, the lang of its name.
      const avRow = () =>
        ins.locator('dl.kv dt', { hasText: 'Avasthā' }).evaluate((dt) => {
          const dd = dt.nextElementSibling
          const states = [...dd.querySelectorAll('span[title*="avasthā"]')].map((e) => ({ text: e.textContent.trim(), lang: e.firstElementChild?.getAttribute('lang') ?? '', title: e.title }))
          return { text: dd.textContent.replace(/\s+/g, ' ').trim(), states }
        })
      const avEn = await avRow()
      await ctx.setMode('IAST')
      // The row button's baseline is its row's (U3.md §2: 23 px with 1 px under it), in every row.
      await choose('Mo')
      const nkIast = await nakNames(page)
      ctx.check(nakNamesOk(nkIast, 'sa-Latn'), `IAST, Graha focus Mo: one spelling of the nakṣatra in the inspector: ${nakNamesSaid(nkIast)}`)
      // One convention in the Avasthā row (cohesion QA: English mode wrote `Youth Deep sleep · Vikala`, two translated
      // states beside the engine's Dīptādi name, which has no English): every state an IAST term tagged sa-Latn, as in
      // IAST mode, its scheme and the English word of a Bālādi or Jāgradādi state in the title (planetFacts `avasthaWord`).
      const avIast = await avRow()
      const avTitleOk = (t) => /^(Bālādi|Jāgradādi) avasthā: [a-z ]+$/.test(t) || /^Dīptādi avasthā \((BPHS ch\. 45|Phaladīpikā ch\. 3)\)$/.test(t)
      ctx.check(
        avEn.text === avIast.text && avEn.states.length === 3 && avEn.states.every((x) => x.lang === 'sa-Latn' && avTitleOk(x.title)) && JSON.stringify(avEn.states) === JSON.stringify(avIast.states),
        `English, Graha focus Mo: the Avasthā row writes every state in IAST, as IAST mode does (“${avEn.text}” / “${avIast.text}”; ${avEn.states.map((x) => `${x.text} ${x.lang || 'no lang'} “${x.title}”`).join(', ')})`,
      )
      // The hero's lines are fixed boxes (name 28, position 22) on one baseline in every label script (U3.md §4 Hero).
      const heroIast = await heroBox(page)
      ctx.check(heroSame(heroEn, heroIast) && heroIast?.nmH === 28 && heroIast?.posH === 22, `Graha focus Mo: the hero's rows in English and IAST share one box (${heroSaid(heroEn)} | ${heroSaid(heroIast)})`)
      // The nakṣatra's quarter is `pāda`, as the Pañcāṅga writes it (lead review), in the table and the inspector.
      const pw = await paadaWords(page)
      ctx.check(
        pw.head === 'Nakṣatra · pāda' && pw.headLang === 'Nakṣatra | pāda' && /; each pāda is 3°20′$/.test(pw.step ?? '') && /^pāda [1-4]$/.test(pw.res ?? '') && pw.resLang === 'sa-Latn' && pw.ruler.join(' | ') === 'pāda 1 | pāda 2 | pāda 3 | pāda 4' && pw.rulerLang === 'sa-Latn' && pw.rulerFit && /: four pādas; Moon in pāda [1-4]$/.test(pw.rulerName ?? '') && !pw.pada,
        `the nakṣatra's quarter reads pāda, as the Pañcāṅga writes it: header “${pw.head}” (sa-Latn runs: ${pw.headLang || 'none'}), Why step “${pw.step}”, result “${pw.res}” (${pw.resLang}), ruler ${pw.ruler.join(' | ')} (${pw.rulerLang}; clear of the markers: ${pw.rulerClear}; “${pw.rulerName}”)${pw.pada ? '; “pada” still shown in the table or the inspector' : ''}`,
      )
      // Related: every part of a chip is its own flex item, at the chip's 6 px gap (U3 QA: `Aspects 6` shared one text
      // run, a word space, 3 CSS px tighter than `Bhāva 12` and `Owns 5`). The Moon aspects a sign in this chart.
      const relMo = await relatedChips(page)
      ctx.check(relatedOk(relMo, 5) && relMo.some((c) => c.said.startsWith('▫|Aspects|')), `Graha focus Mo, Related: every chip's parts 6 px apart (${relatedSaid(relMo)})`)
      const hdIast = await headerRows(page)
      const b = await baselines(page)
      const off = b.rows.filter((r) => r.off.length)
      ctx.check(b.rows.length === 10 && b.rows.every((r) => r.n >= 8) && off.length === 0, `IAST, every Grahas row: every text (the row button's abbreviation and name, words, figures, the Dignity arrow's word, the state tags) on the Longitude figure's baseline (${b.rows.reduce((a, r) => a + r.n, 0)} texts)${off.length ? `; off: ${off.map((r) => `${r.p}: ${r.off.join(', ')}`).join('; ')}` : ''}`)
      // The selected row changes its surface and colour, never a weight: its nakṣatra name and pada keep 400, as in
      // every other row.
      const nakW = await canvas(page)
        .locator('table.planets')
        .evaluate((t) => {
          const i = [...t.querySelectorAll('thead th')].findIndex((th) => th.textContent.trim().startsWith('Nakṣatra'))
          const w = (tr) => [...tr.children[i].querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim() && !e.closest('.visually-hidden')).map((e) => `${e.textContent.trim()} ${getComputedStyle(e).fontWeight}`)
          const rows = [...t.querySelectorAll('tbody tr')]
          return { sel: w(rows.find((r) => r.classList.contains('sel'))), other: rows.filter((r) => !r.classList.contains('sel')).flatMap(w) }
        })
      ctx.check(nakW.sel.length >= 1 && [...nakW.sel, ...nakW.other].every((x) => / 400$/.test(x)), `the selected row's nakṣatra keeps the weight of every row (${nakW.sel.join(', ')}; others ${[...new Set(nakW.other.map((x) => x.split(' ').pop()))].join('/')})`)
      // Chalit: only the arrow and the chalit house are muted; the rāśi house keeps the cell's colour.
      const ch = await canvas(page)
        .locator('table.planets')
        .evaluate((t) => {
          const c = t.querySelector('tbody .chalit')
          if (!c) return null
          const probe = document.createElement('span')
          probe.style.color = 'var(--text-3)'
          c.appendChild(probe)
          const t3 = getComputedStyle(probe).color
          probe.remove()
          const td = c.closest('td')
          return { td: getComputedStyle(td).color, chalit: getComputedStyle(c).color, arw: getComputedStyle(c.querySelector('.chalit-arw')).color, ch: getComputedStyle(c.querySelector('.ch')).color, t3, text: c.textContent }
        })
      if (ch) ctx.check(ch.chalit === ch.td && ch.arw === ch.t3 && ch.ch === ch.t3 && ch.td !== ch.t3, `a differing chalit (${ch.text}): the rāśi house in the cell's colour (${ch.chalit}), the arrow and the chalit house in text-3 (${ch.arw}, ${ch.ch})`)
      else console.log('    note: this chart has no differing chalit')
      await audit('Graha focus Mo, IAST, 1440')
      const dgm = await dotGaps(page)
      ctx.check(dgm.length >= 3 && Math.max(...dgm.map((x) => x.gap)) - Math.min(...dgm.map((x) => x.gap)) <= 0.5, `Graha focus Mo: one word space before every · (${dgm.length} separators, ${gapsSaid(dgm)} px)`)
      // A copy of every row, for every graha and the Lagna (U3 QA round 4: `Śatruenemy`, `PKPutrakāraka`,
      // `−0°04′48″south of ecliptic`, `KumāraSuṣupti`, `ApāṃpatiṢaṣṭyaṃśa 13`).
      for (const p of ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']) {
        await choose(p)
        await copyCheck(`IAST, Graha focus ${p}`)
      }
      await choose('Mo')
      // Latitude: the side follows the figure as shown (a figure of all zeros is unsigned, "on the ecliptic"), and the
      // phrase is one unit on the figure's line.
      const lats = []
      for (const p of ['Mo', 'Su', 'Ju']) {
        await choose(p)
        lats.push({ p, ...(await latitudeRow(page)) })
      }
      await choose('Mo')
      ctx.check(lats.every(latitudeOk), `Latitude: the side follows the figure as shown, zero unsigned "on the ecliptic", the phrase whole on the figure's line (${lats.map(latitudeSaid).join('; ')})`)
      // The hero names the graha's English only where it differs from the IAST (Rāhu, Ketu: no "Rahu" after it).
      const en = {}
      for (const p of ['Su', 'Ra', 'Ke']) {
        await choose(p)
        en[p] = await ins.locator('.hero .en').evaluateAll((els) => els.map((e) => e.textContent).join(''))
        if (p === 'Ra') {
          await ctx.shot('overview-inspector-ra')
          await audit('Graha focus Ra, IAST')
        }
      }
      ctx.check(en.Su === 'Sun' && en.Ra === '' && en.Ke === '', `the hero's English gloss: Su "${en.Su}", Ra "${en.Ra}", Ke "${en.Ke}" (none where it repeats the name)`)
      // A house of the D9 slot: the sign it falls in, its chart named once under the name, no varga code on its rows.
      await canvas(page).locator('figure.chart[data-chart-id="ov-D9"] polygon.cell-hit[aria-label^="House 1,"]').focus()
      await page.keyboard.press('Enter')
      await ins.locator('.pos-sub', { hasText: 'in D9' }).waitFor({ timeout: 3_000 })
      const rs = await ins.evaluate((el) => ({ sub: el.querySelector('.pos-sub').textContent, dds: [...el.querySelectorAll('dl.kv dd')].map((d) => d.textContent) }))
      ctx.check(rs.sub === 'Bhāva 1 in D9' && !rs.dds.some((t) => /\bD9\b/.test(t)), `Rāśi focus from the D9 slot: "${rs.sub}" under the name; its rows carry no varga code (${rs.dds.join(' | ')})`)
      // The focus header names the body's kind (one rule for both, planetFacts houseFocusKind): Rāśi, not Bhāva.
      const kindD9 = (await ins.locator('.ins-h .v').textContent())?.trim()
      ctx.check(kindD9 === 'Rāśi', `a D9 house: the focus header reads "Focus ${kindD9}" over the Rāśi body`)
      // U3-f item 11, U3-f2 item 11: every other Overview chart lights its own bhāva 1 (display §9.3 own-lagna) for this
      // D9 focus, the Candra lagna's too (QA: its lit Aq was named nowhere); the inspector's Also lit names each cell, the
      // one that chart's pressed cell is, and no chart lights a cell it leaves unnamed. (The stale check read one
      // `dd[data-linked="D1"]` under "Lit in D1": the D1 only.)
      const linked = await page.evaluate(() => {
        const pressed = (id) => [...document.querySelectorAll(`.tab-panel:not([hidden]) figure.chart[data-chart-id="ov-${id}"] polygon.cell-hit[aria-pressed="true"]`)].map((p) => Number(p.getAttribute('data-hit')))
        const figs = [...document.querySelectorAll('.tab-panel:not([hidden]) figure.chart[data-chart-id^="ov-"]')].map((f) => f.getAttribute('data-chart-id').slice(3))
        const items = [...document.querySelectorAll('aside.inspector [data-linked]')].map((x) => ({
          id: x.getAttribute('data-linked'),
          sign: Number(x.getAttribute('data-sign')) + 1,
          bhava: Number(x.getAttribute('data-bhava')),
          text: x.textContent.replace(/\s+/g, ' ').trim(),
          pressed: pressed(x.getAttribute('data-linked')),
        }))
        const dd = document.querySelector('aside.inspector [data-linked]')?.closest('dd')
        return { items, lit: figs.filter((id) => id !== 'D9' && pressed(id).length > 0), key: dd?.previousElementSibling?.textContent.trim() ?? null, text: dd?.textContent.replace(/\s+/g, ' ').trim() ?? null }
      })
      ctx.check(
        linked.key === 'Also lit' &&
          linked.lit.length >= 2 &&
          linked.lit.every((id) => linked.items.some((i) => i.id === id)) &&
          linked.items.every((i) => i.pressed.length === 1 && i.pressed[0] === i.sign && i.bhava === 1) &&
          linked.items.some((i) => i.id === 'D1' && /^D1 bhāva 1 /.test(i.text)) &&
          // the Candra chart named as its slot heading names it (cohesion #23: `Candra Lagna`, it read `Candra lagna`)
          linked.items.some((i) => i.id === 'moon' && /^Candra Lagna bhāva 1 /.test(i.text)),
        `a D9 house focus names every cell the other charts light: “${linked.key}: ${linked.text}” (${linked.items.map((i) => `${i.id} sign ${i.sign}, pressed ${i.pressed.join(', ') || 'none'}`).join('; ')}; charts lit: ${linked.lit.join(', ')})`,
      )
      await audit('Rāśi focus D9 house 1')
      await copyCheck('Rāśi focus D9 house 1', false)
      const heroRsIast = await heroBox(page)
      await ctx.shot('overview-inspector-rasi-d9')
      // Also lit, as drawn in both themes at both widths (U3-f2 item 11)
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          await ctx.shot(`overview-${w}-inspector-rasi-d9-also-lit-${theme.split('-')[1]}`, ins)
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      // A house of the Candra slot: the Rāśi body counted from the Moon, and the header says Rāśi too.
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await canvas(page).locator('figure.chart[data-chart-id="ov-moon"] polygon.cell-hit[aria-label^="House 1,"]').focus()
      await page.keyboard.press('Enter')
      await ins.locator('.pos-sub', { hasText: 'from the Moon' }).waitFor({ timeout: 3_000 })
      const moonH = await ins.evaluate((el) => ({ kind: el.querySelector('.ins-h .v')?.textContent.trim(), sub: el.querySelector('.pos-sub')?.textContent }))
      ctx.check(moonH.kind === 'Rāśi' && moonH.sub === 'Bhāva 1 from the Moon', `a Candra-slot house: "Focus ${moonH.kind}" over "${moonH.sub}"`)
      // Its Sarvāṣṭaka count (the Moon's sign) in the Aṣṭakavarga view's unit: points, never "bindus" (lead review).
      const savMo = await savRow(page)
      ctx.check(savMo.unit === `${engine.sav[engine.bodies.Mo.sign]} points` && savMo.aside === null && savMo.title === 'Sarvāṣṭakavarga points (rekhā) in this sign' && savMo.oneLine && !savMo.bindu, `a Candra-slot house: Sarvāṣṭaka ${savSaid(savMo)}, the engine's ${engine.sav[engine.bodies.Mo.sign]} for the Moon's sign`)
      // A D1 house: the Bhāva focus; and nothing focused: the birth facts and pañcāṅga. (House 1 of D9 lights house 1
      // of D1 too, synchronised, and Enter on a lit cell clears it: clear first.)
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await canvas(page).locator('figure.chart[data-chart-id="ov-D1"] polygon.cell-hit[aria-label^="House 1,"]').focus()
      await page.keyboard.press('Enter')
      await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
      await audit('Bhāva focus 1')
      await copyCheck('Bhāva focus 1')
      const relBh = await relatedChips(page)
      ctx.check(relatedOk(relBh, 2) && relBh.some((c) => c.said.startsWith('▫|Bhāva|')), `Bhāva focus 1, Related: every chip's parts 6 px apart (${relatedSaid(relBh)})`)
      const heroBhIast = await heroBox(page)
      const savBh = await savRow(page)
      const savMean = (Math.floor((engine.sav.reduce((a, x) => a + x, 0) / 12) * 10) / 10).toFixed(1)
      ctx.check(savBh.unit === `${engine.sav[engine.lagna.sign]} points` && savBh.aside === `mean ${savMean}` && savBh.title === 'Sarvāṣṭakavarga points (rekhā) in this sign' && savBh.oneLine && !savBh.bindu, `Bhāva focus 1: Sarvāṣṭaka ${savSaid(savBh)}, the engine's ${engine.sav[engine.lagna.sign]} for the lagna's sign`)
      // The empty token (W15) on a bhāva the engine leaves empty (no body in its sign): its Occupants row shows `—`, says
      // "none", and so does every empty value of the focus. Port-C detail-QA overview-16: this read house 1, which has
      // no empty value in this chart, and checked only where it found one, so it never ran.
      const emptyH = [...Array(12).keys()].map((i) => i + 1).find((h) => !Object.values(engine.bodies).some((b) => b.sign === (engine.lagna.sign + h - 1) % 12))
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await canvas(page).locator(`figure.chart[data-chart-id="ov-D1"] polygon.cell-hit[aria-label^="House ${emptyH},"]`).focus()
      await page.keyboard.press('Enter')
      await ins.locator('.hero .nm .en', { hasText: `house ${emptyH}` }).waitFor({ timeout: 3_000 })
      await page.waitForTimeout(80)
      const none = await ins.evaluate((el) => {
        const occ = [...el.querySelectorAll('dl.kv > dt')].find((dt) => dt.textContent.trim() === 'Occupants')?.nextElementSibling ?? null
        return {
          kind: el.querySelector('.ins-h .v')?.textContent.trim() ?? null,
          house: el.querySelector('.hero .nm .en')?.textContent ?? null,
          occ: occ?.querySelector('.none') ? occ.textContent : null,
          all: [...el.querySelectorAll('.none')].map((e) => ({ shown: e.querySelector('[aria-hidden="true"]')?.textContent ?? null, said: e.querySelector('.visually-hidden')?.textContent ?? null })),
        }
      })
      ctx.check(
        emptyH !== undefined && none.kind === 'Bhāva' && none.house === `house ${emptyH}` && none.occ !== null && none.all.length >= 1 && none.all.every((x) => x.shown === '—' && x.said === 'none'),
        `the empty token: Bhāva ${emptyH ?? '(no empty house)'}, empty in the engine's chart, shows "—" and says "none" in its Occupants row (${none.occ === null ? 'no empty token there' : `“${none.occ}”`}; ${none.all.length} in the focus: ${none.all.map((x) => `“${x.shown}” said “${x.said}”`).join(', ')}; focus ${none.kind}, ${none.house})`,
      )
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await audit('no focus (birth facts, pañcāṅga), IAST')
      await copyCheck('no focus (birth facts, pañcāṅga), IAST')
      const dg = await dotGaps(page)
      ctx.check(dg.length >= 4 && Math.max(...dg.map((x) => x.gap)) - Math.min(...dg.map((x) => x.gap)) <= 0.5, `no focus, IAST: one word space before every · (${dg.length} separators, ${gapsSaid(dg)} px)`)
      // The compact tier: the same lists in a narrower inspector column.
      await setWindow(ctx, 1280, 900)
      await audit('no focus at 1280')
      await copyCheck('no focus at 1280')
      // the birth pañcāṅga at the compact tier, as drawn in both themes
      const ls1280 = await linesAudit(page)
      const lf1280 = linesFaults(ls1280)
      const sts1280 = await statusAudit(page)
      ctx.check(sts1280.length === 3 && sts1280.every((x) => x.oneLine && x.ownLine), `no focus at 1280: each birth-time status is one line of its own (${sts1280.map((x) => `${x.varga} “${x.text}”${x.oneLine ? '' : ' broken'}${x.ownLine ? '' : ' beside the edges'}`).join('; ')})`)
      ctx.check(ls1280.length >= 2 && lf1280.length === 0, `no focus at 1280: ${ls1280.length} one-per-line items, none ending in a drawn ·, each wrapped one hanging 1em (${ls1280.map((l) => `${l.lines} line${l.lines === 1 ? '' : 's'}${l.hang !== null ? ` ${l.hang} px in` : ''}`).join(', ')})${lf1280.length ? `; ${lf1280.join(' | ')}` : ''}`)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-1280-inspector-none-${theme.split('-')[1]}`)
        await shotSections(ctx, ins, `overview-1280-inspector-none-${theme.split('-')[1]}`, NO_FOCUS_SECS)
      }
      await ctx.setTheme('parchment-light')
      await choose('Mo')
      await audit('Graha focus Mo at 1280')
      await copyCheck('Graha focus Mo at 1280')
      await setWindow(ctx, 1440, 900)

      // Devanagari: kv keys and values on one baseline at the Latin rows' 21 px pitch; the Kāraka cells uncut; the
      // legend's lagna-lord rule under the ु; the Moon's ring holds two figures.
      await ctx.setMode('hi')
      await page.evaluate(() => document.fonts.ready)
      await choose('Mo')
      // The nakṣatra in Devanagari in all three places (QA: the heading and the seed kept the IAST `Dhaniṣṭhā`), and the
      // heading and the seed line keep their heights.
      const nkHi = await nakNames(page)
      ctx.check(nakNamesOk(nkHi, DEVA), `Devanagari, Graha focus Mo: one spelling of the nakṣatra in the inspector: ${nakNamesSaid(nkHi)}`)
      // The quarter as a value in the Pañcāṅga's word and script (U3 QA: the Pañcāṅga and Home Today write `पाद 1`, the
      // inspector wrote `pāda 4`): the result and the ruler's labels in Devanagari, tagged sa-Deva, the equation line at
      // its Latin height and every label inside its quarter, clear of the markers as drawn; the question line stays the
      // UI's IAST prose (U3.md §3 Why).
      const pwHi = await paadaWords(page)
      ctx.check(
        /; each pāda is 3°20′$/.test(pwHi.step ?? '') && /^पाद [1-4१-४]$/.test(pwHi.res ?? '') && pwHi.resLang === DEVA && pwHi.eqH === pw.eqH && /^पाद [1१] \| पाद [2२] \| पाद [3३] \| पाद [4४]$/.test(pwHi.ruler.join(' | ')) && pwHi.rulerLang === DEVA && pwHi.rulerFit && !pwHi.pada,
        `Devanagari, Graha focus Mo: the quarter's value in the Pañcāṅga's word: result “${pwHi.res}” (${pwHi.resLang}; equation line ${pwHi.eqH} px, ${pw.eqH} in IAST), ruler ${pwHi.ruler.join(' | ')} (${pwHi.rulerLang}; clear of the markers: ${pwHi.rulerClear}); question line “${pwHi.step}”`,
      )
      const relHi = await relatedChips(page)
      ctx.check(relatedOk(relHi, 5), `Devanagari, Graha focus Mo, Related: every chip's parts 6 px apart (${relatedSaid(relHi)})`)
      // The hero's rows keep their boxes in Devanagari (U3 q3: `कुं` at base.css's 1.5 set the figures 3.5 px low and the
      // subline and the kv body 6 px), at both tiers.
      const heroHi = await heroBox(page)
      ctx.check(heroSame(heroIast, heroHi) && /[\u0900-\u097f]/.test(heroHi?.text ?? ''), `Devanagari, Graha focus Mo: the hero's rows keep IAST's box (${heroSaid(heroIast)} | ${heroSaid(heroHi)})`)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-detail-devanagari-hero-${theme.split('-')[1]}`, ins.locator('.ins-sec').first())
      }
      await ctx.setTheme('parchment-light')
      // The Why section in view, as drawn in both themes (the heading and the seed line in Devanagari).
      await ins.locator('.why').first().evaluate((el) => el.closest('.ins-sec').scrollIntoView({ block: 'start' }))
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-detail-devanagari-why-${theme.split('-')[1]}`, ins)
      }
      await ctx.setTheme('parchment-light')
      await ins.locator('.ins-body').evaluate((el) => (el.scrollTop = 0))
      // The chart header's Place row stays put when the Born row's vāra is written in Devanagari (QA: 4 CSS px lower).
      const hdHi = await headerRows(page)
      ctx.check(
        !!hdIast && !!hdHi && hdHi.born === hdIast.born && hdHi.place === hdIast.place,
        `the chart header's Place row does not move in Devanagari: Born row ${hdIast?.born} px with “${hdIast?.vara}”, ${hdHi?.born} px with “${hdHi?.vara}”; Place at ${hdIast?.place} / ${hdHi?.place} px (ChartHeader and shell.css are U1b's: Request)`,
      )
      const bh = await baselines(page)
      const kvOff = bh.kv.filter((r) => Math.abs(r.d) > 0.01)
      const pitch = bh.pitch.filter((r) => r.one)
      ctx.check(bh.kv.length >= 8 && kvOff.length === 0, `Devanagari, Graha focus Mo: every kv key on its value's baseline${kvOff.length ? ` (off: ${kvOff.map((r) => `${r.k} ${r.d}`).join(', ')})` : ''}`)
      ctx.check(pitch.length >= 6 && pitch.every((r) => r.p === 21), `Devanagari kv rows keep the 21 px pitch (${pitch.map((r) => `${r.k} ${r.p}`).join(', ')})`)
      const rowsHi = bh.rows.filter((r) => r.off.length)
      ctx.check(bh.rows.length === 10 && rowsHi.length === 0, `Devanagari Grahas rows: every text, Devanagari and Latin (figures, codes), on the Longitude figure's baseline (${bh.rows.reduce((a, r) => a + r.n, 0)} texts)${rowsHi.length ? `; off: ${rowsHi.map((r) => `${r.p}: ${r.off.join(', ')}`).join('; ')}` : ''}`)
      await audit('Graha focus Mo, Devanagari')
      await copyCheck('Graha focus Mo, Devanagari')
      const kar = await canvas(page)
        .locator('table.planets')
        .evaluate((t) => {
          const i = [...t.querySelectorAll('thead th')].findIndex((th) => th.textContent.trim() === 'Kāraka')
          // a cell holding the shared empty token (ui.tsx `None`: `—` with a visually hidden "none", W15) has no kāraka;
          // read by its markup, as the W15 check reads it (the table drew a local copy with a `.none` class, now gone)
          const empty = (td) => [...td.querySelectorAll('[aria-hidden="true"]')].some((x) => x.textContent === '—' && x.nextElementSibling?.matches('.visually-hidden') && x.nextElementSibling.textContent === 'none')
          return [...t.querySelectorAll('tbody tr')].map((tr) => tr.children[i]).filter((td) => td && td.textContent.trim() && !empty(td)).map((td) => ({ t: td.textContent.trim(), lang: td.querySelector('[lang]')?.getAttribute('lang') ?? '', cut: td.scrollWidth > td.clientWidth, title: td.querySelector('[title]')?.title ?? '' }))
        })
      ctx.check(kar.length >= 7 && kar.every((k) => k.lang === DEVA && !k.cut && / \((AK|AmK|BK|MK|PiK|PK|GK|DK|MK\/PK)\)$/.test(k.title)), `Devanagari Kāraka cells: ${kar.map((k) => `${k.t}${k.cut ? ' (cut)' : ''}`).join(' ')}, each lang="${DEVA}", uncut, its code in the title`)
      const ikar = await ins.locator('dl.kv dt', { hasText: 'Kāraka' }).evaluate((dt, deva) => ({ t: dt.nextElementSibling.textContent, hi: !!dt.nextElementSibling.querySelector(`[lang="${deva}"]`) }), DEVA).catch(() => null)
      if (ikar) ctx.check(ikar.hi && !/\b(AK|AmK|BK|MK|PiK|PK|GK|DK)\b/.test(ikar.t), `the inspector's Kāraka in Devanagari ("${ikar.t}"), its code in the title`)
      await ctx.shot('overview-detail-devanagari-mo')
      // The Bhāva and Rāśi heroes in Devanagari against their IAST boxes: the sign and its abbreviation in the position
      // row, `कर्क` in the Bhāva's subline, the Rāśi's name in the name row.
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await canvas(page).locator('figure.chart[data-chart-id="ov-D1"] polygon.cell-hit[aria-label^="House 1,"]').focus()
      await page.keyboard.press('Enter')
      await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
      const heroBhHi = await heroBox(page)
      ctx.check(heroSame(heroBhIast, heroBhHi) && /[\u0900-\u097f]/.test(heroBhHi?.text ?? ''), `Devanagari, Bhāva focus 1: the hero's rows keep IAST's box (${heroSaid(heroBhIast)} | ${heroSaid(heroBhHi)})`)
      const savBhHi = await savRow(page)
      ctx.check(savBhHi.unit === `${engine.sav[engine.lagna.sign]} points` && savBhHi.oneLine && !savBhHi.bindu, `Devanagari, Bhāva focus 1: Sarvāṣṭaka ${savSaid(savBhHi)}`)
      await ctx.shot('overview-detail-devanagari-bhava', ins)
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await canvas(page).locator('figure.chart[data-chart-id="ov-D9"] polygon.cell-hit[aria-label^="House 1,"]').focus()
      await page.keyboard.press('Enter')
      await ins.locator('.pos-sub', { hasText: 'in D9' }).waitFor({ timeout: 3_000 })
      const heroRsHi = await heroBox(page)
      ctx.check(heroSame(heroRsIast, heroRsHi) && /[\u0900-\u097f]/.test(heroRsHi?.text ?? ''), `Devanagari, Rāśi focus D9 house 1: the hero's rows keep IAST's box (${heroSaid(heroRsIast)} | ${heroSaid(heroRsHi)})`)
      await ctx.shot('overview-detail-devanagari-rasi', ins.locator('.ins-sec').first())
      // A sign is written once where its Devanagari abbreviation is the whole name (कर्क, कन्या), in the inspector as in
      // the Grahas table's Rāśi and D9 cells (U3 q2: the D9 row read `कन्या कन्या` for the Lagna and `कर्क कर्क` for the
      // Sun, the Bhāva hero `कर्क कर्क` for the 5th and `कन्या कन्या` for the 7th). Every graha's focus, every D1 bhāva's
      // and every D9 house's Rāśi focus: no hero line and no kv row holds one sign word twice; the whole-name signs are
      // met in the Bhāva heroes (the twelve bhāvas hold every sign) and in the D9 rows of the grahas the engine puts in
      // them (this chart: the Sun in कर्क, the Lagna in कन्या).
      const signRead = { lines: 0, twice: [], whole: [] }
      const readSigns = async (what) => {
        const r = await signLines(page)
        signRead.lines += r.lines
        signRead.twice.push(...r.twice.map((t) => `${what} ${t}`))
        signRead.whole.push(...r.whole.map((t) => `${what} ${t}`))
      }
      const focusHouse = async (slot, h) => {
        await ins.getByRole('button', { name: /^Clear/ }).click()
        await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
        await canvas(page).locator(`figure.chart[data-chart-id="${slot}"] polygon.cell-hit[aria-label^="House ${h},"]`).focus()
        await page.keyboard.press('Enter')
        if (slot === 'ov-D1') await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
        else await ins.locator('.pos-sub', { hasText: 'in D9' }).waitFor({ timeout: 3_000 })
      }
      const SIGN_POINTS = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
      const d9Rows = {}
      for (const p of SIGN_POINTS) {
        await choose(p)
        await canvas(page).locator(`button.row-btn[data-graha="${p}"][aria-pressed="true"]`).waitFor({ timeout: 3_000 })
        await readSigns(`Graha ${p}`)
        d9Rows[p] = await d9Row(page)
      }
      // The D9 row's Sanskrit terms follow the label mode, as its sign and dignity do (U3-f3: the row read
      // `कर्क · अधिमित्र · puṣkara navāṃśa`, IAST after Devanagari in one value): वर्गोत्तम and पुष्कर नवांश, lang
      // sa-Deva, each exactly where the engine has the fact; no Devanagari D9 row holds a Latin letter.
      const d9Facts = await page.evaluate(async () => {
        const api = window.jyotish
        const s = await api.getSettings()
        const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
        const place = places.value.find((p) => p.name === 'Chennai')
        const r = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings: s.value.calc })
        if (!r.ok) throw new Error(r.error.message)
        return { vargottama: r.value.vargas.vargottama.D9 ?? {}, pushkara: r.value.points?.pushkara ?? {} }
      })
      const d9Bad = []
      const d9Met = { vargottama: [], pushkara: [] }
      for (const p of SIGN_POINTS) {
        const r = d9Rows[p]
        if (!r) {
          d9Bad.push(`${p}: no D9 row`)
          continue
        }
        if (/[A-Za-zÀ-ɏḀ-ỿ]/.test(r.text)) d9Bad.push(`${p} Latin: “${r.text}”`)
        const want = ['vargottama', 'pushkara'].filter((k) => d9Facts[k][p] === true)
        if (r.terms.map((x) => x.term).join() !== want.join()) d9Bad.push(`${p} terms ${r.terms.map((x) => x.term).join('+') || 'none'}, the engine's ${want.join('+') || 'none'}`)
        for (const x of r.terms) {
          if (x.t !== D9_TERM_HI[x.term] || x.lang !== DEVA) d9Bad.push(`${p} ${x.term}: “${x.t}” lang="${x.lang}"`)
          else d9Met[x.term].push(p)
        }
      }
      ctx.check(
        d9Bad.length === 0 && d9Met.vargottama.length > 0 && d9Met.pushkara.length > 0 && d9Rows.Su?.text === 'कर्क · अधिमित्र · पुष्कर नवांश' && d9Rows.As?.text === 'कन्या · पुष्कर नवांश',
        `Devanagari D9 rows: the terms in Devanagari (lang="${DEVA}"), each where the engine has it (वर्गोत्तम ${d9Met.vargottama.join(' ') || 'none'}; पुष्कर नवांश ${d9Met.pushkara.join(' ') || 'none'}), no Latin letter: Su “${d9Rows.Su?.text}”, As “${d9Rows.As?.text}”, Me “${d9Rows.Me?.text}”${d9Bad.length ? `; ${d9Bad.join(' | ')}` : ''}`,
      )
      for (let h = 1; h <= 12; h++) {
        await focusHouse('ov-D1', h)
        await readSigns(`Bhāva ${h}`)
      }
      for (let h = 1; h <= 12; h++) {
        await focusHouse('ov-D9', h)
        await readSigns(`D9 house ${h}`)
      }
      const d9Whole = SIGN_POINTS.filter((p) => SIGN_HI_WHOLE.includes(SIGN_HI[engine.vargas.charts.D9.positions[p].sign]))
      const metD9 = d9Whole.filter((p) => signRead.whole.some((t) => t.startsWith(`Graha ${p} D9: `)))
      const metBhava = SIGN_HI_WHOLE.filter((w) => signRead.whole.some((t) => /^Bhāva \d+ hero pos: /.test(t) && t.endsWith(`“${w}”`)))
      ctx.check(
        signRead.lines >= 200 && signRead.twice.length === 0 && d9Whole.length > 0 && metD9.length === d9Whole.length && metBhava.length === SIGN_HI_WHOLE.length,
        `Devanagari inspector: a sign whose abbreviation is the whole name is written once, as the Grahas table writes it (${signRead.lines} lines of 10 Graha, 12 Bhāva and 12 Rāśi focuses; D9 rows ${metD9.map((p) => signRead.whole.find((t) => t.startsWith(`Graha ${p} D9: `))).join(', ') || 'none'} of the engine's ${d9Whole.join(', ') || 'none'}; Bhāva heroes ${signRead.whole.filter((t) => /^Bhāva \d+ hero pos: /.test(t)).join(', ') || 'none'})${signRead.twice.length ? `; twice: ${signRead.twice.join(' | ')}` : ''}`,
      )
      // drawn: the Sun's D9 row and the 5th bhāva's hero, both themes
      await choose('Su')
      await canvas(page).locator('button.row-btn[data-graha="Su"][aria-pressed="true"]').waitFor({ timeout: 3_000 })
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-detail-devanagari-su-d9-${theme.split('-')[1]}`, ins)
      }
      await focusHouse('ov-D1', 5)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-detail-devanagari-bhava5-${theme.split('-')[1]}`, ins.locator('.ins-sec').first())
      }
      await ctx.setTheme('parchment-light')
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await audit('no focus (pañcāṅga), Devanagari')
      await copyCheck('no focus (pañcāṅga), Devanagari')
      const dgh = await dotGaps(page)
      ctx.check(dgh.length >= 4 && Math.max(...dgh.map((x) => x.gap)) - Math.min(...dgh.map((x) => x.gap)) <= 0.5, `no focus, Devanagari: one word space before every · (${dgh.length} separators, ${gapsSaid(dgh)} px)`)
      // One Devanagari rule for the whole app (U3.md §4; the cross-screen cohesion review found English and Hindi
      // connectives side by side on one screen): the label mode changes the script of names and Sanskrit terms, never
      // an English word. So the birth pañcāṅga's asides keep `lord`, `until`, `north`, `true`, `from` as the Graha
      // inspector, the period inspector and the time bar do (round 2 required Hindi connectives here alone), and the
      // ayanāṃśa keeps the name the header chip and the status bar write (`Lahiri`).
      const ay = await ins.locator('dl.panchanga-dl dt', { hasText: 'Ayanāṃśa' }).evaluate((dt) => {
        const dd = dt.nextElementSibling.cloneNode(true)
        dd.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
        return { text: dd.textContent }
      })
      ctx.check(/^Lahiri /.test(ay.text) && !/[\u0900-\u097f]/.test(ay.text), `Devanagari Ayanāṃśa row: "${ay.text}" (the name as the header chip writes it)`)
      const pl = await ins.locator('dl.panchanga-dl').evaluate((dl) => [...dl.querySelectorAll('dd .t3')].map((e) => e.textContent).join(' | '))
      const hindiWord = /स्वामी|(^|[\s|])(तक|से)([\s|]|$)|लौकिक|उत्तरी|दक्षिणी|स्पष्ट|मध्यम|फिर|समाप्त|सूर्योदय/
      ctx.check(!hindiWord.test(pl) && /\blord\b/.test(pl) && /\buntil\b/.test(pl), `Devanagari pañcāṅga asides keep the English words, Hindi only in names (${pl})`)
      // the birth pañcāṅga itself (U3-f2 item 12: the viewport shot showed the Birth block above it)
      const pq = ins.locator('[data-sec="panchanga"]')
      await pq.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot('overview-detail-devanagari-panchanga', pq)
      await setWindow(ctx, 1280, 900)
      await pq.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await ctx.shot('overview-1280-devanagari-panchanga', pq)
      await ins.evaluate((el) => el.querySelectorAll('*').forEach((x) => x.scrollTop > 0 && x.scrollTo(0, 0)))
      checkD9OnceAligned(ctx, 'Devanagari table at 1280', await checkSignTracks(ctx, 'Devanagari at 1280 (the compact widths)'))
      // The compact tier's hero in Devanagari: the same box as at 1440.
      await choose('Mo')
      const heroHi1280 = await heroBox(page)
      ctx.check(heroSame(heroHi, heroHi1280), `Devanagari at 1280, Graha focus Mo: the hero's rows keep their box (${heroSaid(heroHi1280)})`)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-1280-devanagari-hero-${theme.split('-')[1]}`, ins.locator('.ins-sec').first())
      }
      await ctx.setTheme('parchment-light')
      // The compact tier's Related and Why in Devanagari: the chips' one gap, the quarter's word in the result and the
      // ruler, the equation line's height and the labels clear of the markers, as at 1440; drawn in both themes.
      const pwHi1280 = await paadaWords(page)
      ctx.check(
        pwHi1280.res === pwHi.res && pwHi1280.resLang === DEVA && pwHi1280.eqH === pwHi.eqH && pwHi1280.ruler.join(' | ') === pwHi.ruler.join(' | ') && pwHi1280.rulerLang === DEVA && pwHi1280.rulerFit,
        `Devanagari at 1280, Graha focus Mo: result “${pwHi1280.res}” (${pwHi1280.resLang}; equation line ${pwHi1280.eqH} px), ruler ${pwHi1280.ruler.join(' | ')} (${pwHi1280.rulerLang}; clear of the markers: ${pwHi1280.rulerClear})`,
      )
      const relHi1280 = await relatedChips(page)
      ctx.check(relatedOk(relHi1280, 5), `Devanagari at 1280, Graha focus Mo, Related: every chip's parts 6 px apart (${relatedSaid(relHi1280)})`)
      await ins.locator('.why').first().evaluate((el) => el.closest('.ins-sec').scrollIntoView({ block: 'end' }))
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-1280-devanagari-why-${theme.split('-')[1]}`, ins)
      }
      await ctx.setTheme('parchment-light')
      await ins.locator('.ins-body').evaluate((el) => (el.scrollTop = 0))
      // The compact tier's whole-name signs, drawn in both themes: the Lagna's D9 row (कन्या) and the 7th bhāva's hero.
      await choose('As')
      await canvas(page).locator('button.row-btn[data-graha="As"][aria-pressed="true"]').waitFor({ timeout: 3_000 })
      const as1280 = await signLines(page)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-1280-devanagari-as-d9-${theme.split('-')[1]}`, ins)
      }
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await canvas(page).locator('figure.chart[data-chart-id="ov-D1"] polygon.cell-hit[aria-label^="House 7,"]').focus()
      await page.keyboard.press('Enter')
      await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
      const bh7At1280 = await signLines(page)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-1280-devanagari-bhava7-${theme.split('-')[1]}`, ins.locator('.ins-sec').first())
      }
      await ctx.setTheme('parchment-light')
      ctx.check(as1280.twice.length === 0 && bh7At1280.twice.length === 0, `Devanagari at 1280: the Lagna's focus and the 7th bhāva's write no sign twice (${[...as1280.whole, ...bh7At1280.whole].join(', ') || 'no whole-name sign'})${[...as1280.twice, ...bh7At1280.twice].length ? `; twice: ${[...as1280.twice, ...bh7At1280.twice].join(' | ')}` : ''}`)
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      await setWindow(ctx, 1440, 900)
      // the legend, drawn
      const lg = await canvas(page)
        .locator('.chart-legend')
        .evaluate((el) => {
          const svgs = [...el.querySelectorAll('.lk svg')]
          const ll = svgs.find((s) => s.querySelector('.lg-ll'))
          const ring = svgs.find((s) => s.querySelector('.lg-ring'))
          const b = ll.getBoundingClientRect()
          const num = ring.querySelector('.lg-num')
          const was = num.textContent
          const fits = ['12', '११', '१२'].map((t) => {
            num.textContent = t
            return Math.round(num.getBBox().width * 10) / 10
          })
          num.textContent = was
          // the charts' ring rule (chartScene): r = 0.92 × the numeral's drawn size
          const size = parseFloat(getComputedStyle(num).fontSize)
          return { x: b.left, y: b.top, w: b.width, h: b.height, lord: ll.querySelector('text').textContent, r: Number(ring.querySelector('circle').getAttribute('r')), box: Number(ring.getAttribute('width')), size, fits }
        })
      const shoot = async (lineShown) => {
        await canvas(page)
          .locator('.chart-legend .lg-ll')
          .evaluate((l, v) => (l.style.visibility = v ? '' : 'hidden'), lineShown)
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
        return capture(ctx, { x: Math.floor(lg.x), y: Math.floor(lg.y), width: Math.ceil(lg.w) + 2, height: Math.ceil(lg.h) + 4 })
      }
      const bare = await shoot(false)
      const drawn = await shoot(true)
      const bg = bare.px(bare.w - 1, 0)
      const glyph = []
      const line = []
      for (let y = 0; y < bare.h; y++) {
        let g = false
        let l = false
        for (let x = 0; x < bare.w; x++) {
          if (dist(bare.px(x, y), bg) > 24) g = true
          if (dist(bare.px(x, y), drawn.px(x, y)) > 24) l = true
        }
        if (g) glyph.push(y)
        if (l) line.push(y)
      }
      const gap = glyph.length && line.length ? line[0] - glyph[glyph.length - 1] - 1 : null
      console.log(`    legend lagna lord ${lg.lord}: glyph ink device rows ${glyph[0]}–${glyph[glyph.length - 1]}, rule rows ${line[0]}–${line[line.length - 1]} (gap ${gap} device px); ring r ${lg.r} in a ${lg.box} px box, numerals ${lg.fits.join('/')} px wide`)
      ctx.check(gap !== null && gap >= 1, `the legend's lagna-lord rule clears the ${lg.lord}'s vowel sign (${gap} device px between its ink and the rule)`)
      // U2's ChartLegend since W2A (the Overview's own legend, its 7.8 ring for 8.5 px figures in a 17 px box, is gone):
      // the requirement is the charts' rule, r = 0.92 × the numeral's drawn size, in a box that holds the ring's stroke
      const ringR = Math.round(0.92 * lg.size * 100) / 100
      ctx.check(Math.abs(lg.r - ringR) <= 0.01 && lg.box >= 2 * lg.r + 1 && lg.fits.every((w) => w / 2 + 1 <= lg.r - 0.5), `the legend's Moon ring (r ${lg.r}; the charts' 0.92 × the ${lg.size} px figure = ${ringR}; ${lg.box} px box) holds two figures with room (${lg.fits.join('/')} px)`)
      await ctx.shot('overview-detail-devanagari-legend', page.locator('.tab-panel:not([hidden]) .view-overview .chart-legend'))
    } finally {
      await ctx.setMode('IAST')
    }
  })

  for (const [w, h] of [
    [1440, 900],
    [1280, 900],
  ]) {
    await ctx.step(`Overview: references at ${w} × ${h}, Mo focused, light and dark`, async () => {
      await setWindow(ctx, w, h)
      await setInspector(page, true)
      const pressed = await canvas(page).locator('button.row-btn[data-graha="Mo"]').getAttribute('aria-pressed')
      if (pressed !== 'true') await canvas(page).locator('button.row-btn[data-graha="Mo"]').click()
      await page.locator('aside.inspector .ins-h .v', { hasText: 'Graha' }).waitFor()
      await page.locator('.workspace').evaluate((el) => (el.scrollTop = 0))
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ctx.shot(`overview-${w}-${theme.split('-')[1]}-mo`)
        // The rules as the window draws them: the node divider over Rāhu in line-strong, a row rule in line-faint, the
        // header's rule 1 px centred on the header's bottom edge (DESIGN §5 Planet table).
        const t = await tableRules(ctx)
        const say = (r) => `${r.colour} (${r.near}${r.off ? ` ±${r.off}` : ''}, ${r.rows} device rows, centre ${r.centre} px)`
        console.log(`    ${w} ${theme}: tokens ${Object.entries(t.tokens).map(([k, v]) => `${k} ${v}`).join(', ')}; rule ${say(t.rule)}, divider ${say(t.divider)}, header ${say(t.head)}`)
        ctx.check(t.dividerIsRa && t.divider.near === 'line-strong' && t.divider.off <= 3 && t.divider.rows === t.divider.sf, `${w} ${theme}: the node divider over Rāhu is drawn in line-strong ${t.tokens['line-strong']}: ${say(t.divider)}`)
        ctx.check(t.rule.near === 'line-faint' && t.rule.off <= 3 && t.rule.rows === t.rule.sf, `${w} ${theme}: a row rule (Ve | Sa) in line-faint ${t.tokens['line-faint']}: ${say(t.rule)}`)
        ctx.check(t.head.near === 'line' && t.head.off <= 3 && t.head.rows === t.head.sf && t.head.centre === 0, `${w} ${theme}: the header's rule in line ${t.tokens.line}, 1 px centred on the header's edge: ${say(t.head)}`)
      }
      const m = await page.evaluate(() => {
        const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
        const figs = [...c.querySelectorAll('.slots figure.chart')]
        const key = c.querySelector('.chart-legend .lk[data-key="deg"]')
        return {
          s: figs.map((f) => `${f.getAttribute('data-s')}${f.getAttribute('data-sc')}`),
          slot: Math.round((c.querySelector('.slot')?.getBoundingClientRect().width ?? 0) * 10) / 10,
          deg: c.getAttribute('data-deg'),
          // ChartLegend keys the degrees only where a slot draws them (absent otherwise, never hidden by a style)
          key: key && getComputedStyle(key).display !== 'none' ? 'shown' : 'absent',
          mot: getComputedStyle(c.querySelector('table.planets thead th.mot') ?? c).display,
          // the table panel's bottom edge against the canvas padding (DESIGN §3: level with the inspector's)
          gap: (() => {
            const ws = document.querySelector('.workspace')
            const wb = ws.getBoundingClientRect().top + ws.clientTop + ws.clientHeight - parseFloat(getComputedStyle(ws).paddingBottom)
            return Math.round((wb - c.querySelector('.lower').getBoundingClientRect().bottom) * 10) / 10
          })(),
          scroll: document.querySelector('.workspace').scrollHeight - document.querySelector('.workspace').clientHeight,
        }
      })
      console.log(`    slot ${m.slot} px, chart edges ${m.s.join(' ')}, canvas data-deg ${m.deg} (degrees key ${m.key}), Motion / day ${m.mot}, table panel ends ${m.gap} px above the canvas padding, overflow ${m.scroll} px`)
      ctx.check(m.scroll <= 0 && Math.abs(m.gap) <= 0.5, `at ${w} × ${h} the table panel meets the canvas padding (${m.gap} px) and nothing scrolls (${m.scroll} px)`)
      const want = w >= 1440 ? '324M' : '270S'
      ctx.check(m.s.every((x) => x === want), `every slot chart is ${want} at ${w} (DESIGN §4.1): ${m.s.join(' ')}`)
      ctx.check((m.deg === '1') === (m.key === 'shown'), `the legend's degrees key follows the slot charts (data-deg ${m.deg}, key ${m.key})`)
      // The legend's marker sample is the D1 token the charts draw, set as they set it (D26, U2 layout): the same run
      // (`MaR`, R before C), the same marker size and tracking, the same lead after the abbreviation, and the same
      // placement: a superscript from M up (its rise the same share of the abbreviation's size), in S and XS a suffix
      // raised to the cap line (with the legend's 11 px abbreviation the S chart's own rise).
      const mk = await page.evaluate(() => {
        const c = document.querySelector('.tab-panel:not([hidden]) .view-overview.ov-canvas')
        const lm = c.querySelector('.chart-legend .lg-mk')
        if (!lm) return null
        const lab = lm.parentElement.querySelector('.lg-ab')
        const fig = c.querySelector('.slots figure.chart[data-chart-id="ov-D1"]')
        const tok = [...fig.querySelectorAll('g.lbl')].find((g) => g.querySelector('text.tk')?.textContent === lab.textContent && g.querySelector('text.mk'))
        if (!tok) return { missing: lab.textContent }
        const ctk = tok.querySelector('text.tk')
        const cmk = tok.querySelector('text.mk')
        const px = (el) => parseFloat(getComputedStyle(el).fontSize)
        const n = (el, a) => Number(el.getAttribute(a))
        const r2 = (v) => Math.round(v * 100) / 100
        return {
          sc: fig.getAttribute('data-sc'),
          dpr: Number(fig.getAttribute('data-dpr')),
          legend: { run: lab.textContent + lm.textContent, ab: px(lab), size: px(lm), ls: getComputedStyle(lm).letterSpacing, lead: r2(n(lm, 'x') - lab.getComputedTextLength()), rise: r2(n(lab, 'y') - n(lm, 'y')) },
          chart: { run: ctk.textContent + cmk.textContent, ab: px(ctk), size: px(cmk), ls: getComputedStyle(cmk).letterSpacing, lead: r2(n(cmk, 'x') - n(ctk, 'x') - ctk.getComputedTextLength()), rise: r2(n(ctk, 'y') - n(cmk, 'y')) },
        }
      })
      if (mk?.missing) ctx.check(false, `at ${w} the legend's marker sample ${mk.missing} is a D1 token the chart draws with a marker`)
      else if (mk) {
        const kind = (m) => (m.rise <= 0.01 ? 'on the baseline' : m.rise / m.ab > 0.3 ? 'a superscript' : 'raised to the cap line')
        const snap = 0.5 / mk.dpr
        const sameRise = mk.legend.ab === mk.chart.ab ? Math.abs(mk.legend.rise - mk.chart.rise) <= 0.01 : Math.abs(mk.legend.rise / mk.legend.ab - mk.chart.rise / mk.chart.ab) <= snap / mk.legend.ab + snap / mk.chart.ab + 0.001
        const want = mk.sc === 'S' || mk.sc === 'XS' ? 'raised to the cap line' : 'a superscript'
        const say = (m) => `${m.run}: ${m.size}px, tracking ${m.ls}, lead ${m.lead}, ${kind(m)} (${m.rise} px over a ${m.ab}px abbreviation)`
        ctx.check(
          mk.legend.run === mk.chart.run && mk.legend.size === mk.chart.size && mk.legend.ls === mk.chart.ls && Math.abs(mk.legend.lead - mk.chart.lead) <= 0.05 && kind(mk.legend) === want && kind(mk.chart) === want && sameRise,
          `at ${w} (${mk.sc}) the legend's marker sample is the chart's token set as the chart sets it: legend ${say(mk.legend)}; chart ${say(mk.chart)}`,
        )
      } else console.log('    note: no marker sample (no graha carries a marker in D1)')
      ctx.check(w >= 1440 ? m.mot !== 'none' : m.mot === 'none', `Motion / day ${w >= 1440 ? 'shown' : 'dropped'} at ${w}`)
      // The Bhāva column holds the widest chalit pair any chart can show (`11 → 12`, Latin and Devanagari figures).
      const ch = await widestChalit(page)
      if (ch) {
        const over = ch.out.filter((o) => o.cut || o.w > ch.box + 0.5)
        console.log(`    Bhāva cell ${ch.cell} px, content box ${ch.box} px: ${ch.out.map((o) => `${o.text} ${o.w}`).join(', ')}`)
        ctx.check(over.length === 0, `at ${w} the Bhāva column holds every two-digit chalit pair uncut (widest ${Math.max(...ch.out.map((o) => o.w))} px in ${ch.box})${over.length ? `; cut: ${over.map((o) => o.text).join(', ')}` : ''}`)
      } else console.log('    note: this chart has no chalit pair to measure')
      await ctx.verifyNoOverflow(`overview ${w}`)
      await ctx.verifyNoClipping(`overview ${w}`)
      await ctx.verifyHitTargets(`overview ${w}`)
      await ctx.verifyNoDevStrings(`overview ${w}`)
      // The Moon's derivation (its ≈ is drawn, not a glyph the bundled faces lack) and the rest of the focused inspector.
      await ctx.verifyFonts(`overview ${w} Mo focused`)
      await ctx.verifyTabularNums(`overview ${w}`)
      await ctx.verifyTypeAudit(`overview ${w}`)
    })
  }

  await ctx.step('Overview: a chart whose birth time is unknown', async () => {
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(UT_SHEET).waitFor()
    const clearForm = page.locator(UT_SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clearForm.count()) await clearForm.click()
    await page.locator('#bf-name').fill(UT_NAME)
    // the day after the e2e chart's: the day before amāvasyā, so the Moon is combust at the working noon and not at the
    // day's start, and the table draws a State tag the birth time decides (U3-f2 item 7: on 15 March every shown tag
    // was certain, so the varying tag's grey and dotted code were never drawn)
    await page.locator('#bf-date').fill('16 mar 1980')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    await page.locator(UT_SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: UT_NAME }).waitFor()
    try {
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
      const insClear = page.locator('aside.inspector .ins-clear')
      if (await insClear.count()) await insClear.click()
      await page.evaluate(() => document.fonts.ready)
      // The oracle is the engine: the same chart computed again through the API, its `indeterminate` keys (UT-7) and
      // its day's alternatives (UT-5).
      const eng = await utOverviewEngine(page, UT_NAME)
      const k = new Set(eng.keys)
      ctx.check(eng.timeKnown === false && eng.keys.length > 0 && eng.sensitivity === null, `the saved chart's time is unknown, the engine lists ${eng.keys.length} indeterminate facts and no sensitivity`)

      // The banner names the working moment (the TIME_UNKNOWN warning, D22 tier `warning`).
      const banner = await page
        .locator('.wbanner')
        .first()
        .evaluate((b) => b.textContent.replace(/\s+/g, ' ').trim())
        .catch(() => '')
      ctx.check(/Birth time unknown/.test(banner) && /working assumption/.test(banner), `the banner says the birth time is unknown and the chart is a working assumption (${banner.slice(0, 140)})`)
      // Under the unknown-time banner, at both tiers' short windows: no workspace scrollbar (owners S2 request).
      for (const [w, h] of [
        [1280, 800],
        [1440, 900],
      ]) {
        await setWindow(ctx, w, h)
        await page.evaluate(() => document.fonts.ready)
        const f = await wsFit(page)
        ctx.check(f.banner !== null && f.scroll <= 0 && f.scrollbar === 0, `unknown time, ${w} × ${h}: no workspace scrollbar under the banner (${wsFitText(f)})`)
        if (w === 1280) await ctx.shot('overview-unknown-time-1280x800-fit')
      }

      // The inspector's empty state never points at a control that steps nowhere (W9): with the time unknown both
      // time-bar arrows are aria-disabled, so the hint keeps only Overview's own charts and table (planetFacts
      // `noFocusHint(section, steps)` with the bar's own `barDashaState` test).
      const utHint = await page.locator('aside.inspector').evaluate((el) => ({
        text: el.querySelector('.empty-well p')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        sa: [...el.querySelectorAll('.empty-well [lang="sa-Latn"]')].map((e) => e.textContent),
      }))
      const arrowsOff = await page
        .locator('.timebar')
        .getByRole('button', { name: /daśā change$/ })
        .evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-disabled')))
      ctx.check(
        arrowsOff.length === 2 && arrowsOff.every((a) => a === 'true') && utHint.text === 'Select a graha or a bhāva in a chart or the table.' && utHint.sa.join(' ') === 'graha bhāva',
        `unknown time, nothing focused: the time bar's arrows are disabled (${arrowsOff.join(', ')}) and the hint names none of them (“${utHint.text}”; tagged sa-Latn: ${utHint.sa.join(', ')})`,
      )

      // The Grahas table: a cell is greyed, dotted and said "varies" exactly where the engine leaves open the fact the
      // cell SHOWS, or where it states a continuous value (longitude, daily motion) at the working moment; the Lagna's
      // row greyed whole. Each cell's key is read from what it shows (the stale want keyed the Dignity cell on the whole
      // `dignity` record, flagged when any graha changes sign, and the D9 sign cell on the D9 dignity it does not show:
      // Su's certain Sama and Me's certain D9 sign were greyed): the Dignity cell the D1 dignity
      // (`vargas.D1.<P>.dignity`), the D9 cell the D9 sign (`vargas.D9.<P>`); a lone `—` (a node's Owns or Dignity, a
      // kāraka outside the scheme) states nothing at any birth time; the State cell the keys by which a tag can come or
      // go, each the graha's own (R / St the motion, Vg the vargottama, C the combust flag, Yd the yuddha entries; W8:
      // this read the whole dignity record for C and Yd, for any graha with a combustion orb). A mean node's daily
      // motion is the same all day (IN-bhavesha §9.1), so its Motion / day is not greyed.
      const COLS = ['rasi', 'lon', 'nak', 'lord', 'bhava', 'dig', 'state', 'karaka', 'owns', 'd9', 'mot']
      const want = (p, col, cell) => {
        if (col === 'lon') return true
        if (col === 'mot') return p !== 'As' && !(eng.nodes === 'mean' && (p === 'Ra' || p === 'Ke'))
        if (cell && cell.text === '—' && (col === 'dig' || col === 'owns' || col === 'karaka')) return false
        const keys =
          p === 'As'
            ? col === 'rasi' || col === 'nak' || col === 'lord'
              ? ['lagna']
              : col === 'd9'
                ? ['vargas.D9.As']
                : []
            : {
                rasi: [`bodies.${p}.sign`],
                nak: [`bodies.${p}.nakshatra`, `bodies.${p}.pada`],
                lord: [`bodies.${p}.nakshatra`],
                bhava: ['houses'],
                owns: ['houses'],
                dig: [`vargas.D1.${p}.dignity`],
                state: [...tagKeys(p, 'R'), ...tagKeys(p, 'Vg'), ...tagKeys(p, 'C'), ...tagKeys(p, 'Yd')],
                karaka: ['karakas'],
                d9: [`vargas.D9.${p}`],
              }[col]
        return keys.some((x) => k.has(x))
      }
      const rows = await canvas(page)
        .locator('table.planets tbody tr')
        .evaluateAll((trs) =>
          trs.map((tr) => {
            const tds = [...tr.querySelectorAll('td')]
            return {
              p: tr.querySelector('[data-graha]')?.getAttribute('data-graha'),
              row: tr.classList.contains('vy-row'),
              lagna: tr.classList.contains('lagna'),
              cells: tds.map((td) => ({
                vy: td.classList.contains('vy'),
                // said by the cell, or (the State cell) by a tag it shows
                said: [...td.querySelectorAll('.visually-hidden')].some((x) => /varies with birth time/.test(x.textContent)),
                dotted: getComputedStyle(td).textDecorationLine.includes('underline') && getComputedStyle(td).textDecorationStyle === 'dotted',
                // the words as seen: every visually hidden word left out (the cell's "varies", the empty token's "none")
                text: (() => {
                  const c = td.cloneNode(true)
                  c.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
                  return c.textContent.trim()
                })(),
                // W15: an empty cell's dash is the shared token: the dash hidden from a screen reader, "none" said
                none: [...td.querySelectorAll('[aria-hidden="true"]')].some((x) => x.textContent === '—' && [...x.parentElement.children].some((y) => y.matches('.visually-hidden') && y.textContent === 'none')),
                tags: [...td.querySelectorAll('.tag[data-tag]')].map((t) => {
                  const code = t.querySelector(':scope > [aria-hidden="true"]')
                  const cs = code ? getComputedStyle(code) : null
                  return {
                    key: t.getAttribute('data-tag'),
                    vy: t.classList.contains('vy'),
                    said: /varies with birth time/.test(t.querySelector('.visually-hidden')?.textContent ?? ''),
                    dotted: !!cs && cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted',
                    color: cs?.color ?? null,
                    // the table's grey: a greyed cell's ink (the Lagna's row is greyed whole on this chart)
                    grey: getComputedStyle(td.closest('tbody').querySelector('td.vy')).color,
                  }
                }),
              })),
            }
          }),
        )
      const wrong = []
      const tagWrong = []
      let vyCells = 0
      let vyTags = 0
      let tagsSeen = 0
      for (const r of rows) {
        if (r.cells.length !== COLS.length) wrong.push(`${r.p}: ${r.cells.length} cells`)
        COLS.forEach((col, i) => {
          const c = r.cells[i]
          const w = want(r.p, col, c)
          if (w) vyCells += 1
          if (!c || c.vy !== w || c.said !== w || c.dotted !== w) wrong.push(`${r.p} ${col}${c?.vy ? ' marked' : ' plain'}${c && c.dotted !== w ? ' (underline)' : ''}`)
        })
        // each State tag greyed, dotted under its code and said exactly where its own key is open; a certain tag keeps
        // its ink beside it
        for (const t of r.cells[COLS.indexOf('state')]?.tags ?? []) {
          tagsSeen += 1
          const w = tagKeys(r.p, t.key).some((x) => k.has(x))
          if (w) vyTags += 1
          if (t.vy !== w || t.said !== w || t.dotted !== w || (w ? t.color !== t.grey : t.color === t.grey)) wrong.push(`${r.p} tag ${t.key}${t.vy ? ' marked' : ' plain'}${t.dotted !== w ? ' (underline)' : ''}${t.said !== w ? ' (said)' : ''}`)
          tagWrong.push(`${r.p} ${t.key}${w ? ' varies' : ''}`)
        }
      }
      const lagna = rows.find((r) => r.p === 'As')
      ctx.check(
        rows.length >= 10 && lagna?.lagna === true && lagna.row === k.has('lagna') && lagna.row && wrong.length === 0 && vyCells < rows.length * COLS.length && vyTags > 0 && vyTags < tagsSeen,
        `the Grahas table greys and says "varies" exactly where the engine leaves the shown fact open (${vyCells} of ${rows.length * COLS.length} cells; ${vyTags} of ${tagsSeen} State tags: ${tagWrong.join(', ')}), the Lagna's row greyed whole${wrong.length ? `; wrong: ${wrong.slice(0, 10).join(', ')}` : ''}`,
      )
      // W15: a cell with nothing to show is `—` with a spoken "none" (the inspector's `None`), never a bare dash a screen
      // reader hears as "em dash" or nothing: the Lagna's Dignity, Kāraka, Owns and Motion, the nodes' Dignity and Owns
      const dashes = rows.flatMap((r) => r.cells.map((c, i) => ({ at: `${r.p} ${COLS[i]}`, ...c })).filter((c) => c.text === '—'))
      const asDash = ['dig', 'karaka', 'owns', 'mot'].map((col) => `As ${col}`)
      ctx.check(
        dashes.length >= 6 && asDash.every((x) => dashes.some((c) => c.at === x)) && dashes.every((c) => c.none),
        `W15: every empty Grahas-table cell is “—” with a spoken “none” (${dashes.map((c) => `${c.at}${c.none ? '' : ' (bare)'}`).join(', ')})`,
      )
      // The Overview's charts mark what the table marks (W8, U2 requests): every token, R, C and D1 arrow open exactly
      // where the engine leaves it open (lib/charts `verifyChartVaries` against this chart's own keys), at both tiers
      // in both themes, and once under Increase Contrast (the grey is the ink there: the dotted rules alone say it).
      await chartVariesPass(ctx, 'overview unknown time', eng.keys)
      const lagnaStyle = await canvas(page)
        .locator('table.planets tbody tr.lagna td')
        .first()
        .evaluate((td) => {
          const plain = td.closest('tbody').querySelector('tr:not(.vy-row) td:not(.vy)')
          const tr = td.closest('tr')
          const st = (el) => (el ? { color: getComputedStyle(el).color, line: getComputedStyle(el).textDecorationLine, style: getComputedStyle(el).textDecorationStyle } : null)
          // every greyed longitude figure (the `.lon` span sets its own text-1 ink) and the Lagna's Graha cell (a
          // button with its own ink, the abbreviation saffron; a decoration stops at the button)
          const lons = [...td.closest('tbody').querySelectorAll('td.vy .lon')].map((x) => getComputedStyle(x).color)
          // a greyed chalit pair (`9 → 10`, an inline-flex box the cell's decoration does not reach) dotted itself
          const chalits = [...td.closest('tbody').querySelectorAll('td.vy .chalit')].map((x) => ({ color: getComputedStyle(x).color, style: getComputedStyle(x).textDecorationStyle, line: getComputedStyle(x).textDecorationLine }))
          return {
            grey: getComputedStyle(td).color,
            ink: plain ? getComputedStyle(plain).color : null,
            line: getComputedStyle(td).textDecorationLine,
            style: getComputedStyle(td).textDecorationStyle,
            lons,
            chalits,
            gab: st(tr.querySelector('th .gab')),
            gname: st(tr.querySelector('th .gname')),
            btn: st(tr.querySelector('th .row-btn')),
          }
        })
      const thOk = (x) => x !== null && x.color === lagnaStyle.grey && /underline/.test(x.line) && x.style === 'dotted'
      ctx.check(
        lagnaStyle.ink !== null && lagnaStyle.grey !== lagnaStyle.ink && /underline/.test(lagnaStyle.line) && lagnaStyle.style === 'dotted',
        `the greyed cells are a second ink and a dotted underline, not colour alone (${lagnaStyle.grey} vs ${lagnaStyle.ink}, ${lagnaStyle.line} ${lagnaStyle.style})`,
      )
      ctx.check(
        lagnaStyle.chalits.length > 0 && lagnaStyle.chalits.every((c) => c.color === lagnaStyle.grey && /underline/.test(c.line) && c.style === 'dotted'),
        `the greyed chalit pairs are grey and dotted too, not colour alone (${lagnaStyle.chalits.length}: ${[...new Set(lagnaStyle.chalits.map((c) => `${c.color} ${c.line} ${c.style}`))].join(', ')})`,
      )
      ctx.check(
        lagnaStyle.lons.length === rows.length && lagnaStyle.lons.every((c) => c === lagnaStyle.grey) && thOk(lagnaStyle.gab) && thOk(lagnaStyle.gname) && lagnaStyle.btn?.color === lagnaStyle.grey,
        `the greyed longitudes take the grey (${lagnaStyle.lons.length} of ${rows.length}: ${[...new Set(lagnaStyle.lons)].join(', ')}), and the Lagna's Graha cell is greyed and dotted like its row (abbreviation ${lagnaStyle.gab?.color} ${lagnaStyle.gab?.style}, name ${lagnaStyle.gname?.color} ${lagnaStyle.gname?.style}, button ${lagnaStyle.btn?.color})`,
      )

      // The inspector's Birth block never states a birth-time fact as certain: the time "unknown" with its working
      // moment, the Lagna greyed, the Moon as its range over the day and its signs and nakṣatras one per stretch.
      const ins = page.locator('aside.inspector')
      const birth = await ins.locator('[data-sec="birth"]').evaluate((s) => {
        const t = (sel) => s.querySelector(sel)?.textContent.replace(/\s+/g, ' ').trim() ?? null
        // a value greyed whole, or marked part by part (the Lagna lord, residue item 3: the lord, its bhāva and its
        // position each marked, the word `in` plain), states nothing as certain
        const dts = [...s.querySelectorAll('dt')].map((dt) => ({ dt: dt.textContent.replace(/\s+/g, ' ').trim(), vy: !!dt.nextElementSibling && (dt.nextElementSibling.classList.contains('vy') || !!dt.nextElementSibling.querySelector('.vy')), unk: dt.nextElementSibling?.getAttribute('data-unknown') ?? null }))
        // one value per stretch of the day (Units' own spans); a single value is the whole day ("all day")
        const alts = (sel) => {
          const d = s.querySelector(sel)
          if (!d) return -1
          const n = d.querySelectorAll(':scope > span > .nw').length
          return n || (/all day/.test(d.textContent) ? 1 : 0)
        }
        // the working moment's figure and its title (the full reading); the Moon range's drawn arrow
        const wm = s.querySelector('[data-unknown="time"] .num')
        const arw = s.querySelector('[data-unknown="moon-arc"] .rng-arw')
        // the Moon's range is the whole day's, the same at every birth time (W8): no part of it greyed, ruled or titled
        const arcDd = s.querySelector('[data-unknown="moon-arc"]')
        const ruledIn = (el) => !!el && [el, ...el.querySelectorAll('*')].some((e) => e.classList.contains('vy') || getComputedStyle(e).textDecorationLine.includes('underline') || /birth time is unknown/.test(e.getAttribute('title') ?? ''))
        return {
          time: t('[data-unknown="time"]'),
          wm: wm?.textContent ?? null,
          wmTitle: wm?.getAttribute('title') ?? null,
          arc: t('[data-unknown="moon-arc"]'),
          arcTag: arcDd?.tagName ?? null,
          arcMarked: ruledIn(arcDd),
          arcSvg: !!arw?.querySelector('svg.ico') && arw.querySelector('.visually-hidden')?.textContent === 'to',
          signs: t('[data-unknown="moon-signs"]'),
          naks: t('[data-unknown="moon-nakshatras"]'),
          dts,
          signAlts: alts('[data-unknown="moon-signs"]'),
          nakAlts: alts('[data-unknown="moon-nakshatras"]'),
        }
      })
      const plainFact = birth.dts.filter((d) => !d.vy && d.unk === null).map((d) => d.dt)
      ctx.check(
        /^unknown/.test(birth.time ?? '') && /computed for (local noon|sunrise)/.test(birth.time ?? '') && plainFact.length === 0,
        `Birth block: the time "unknown, computed for …" and no birth-time fact stated as certain (${birth.time}; ${birth.dts.map((d) => `${d.dt}${d.vy ? ' varies' : d.unk ? ` [${d.unk}]` : ''}`).join(', ')}${plainFact.length ? `; plain: ${plainFact.join(', ')}` : ''})`,
      )
      // The working moment on the banner's clock (cohesion blocker: the inspector read the engine's UT1 jdUt as UTC and
      // wrote `computed for local noon 11:59` under the banner's 12:00:00 on a day UT1 ran behind UTC): the figure is the
      // banner's reading to the minute, its title to the second.
      const bannerAt = /, (\d\d:\d\d):(\d\d) \(UTC/.exec(banner)
      ctx.check(
        bannerAt !== null && birth.wm === bannerAt[1] && new RegExp(`^Working moment \\d{4}-\\d\\d-\\d\\d ${bannerAt[1]}:${bannerAt[2]} [A-Z]{2,5}$`).test(birth.wmTitle ?? ''),
        `the inspector's working moment is the banner's clock reading (${birth.wm}, title “${birth.wmTitle}”; banner ${bannerAt ? `${bannerAt[1]}:${bannerAt[2]}` : 'no reading'})`,
      )
      // The Moon's range: its two ends with the shared SVG arrow between them, read and copied as "to"; never the text
      // arrow U+2192, which no bundled face has (cohesion review: it fell back to a system face of another weight). The
      // range is the whole day's, a fact no birth time changes, so it is plain and says `over the birth day` as the Moon
      // hero's line does (W8, U3-f2 QA: it was greyed, dotted and titled as the working chart's value).
      ctx.check(
        /^[A-Z][a-z] \d+°\d\d′ to [A-Z][a-z] \d+°\d\d′ over the birth day$/.test(birth.arc ?? '') &&
          birth.arcTag === 'DD' &&
          !birth.arcMarked &&
          birth.arcSvg &&
          eng.moonSigns === birth.signAlts &&
          eng.moonNakshatras === birth.nakAlts,
        `the Moon as its range over the day, plain (${birth.arc}${birth.arcMarked ? ', greyed or ruled' : ''}, ${birth.arcSvg ? 'the SVG arrow' : 'no SVG arrow'}) and its ${eng.moonSigns} sign(s) and ${eng.moonNakshatras} nakṣatra(s) of the day, as the engine lists them (signs “${birth.signs}”; nakṣatras “${birth.naks}”)`,
      )
      const arrows = await ins.evaluate((el) => {
        const out = []
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let n = tw.nextNode(); n; n = tw.nextNode()) if (n.textContent.includes('\u2192')) out.push(n.textContent.trim())
        return out
      })
      ctx.check(arrows.length === 0, `unknown time: no inspector text draws the arrow U+2192 (${arrows.length ? arrows.join(' | ') : 'none'})`)
      // the points' rows are greyed (they rest on the Lagna and the Moon), but their Unverified tags keep the shared tag's
      // own ink: the rule is unverified at every birth time
      const uvsUt = await unverifiedTags(ins)
      const uvUtWrong = unverifiedFaults(uvsUt)
      ctx.check(uvsUt.filter((x) => x.uv).length === 6 && uvUtWrong.length === 0, `unknown time: the special points' Unverified tags are the shared tag in its own ink, in greyed rows${uvUtWrong.length ? `; wrong: ${uvUtWrong.join('; ')}` : ''}`)
      // No sensitivity strip without a recorded time; the flags the time decides are greyed, each part by its own fact.
      const flags = await ins.locator('[data-sec="flags"]').evaluate((s) => {
        const dd = (key) => [...s.querySelectorAll('dt')].find((d) => d.textContent.trim() === key)?.nextElementSibling ?? null
        const ruled = (el) => {
          for (let e = el; e && e !== s; e = e.parentElement) if (getComputedStyle(e).textDecorationLine.includes('underline')) return true
          return false
        }
        const seen = (x) => {
          const c = x.cloneNode(true)
          c.querySelectorAll('.visually-hidden, .copy-sep').forEach((e) => e.remove())
          return c.textContent.replace(/\s+/g, ' ').trim()
        }
        // a greyed part as drawn: dotted, titled with the varies title, said (", varies with birth time")
        const mark = (v) => ({ dotted: getComputedStyle(v).textDecorationStyle === 'dotted' && getComputedStyle(v).textDecorationLine.includes('underline'), titled: /^The birth time is unknown/.test(v.getAttribute('title') ?? ''), said: v.querySelector(':scope > .visually-hidden')?.textContent === ', varies with birth time' })
        const yd = dd('Yogas')
        // W17: the yogas the engine decides over the whole day, none of them marked (each item's own varies marks, any
        // rule reaching its words), in their order; then one `undetermined` in the shared varies mark for the rest, its
        // reason a plain aside; the Unverified tags outside every rule
        const items = [...(yd?.querySelectorAll('[data-yoga]') ?? [])].map((y) => ({
          id: y.getAttribute('data-yoga'),
          text: seen(y),
          marks: y.querySelectorAll('.vy').length,
          ruled: ruled(y),
          inst: [...y.querySelectorAll('[data-instance]')].map((i) => i.getAttribute('data-instance')),
        }))
        const und = yd?.querySelector('[data-yogas-undetermined]') ?? null
        const undMark = und?.querySelector(':scope > .vy') ?? null
        const undAside = und?.querySelector(':scope > .t3') ?? null
        const count = yd?.querySelector('[data-yogas-count]') ?? null
        const tagsRuled = [...(yd?.querySelectorAll('.uv') ?? [])].filter((u) => ruled(u)).length
        return {
          yogas: yd ? seen(yd) : null,
          yogasWhole: yd?.classList.contains('vy') ?? null,
          items,
          // the last line: `undetermined` dotted and titled (W16), its reason in plain ink, never under the rule
          und: und
            ? {
                t: seen(und),
                last: und.closest('.ln') === [...yd.querySelectorAll('.ln')].pop(),
                mark: undMark ? { t: seen(undMark), ...mark(undMark), title: undMark.getAttribute('title') } : null,
                aside: undAside ? { t: seen(undAside), ruled: ruled(undAside) || getComputedStyle(undAside).textDecorationLine.includes('underline') } : null,
              }
            : null,
          count: count ? { t: seen(count), ruled: ruled(count), titled: /^The birth time is unknown, so no count/.test(count.getAttribute('title') ?? '') } : null,
          tagsRuled,
          rolesGrey: dd('Roles')?.classList.contains('vy') ?? null,
          // each Kuja reading: its state, whether its state word is greyed, said and dotted, and whether any rule
          // reaches its reference (`from Lagna:`, never: U3-f2 QA item 5)
          kuja: [...s.querySelectorAll('[data-kuja]')].map((x) => {
            const st = x.querySelector('[data-kuja-state] > .vy')
            const ref = x.querySelector('.kref')
            return {
              ref: x.getAttribute('data-kuja'),
              state: x.getAttribute('data-state'),
              grey: !!st && seen(st) === x.querySelector('[data-kuja-state]').textContent.replace(/, varies with birth time$/, '').trim() && Object.values(mark(st)).every(Boolean),
              title: st?.getAttribute('title') ?? null,
              refRuled: ruled(ref) || ruled(x.querySelector('.solo')),
              whole: x.classList.contains('vy'),
            }
          }),
        }
      })
      const strip = await ins.locator('[data-sec="sensitivity"]').count()
      const kujaOpen = (st) => st === 'undetermined' || st === 'cancelVaries'
      // W17 (superseding U3-f2 QA item 2's dotted list of the working moment's yogas): the expected line from the engine.
      // Listed: the present items whose presence it decides over the whole day, in its order, each family once with its
      // instances, none marked; then `undetermined` where any item's presence varies, and no `not counted` beside it.
      const yWrong = []
      const decided = eng.yogas.filter((y) => !y.varies)
      const fams = [...new Set(decided.map((y) => y.id))]
      if (flags.items.map((x) => x.id).join() !== fams.join()) yWrong.push(`families ${flags.items.map((x) => x.id).join(', ')}, the engine's ${fams.join(', ')}`)
      for (const it of flags.items) {
        if (it.marks > 0 || it.ruled) yWrong.push(`${it.id} marked (${it.marks} marks${it.ruled ? ', under a rule' : ''})`)
        const own = decided.filter((y) => y.id === it.id).map((y) => y.key)
        if (it.inst.length > 0 && it.inst.join() !== own.join()) yWrong.push(`${it.id} instances ${it.inst.join(', ')}, the engine's ${own.join(', ')}`)
      }
      const u = flags.und
      const undOk =
        u !== null &&
        u.t === 'undetermined · the birth time is unknown' &&
        u.last &&
        u.mark?.t === 'undetermined' &&
        u.mark.dotted &&
        // the one title of every `undetermined` (model/compare `UNDETERMINED_TITLE`, Compare's Kuja and doṣa states'):
        // an undetermined fact is no value of the working chart, so never VARIES_TITLE's words (cohesion U3-q2 item 2:
        // this check required them, and the Overview and Compare titled one reading two ways)
        u.mark.title === UNDETERMINED_TITLE &&
        u.aside?.t === '· the birth time is unknown' &&
        !u.aside.ruled
      ctx.check(
        strip === 0 &&
          eng.presentCount === null &&
          flags.yogasWhole === false &&
          eng.yogas.some((y) => !y.varies) &&
          eng.yogas.some((y) => y.varies) &&
          eng.yogasAnyVaries &&
          yWrong.length === 0 &&
          undOk &&
          flags.count === null &&
          flags.tagsRuled === 0,
        `unknown time: the Flags line names only the yogas the engine decides over the whole day, plain, in its order (${flags.items.map((x) => x.text).join(' | ') || 'none'}), then “${u?.t ?? 'no undetermined'}”${u?.mark ? ` (the mark ${u.mark.dotted ? 'dotted' : 'not dotted'}, title “${u.mark.title}”; the reason ${u.aside?.ruled ? 'ruled' : 'plain'})` : ''}; ${flags.count ? `a “${flags.count.t}” beside it; ` : ''}${flags.tagsRuled} Unverified tags under a rule${yWrong.length ? `; wrong: ${yWrong.join('; ')}` : ''}`,
      )
      ctx.check(
        (flags.rolesGrey === null || flags.rolesGrey === k.has('functional')) &&
          flags.kuja.length > 0 &&
          flags.kuja.every((r) => r.grey === kujaOpen(r.state) && !r.refRuled && !r.whole && (!kujaOpen(r.state) || r.title === UNDETERMINED_TITLE)) &&
          flags.kuja.some((r) => r.ref === 'As' && r.state === 'undetermined'),
        `roles ${flags.rolesGrey ? 'greyed' : 'plain'}; each Kuja reading's state greyed exactly where the engine's over-the-day value is open, titled as Compare titles it, its reference never ruled (${flags.kuja.map((r) => `${r.ref} ${r.state}${r.grey ? ' greyed' : ''}${kujaOpen(r.state) ? `, title ${r.title === UNDETERMINED_TITLE ? 'UNDETERMINED_TITLE' : `“${r.title}”`}` : ''}${r.refRuled ? ', reference ruled' : ''}`).join(', ')})`,
      )
      await ctx.verifyNoDevStrings('overview unknown time')
      await ctx.verifyNoOverflow('overview unknown time')
      const idTitlesUt = await ruleIdTitles(page)
      ctx.check(idTitlesUt.length === 0, `unknown time: no title shows a raw rule ID (${idTitlesUt.length ? idTitlesUt.join(' | ') : 'none'})`)
      const lsUt = await linesAudit(page)
      const lfUt = linesFaults(lsUt)
      ctx.check(lfUt.length === 0, `unknown time: ${lsUt.length} one-per-line items, none ending in a drawn ·, each wrapped one hanging 1em${lfUt.length ? `; ${lfUt.join(' | ')}` : ''}`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        // the summary's grammar at this width: every unit on one line, nothing past its column, a copy reads as shown
        const a = await wrapAudit(page)
        ctx.check(
          a.split.length === 0 && a.lead.length === 0 && a.literalNone.length === 0 && a.overrun.length === 0 && a.keyOff.length === 0 && a.sideways <= 0,
          `unknown time at ${w}: ${a.units} unbroken units each on one line, no value past its column (sideways ${a.sideways} px), each key on its value's first line${a.split.length ? `; split: ${a.split.join(' | ')}` : ''}${a.lead.length ? `; a line opens with ·: ${a.lead.join(' | ')}` : ''}${a.literalNone.length ? `; literal none: ${a.literalNone.join(' | ')}` : ''}${a.overrun.length ? `; past its column: ${a.overrun.slice(0, 8).join(' | ')}` : ''}${a.keyOff.length ? `; off its value's first line: ${a.keyOff.join(' | ')}` : ''}`,
        )
        const cr = await copyAudit(page)
        const cf = copyFaults(cr)
        ctx.check(cf.length === 0, `unknown time at ${w}: a copy of each kv value holds its visible words, one space apart (${cr.length} rows)${cf.length ? `; ${cf.join(' | ')}` : ''}`)
        if (w === 1440) {
          // the audit's control: the markup the Moon range had (its word spaces the dotted row's text, beside an arrow in
          // a plain inline span) is found, both stubs, and taken out again
          await page.locator('aside.inspector .ins-view').evaluate((root) => {
            const dl = root.querySelector('[data-sec="birth"] dl.kv')
            const dt = document.createElement('dt')
            dt.textContent = 'Control'
            const dd = document.createElement('dd')
            dd.className = 'vy'
            dd.innerHTML = '<span class="num nw">Aq 17°16′ <span class="rng-arw" style="display: inline; white-space: normal"><svg class="ico" width="10" height="10" viewBox="0 0 10 10"></svg></span> Pi 2°29′</span>'
            for (const el of [dt, dd]) el.setAttribute('data-e2e-control', '')
            dl.append(dt, dd)
          })
          const ctl = await stubAudit(page)
          await page.locator('aside.inspector .ins-view').evaluate((root) => root.querySelectorAll('[data-e2e-control]').forEach((el) => el.remove()))
          ctx.check(ctl.faults.length === 2 && ctl.faults.every((x) => /Aq 17°16′ Pi 2°29′/.test(x)), `the stub audit finds the old Moon-range markup's two stubs (${ctl.faults.join(' | ') || 'none'})`)
        }
        const stubs = await stubAudit(page)
        ctx.check(stubs.marks > 0 && stubs.faults.length === 0, `unknown time at ${w}: each dotted "varies" rule ends at its glyphs, none under a space beside an icon or a tag (${stubs.marks} marks in dotted rows)${stubs.faults.length ? `; ${stubs.faults.join(' | ')}` : ''}`)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          await ctx.shot(`overview-unknown-time-${w}-${theme.replace('parchment-', '')}`)
          await ctx.shot(`overview-unknown-time-${w}-${theme.replace('parchment-', '')}-inspector`, ins)
          await shotSections(ctx, ins, `overview-unknown-time-${w}-${theme.replace('parchment-', '')}`, ['flags', 'points', 'panchanga'])
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      // A graha focused: the hero gives its range over the day with the same drawn arrow as the Birth block's Moon
      // (Inspector `ArcRange`), read and copied as "to", never the text arrow U+2192.
      await canvas(page).locator('button.row-btn[data-graha="Mo"]').click()
      await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor()
      const heroArc = await ins.evaluate((el) => {
        const a = el.querySelector('.hero [data-unknown="arc"]')
        return { text: a?.textContent.replace(/\s+/g, ' ').trim() ?? null, svg: !!a?.querySelector('.rng-arw svg.ico'), arrow: (a?.textContent ?? '').includes('→') }
      })
      ctx.check(
        /^over the birth day [A-Z][a-z] \d+°\d\d′ to [A-Z][a-z] \d+°\d\d′$/.test(heroArc.text ?? '') && heroArc.svg && !heroArc.arrow,
        `unknown time, Mo focused: the hero's range over the day with the drawn arrow (“${heroArc.text}”${heroArc.svg ? '' : ', no SVG arrow'}${heroArc.arrow ? ', a text arrow' : ''})`,
      )
      // The hero's subline never states a birth-time fact as certain (cohesion U3-q1 item 1: `Waning · 0.4% lit at birth`
      // under a dotted position line, its `.vy` class drawing nothing) and gives no noon figure (R-K, R-U): the Moon's
      // illumination, which the engine gives no day range of, reads `undetermined` in the Varies mark (dotted, titled,
      // the word its own screen-reader words) and no porthole is drawn (a disc lit at one moment is the noon figure); the
      // waxing word by its key (`bodies.Mo.phase`), dotted and said where open. A combustion dial's distance is the day's
      // range of |e| (the From Sun row's own, U3 §3.1), plain, holding the engine's distance at each half hour of the
      // day; its orb by the per-graha orb key; the dial says the range. One line, at 1440 and 1280.
      const dial = ['Ju', 'Sa', 'Ma', 'Ve', 'Me'].find((p) => eng.orbs[p] !== null && eng.orbs[p] !== undefined)
      const sunDay = await sunDistancesOverDay(page, UT_NAME, [...new Set(['Mo', 'Ju', ...(dial ? [dial] : [])])])
      const heroSubFacts = () =>
        ins.evaluate((el) => {
          const sub = el.querySelector('.hero .pos-sub[data-sub]')
          const cs = (x) => getComputedStyle(x)
          const seen = (x) => {
            const c = x.cloneNode(true)
            c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
            return c.textContent.replace(/\s+/g, ' ').trim()
          }
          return {
            kind: sub?.getAttribute('data-sub') ?? null,
            text: sub ? seen(sub) : null,
            said: sub ? [...sub.querySelectorAll('.visually-hidden')].map((x) => x.textContent) : [],
            lines: sub ? Math.round(sub.getBoundingClientRect().height / parseFloat(cs(sub).lineHeight)) : 0,
            lineRule: sub ? cs(sub).textDecorationLine : null,
            figs: sub ? [...sub.querySelectorAll('.vy')].map((x) => ({ t: x.textContent, dotted: cs(x).textDecorationLine.includes('underline') && cs(x).textDecorationStyle === 'dotted', titled: /^The birth time is unknown/.test(x.getAttribute('title') ?? '') })) : [],
            label: el.querySelector('.hero svg.orb')?.getAttribute('aria-label') ?? null,
          }
        })
      ctx.check(!!dial, `the unknown-time chart has a graha with a combustion orb to focus (${dial})`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        // the Moon is focused on entry, and a row's button toggles its graha's focus: so the dial first, then the Moon
        for (const code of [dial, 'Mo']) {
          await canvas(page).locator(`button.row-btn[data-graha="${code}"]`).click()
          await ins.locator(`.hero .pos-sub[data-sub="${code === 'Mo' ? 'phase' : 'sun'}"]`).waitFor()
          await page.evaluate(() => document.fonts.ready)
          const hs = await heroSubFacts()
          // every greyed figure dotted and titled; the "varies" words after each but R-U's `undetermined`; no rule on the line
          const marksOk = (n) => hs.figs.every((x) => x.dotted && x.titled) && hs.said.length === n && hs.said.every((x) => x === ', varies with birth time') && !/underline/.test(hs.lineRule ?? '')
          if (code === 'Mo') {
            const waxMarked = hs.figs.some((x) => /^Wa(x|n)ing$/.test(x.t))
            ctx.check(
              hs.kind === 'phase' &&
                /^Wa(x|n)ing · illumination undetermined$/.test(hs.text ?? '') &&
                hs.figs.filter((x) => x.t === 'undetermined').length === 1 &&
                hs.figs.length === 1 + (waxMarked ? 1 : 0) &&
                marksOk(waxMarked ? 1 : 0) &&
                waxMarked === k.has('bodies.Mo.phase') &&
                hs.lines === 1 &&
                hs.label === null,
              `unknown time at ${w}, Mo focused: the phase line gives no noon figure (R-K, R-U): “${hs.text}”, ${hs.lines} line, the illumination undetermined in the Varies mark (${hs.figs.map((x) => `${x.t}${x.dotted ? ' dotted' : ''}${x.titled ? ' titled' : ''}`).join(', ')}; the waxing word ${waxMarked ? 'marked' : 'plain'}, bodies.Mo.phase ${k.has('bodies.Mo.phase') ? 'open' : 'certain'}), said ${hs.said.length}×; ${hs.label === null ? 'no porthole' : `a porthole “${hs.label}”`}`,
            )
          } else {
            // The orb by the engine's per-graha orb key (W8; the stale requirement read the whole combustion record,
            // `dignity`, and dotted Jupiter's 11°, which the engine computes as 11 at every hour: the orb is a rule
            // constant except through a Mercury or Venus station under the retrograde orbs).
            const orbKey = `dignity.combustion.${code}.orb`
            const orbMarked = hs.figs.some((x) => /^\d+(\.\d+)?°$/.test(x.t))
            // one line (U3 §3.1), `orb` and its figure joined by a no-break space. This check reads the line's format
            // only and takes either form, `from the Sun` or `from Sun`: which form a width must show (the whole line
            // fits the hero's text column, `from the Sun`, else `from Sun`) is shell.mjs `sunRung`'s check
            const line = /^(\S+) from (?:the )?Sun · orb\s(\d+(?:\.\d+)?)°$/.exec(hs.text ?? '')
            const ends = /^(\d+)°(\d\d)′–(\d+)°(\d\d)′$/.exec(line?.[1] ?? '')
            const said = ends ? `${GRAHA_EN[code]} ${+ends[1]} degrees ${+ends[2]} minutes to ${+ends[3]} degrees ${+ends[4]} minutes from the Sun over the birth day; combustion orb ${line[2]} degrees` : null
            ctx.check(
              hs.kind === 'sun' &&
                !!line &&
                holdsDay(line[1], sunDay[code]) &&
                hs.figs.length === (orbMarked ? 1 : 0) &&
                marksOk(orbMarked ? 1 : 0) &&
                orbMarked === k.has(orbKey) &&
                hs.lines === 1 &&
                hs.label === said,
              `unknown time at ${w}, ${code} focused: the combustion line's distance is the day's range, plain, holding the engine's ${sampledSpan(sunDay[code])} at each half hour; its orb ${orbMarked ? 'marked' : 'plain'} by its own key (${orbKey} ${k.has(orbKey) ? 'open' : 'certain'}; the dignity record ${k.has('dignity') ? 'open' : 'certain'}) (“${hs.text}”, ${hs.lines} line; ${hs.figs.map((x) => `${x.t}${x.dotted ? ' dotted' : ''}${x.titled ? ' titled' : ''}`).join(', ') || 'nothing greyed'}; the subline \`${hs.kind}\`, ${hs.said.length} varies words said, its rule ${hs.lineRule ?? 'none'}); the dial “${hs.label}”`,
            )
          }
          const hst = await stubAudit(page)
          ctx.check(hst.faults.length === 0, `unknown time at ${w}, ${code} focused: no dotted rule under a space beside an icon or a tag (${hst.marks} marks)${hst.faults.length ? `; ${hst.faults.join(' | ')}` : ''}`)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.evaluate(() => document.fonts.ready)
            const name = code === 'Mo' ? 'hero' : 'hero-dial'
            await ctx.shot(w === 1440 ? `overview-unknown-time-${name}-${theme.replace('parchment-', '')}` : `overview-unknown-time-${name}-${w}-${theme.replace('parchment-', '')}`, ins.locator('.hero').first())
          }
          await ctx.setTheme('parchment-light')
        }
      }
      await setWindow(ctx, 1440, 900)
      await ctx.setTheme('parchment-light')
      /** Focus a graha by its row button (a pressed row's button toggles its focus off, so only an unpressed one). */
      const focusGraha = async (code) => {
        const b = canvas(page).locator(`button.row-btn[data-graha="${code}"]`)
        if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
        await canvas(page).locator(`button.row-btn[data-graha="${code}"][aria-pressed="true"]`).waitFor()
        await ins.locator('.hero [data-unknown="arc"]').waitFor()
      }
      // U3 QA blocker: the hero's range is "from … to", so it runs in the order of the day, from the engine's longitude at
      // the window's start (`startLon`) to that at its end (`endLon`), never low to high: Jupiter R and the mean node Rāhu
      // read backwards (the stale form wrote Jupiter `Le 9°05′ → Le 9°12′` beside its R and −0°06′44″/day). A graha that
      // stations on the day reads its span low to high with an en dash and the station's time (none stations here).
      const arcRead = []
      const arcWrong = []
      for (const code of ['Ju', 'Ra', 'Mo']) {
        await focusGraha(code)
        const text = await ins.locator('.hero [data-unknown="arc"]').evaluate((x) => x.textContent.replace(/\s+/g, ' ').trim())
        const a = eng.arcs[code]
        const want = a && a.stations.length === 0 ? `over the birth day ${arcEnd(a.startLon)} to ${arcEnd(a.endLon)}` : null
        arcRead.push(`${code}${eng.retro[code] ? ' R' : ''} “${text}”`)
        if (want === null || text !== want) arcWrong.push(`${code}: “${text}”, the engine's ${a ? `${arcEnd(a.startLon)} then ${arcEnd(a.endLon)}` : 'no arc'}`)
      }
      ctx.check(
        eng.retro.Ju && eng.retro.Ra && !eng.retro.Mo && arcWrong.length === 0,
        `unknown time: the hero's range runs in the order of the day, a retrograde graha and the node backwards (${arcRead.join('; ')})${arcWrong.length ? `; wrong: ${arcWrong.join('; ')}` : ''}`,
      )
      // W8 and R-K (U3-f2 QA item 1; SCOPE R-K): the hero's position is its sign alone under an unknown time, greyed by
      // the point's sign key (`bodies.<P>.sign`), never whole by `unknown`: Jupiter's Le (Le 9°12′–9°05′) and the Sun's
      // Pi (1°45′–2°45′), certain all day, keep their ink, as the Bhāva row and the table's Rāśi cell state them; the
      // Moon's sign (Aq, Pi from 20:04) is dotted, titled and said. No degree stands in the position: the working
      // moment's degrees would be a noon value printed as known, so the longitude is the day's range under it
      // (`pos-sub`, checked above).
      const heroPos = []
      const heroWrong = []
      for (const code of ['Ju', 'Su', 'Mo']) {
        await focusGraha(code)
        const r = await ins.evaluate((el) => {
          const pos = el.querySelector('.hero .pos')
          const part = (root) => {
            const v = root.classList.contains('vy') ? root : root.querySelector('.vy')
            const c = root.cloneNode(true)
            c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
            // the ink the glyphs are drawn in: the innermost element holding the text (a greyed part's `.vy *`)
            let ink = root
            while (ink.firstElementChild && !ink.firstElementChild.classList.contains('visually-hidden')) ink = ink.firstElementChild
            return {
              t: c.textContent.replace(/\s+/g, ' ').trim(),
              marked: !!v,
              ok: !v || (getComputedStyle(v).textDecorationStyle === 'dotted' && getComputedStyle(v).textDecorationLine.includes('underline') && /^The birth time is unknown/.test(v.getAttribute('title') ?? '') && v.querySelector(':scope > .visually-hidden')?.textContent === ', varies with birth time'),
              ink: getComputedStyle(ink).color,
            }
          }
          const kids = [...pos.children].filter((x) => !x.classList.contains('visually-hidden'))
          const c = pos.cloneNode(true)
          c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
          // the subline's ink, the grey a greyed sign shares (a plain sign keeps the position's second ink)
          const sub = el.querySelector('.hero .pos-sub')
          return { line: getComputedStyle(pos).textDecorationLine, whole: pos.classList.contains('vy'), parts: kids.length, text: c.textContent.replace(/\s+/g, ' ').trim(), sign: part(kids[0]), subInk: sub ? getComputedStyle(sub).color : null }
        })
        const signKey = `bodies.${code}.sign`
        heroPos.push(`${code} “${r.text}”${r.sign.marked ? ' dotted' : ' plain'}`)
        if (r.whole || /underline/.test(r.line) || r.parts !== 1 || /\d/.test(r.text) || r.sign.marked !== k.has(signKey) || !r.sign.ok || r.subInk === null || r.sign.marked !== (r.sign.ink === r.subInk)) heroWrong.push(`${code} (${signKey} ${k.has(signKey) ? 'open' : 'certain'}): ${JSON.stringify(r)}`)
      }
      ctx.check(
        !k.has('bodies.Ju.sign') && !k.has('bodies.Su.sign') && k.has('bodies.Mo.sign') && heroWrong.length === 0,
        `unknown time: the hero's position is its sign alone, no degree (R-K), the sign marked by its own key, dotted, titled and said where open (${heroPos.join('; ')})${heroWrong.length ? `; wrong: ${heroWrong.join(' | ')}` : ''}`,
      )
      // W8: puṣkara-navāṃśa membership is marked point by point, never by the whole special-points record's `points`: by
      // each point's own key (`points.pushkara.<P>`) where the engine keys it per point, else a graha's by its D9 key
      // (`vargas.D9.<P>`, the navāṃśa membership is computed from, points §6) and the Lagna's by `points` (planetFacts
      // `pushkaraVaries`; the reopened review: the row `Su, Mo, Sa` was greyed whole). The Sun and Saturn keep one
      // navāṃśa all day here, so theirs are plain; the Moon's is marked.
      const keyed = eng.keys.some((x) => x.startsWith('points.pushkara.'))
      const puKey = (p) => (keyed ? `points.pushkara.${p}` : p !== 'As' && eng.d9.includes(p) ? `vargas.D9.${p}` : 'points')
      const puWant = (p) => (keyed ? k.has(puKey(p)) : k.has('points') && k.has(puKey(p)))
      const puSeen = []
      const puWrong = []
      for (const code of ['Su', 'Mo', 'Sa']) {
        await focusGraha(code)
        const d9 = await ins.evaluate((el) => {
          const term = el.querySelector('[data-d9-term="pushkara"]')
          return term ? { marked: !!term.closest('.vy'), dotted: getComputedStyle(term.closest('.vy') ?? term).textDecorationStyle === 'dotted' } : null
        })
        const has = eng.pushkara[code] === true
        puSeen.push(`${code} ${d9 ? (d9.marked ? 'puṣkara marked' : 'puṣkara plain') : 'no puṣkara'}`)
        if (!!d9 !== has || (d9 && (d9.marked !== puWant(code) || d9.dotted !== puWant(code)))) puWrong.push(`${code} D9 (key ${puKey(code)} ${puWant(code) ? 'open' : 'certain'})`)
      }
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      const puRow = await ins.locator('[data-sec="points"]').evaluate((s) => {
        const dd = [...s.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Puṣkara')?.nextElementSibling
        const txt = (x) => (x ? x.textContent.replace(/\s+/g, ' ').trim() : null)
        return dd
          ? {
              whole: dd.classList.contains('vy'),
              marked: [...dd.querySelectorAll(':scope > span > .vy')].map((x) => x.textContent.replace(/, varies with birth time$/, '')),
              dotted: [...dd.querySelectorAll(':scope > span > .vy')].every((x) => getComputedStyle(x).textDecorationStyle === 'dotted'),
              may: txt(dd.querySelector('[data-pushkara-may]')),
              // the joiners' aside in the varies mark (one rule for every "may come at another hour" aside, the Related
              // note's included: U3.md §3.1, cohesion U3-q2 item 3): its words whole under one mark, dotted, titled
              mayMark: (() => {
                const m = dd.querySelector('[data-pushkara-may] > .vy')
                if (!m) return null
                const cs = getComputedStyle(m)
                return { whole: txt(m) === txt(dd.querySelector('[data-pushkara-may]')), dotted: cs.textDecorationStyle === 'dotted' && cs.textDecorationLine.includes('underline'), title: m.getAttribute('title') }
              })(),
              at: txt(dd.querySelector('[data-pushkara-at]')),
              // the working moment's `at local noon` is certain: no mark, no rule reaching it
              atMarked: (() => {
                const a = dd.querySelector('[data-pushkara-at]')
                if (!a) return null
                for (let e = a; e && e !== dd; e = e.parentElement) if (getComputedStyle(e).textDecorationLine.includes('underline')) return true
                return a.querySelector('.vy') !== null
              })(),
              text: txt(dd),
            }
          : null
      })
      // after the list: by the per-point keys, the points the day brings into a puṣkara navāṃśa at other hours; without
      // them, where any point outside may change (a navāṃśa change can keep a graha outside: Venus here), the list is the
      // working moment's (`at local noon`) and no joiner is named
      const members = Object.keys(eng.pushkara).filter((p) => eng.pushkara[p])
      const joiners = Object.keys(eng.pushkara).filter((p) => !eng.pushkara[p] && puWant(p))
      const asideOk = !puRow
        ? false
        : keyed
          ? puRow.at === null &&
            (joiners.length
              ? puRow.may === `${joiners.join(', ')} at other birth times` &&
                puRow.mayMark?.whole === true &&
                puRow.mayMark.dotted &&
                puRow.mayMark.title === PUSHKARA_MAY_TITLE
              : puRow.may === null)
          : puRow.may === null && puRow.at === (joiners.length ? `at ${eng.anchor === 'sunrise' ? 'sunrise' : 'local noon'}` : null) && puRow.atMarked !== true
      const rowOk = !!puRow && !puRow.whole && puRow.dotted && puRow.marked.join() === members.filter(puWant).join() && asideOk
      if (!rowOk) puWrong.push(`the Puṣkara row (${JSON.stringify(puRow)})`)
      ctx.check(
        eng.pushkara.Su === true && eng.pushkara.Sa === true && eng.pushkara.Mo === true && !puWant('Su') && !puWant('Sa') && puWant('Mo') && puWrong.length === 0,
        `unknown time: each puṣkara navāṃśa marked by ${keyed ? 'its own key' : 'its graha’s D9 key (the engine has no per-point keys)'}, the Sun’s and Saturn’s plain (one navāṃśa all day), the Moon’s marked (${puSeen.join(', ')}; the row “${puRow?.text}”${puRow?.whole ? ' greyed whole' : ''}${puRow?.mayMark ? `; the aside “${puRow.may}” ${puRow.mayMark.dotted ? 'dotted' : 'not dotted'}, title “${puRow.mayMark.title}”` : puRow?.at ? `; the aside “${puRow.at}” ${puRow.atMarked ? 'marked' : 'plain'}` : ''})${puWrong.length ? `; wrong: ${puWrong.join('; ')}` : ''}`,
      )
      // W8 (U3-f2 QA items 1–4): the From Sun, Bhāva, Avasthā, Motion and Latitude rows grey each part by the key of the
      // fact it states (planetFacts `cellVaryKeys`, `stateTagVaryKeys`, `orbVaryKey`, `avasthaVaryKey`), never the row
      // whole: on this day the Moon enters combustion (its `combust` dotted, its `orb 12°`, the rule's constant, plain),
      // Jupiter's `clear of 11° orb` and `retrograde` are plain (certain all day); under R-K a distance from the Sun is the
      // day's range (plain, holding the engine's distance at each half hour) and Jupiter's daily motion, which the engine
      // gives no day range of, reads `undetermined` in the Varies mark (R-U: the word is its own screen-reader words); the Sun's `Mīna · lord Ju`, Bālādi
      // Mṛta and Jāgradādi Svapna are plain beside its dotted bhāva, Dīptādi (`bphs45`: Dīna, Vikala once the Moon joins
      // it) and Tārā, and a node's latitude (`a node: on the ecliptic`) is plain. The Latitude is the engine's range over
      // the day (unknown-time §8 `latLo` to `latHi`, each at the angle rule; IN-bhavesha §6.9 T-STATE, S17-A5: never the
      // noon `bodies.<P>.lat`), one value where both ends print alike, its side where the range crosses the ecliptic
      // (residue item 1, W14: the Sun's −0.19″ … −0.05″ reads `0°00′00″ on the ecliptic` all day, plain; Jupiter's
      // `+1°19′01″ to +1°19′03″` is dotted as one figure, `north of ecliptic` all day plain). Every greyed
      // part is dotted and says "varies" (`undetermined` says it in its word); the expected marks come from the engine's
      // keys, the day's facts asserted too.
      const w8 = []
      const w8Wrong = []
      // the latitude's whole seconds at both ends of the day (the angle rule truncates toward zero, so 0 for both of the
      // Sun's), read from the engine's range; no range: varies, as the inspector reads it
      const latSec = (x) => Math.trunc(x * 3600)
      const latVaries = (code) => {
        const a = eng.arcs[code]
        if (a?.latLo === undefined || a.latHi === undefined) return !['Ra', 'Ke'].includes(code)
        return latSec(a.latLo) !== latSec(a.latHi)
      }
      const w8Row = async (code, key) => {
        await focusGraha(code)
        const r = await kvRuns(ins, key)
        w8.push(`${code} ${key} “${r?.words}”${r?.whole ? ' greyed whole' : ''} [${r?.marked.join(' | ')}]`)
        if (!r || r.whole || !r.ruled || r.unsaid.some((t) => t !== 'undetermined')) w8Wrong.push(`${code} ${key}: ${JSON.stringify(r)}`)
        return r ?? { whole: true, words: '', marked: [], states: [] }
      }
      const moSun = await w8Row('Mo', 'From Sun')
      const moWant = ['combust', ...(k.has('dignity.combustion.Mo.orb') ? ['12°'] : [])]
      if (!holdsDay(/^(\S+) · combust · orb 12°$/.exec(moSun.words)?.[1], sunDay.Mo) || moSun.marked.join() !== moWant.join()) w8Wrong.push(`Mo From Sun: “${moSun.words}” marked ${moSun.marked.join(' | ')}, want the day's range plain, holding the engine's ${sampledSpan(sunDay.Mo)}, and ${moWant.join(', ')} marked`)
      const juSun = await w8Row('Ju', 'From Sun')
      const juWant = [...(k.has('dignity.combustion.Ju') ? ['clear of'] : []), ...(k.has('dignity.combustion.Ju.orb') ? ['11°'] : [])]
      if (!holdsDay(/^(\S+) · clear of 11° orb$/.exec(juSun.words)?.[1], sunDay.Ju) || juSun.marked.join() !== juWant.join()) w8Wrong.push(`Ju From Sun: “${juSun.words}” marked ${juSun.marked.join(' | ')}, want the day's range plain, holding the engine's ${sampledSpan(sunDay.Ju)}${juWant.length ? `, and ${juWant.join(', ')} marked` : ', nothing marked'}`)
      const suBh = await w8Row('Su', 'Bhāva')
      const suBhWant = k.has('bodies.Su.sign') ? ['Mīna', 'lord Ju'] : []
      const suBhNum = /^(\d+) Mīna · lord Ju\b/.exec(suBh.words)?.[1]
      // the calita, where the Sun has one: `calita N` marked by the cusps' key, the house system's name after it plain
      // (W14: `(Śrīpati)` was inside the mark; it never varies, as the Bhāva hero's `· Śrīpati` writes it). The stale
      // check let any marked unit that opened with `calita ` pass, so the name inside the mark went unseen.
      const suCalita = / · (calita \d+) \(([^)]+)\)$/.exec(suBh.words)
      const suCalitaWant = suCalita && k.has('houses') ? [suCalita[1]] : []
      if (!suBhNum || suBh.marked[0] !== suBhNum || suBh.marked.slice(1).join() !== [...suBhWant, ...suCalitaWant].join() || (suCalita && suBh.marked.some((x) => x.includes(suCalita[2])))) w8Wrong.push(`Su Bhāva: marked ${suBh.marked.join(' | ')}, want ${suBhNum} alone${suBhWant.length ? ` and ${suBhWant.join(', ')}` : ''}${suCalitaWant.length ? `, then ${suCalitaWant[0]} without its house system` : ''}`)
      // the Moon's calita (10 beside its rāśi 9 on this chart): the marked unit is exactly `calita 10`
      const moBh = await w8Row('Mo', 'Bhāva')
      const moCalita = / · (calita \d+) \(([^)]+)\)$/.exec(moBh.words)
      if (!moCalita || !k.has('houses') || moBh.marked.at(-1) !== moCalita[1] || moBh.marked.some((x) => x.includes(moCalita[2]))) w8Wrong.push(`Mo Bhāva: “${moBh.words}” marked ${moBh.marked.join(' | ')}, want its last mark “calita N” alone, the house system plain`)
      const suAv = await w8Row('Su', 'Avasthā')
      // each state by the Sun's own key of its scheme (planetFacts `avasthaVaryKey`): the engine keys Jāgradādi and
      // Dīptādi per graha and raises a scheme's record key exactly with one of its grahas' keys (unknown-time UT-7.2), so
      // the record says nothing of the Sun's state (it read the record while the engine raised it for every graha)
      const avKey = (scheme) => `avasthas.${{ Bālādi: 'baladi', Jāgradādi: 'jagradadi', Dīptādi: 'deeptadi' }[scheme]}.Su`
      for (const kind of ['jagradadi', 'deeptadi']) {
        const own = eng.keys.filter((x) => x.startsWith(`avasthas.${kind}.`))
        if (k.has(`avasthas.${kind}`) !== own.length > 0) w8Wrong.push(`the ${kind} record key ${k.has(`avasthas.${kind}`) ? 'listed' : 'not listed'} beside its grahas' keys [${own.join(', ')}]`)
      }
      const avWrong = suAv.states.filter((s) => s.vy !== k.has(avKey(s.scheme)))
      const taraVy = suAv.marked.includes('Tārā Janma')
      if (suAv.states.length < 2 || avWrong.length || taraVy !== k.has('tara.Su') || !suAv.states.some((s) => s.scheme === 'Bālādi' && s.name === 'Mṛta' && !s.vy)) w8Wrong.push(`Su Avasthā: ${suAv.states.map((s) => `${s.scheme} ${s.name}${s.vy ? ' greyed' : ''}`).join(', ')}; Tārā ${taraVy ? 'greyed' : 'plain'}`)
      const juMo = await w8Row('Ju', 'Motion')
      const juMoWant = ['undetermined', ...(k.has('bodies.Ju.motion') ? ['retrograde'] : [])]
      if (juMo.words !== 'undetermined · retrograde' || juMo.marked.join() !== juMoWant.join()) w8Wrong.push(`Ju Motion: “${juMo.words}” marked ${juMo.marked.join(' | ')}, want ${juMoWant.join(', ')}`)
      const raLat = await w8Row('Ra', 'Latitude')
      if (raLat.words !== 'a node: on the ecliptic' || raLat.marked.length) w8Wrong.push(`Ra Latitude: “${raLat.words}” [${raLat.marked.join(' | ')}]`)
      const suLat = await w8Row('Su', 'Latitude')
      if (suLat.words !== '0°00′00″ on the ecliptic' || suLat.whole || suLat.marked.length) w8Wrong.push(`Su Latitude: “${suLat.words}”${suLat.whole ? ' greyed whole' : ''} [${suLat.marked.join(' | ')}]`)
      // an end of the day's latitude at the angle rule (truncated toward zero to the second, its sign written)
      const latAt = (x) => {
        const t = Math.trunc(Math.abs(x) * 3600)
        return `${t === 0 ? '' : x < 0 ? '−' : '+'}${Math.floor(t / 3600)}°${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}′${String(t % 60).padStart(2, '0')}″`
      }
      // Jupiter's and the Moon's ends print apart: the day's range from the engine's ends, dotted as one figure, the side
      // plain (the Moon's −2°22′35″ to −1°03′55″, truncated, south all day)
      for (const [code, side] of [
        ['Ju', 'north'],
        ['Mo', 'south'],
      ]) {
        const r = await w8Row(code, 'Latitude')
        const fig = `${latAt(eng.arcs[code]?.latLo)} to ${latAt(eng.arcs[code]?.latHi)}`
        if (r.words !== `${fig} ${side} of ecliptic` || r.marked.join(' | ') !== fig) w8Wrong.push(`${code} Latitude: “${r.words}” [${r.marked.join(' | ')}], want the day's range “${fig}” dotted, “${side} of ecliptic” plain`)
      }
      const latRange = (code) => `${code} ${(eng.arcs[code]?.latLo * 3600).toFixed(4)}″ … ${(eng.arcs[code]?.latHi * 3600).toFixed(4)}″`
      w8.push(`latitude ranges ${['Su', 'Mo', 'Ju'].map(latRange).join(', ')}`)
      ctx.check(
        k.has('dignity.combustion.Mo') && !k.has('dignity.combustion.Mo.orb') && !k.has('dignity.combustion.Ju') && !k.has('bodies.Su.sign') && !k.has('avasthas.baladi.Su') && k.has('tara.Su') && !k.has('bodies.Ju.motion') && eng.retro.Ju && !latVaries('Su') && latVaries('Mo') && latVaries('Ju') && w8Wrong.length === 0,
        `unknown time: the From Sun, Bhāva, Avasthā, Motion and Latitude rows grey each part by its own key, dotted and said, no noon distance or motion (R-K, R-U) (${w8.join('; ')})${w8Wrong.length ? `; wrong: ${w8Wrong.join(' | ')}` : ''}`,
      )
      // W14: the birth pañcāṅga's Sunrise row marks the time alone. The time is the birth's Vedic day's sunrise, which the
      // birth time decides (`panchanga.sun`: before 06:19 the 15th's 06:19:54, after it the 16th's 06:19:15); the
      // convention's name beside it (`Hindu geometric`) is the setting and never varies (it was dotted with the time).
      {
        const clr = ins.getByRole('button', { name: /^Clear/ })
        if (await clr.count()) await clr.click()
        await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
        const sr = await kvRuns(ins, 'Sunrise')
        const time = /^(\d\d:\d\d(?: [−+]1d)?) Hindu geometric$/.exec(sr?.words ?? '')?.[1]
        ctx.check(
          k.has('panchanga.sun') && !!sr && !sr.whole && sr.ruled && sr.said && !!time && sr.marked.join(' | ') === time,
          `unknown time: the birth pañcāṅga's Sunrise row marks its time alone, dotted and said, “Hindu geometric” plain (“${sr?.words}”${sr?.whole ? ' greyed whole' : ''} [${sr?.marked.join(' | ')}]; panchanga.sun ${k.has('panchanga.sun') ? 'open' : 'decided'})`,
        )
      }
      // W14 (the Moon's Śatru): a D1 dignity is marked only where its label can read otherwise over the day. On this day
      // the Moon is Śatru at every hour: in Aq (Saturn's sign) until 20:04, then in Pi (Jupiter's), and both lords stand
      // in Le, the 7th and the 6th from it, temporal enemies and natural neutrals: compound enemy either way. So the
      // engine leaves `vargas.D1.Mo.dignity` decided (it raised the key whenever the Moon changed sign, and the table's
      // cell and the inspector's row were dotted), and the Moon's Dignity cell and row are plain. The independent reading
      // is the engine at known times, 25 instants of the day (00:00 … 23:00 and 23:59): a graha whose D1 dignity reads
      // otherwise at two of them must have its key (a key with every sample alike is allowed: a change between samples).
      const digHours = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === nm)?.id
        const input = (await api.loadChart(id)).value.input
        const calc = (await api.getSettings()).value.calc
        const out = []
        for (const [hour, minute] of [...Array.from({ length: 24 }, (_, h) => [h, 0]), [23, 59]]) {
          const r = await api.computeChart({ input: { ...input, timeKnown: true, dateTime: { ...input.dateTime, hour, minute, second: 0 } }, settings: calc })
          if (!r.ok) throw new Error(r.error.message)
          const d1 = r.value.vargas.charts.D1.positions
          out.push({ at: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, moSign: r.value.bodies.Mo.sign, lords: [r.value.bodies.Sa.sign, r.value.bodies.Ju.sign], dig: Object.fromEntries(Object.entries(d1).map(([p, x]) => [p, x?.dignity?.display ?? null])) })
        }
        return out
      }, UT_NAME)
      const digWrong = []
      for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']) {
        const seen = new Set(digHours.map((h) => h.dig[p]))
        if (seen.size > 1 && !k.has(`vargas.D1.${p}.dignity`)) digWrong.push(`${p} reads ${[...seen].join(' / ')} over the day, its key absent`)
      }
      const moDigs = new Set(digHours.map((h) => h.dig.Mo))
      const moSigns = [...new Set(digHours.map((h) => h.moSign))]
      const lordSigns = [...new Set(digHours.flatMap((h) => h.lords))]
      const moDigCell = await canvas(page)
        .locator('table.planets tbody tr:has([data-graha="Mo"])')
        .evaluate((tr, i) => {
          const td = tr.querySelectorAll('td')[i]
          const cs = getComputedStyle(td)
          const marks = [td, ...td.querySelectorAll('*')].filter((e) => e.classList.contains('vy') || (getComputedStyle(e).textDecorationLine.includes('underline') && getComputedStyle(e).textDecorationStyle === 'dotted'))
          return { text: td.textContent.replace(/\s+/g, ' ').trim(), marks: marks.length, said: /varies with birth time/.test(td.textContent), dotted: cs.textDecorationStyle === 'dotted' && cs.textDecorationLine.includes('underline') }
        }, COLS.indexOf('dig'))
      await focusGraha('Mo')
      const moDigRow = await kvRuns(ins, 'Dignity')
      ctx.check(
        !k.has('vargas.D1.Mo.dignity') && moDigs.size === 1 && moDigs.has('enemy') && moSigns.join() === '10,11' && lordSigns.join() === '4' && digWrong.length === 0 && moDigCell.text === 'Śatru' && moDigCell.marks === 0 && !moDigCell.said && !moDigCell.dotted && !!moDigRow && !moDigRow.whole && moDigRow.marked.length === 0 && moDigRow.words === 'Śatru enemy',
        `unknown time: the Moon's Śatru, the same at every hour (Moon in ${moSigns.map((s) => SIGN_EN[s]).join(' then ')}, its lords in ${lordSigns.map((s) => SIGN_EN[s]).join(', ')}; ${digHours.length} instants read ${[...moDigs].join(' / ')}), is plain: key vargas.D1.Mo.dignity ${k.has('vargas.D1.Mo.dignity') ? 'listed' : 'absent'}, the table's cell “${moDigCell.text}” (${moDigCell.marks} marks${moDigCell.said ? ', said varies' : ''}), the inspector's row “${moDigRow?.words}”${moDigRow?.whole ? ' greyed whole' : ''} [${moDigRow?.marked.join(' | ') ?? ''}]; every graha whose D1 dignity reads otherwise between the hours has its key${digWrong.length ? `; wrong: ${digWrong.join(' | ')}` : ''}`,
      )
      // Residue item 2 (W8, W14): the Graha focus's Related chips and note mark each part by the key of the row it
      // repeats, never a chip whole or a label (they marked nothing but the MD chip, whole, while the rows above dotted
      // the same facts): the Bhāva and Owns numbers by `houses`, an Aspects number by `lagna` or the graha's sign, an
      // aspected sign and the Dispositor by `bodies.<P>.sign`, the Star lord by `bodies.<P>.nakshatra`, the MD's years by
      // `dashas.vimshottari`; an owned sign never. The note's clauses where they can read otherwise over the day: the
      // Moon's (its own sign open: Aq, Pi from 20:04) and Jupiter's full dṛṣṭis (the Moon's 7th from Aq falls on Le; from
      // Pi, the 6th, nothing does), not Jupiter's partial ones (the Moon casts no partial dṛṣṭi on Le from either sign).
      // The expected chips are written out from the engine's chart (houses, nakṣatra lords, dṛṣṭi records; the sign lords
      // and own signs, the convention, written out here); each mark dotted and titled, at 1440 in both themes.
      const relEng = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const f = await api.loadChart((await api.listCharts()).value.find((x) => x.name === nm)?.id)
        const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
        if (!r.ok) throw new Error(r.error.message)
        const c = r.value
        const LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju']
        const OWN = { Mo: [3], Ju: [8, 11] }
        const AB = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
        const hf = (from, to) => ((((to - from) % 12) + 12) % 12) + 1
        const cusps = c.houses.wholeSign.cuspSigns
        return Object.fromEntries(
          ['Mo', 'Ju'].map((p) => {
            const sg = c.bodies[p].sign
            return [
              p,
              {
                sign: sg,
                house: c.houses.houseOf[p],
                aspects: c.dignity.grahaAspects.filter((a) => a.from === p && a.grade === 1).map((a) => ({ n: hf(c.lagna.sign, a.toSign), ab: AB[a.toSign] })),
                starLord: c.bodies[p].nakshatra.lord,
                dispositor: LORD[sg],
                owns: OWN[p].map((o) => ({ n: cusps.indexOf(o) + 1, ab: AB[o] })).sort((a, b) => a.n - b.n),
                full: c.dignity.grahaAspects.filter((a) => a.toSign === sg && a.grade === 1 && a.from !== p).map((a) => a.from),
                partial: c.dignity.grahaAspects.filter((a) => a.toSign === sg && a.grade < 1 && a.from !== p).map((a) => a.from),
                partialGrades: Object.fromEntries(c.dignity.grahaAspects.filter((a) => a.toSign === sg && a.grade < 1 && a.grade > 0 && a.from !== p).map((a) => [a.from, a.grade])),
              },
            ]
          }),
        )
      }, UT_NAME)
      const relMarks = () =>
        ins.locator('.ins-view').evaluate((root) => {
          const TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'
          const seen = (x) => {
            const c = x.cloneNode(true)
            c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
            return c.textContent.replace(/\s+/g, ' ').trim()
          }
          const ruled = (v) => {
            const cs = getComputedStyle(v)
            return cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted' && v.getAttribute('title') === TITLE && [...v.children].some((x) => x.classList.contains('visually-hidden') && x.textContent === ', varies with birth time')
          }
          const sec = [...root.querySelectorAll('.ins-sec')].find((x) => x.querySelector('.related'))
          return {
            chips: [...sec.querySelectorAll('.related .rchip')].map((chip) => {
              const label = [...chip.children].find((x) => !x.classList.contains('sw'))
              return {
                label: label?.textContent.trim() ?? '',
                words: seen(chip),
                marks: [...chip.querySelectorAll('.vy')].map(seen),
                // the chip whole, or its label, inside a mark (or holding one)
                whole: chip.classList.contains('vy') || !label || !!label.closest('.vy') || !!label.querySelector('.vy'),
                ok: [...chip.querySelectorAll('.vy')].every(ruled),
              }
            }),
            note: {
              words: seen(sec.querySelector('.rel-note')),
              marks: [...sec.querySelectorAll('.rel-note .vy:not([data-aspect-may])')].map(seen),
              ok: [...sec.querySelectorAll('.rel-note .vy:not([data-aspect-may])')].every(ruled),
              // the aside for a dṛṣṭi another hour may bring: dotted, titled with its own words, its words said as seen
              may: [...sec.querySelectorAll('.rel-note .vy[data-aspect-may]')].map((v) => {
                const cs = getComputedStyle(v)
                return { words: seen(v), ruled: cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted', title: v.getAttribute('title') ?? '' }
              }),
            },
          }
        })
      // W14: the note decides each graha of each clause on its own (`Mo, Me, Ke` on Jupiter was dotted as one list,
      // though Me and Ke cast the 7th on Le at every hour). The independent reading is the engine at known times, 25
      // instants of the day (00:00 … 23:00 and 23:59): the dṛṣṭi records on the focus graha's sign at each. A graha of
      // the working moment's full list is marked where its grade is not 1 at some instant, one of its partial list where
      // its grade differs at some instant; a graha the working moment does not list in a clause that casts that kind at
      // some instant makes one marked aside after the note (the Moon: Jupiter's and Saturn's ¾ on Pi after 20:04).
      const relHours = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const f = await api.loadChart((await api.listCharts()).value.find((x) => x.name === nm)?.id)
        const calc = (await api.getSettings()).value.calc
        const out = { Mo: [], Ju: [] }
        for (const [hour, minute] of [...Array.from({ length: 24 }, (_, h) => [h, 0]), [23, 59]]) {
          const r = await api.computeChart({ input: { ...f.value.input, timeKnown: true, dateTime: { ...f.value.input.dateTime, hour, minute, second: 0 } }, settings: calc })
          if (!r.ok) throw new Error(r.error.message)
          for (const p of ['Mo', 'Ju']) out[p].push(Object.fromEntries(r.value.dignity.grahaAspects.filter((a) => a.toSign === r.value.bodies[p].sign && a.from !== p && a.grade > 0).map((a) => [a.from, a.grade])))
        }
        return out
      }, UT_NAME)
      const GRADE = { 0.25: '¼', 0.5: '½', 0.75: '¾' }
      const ORDER = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
      const isPartial = (g) => g > 0 && g < 1
      const noteWant = Object.fromEntries(
        ['Mo', 'Ju'].map((p) => {
          const e = relEng[p]
          const g0 = (q) => (e.full.includes(q) ? 1 : (e.partialGrades[q] ?? 0))
          const days = relHours[p]
          const fullMarks = e.full.filter((q) => days.some((d) => d[q] !== 1))
          const partialMarks = e.partial.filter((q) => days.some((d) => d[q] !== e.partialGrades[q]))
          const fullMay = e.full.length > 0 && days.some((d) => ORDER.some((q) => d[q] === 1 && g0(q) !== 1))
          const partialMay = days.some((d) => ORDER.some((q) => isPartial(d[q] ?? 0) && !isPartial(g0(q))))
          const aside = !fullMay && !partialMay ? null : `${fullMay || e.partial.length ? `Other ${fullMay ? (partialMay ? 'full and partial' : 'full') : 'partial'}` : 'Partial'} dṛṣṭi at other birth times`
          return [p, { marks: [...fullMarks, ...partialMarks.map((q) => `${q} ${GRADE[e.partialGrades[q]]}`)], aside }]
        }),
      )
      const relSeen = []
      const relWrong = []
      for (const code of ['Mo', 'Ju']) {
        await focusGraha(code)
        const e = relEng[code]
        const signK = k.has(`bodies.${code}.sign`)
        const want = [
          { label: 'Bhāva', marks: k.has('houses') ? [String(e.house)] : [] },
          ...e.aspects.map((a) => ({ label: 'Aspects', marks: [...(k.has('lagna') || signK ? [String(a.n)] : []), ...(signK ? [a.ab] : [])] })),
          { label: 'Star lord', marks: k.has(`bodies.${code}.nakshatra`) ? [e.starLord] : [] },
          { label: 'Dispositor', marks: signK ? [e.dispositor] : [] },
          ...e.owns.map((o) => ({ label: 'Owns', marks: k.has('houses') ? [String(o.n)] : [] })),
          { label: 'MD', marks: k.has('dashas.vimshottari') ? ['years'] : [] },
        ]
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          const r = await relMarks()
          const tag = `${code} ${theme.replace('parchment-', '')}`
          relSeen.push(`${tag}: ${r.chips.map((c) => `${c.words} [${c.marks.join(' | ')}]`).join('; ')}; note “${r.note.words}” [${r.note.marks.join(' | ')}]`)
          const got = r.chips.map((c) => ({ label: c.label, marks: c.label === 'MD' ? c.marks.map((m) => (/^\d{4}–\d{4}$/.test(m) ? 'years' : m)) : c.marks }))
          if (JSON.stringify(got) !== JSON.stringify(want)) relWrong.push(`${tag} chips ${JSON.stringify(got)}, want ${JSON.stringify(want)}`)
          if (!r.chips.every((c) => c.ok && !c.whole)) relWrong.push(`${tag}: a chip mark not dotted, titled and said, or a chip or its label marked`)
          const nw = noteWant[code]
          if (r.note.marks.join(' | ') !== nw.marks.join(' | ') || !r.note.ok || r.note.marks.some((m) => /listed, not drawn|dṛṣṭi from|Partial|,/.test(m))) relWrong.push(`${tag} note “${r.note.words}” marks [${r.note.marks.join(' | ')}], want [${nw.marks.join(' | ')}] (each graha on its own)`)
          const may = r.note.may
          if (may.length !== (nw.aside ? 1 : 0) || (nw.aside && (may[0].words !== nw.aside || !may[0].ruled || !/^The birth time is unknown: at another birth time /.test(may[0].title) || !r.note.words.endsWith(`${nw.aside}.`)))) relWrong.push(`${tag} note's aside ${JSON.stringify(may)}, want ${nw.aside ? `“${nw.aside}”, dotted and titled, the note's last words` : 'none'}`)
          await ctx.shot(`overview-unknown-time-1440-${theme.replace('parchment-', '')}-related-${code}`, ins.locator('.ins-sec').filter({ has: page.locator('.related') }))
        }
        await ctx.setTheme('parchment-light')
      }
      ctx.check(
        k.has('bodies.Mo.sign') && !k.has('bodies.Ju.sign') && k.has('bodies.Mo.nakshatra') && !k.has('bodies.Ju.nakshatra') && relEng.Mo.sign === 10 && relEng.Ju.sign === 4 && relEng.Ju.full.includes('Mo') && !relEng.Ju.partial.includes('Mo') && noteWant.Ju.marks.join() === 'Mo' && noteWant.Mo.marks.join() === 'Ju,Sa,Ra' && noteWant.Mo.aside !== null && relWrong.length === 0,
        `unknown time (1440, both themes): the Related chips and note mark each part by its own key, each graha of the note on its own as the engine reads it over 25 instants of the day (Mo [${noteWant.Mo.marks.join(', ')}]${noteWant.Mo.aside ? ` + “${noteWant.Mo.aside}”` : ''}; Ju [${noteWant.Ju.marks.join(', ')}]${noteWant.Ju.aside ? ` + “${noteWant.Ju.aside}”` : ''}), dotted and titled, and nothing else (${relSeen.join(' || ')})${relWrong.length ? `; wrong: ${relWrong.join(' | ')}` : ''}`,
      )
      // the D9 rows as drawn: the Sun's puṣkara navāṃśa plain beside its plain D9 sign, the Moon's dotted; the section
      // above them holds the rows W8 greys part by part (Jupiter's From Sun and Motion with them)
      for (const w of [1440, 1280]) {
        await setWindow(ctx, w, 900)
        for (const code of ['Su', 'Mo', 'Ju']) {
          await focusGraha(code)
          const d9Sec = ins.locator('.ins-sec').filter({ has: page.locator('dt', { hasText: /^D9$/ }) })
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.evaluate(() => document.fonts.ready)
            await ctx.shot(`overview-unknown-time-${w}-${theme.replace('parchment-', '')}-d9-${code}`, d9Sec)
          }
        }
        await ctx.setTheme('parchment-light')
      }
      await setWindow(ctx, 1440, 900)
      // W10: once a Viṃśottarī seed is picked, the Daśā view draws its tree, so the Moon's Why step names that seed as the
      // time bar's chain and the Daśā view's note do (it said "the Daśā view lists the day's candidates" whatever the pick).
      await focusGraha('Mo')
      const before = await ins.locator('[data-unknown="seed"] .q').evaluate((x) => x.textContent.replace(/\s+/g, ' ').trim())
      await ctx.openTab('Daśās')
      const cands = await ctx
        .panel()
        .locator('.dx-cand')
        .evaluateAll((bs) => bs.map((b) => ({ id: b.dataset.cand, key: (b.querySelector('.k')?.textContent ?? '').trim(), working: !!b.querySelector('.nowtag') })))
      const pick = cands.find((x) => !x.working) ?? cands[0]
      await ctx.panel().locator(`.dx-cand[data-cand="${pick.id}"]`).click()
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor()
      const pickedName = await ctx
        .panel()
        .locator('.dx-notes li')
        .evaluateAll((ls) => ls.map((l) => /Seed picked: (.+?), the Moon in /.exec(l.textContent.replace(/\s+/g, ' '))?.[1]).find(Boolean) ?? null)
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
      await focusGraha('Mo')
      const after = await ins.locator('[data-unknown="seed"]').evaluate((li) => ({ text: li.querySelector('.q').textContent.replace(/\s+/g, ' ').trim(), seed: li.getAttribute('data-seed') }))
      const chainAfter = await page.locator('.timebar .chain .chain-unk .cu-2').evaluate((x) => x.textContent.replace(/\s+/g, ' ').trim()).catch(() => null)
      const seedLord = pick.id.replace(/^vimshottari:([A-Za-z]+)@.*$/, '$1')
      ctx.check(
        /lists the day’s candidates\.$/.test(before) &&
          !!pickedName &&
          after.seed === seedLord &&
          after.text === `The Viṃśottarī seed varies with the birth time; the Daśā view draws seed ${pick.key} (${pickedName}), one of ${eng.vimSeeds.length} for the day.` &&
          chainAfter === `Viṃśottarī seed ${pick.key} · periods in Daśā`,
        `unknown time, a seed picked in Daśā: the Moon's Why step names it as the time bar and the Daśā view do (before “${before}”; after “${after.text}”; the bar “${chainAfter}”; the view's note “${pickedName}”)`,
      )
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ins.locator('[data-unknown="seed"]').evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await ctx.shot(`overview-unknown-time-seed-picked-${theme.replace('parchment-', '')}`, ins.locator('[data-unknown="seed"]'))
      }
      await ctx.setTheme('parchment-light')
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()

      // W8 / W14 (w2r #23): the Bhāva focus marks each fact by the engine's key of what it states, and nothing else. It
      // marked nothing, though the house's sign, lord, occupants, cusps, dṛṣṭis and Sarvāṣṭaka all follow the Lagna. The
      // oracle is the engine's chart: the keys it lists (`lagna`, `houses`, `ashtakavarga`), the house's sign, lord (and
      // whether it is combust), occupants and dṛṣṭis (the partial ones as the row writes them), and its Sarvāṣṭaka count.
      const bhEng = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const f = await api.loadChart((await api.listCharts()).value.find((x) => x.name === nm)?.id)
        const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
        if (!r.ok) throw new Error(r.error.message)
        const c = r.value
        const sign = c.houses.wholeSign.cuspSigns[0]
        // the sign lords (the convention, written out here)
        const LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju']
        const lord = LORD[sign]
        const G = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
        const aspects = c.dignity.grahaAspects.filter((a) => a.toSign === sign)
        return {
          keys: c.indeterminate ?? [],
          sign,
          // the sign's Latin abbreviation (the convention, written out here)
          signAb: ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'][sign],
          lord,
          lordHouse: c.houses.houseOf[lord],
          lordCombust: c.dignity.combustion[lord]?.combust === true,
          // the lord's longitude over the day (UT-8), which its row gives as a range (R-K)
          lordArc: c.unknownTime?.arcs?.[lord] ?? null,
          occupants: G.filter((p) => c.bodies[p].sign === sign),
          full: aspects.filter((a) => a.grade === 1).length,
          partial: aspects.filter((a) => a.grade < 1).length,
          // the partial dṛṣṭis as the row writes them (`Su ¾ · Mo ½`; the quarter glyphs, the convention)
          partialText: aspects
            .filter((a) => a.grade < 1)
            .map((a) => `${a.from} ${{ 0.25: '¼', 0.5: '½', 0.75: '¾' }[a.grade]}`)
            .join(' · '),
          sav: c.ashtakavarga.sav[sign],
          // the Calita row as written (residue item 4, W15): the bhāva's chalit grahas and whether they are the rāśi
          // occupants; none there, the occupants that move out (`Su moves to 2`); neither, the empty token alone (it
          // read `— same as rāśi`, a dash and a comparison of two empty lists)
          calita: (() => {
            const ch = G.filter((p) => c.houses.chalit.bhavaOf[p] === 1)
            const occ = G.filter((p) => c.bodies[p].sign === sign)
            if (ch.length) return `${ch.join(', ')} ${ch.join() === occ.join() ? 'same as rāśi' : 'differs from rāśi'}`
            const out = occ.filter((p) => c.houses.chalit.bhavaOf[p] !== undefined && c.houses.chalit.bhavaOf[p] !== 1)
            return out.length ? out.map((p) => `${p} moves to ${c.houses.chalit.bhavaOf[p]}`).join(', ') : '—'
          })(),
        }
      }, UT_NAME)
      const bk = new Set(bhEng.keys)
      const bhMarks = () =>
        ins.locator('.ins-view').evaluate((root, undetTitle) => {
          const seen = (x) => {
            const c = x.cloneNode(true)
            c.querySelectorAll('.visually-hidden').forEach((e) => e.remove())
            return c.textContent.replace(/\s+/g, ' ').trim()
          }
          const where = (v) => {
            const dd = v.closest('dd')
            if (dd) return `dd ${dd.previousElementSibling?.textContent.replace(/\s+/g, ' ').trim()}`
            return v.closest('.pos') ? 'pos' : v.closest('.pos-sub') ? 'pos-sub' : v.closest('.rchip') ? 'chip' : v.closest('.rel-note') ? 'note' : v.closest('.nm, .hnum') ? 'name' : 'other'
          }
          return {
            marks: [...root.querySelectorAll('.vy')].map((v) => {
              const cs = getComputedStyle(v)
              return {
                at: where(v),
                whole: v.tagName === 'DD',
                t: seen(v),
                dotted: cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted',
                // a value shown, the varies mark's title; R-U's `undetermined` (no value shown), its own
                titled: v.getAttribute('title') === (seen(v) === 'undetermined' ? undetTitle : 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'),
              }
            }),
            said: [...root.querySelectorAll('.visually-hidden')].filter((h) => h.textContent === ', varies with birth time').length,
            note: { words: root.querySelector('.rel-note') ? seen(root.querySelector('.rel-note')) : '' },
            mean: (() => {
              const dd = [...root.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Sarvāṣṭaka')?.nextElementSibling
              const m = dd ? [...dd.querySelectorAll('.t3')].find((x) => /^mean /.test(x.textContent.trim())) : null
              if (!m) return null
              let ruled = false
              for (let e = m; e && e !== dd.parentElement; e = e.parentElement) if (getComputedStyle(e).textDecorationLine.includes('underline')) ruled = true
              return { t: m.textContent.trim(), ruled }
            })(),
            // the Partial row's `(listed, not drawn)`: never varies, so never under a rule (residue item 5)
            partialNote: (() => {
              const dd = [...root.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Partial')?.nextElementSibling
              const m = dd ? [...dd.querySelectorAll('.t3')].find((x) => x.textContent.trim() === '(listed, not drawn)') : null
              if (!m) return null
              let ruled = false
              for (let e = m; e && e !== dd.parentElement; e = e.parentElement) if (getComputedStyle(e).textDecorationLine.includes('underline') || e.classList.contains('vy')) ruled = true
              return { t: m.textContent.trim(), ruled }
            })(),
          }
        }, UNDETERMINED_VALUE_TITLE)
      // under an unknown time house 1's name reads `House 1 (varies with birth time), Mīna …` (labels.ts houseLabel)
      const house1 = 'figure.chart[data-chart-id="ov-D1"] polygon.cell-hit:is([aria-label^="House 1,"], [aria-label^="House 1 ("])'
      await canvas(page).locator(house1).focus()
      await page.keyboard.press('Enter')
      await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        const bm = await bhMarks()
        const by = (at) => bm.marks.filter((m) => m.at === at).map((m) => m.t)
        const wholeRows = bm.marks.filter((m) => m.whole).map((m) => m.at.replace(/^dd /, ''))
        const lordParts = by('dd Lord')
        // the lord's longitude over the day as its row writes it (R-K: never the working moment's), from the engine's ends
        const lordRange = bhEng.lordArc && bhEng.lordArc.stations.length === 0 ? `${arcEnd(bhEng.lordArc.startLon)} ${arcEnd(bhEng.lordArc.endLon)}` : null
        const want = {
          // the sign (`lagna`): the hero's three flex items, the Bhāva chip, the lord in its row and its chip
          pos: 3,
          // the cusp: `undetermined` (R-U: the engine gives no day range of the Lagna, so none of its degree)
          sub: 1,
          // the lord, its bhāva, its position (its range over the day, one mark: R-K) and its combust flag: the lord's
          // position and flag follow the Lagna as its name does (residue item 3, W14: another hour gives another lord
          // standing elsewhere; this asked for the lord's own sign key, which left `Aq` plain beside the Birth block's
          // dotted one)
          lord: 3 + (bhEng.lordCombust ? 1 : 0),
          // the Partial row is no longer greyed whole: its grades are one mark and its note keeps its ink (residue item 5);
          // the Span is `undetermined` (R-U), one mark inside its row, not the row greyed whole
          whole: ['Occupants', 'Full dṛṣṭi', 'Calita'],
          partial: bhEng.partialText || '—',
          chips: 1 + 2 + bhEng.occupants.length,
          // the note's `No full dṛṣṭi falls on <sign>.` (W17, the Graha focus's sentence): the sentence where a full dṛṣṭi
          // may fall at another hour (the house's sign is open with the Lagna) and the sign by the Lagna, two marks; none
          // beside a full list (it read `No graha casts a full dṛṣṭi on Ge; partial aspects are listed, not drawn.`)
          note: bhEng.full === 0 ? ['No full dṛṣṭi falls', bhEng.signAb] : [],
        }
        const wrongBh = []
        if (!['lagna', 'houses', 'ashtakavarga'].every((k) => bk.has(k))) wrongBh.push(`keys ${['lagna', 'houses', 'ashtakavarga'].filter((k) => !bk.has(k)).join(', ')} not listed`)
        if (by('pos').length !== want.pos) wrongBh.push(`hero ${by('pos').join(' | ')}`)
        if (by('pos-sub').join() !== 'undetermined') wrongBh.push(`cusp ${by('pos-sub').join(' | ')}, want undetermined`)
        if (lordParts.length !== want.lord || lordParts[0] !== bhEng.lord || lordParts[1] !== String(bhEng.lordHouse) || lordRange === null || lordParts[2] !== lordRange || (bhEng.lordCombust && lordParts[3] !== 'combust')) wrongBh.push(`Lord ${lordParts.join(' | ')}, want ${bhEng.lord} | ${bhEng.lordHouse} | ${lordRange ?? 'a range (the engine gives no arc without stations)'}${bhEng.lordCombust ? ' | combust' : ''}`)
        if (wholeRows.join() !== want.whole.join()) wrongBh.push(`whole rows ${wholeRows.join(', ')}`)
        if (by('dd Span').join() !== 'undetermined') wrongBh.push(`Span ${by('dd Span').join(' | ')}, want undetermined`)
        if (by('dd Partial').join(' | ') !== want.partial || (bhEng.partial > 0 && bm.partialNote?.ruled !== false)) wrongBh.push(`Partial ${by('dd Partial').join(' | ')}, want ${want.partial}; note ${JSON.stringify(bm.partialNote)}`)
        // the Calita row is marked whole (`houses`), so its one mark's words are the row's (residue item 4)
        if (by('dd Calita').join(' | ') !== bhEng.calita) wrongBh.push(`Calita “${by('dd Calita').join(' | ')}”, want “${bhEng.calita}”`)
        if (by('dd Sarvāṣṭaka').join() !== `${bhEng.sav} points` || bm.mean?.ruled !== false) wrongBh.push(`Sarvāṣṭaka ${by('dd Sarvāṣṭaka').join(' | ')}, mean ${JSON.stringify(bm.mean)}`)
        if (by('chip').length !== want.chips || by('chip')[1] !== bhEng.lord || by('chip')[2] !== String(bhEng.lordHouse)) wrongBh.push(`chips ${by('chip').join(' | ')}`)
        if (by('note').join(' | ') !== want.note.join(' | ')) wrongBh.push(`note ${by('note').join(' | ')}, want ${want.note.join(' | ')}`)
        if (bm.note.words.includes('aspects') || bm.note.words.includes('listed') || (bhEng.full === 0) !== bm.note.words.endsWith(`No full dṛṣṭi falls on ${bhEng.signAb}.`)) wrongBh.push(`note words “${bm.note.words}”`)
        if (by('name').length || by('other').length) wrongBh.push(`marked elsewhere: ${[...by('name'), ...by('other')].join(' | ')}`)
        const unruled = bm.marks.filter((m) => !m.dotted || !m.titled)
        if (unruled.length) wrongBh.push(`not dotted and titled: ${unruled.map((m) => `${m.at} “${m.t}”`).join(' | ')}`)
        ctx.check(
          wrongBh.length === 0,
          `unknown time, Bhāva focus 1 (${theme.replace('parchment-', '')}): each fact marked by its own key, dotted and titled, and nothing else (${bm.marks.map((m) => `${m.at}: “${m.t}”`).join('; ')}; ${bm.said} said; mean ${bm.mean?.t}; ${bm.partialNote ? `“${bm.partialNote.t}” ${bm.partialNote.ruled ? 'ruled' : 'plain'}` : 'no partial note'})${wrongBh.length ? `; wrong: ${wrongBh.join('; ')}` : ''}`,
        )
        const stubsBh = await stubAudit(page)
        ctx.check(stubsBh.faults.length === 0, `unknown time, Bhāva focus 1 (${theme.replace('parchment-', '')}): every dotted rule ends at its glyphs${stubsBh.faults.length ? `; ${stubsBh.faults.join(' | ')}` : ''}`)
        await ctx.shot(`overview-unknown-time-1440-${theme.replace('parchment-', '')}-bhava-1`, ins)
      }
      await ctx.setTheme('parchment-light')

      // W18 (w2r #16): in Devanagari the dotted rules of the inspector run whole under the matras, clear of them, and
      // inside their rows (the Birth block's Lagna मि, its lord बु and the lord's कुं, the Roles chips; the Bhāva focus's
      // lord): the shared depth (base.css `.vy`, 0.42em), read from device pixels (lib/varies.mjs), at 1440 in both
      // themes. A mark that wraps is left out (its rule is read on one line), and so is one above its value's last line
      // (the band read under it would reach the next line's rule).
      // the label language in use, to put back after (the checked option's label: ui.tsx Segmented, an input in a label)
      const modeWas = await page
        .getByRole('radiogroup', { name: 'Label language' })
        .locator('label.on')
        .textContent()
        .then((t) => (t.trim() === 'देवनागरी' ? 'hi' : t.trim()))
      await ctx.setMode('hi')
      try {
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          const seenHi = []
          const offHi = []
          const chipSeen = []
          const chipOff = []
          const wrapSeen = []
          const wrapOff = []
          for (const focus of ['none', 'bhava', 'graha']) {
            if (focus === 'none') {
              const clr = ins.getByRole('button', { name: /^Clear/ })
              if (await clr.count()) await clr.click()
              await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
            } else if (focus === 'bhava') {
              await canvas(page).locator(house1).focus()
              await page.keyboard.press('Enter')
              await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
            } else await focusGraha('Mo')
            await page.evaluate(() => document.fonts.ready)
            // the marks with Devanagari in them that draw their own rule, each read where it shows (scrolled into view)
            const n = await ins.locator('.ins-view').evaluate((root) => {
              const deva = ':is(.deva, [lang="hi"], [lang="sa"], [lang="sa-Deva"])'
              let k = 0
              for (const el of root.querySelectorAll('[data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
              // a whole value's mark (`dd.vy`) is read part by part: its rule runs under each inline child, stops at an
              // atomic tag (the Unverified badge draws none) and steps over an aside's 1.78 px margin, so the value
              // whole reads as gaps and a badge's border as ink; each child that is Devanagari is one rule
              const units = []
              for (const el of root.querySelectorAll('.vy, .kv dd.vy .roles .rchip')) {
                if (el.matches('dd.vy:has(> .roles)')) continue
                if (!el.matches('dd.vy')) units.push(el)
                else for (const c of el.children) if (getComputedStyle(c).display === 'inline' && !c.matches('.visually-hidden')) units.push(c)
              }
              for (const el of units) {
                if (!el.matches(deva) && !el.querySelector(deva)) continue
                // on one line: every drawn text box overlaps the first's height (a Latin run's box and a Devanagari one's
                // start at different tops, their faces' ascents, so equal tops would leave every mixed mark out); the
                // screen reader's words are not drawn
                const rs = []
                const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
                for (let t = tw.nextNode(); t; t = tw.nextNode()) {
                  if (!t.textContent.trim() || t.parentElement.closest('.visually-hidden')) continue
                  const rg = document.createRange()
                  rg.selectNodeContents(t)
                  rs.push(...[...rg.getClientRects()].filter((q) => q.width > 1 && q.height > 1))
                }
                if (!rs.length || rs.some((q) => q.top >= rs[0].bottom || q.bottom <= rs[0].top)) continue
                // on its value's last line: the rule is read from the baseline to the box's foot, so above a wrapped
                // value's last line the band would take in the next line's rule
                const box = el.closest('.rchip, dd, .pos, .pos-sub, .rel-note')
                if (box && box.getBoundingClientRect().bottom - Math.max(...rs.map((q) => q.bottom)) > 10) continue
                el.setAttribute('data-e2e-mark', String(k++))
              }
              return k
            })
            for (let i = 0; i < n; i++) {
              const m = ins.locator(`[data-e2e-mark="${i}"]`)
              await m.evaluate((el) => el.scrollIntoView({ block: 'center' }))
              const [b] = await page.evaluate(varyMarks, { marks: `aside.inspector [data-e2e-mark="${i}"]`, line: '.rchip, dd, .pos, .pos-sub, .rel-note' })
              if (!b) continue
              const r = await readRule(page, b)
              const bad = ruleFaults(b, r, { inLine: true })
              seenHi.push(`${focus}: ${ruleSaid(b, r)}`)
              if (bad.length) offHi.push(`${focus} “${b.text}”: ${bad.join(', ')}`)
            }
            await ins.locator('.ins-view').evaluate((root) => root.querySelectorAll('[data-e2e-mark]').forEach((el) => el.removeAttribute('data-e2e-mark')))
            // W18 (U3 residue): a Related chip is one line of marks in two parents (the Bhāva focus's `Lord बु in 9`: the
            // lord a child of the chip, its bhāva inside the muted `.k`; the Graha focus's `Aspects 3 सिं`), so the chip is
            // the line (`.vy-line`): every mark in a chip that holds Devanagari draws its rule on one device row (they
            // were 2.5 CSS px apart: `9` at the Latin 3 px beside `बु` at 0.42em), each whole, clear of the matras and
            // inside the chip. Every mark of such a chip is read, its Latin figures included.
            const chipN = await ins.locator('.ins-view').evaluate((root) => {
              const deva = ':is(.deva, [lang="hi"], [lang="sa"], [lang="sa-Deva"])'
              let k = 0
              for (const el of root.querySelectorAll('[data-e2e-chip]')) el.removeAttribute('data-e2e-chip')
              for (const chip of root.querySelectorAll('.related .rchip')) {
                const marks = [...chip.querySelectorAll('.vy')]
                if (marks.length < 2 || !marks.some((m) => m.matches(deva) || m.querySelector(deva))) continue
                for (const m of marks) m.setAttribute('data-e2e-chip', String(k))
                k++
              }
              return k
            })
            for (let i = 0; i < chipN; i++) {
              await ins.locator(`[data-e2e-chip="${i}"]`).first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
              // the chip's words as seen, its parts (flex items: no space in their text between them) parted by a space
              const label = await ins.locator(`.rchip:has([data-e2e-chip="${i}"])`).evaluate((c) => {
                const k = c.cloneNode(true)
                k.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
                return [...k.childNodes].map((x) => x.textContent.trim()).filter(Boolean).join(' ')
              })
              const bs = await page.evaluate(varyMarks, { marks: `aside.inspector [data-e2e-chip="${i}"]`, line: '.rchip' })
              const rows = []
              const faults = []
              for (const b of bs) {
                const r = await readRule(page, b)
                faults.push(...ruleFaults(b, r, { inLine: true }).map((f) => `“${b.text}” ${f}`))
                // the rule's top as a device row of the window (readRule: its top under the mark's baseline, in CSS px)
                rows.push(r ? Math.round((b.base + r.top) * r.k) : null)
              }
              const one = rows.length >= 2 && rows.every((y) => y !== null && y === rows[0])
              chipSeen.push(`${focus} “${label}”: ${bs.map((b, j) => `${b.text} row ${rows[j]} (offset ${b.offset})`).join(', ')}`)
              if (!one || faults.length) chipOff.push(`${focus} “${label}”: ${one ? '' : `rules on rows ${rows.join(', ')}`}${faults.length ? ` ${faults.join('; ')}` : ''}`)
            }
            await ins.locator('.ins-view').evaluate((root) => root.querySelectorAll('[data-e2e-chip]').forEach((el) => el.removeAttribute('data-e2e-chip')))
            // W18 (U3 residue, QA shot 222): a wrapped value or note whose first line draws a Devanagari-depth rule opens
            // its lines far enough apart that the next line's ink starts 1.5 px or more under the rule's foot (the
            // Bhāva focus's Partial row read 0.5 px over `शु`, `(`), and the rule is whole (ruleFaults)
            await readWraps(page, ins, ctx, `overview-unknown-time-1440-${theme.replace('parchment-', '')}-devanagari-wrap-${focus}`, focus, true, wrapSeen, wrapOff)
            if (focus === 'bhava') {
              await ins.locator('dl.kv dt', { hasText: /^Partial$/ }).evaluate((x) => x.scrollIntoView({ block: 'center' }))
              await ctx.shot(`overview-unknown-time-1440-${theme.replace('parchment-', '')}-devanagari-bhava-partial`, ins.locator('dl.kv dt', { hasText: /^Partial$/ }).locator('xpath=following-sibling::dd[1]'))
            }
            if (focus === 'none') {
              // the Puṣkara row's marked joiners' aside (`ल at other birth times`, cohesion U3-q2 item 3) beside the
              // list's marked चं, its rule read above with the row's other Devanagari marks
              await ins.locator('[data-pushkara]').evaluate((x) => x.scrollIntoView({ block: 'center' }))
              await ctx.shot(`overview-unknown-time-1440-${theme.replace('parchment-', '')}-devanagari-pushkara`, ins.locator('[data-pushkara]'))
            }
            await ins.evaluate((el) => el.querySelectorAll('*').forEach((x) => x.scrollTop > 0 && x.scrollTo(0, 0)))
            await ctx.shot(`overview-unknown-time-1440-${theme.replace('parchment-', '')}-devanagari-${focus}`, ins)
          }
          ctx.check(
            wrapSeen.some((x) => x.startsWith('bhava Partial “')) && wrapOff.length === 0,
            `W18, unknown time in Devanagari (1440 ${theme.replace('parchment-', '')}): a wrapped value or note under a Devanagari-depth rule starts its next line's ink 1.5 px or more under the rule's foot, the rule whole (${wrapSeen.join('; ') || 'nothing wrapped'})${wrapOff.length ? `; wrong: ${wrapOff.join(' | ')}` : ''}`,
          )
          ctx.check(
            chipSeen.some((x) => /^bhava “Lord /.test(x)) && chipSeen.some((x) => /^graha “Aspects /.test(x)) && chipOff.length === 0,
            `W18, unknown time in Devanagari (1440 ${theme.replace('parchment-', '')}): in every Related chip holding a Devanagari mark the rules lie on one device row, whole, clear of the matras and inside the chip (${chipSeen.join('; ')})${chipOff.length ? `; wrong: ${chipOff.join(' | ')}` : ''}`,
          )
          // the Birth block's Lagna मि (its sign alone under R-K: no degree, no nakṣatra), its lord बु and the lord's कुं
          const names = ['मि', 'बु', 'कुं']
          const missing = names.filter((w) => !seenHi.some((x) => x.includes(w)))
          ctx.check(
            seenHi.length > 0 && offHi.length === 0 && missing.length === 0,
            `W18, unknown time in Devanagari (1440 ${theme.replace('parchment-', '')}): under every marked Devanagari value the dotted rule runs whole, clear of the matras and inside its row (${seenHi.length} marks${missing.length ? `; not seen: ${missing.join(', ')}` : ''}${offHi.length ? `; wrong: ${offHi.join('; ')}` : ''}): ${seenHi.join('; ')}`,
          )
        }
      } finally {
        await ctx.setTheme('parchment-light')
        await ctx.setMode(modeWas)
        const clr = ins.getByRole('button', { name: /^Clear/ })
        if (await clr.count()) await clr.click()
        await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      }
      // W18 in the Latin label mode (the run's): a wrapped marked value's next line clears the Latin rule too, a badge
      // included (the Yogī row's `duplicate Ve [Unverified]` under `Ta 0°27′ Kṛttikā · graha Su ·`: the badge's top
      // ring met the rule's foot, QA shot 176), at 1440 in both themes, nothing focused, the Bhāva focus and the Moon
      try {
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          const latSeen = []
          const latOff = []
          for (const focus of ['none', 'bhava', 'graha']) {
            if (focus === 'none') {
              const clr = ins.getByRole('button', { name: /^Clear/ })
              if (await clr.count()) await clr.click()
              await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
            } else if (focus === 'bhava') {
              await canvas(page).locator(house1).focus()
              await page.keyboard.press('Enter')
              await ins.locator('.ins-h .v', { hasText: 'Bhāva' }).waitFor({ timeout: 3_000 })
            } else await focusGraha('Mo')
            await page.evaluate(() => document.fonts.ready)
            await readWraps(page, ins, ctx, `overview-unknown-time-1440-${theme.replace('parchment-', '')}-latin-wrap-${focus}`, focus, false, latSeen, latOff)
          }
          ctx.check(
            latSeen.some((x) => x.startsWith('none Yogī “')) && latOff.length === 0,
            `W18, unknown time in the Latin labels (1440 ${theme.replace('parchment-', '')}): a wrapped marked value or note starts its next line's ink, a badge's ring included, 1.5 px or more under the rule's foot (${latSeen.join('; ') || 'nothing wrapped'})${latOff.length ? `; wrong: ${latOff.join(' | ')}` : ''}`,
          )
        }
      } finally {
        await ctx.setTheme('parchment-light')
        const clr = ins.getByRole('button', { name: /^Clear/ })
        if (await clr.count()) await clr.click()
        await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      }
    } finally {
      // Close the temporary chart and delete it (the library step counts the saved charts), as a user would.
      const tabs = page.getByRole('tablist', { name: 'Open charts' })
      await tabs.getByRole('tab', { name: UT_NAME }).locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { hasText: UT_NAME })
      await row.locator('.lm').click({ button: 'right' })
      await page
        .getByRole('menu', { name: `Actions for ${UT_NAME}` })
        .getByRole('menuitem', { name: 'Delete…' })
        .click()
      await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
      await tabs.getByRole('tab', { name: UT_E2E_CHART, exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await page.locator('.chart-header .chart-name', { hasText: UT_E2E_CHART }).waitFor()
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, UT_NAME)
    ctx.check(left === 0, `the temporary chart is deleted again (${left} left)`)
  })

  // C149 (unknown-time UT-8.1, U1 §10): under an unknown birth time the chart's ayanāṃśa is the working moment's value,
  // and the engine's `unknownTime.ayanamsaRange` holds its least and greatest over the birth date. On Chennai 1974-08-23
  // the range prints 23°30′27″ and 23°30′28″ (the value passes 23°30′28″ at about 11:14:32 IST): the header chip, the
  // status bar's item and the inspector's birth Pañcāṅga each draw their value in the Varies mark, dotted, titled with
  // the two values and heard as varying. On 1980-03-16 (the e2e chart's date) it prints 23°34′41″ all day, and each is
  // plain. The printed ends are read from the engine through the API, and the spec's vector checked against them. Both
  // charts are saved through the API, opened as a reload opens the last chart, and deleted again after.
  await ctx.step('Overview: the chart ayanāṃśa under an unknown birth time is marked where the birth date prints two values (C149)', async () => {
    const LAST_KEY = 'jyotish.ui.lastChartId.v1'
    const AY = [
      { name: 'E2E Overview ayanamsa varies', date: [1974, 8, 23], vector: ['23°30′27″', '23°30′28″'] },
      { name: 'E2E Overview ayanamsa plain', date: [1980, 3, 16], vector: ['23°34′41″', '23°34′41″'] },
    ]
    const open = async (name) => {
      const id = await page.evaluate(async (nm) => (await window.jyotish.listCharts()).value.find((c) => c.name === nm)?.id, name)
      await page.evaluate(({ id, key }) => localStorage.setItem(key, id), { id, key: LAST_KEY })
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
    }
    // `degMinSec`: truncated to the whole arcsecond
    const dms = (deg) => {
      const t = Math.floor(deg * 3600)
      return `${Math.floor(t / 3600)}°${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}′${String(t % 60).padStart(2, '0')}″`
    }
    const TITLE = (lo, hi) => `The birth time is unknown: this is the working chart’s value, and it changes with the birth time; over the birth date it is between ${lo} and ${hi}.`
    try {
      for (const c of AY) {
        const eng = await page.evaluate(
          async ({ name, date }) => {
            const api = window.jyotish
            const s = (await api.getSettings()).value
            const input = { name, dateTime: { year: date[0], month: date[1], day: date[2], hour: 12, minute: 0, second: 0 }, place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 6, tz: 'Asia/Kolkata', countryCode: 'IN' }, timeMode: 'zone', offsetChoice: null, timeKnown: false }
            const r = await api.computeChart({ input, settings: s.calc })
            if (!r.ok) return { error: r.error.message }
            const t = r.value.time
            const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
            const sv = await api.saveChart({ input, resolved, settings: s.calc })
            return { error: sv.ok ? null : sv.error.message, range: r.value.unknownTime?.ayanamsaRange ?? null, value: r.value.ayanamsa.displayDeg, display: s.calc.core.ayanamsa.display }
          },
          { name: c.name, date: c.date },
        )
        const ends = eng.range ? [dms(eng.range.lo), dms(eng.range.hi)] : null
        const marked = !!ends && ends[0] !== ends[1]
        ctx.check(
          eng.error === null && eng.display === 'true' && !!ends && ends.join(' ') === c.vector.join(' ') && eng.range.lo <= eng.value && eng.value <= eng.range.hi,
          `${c.date.join('-')}, time unknown: the chart is saved (${eng.error ?? 'ok'}) and the engine's ayanāṃśa range prints ${ends ? ends.join(' to ') : 'nothing'} (UT-8.1's vector ${c.vector.join(' to ')}), the working value ${dms(eng.value)} inside it`,
        )
        await open(c.name)
        await setInspector(page, true)
        const insClear = page.locator('aside.inspector .ins-clear')
        if (await insClear.count()) await insClear.click()
        await page.locator('aside.inspector [data-sec="panchanga"]').waitFor()
        await page.evaluate(() => document.fonts.ready)
        const read = await page.evaluate(() => {
          // the text as seen (a degree's spoken words, `.visually-hidden`, left out) and as heard (`aria-hidden` left out)
          const text = (el, drop) => {
            const k = el.cloneNode(true)
            for (const x of k.querySelectorAll(drop)) x.remove()
            return k.textContent.replace(/\s+/g, ' ').trim()
          }
          const mark = (el) =>
            [...(el?.querySelectorAll('.vy') ?? [])].map((m) => {
              const cs = getComputedStyle(m)
              return { seen: text(m, '.visually-hidden'), title: m.getAttribute('title') ?? '', dotted: cs.backgroundImage.includes('linear-gradient'), hidden: m.classList.contains('visually-hidden') }
            })
          const at = (label, el) => (el ? { label, seen: text(el, '.visually-hidden'), heard: text(el, '[aria-hidden="true"]'), title: el.getAttribute('title') ?? '', marks: mark(el) } : { label, missing: true })
          const head = [...document.querySelectorAll('.chart-header')].find((x) => x.getClientRects().length > 0)
          const st = document.querySelector('.status-bar [data-st="ayanamsa"]')
          const dt = [...document.querySelectorAll('aside.inspector [data-sec="panchanga"] dt')].find((e) => e.textContent.trim() === 'Ayanāṃśa')
          return {
            fit: [...(head?.classList ?? [])].filter((x) => x !== 'idrow' && x !== 'chart-header').join(' ') || 'full',
            stOut: !!st?.classList.contains('st-out'),
            surfaces: [at('header chip', head?.querySelector('.hchip.ayan')), at('status bar item', st), at('birth Pañcāṅga', dt?.nextElementSibling)],
          }
        })
        const want = marked ? TITLE(...ends) : null
        // One heard order (U1 C149): the words once and last, after the kind where the surface prints it (the status
        // bar's item and the birth Pañcāṅga: `… 28 seconds true, varies with birth time`), after the value on the chip,
        // which prints no kind. The Pañcāṅga said `… 28 seconds, varies with birth time true` (r2-23).
        const tail = (s) => `seconds${s.label === 'header chip' ? '' : ` ${eng.display}`}, varies with birth time`
        const wrong = read.surfaces.filter((s) => {
          if (s.missing) return true
          if (!marked) return s.marks.length > 0 || s.heard.includes('varies')
          const m = s.marks
          // the chip's value is in its tooltip and its accessible name alone in a bare or stacked row, and its mark too
          const hiddenOk = s.label === 'header chip' && (read.fit === 'bare' || read.fit === 'stacked')
          return m.length !== 1 || m[0].title !== want || (!hiddenOk && (!m[0].dotted || m[0].hidden || m[0].seen !== dms(eng.value))) || !s.heard.endsWith(tail(s)) || s.heard.split('varies with birth time').length !== 2
        })
        ctx.check(
          wrong.length === 0,
          `${c.date.join('-')}, time unknown (header ${read.fit}${read.stOut ? '; the status item in the "+n" list' : ''}): the header chip, the status bar's item and the birth Pañcāṅga ${marked ? `draw ${dms(eng.value)} in the Varies mark, dotted, titled “…between ${ends[0]} and ${ends[1]}.” and heard as varying, the words last` : 'draw their value plain'} (${read.surfaces.map((s) => (s.missing ? `${s.label} MISSING` : `${s.label} “${s.seen}”${s.marks.length ? ` [${s.marks.map((m) => `${m.seen}${m.dotted ? ' dotted' : ''}${m.title === want ? ', titled' : ` “${m.title}”`}`).join('; ')}], heard “…${s.heard.slice(-48)}”` : ' plain'}`)).join('; ')})${wrong.length ? `; wrong: ${wrong.map((s) => s.label).join(', ')}` : ''}`,
        )
        await ctx.shot(`overview-ayanamsa-${marked ? 'varies' : 'plain'}-${c.date.join('-')}`, [page.locator('.idrow'), page.locator('.status-bar')])
        await ctx.shot(`overview-ayanamsa-${marked ? 'varies' : 'plain'}-${c.date.join('-')}-panchanga`, page.locator('aside.inspector [data-sec="panchanga"]'))
      }
    } finally {
      await page.evaluate(async (names) => {
        const api = window.jyotish
        for (const c of (await api.listCharts()).value.filter((x) => names.includes(x.name))) await api.deleteChart(c.id)
      }, AY.map((c) => c.name))
      await open(UT_E2E_CHART)
    }
    const left = await page.evaluate(async (names) => (await window.jyotish.listCharts()).value.filter((c) => names.includes(c.name)).length, AY.map((c) => c.name))
    ctx.check(left === 0, `the temporary charts are deleted again (${left} left)`)
  })

  // W8 (U2 requests): a time-unknown chart whose Mercury is combust and retrograde on a fixed sign all day (Chennai,
  // 3 March 1980: Me in Aq, 5°–6° from the Sun, its orb 12°) while the Moon changes sign. The C on Me is drawn on a fixed
  // sign, so the chart marks it open or fixed by its own rule (a grey letter over a dotted rule of its own when open),
  // unfocused and with Me focused (its pill, where an open letter keeps text-2 and the rule alone says it), and the
  // Grahas table's State cell agrees with the chart. Both read the engine's keys through `tagKeys` (C by the graha's
  // own `dignity.combustion.<P>`; the whole `dignity` record, open here, drew Me's certain C open). Independently of
  // the keys, known-time charts every 30 minutes of the day show Me combust at every one, so its C must be drawn and
  // tabled certain, and every graha's C key is listed exactly where its flag changes. The charts' geometry is verified
  // against this chart's own engine result (`ctx.engine` swapped for the step, its `indeterminate` included, then
  // restored). Saved through the API and opened as a reload opens the last chart; deleted again after. The label mode
  // and the style are left as they were (the next step reads the mode it finds).
  await ctx.step('Overview: a time-unknown chart with Mercury combust on a fixed sign (Chennai 3 March 1980)', async () => {
    const C3_NAME = 'E2E Overview combust unknown time'
    const LAST_KEY = 'jyotish.ui.lastChartId.v1'
    const ins = page.locator('aside.inspector')
    const open = async (name) => {
      const id = await page.evaluate(async (nm) => (await window.jyotish.listCharts()).value.find((c) => c.name === nm)?.id, name)
      await page.evaluate(({ id, key }) => localStorage.setItem(key, id), { id, key: LAST_KEY })
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
    }
    const saved = await page.evaluate(async (name) => {
      const api = window.jyotish
      const s = (await api.getSettings()).value
      const input = { name, dateTime: { year: 1980, month: 3, day: 3, hour: 12, minute: 0, second: 0 }, place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' }, timeMode: 'zone', offsetChoice: null, timeKnown: false }
      const r = await api.computeChart({ input, settings: s.calc })
      if (!r.ok) return { error: r.error.message }
      const t = r.value.time
      const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
      const sv = await api.saveChart({ input, resolved, settings: s.calc })
      return sv.ok ? { error: null } : { error: sv.error.message }
    }, C3_NAME)
    ctx.check(saved.error === null, `the 3 March 1980 time-unknown chart is saved (${saved.error ?? 'ok'})`)
    const e2eEngine = ctx.engine
    try {
      await open(C3_NAME)
      await setInspector(page, true)
      ctx.engine = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const f = await api.loadChart((await api.listCharts()).value.find((c) => c.name === nm)?.id)
        const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
        if (!r.ok) throw new Error(r.error.message)
        return { lagna: r.value.lagna, bodies: r.value.bodies, vargas: { charts: r.value.vargas.charts }, time: r.value.time, sav: r.value.ashtakavarga.sav, indeterminate: r.value.indeterminate ?? null }
      }, C3_NAME)
      const eng = await utOverviewEngine(page, C3_NAME)
      const k = new Set(eng.keys)
      const me = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === nm)?.id
        const f = await api.loadChart(id)
        const s = await api.getSettings()
        const r = await api.computeChart({ input: f.value.input, settings: s.value.calc })
        const c = r.value
        return { sign: c.bodies.Me.sign, combust: c.dignity.combustion.Me.combust, retro: c.bodies.Me.retrograde, moSigns: c.unknownTime?.moonSigns.length ?? 0 }
      }, C3_NAME)
      ctx.check(
        eng.timeKnown === false && me.combust === true && me.retro === true && !k.has('bodies.Me.sign') && !k.has('bodies.Me.motion') && me.moSigns > 1,
        `the engine: time unknown, Me combust and retrograde in a sign fixed all day (${SIGN_EN[me.sign]}, motion ${k.has('bodies.Me.motion') ? 'open' : 'fixed'}), the Moon in ${me.moSigns} signs over the day; the dignity record ${k.has('dignity') ? 'open' : 'fixed'}`,
      )
      // the day sampled: each graha's combust flag at 00:00, 00:30 … 23:30 and 23:59 (known-time charts, the API)
      const flags = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const f = await api.loadChart((await api.listCharts()).value.find((c) => c.name === nm)?.id)
        const s = (await api.getSettings()).value.calc
        const { timeKnown: _unknown, ...input } = f.value.input
        const out = {}
        for (let i = 0; i <= 48; i++) {
          const [hour, minute] = i === 48 ? [23, 59] : [Math.floor(i / 2), (i % 2) * 30]
          const r = await api.computeChart({ input: { ...input, dateTime: { ...input.dateTime, hour, minute, second: 0 } }, settings: s })
          if (!r.ok) throw new Error(r.error.message)
          for (const [p, cb] of Object.entries(r.value.dignity.combustion)) (out[p] ??= new Set()).add(cb.combust)
          ;(out.MeDistance ??= new Set()).add(r.value.dignity.combustion.Me.distanceDeg)
        }
        return Object.fromEntries(Object.entries(out).map(([p, v]) => [p, [...v]]))
      }, C3_NAME)
      const meDistance = flags.MeDistance
      delete flags.MeDistance
      const keyWrong = Object.entries(flags).filter(([p, v]) => k.has(`dignity.combustion.${p}`) !== v.length > 1)
      ctx.check(
        flags.Me?.length === 1 && flags.Me[0] === true && !k.has('dignity.combustion.Me') && keyWrong.length === 0,
        `the day sampled every 30 minutes: Me combust at every sample (${flags.Me?.join('/')}), its C key ${k.has('dignity.combustion.Me') ? 'listed' : 'not listed'}; every graha's C key listed exactly where its flag changes (${Object.entries(flags).map(([p, v]) => `${p} ${v.join('/')}${k.has(`dignity.combustion.${p}`) ? ' keyed' : ''}`).join(', ')})${keyWrong.length ? `; wrong: ${keyWrong.map(([p]) => p).join(', ')}` : ''}`,
      )
      // The State cell of Me: its C and R tags, each greyed exactly where its own key is open (the table's rule).
      const meState = await canvas(page)
        .locator('table.planets tbody tr', { has: page.locator('[data-graha="Me"]') })
        .evaluate((tr) =>
          [...tr.querySelectorAll('.tag[data-tag]')].map((t) => ({
            key: t.getAttribute('data-tag'),
            vy: t.classList.contains('vy'),
            said: /varies with birth time/.test(t.querySelector('.visually-hidden')?.textContent ?? ''),
          })),
        )
      const wrongTags = meState.filter((t) => t.vy !== tagKeys('Me', t.key).some((x) => k.has(x)) || t.said !== t.vy)
      ctx.check(
        meState.some((t) => t.key === 'C') && meState.some((t) => t.key === 'R') && wrongTags.length === 0,
        `the Grahas table, Me: each State tag greyed and said exactly where its own key is open (${meState.map((t) => `${t.key}${t.vy ? ' greyed' : ''}`).join(', ')}; C by ${tagKeys('Me', 'C').join(', ')}: ${tagKeys('Me', 'C').some((x) => k.has(x)) ? 'open' : 'fixed'})${wrongTags.length ? `; wrong: ${wrongTags.map((t) => t.key).join(', ')}` : ''}`,
      )
      await ctx.verifyCharts('overview combust unknown time')
      await chartVariesPass(ctx, 'overview combust unknown time', eng.keys)
      const b = canvas(page).locator('button.row-btn[data-graha="Me"]')
      if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
      await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor({ timeout: 3_000 })
      // W8 and R-U (U3-f2 QA item 1; U3 §3.1 "One distance from the Sun"): the inspector's From Sun row states Me's
      // `combust · orb 12°` plain (combust all day, the orb the rule's constant); its distance from the Sun is no noon
      // value (R-K) but the day's range of |e| from the engine's SU2 series over the birth day, plain (the same at every
      // birth time), and `undetermined` in the Varies mark only where the engine gives no range. The series is asked
      // here as the inspector asks it (instruments/suryantara/requests `seriesRequest`); the range must hold Me's
      // distance at each half-hour of the day sampled above. At 1440 and 1280, both themes, a shot of the row
      const su2 = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const f = await api.loadChart((await api.listCharts()).value.find((c) => c.name === nm)?.id)
        const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
        if (!r.ok) return { ok: false, error: r.error.message }
        const w = r.value.unknownTime.window
        const t = await api.transitSeries({ input: r.value.input, settings: r.value.settings, bodies: ['Sa', 'Ju', 'Ma', 'Ve', 'Me', 'Mo'], startJdUt: w.start, endJdUt: w.end, elongation: true })
        if (!t.ok) return { ok: false, error: `${t.error.code ?? ''} ${t.error.message}`.trim() }
        const me = t.value.elongation?.find((x) => x.body === 'Me')
        return me ? { ok: me.maxErrorDeg <= 0.01, error: me.maxErrorDeg <= 0.01 ? null : `its declared error ${me.maxErrorDeg}° is over the kit's 0.01°` } : { ok: false, error: 'no elongation series for Me' }
      }, C3_NAME)
      const meRows = []
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          const r = await kvRuns(ins, 'From Sun')
          meRows.push({ at: `${w} ${theme.split('-')[1]}`, r })
          await ins.locator('dl.kv dt', { hasText: /^From Sun$/ }).evaluate((x) => x.scrollIntoView({ block: 'center' }))
          await ctx.shot(`overview-combust-unknown-time-${w}-${theme.split('-')[1]}-Me-from-sun`, ins.locator('.ins-sec').filter({ has: page.locator('dt', { hasText: /^From Sun$/ }) }))
        }
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      // the range (`4°50′–6°41′`, each end truncated) holds every sampled distance; `undetermined` says its own words
      const meOk = (r) =>
        !!r &&
        !r.whole &&
        r.ruled &&
        r.unsaid.every((t) => t === 'undetermined') &&
        (su2.ok ? r.marked.length === 0 && holdsDay(/^(\S+) · combust · orb 12°$/.exec(r.words)?.[1], meDistance) : r.words === 'undetermined · combust · orb 12°' && r.marked.length === 1 && r.marked[0] === 'undetermined')
      ctx.check(
        !k.has('dignity.combustion.Me') && !k.has('dignity.combustion.Me.orb') && meDistance.length > 40 && meRows.every((x) => meOk(x.r)),
        `unknown time, Me focused: the From Sun row's distance is ${su2.ok ? `the day's range from the engine's SU2 series, plain, holding Me's distance at each of ${meDistance.length} instants of the day (${sampledSpan(meDistance)})` : `“undetermined” in the Varies mark: the engine gives no range (${su2.error})`}, its combust verdict and orb plain (${meRows.map((x) => `${x.at} “${x.r?.words}” [${x.r?.marked.join(' | ')}]${x.r?.whole ? ' greyed whole' : ''}`).join('; ')})`,
      )
      await ctx.verifyCharts('overview combust unknown time, Me focused')
      await chartVariesPass(ctx, 'overview combust unknown time', eng.keys, 'Me')
      await ins.getByRole('button', { name: /^Clear/ }).click()
      await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
    } finally {
      ctx.engine = e2eEngine
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await page.evaluate(async (nm) => {
        const api = window.jyotish
        for (const c of (await api.listCharts()).value.filter((x) => x.name === nm)) await api.deleteChart(c.id)
      }, C3_NAME)
      await open(UT_E2E_CHART)
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, C3_NAME)
    ctx.check(left === 0, `the temporary chart is deleted again (${left} left)`)
  })

  // W16, W18 (converge requests INT-R→U3 and U4→U3): an open state tag draws its mark one way, as the Daśā inspector
  // draws it (base.css's one `:is(.tag, .badge).vy` rule): skip-ink off, a Latin code lifted 1 px inside its frame with
  // its rule 3.5 px under it, a Devanagari code on the plain tags' baseline with its rule 2.5 px under it (base.css: lifted,
  // वर्गो's reph met the frame's top ring; the stale check asked 3.5 px of every code). The Overview drew it at 2 px
  // with skip-ink on, so the rule fused with the g of `Vg` or was cut around it. On a
  // day where Mercury's R is certain while its C and Vg are open (Chennai, 12 March 1980, time unknown: the engine's
  // keys, read here), Me's State cell holds a plain tag beside two open ones. Read from device pixels at 1440 and 1280,
  // in both themes, in English and in Devanagari (व, अ, वर्गो): each open code's rule is found whole (no cut: no gap over
  // one pattern gap), with a clear device row between the code's lowest ink and the rule and another between the rule's
  // foot and the frame's ring; every frame in the cell stands level (the open code is lifted inside its frame, never the
  // frame), and the row is as tall as every other row (the cell's line never grows). Saved through the API, opened as a
  // reload opens the last chart, deleted again after; the label mode, theme and window are put back.
  await ctx.step('Overview: an open state tag draws its dotted rule whole, clear of its code and inside its frame (Chennai 12 March 1980, time unknown)', async () => {
    const OT_NAME = 'E2E Overview open tags unknown time'
    const LAST_KEY = 'jyotish.ui.lastChartId.v1'
    const open = async (name) => {
      const id = await page.evaluate(async (nm) => (await window.jyotish.listCharts()).value.find((c) => c.name === nm)?.id, name)
      await page.evaluate(({ id, key }) => localStorage.setItem(key, id), { id, key: LAST_KEY })
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
    }
    const saved = await page.evaluate(async (name) => {
      const api = window.jyotish
      const s = (await api.getSettings()).value
      const input = { name, dateTime: { year: 1980, month: 3, day: 12, hour: 12, minute: 0, second: 0 }, place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' }, timeMode: 'zone', offsetChoice: null, timeKnown: false }
      const r = await api.computeChart({ input, settings: s.calc })
      if (!r.ok) return { error: r.error.message }
      const t = r.value.time
      const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
      const sv = await api.saveChart({ input, resolved, settings: s.calc })
      return sv.ok ? { error: null } : { error: sv.error.message }
    }, OT_NAME)
    ctx.check(saved.error === null, `the 12 March 1980 time-unknown chart is saved (${saved.error ?? 'ok'})`)
    const modeWas = await page
      .getByRole('radiogroup', { name: 'Label language' })
      .locator('label.on')
      .textContent()
      .then((t) => (t.trim() === 'देवनागरी' ? 'hi' : t.trim()))
      .catch(() => null)
    try {
      await open(OT_NAME)
      const eng = await utOverviewEngine(page, OT_NAME)
      const k = new Set(eng.keys)
      const keyed = (t) => tagKeys('Me', t).some((x) => k.has(x))
      ctx.check(
        eng.timeKnown === false && !keyed('R') && keyed('C') && keyed('Vg'),
        `the engine: time unknown, Me's R certain (${tagKeys('Me', 'R').join()} ${keyed('R') ? 'open' : 'fixed'}), its C and Vg open (${tagKeys('Me', 'C').join()} ${keyed('C') ? 'open' : 'fixed'}; ${tagKeys('Me', 'Vg').join()} ${keyed('Vg') ? 'open' : 'fixed'})`,
      )
      const seen = []
      const wrong = []
      for (const mode of ['English', 'hi']) {
        await ctx.setMode(mode)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.evaluate(() => document.fonts.ready)
            const cell = canvas(page).locator('table.planets tbody tr', { has: page.locator('button.row-btn[data-graha="Me"]') }).locator('td:has(.tag[data-tag])')
            await cell.evaluate((el) => el.scrollIntoView({ block: 'center' }))
            const at = `${mode === 'hi' ? 'Devanagari' : 'English'} ${w} ${theme.replace('parchment-', '')}`
            const bx = await page.evaluate(stateTagBoxes, 'Me')
            if (!bx) {
              wrong.push(`${at}: no Me row`)
              continue
            }
            const openTags = bx.tags.filter((t) => t.open)
            if (openTags.map((t) => t.key).join() !== 'C,Vg' || bx.tags.find((t) => t.key === 'R')?.open !== false) wrong.push(`${at}: tags ${bx.tags.map((t) => `${t.key}${t.open ? ' open' : ''}`).join(', ')}`)
            for (const t of openTags) {
              const r = await tagRule(page, t)
              const bad = []
              if (!(t.line.includes('underline') && t.style === 'dotted' && t.skip === 'none' && t.offset === (t.deva ? '2.5px' : '3.5px'))) bad.push(`drawn ${t.line} ${t.style}, skip-ink ${t.skip}, offset ${t.offset} (want ${t.deva ? '2.5px' : '3.5px'})`)
              // a Latin code lifted 1 px over the plain R's baseline, a Devanagari one on it (base.css)
              const plain = bx.tags.find((x) => x.key === 'R' && !x.open)
              const lift = plain ? Math.round((t.base - plain.base) * 100) / 100 : null
              if (plain && plain.deva === t.deva && lift !== (t.deva ? 0 : -1)) bad.push(`its baseline ${lift} px from R's (want ${t.deva ? 0 : -1})`)
              if (!r) bad.push('no rule found inside the frame')
              else {
                if (r.runs.length < 3) bad.push(`${r.runs.length} dots`)
                if (r.maxGap !== null && r.maxGap > 1) bad.push(`a ${r.maxGap} px gap (cut)`)
                const first = r.runs[0]
                const last = r.runs.at(-1)
                if (!first || first[0] > 1.5) bad.push(`starts ${first?.[0] ?? '—'} px in`)
                if (!last || last[1] < r.w - 2.5) bad.push(`ends ${last ? Math.round((r.w - last[1]) * 100) / 100 : '—'} px short`)
                if (r.clear < 1) bad.push('touches the code')
                if (r.below < 1) bad.push(`its foot meets the frame (${r.foot} px, the ring at ${r.ring} px)`)
              }
              seen.push(`${at} ${t.key} “${t.text}”: ${r ? `rule ${r.top}–${r.foot} px under the baseline, ${r.clear} clear device row(s) over it, ${r.below} under it to the ring (${r.ring} px), ${r.runs.length} dots, widest gap ${r.maxGap} px over ${r.w} px` : 'no rule'}`)
              if (bad.length) wrong.push(`${at} ${t.key}: ${bad.join(', ')}`)
            }
            // the frames level: every tag's box in the cell at one top and one bottom (the open code lifted inside it)
            const tops = bx.tags.map((t) => t.top)
            const bottoms = bx.tags.map((t) => t.bottom)
            if (Math.max(...tops) - Math.min(...tops) > 0.01 || Math.max(...bottoms) - Math.min(...bottoms) > 0.01) wrong.push(`${at}: frames at ${bx.tags.map((t) => `${t.key} ${Math.round(t.top * 100) / 100}–${Math.round(t.bottom * 100) / 100}`).join(', ')}`)
            // the cell's line never grows: Me's row as tall as every row of the table
            if (bx.rows.some((x) => Math.abs(x - bx.row) > 0.01)) wrong.push(`${at}: Me's row ${bx.row} px, the rows ${[...new Set(bx.rows)].join(', ')} px`)
            const plainR = bx.tags.find((t) => t.key === 'R')
            seen.push(`${at}: frames ${Math.round(tops[0] * 100) / 100}–${Math.round(bottoms[0] * 100) / 100}, open codes' baselines ${openTags.map((t) => Math.round((t.base - (plainR?.base ?? t.base)) * 100) / 100).join(', ')} px from R's`)
            await ctx.shot(`overview-open-tags-${mode === 'hi' ? 'deva' : 'en'}-${w}-${theme.replace('parchment-', '')}`, cell)
          }
        }
      }
      ctx.check(wrong.length === 0, `W16/W18: Me's open C and Vg draw their rules as the Daśā inspector does, whole, clear of the code and inside the frame, every frame level (${seen.join('; ')})${wrong.length ? `; wrong: ${wrong.join('; ')}` : ''}`)
    } finally {
      if (modeWas) await ctx.setMode(modeWas)
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await page.evaluate(async (nm) => {
        const api = window.jyotish
        for (const c of (await api.listCharts()).value.filter((x) => x.name === nm)) await api.deleteChart(c.id)
      }, OT_NAME)
      await open(UT_E2E_CHART)
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, OT_NAME)
    ctx.check(left === 0, `the temporary chart is deleted again (${left} left)`)
  })

  // S1 (final acceptance note: in the code, exercised by no fixture): the inspector's Yuddha row and its varga dignity
  // row, on a date with a graha yuddha (the Jupiter–Saturn conjunction of 21 December 2020, under 1° apart all day).
  // The oracle is the engine's own record (E7a `dignity.yuddha`: the pair, the winner, the separation, the rule; vargas
  // §1.5.2 `positions.<P>.dignity.display`), never a hand-typed winner. The words are the convention's, written out here.
  await ctx.step('Overview: a graha yuddha and a varga dignity in the inspector (the engine’s records)', async () => {
    const YD_NAME = 'E2E Overview yuddha'
    const YUDDHA_WORDS = { northernLatitude: 'northern latitude', lesserLongitude: 'lesser longitude', higherLongitude: 'higher longitude', brightness: 'brightness', venusAlwaysWins: 'Venus always wins' }
    const DIGNITY_IAST = { exalted: 'Ucca', moolatrikona: 'Mūlatrikoṇa', own: 'Svakṣetra', greatFriend: 'Adhimitra', friend: 'Mitra', neutral: 'Sama', enemy: 'Śatru', greatEnemy: 'Adhiśatru', debilitated: 'Nīca' }
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(UT_SHEET).waitFor()
    const clearForm = page.locator(UT_SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clearForm.count()) await clearForm.click()
    await page.locator('#bf-name').fill(YD_NAME)
    await page.locator('#bf-date').fill('21 dec 2020')
    await page.locator('#bf-time').fill('6:00 pm')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.locator(UT_SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: YD_NAME }).waitFor()
    const ins = page.locator('aside.inspector')
    try {
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
      await page.evaluate(() => document.fonts.ready)
      const eng = await page.evaluate(async (nm) => {
        const api = window.jyotish
        const f = await api.loadChart((await api.listCharts()).value.find((c) => c.name === nm)?.id)
        const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
        if (!r.ok) throw new Error(r.error.message)
        const c = r.value
        const d9 = c.vargas.charts.D9?.positions ?? {}
        return {
          yuddha: c.dignity.yuddha,
          dig: Object.fromEntries(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].map((p) => [p, { d1: c.dignity.dignity[p], d9: d9[p]?.dignity?.display ?? null }])),
        }
      }, YD_NAME)
      ctx.check(eng.yuddha.length > 0, `the fixture date has a graha yuddha in the engine's record (${eng.yuddha.map((y) => `${y.a}–${y.b} won by ${y.winner}, ${y.separationDeg.toFixed(4)}° apart, ${y.rule}`).join('; ') || 'none'})`)
      const kv = () =>
        ins.evaluate((el) =>
          Object.fromEntries(
            [...el.querySelectorAll('dl.kv dt')].map((dt) => [
              dt.textContent.replace(/\s+/g, ' ').trim(),
              {
                text: dt.nextElementSibling?.textContent.replace(/\s+/g, ' ').trim() ?? '',
                d9: dt.nextElementSibling?.querySelector('[data-varga-dignity="D9"]')?.textContent.trim() ?? null,
              },
            ]),
          ),
        )
      const focus = async (code) => {
        const clr = page.locator('aside.inspector .ins-clear')
        if (await clr.count()) await clr.click()
        await canvas(page).locator(`button.row-btn[data-graha="${code}"]`).click()
        await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor()
        await page.waitForTimeout(150)
      }
      // The Yuddha row of each of the pair: won against or lost to the other graha by the engine's winner (S1 fix: `with
      // Sa won` read as if Sa had won), the separation (the display's angle rule: truncated to the arcminute) and the
      // rule that decided it; the Grahas table's State cell carries Yd for both.
      for (const y of eng.yuddha.slice(0, 1)) {
        for (const code of [y.a, y.b]) {
          await focus(code)
          const row = (await kv()).Yuddha?.text ?? null
          const other = code === y.a ? y.b : y.a
          const deg = Math.floor(y.separationDeg)
          const min = Math.floor((y.separationDeg - deg) * 60 + 1e-9)
          const want = `${y.winner === code ? 'won against' : 'lost to'} ${other} ${deg}°${String(min).padStart(2, '0')}′ apart · ${YUDDHA_WORDS[y.rule]}`
          const tag = await canvas(page).locator(`table.planets tbody tr:has(button.row-btn[data-graha="${code}"]) [data-tag="Yd"]`).count()
          ctx.check(row === want && tag === 1, `${code} focused: the Yuddha row reads the engine's record (“${row}”; want “${want}”), the table's State cell carries Yd (${tag})`)
          for (const [w, h] of [
            [1440, 900],
            [1280, 800],
          ]) {
            await setWindow(ctx, w, h)
            for (const theme of ['parchment-light', 'parchment-dark']) {
              await ctx.setTheme(theme)
              await page.evaluate(() => document.fonts.ready)
              await ctx.shot(`overview-yuddha-${code}-${w}-${theme.split('-')[1]}-inspector`, ins)
            }
          }
          await ctx.setTheme('parchment-light')
          await setWindow(ctx, 1440, 900)
        }
      }
      // A graha whose D9 dignity differs from its D1 dignity: the D9 row names the engine's D9 dignity, the Dignity row
      // the D1 one.
      const vd = Object.entries(eng.dig).find(([, d]) => d.d9 !== null && d.d9 !== 'none' && d.d1 !== d.d9)
      if (ctx.check(!!vd, `the fixture has a graha whose D9 dignity differs from its D1 dignity (${Object.entries(eng.dig).map(([p, d]) => `${p} ${d.d1}/${d.d9}`).join(', ')})`)) {
        const [code, d] = vd
        await focus(code)
        const r = await kv()
        const d1Want = d.d1 === 'none' ? '—' : DIGNITY_IAST[d.d1]
        ctx.check(
          r.D9?.d9 === DIGNITY_IAST[d.d9] && (r.Dignity?.text ?? '').startsWith(d1Want) && !(r.Dignity?.text ?? '').startsWith(DIGNITY_IAST[d.d9]),
          `${code} focused: the D9 row names the engine's D9 dignity “${r.D9?.d9}” (${d.d9}); the Dignity row the D1 one “${r.Dignity?.text}” (${d.d1}); the D9 row reads “${r.D9?.text}”`,
        )
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          await ctx.shot(`overview-varga-dignity-${code}-${theme.split('-')[1]}-inspector`, ins)
        }
        await ctx.setTheme('parchment-light')
      }
      const clr = page.locator('aside.inspector .ins-clear')
      if (await clr.count()) await clr.click()
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      // Close the temporary chart and delete it (the library step counts the saved charts), as a user would.
      const tabs = page.getByRole('tablist', { name: 'Open charts' })
      await tabs.getByRole('tab', { name: YD_NAME }).locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { hasText: YD_NAME })
      await row.locator('.lm').click({ button: 'right' })
      await page
        .getByRole('menu', { name: `Actions for ${YD_NAME}` })
        .getByRole('menuitem', { name: 'Delete…' })
        .click()
      await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
      await tabs.getByRole('tab', { name: UT_E2E_CHART, exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await page.locator('.chart-header .chart-name', { hasText: UT_E2E_CHART }).waitFor()
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, YD_NAME)
    ctx.check(left === 0, `the temporary chart is deleted again (${left} left)`)
  })

  // W4: on a polar day the birth pañcāṅga says what the engine's SUNRISE_POLAR notes say, in their words (`no sunrise at
  // this place`, never opened by `—` (W15), the birth pañcāṅga's own note in the title; the stale fixed copy said `at this latitude`, a second
  // wording of one fact beside the Pañcāṅga view's `no sunrise at this place for this date`): the Vāra and Sunrise rows of
  // a day without its sunrise, which has no Sunset row (no note names a sunset of a day that never began); the Sunset row
  // of a day with its sunrise and no sunset, by the note that names the missing sunset. Two Tromsø births entered through
  // the birth form, deleted again. The oracle is the engine's own notes for the saved chart.
  await ctx.step('Overview: the birth pañcāṅga on a polar day says what the engine’s notes say (W4)', async () => {
    const PL_NAME = 'E2E Overview polar'
    const ins = page.locator('aside.inspector')
    await setWindow(ctx, 1440, 900)
    await setInspector(page, true)
    for (const c of [
      { tag: 'night', date: '15 dec 1990', time: '12:00 pm' },
      { tag: 'midsun', date: '22 may 1990', time: '11:00 pm' },
    ]) {
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await page.locator(UT_SHEET).waitFor()
      const clearForm = page.locator(UT_SHEET).getByRole('button', { name: 'Clear', exact: true })
      if (await clearForm.count()) await clearForm.click()
      await page.locator('#bf-name').fill(PL_NAME)
      await page.locator('#bf-date').fill(c.date)
      await page.locator('#bf-time').fill(c.time)
      const place = page.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Tromsø', { delay: 30 })
      const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Tromsø' }).first()
      await opt.waitFor()
      await opt.click()
      await page.locator(UT_SHEET).locator('.bf-foot .bf-btn.primary').click()
      await page.locator('.chart-header .chart-name', { hasText: PL_NAME }).waitFor()
      try {
        await ctx.openTab('Overview')
        await canvas(page).locator('table.planets tbody tr').first().waitFor()
        const clr = page.locator('aside.inspector .ins-clear')
        if (await clr.count()) await clr.click()
        await ins.locator('[data-sec="panchanga"]').waitFor()
        const eng = await page.evaluate(async (nm) => {
          const api = window.jyotish
          const f = await api.loadChart((await api.listCharts()).value.find((x) => x.name === nm)?.id)
          const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
          if (!r.ok) throw new Error(r.error.message)
          const notes = r.value.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
          return { sun: r.value.panchanga.sun, vara: r.value.panchanga.vara, own: notes.find((w) => w.source.startsWith('panchanga §7')) ?? null, notes: notes.map((w) => ({ missing: String(w.data?.missing ?? ''), message: w.message })) }
        }, PL_NAME)
        const rows = await ins.locator('[data-sec="panchanga"]').evaluate((s) =>
          [...s.querySelectorAll('dt')].map((dt) => {
            const p = dt.nextElementSibling?.querySelector('[data-polar]')
            return { dt: dt.textContent.trim(), polar: p ? { text: p.textContent, title: p.getAttribute('title') } : null }
          }),
        )
        const byDt = (k) => rows.find((r) => r.dt === k) ?? null
        const said = rows.filter((r) => r.polar).map((r) => `${r.dt} “${r.polar.text}”`)
        const latitude = rows.some((r) => /latitude/.test(r.polar?.text ?? ''))
        if (c.tag === 'night') {
          ctx.check(
            eng.sun.sunrise === null &&
              eng.vara === null &&
              !!eng.own &&
              ['Vāra', 'Sunrise'].every((k) => byDt(k)?.polar?.text === 'no sunrise at this place' && byDt(k)?.polar?.title === eng.own.message) &&
              byDt('Sunset') === null &&
              !latitude,
            `polar night (Tromsø 15 Dec 1990): the Vāra and Sunrise rows say the engine's “no sunrise at this place”, its note in the title, and there is no Sunset row (${said.join('; ')}; the note “${eng.own?.message}”)`,
          )
        } else {
          const sunsetNote = eng.notes.find((n) => n.missing.split(',').includes('sunset'))
          ctx.check(
            eng.sun.sunrise !== null &&
              eng.sun.sunset === null &&
              !!sunsetNote &&
              byDt('Sunset')?.polar?.text === 'no sunset at this place' &&
              byDt('Sunset')?.polar?.title === sunsetNote.message &&
              byDt('Sunrise')?.polar === null &&
              byDt('Vāra')?.polar === null &&
              !latitude,
            `the midnight sun begins (Tromsø 22 May 1990 23:00): the Sunset row says the engine's “no sunset at this place”, its note in the title; the Vāra and Sunrise rows their values (${said.join('; ')}; the note “${sunsetNote?.message}”)`,
          )
        }
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          const a = await wrapAudit(page)
          ctx.check(
            a.split.length === 0 && a.overrun.length === 0 && a.lead.length === 0 && a.keyOff.length === 0 && a.sideways <= 0,
            `polar ${c.tag} at ${w}: every unit on one line, none past its column, no line opening with ·, each key on its value's first line${a.split.length ? `; split: ${a.split.join(' | ')}` : ''}${a.overrun.length ? `; past: ${a.overrun.join(' | ')}` : ''}${a.lead.length ? `; a line opens with ·: ${a.lead.join(' | ')}` : ''}${a.keyOff.length ? `; off its value's first line: ${a.keyOff.join(' | ')}` : ''}`,
          )
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.evaluate(() => document.fonts.ready)
            await shotSections(ctx, ins, `overview-polar-${c.tag}-${w}-${theme.replace('parchment-', '')}`, ['panchanga'])
          }
          await ctx.setTheme('parchment-light')
        }
      } finally {
        await ctx.setTheme('parchment-light')
        await setWindow(ctx, 1440, 900)
        const tabs = page.getByRole('tablist', { name: 'Open charts' })
        await tabs.getByRole('tab', { name: PL_NAME }).locator('.tab-x').click()
        await ctx.home()
        const row = page.locator('.view-library .chart-list li', { hasText: PL_NAME })
        await row.locator('.lm').click({ button: 'right' })
        await page
          .getByRole('menu', { name: `Actions for ${PL_NAME}` })
          .getByRole('menuitem', { name: 'Delete…' })
          .click()
        await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
        await row.waitFor({ state: 'detached' })
        await tabs.getByRole('tab', { name: UT_E2E_CHART, exact: true }).click()
        await page.locator('.viewbar').waitFor()
        await page.locator('.chart-header .chart-name', { hasText: UT_E2E_CHART }).waitFor()
        await ctx.openTab('Overview')
        await canvas(page).locator('table.planets tbody tr').first().waitFor()
      }
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, PL_NAME)
    ctx.check(left === 0, `the temporary polar charts are deleted again (${left} left)`)
  })

  // U3-f2 item 10: under topocentric positions the birth pañcāṅga writes the topocentric dual's karaṇa beside the
  // geocentric one (panchanga §8.2, S5 E6a) by its name (`topocentric Viṣṭi (Bhadrā)`), never `topocentric the next
  // karaṇa`. The setting is saved through the app's own channel as Settings saves it, the app reopened on the e2e chart
  // (jaimini.mjs, dashas.mjs) and the setting restored at the end. The oracle: the engine's dual index, named by the
  // karaṇa table written out here (MOVABLE_KARANA).
  await ctx.step('Overview: the topocentric karaṇa named in the birth pañcāṅga (core.positions.topocentric)', async () => {
    const LAST_KEY = 'jyotish.ui.lastChartId.v1'
    const ins = page.locator('aside.inspector')
    const before = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.core.positions.topocentric)
    const id = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.find((c) => c.name === name)?.id, UT_E2E_CHART)
    ctx.check(!!id, `the e2e chart is in the library (${id})`)
    const reopen = async (topocentric) => {
      await page.evaluate(
        async ({ id, topocentric, key }) => {
          const r = await window.jyotish.saveSettings({ calc: { core: { positions: { topocentric } } } })
          if (!r.ok) throw new Error(r.error.message)
          localStorage.setItem(key, id)
        },
        { id, topocentric, key: LAST_KEY },
      )
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: UT_E2E_CHART }).waitFor()
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
    }
    try {
      await setWindow(ctx, 1440, 900)
      await reopen(true)
      await setInspector(page, true)
      await ctx.setMode('English')
      if (((await ins.locator('.ins-h .v').textContent()) ?? '').trim() !== 'None') {
        await ins.getByRole('button', { name: /^Clear/ }).click()
        await ins.locator('.ins-h .v', { hasText: 'None' }).waitFor()
      }
      await page.evaluate(() => document.fonts.ready)
      const eng = await page.evaluate(async (cid) => {
        const api = window.jyotish
        const f = await api.loadChart(cid)
        const st = await api.getSettings()
        const r = await api.computeChart({ input: f.value.input, settings: st.value.calc })
        if (!r.ok) throw new Error(r.error.message)
        const p = r.value.panchanga
        return { on: r.value.settings.core.positions.topocentric, geo: p.karana.index, topo: p.topocentric?.karana ?? null }
      }, id)
      const row = await ins.locator('dl.panchanga-dl').evaluate((dl) => {
        const dd = [...dl.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Karaṇa')?.nextElementSibling
        const t = dd?.querySelector('[data-topo="karana"]')
        return { dd: dd?.textContent.replace(/\s+/g, ' ').trim() ?? null, text: t?.textContent.replace(/\s+/g, ' ').trim() ?? null, lang: t?.querySelector('[lang]')?.getAttribute('lang') ?? null, title: t?.getAttribute('title') ?? null }
      })
      const name = eng.topo !== null ? karanaIast(eng.topo) : null
      ctx.check(
        eng.on === true &&
          eng.topo !== null &&
          eng.topo !== eng.geo &&
          name !== null &&
          row.text !== null &&
          (row.text === `topocentric ${name}` || row.text.startsWith(`topocentric ${name} (`)) &&
          !/the (next|previous) karaṇa|karaṇa (after|before)/.test(row.text) &&
          row.lang === 'sa-Latn' &&
          /^Topocentric dual/.test(row.title ?? ''),
        `topocentric positions: the Karaṇa row names the topocentric dual's karaṇa, “${row.text}” (sa-Latn: ${row.lang}), the engine's index ${eng.topo} (${name}) beside the geocentric ${eng.geo}; the row reads “${row.dd}”`,
      )
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h)
        const a = await wrapAudit(page)
        ctx.check(a.split.length === 0 && a.lead.length === 0 && a.overrun.length === 0, `topocentric at ${w}: every unit of the inspector on one line, none past its column${a.split.length ? `; split: ${a.split.join(' | ')}` : ''}${a.overrun.length ? `; past its column: ${a.overrun.slice(0, 6).join(' | ')}` : ''}`)
        const cf = copyFaults(await copyAudit(page))
        ctx.check(cf.length === 0, `topocentric at ${w}: a copy of each kv value holds its visible words${cf.length ? `; ${cf.join(' | ')}` : ''}`)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          await shotSections(ctx, ins, `overview-topocentric-${w}-${theme.split('-')[1]}`, ['panchanga'])
        }
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await reopen(before)
    }
    const after = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.core.positions.topocentric)
    ctx.check(after === before, `the topocentric setting is restored (${after})`)
  })

  // W6 (U6 request): under Phaladīpikā ch. 3 the inspector's Avasthā row wrote the e2e chart's Su `Śānta` as a plain
  // fact, though the clause that decides it (PD 3.18 saumya-varga: the varga test, jaimini-misc §11.3.9 Q6) is this
  // app's construction, which the engine holds unverified; the Strength view tags it. The scheme set through the
  // settings channel, the chart reopened: each graha's Dīptādi state carries the shared Unverified tag after its name
  // exactly when the engine's deciding clause is a varga clause (written out here, the convention: PD 3.18
  // saumya-varga, PD 3.19 papa-varga) or the engine marks the state `restsOnVargaTest` (ENGINE item 7, jaimini-misc
  // §11.3.1: another clause decides it, the test's other verdict would change it; the e2e chart's Su, Ma and Ju), its
  // reason in the tag's title, name and tag one unbroken unit; shots at 1440 and 1280, light and dark, and in
  // Devanagari; the setting restored.
  await ctx.step('Overview: a Dīptādi state the engine holds unverified is tagged in the inspector (W6)', async () => {
    const LAST_KEY = 'jyotish.ui.lastChartId.v1'
    const VARGA_CLAUSES = ['PD3.18/saumya-varga', 'PD3.19/papa-varga']
    const ins = page.locator('aside.inspector')
    const before = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.jaimini.avastha.deeptadiScheme)
    const id = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.find((c) => c.name === name)?.id, UT_E2E_CHART)
    ctx.check(!!id, `the e2e chart is in the library (${id})`)
    const reopen = async (scheme) => {
      await page.evaluate(
        async ({ id, scheme, key }) => {
          const r = await window.jyotish.saveSettings({ calc: { jaimini: { avastha: { deeptadiScheme: scheme } } } })
          if (!r.ok) throw new Error(r.error.message)
          localStorage.setItem(key, id)
        },
        { id, scheme, key: LAST_KEY },
      )
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: UT_E2E_CHART }).waitFor()
      await ctx.openTab('Overview')
      await canvas(page).locator('table.planets tbody tr').first().waitFor()
    }
    const choose = async (p) => {
      const b = canvas(page).locator(`button.row-btn[data-graha="${p}"]`)
      if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
      await ins.locator('.ins-h .v', { hasText: 'Graha' }).waitFor({ timeout: 3_000 })
      await page.waitForTimeout(80)
    }
    // the Avasthā row as drawn: its words (the tags left out), the Dīptādi state's name, and each tag's place and title
    const avRow = () =>
      ins.locator('dl.kv dt', { hasText: 'Avasthā' }).evaluate((dt) => {
        const dd = dt.nextElementSibling
        const c = dd.cloneNode(true)
        for (const u of c.querySelectorAll('.uv')) u.remove()
        const deep = [...dd.querySelectorAll('span[title^="Dīptādi avasthā"]')]
        return {
          words: c.textContent.replace(/\s+/g, ' ').trim(),
          deep: deep.map((e) => e.textContent.trim()),
          tags: [...dd.querySelectorAll('.uv')].map((u) => {
            const unit = u.closest('.nw')
            const rs = unit ? [...unit.getClientRects()].filter((r) => r.width > 0) : []
            return {
              shared: !!u.querySelector(':scope > .badge.badge-unverified'),
              text: u.textContent.trim(),
              title: u.getAttribute('title') ?? '',
              // the tag follows the Dīptādi name, in one unit with it, on one line
              after: u.previousElementSibling?.getAttribute('title')?.startsWith('Dīptādi avasthā') ?? false,
              oneLine: rs.length > 0 && rs.every((r) => Math.abs(r.top - rs[0].top) < 1),
            }
          }),
        }
      })
    try {
      await setWindow(ctx, 1440, 900)
      await reopen('phaladeepika3')
      await setInspector(page, true)
      await ctx.setMode('English')
      const eng = await page.evaluate(async (cid) => {
        const api = window.jyotish
        const f = await api.loadChart(cid)
        const st = await api.getSettings()
        const r = await api.computeChart({ input: f.value.input, settings: st.value.calc })
        if (!r.ok) throw new Error(r.error.message)
        const dp = r.value.avasthas.deeptadi
        return { scheme: dp?.scheme ?? null, by: Object.fromEntries(Object.entries(dp?.byPlanet ?? {}).filter(([, d]) => d).map(([p, d]) => [p, { iast: d.iast, rule: d.ruleId, rests: d.restsOnVargaTest === true }])) }
      }, id)
      ctx.check(eng.scheme === 'phaladeepika3' && eng.by.Su?.rule === 'PD3.18/saumya-varga', `the engine's Dīptādi scheme is Phaladīpikā ch. 3 and decides Su by its varga clause (${eng.scheme}; Su ${eng.by.Su?.iast} ${eng.by.Su?.rule})`)
      const rests = Object.entries(eng.by).filter(([, d]) => d.rests).map(([p]) => p)
      ctx.check(rests.join(' ') === 'Su Ma Ju', `the engine marks the spec's vector resting on the varga test (jaimini-misc §11.3.1: Su, Ma, Ju; got ${rests.join(', ') || 'none'})`)
      const seen = []
      const wrong = []
      for (const [p, d] of Object.entries(eng.by)) {
        await choose(p)
        const r = await avRow()
        const uv = VARGA_CLAUSES.includes(d.rule) || d.rests
        seen.push(`${p} ${d.iast}${uv ? ' Unverified' : ''}`)
        if (!r.deep.includes(d.iast)) wrong.push(`${p}: the row names ${r.deep.join(', ') || 'no Dīptādi state'}, the engine ${d.iast}`)
        if (uv && !(r.tags.length === 1 && r.tags[0].shared && r.tags[0].text === 'Unverified' && /^Unverified: /.test(r.tags[0].title) && /vargas/.test(r.tags[0].title) && r.tags[0].after && r.tags[0].oneLine))
          wrong.push(`${p} ${d.iast} (${d.rule}): ${JSON.stringify(r.tags)}`)
        if (!uv && r.tags.length) wrong.push(`${p} ${d.iast} (${d.rule}) tagged, a verified clause not resting on the varga test: ${JSON.stringify(r.tags)}`)
        if (p === 'Su') {
          const a = await wrapAudit(page)
          ctx.check(a.split.length === 0 && a.overrun.length === 0 && a.lead.length === 0, `Phaladīpikā, Su focused: every unit of the inspector on one line, none past its column${a.split.length ? `; split: ${a.split.join(' | ')}` : ''}${a.overrun.length ? `; past its column: ${a.overrun.slice(0, 6).join(' | ')}` : ''}`)
          const cf = copyFaults(await copyAudit(page))
          ctx.check(cf.length === 0, `Phaladīpikā, Su focused: a copy of each kv value holds its visible words${cf.length ? `; ${cf.join(' | ')}` : ''}`)
        }
      }
      ctx.check(wrong.length === 0 && seen.some((x) => / Unverified$/.test(x)) && seen.some((x) => !/ Unverified$/.test(x)), `Phaladīpikā: the inspector's Avasthā row tags each Dīptādi state decided by a varga clause or resting on the varga test with the shared Unverified tag after its name, its reason in the title, and no other (${seen.join(', ')})${wrong.length ? `; wrong: ${wrong.join(' | ')}` : ''}`)
      await choose('Su')
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate(() => document.fonts.ready)
          await ins.locator('dl.kv dt', { hasText: 'Avasthā' }).evaluate((el) => el.scrollIntoView({ block: 'center' }))
          await ctx.shot(`overview-${w}-inspector-su-avastha-unverified-${theme.split('-')[1]}`, ins)
        }
      }
      // a state another clause decides that rests on the varga test (Ma Śakta), at the narrow width
      await choose('Ma')
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.evaluate(() => document.fonts.ready)
        await ins.locator('dl.kv dt', { hasText: 'Avasthā' }).evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await ctx.shot(`overview-1280-inspector-ma-avastha-unverified-${theme.split('-')[1]}`, ins)
      }
      await choose('Su')
      await ctx.setTheme('parchment-light')
      await ctx.setMode('hi')
      await page.evaluate(() => document.fonts.ready)
      const hi = await avRow()
      ctx.check(hi.tags.length === 1 && hi.tags[0].shared && hi.tags[0].after && hi.tags[0].oneLine && hi.deep.length === 1, `Devanagari, Su focused: the tag follows the state's Devanagari name (“${hi.deep.join(', ')}”; ${JSON.stringify(hi.tags.map((t) => ({ after: t.after, oneLine: t.oneLine })))})`)
      await ins.locator('dl.kv dt', { hasText: 'Avasthā' }).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await ctx.shot('overview-1280-inspector-su-avastha-unverified-devanagari', ins)
    } finally {
      await ctx.setMode('English')
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await reopen(before)
    }
    const after = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.jaimini.avastha.deeptadiScheme)
    ctx.check(after === before, `the Dīptādi scheme is restored (${after})`)
  })

  await ctx.step('Overview: back to the run’s state', async () => {
    await ctx.setTheme('parchment-light')
    const clear = page.locator('aside.inspector .ins-clear')
    if (await clear.count()) await clear.click()
    await setWindow(ctx, start.w, start.h)
    await setInspector(page, startInspector)
    await ctx.setMode('English')
  })
}
