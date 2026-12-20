/**
 * Transits (U5; plan-redesign §3.5, docs/spec/redesign/U5.md §6):
 * - the tab renders and its charts pass verifyCharts; transit labels carry the D26 cue: upright, 500, text-2, a `t`
 *   before the abbreviation (U5 QA2 #2, #3);
 * - stepping a day keeps the transit overlay while the next chart computes (stale-while-revalidate: the count of
 *   `g.lbl[data-kind="transit"]` never drops to 0), and the new chart shows the nine transit grahas;
 * - the gocara table has BAV and SAV columns; the SAV strip over the 12 signs sums to 337;
 * - the nakṣatra wheel: one tab stop with roving focus over the natal grahas, ring text ≥ 10 px, no two labels
 *   overlap, and the Lagna line is drawn in --lagna (never the accent); the ring texts are hidden from the
 *   accessibility tree, the transits are a named group, the natal Lagna reads "Lagna in …"; a retrograde marker is the
 *   D1's size (9 px at DPR 2), a `mk` suffix raised to the cap line (U5 cohesion #7); no sign sector is washed;
 * - the nakṣatra ring follows the label script (IAST `sa-Latn` in English and IAST, as every nakṣatra name in the
 *   app, model/names; Devanagari `hi`), and every ring label fits its sector's chord at r = 150;
 * - the gocara table: a fixed layout, 24 px rows under a 28 px header, a narrow R/C column (48 of 784), no clipped
 *   cell, the Lagna as kakṣyā lord written As (never La); the Planet table's grammar: header 500 11/14 text-3 over a
 *   --line rule, rows 400 text-2 on --line-faint hairlines (none under the last), the graha's abbreviation 600 and its
 *   name without alias, 17 px / 10.5 px tags, the R/C cell only R and C tags;
 * - no leader, tick or Lagna line enters a wheel label's box (DESIGN §4.7 rule 1);
 * - "." and "n" work with the focus on the view bar's Transit tab;
 * - at 150 % and 200 % zoom (1280 × 800) the SAV strip's graha lists wrap in their cells, nothing is cut;
 * - an observer picked from the keyboard keeps the focus in the field with its admin area; "Use home place" / "Use
 *   birthplace" hands the focus to the home-place slot ("Set as home" or "Home place", as on the Pañcāṅga);
 * - screenshots at 1440 × 900 and 1280 × 800, light and dark.
 */
import { viewTabStep } from '../lib/harness.mjs'
import { FROZEN, freezeAt, unfreeze } from './instruments/kakshya.mjs'

const W0 = { w: 1440, h: 900 }

async function setWindow(ctx, w, h) {
  const { app, page } = ctx
  await app.evaluate(
    ({ BrowserWindow }, [cw, ch]) => {
      const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
      win.setContentSize(cw, ch)
    },
    [w, h],
  )
  await page.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, { ww: w, hh: h }, { timeout: 5_000 }).catch(() => undefined)
  await page.waitForTimeout(400)
}

/** The label language (the Overview view bar's radio group): read it, or set it. */
async function labelMode(ctx) {
  await ctx.openTab('Overview')
  const g = ctx.page.getByRole('radiogroup', { name: 'Label language' })
  for (const v of ['English', 'IAST', 'देवनागरी']) if (await g.getByRole('radio', { name: v, exact: true }).isChecked()) return v
  return 'English'
}
async function setLabelMode(ctx, v) {
  await ctx.openTab('Overview')
  await ctx.page.getByRole('radiogroup', { name: 'Label language' }).getByRole('radio', { name: v, exact: true }).click()
}

/**
 * U5 cohesion #7, q1 #7: the wheel's R in the grammar of the D1 beside it (`facts` from viewFacts). `grammar*`: the
 * marker's size, weight, lead and rise as drawn; `place*`: its placement measured against the D1's own R on the same
 * screen, both superscripts (a lead of 1 px or more, the R's capitals at least 1 px over the name's) where the D1 is M
 * or larger, or both suffixes (no lead, the R raised by `baselineRise`, its capitals' top to the name's cap line and at
 * least 1 px over its baseline, within 0.6 px) where it is S.
 * U5 cohesion f3 (SCOPE I4, DESIGN §2.2, the requirement updated): the wheel's R is the D1's size and never under the
 * 10 px floor (`wheelMarker`), so it is 10 px while the D1 draws 9 px markers at DPR 2 (U2's `minChartFont`); the D1's
 * own sizes are reported, not required here (the chart's floor is U2's, and the type-floor audit reads it). A 10 px
 * suffix on a 10 px name stands its least rise, 1 px, so its capitals are 1 px over the name's (0.27 px with 9 px), and
 * the superscript stands `WHEEL_SUP_RISE`, 1.7 px.
 */
function markerVerdict(f) {
  const d1px = f.d1mkSizes.length ? Math.max(...f.d1mkSizes.map(parseFloat)) : f.dpr >= 2 ? 9 : 10
  const want = `${Math.max(10, d1px)}px`
  const sup = /^(M|L|XL)$/.test(f.d1sc ?? '')
  const grammar = sup ? `${want} 600 dx 1 dy -1.7` : `${want} 600 dx 0 dy -1`
  const isSup = (m) => m.lead >= 1 - 0.02 && m.capOver >= 1
  const isSuffix = (m) => Math.abs(m.lead) < 0.6 && Math.abs(m.rise - Math.max(1, 0.727 * (m.ab - m.mk))) <= 0.6
  const fmt = (m) => `${m.t} ${m.mk} px on ${m.ab}, rise ${m.rise.toFixed(2)}, lead ${m.lead.toFixed(2)}, caps ${m.capOver.toFixed(2)} over`
  return {
    grammarOk: f.mk.length > 0 && f.mk.every((m) => m === `${m.split(' ')[0]} ${grammar}`),
    grammarText: `the wheel's retrograde markers are the D1's grammar (the D1 at ${f.d1sc}) at its size, 10 px at least: ${grammar} (${f.mk.length}: ${f.mk.join('; ') || 'none retrograde'}; the D1's ${f.d1mkSizes.join(', ') || 'none'})`,
    placeOk: f.d1mk.length > 0 && f.wheelMk.length > 0 && [...f.d1mk, ...f.wheelMk].every(sup ? isSup : isSuffix),
    placeText: `the wheel places its R as the D1 beside it does, ${sup ? 'a superscript' : 'a raised suffix'} (D1 ${f.d1sc}: ${f.d1mk.map(fmt).join('; ')}; wheel: ${f.wheelMk.map(fmt).join('; ')})`,
  }
}

/** In the page: the showing Transits view's facts. */
function viewFacts() {
  /** A wheel label's name: the transit group's own, or the natal button's inside it. */
  const nameOf = (g) => g.getAttribute('aria-label') ?? g.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '?'
  /**
   * U5 cf2 #12: a wheel tick holding grahas of two signs, or a label whose centre stands outside its graha's sign, natal
   * or transit (U5 q1 #2, the requirement updated: a natal label marked `data-over` was exempt, so natal Ra stood in
   * Cancer while the check passed).
   */
  const signSplit = (svg) => [
    ...[...svg.querySelectorAll('line.wheel-tick')].filter((t) => (t.dataset.signs ?? '').split(' ').length !== 1).map((t) => `a tick holds signs ${t.dataset.signs}`),
    ...[...svg.querySelectorAll('.wheel-body[data-sign]')].filter((g) => g.dataset.sign !== g.dataset.shownSign).map((g) => `${nameOf(g)} shown in sign ${g.dataset.shownSign}`),
  ]
  /**
   * Cohesion review 8, 10; U5 w2r #2, #3: how far each wheel label's whole box (its text's bounding box, marker
   * included), natal and transit, stands inside its graha's sign, from the sign sector's two boundary rays (px of the
   * 400-unit wheel; negative: a corner reaches over), with its ring and the wheel's own mark where the sign cannot hold
   * it (`data-over`: none, no room even alone; crowded, room for each but not all).
   */
  const signBox = (svg) => {
    const C = [200, 200]
    const sectors = [...svg.querySelectorAll('path.wheel-sign')].map((p) => {
      const n = (p.getAttribute('d') ?? '').match(/-?[\d.]+/g).map(Number)
      // M x0 y0 A r r 0 large sweep x1 y1 …: the sector's outer arc runs from the sign's first degree to its last.
      return [
        [n[0], n[1]],
        [n[7], n[8]],
      ]
    })
    const labels = [...svg.querySelectorAll('.wheel-body[data-sign]')]
    return labels.map((g) => {
      const [p0, p1] = sectors[Number(g.dataset.sign)]
      const mid = [(p0[0] + p1[0]) / 2 - C[0], (p0[1] + p1[1]) / 2 - C[1]]
      const b = g.querySelector('text').getBBox()
      const cs = [
        [b.x, b.y],
        [b.x + b.width, b.y],
        [b.x, b.y + b.height],
        [b.x + b.width, b.y + b.height],
      ]
      const sideAt = (p, [x, y]) => {
        const L = Math.hypot(p[0] - C[0], p[1] - C[1])
        const v = [(p[0] - C[0]) / L, (p[1] - C[1]) / L]
        const s = Math.sign(v[0] * mid[1] - v[1] * mid[0])
        return s * (v[0] * (y - C[1]) - v[1] * (x - C[0]))
      }
      // Each corner's distance inside the sign (the nearer boundary ray): the least is the box's margin; the greatest
      // positive says part of the box stands in its own sign. The box's centre likewise (U5 q1 #2: measured, not the
      // wheel's own data-shown-sign).
      const inside = cs.map((c) => Math.min(sideAt(p0, c), sideAt(p1, c)))
      const mid0 = [b.x + b.width / 2, b.y + b.height / 2]
      const r2 = (x) => Math.round(x * 100) / 100
      return { name: nameOf(g), ring: g.closest('.wheel-transit') ? 'transit' : 'natal', m: r2(Math.min(...inside)), part: r2(Math.max(...inside)), centre: r2(Math.min(sideAt(p0, mid0), sideAt(p1, mid0))), over: g.dataset.over ?? null }
    })
  }
  /**
   * U5 w2r #4 (leaders bent at the tick, or two met at one tick in a Y): each leader against the tick it continues. The
   * leader `M t L e` must start where a tick ends (its x2 y2, to the path's 2 decimals) and run on that tick's line (e
   * within 0.02 px of it); a radial one also on the tick's radius. No two leaders start at one tick.
   * U5 converge-2 (a sign's group, `LADDER`): a crowded sign's ticks are joined by a bracket on their inner ends, and its
   * one leader starts on that bracket (on its radius, within its arc, to 0.02 px), not at a tick's end; one leader per
   * bracket, and a radial one on its start's radius.
   */
  const pointerFaults = (svg) => {
    const C = [200, 200]
    const ticks = [...svg.querySelectorAll('line.wheel-tick')].map((t) => ['x1', 'y1', 'x2', 'y2'].map((a) => Number(t.getAttribute(a))))
    const brackets = [...svg.querySelectorAll('path.wheel-bracket')].map((b) => {
      const n = (b.getAttribute('d') ?? '').match(/-?[\d.]+/g)?.map(Number) ?? []
      return { r: Number(b.dataset.r), a: [n[0], n[1]], b: [n.at(-2), n.at(-1)] }
    })
    const ang = (u, v) => {
      const a = Math.atan2(u[1] - C[1], u[0] - C[0])
      const b = Math.atan2(v[1] - C[1], v[0] - C[0])
      const x = Math.abs(a - b) % (2 * Math.PI)
      return Math.min(x, 2 * Math.PI - x)
    }
    const onBracket = (br, s) => Math.abs(Math.hypot(s[0] - C[0], s[1] - C[1]) - br.r) < 0.02 && ang(br.a, s) + ang(s, br.b) - ang(br.a, br.b) < 1e-4
    const offLine = ([ax, ay], [bx, by], [px, py]) => Math.abs((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / (Math.hypot(bx - ax, by - ay) || 1)
    const out = []
    const used = new Map()
    const usedBr = new Set()
    for (const p of svg.querySelectorAll('path.wheel-leader')) {
      const n = (p.getAttribute('d') ?? '').match(/-?[\d.]+/g)?.map(Number) ?? []
      const s = [n[0], n[1]]
      const e = [n[2], n[3]]
      const k = ticks.findIndex((t) => Math.hypot(t[2] - s[0], t[3] - s[1]) < 0.01)
      const kb = k < 0 ? brackets.findIndex((br) => onBracket(br, s)) : -1
      if (kb >= 0) {
        if (usedBr.has(kb)) out.push(`two leaders start on the bracket at r ${brackets[kb].r}`)
        usedBr.add(kb)
        if (p.dataset.kind === 'radial' && offLine(C, s, e) > 0.02) out.push(`radial leader ${p.getAttribute('d')} off its radius by ${offLine(C, s, e).toFixed(3)} px`)
        continue
      }
      if (k < 0) {
        out.push(`leader ${p.getAttribute('d')} starts at no tick's end and on no bracket`)
        continue
      }
      const t = ticks[k]
      if (used.has(k)) out.push(`two leaders start at the tick ending at ${t[2].toFixed(2)} ${t[3].toFixed(2)}`)
      used.set(k, p)
      const bend = offLine([t[0], t[1]], [t[2], t[3]], e)
      if (bend > 0.02) out.push(`leader ${p.getAttribute('d')} bends off its tick by ${bend.toFixed(3)} px`)
      if (p.dataset.kind === 'radial' && offLine(C, [t[0], t[1]], e) > 0.02) out.push(`radial leader ${p.getAttribute('d')} off its radius by ${offLine(C, [t[0], t[1]], e).toFixed(3)} px`)
    }
    return out
  }
  /**
   * The gocara table against the Planet table's grammar (overview.css `.ptable`): the header 500 11/14 in text-3 over
   * a 1 px --line rule; body cells 400 in text-2 on --line-faint hairlines, none under the last row; the graha cell an
   * abbreviation 600 in text-1 and the name without its alias; table tags 17 px high, 10.5 px; the R/C cell only tags.
   */
  function gocaraGrammar(root, gt) {
    const ink = (v) => {
      const s = document.createElement('span')
      s.style.color = `var(${v})`
      root.appendChild(s)
      const c = getComputedStyle(s).color
      s.remove()
      return c
    }
    const C = { t1: ink('--text-1'), t2: ink('--text-2'), t3: ink('--text-3'), line: ink('--line'), faint: ink('--line-faint') }
    const heads = [...gt.querySelectorAll('thead th')].map((th) => getComputedStyle(th))
    const rows = [...gt.querySelectorAll('tbody tr')]
    const cells = rows.flatMap((r) => [...r.children])
    const upper = rows.slice(0, -1).flatMap((r) => [...r.children])
    const last = [...(rows.at(-1)?.children ?? [])]
    const uniq = (xs) => [...new Set(xs)].join(', ')
    return {
      head: uniq(heads.map((cs) => `${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight}`)),
      headInk: heads.every((cs) => cs.color === C.t3),
      headRule: heads.every((cs) => cs.borderBottomWidth === '1px' && cs.borderBottomStyle === 'solid' && cs.borderBottomColor === C.line),
      cellWeight: uniq(cells.map((c) => getComputedStyle(c).fontWeight)),
      cellInk: cells.every((c) => getComputedStyle(c).color === C.t2),
      hairlines: upper.every((c) => {
        const cs = getComputedStyle(c)
        return cs.borderBottomWidth === '1px' && cs.borderBottomStyle === 'solid' && cs.borderBottomColor === C.faint
      }),
      lastRule: uniq(last.map((c) => getComputedStyle(c).borderBottomWidth)),
      gab: uniq([...gt.querySelectorAll('tbody th .gab')].map((e) => `${getComputedStyle(e).fontWeight}${getComputedStyle(e).color === C.t1 ? ' text-1' : ' other ink'}`)),
      gname: [...gt.querySelectorAll('tbody th .gname')].map((e) => e.textContent.trim()),
      tags: uniq([...gt.querySelectorAll('.tag')].map((t) => `${t.getBoundingClientRect().height}px ${getComputedStyle(t).fontSize}`)),
      rcOnlyTags: rows.every((r) => [...r.lastElementChild.childNodes].every((n) => n.nodeType === 1 && n.classList.contains('tag'))),
      rc: rows.map((r) => [...r.lastElementChild.querySelectorAll('.tag')].map((t) => t.textContent.trim().slice(0, 1)).join('') || '-').join(' '),
    }
  }

  const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
  if (!root) return null
  const heads = [...root.querySelectorAll('table.gt thead th')].map((th) => th.textContent.trim())
  const savCells = [...root.querySelectorAll('.sav-c:not(.tot) .v')].map((b) => Number(b.textContent))
  const total = Number(root.querySelector('.sav-c.tot .v')?.textContent ?? NaN)
  const svg = root.querySelector('svg.wheel-svg')
  const scale = svg ? svg.getBoundingClientRect().width / 400 : 0
  const labels = svg ? [...svg.querySelectorAll('text.wheel-label')] : []
  const boxes = labels.map((t) => ({ t: t.textContent, b: t.getBBox() }))
  const overlaps = []
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].b
      const b = boxes[j].b
      if (a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5) overlaps.push(`${boxes[i].t}×${boxes[j].t}`)
    }
  const ringText = svg ? [...svg.querySelectorAll('text.wheel-label, text.wheel-nak-label, text.wheel-sign-label')].map((t) => parseFloat(getComputedStyle(t).fontSize) * scale) : []
  const lagna = svg?.querySelector('line.wheel-lagna')
  // No stroke crosses text (DESIGN §4.7 rule 1): the length of every leader, tick and Lagna-line piece inside any
  // label's box (getBBox, the marker included), by Liang–Barsky clipping.
  const inBox = (x0, y0, x1, y1, b) => {
    const dx = x1 - x0
    const dy = y1 - y0
    const ps = [-dx, dx, -dy, dy]
    const qs = [x0 - b.x, b.x + b.width - x0, y0 - b.y, b.y + b.height - y0]
    let t0 = 0
    let t1 = 1
    for (let i = 0; i < 4; i++) {
      if (ps[i] === 0) {
        if (qs[i] < 0) return 0
      } else {
        const r = qs[i] / ps[i]
        if (ps[i] < 0) t0 = Math.max(t0, r)
        else t1 = Math.min(t1, r)
      }
    }
    return t1 > t0 ? (t1 - t0) * Math.hypot(dx, dy) : 0
  }
  // Lines (ticks, the Lagna) as one segment each; a leader path (an elbow with arcs) sampled every 0.5 px.
  const strokes = svg
    ? [
        ...[...svg.querySelectorAll('line.wheel-tick, line.wheel-lagna')].map((ln) => ({ cls: ln.getAttribute('class'), segs: [['x1', 'y1', 'x2', 'y2'].map((a) => Number(ln.getAttribute(a)))] })),
        // A group's bracket (U5 converge-2) as a stroke too: no label may stand on it.
        ...[...svg.querySelectorAll('path.wheel-leader, path.wheel-bracket')].map((p) => {
          const n = Math.max(2, Math.ceil(p.getTotalLength() / 0.5))
          const pts = Array.from({ length: n + 1 }, (_, k) => p.getPointAtLength((p.getTotalLength() * k) / n))
          return { cls: `${p.getAttribute('class')} ${p.dataset.kind}`, segs: pts.slice(1).map((q, k) => [pts[k].x, pts[k].y, q.x, q.y]) }
        }),
      ]
    : []
  const crossings = []
  for (const st of strokes)
    for (const l of boxes) {
      const len = st.segs.reduce((a, [x0, y0, x1, y1]) => a + inBox(x0, y0, x1, y1, l.b), 0)
      if (len > 0.01) crossings.push(`${st.cls} through ${l.t} (${len.toFixed(2)} px)`)
    }
  const gt = root.querySelector('table.gt')
  const gtRows = gt ? [...gt.querySelectorAll('tbody tr')].map((r) => r.getBoundingClientRect().height) : []
  const chord = 2 * 150 * Math.sin(((360 / 27 / 2) * Math.PI) / 180)
  const probe = document.createElement('span')
  probe.style.color = 'var(--lagna)'
  root.appendChild(probe)
  const lagnaColor = getComputedStyle(probe).color
  probe.style.color = 'var(--accent)'
  const accentColor = getComputedStyle(probe).color
  probe.remove()
  return {
    transitLbl: root.querySelectorAll('g.lbl[data-kind="transit"]').length,
    heads,
    rows: root.querySelectorAll('table.gt tbody tr').length,
    kakshya: [...root.querySelectorAll('table.gt tbody tr')].map((tr) => tr.children[8]?.textContent.trim() ?? ''),
    // Cohesion review 1: the kakṣyā cells' marks and the title's words (a point, as the Aṣṭakavarga view says it).
    kakMarks: [...root.querySelectorAll('table.gt tbody tr')].map((tr) => [...(tr.children[8]?.querySelectorAll('.pmark') ?? [])].map((m) => `${m.classList.contains('pdigit') ? 'digit' : m.tagName.toLowerCase()}${m.classList.contains('on') ? ' on' : ''}:${m.getAttribute('aria-label')}`).join(',')),
    gNote: root.querySelector('.tr-gochara .panel-h')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
    savCells,
    savSum: savCells.reduce((a, b) => a + b, 0),
    total,
    stops: svg ? svg.querySelectorAll('.wheel-natal [tabindex="0"]').length : 0,
    rest: svg ? svg.querySelectorAll('.wheel-natal [tabindex="-1"]').length : 0,
    transitWheel: svg ? svg.querySelectorAll('text.wheel-label.transit').length : 0,
    minText: ringText.length ? Math.min(...ringText) : 0,
    overlaps,
    lagnaStroke: lagna ? getComputedStyle(lagna).stroke : null,
    ringHidden: svg ? [...svg.querySelectorAll('text.wheel-nak-label, text.wheel-sign-label')].every((t) => t.getAttribute('aria-hidden') === 'true') : false,
    transitGroup: svg?.querySelector('g[role="group"][aria-label="Transits"]')?.querySelectorAll('[role="img"][aria-label^="transit "]').length ?? 0,
    lagnaName: svg?.querySelector('.wheel-natal [aria-label^="Lagna in "]')?.getAttribute('aria-label') ?? null,
    mk: svg ? [...svg.querySelectorAll('text.wheel-label tspan.mk')].map((t) => `${t.textContent} ${getComputedStyle(t).fontSize} ${getComputedStyle(t).fontWeight} dx ${t.getAttribute('dx')} dy ${t.getAttribute('dy')}`) : [],
    // U5 cohesion #7: the D1's own R markers beside the wheel, their size (the chart's: 9 px at DPR 2, 10 at DPR 1, until
    // U2 raises them to the 10 px floor; the wheel's are max(10, these), U5 cohesion f3).
    d1mkSizes: [...new Set([...root.querySelectorAll('.tr-d1 g.lbl text.mk')].map((t) => getComputedStyle(t).fontSize))],
    // U5 q1 #7: the placement of each R. The D1's size class (`data-sc`); each D1 R's rise over its token's baseline,
    // its lead after the abbreviation and how far its capitals stand over the abbreviation's (Inter's cap height 0.727);
    // each wheel R's (its tspan's dx and dy over a 10 px abbreviation).
    d1sc: root.querySelector('.tr-d1 figure.chart')?.getAttribute('data-sc') ?? null,
    d1mk: [...root.querySelectorAll('.tr-d1 g.lbl')]
      .filter((g) => g.querySelector('text.mk'))
      .map((g) => {
        const a = g.querySelector('text.lbl-text')
        const m = g.querySelector('text.mk')
        const ab = parseFloat(getComputedStyle(a).fontSize)
        const mk = parseFloat(getComputedStyle(m).fontSize)
        const rise = Number(a.getAttribute('y')) - Number(m.getAttribute('y'))
        return { t: `${a.textContent}${m.textContent}`, ab, mk, rise, lead: Number(m.getAttribute('x')) - (Number(a.getAttribute('x')) + Number(a.getAttribute('data-w'))), capOver: rise + 0.727 * mk - 0.727 * ab }
      }),
    wheelMk: svg
      ? [...svg.querySelectorAll('text.wheel-label tspan.mk')].map((t) => {
          const mk = parseFloat(getComputedStyle(t).fontSize)
          const ab = parseFloat(getComputedStyle(t.parentElement).fontSize)
          const rise = -Number(t.getAttribute('dy'))
          return { t: `${t.parentElement.firstChild.textContent}${t.textContent}`, ab, mk, rise, lead: Number(t.getAttribute('dx')), capOver: rise + 0.727 * mk - 0.727 * ab }
        })
      : [],
    dpr: window.devicePixelRatio,
    washed: svg ? [...svg.querySelectorAll('path.wheel-sign')].filter((p) => getComputedStyle(p).fill !== 'none').length : -1,
    leaders: svg ? svg.querySelectorAll('path.wheel-leader').length : 0,
    leaderKinds: svg ? [...svg.querySelectorAll('path.wheel-leader')].map((p) => p.dataset.kind) : [],
    leaderPaths: svg ? [...svg.querySelectorAll('path.wheel-leader')].map((p) => ({ d: p.getAttribute('d'), kind: p.dataset.kind })) : [],
    // U5 q2 #2: each transit leader's length (its `M t L e`, wheel px), and the separator's radius (the natal band takes
    // the depth its labels need).
    transitLeads: svg
      ? [...svg.querySelectorAll('path.wheel-leader.transit')].map((p) => {
          const n = (p.getAttribute('d') ?? '').match(/-?[\d.]+/g)?.map(Number) ?? []
          return Math.round(Math.hypot(n[2] - n[0], n[3] - n[1]) * 100) / 100
        })
      : [],
    sep: Number(svg?.querySelector('circle.wheel-sep')?.getAttribute('data-r') ?? NaN),
    signSplit: svg ? signSplit(svg) : [],
    signBox: svg ? signBox(svg) : [],
    pointerFaults: svg ? pointerFaults(svg) : ['no wheel'],
    ticks: svg ? svg.querySelectorAll('line.wheel-tick').length : 0,
    crossings,
    nak: svg ? [...svg.querySelectorAll('text.wheel-nak-label')].map((t) => ({ s: t.childNodes[0]?.nodeValue ?? '', lang: t.getAttribute('lang'), w: t.getComputedTextLength() })) : [],
    chord,
    gt: gt
      ? {
          layout: getComputedStyle(gt).tableLayout,
          rowMin: Math.min(...gtRows),
          rowMax: Math.max(...gtRows),
          head: gt.querySelector('thead tr').getBoundingClientRect().height,
          rc: gt.querySelector('thead th:last-child').getBoundingClientRect().width,
          width: gt.getBoundingClientRect().width,
          align: [...gt.querySelectorAll('thead th')].map((th) => getComputedStyle(th).textAlign[0]).join(''),
          rowAlign: getComputedStyle(gt.querySelector('tbody th')).textAlign,
          clipped: [...gt.querySelectorAll('td, th')].filter((c) => c.scrollWidth > c.clientWidth + 0.5).map((c) => c.textContent.trim()),
          grammar: gocaraGrammar(root, gt),
        }
      : null,
    lagnaColor,
    accentColor,
    when: root.querySelector('.tr-when h2.date')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    busy: !!root.querySelector('[aria-busy="true"]'),
    over: root.scrollWidth - root.clientWidth,
    raw: /\bundefined\b|\bNaN\b|\[object/.test(root.innerText),
  }
}

/**
 * In the page: the showing Transits view's content line (U5 QA #3), its head height, the gocara rows' baselines (#16)
 * and graha cells (#17), the D1 frame against the wheel's outer ring (#26) and the two captions.
 */
function lineFacts() {
  const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
  const text = (el) => {
    const rg = document.createRange()
    rg.selectNodeContents(el)
    const rs = [...rg.getClientRects()].filter((q) => q.width > 0)
    return { l: Math.min(...rs.map((q) => q.left)), r: Math.max(...rs.map((q) => q.right)) }
  }
  const base = (el) => {
    const mk = document.createElement('span')
    mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    el.insertBefore(mk, el.firstChild)
    const y = mk.getBoundingClientRect().top
    mk.remove()
    return y
  }
  const r3 = (x) => Math.round(x * 1000) / 1000
  const panels = [...root.querySelectorAll('.panel')].map((p) => {
    const r = p.getBoundingClientRect()
    const cs = getComputedStyle(p)
    return [r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth)]
  })
  const items = [...root.querySelectorAll('.tr-place > *')].filter((x) => x.getClientRects().length > 0 && x.textContent.trim())
  const big = (els) => els.map((e) => [e, e.getBoundingClientRect()]).sort((a, b) => b[1].width * b[1].height - a[1].width * a[1].height)[0]?.[1] ?? null
  const frame = big([...root.querySelectorAll('.tr-d1 svg rect, .tr-d1 svg path, .tr-d1 svg polygon')])
  const ring = root.querySelector('.wheel-svg .wheel-bg')?.getBoundingClientRect() ?? null
  // U5 converge-2: the D1's legend is U2's ChartLegend in `.tr-d1-cap`; the wheel's is its `.wheel-cap`.
  const caps = [...root.querySelectorAll('.tr-charts .tr-d1-cap, .tr-charts .tr-wheel .wheel-cap')].map((c) => ({ top: c.getBoundingClientRect().top, t: c.textContent.trim() }))
  const rows = [...root.querySelectorAll('table.gt tbody tr')].map((tr) => {
    const bs = [...tr.children].map((c) => base(c))
    const ab = tr.querySelector('th .gab')
    const nm = tr.querySelector('th .gname')
    return { g: ab?.textContent.trim() ?? '', spread: r3(Math.max(...bs) - Math.min(...bs)), gap: ab && nm ? r3(text(nm).l - text(ab).r) : null, name: nm ? r3(text(nm).l) : null }
  })
  // U5 QA2 #4: each caption on one line; #6: the gocara table's rules and the SAV strip span the panel's text column;
  // #7: the SAV strip is a real 1 px border with a square Total cell clipped inside it; #8, #9: panel titles are whole
  // pixels tall and side-by-side titles share a baseline.
  // The visual lines of an element's text (U5 cf2 #4: corrected). A range over the element's contents also returns the
  // boxes of its block children (`.cap-line`), whose tops sit a half-leading above their text's, so the caption's two
  // lines counted as three: count the text nodes' own rects only, one line per run of rects whose centres lie within
  // half a rect's height of each other (a fallback face in a `lang` span sits a pixel or two off its neighbours).
  const lines = (el) => {
    const rects = []
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const rg = document.createRange()
      rg.selectNodeContents(n)
      rects.push(...[...rg.getClientRects()].filter((q) => q.width > 0 && q.height > 0))
    }
    const mids = rects.map((q) => ({ y: q.top + q.height / 2, h: q.height })).sort((a, b) => a.y - b.y)
    let count = 0
    let last = -Infinity
    for (const m of mids) {
      if (m.y - last > m.h / 2) count++
      last = m.y
    }
    return count
  }
  const gt = root.querySelector('table.gt')
  const gtPanel = gt?.closest('.panel')
  const col = (p) => {
    const r = p.getBoundingClientRect()
    const cs = getComputedStyle(p)
    return [r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth)]
  }
  const sav = root.querySelector('.sav-r')
  const tot = root.querySelector('.sav-c.tot')
  const savCs = sav ? getComputedStyle(sav) : null
  const titles = [...root.querySelectorAll('.panel-h h3')].filter((h) => h.getClientRects().length).map((h) => ({ h: h.getBoundingClientRect().height, top: h.getBoundingClientRect().top, base: base(h), panel: h.closest('.panel')?.className ?? '' }))
  return {
    // U5 converge-2: the D1's legend is U2's ChartLegend (`.chart-legend`, lines `.lg-line`, keys `.lk`); the wheel's
    // its own caption (`.cap-line`, `.cap-k`).
    capLines: [...root.querySelectorAll('.tr-charts .tr-d1-cap .chart-legend, .tr-charts .tr-wheel .wheel-cap')].map(lines),
    // U5 QA3 #4, #10; cohesion review 5: each caption's keys in the Overview legend's grammar: the drawn sample (an svg,
    // its height and its own letters), the words after it, the gap between them and the lines the words span.
    capKeys: [...root.querySelectorAll('.tr-charts .tr-d1-cap .chart-legend, .tr-charts .tr-wheel .wheel-cap')].map((c) =>
      [...c.querySelectorAll('.cap-k, .lk')].map((k) => {
        const sw = k.firstElementChild
        const words = k.lastElementChild
        const isSw = sw?.tagName.toLowerCase() === 'svg' && sw !== words
        return {
          key: k.dataset.key ?? null,
          s: isSw ? sw.textContent.replace(/\s+/g, '') : null,
          h: isSw ? r3(sw.getBoundingClientRect().height) : 0,
          t: words.textContent.replace(/\s+/g, ' ').trim(),
          gap: isSw ? r3(words.getBoundingClientRect().left - sw.getBoundingClientRect().right) : null,
          lines: lines(words),
        }
      }),
    ),
    // U5 cf2 #4, #8; cohesion review 5: each caption's set lines: the keys on it, the gaps between neighbouring keys
    // (16 px, no separator glyph), its text, and whether it runs past the caption.
    capRows: [...root.querySelectorAll('.tr-charts .tr-d1-cap .chart-legend, .tr-charts .tr-wheel .wheel-cap')].map((c) =>
      [...c.querySelectorAll('.cap-line, .lg-line')].map((l) => {
        const ks = [...l.querySelectorAll('.cap-k, .lk')].map((k) => k.getBoundingClientRect())
        return {
          keys: ks.length,
          gaps: ks.slice(1).map((q, i) => r3(q.left - ks[i].right)),
          sep: l.querySelectorAll('.sep').length,
          t: l.textContent.replace(/\s+/g, ' ').trim(),
          over: r3(l.getBoundingClientRect().right - c.getBoundingClientRect().right),
        }
      }),
    ),
    // U5 cf2 #7: the marks the D1 draws (its tokens' R and C), against the keys its caption gives.
    d1Marks: [...root.querySelectorAll('.tr-d1 g.lbl text.mk')].map((m) => m.textContent).join(''),
    // U5 cf2 #11: the Disputed tag of the node rows: where it stands, its text and its colour against --negative; and
    // (cohesion review 6) its face against the Settings tag's: sunken (--bg-sunken), 17 px, 600 10.5.
    disputed: [...root.querySelectorAll('table.gt .tag.gdisp')].map((b) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--negative)'
      document.body.appendChild(probe)
      const neg = getComputedStyle(probe).color
      probe.remove()
      const cell = b.closest('td, th')
      const sunk = document.createElement('span')
      sunk.style.background = 'var(--bg-sunken)'
      document.body.appendChild(sunk)
      const sunken = getComputedStyle(sunk).backgroundColor
      sunk.remove()
      const cs = getComputedStyle(b)
      return { t: b.textContent.trim(), title: b.getAttribute('title') ?? '', inTh: cell?.tagName === 'TH', col: cell ? [...cell.parentElement.children].indexOf(cell) : -1, head: cell ? (gt.querySelectorAll('thead th')[[...cell.parentElement.children].indexOf(cell)]?.textContent.trim() ?? '') : '', negative: cs.color === neg, color: cs.color, face: `${cs.backgroundColor === sunken ? 'sunken' : cs.backgroundColor} ${r3(b.getBoundingClientRect().height)}px ${cs.fontWeight} ${cs.fontSize}` }
    }),
    gocara: gt && gtPanel ? { col: col(gtPanel).map(r3), rule: [r3(gt.querySelector('thead th').getBoundingClientRect().left), r3(gt.querySelector('thead th:last-child').getBoundingClientRect().right)], sav: sav ? [r3(sav.getBoundingClientRect().left), r3(sav.getBoundingClientRect().right)] : null } : null,
    savBox: sav && tot ? { border: `${savCs.borderTopWidth} ${savCs.borderTopStyle}`, overflow: savCs.overflow, totRadius: getComputedStyle(tot).borderTopRightRadius, totIn: r3(sav.getBoundingClientRect().right - tot.getBoundingClientRect().right) } : null,
    titles,
    head: root.querySelector('.tr-head').getBoundingClientRect().height,
    edges: {
      text: [Math.min(...panels.map((p) => p[0])), Math.max(...panels.map((p) => p[1]))],
      left: [text(root.querySelector('.tr-bar .lbl')).l, text(root.querySelector('.tr-head .date')).l, text(root.querySelector('.tr-head .sub')).l],
      right: [text(items[items.length - 1]).r, text(root.querySelector('.tr-head .zone')).r],
    },
    frame: frame ? [r3(frame.top), r3(frame.bottom)] : null,
    ring: ring ? [r3(ring.top), r3(ring.bottom)] : null,
    caps,
    rows,
  }
}

/**
 * Failure isolation: a step before this one that fails part-way can leave Home showing (no view bar). These steps
 * start from an open chart tab, so they report on their own view, not on the step before (whose failure stays reported
 * by that step). Best effort and never throws: when the tab cannot be opened the steps report it themselves.
 */
/**
 * Make an IPC channel answer with an engine error until `restore()` (U5 QA3 #17: each view's error state is captured).
 * The channel's own handler is kept aside (Electron's `ipcMain._invokeHandlers`) and put back as it was. `ok` is false
 * where the Electron build has no such map: the caller then records the capture as not made.
 */
export async function forceIpcError(app, channel) {
  const ok = await app.evaluate(({ ipcMain }, ch) => {
    const map = ipcMain._invokeHandlers
    if (!(map instanceof Map) || !map.has(ch)) return false
    globalThis.__e2eIpcSaved = globalThis.__e2eIpcSaved ?? {}
    globalThis.__e2eIpcSaved[ch] = map.get(ch)
    ipcMain.removeHandler(ch)
    ipcMain.handle(ch, async () => ({ ok: false, error: { code: 'INTERNAL', message: 'forced by the end-to-end run' } }))
    return true
  }, channel)
  const restore = () =>
    app.evaluate(({ ipcMain }, ch) => {
      const saved = globalThis.__e2eIpcSaved?.[ch]
      if (!saved) return false
      ipcMain.removeHandler(ch)
      ipcMain._invokeHandlers.set(ch, saved)
      delete globalThis.__e2eIpcSaved[ch]
      return true
    }, channel)
  return { ok, restore }
}

/**
 * U5 w2r #7: the transit ledger's channel answers as `mode` says until restored: `slow` (the real answer after `ms`),
 * `timeout` (the engine host's TIMEOUT after `ms`, as SCOPE ruling 10's 120 s answer timeout says it) or `cancel`
 * (CANCELLED after `ms`: a newer request or the host's shutdown superseded it).
 */
export async function swapLedger(app, mode, ms) {
  const ch = 'jyotish:transitLedger'
  const ok = await app.evaluate(
    ({ ipcMain }, [c, m, wait]) => {
      const map = ipcMain._invokeHandlers
      if (!(map instanceof Map) || !map.has(c)) return false
      globalThis.__e2eLedgerSaved = globalThis.__e2eLedgerSaved ?? map.get(c)
      const real = globalThis.__e2eLedgerSaved
      ipcMain.removeHandler(c)
      ipcMain.handle(c, async (e, ...a) => {
        await new Promise((r) => setTimeout(r, wait))
        if (m === 'timeout') return { ok: false, error: { code: 'TIMEOUT', message: 'The calculation did not finish within 120 s' } }
        if (m === 'cancel') return { ok: false, error: { code: 'CANCELLED', message: 'superseded by a newer request' } }
        return real(e, ...a)
      })
      return true
    },
    [ch, mode, ms],
  )
  const restore = () =>
    app.evaluate(({ ipcMain }, c) => {
      const real = globalThis.__e2eLedgerSaved
      if (!real) return false
      ipcMain.removeHandler(c)
      ipcMain._invokeHandlers.set(c, real)
      delete globalThis.__e2eLedgerSaved
      return true
    }, ch)
  return { ok, restore }
}

/**
 * Settings → Numerals (display.format.numerals) by the option's value ('latin' | 'devanagari'), then back to the chart
 * tab: the value, not the label (the catalogue's labels change), as the Aṣṭakavarga step sets it.
 */
export async function setNumerals(ctx, value) {
  const { page } = ctx
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('Numerals')
  const row = page.locator('.view-settings .st-row[data-key$="display.format.numerals"]').filter({ visible: true }).first()
  await row.waitFor({ timeout: 10_000 })
  await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await find.fill('')
  await ctx.toWorkspace()
}

/**
 * Settings → the nakṣatra wheel's orientation or direction (display.wheel.orientation | direction) by the option's
 * value, then back to the chart tab.
 */
export async function setWheel(ctx, which, value) {
  const { page } = ctx
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill(`wheel ${which}`)
  const row = page.locator(`.view-settings .st-row[data-key$="display.wheel.${which}"]`).filter({ visible: true }).first()
  await row.waitFor({ timeout: 10_000 })
  await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await find.fill('')
  await ctx.toWorkspace()
}

/**
 * In the page: the visible texts under every visible `sel` that hold a Latin digit, and how many hold a Devanagari one
 * (U5 q1 #2, #3: under Devanagari numerals every figure the view writes is in Devanagari digits). Inputs hold their
 * values outside the text (the date field keeps its ISO date); version strings (`1.2.3`) keep Latin digits.
 */
export function latinDigitTexts(sel) {
  const roots = [...document.querySelectorAll(sel)].filter((r) => r.getClientRects().length > 0)
  if (!roots.length) return { deva: 0, latin: [`no ${sel}`] }
  const latin = new Set()
  let deva = 0
  for (const root of roots) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement
      const t = (n.textContent ?? '').trim()
      if (!t || !el || el.getClientRects().length === 0 || el.closest('.visually-hidden, [hidden]')) continue
      if (/[\u0966-\u096F]/.test(t)) deva += 1
      if (/[0-9]/.test(t.replace(/\bv?\d+\.\d+\.\d+\b/g, ''))) latin.add(`${el.closest('[class]')?.getAttribute('class')?.split(' ')[0] ?? el.tagName}: ${t.slice(0, 60)}`)
    }
  }
  return { deva, latin: [...latin] }
}

/**
 * In the page: the titles (title attributes and SVG `<title>` elements) under every visible `sel` that hold a Latin digit
 * outside a citation's verse (`Phaladīpikā 26.2`, SCOPE C99), how many there are and how many hold a Devanagari digit
 * (detail-QA round 3, r2-29: a title writes its figures in the display's digits, display §4.4).
 */
export function latinDigitTitles(sel) {
  const roots = [...document.querySelectorAll(sel)].filter((r) => r.getClientRects().length > 0)
  if (!roots.length) return { n: 0, deva: 0, latin: [`no ${sel}`] }
  const texts = roots.flatMap((r) => [...[...r.querySelectorAll('[title]')].map((e) => e.getAttribute('title') ?? ''), ...[...r.querySelectorAll('title')].map((t) => t.textContent ?? '')])
  return {
    n: texts.length,
    deva: texts.filter((t) => /[\u0966-\u096F]/.test(t)).length,
    latin: [...new Set(texts.filter((t) => /[0-9]/.test(t.replace(/Phaladīpikā \d+(?:\.\d+)*/g, ''))))],
  }
}

/**
 * Shots of a Śani panel taller than the window (U5 f2 #12: one element shot of it, taller than the 900 px window, came
 * out broken): its head with the timeline, then its list in slices of as many rows as the workspace shows, each slice's
 * first row scrolled to the workspace's top (the header row with the first slice).
 */
async function shotSaturn(ctx, name, sec) {
  const head = sec.locator('.panel-h')
  await head.scrollIntoViewIfNeeded()
  await ctx.shot(`${name}-timeline`, [head, sec.locator('.sat-tl')])
  const rows = sec.locator('table.sat-t tr')
  const hs = await rows.evaluateAll((rs) => rs.map((r) => r.getBoundingClientRect().height))
  const room = await sec.evaluate((e) => (e.closest('.workspace')?.clientHeight ?? 600) - 40)
  for (let i = 0, k = 1; i < hs.length; k++) {
    let j = i
    for (let h = 0; j < hs.length && (j === i || h + hs[j] <= room); j++) h += hs[j]
    await rows.nth(i).evaluate((r) => r.scrollIntoView({ block: 'start' }))
    await ctx.shot(`${name}-list-${k}`, [rows.nth(i), rows.nth(j - 1)])
    i = j
  }
}

/**
 * In the page: how far the workspace scrolls (`scroll`, its scrollHeight) against where the showing Transits view ends
 * (`end`: its last panel's margin box bottom, the view's own bottom padding and border, and the workspace's bottom
 * padding, in the workspace's scroll coordinates), and its client height (U5 f2 #3: the events table's visually hidden
 * caption and cell texts, absolutely positioned with no containing block inside the table's scroll box, stood at their
 * static places down all its rows, and the workspace scrolled 10191 px for a 2260 px page).
 */
export function scrollExtent() {
  const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
  const ws = root?.closest('.workspace')
  const last = root?.lastElementChild
  if (!root || !ws || !last) return null
  const px = (el, p) => parseFloat(getComputedStyle(el)[p]) || 0
  const top = ws.getBoundingClientRect().top + ws.clientTop - ws.scrollTop
  const end = last.getBoundingClientRect().bottom + px(last, 'marginBottom') + px(root, 'paddingBottom') + px(root, 'borderBottomWidth') + px(ws, 'paddingBottom') - top
  return { scroll: ws.scrollHeight, end: Math.round(end * 10) / 10, client: ws.clientHeight }
}

/** Checks `scrollExtent`: the workspace scrolls to the view's end and no further (1 px for scrollHeight's rounding). */
export async function checkScrollExtent(ctx, when) {
  const x = await ctx.page.evaluate(scrollExtent)
  ctx.check(!!x && x.scroll <= Math.max(x.client, Math.ceil(x.end)) + 1, `${when}: the workspace scrolls ${x?.scroll ?? '?'} px for a view ending at ${x?.end ?? '?'} px (client ${x?.client ?? '?'} px)`)
}

/**
 * In the page: the showing Transits view's D1 legend (U5 q2 #1: after round trips through Settings and the label modes
 * its packing went stale, one 665 px line centred in a 400 px caption, cut at the window's left and the card's right).
 * Each set line (`.cap-line`): its keys, the rows they stand in (a line the packing set never wraps), and how far it
 * stands inside the caption and inside its card (the card's inner edges, its border excluded; negative when over).
 */
export function d1LegendFacts() {
  const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
  // U5 converge-2: U2's ChartLegend (`.chart-legend`, its lines `.lg-line`, its keys `.lk`).
  const cap = root?.querySelector('.tr-d1-cap .chart-legend')
  const card = cap?.closest('.panel')
  if (!cap || !card) return null
  const c = cap.getBoundingClientRect()
  const k = card.getBoundingClientRect()
  const cs = getComputedStyle(card)
  const kl = k.left + parseFloat(cs.borderLeftWidth)
  const kr = k.right - parseFloat(cs.borderRightWidth)
  const r2 = (x) => Math.round(x * 100) / 100
  return [...cap.querySelectorAll('.lg-line')].map((l) => {
    const r = l.getBoundingClientRect()
    const tops = [...l.querySelectorAll('.lk')].map((x) => x.getBoundingClientRect().top).sort((a, b) => a - b)
    const rows = tops.reduce((n, t, i) => n + (i === 0 || t - tops[i - 1] > 2 ? 1 : 0), 0)
    return { keys: tops.length, rows, w: r2(r.width), inCap: r2(Math.min(r.left - c.left, c.right - r.right)), inCard: r2(Math.min(r.left - kl, kr - r.right)), t: l.textContent.replace(/\s+/g, ' ').trim() }
  })
}

/**
 * Checks the D1 legend as `d1LegendFacts` reads it: at most two set lines (U5 converge-2, with U2's ChartLegend; the
 * view's own caption was allowed three), each one row, inside its caption and card.
 */
export async function checkD1Legend(ctx, when) {
  const ls = await ctx.page.evaluate(d1LegendFacts)
  ctx.check(
    !!ls && ls.length >= 1 && ls.length <= 2 && ls.every((l) => l.rows === 1 && l.inCap >= -0.5 && l.inCard >= 0),
    `${when}: the D1 legend is ${ls?.length ?? 'no'} line(s) of at most two, each one row inside the caption and the card (${ls?.map((l) => `${l.w} px, ${l.keys} keys in ${l.rows} row(s), ${l.inCap} px in the caption, ${l.inCard} px in the card: "${l.t.slice(0, 32)}…"`).join(' / ') ?? 'no legend'})`,
  )
}

export async function fromChartTab(ctx, name) {
  const { page } = ctx
  try {
    if (await page.locator('.viewbar').count()) return
    const chartTab = page.getByRole('tablist', { name: 'Open charts' }).locator('[role="tab"]:not([aria-label="Home"])').first()
    if (!(await chartTab.count())) return
    console.log(`  note ${name} starts without a chart showing (left by an earlier step): opening the chart tab "${await chartTab.getAttribute('aria-label')}"`)
    await chartTab.click({ timeout: 5_000 })
    await page.locator('.viewbar').waitFor({ timeout: 15_000 })
  } catch (e) {
    console.log(`  note ${name}: the chart tab could not be opened (${e instanceof Error ? e.message.split('\n')[0] : String(e)})`)
  }
}

export async function run(ctx) {
  const { page } = ctx
  const facts = () => page.evaluate(viewFacts)
  const top = () => page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
  const settle = async () => {
    await page.waitForFunction(() => {
      const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
      return !!root && !root.querySelector('[aria-busy="true"]') && !!root.querySelector('table.gt tbody tr')
    }, undefined, { timeout: 20_000 })
    await page.waitForTimeout(200)
  }

  await fromChartTab(ctx, 'Transits')

  await viewTabStep(ctx, 'Transits', 'transits', async () => {
    await settle()
    await ctx.verifyCharts('Transits')
    // D26 (U5 QA2 #2, #3): every transit label, in the D1 and on the wheel, is upright 500 in --text-2 with a `t` prefix.
    const d26 = await page.evaluate(() => {
      const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
      const probe = document.createElement('span')
      probe.style.color = 'var(--text-2)'
      root.appendChild(probe)
      const text2 = getComputedStyle(probe).color
      probe.remove()
      return [...root.querySelectorAll('.lbl-text.transit, .wheel-label.transit')]
        .filter((e) => e.getClientRects().length)
        .map((e) => {
          const cs = getComputedStyle(e)
          return { t: e.textContent.trim(), style: cs.fontStyle, weight: cs.fontWeight, ink: cs.fill === text2, cls: e.getAttribute('class'), bare: e.dataset.bare === '1' }
        })
    })
    // U5 converge-2: on the wheel's last rung (`LADDER`, a sign too crowded for its labels at full width) a transit
    // label drops its `t` (data-bare); its ring, weight and ink still mark it. Only a wheel label may, and then it has
    // no `t`; every other keeps the prefix.
    const bad = d26.filter((x) => x.style !== 'normal' || x.weight !== '500' || !x.ink || (x.bare ? !/\bwheel-label\b/.test(x.cls) || /^t[A-Z]/.test(x.t) : !/^t[A-Z]/.test(x.t)))
    ctx.check(
      d26.length >= 18 && bad.length === 0,
      `transit labels carry the D26 cue: upright 500 text-2, \`t\` prefix (${d26.length} labels; ${bad.map((x) => `"${x.t}" ${x.style} ${x.weight} ink ${x.ink} (${x.cls})`).join('; ') || 'all'})`,
    )
    const f = await facts()
    ctx.check(f.transitLbl === 9, `the D1 shows the nine transit grahas (${f.transitLbl})`)
    ctx.check(f.heads.includes('BAV') && f.heads.includes('SAV'), `the gocara table has BAV and SAV columns (${f.heads.join(', ')})`)
    ctx.check(f.rows === 9, `the gocara table has a row per graha (${f.rows})`)
    ctx.check(f.kakshya.every((k) => /^\d [A-Za-z]{2}/.test(k)), `each row names its kakṣyā and lord (${f.kakshya.join(', ')})`)
    ctx.check(f.savCells.length === 12 && f.savSum === 337 && f.total === 337, `SAV over the 12 signs sums to 337 (${f.savCells.join('+')} = ${f.savSum}; the Total cell reads ${f.total})`)
    ctx.check(f.stops === 1 && f.rest === 9, `the wheel's natal grahas are one tab stop (${f.stops} at 0, ${f.rest} at -1)`)
    ctx.check(f.transitWheel === 9, `the wheel's transit ring shows the nine grahas (${f.transitWheel})`)
    ctx.check(f.minText >= 10 - 1e-6, `wheel ring text is at least 10 px (${f.minText.toFixed(2)})`)
    ctx.check(f.overlaps.length === 0, `no two wheel labels overlap (${f.overlaps.join(', ') || 'none'})`)
    ctx.check(f.lagnaStroke === f.lagnaColor && f.lagnaStroke !== f.accentColor, `the wheel's Lagna line is --lagna, not the accent (${f.lagnaStroke})`)
    ctx.check(!f.raw, 'no "undefined", "NaN" or "[object" in the view')
    ctx.check(!f.kakshya.some((k) => /^\d La\b/.test(k)), `the Lagna as kakṣyā lord is As, never La (${f.kakshya.join(', ')})`)
    // Cohesion review 1: a bindu means "no point" in the Aṣṭakavarga view's prastāra, so here a point is a point: the
    // title says "points" and keys the cells' own marks, which follow the prastāra's glyph setting (digit by default).
    // Rāhu and Ketu have no aṣṭakavarga, so their kakṣyā cell names the lord with no mark (the rows are Su … Sa, Ra, Ke).
    ctx.check(
      f.kakMarks.length === 9 && f.kakMarks.slice(0, 7).every((m) => m === 'digit on:a point' || m === 'digit:no point') && f.kakMarks.slice(7).every((m) => m === '') && /points from the natal aṣṭakavarga/.test(f.gNote) && /gave \/ withheld a point \(rekhā\)/.test(f.gNote) && !/bindu/.test(f.gNote),
      `the kakṣyā marks are the prastāra's digit cells on the seven grahas, none on the nodes, and the title says "point", never "bindu" (${f.kakMarks.join(' | ')}; "${f.gNote}")`,
    )
    ctx.check(f.ringHidden && f.transitGroup === 9 && /^Lagna in [A-Z]/.test(f.lagnaName ?? ''), `wheel a11y: ring texts aria-hidden, a "Transits" group of nine, natal "${f.lagnaName}"`)
    // U5 cohesion #7 (the requirement updated: the wheel drew a 7 px superscript beside the D1's 9 px R): the chart's
    // marker at the chart's size (9 px at DPR 2, 10 at DPR 1, the D1's own), 600. U5 q1 #7 (updated again: the wheel
    // wrote a suffix raised 1 px while the D1 beside it, at M, wrote a superscript, so `MeR` read as one word): in the
    // D1's grammar, a superscript after the chart's 1 px lead with its capitals over the name's where the D1 is M or
    // larger (the wheel's foot 2 px up, model/wheel WHEEL_SUP_RISE), a suffix with no lead raised 1 px where it is S.
    {
      const mv = markerVerdict(f)
      ctx.check(mv.grammarOk, mv.grammarText)
      ctx.check(mv.placeOk, mv.placeText)
    }
    ctx.check(f.washed === 0, `no sign sector is washed (${f.washed})`)
    ctx.check(f.crossings.length === 0 && f.ticks >= 9, `no leader, tick or Lagna line enters a wheel label (${f.ticks} tick pieces, ${f.leaders} leaders; ${f.crossings.join('; ') || 'none crosses'})`)
    // U5 cf2 #13: every leader is one straight line (no elbow along the ring, no step notch, no bracket).
    ctx.check(
      f.leaderPaths.length > 0 && f.leaderPaths.every((p) => /^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/.test(p.d) && /^(radial|straight)$/.test(p.kind)),
      `every wheel leader is one straight segment (${f.leaderPaths.filter((p) => !/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/.test(p.d)).map((p) => `${p.kind} ${p.d}`).join('; ') || `${f.leaderPaths.length} straight`})`,
    )
    // U5 w2r #4: one pointer per tick, the tick and its leader on one line, a radial one on the tick's radius.
    ctx.check(f.pointerFaults.length === 0, `every wheel leader continues its own tick on one line, one per tick (${f.pointerFaults.join('; ') || `${f.leaderPaths.length} leaders on ${f.ticks} ticks`})`)
    // U5 cf2 #12: a tick holds grahas of one sign; each label's centre stands in its graha's own sign (U5 q1 #2, the
    // requirement updated: a natal label the wheel marked over its boundary was exempt, and natal Ra stood in Cancer).
    ctx.check(
      f.signSplit.length === 0,
      `no wheel tick or label crosses a sign boundary (${f.signSplit.join('; ') || 'each in its own sign'})`,
    )
    // U5 q1 #2, measured: every label's ink-box centre, natal and transit, at least 2 px inside its sign (the layout keeps
    // the label's own centre 4 px inside; the ink box's centre sits up to 1 px from it, and the browser's box differs from
    // the measured width by a fraction of a px). Ra's stood 16 px inside Cancer.
    const offCentre = f.signBox.filter((l) => l.centre < 2)
    ctx.check(
      f.signBox.length === 19 && offCentre.length === 0,
      `every wheel label's centre at least 2 px inside its own sign (${offCentre.map((l) => `${l.name} ${l.centre}`).join('; ') || `least ${Math.min(...f.signBox.map((l) => l.centre))} px`})`,
    )
    // Cohesion review 8, 10 (tSu astride the Sc / Sg boundary); U5 w2r #2, #3 (the requirement updated: the check read
    // only transit labels, and exempted any sign of three or more, the inner rung and the Lagna's sign, so boxes stood
    // 3–9 px over unflagged): every label's whole box, natal and transit, at least 1 px inside its sign (0.95: the
    // measure is rounded to 0.01 and the text box is the browser's), except a label the wheel itself marks `data-over`,
    // where the geometry has no room (the unit tests check each such mark by an independent scan). All measures listed.
    // A marked label still keeps part of its box in its own sign: it never stands wholly in another.
    const outside = f.signBox.filter((l) => (!l.over && l.m < 0.95) || l.part <= 0)
    ctx.check(
      f.signBox.filter((l) => l.ring === 'transit').length === 9 && f.signBox.filter((l) => l.ring === 'natal').length === 10 && outside.length === 0,
      `every wheel label's box 1 px inside its sign unless marked, a marked one partly inside (${outside.map((l) => l.name).join(', ') || 'none outside'}; ${f.signBox.map((l) => `${l.name.replace(/^transit /, 't').split(/[ ,]/)[0]} ${l.m}${l.over ? ` [${l.over}]` : ''}`).join('; ')})`,
    )
    const g = f.gt
    // U5 cf2 #11 (the floor updated, 768 → 784 px): the Gocara column grew 16 px to hold the Disputed tag after
    // "not favourable" at the floor; the R/C column keeps its 48 px, so its pro-rata share is 48 of 784.
    ctx.check(
      g &&
        g.layout === 'fixed' &&
        Math.abs(g.rowMin - 24) < 0.5 &&
        Math.abs(g.rowMax - 24) < 0.5 &&
        Math.abs(g.head - 28) < 0.5 &&
        g.rc <= (48 / 784) * g.width + 1 &&
        g.align === 'lrlrrlrrll' &&
        g.rowAlign === 'left' &&
        g.clipped.length === 0,
      `gocara table: ${g?.layout} layout, rows ${g?.rowMin}–${g?.rowMax} px, header ${g?.head} px, R/C ${g?.rc.toFixed(1)} of ${g?.width.toFixed(0)} px (48 of 784 pro rata), header alignment ${g?.align}, graha cells ${g?.rowAlign}, clipped: ${g?.clipped.join(', ') || 'none'}`,
    )
    const gg = g?.grammar
    ctx.check(
      !!gg && gg.head === '500 11px/14px' && gg.headInk && gg.headRule,
      `gocara header: ${gg?.head} in text-3 (${gg?.headInk}) over a 1 px --line rule (${gg?.headRule})`,
    )
    ctx.check(
      !!gg && gg.cellWeight === '400' && gg.cellInk && gg.hairlines && gg.lastRule === '0px',
      `gocara rows: weight ${gg?.cellWeight} in text-2 (${gg?.cellInk}), --line-faint hairlines (${gg?.hairlines}), last row rule ${gg?.lastRule}`,
    )
    ctx.check(
      !!gg && gg.gab === '600 text-1' && gg.gname.length === 9 && gg.gname.every((n) => n.length > 0 && !/[()]/.test(n)),
      `gocara graha cell: abbreviation ${gg?.gab}, names without alias (${gg?.gname.join(', ')})`,
    )
    ctx.check(!!gg && /^17px 10\.5px$/.test(gg.tags) && gg.rcOnlyTags, `gocara tags ${gg?.tags || 'none'}; R/C cells hold only tags (${gg?.rc})`)

    // Roving focus: Tab lands on one natal label; ArrowRight moves the focus along the ring.
    const first = page.locator('.view-transits .wheel-natal [tabindex="0"]').filter({ visible: true })
    await first.focus()
    const a = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    await page.keyboard.press('ArrowRight')
    const b = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    const stops = (await facts()).stops
    ctx.check(a && b && a !== b && stops === 1, `ArrowRight moves the wheel focus (${a} → ${b}), still one tab stop`)
    await page.keyboard.press('Home')
  })

  await ctx.step('Transits: the nakṣatra ring follows the label language', async () => {
    const was = await labelMode(ctx)
    // The requirement updated (cohesion with model/names: a nakṣatra name is IAST in English mode too, as the Overview
    // and the gocara table write it; the ring said `Ashw` beside the table's `Aśvinī`): English reads the IAST ring.
    const ringOf = {}
    // U5 w2r #9 (the requirement updated): a nakṣatra name in Devanagari is Sanskrit, tagged sa-Deva, never `hi`.
    for (const [v, lang] of [
      ['English', 'sa-Latn'],
      ['IAST', 'sa-Latn'],
      ['देवनागरी', 'sa-Deva'],
    ]) {
      await setLabelMode(ctx, v)
      await ctx.openTab('Transits')
      await settle()
      const f = await facts()
      const wide = f.nak.filter((n) => n.w > f.chord - 2)
      const nonAscii = f.nak.filter((n) => /[^\x20-\x7e]/.test(n.s)).length
      ringOf[v] = f.nak.map((n) => n.s).join(' ')
      ctx.check(
        f.nak.length === 27 && f.nak.every((n) => n.lang === lang) && wide.length === 0,
        `${v}: 27 ring labels, lang ${lang}, each within the ${(f.chord - 2).toFixed(1)} px chord (widest ${Math.max(...f.nak.map((n) => n.w)).toFixed(1)}; ${wide.map((n) => n.s).join(', ') || 'none over'})`,
      )
      // U5 q1 #2 in every label language (the grahas' labels change width with it): each centre in its own sign.
      const offCentre = f.signBox.filter((l) => l.centre < 2)
      ctx.check(
        f.signSplit.length === 0 && f.signBox.length === 19 && offCentre.length === 0,
        `${v}: every wheel label's centre at least 2 px inside its own sign (${[...f.signSplit, ...offCentre.map((l) => `${l.name} ${l.centre}`)].join('; ') || `least ${Math.min(...f.signBox.map((l) => l.centre))} px`})`,
      )
      if (v === 'IAST') {
        ctx.check(nonAscii >= 10, `IAST ring labels carry their diacritics (${nonAscii} of 27 non-ASCII: ${f.nak.map((n) => n.s).join(' ')})`)
        await top()
        await ctx.shot('transits-iast')
      }
      // U2 request (the शव defect, issue U2-w2c-1): set by the Latin rule the wheel's व stood 1.7 px over its 10 px name
      // (1 px as a suffix), its headline under 2 px over the name's, so `शव` read as one word. In Devanagari the mark is
      // a superscript in every class (model/wheel `wheelMarker`, `devaMarkRise`), after the chart's 1 px lead, its
      // headline at least 2 px over its name's (Noto Sans Devanagari's headline 0.632 em; both 10 px). At 1440 and 1280,
      // light and dark, with every label still clear of the others and inside its own sign.
      if (v === 'देवनागरी') {
        const head = (m) => m.rise + 0.632 * m.mk - 0.632 * m.ab
        const fmtD = (m) => `${m.t} ${m.mk} px on ${m.ab}, rise ${m.rise.toFixed(2)}, lead ${m.lead.toFixed(2)}, headline ${head(m).toFixed(2)} over`
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.waitForTimeout(300)
            await top()
            const g = await facts()
            const dm = g.wheelMk
            ctx.check(
              dm.length > 0 && dm.every((m) => m.t.endsWith('व') && m.mk >= 10 && m.lead >= 1 - 0.02 && head(m) >= 2 - 0.01),
              `देवनागरी ${w}×${h} ${theme}: each wheel व a superscript, 10 px at least, lead ≥ 1 px, its headline ≥ 2 px over its name's (${dm.map(fmtD).join('; ') || 'none retrograde'})`,
            )
            const off = g.signBox.filter((l) => l.centre < 2)
            ctx.check(
              g.overlaps.length === 0 && g.minText >= 10 - 1e-6 && g.signSplit.length === 0 && g.signBox.length === 19 && off.length === 0,
              `देवनागरी ${w}×${h} ${theme}: wheel labels clear (${g.overlaps.length} overlaps) and ≥ 10 px, each centre 2 px inside its sign (${[...g.signSplit, ...off.map((l) => `${l.name} ${l.centre}`)].join('; ') || `least ${Math.min(...g.signBox.map((l) => l.centre))} px`})`,
            )
            await ctx.shot(`transits-deva-wheel-${w}-${theme.replace('parchment-', '')}`, page.locator('.view-transits figure.wheel').filter({ visible: true }))
          }
        }
        await ctx.setTheme('parchment-light')
        await setWindow(ctx, W0.w, W0.h)
      }
      if (v === 'IAST') ctx.check(ringOf.English === ringOf.IAST, `English ring labels are the IAST ones (${ringOf.English})`)
    }
    await setLabelMode(ctx, was)
    await ctx.openTab('Transits')
    await settle()
  })

  // U5 q2 #2: with the Lagna at the left natal Ra's centre stood 1.51 px into Cancer (1.35 clockwise), and the unit pin
  // exempted Ra, Ma and Sa; tJu stood 10.24° from its tick on a 32.48 px leader and tMo's radial leader ran 27 px. Both
  // directions: every label's centre at least 2 px inside its own sign (as at Aries-top), the box rule, no overlap,
  // crossing or pointer fault, and every transit leader 25 px or less. The natal band deepens (the separator moves in)
  // only as far as its labels need (U5 q3 #1, the requirement updated: the sample chart's moved from 87 to 81 and took
  // 6 px from every transit sign; its natal Leo now fits the 38 px band, so the separator stays at 87).
  await ctx.step('Transits: the Lagna at the left, both directions: each label\'s centre in its own sign, transit leaders 25 px or less', async () => {
    try {
      await setWheel(ctx, 'orientation', 'lagna-left')
      for (const dir of ['anticlockwise', 'clockwise']) {
        await setWheel(ctx, 'direction', dir)
        await ctx.openTab('Transits')
        await settle()
        const f = await facts()
        const offCentre = f.signBox.filter((l) => l.centre < 2)
        ctx.check(
          f.signSplit.length === 0 && f.signBox.length === 19 && offCentre.length === 0,
          `Lagna at the left, ${dir}: every wheel label's centre at least 2 px inside its own sign (${[...f.signSplit, ...offCentre.map((l) => `${l.name} ${l.centre}`)].join('; ') || `least ${Math.min(...f.signBox.map((l) => l.centre))} px`}; separator ${f.sep})`,
        )
        const outside = f.signBox.filter((l) => (!l.over && l.m < 0.95) || l.part <= 0)
        ctx.check(
          outside.length === 0,
          `Lagna at the left, ${dir}: every wheel label's box 1 px inside its sign unless marked, a marked one partly inside (${outside.map((l) => l.name).join(', ') || 'none outside'}; ${f.signBox.map((l) => `${l.name.replace(/^transit /, 't').split(/[ ,]/)[0]} ${l.m}${l.over ? ` [${l.over}]` : ''}`).join('; ')})`,
        )
        ctx.check(
          f.overlaps.length === 0 && f.crossings.length === 0 && f.pointerFaults.length === 0,
          `Lagna at the left, ${dir}: no overlap, crossing or pointer fault (${[...f.overlaps, ...f.crossings, ...f.pointerFaults].join('; ') || 'none'})`,
        )
        const long = f.transitLeads.filter((x) => x > 25 + 0.05)
        ctx.check(
          f.transitLeads.length > 0 && long.length === 0,
          `Lagna at the left, ${dir}: every transit leader 25 px or less (${f.transitLeads.join(', ')})`,
        )
        ctx.check(f.sep === 87, `Lagna at the left, ${dir}: the separator stays at r 87 (${f.sep})`)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.waitForTimeout(300)
          const w = page.locator('.view-transits.tr-root svg.wheel-svg').filter({ visible: true }).first()
          await w.scrollIntoViewIfNeeded()
          await ctx.shot(`transits-lagna-left-${dir}-${theme.replace('parchment-', '')}`, w)
        }
        await ctx.setTheme('parchment-light')
      }
    } finally {
      await setWheel(ctx, 'direction', 'auto') // the default (I2): follow the chart style
      await setWheel(ctx, 'orientation', 'aries-top')
      await ctx.openTab('Transits')
      await settle()
      await top()
    }
  })

  // U5 q3 #1, #2: the crowded skies, typed into the date-time field (wall time at the observer, the sample's IST): on
  // 2027-08-02 16:00 five grahas stand in Cancer (Me alone, Ve Su Mo Ke on one tick), on 2030-06-01 12:00 four in Taurus
  // (Ma Su Mo on one tick). With Aries at the top and with the Lagna at the left, clockwise: every label's centre at least
  // 2 px inside its own sign, the box rule, no overlap, crossing or pointer fault, every transit leader 25 px or less, a
  // shared tick of three or more never one line across its ray; light and dark shots. (The unit tests pin the measured
  // limits of every orientation; these two keep the e2e's thresholds.)
  await ctx.step('Transits: crowded skies typed into the date field (2027-08-02 16:00, 2030-06-01 12:00), Aries at the top and the Lagna at the left: centres, boxes, leaders', async () => {
    const field = () => page.locator('.view-transits .tr-at input').filter({ visible: true }).first()
    try {
      for (const [o, dir] of [
        ['aries-top', 'anticlockwise'],
        ['lagna-left', 'clockwise'],
      ]) {
        await setWheel(ctx, 'orientation', o)
        await setWheel(ctx, 'direction', dir)
        await ctx.openTab('Transits')
        await settle()
        for (const when of ['2027-08-02 16:00', '2030-06-01 12:00']) {
          await top()
          await field().click()
          await field().fill(when)
          await page.keyboard.press('Enter')
          await page.waitForFunction((w) => document.querySelector('.view-transits .tr-at input')?.value === w, when, { timeout: 10_000 })
          await settle()
          const f = await facts()
          const zone = await page.evaluate(() => document.querySelector('.view-transits .tr-at .visually-hidden')?.textContent ?? '')
          const tag = `${when} (${/IST|\+05:30/.test(zone) ? 'IST' : zone}), ${o} ${dir}`
          ctx.check(f.transitLbl === 9 && f.signBox.filter((l) => l.ring === 'transit').length === 9, `${tag}: all nine transit grahas drawn (${f.transitLbl})`)
          const offCentre = f.signBox.filter((l) => l.centre < 2)
          ctx.check(
            f.signSplit.length === 0 && f.signBox.length === 19 && offCentre.length === 0,
            `${tag}: every wheel label's centre at least 2 px inside its own sign (${[...f.signSplit, ...offCentre.map((l) => `${l.name} ${l.centre}`)].join('; ') || `least ${Math.min(...f.signBox.map((l) => l.centre))} px: ${f.signBox.filter((l) => l.ring === 'transit').map((l) => `${l.name.replace(/^transit /, 't').split(/[ ,]/)[0]} ${l.centre}`).join(', ')}`})`,
          )
          const outside = f.signBox.filter((l) => (!l.over && l.m < 0.95) || l.part <= 0)
          ctx.check(
            outside.length === 0,
            `${tag}: every wheel label's box 1 px inside its sign unless marked, a marked one partly inside (${outside.map((l) => l.name).join(', ') || 'none outside'}; ${f.signBox.filter((l) => l.ring === 'transit').map((l) => `${l.name.replace(/^transit /, 't').split(/[ ,]/)[0]} ${l.m}${l.over ? ` [${l.over}]` : ''}`).join('; ')})`,
          )
          ctx.check(
            f.overlaps.length === 0 && f.crossings.length === 0 && f.pointerFaults.length === 0,
            `${tag}: no overlap, crossing or pointer fault (${[...f.overlaps, ...f.crossings, ...f.pointerFaults].join('; ') || 'none'})`,
          )
          const long = f.transitLeads.filter((x) => x > 25 + 0.05)
          ctx.check(f.transitLeads.length > 0 && long.length === 0, `${tag}: every transit leader 25 px or less (${f.transitLeads.join(', ')})`)
          ctx.check(f.sep === 87, `${tag}: the separator at r 87 (${f.sep})`)
          // A shared tick's labels (data-row: one shape) in lines of one or two, or one line along their ray.
          const lines = await page.evaluate(() => {
            const svg = [...document.querySelectorAll('.view-transits.tr-root svg.wheel-svg')].find((x) => x.getClientRects().length > 0)
            const byTick = new Map()
            for (const t of svg?.querySelectorAll('.wheel-transit text.wheel-label') ?? []) {
              const k = t.closest('[data-unit]')?.getAttribute('data-unit')
              if (!k) continue
              const b = t.getBBox()
              byTick.set(k, [...(byTick.get(k) ?? []), { t: t.textContent, x: b.x + b.width / 2, y: Math.round((b.y + b.height / 2) * 10) / 10 }])
            }
            return [...byTick.entries()].filter(([, ms]) => ms.length >= 3).map(([k, ms]) => {
              const ys = [...new Set(ms.map((m) => m.y))]
              const most = Math.max(...ys.map((y) => ms.filter((m) => m.y === y).length))
              const cx = ms.reduce((a, m) => a + m.x, 0) / ms.length - 200
              const cy = ms.reduce((a, m) => a + m.y, 0) / ms.length - 200
              return { k, n: ms.length, lines: ys.length, most, along: Math.abs(cx) >= Math.abs(cy), who: ms.map((m) => m.t).join(' ') }
            })
          })
          const across = lines.filter((x) => (x.lines === 1 && !x.along) || (x.lines > 1 && x.most > 2 && x.lines !== x.n))
          ctx.check(across.length === 0, `${tag}: a shared tick's three or more labels never one row across their ray (${lines.map((x) => `${x.who}: ${x.lines} line(s), at most ${x.most} abreast`).join('; ') || 'no tick of three'})`)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.waitForTimeout(300)
            const w = page.locator('.view-transits.tr-root svg.wheel-svg').filter({ visible: true }).first()
            await w.scrollIntoViewIfNeeded()
            await ctx.shot(`transits-crowded-${when.slice(0, 10)}-${o}-${dir}-${theme.replace('parchment-', '')}`, w)
          }
          await ctx.setTheme('parchment-light')
        }
      }
    } finally {
      await setWheel(ctx, 'direction', 'auto') // the default (I2): follow the chart style
      await setWheel(ctx, 'orientation', 'aries-top')
      await ctx.openTab('Transits')
      await page.locator('.view-transits .tr-now').filter({ visible: true }).click()
      await settle()
      await top()
    }
  })

  await ctx.step('Transits: one content line; the D1 and the wheel level; gocara rows on one baseline in every label mode; "g" and the date-time field', async () => {
    const was = await labelMode(ctx)
    const heads = []
    for (const m of ['English', 'IAST', 'देवनागरी']) {
      await setLabelMode(ctx, m)
      await ctx.openTab('Transits')
      await settle()
      await top()
      const g = await page.evaluate(lineFacts)
      heads.push(g.head)
      const e = g.edges
      ctx.check(
        e.left.every((x) => Math.abs(x - e.text[0]) < 0.5) && e.right.every((x) => Math.abs(x - e.text[1]) < 0.5),
        `${m}: the bar and the head sit on the panels' text column (left ${e.left.map((x) => x.toFixed(1)).join('/')} against ${e.text[0].toFixed(1)}; right ${e.right.map((x) => x.toFixed(1)).join('/')} against ${e.text[1].toFixed(1)})`,
      )
      const off = g.rows.filter((r) => r.spread > 0.5)
      ctx.check(g.rows.length === 9 && off.length === 0, `${m}: every gocara row's cells share one baseline (${off.map((r) => `${r.g} ${r.spread} px`).join(', ') || 'all level'})`)
      const names = g.rows.map((r) => r.name)
      ctx.check(
        g.rows.every((r) => r.gap !== null && r.gap >= 6 - 0.5) && Math.max(...names) - Math.min(...names) < 0.5,
        `${m}: the graha's name starts one column after its abbreviation, at least 6 px clear (${g.rows.map((r) => `${r.g} ${r.gap}`).join(', ')})`,
      )
      ctx.check(
        !!g.frame && !!g.ring && Math.abs(g.frame[0] - g.ring[0]) <= 1 && g.caps.length === 2 && Math.abs(g.caps[0].top - g.caps[1].top) <= 2,
        `${m}: the D1 frame and the wheel's outer ring start level (${g.frame?.[0]} / ${g.ring?.[0]}), and so do their captions (${g.caps.map((c) => c.top.toFixed(1)).join(' / ')})`,
      )
      if (m === 'IAST') {
        ctx.check(g.caps.every((c) => !/arrow/i.test(c.t)), `the captions are legends only, no keyboard hint (${g.caps.map((c) => `"${c.t}"`).join('; ')})`)
        // Cohesion review 5 (the requirement updated: U5 QA3 #10 and cf2 #4, #8 asked for "term: meaning" keys joined by
        // "·" in two semantic rows; the review found prose naming colours, unlike the Overview legend): every key is the
        // Overview legend's, a drawn sample 14 px high and its words 6 px after it, never "term: meaning"; a key never
        // breaks; the keys of a line stand 16 px apart with no separator glyph; each line keeps inside the caption; the
        // wheel's legend is one line and the D1's at most three (updated, U5 w2r: "at most two" held five keys; the chart
        // legend, chartSymbols.tsx, added the lagna lord's rule and the Moon's-sign ring, seven keys about 915 px long
        // at a 402 px caption, which no two lines hold; the close-out wave widened the caption to the card's width).
        // U5 converge-2: the D1's ChartLegend sets its marker key's words 10 px after the sample (chart.css `.lk-markers`,
        // issue U2-qa2-17: `MaR R` read as one run at 6); every other key 6 px.
        const keyOk = (k) => k.s !== null && Math.abs(k.h - 14) < 0.5 && Math.abs(k.gap - (k.key === 'markers' ? 10 : 6)) < 0.5 && k.lines === 1 && !/^[^:]+: /.test(k.t)
        ctx.check(
          g.capKeys.length === 2 && g.capKeys.every((ks) => ks.length >= 2 && ks.every(keyOk)),
          `each caption is a legend of drawn keys, sample then words, none broken (${g.capKeys.map((ks) => ks.map((x) => `[${x.s ?? 'no sample'} h${x.h} +${x.gap}] ${x.t}${x.lines > 1 ? ' BROKEN' : ''}`).join(' | ')).join('; ')})`,
        )
        const lineOk = (l) => l.over <= 0.5 && l.sep === 0 && l.gaps.every((x) => Math.abs(x - 16) < 0.5)
        ctx.check(
          g.capRows.length === 2 && g.capRows.every((ls) => ls.every(lineOk)) && g.capRows[0].length <= 2 && g.capRows[1].length === 1 && g.capLines[0] === g.capRows[0].length && g.capLines[1] === g.capRows[1].length,
          `the legends' keys stand 16 px apart, no separator, inside the caption: the D1's (U2's ChartLegend) in ≤ 2 lines (U5 converge-2; the view's own caption was allowed 3), the wheel's in one (${g.capRows.map((ls, k) => `${k ? 'wheel' : 'D1'} ${g.capLines[k]} line(s): ${ls.map((l) => `[${l.t}] gaps ${l.gaps.join(',')}${l.sep ? ` ${l.sep} sep` : ''}${l.over > 0.5 ? ` over ${l.over}` : ''}`).join(' / ')}`).join('; ')})`,
        )
        // U5 cf2 #7: the D1 keys R and C exactly when a token it draws carries the mark.
        const d1k = g.capKeys[0]?.map((k) => k.t) ?? []
        const hasKey = (L, word) => d1k.some((t) => t.includes(`${L} ${word}`))
        ctx.check(
          hasKey('R', 'retrograde') === g.d1Marks.includes('R') && hasKey('C', 'combust') === g.d1Marks.includes('C'),
          `the D1 keys R and C only where drawn (marks drawn "${g.d1Marks}"; keys ${d1k.filter((t) => /retrograde|combust/.test(t)).join(', ') || 'none'})`,
        )
        // U5 cf2 #11: the nodes' Disputed tag qualifies the gocara rule (the Gocara cell), in sentence case, not red.
        ctx.check(
          // U5 cohesion #4: its title points at the setting in the Settings view's own words (no "gochara"): the section's
          // heading and the item's label, as the settings step checks the heading ("Transit (gocara)" since QA coh-q1
          // lower-cased the gloss in settingsMeta; it read "Transit (Gocara)", and the title follows it by construction).
          // U5 f1 item 4: written as the app's one path, `Settings › <group> › <label>` (it was `Settings: <group>, <label>`).
          g.disputed.length === 2 && g.disputed.every((d) => !d.inTh && d.head === 'Gocara' && d.t === 'Disputed' && !d.negative && d.face === 'sunken 17px 600 10.5px' && d.title.endsWith('Settings › Transit (gocara) › Rāhu and Ketu in gocara.') && !/gochara/.test(d.title)),
          `the Ra and Ke rows mark the disputed gocara rule in the Gocara cell, "Disputed", the sunken DESIGN tag in a neutral colour (${g.disputed.map((d) => `${d.inTh ? 'th' : 'td'} col ${d.col} "${d.head}": "${d.t}" ${d.color}${d.negative ? ' (--negative)' : ''} ${d.face}`).join('; ') || 'no tag'}); title "${g.disputed[0]?.title ?? ''}"`,
        )
        // Cohesion review 5: the D1 keys the saffron As, the underlined lagna lord, the `t` transit token and the dashed
        // separator, each drawn; the wheel its Lagna line and its dashed ring. Cohesion #23 (the requirement updated with
        // U2's chartSymbols): one capitalisation of Lagna, the name, in every key, so the lord's key is `Lagna lord`
        // (it read `lagna lord` beside `As Lagna`).
        const dk = g.capKeys[0] ?? []
        const wk = g.capKeys[1] ?? []
        const has = (ks, s, t) => ks.some((k) => s.test(k.s ?? '') && k.t === t)
        ctx.check(
          has(dk, /^As$/, 'Lagna') && has(dk, /^[A-Z][a-z]$/, 'Lagna lord') && has(dk, /^t[A-Z][a-z]$/, 'transit') && has(dk, /^$/, 'natal above, transits below') && has(wk, /^$/, 'Lagna') && has(wk, /^$/, 'transits inside'),
          `the D1 keys As, the Lagna lord, a t token and the dashed line; the wheel its Lagna line and dashed ring (${dk.map((k) => `[${k.s}] ${k.t}`).join(' | ')}; ${wk.map((k) => `[${k.s}] ${k.t}`).join(' | ')})`,
        )
        const gc = g.gocara
        ctx.check(
          !!gc && Math.abs(gc.rule[0] - gc.col[0]) < 0.5 && Math.abs(gc.rule[1] - gc.col[1]) < 0.5 && !!gc.sav && Math.abs(gc.sav[0] - gc.col[0]) < 0.5 && Math.abs(gc.sav[1] - gc.col[1]) < 0.5,
          `the gocara rules and the SAV strip span the panel's text column (column ${gc?.col.join('–')}; header rule ${gc?.rule.join('–')}; SAV ${gc?.sav?.join('–')})`,
        )
        const sb = g.savBox
        ctx.check(
          !!sb && sb.border === '1px solid' && sb.overflow === 'hidden' && sb.totRadius === '0px' && sb.totIn >= 1 - 0.05,
          `the SAV strip is a real 1 px border that clips a square Total cell inside it (${sb?.border}, overflow ${sb?.overflow}, Total radius ${sb?.totRadius}, ${sb?.totIn} px in from the outer edge)`,
        )
        const rowTitles = g.titles.filter((t) => /tr-chart|tr-wheel/.test(t.panel))
        ctx.check(
          g.titles.every((t) => Math.abs(t.h - Math.round(t.h)) < 0.01) && rowTitles.length === 2 && Math.abs(rowTitles[0].base - rowTitles[1].base) < 0.01,
          `panel titles are whole pixels tall (${g.titles.map((t) => t.h).join(', ')}) and the D1 and wheel titles share a baseline (${rowTitles.map((t) => t.base.toFixed(3)).join(' / ')})`,
        )
      }
    }
    ctx.check(new Set(heads).size === 1, `the head is one height in every label mode (${heads.join(' / ')} px)`)
    await setLabelMode(ctx, was)
    await ctx.openTab('Transits')
    await settle()
    await top()
    // U5 q2 #1: each mode was set on the Overview, the Transits view hidden meanwhile; its legend is set again on return.
    await checkD1Legend(ctx, `after the English, IAST and Devanagari round trip (back to ${was})`)
    // The keyboard hint is the natal grahas' description, not the caption (U5 QA #13).
    const hint = await page.evaluate(() => {
      const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
      const b = root.querySelector('.wheel-natal [tabindex="0"]')
      const id = b?.getAttribute('aria-describedby')
      return id ? (document.getElementById(id)?.textContent ?? '') : ''
    })
    ctx.check(/Arrow keys/.test(hint), `the wheel's keyboard hint is the natal grahas' description ("${hint}")`)
    // "g" goes to the date-time field and selects it, as on the Pañcāṅga (U5 QA #23); the field reads as the place field.
    await ctx.tab('Transits').focus()
    await page.keyboard.press('KeyG')
    const at = await page.evaluate(() => {
      const a = document.activeElement
      const cs = a ? getComputedStyle(a) : null
      return { inAt: !!a?.closest('.tr-at'), sel: a && 'selectionStart' in a ? a.selectionEnd - a.selectionStart : -1, len: a?.value?.length ?? 0, font: cs ? `${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight} ${cs.fontVariantNumeric}` : '' }
    })
    const kbd = await page.locator('.view-transits .tr-at kbd').filter({ visible: true }).count()
    ctx.check(at.inAt && at.len > 0 && at.sel === at.len && kbd === 1, `"g" focuses the date-time field with its text selected (${at.sel} of ${at.len}); its G keycap shows (${kbd})`)
    ctx.check(at.font === '400 13px/18px tabular-nums', `the date-time field is 400 13/18 with tabular numerals, as the place field (${at.font})`)
    await ctx.tab('Transits').focus()
  })

  // IN-strands §6 (S15's request of wave 5, as IN-orrery §5 has the Pañcāṅga's date field): a typed instant the view
  // refuses is marked (the 2 px --negative border whole under the focus ring, which stands 1 px outside it;
  // aria-invalid) and its problem stands in words beside the field, its description, never a title alone, laid over the
  // rest of the field's row so nothing moves and no text is cut; Enter says it once and keeps the draft, Escape puts the
  // view's instant back. Wave 5: the ring, drawn 1 px inside, covered all but 1 px of the border, and the problem stood
  // only in the title. Review 1 of the freeze pass: laid under the field over a one-row bar, the box cut the head's
  // date heading through its lower half at 1440 and 1280, and the state was never opened in the dark theme or in the
  // Strands view.
  await ctx.step('Transits: a typed instant the view refuses is marked, its problem in words beside the field over the rest of its row, no text cut, its border whole under the ring; 1440 and 1280, light and dark, Traditional and Strands', async () => {
    const field = () => page.locator('.view-transits .tr-at input').filter({ visible: true }).first()
    const RANGE = /^Dates from 1 February 1800 to 30 November 2399 are supported\.$/
    const FORMAT = 'Write the date and time as YYYY-MM-DD HH:MM.'
    const viewGroup = () => page.getByRole('radiogroup', { name: 'Transit view' })
    // the app's polite live region: each text set while listening (a text set again counts again)
    const listen = () =>
      page.evaluate(() => {
        window.__trAtMo?.disconnect()
        window.__trAtHeard = []
        const regions = [...document.querySelectorAll('.visually-hidden[aria-live="polite"]')]
        const was = new Map(regions.map((r) => [r, (r.textContent ?? '').trim()]))
        window.__trAtMo = new MutationObserver(() => {
          for (const r of regions) {
            const t = (r.textContent ?? '').trim()
            if (t === was.get(r)) continue
            was.set(r, t)
            if (t) window.__trAtHeard.push(t)
          }
        })
        for (const r of regions) window.__trAtMo.observe(r, { childList: true, subtree: true, characterData: true })
      })
    const heard = () => page.evaluate(() => window.__trAtHeard ?? [])
    const read = () =>
      page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
        const el = root?.querySelector('.tr-at input')
        const msg = root?.querySelector('.tr-at-msg')
        const shown = !!msg && msg.getClientRects().length > 0
        const cs = el ? getComputedStyle(el) : null
        const probe = document.createElement('div')
        probe.style.color = 'var(--negative)'
        root?.appendChild(probe)
        const negative = getComputedStyle(probe).color
        probe.remove()
        const rect = (e) => {
          const r = e?.getBoundingClientRect()
          return r ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null
        }
        const bar = root?.querySelector('.tr-bar')
        const box = shown ? rect(msg) : null
        const meets = (q) => q.left < box.r && q.right > box.l && q.top < box.b && q.bottom > box.t
        const holds = (q) => q.left >= box.l - 0.5 && q.right <= box.r + 0.5 && q.top >= box.t - 0.5 && q.bottom <= box.b + 0.5
        const name = (q, what) => `${what.replace(/\s+/g, ' ').trim().slice(0, 40)} ${Math.round(q.left)}–${Math.round(q.right)} × ${Math.round(q.top * 10) / 10}–${Math.round(q.bottom * 10) / 10}`
        // every visible text run (each of its line boxes) and every control of the page the box meets without holding
        // it whole: none may be cut (the box's own words aside; a visually hidden text has no ink)
        const cut = []
        const held = []
        if (box) {
          const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const p = n.parentElement
            if (!n.nodeValue?.trim() || !p || msg.contains(n) || p.closest('.visually-hidden, [hidden]')) continue
            const r = document.createRange()
            r.selectNodeContents(n)
            for (const q of r.getClientRects()) {
              if (q.width < 0.5 || q.height < 0.5 || !meets(q)) continue
              if (holds(q)) held.push(name(q, n.nodeValue))
              else cut.push(name(q, n.nodeValue))
            }
          }
          for (const e of document.querySelectorAll('input, button, select, textarea, a[href], kbd, [role="radio"], .vdiv, .badge')) {
            if (msg.contains(e)) continue
            for (const q of e.getClientRects()) {
              if (q.width < 0.5 || q.height < 0.5 || !meets(q)) continue
              const what = e.textContent?.trim() || e.getAttribute('aria-label') || e.className || e.tagName
              if (holds(q)) held.push(`${e.tagName.toLowerCase()} ${name(q, String(what))}`)
              else cut.push(`${e.tagName.toLowerCase()} ${name(q, String(what))}`)
            }
          }
        }
        // the words' lines: their line boxes' distinct tops, and their middle against the field's
        const words = shown ? document.createRange() : null
        words?.selectNodeContents(msg)
        const lineRects = words ? [...words.getClientRects()].filter((q) => q.width > 0.5) : []
        const tops = [...new Set(lineRects.map((q) => Math.round(q.top)))]
        const wm = lineRects.length ? (Math.min(...lineRects.map((q) => q.top)) + Math.max(...lineRects.map((q) => q.bottom))) / 2 : NaN
        const date = rect(el)
        // the field's row: the bar's items level with the field, past its group (the divider, Now, the Place controls
        // where the bar is one row)
        const group = rect(root?.querySelector('.tr-at'))
        const row = [...(bar?.querySelectorAll('.vdiv, .tr-now, .tr-place :is(label, input, button, a)') ?? [])]
          .filter((e) => e.getClientRects().length > 0)
          .map((e) => ({ what: (e.textContent || e.getAttribute('aria-label') || e.className).trim(), ...rect(e) }))
          .filter((q) => date && q.t < date.b && q.b > date.t && group && q.l >= group.r)
        return {
          value: el?.value ?? null,
          bad: el?.classList.contains('bad') ?? null,
          invalid: el?.getAttribute('aria-invalid') ?? null,
          title: el?.getAttribute('title') ?? null,
          msg: shown ? (msg.textContent ?? '').trim() : null,
          described: !!msg && el?.getAttribute('aria-describedby') === msg.id,
          // the mark under the focus ring: the border's width and ink, the ring's offset outside it
          ring: cs && document.activeElement === el ? { border: cs.borderTopWidth, ink: cs.borderTopColor === negative, offset: cs.outlineOffset, outline: cs.outlineWidth } : null,
          // the box: its frame's ink and its fill, the theme's tokens
          frame: shown ? getComputedStyle(msg).borderTopColor === negative && getComputedStyle(msg).borderTopWidth === '1px' : null,
          box,
          fits: shown && msg.scrollHeight <= msg.clientHeight && msg.scrollWidth <= msg.clientWidth,
          lines: tops.length,
          level: Number.isFinite(wm) && date ? Math.abs(wm - (date.t + date.b) / 2) : NaN,
          size: shown ? parseFloat(getComputedStyle(msg).fontSize) : null,
          date,
          group,
          bar: rect(bar),
          row,
          out: box ? row.filter((q) => q.l < box.l || q.r > box.r || q.t < box.t || q.b > box.b).map((q) => `${q.what} ${q.l}–${q.r}`) : [],
          cut,
          held,
          // what follows the bar, which never moves
          next: rect(bar?.nextElementSibling)?.t ?? null,
        }
      })
    const f = (r) => (r ? `${Math.round(r.l * 10) / 10}–${Math.round(r.r * 10) / 10} × ${Math.round(r.t * 10) / 10}–${Math.round(r.b * 10) / 10}` : 'none')
    // The view follows now, and Escape must put back the instant it showed before the draft: under the live clock a
    // minute turning between the two reads failed the check (detail-QA round 1: “08:26” before, “08:27” put back). The
    // clock is held for the step (I5, as the Aṣṭakavarga steps hold it), so the field's instant is one minute throughout.
    await freezeAt(ctx, FROZEN)
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ])
        for (const theme of ['parchment-light', 'parchment-dark'])
          for (const view of ['Traditional', 'Strands']) {
            const at = `at ${w} ${theme.replace('parchment-', '')}, ${view}:`
            await setWindow(ctx, w, h)
            await ctx.setTheme(theme)
            await ctx.openTab('Transits')
            const radio = viewGroup().getByRole('radio', { name: view, exact: true })
            if (!(await radio.isChecked())) await radio.click()
            await settle()
            await top()
            const before = await read()
            ctx.check(!before.bad && before.msg === null && before.title === null, `${at} the field stands unmarked on “${before.value}”, no words beside it, no title`)
            // past the transit chart's span on any clock (2399-12-02 12:00 is past 2399-12-01 00:00 UT at UTC+14)
            const past = '2399-12-02 12:00'
            await listen()
            await field().click()
            await field().fill(past)
            await field().press('Enter')
            await page.waitForTimeout(500)
            const m = await read()
            const said = await heard()
            ctx.check(
              m.value === past && m.bad === true && m.invalid === 'true' && RANGE.test(m.msg ?? '') && m.described && m.title === null && said.filter((x) => RANGE.test(x)).length === 1,
              `${at} Enter on ${past}: the draft kept and marked (class bad ${m.bad}, aria-invalid ${m.invalid}), its problem in words beside the field (“${m.msg}”, ${m.size} px; its description ${m.described}; title ${m.title === null ? 'none' : `“${m.title}”`}), said once (${JSON.stringify(said)})`,
            )
            ctx.check(
              !!m.ring && m.ring.border === '2px' && m.ring.ink && parseFloat(m.ring.offset) >= 1 && m.ring.outline === '2px' && m.frame === true,
              `${at} under the focus the marked field's 2 px --negative border stands whole, the ring outside it (${JSON.stringify(m.ring)}); the words' box framed 1 px in --negative (${m.frame})`,
            )
            // beside the field, over the rest of its row: from 8 px past the field's group to the bar's end, 6 px in, and
            // from 4 px over the field's top to 4 px under its foot, one line of words level with the field; every item
            // of the row inside it whole, nothing moved
            ctx.check(
              !!m.box &&
                !!m.bar &&
                !!m.group &&
                Math.abs(m.box.l - (m.group.r + 8)) <= 0.5 &&
                Math.abs(m.box.r - (m.bar.r - 6)) <= 0.5 &&
                Math.abs(m.box.t - (m.date.t - 4)) <= 0.5 &&
                Math.abs(m.box.b - (m.date.b + 4)) <= 0.5 &&
                m.fits &&
                m.lines === 1 &&
                m.level <= 1 &&
                m.row.length >= 2 &&
                m.out.length === 0 &&
                m.next === before.next,
              `${at} the words' box (${f(m.box)}) stands beside the field (${f(m.date)}; its group ends at ${m.group?.r}) to the bar's end (${f(m.bar)}), ${m.lines} line of words inside it (${m.fits}), their middle ${m.level?.toFixed(1)} px from the field's; it holds the row's ${m.row.length} other items whole (${m.row.map((q) => q.what).join(' | ')})${m.out.length ? `, not: ${m.out.join('; ')}` : ''}; what follows the bar unmoved (top ${m.next}, ${before.next} before)`,
            )
            // no text and no control of the page cut by the box (review 1 of the freeze pass: the head's date heading
            // showed its lower half under the box's foot)
            ctx.check(m.cut.length === 0 && m.held.length >= 2, `${at} the box cuts no text and no control: ${m.held.length} held whole (${m.held.slice(0, 6).join('; ')}${m.held.length > 6 ? '; …' : ''})${m.cut.length ? `; cut: ${m.cut.join('; ')}` : ''}`)
            const next = view === 'Traditional' ? page.locator('.view-transits.tr-root .tr-head').filter({ visible: true }).first() : page.locator('.view-transits.tr-root [data-inst="strands"] .st-note').filter({ visible: true }).first()
            await ctx.shot(`transits-at-refused-${w}-${theme.replace('parchment-', '')}-${view.toLowerCase()}`, [page.locator('.view-transits.tr-root .tr-bar').filter({ visible: true }).first(), page.locator('.view-transits.tr-root .tr-at-msg').filter({ visible: true }).first(), next])
            // a draft the view cannot read says how to write it, and Escape puts the view's instant back
            await field().fill('2026-13-40')
            await page.waitForTimeout(200)
            const bad = await read()
            await field().press('Escape')
            await page.waitForTimeout(300)
            const back = await read()
            ctx.check(
              bad.bad === true && bad.msg === FORMAT && bad.described && bad.lines === 1 && bad.cut.length === 0 && back.bad === false && back.msg === null && back.value === before.value && back.invalid === null,
              `${at} “2026-13-40” is marked with “${bad.msg}” (${bad.lines} line, ${bad.cut.length ? `cut: ${bad.cut.join('; ')}` : 'no text cut'}); Escape puts “${back.value}” back, unmarked, no words beside it (${back.msg})`,
            )
          }
    } finally {
      await unfreeze(ctx)
      await page.evaluate(() => window.__trAtMo?.disconnect())
      await ctx.setTheme('parchment-light')
      const trad = viewGroup().getByRole('radio', { name: 'Traditional', exact: true })
      if ((await trad.count()) && !(await trad.isChecked())) await trad.click()
      await setWindow(ctx, W0.w, W0.h)
    }
  })

  await ctx.step('Transits: an observer picked from the keyboard keeps the focus', async () => {
    await top()
    const input = ctx.panel().locator('.tr-place input[role="combobox"]')
    await input.click()
    await input.fill('Pune')
    await ctx.panel().locator('.tr-place [role="option"]').first().waitFor({ timeout: 10_000 })
    await page.keyboard.press('Enter')
    await settle()
    const fo = await page.evaluate(() => {
      const a = document.activeElement
      return { role: a?.getAttribute('role') ?? null, inPlace: !!a?.closest('.tr-place'), value: a?.value ?? null }
    })
    ctx.check(fo.role === 'combobox' && fo.inPlace && /^Pune, Maharashtra/.test(fo.value ?? ''), `after a keyboard pick the observer field keeps the focus and the admin area ("${fo.value}")`)
    await ctx.panel().locator('.tr-place .linkbtn', { hasText: /^Use / }).click()
    await settle()
    const back = await page.evaluate(() => {
      const a = document.activeElement
      return { inPlace: !!a?.closest('.tr-place'), text: a?.textContent?.trim() ?? '', value: document.querySelector('.view-transits .tr-place input')?.value ?? '' }
    })
    // One affordance with the Pañcāṅga's (U5 QA2 #25): the reset hands the focus to the home-place slot.
    ctx.check(back.inPlace && /^(Set as home|Home place)$/.test(back.text), `the reset hands the focus to the home-place slot ("${back.text}"; field "${back.value}")`)
  })

  await ctx.step('Transits: stepping a day keeps the overlay (stale-while-revalidate)', async () => {
    await top()
    const before = await facts()
    await page.getByRole('button', { name: /^A day later/ }).filter({ visible: true }).click()
    // Sample while the next chart computes: the overlay never empties.
    let minDuring = Infinity
    let sawBusy = false
    for (let i = 0; i < 40; i++) {
      const f = await facts()
      minDuring = Math.min(minDuring, f.transitLbl)
      if (f.busy) sawBusy = true
      else if (i > 0) break
      await page.waitForTimeout(25)
    }
    ctx.check(minDuring > 0, `while the next transit chart computes the overlay stays (min ${minDuring} transit labels${sawBusy ? '' : '; the answer came before the first sample'})`)
    await settle()
    const after = await facts()
    ctx.check(after.transitLbl === 9, `after the answer: nine transit labels (${after.transitLbl})`)
    ctx.check(after.when !== before.when, `the header moved a day (${before.when} → ${after.when})`)
    // each sign's SAV, not their sum alone: a change that kept the 337 (one sign's point moved to another) is caught
    ctx.check(
      after.savCells.length === 12 && after.savCells.every(Number.isFinite) && after.savCells.join() === before.savCells.join(),
      `the SAV of each sign unchanged by the transit date (before ${before.savCells.join(' ')}; after ${after.savCells.join(' ')})`,
    )
    await page.locator('.view-transits .tr-now').filter({ visible: true }).click()
    await settle()
  })

  await ctx.step('Transits: "." and "n" with the focus on the view bar\'s tab', async () => {
    // The tab list owns only its arrow keys: the view's single keys work where a click on the tab leaves the focus.
    await top()
    const now = page.locator('.view-transits .tr-now').filter({ visible: true })
    const before = await facts()
    await ctx.tab('Transits').focus()
    const on = await page.evaluate(() => `${document.activeElement?.getAttribute('role')} "${document.activeElement?.textContent?.trim()}"`)
    await page.keyboard.press('Period')
    await settle()
    const a = await facts()
    const off = await now.getAttribute('aria-pressed')
    ctx.check(/^tab "/.test(on) && a.when !== before.when && off === 'false', `"." on the ${on} tab steps a day (${before.when} → ${a.when}; Now pressed ${off})`)
    await ctx.tab('Transits').focus()
    await page.keyboard.press('KeyN')
    await settle()
    const b = await facts()
    const back = await now.getAttribute('aria-pressed')
    ctx.check(back === 'true' && b.when !== a.when, `"n" on the tab returns to now (Now pressed ${back}; ${b.when})`)
  })

  await ctx.step('Transits: a failed transit chart shows its error well with Try again, alone (forced IPC failure)', async () => {
    await top()
    const f = await forceIpcError(ctx.app, 'jyotish:computeChart')
    let seen = null
    try {
      ctx.check(f.ok, 'the transit chart channel can be made to fail for this capture')
      if (f.ok) {
        await page.getByRole('button', { name: /^A day later/ }).filter({ visible: true }).click()
        await page.locator('.view-transits.tr-root .err-well').filter({ visible: true }).waitFor({ timeout: 15_000 })
        seen = await page.evaluate(() => {
          const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
          const w = root.querySelector('.err-well')
          return {
            text: w?.textContent.replace(/\s+/g, ' ').trim() ?? '',
            retry: !!w?.querySelector('button'),
            alert: w?.getAttribute('role') ?? null,
            transit: root.querySelectorAll('g.lbl[data-kind="transit"]').length,
            natal: root.querySelectorAll('g.lbl[data-kind="natal"]').length,
            gocara: root.querySelectorAll('table.gt').length,
            d1cap: root.querySelector('.tr-d1-cap')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
            d1marks: [...root.querySelectorAll('.tr-d1 g.lbl text.mk')].map((m) => m.textContent).join(''),
            wheelcap: root.querySelector('.tr-wheel figcaption')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
          }
        })
        await ctx.shot('transits-error')
      }
    } finally {
      if (f.ok) await f.restore()
    }
    if (seen) {
      ctx.check(/could not be computed/.test(seen.text) && seen.retry && seen.alert === 'alert', `the error well names the failure and offers Try again ("${seen.text}")`)
      // The view's rule (Transits.tsx `failed`): a failed instant shows its error alone, so the last instant's transits never
      // stand under the new date and time. The natal wheel stays. (This check first asserted the opposite; it is corrected to
      // the view's requirement, the same one the Pañcāṅga error step checks.)
      ctx.check(
        seen.transit === 0 && seen.gocara === 0 && seen.natal > 0,
        `the failed instant shows no transits from the previous instant (${seen.transit} transit labels, ${seen.gocara} gocara table), the natal wheel stays (${seen.natal} labels)`,
      )
      ctx.check(
        !/transit/.test(seen.d1cap) && !/transits/.test(seen.wheelcap) && /Lagna/.test(seen.wheelcap),
        `without a transit chart neither caption keys a transit mark (D1 "${seen.d1cap}"; wheel "${seen.wheelcap}")`,
      )
      // U5 cf2 #7: and the D1 keys no mark it does not draw (the natal chart alone: C only with a combust graha).
      ctx.check(
        /C combust/.test(seen.d1cap) === seen.d1marks.includes('C') && /R retrograde/.test(seen.d1cap) === seen.d1marks.includes('R'),
        `without a transit chart the D1 keys R and C only where drawn (marks "${seen.d1marks}"; caption "${seen.d1cap}")`,
      )
      await page.locator('.view-transits.tr-root .err-well button').filter({ visible: true }).click()
      await settle()
      ctx.check((await page.locator('.view-transits.tr-root .err-well').filter({ visible: true }).count()) === 0, 'Try again computes the chart and clears the well')
    }
    await page.locator('.view-transits .tr-now').filter({ visible: true }).click()
    await settle()
  })

  // U5 w2r #7: the 80-year ledger runs on the engine host for seconds; while it runs an indeterminate progress bar
  // names it; a timeout shows its error with Try again; a cancelled request (superseded) shows nothing; the asSaturn
  // rule's UNVERIFIED note stands beside the gocara table only while that rule is chosen.
  await ctx.step('Transits: the Saturn ledger shows progress, a timeout with Try again, a cancel silently; the asSaturn note only under asSaturn', async () => {
    const NOTE = 'Gocara of Rāhu and Ketu as Saturn (3rd, 6th, 11th from the Moon): no verse for it located; Phaladīpikā 26.2 judges the nodes like the Sun (3rd, 6th, 10th, 11th).'
    const saturn = () =>
      page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
        const sec = root?.querySelector('.tr-saturn')
        const bar = sec?.querySelector('[role="progressbar"]')
        const note = root?.querySelector('.tr-note.as-saturn')
        return {
          view: !!root,
          bar: bar ? { name: bar.getAttribute('aria-label'), now: bar.getAttribute('aria-valuenow'), text: sec.querySelector('.tr-progress .t3')?.textContent ?? '' } : null,
          well: sec?.querySelector('.err-well') ? (sec.querySelector('.err-well p')?.textContent.replace(/\s+/g, ' ').trim() ?? '') : null,
          // The well's words as written: `\s` would fold the no-break space between a figure and its unit.
          wellRaw: sec?.querySelector('.err-well p')?.textContent ?? null,
          alerts: sec ? sec.querySelectorAll('[role="alert"]').length : -1,
          retry: !!sec?.querySelector('.err-well button'),
          rows: sec ? sec.querySelectorAll('table.sat-t tbody tr').length : 0,
          note: note ? note.textContent.replace(/\s+/g, ' ').trim() : null,
          noteBadge: note?.querySelector('.badge')?.textContent.trim() ?? null,
          notes: [...(sec?.querySelectorAll('.tr-notes li') ?? [])].map((li) => li.textContent.trim()),
        }
      })
    const setNodes = async (v) => {
      await ctx.openSettings()
      // The tab's name carries its section's "modified" mark once a setting in it differs from the default. The section
      // is "Transit (gocara)" (settingsMeta's group title, as the view's own tab says Transit; it was "Transits").
      const tab = page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { name: /^Transits?\b/ })
      if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click()
      await page.locator('.view-settings .st-row[data-key$="transits.gochara.nodes"] select').selectOption(v)
      await page.waitForTimeout(400)
      await ctx.openTab('Transits')
    }
    const s0 = await saturn()
    ctx.check(s0.view && s0.note === null && s0.rows > 0, `under the default rule (as the Sun) no asSaturn note shows (${s0.note ?? 'none'}; ${s0.rows} ledger rows)`)
    let sw = await swapLedger(ctx.app, 'slow', 8000)
    try {
      ctx.check(sw.ok, 'the transit ledger channel can be slowed for this capture')
      await setNodes('asSaturn')
      await page.locator('.view-transits .tr-saturn [role="progressbar"]').filter({ visible: true }).waitFor({ timeout: 6_000 })
      const s1 = await saturn()
      // U5 f2 #12: the panel's head and its progress line (the whole panel, taller than the window, came out broken).
      {
        const sec = page.locator('.view-transits .tr-saturn').filter({ visible: true })
        await sec.locator('.panel-h').scrollIntoViewIfNeeded()
        await ctx.shot('transits-ledger-progress', [sec.locator('.panel-h'), sec.locator('.tr-progress')])
      }
      ctx.check(
        // U5 converge-2: the bar names the span it computes (SCOPE ruling 7's words; it named none).
        s1.bar?.name === 'Computing the 80-year transit ledger…' && s1.bar.now === null && s1.bar.text === 'Computing the 80-year transit ledger…' && s1.well === null,
        `while the ledger runs an indeterminate progress bar names it (${JSON.stringify(s1.bar)}; no error well: ${s1.well === null})`,
      )
      await page.locator('.view-transits .tr-saturn [role="progressbar"]').filter({ visible: true }).waitFor({ state: 'detached', timeout: 30_000 })
      const s2 = await saturn()
      // W6 (the requirement updated: the badge read Badge's default `UNVERIFIED` beside every other surface's title-case
      // `Unverified`): one visual grammar, the shared badge reading `Unverified`.
      ctx.check(s2.rows > 0 && s2.note === `Unverified ${NOTE}` && s2.noteBadge === 'Unverified', `under asSaturn the gocara table carries the rule's note verbatim with its Unverified tag ("${s2.note}"; badge "${s2.noteBadge}")`)
      // U5 q1 #7: the badge's margin is one shorthand (0 6px 0 0): no margin but the 6 px before the note's words.
      const badgeMargin = await page.locator('.view-transits .tr-note.as-saturn .badge').filter({ visible: true }).first().evaluate((e) => getComputedStyle(e).margin)
      ctx.check(badgeMargin === '0px 6px 0px 0px', `the note's Unverified badge stands 6 px before the words, no other margin (${badgeMargin})`)
      await ctx.shot('transits-assaturn-note', page.locator('.view-transits .tr-note.as-saturn').filter({ visible: true }))
      ctx.check(!s2.notes.some((n) => n.includes('no verse for it located')), `the ledger's notes do not repeat the gocara rule's (${s2.notes.join(' | ') || 'none'})`)
      await sw.restore()
      sw = await swapLedger(ctx.app, 'cancel', 1500)
      await setNodes('asSun')
      await page.waitForTimeout(3000)
      const s3 = await saturn()
      ctx.check(s3.well === null && s3.alerts === 0 && s3.bar === null && s3.note === null, `a cancelled ledger request is silent: no error, no alert, no progress left (${JSON.stringify({ well: s3.well, alerts: s3.alerts, bar: s3.bar })}); the note goes with asSaturn`)
      await sw.restore()
      sw = await swapLedger(ctx.app, 'timeout', 1500)
      await setNodes('asSaturn')
      await page.locator('.view-transits .tr-saturn .err-well').filter({ visible: true }).waitFor({ timeout: 10_000 })
      const s4 = await saturn()
      {
        const sec = page.locator('.view-transits .tr-saturn').filter({ visible: true })
        await sec.locator('.panel-h').scrollIntoViewIfNeeded()
        await ctx.shot('transits-ledger-timeout', [sec.locator('.panel-h'), sec.locator('.err-well')])
      }
      ctx.check(
        // U5 q1 #8: the view's own sentence (not "took too long: " and the engine's), the figure bound to its unit.
        s4.wellRaw === 'The transit ledger did not finish within 120\u00a0s. Try again.' && s4.retry && s4.alerts === 1 && !/TIMEOUT|calculation/.test(s4.well) && s4.rows === 0,
        `a timed-out ledger shows its error with Try again, alone, in the view's words, 120\u00a0s unbroken ("${s4.wellRaw}"; ${s4.rows} rows)`,
      )
      await sw.restore()
      await page.locator('.view-transits .tr-saturn .err-well button').filter({ visible: true }).click()
      await page.locator('.view-transits .tr-saturn table.sat-t').filter({ visible: true }).waitFor({ timeout: 30_000 })
      const s5 = await saturn()
      ctx.check(s5.well === null && s5.rows > 0, `Try again computes the ledger and clears the well (${s5.rows} rows)`)
    } finally {
      await sw.restore()
      await setNodes('asSun')
      await settle()
    }
  })

  // U5 cohesion #6, #7: Śani in the Daśā lanes' grammar (DESIGN §4.7 rules 2, 3, 9, 11; I4): the now pin (2 px stem, 7 × 3
  // head, 3 px past the first lane's top and the last lane's bottom) in the accent, `now yyyy-mm` over its head and no
  // year label within 4 px of it; the running interval outlined (`.cur-o`, the accent), what has run faded (its frames
  // text-4); the list's Status (`past`, its dates text-3; `running`; a countdown), its rows 24 px with the rule inside; the
  // timeline's own audit clean. A typed instant is a dashed text-2 line with its date. Shots at 1440 / 1280, light, dark.
  await ctx.step('Transits: Śani in the now grammar (pin, running outline, past faded, Status), 24 px rows; 1440 / 1280, light and dark', async () => {
    const sat = () =>
      page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
        const sec = root?.querySelector('.tr-saturn')
        const svg = sec?.querySelector('.sat-tl svg')
        if (!root || !sec || !svg) return null
        const color = (v) => {
          const p = document.createElement('span')
          p.style.color = `var(${v})`
          root.appendChild(p)
          const c = getComputedStyle(p).color
          p.remove()
          return c
        }
        const box = (e) => {
          const r = e.getBoundingClientRect()
          return [r.left, r.top, r.right, r.bottom]
        }
        const pin = svg.querySelector('path.now-pin')
        const nowT = svg.querySelector('text.now-t')
        const atT = svg.querySelector('text.at-t')
        const nb = nowT ? box(nowT) : null
        const lanes = [...svg.querySelectorAll('rect.lane')].map(box)
        const pb = pin ? box(pin) : null
        // The passages' rows (a Sāṛhe Sātī passage's raw intervals, `tr.raw`, follow it: U5 converge-2, plan-final S5).
        const rows = [...sec.querySelectorAll('table.sat-t tbody tr:not(.raw)')]
        const allRows = [...sec.querySelectorAll('table.sat-t tbody tr')]
        const pastFrame = svg.querySelector('path.frame.past')
        const liveFrame = svg.querySelector('path.frame:not(.past)')
        const pastRow = sec.querySelector('table.sat-t tr.past td.num')
        return {
          audit: JSON.parse(svg.getAttribute('data-audit') ?? '["no audit"]'),
          // the wall clock as a UT Julian day, the list's spans' unit (`data-span`)
          nowJd: Date.now() / 86_400_000 + 2_440_587.5,
          accent: color('--accent'),
          text2: color('--text-2'),
          text3: color('--text-3'),
          text4: color('--text-4'),
          pinFill: pin ? getComputedStyle(pin).fill : null,
          pinW: pb ? pb[2] - pb[0] : null,
          pinOver: pb && lanes.length ? [lanes[0][1] - pb[1], pb[3] - lanes[lanes.length - 1][3]] : null,
          nowText: nowT?.textContent ?? null,
          nowFill: nowT ? getComputedStyle(nowT).fill : null,
          nowOverPin: nb && pb ? Math.abs((nb[0] + nb[2]) / 2 - (pb[0] + pb[2]) / 2) : null,
          // The label's baseline above the head (svg units; "now 2026-12" has no descender, so its ink ends there).
          nowAbove: nowT && pin ? pin.getBBox().y - Number(nowT.getAttribute('y')) : null,
          tickClash: nb ? [...svg.querySelectorAll('text.tick-t')].filter((t) => { const b = box(t); return b[0] < nb[2] + 4 && nb[0] < b[2] + 4 }).map((t) => t.textContent) : [],
          ticks: [...svg.querySelectorAll('text.tick-t')].map((t) => t.textContent),
          curO: [...svg.querySelectorAll('rect.cur-o')].map((r) => getComputedStyle(r).stroke),
          raws: svg.querySelectorAll('rect.raw').length,
          pastRaws: svg.querySelectorAll('rect.raw.past').length,
          // U5 q1: a bar the window cuts (data-cut l / r) is open on that side whatever its width: its rim's dash pattern
          // leaves that side out (the outline runs top, right, bottom, left), and the bar stands on the plot's edge.
          cut: (() => {
            const lane = svg.querySelector('rect.lane')
            const lx0 = lane ? Number(lane.getAttribute('x')) : NaN
            const lx1 = lane ? lx0 + Number(lane.getAttribute('width')) : NaN
            return [...svg.querySelectorAll('rect.raw')].map((r) => {
              const x = Number(r.getAttribute('x'))
              const w = Number(r.getAttribute('width'))
              const h = Number(r.getAttribute('height'))
              const dash = getComputedStyle(r).strokeDasharray.split(/[ ,]+/).filter(Boolean).map((v) => parseFloat(v))
              const side = r.getAttribute('data-cut') ?? ''
              const near = (a, b) => Math.abs(a - b) < 0.01
              // the drawn and gap lengths along the outline, in order
              const want = side === 'l' ? [2 * w + h, h] : side === 'r' ? [w, h, w + h, 0] : side === 'lr' ? [w, h] : []
              const ok = (side === '' ? Number.isNaN(dash[0]) || dash.length === 0 : want.length === dash.length && want.every((v, k) => Math.abs(v - dash[k]) < 0.01)) && (!side.includes('l') || near(x, lx0)) && (!side.includes('r') || near(x + w, lx1))
              return { side, w: Math.round(w * 100) / 100, ok }
            })
          })(),
          pastFrame: pastFrame ? getComputedStyle(pastFrame).stroke : null,
          liveFrame: liveFrame ? getComputedStyle(liveFrame).stroke : null,
          at: [...svg.querySelectorAll('g.at line')].map((l) => getComputedStyle(l).strokeDasharray + ' ' + getComputedStyle(l).stroke),
          atText: atT?.textContent ?? null,
          atClash: atT && nb ? (() => { const b = box(atT); return b[0] < nb[2] + 4 && nb[0] < b[2] + 4 })() : false,
          head: [...sec.querySelectorAll('table.sat-t thead th')].map((t) => t.textContent),
          status: rows.map((r) => r.querySelector('td.stc')?.textContent ?? null),
          pastRowDate: pastRow ? getComputedStyle(pastRow).color : null,
          heights: allRows.map((r) => Math.round(r.getBoundingClientRect().height * 100) / 100),
          zones: [...sec.querySelectorAll('table.sat-t tbody')].map((b) => [...b.querySelectorAll('tr:not(.raw) td.stc')].map((c) => c.textContent)),
          // Each tbody's rows in order: a passage's merged span (data-span) or one of its raw intervals (data-raw).
          spans: [...sec.querySelectorAll('table.sat-t tbody')].map((b) =>
            [...b.querySelectorAll('tr')].map((r) => ({
              raw: r.classList.contains('raw'),
              se: (r.dataset.raw ?? r.dataset.span ?? '').split(' ').map(Number),
              st: r.querySelector('td.stc')?.textContent ?? '',
              detail: r.querySelector('td:last-child')?.textContent.trim() ?? '',
            })),
          ),
        }
      })
    const loc = () => page.locator('.view-transits .tr-saturn').filter({ visible: true })
    const field = () => page.locator('.view-transits .tr-at input').filter({ visible: true }).first()
    const STATUS = /^(past|running|in \d+y \d+m|in \d+ d)$/
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.waitForTimeout(400)
          await settle()
          await page.locator('.view-transits .tr-saturn table.sat-t').filter({ visible: true }).waitFor({ timeout: 30_000 })
          await loc().scrollIntoViewIfNeeded()
          const s = await sat()
          const tag = `${w}×${h} ${theme}`
          ctx.check(!!s && s.audit.length === 0, `${tag}: the Śani timeline's layout audit is clean (${JSON.stringify(s?.audit)})`)
          if (!s) continue
          ctx.check(
            s.pinFill === s.accent && Math.abs(s.pinW - 7) < 0.01 && s.pinOver && Math.abs(s.pinOver[0] - 3) < 0.01 && Math.abs(s.pinOver[1] - 3) < 0.01,
            `${tag}: now is the Daśā lanes' pin, in the accent, its 7 px head 3 px over the first lane and its tail 3 px under the last (fill ${s.pinFill}; ${s.pinW} px wide; overhang ${JSON.stringify(s.pinOver)})`,
          )
          ctx.check(
            /^now \d{4}-\d{2}$/.test(s.nowText ?? '') && s.nowFill === s.accent && s.nowOverPin < 0.6 && s.nowAbove >= 3 && s.tickClash.length === 0,
            `${tag}: "${s.nowText}" in the accent over the pin's head (${s.nowOverPin?.toFixed(2)} px off its centre, its baseline ${s.nowAbove?.toFixed(1)} px above it), no year label within 4 px (${s.tickClash.join(', ') || 'none'}; years ${s.ticks.join(' ')})`,
          )
          // the passages the wall clock stands in, by the list's own spans: one on most days, none between zones (review
          // 2 of wave 3: on 2026-12-14 none ran and the check failed), so the outline and `running` follow the clock
          const runningNow = s.spans.flat().filter((r) => !r.raw && r.se.length === 2 && r.se[0] <= s.nowJd && s.nowJd < r.se[1]).length
          ctx.check(
            s.curO.length === runningNow && s.curO.every((c) => c === s.accent) && s.pastRaws > 0 && s.pastRaws < s.raws && s.pastFrame === s.text4 && s.liveFrame === s.text2,
            `${tag}: the running interval outlined in the accent (${s.curO.length}; ${runningNow} passage${runningNow === 1 ? '' : 's'} running at the clock), what has run faded (${s.pastRaws} of ${s.raws} bars; past frames ${s.pastFrame}, text-4 ${s.text4}; others ${s.liveFrame})`,
          )
          const order = s.zones.every((z) => z.map((t) => (t === 'past' ? 0 : t === 'running' ? 1 : 2)).every((v, k, a) => k === 0 || a[k - 1] <= v))
          ctx.check(
            s.head.join('|') === 'Period|From|Until|Status|Detail' && s.status.every((t) => t === null || STATUS.test(t)) && s.status.filter((t) => t === 'running').length === runningNow && order && s.pastRowDate === s.text3,
            `${tag}: the list's Status reads past, running or a countdown, in that order within each zone, ${runningNow} running as the clock stands (${s.zones.map((z) => z.join(', ')).join(' | ')}); past dates text-3 (${s.pastRowDate})`,
          )
          ctx.check(
            s.heights.length > 0 && s.heights.every((x) => Math.abs(x - 24) < 0.5),
            `${tag}: the list's rows are 24 px with the rule inside (${[...new Set(s.heights)].join(', ')})`,
          )
          // plan-final S5 (U5 converge-2): the Sāṛhe Sātī list gives each passage's raw intervals under its merged span:
          // at least one each, in order, inside the span, the first starting and the last ending with it, each one's
          // Detail "interval: " with Saturn's sign; the other zones list merged spans only. U5 f2 #7: each raw interval's
          // Status is its own (past, running or a countdown, never the word "interval"): in time order, at most one
          // running, all past under a past passage, and under a passage to come all to come, the first with the
          // passage's own countdown.
          {
            const [ss, ...others] = s.spans
            const groups = []
            for (const r of ss ?? []) if (!r.raw && r.se.length === 2 && r.se.every(Number.isFinite)) groups.push({ span: r.se, st: r.st, raws: [] })
              else if (r.raw && groups.length) groups.at(-1).raws.push(r)
            const rank = (t) => (t === 'past' ? 0 : t === 'running' ? 1 : STATUS.test(t) ? 2 : -1)
            const statusOk = (g) => {
              const rs = g.raws.map((r) => rank(r.st))
              const p = rank(g.st)
              return (
                rs.every((v) => v >= 0) &&
                rs.every((v, k) => k === 0 || rs[k - 1] <= v) &&
                rs.filter((v) => v === 1).length <= 1 &&
                (p !== 0 || rs.every((v) => v === 0)) &&
                (p !== 2 || (rs.every((v) => v === 2) && g.raws[0].st === g.st))
              )
            }
            const bad = groups.filter((g) => {
              const rs = g.raws.map((r) => r.se)
              return (
                rs.length === 0 ||
                Math.abs(rs[0][0] - g.span[0]) > 1e-6 ||
                Math.abs(rs.at(-1)[1] - g.span[1]) > 1e-6 ||
                rs.some(([a, b], k) => !(a < b) || a < g.span[0] - 1e-6 || b > g.span[1] + 1e-6 || (k > 0 && a < rs[k - 1][1] - 1e-6)) ||
                !statusOk(g) ||
                g.raws.some((r) => !/^interval: Saturn (in \S+|within the window)/.test(r.detail))
              )
            })
            ctx.check(
              groups.length > 0 && bad.length === 0 && others.every((z) => z.every((r) => !r.raw)),
              `${tag}: Sāṛhe Sātī lists each merged span with its raw intervals under it, each with its own status (${groups.map((g) => `${g.st}: ${g.raws.map((r) => r.st).join(', ')}`).join(' | ')}; ${bad.length} wrong; ${ss?.filter((r) => r.raw)[0]?.detail ?? 'none'}), the other zones merged spans only`,
            )
          }
          {
            const cut = s.cut.filter((b) => b.side !== '')
            const bad = s.cut.filter((b) => !b.ok)
            ctx.check(
              cut.length > 0 && bad.length === 0,
              `${tag}: every bar the window cuts is open on that side, whatever its width, the rest closed (${cut.map((b) => `${b.side} ${b.w} px`).join(', ') || 'none cut'}; ${bad.length ? `wrong: ${bad.map((b) => `${b.side || 'uncut'} ${b.w} px`).join(', ')}` : 'all right'})`,
            )
          }
          // The panel is taller than the window (U5 f2 #12): its head and timeline, then its list in slices.
          await shotSaturn(ctx, `transits-saturn-${w}-${theme.replace('parchment-', '')}`, loc())
        }
      }
      // A typed instant 13 years on: a dashed text-2 line with its date, clear of the now label.
      await setWindow(ctx, W0.w, W0.h)
      await ctx.setTheme('parchment-light')
      await top()
      await field().click()
      await field().fill('2040-06-01 12:00')
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => document.querySelector('.view-transits .tr-at input')?.value === '2040-06-01 12:00', undefined, { timeout: 10_000 })
      await settle()
      await loc().scrollIntoViewIfNeeded()
      const s = await sat()
      ctx.check(
        !!s && s.audit.length === 0 && s.at.length > 0 && s.at.every((a) => a === `2px, 2px ${s.text2}`) && s.atText === '2040-06' && !s.atClash && /^now /.test(s.nowText ?? ''),
        `a typed instant is a dashed text-2 line (${s?.at.join('; ')}) with its date "${s?.atText}" clear of "${s?.nowText}"; the pin stays at now; audit ${JSON.stringify(s?.audit)}`,
      )
      await loc().locator('.panel-h').scrollIntoViewIfNeeded()
      await ctx.shot('transits-saturn-instant-2040', [loc().locator('.panel-h'), loc().locator('.sat-tl')])
    } finally {
      await ctx.setTheme('parchment-light')
      await page.locator('.view-transits .tr-now').filter({ visible: true }).click()
      await settle()
      await setWindow(ctx, W0.w, W0.h)
    }
  })

  // plan-final S5 (U5 converge-2): the transit ledger's events table, read from the engine's ledger for a 2-year window
  // from the transit date: rows inside [start, end), in time order, every kind (sign and nakṣatra entries, stations)
  // among the eight grahas shown at first; no raw enum on screen; the Graha and Kind selectors narrow the same rows.
  await ctx.step('Transits: the ledger table lists the events of a 2-year window (sign, nakṣatra, stations)', async () => {
    const ev = () =>
      page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
        const t = root?.querySelector('.tr-events table.ev-t')
        if (!t) return null
        const rows = [...t.querySelectorAll('tbody tr[data-jd]')]
        return {
          start: Number(t.dataset.start),
          end: Number(t.dataset.end),
          head: [...t.querySelectorAll('thead th')].map((th) => th.textContent.replace(/\s*\(.*\)$/, '')),
          jds: rows.map((r) => Number(r.dataset.jd)),
          kinds: rows.map((r) => r.dataset.kind),
          bodies: rows.map((r) => r.dataset.body),
          words: rows.map((r) => [...r.children].map((c) => c.textContent.trim())),
          heights: [...new Set(rows.slice(0, 40).map((r) => Math.round(r.getBoundingClientRect().height * 100) / 100))],
          count: root.querySelector('.tr-events .ev-count')?.textContent.trim() ?? '',
        }
      })
    const sec = page.locator('.view-transits .tr-events').filter({ visible: true })
    await sec.locator('table.ev-t').waitFor({ timeout: 30_000 })
    await sec.scrollIntoViewIfNeeded()
    const e = await ev()
    const sorted = !!e && e.jds.every((j, k) => k === 0 || e.jds[k - 1] <= j)
    const inside = !!e && e.jds.every((j) => j > e.start && j < e.end)
    const kinds = e ? [...new Set(e.kinds)].sort() : []
    // No raw enum (plan-final S5): the kind cell is a word, never `nakshatra`; no camelCase or snake_case token.
    const raw = e ? e.words.flat().filter((w) => /\bnakshatra\b|[a-z][A-Z]|_/.test(w)) : []
    ctx.check(
      !!e && Math.abs(e.end - e.start - 730.5) < 1e-6 && e.jds.length > 50 && sorted && inside && kinds.join(',') === 'nakshatra,sign,station' && !e.bodies.includes('Mo') && raw.length === 0,
      `the ledger table: ${e?.jds.length} events in a 2-year window (${e ? (e.end - e.start).toFixed(2) : '?'} d), in time order ${sorted}, inside it ${inside}, kinds ${kinds.join(', ')}, no Moon at first, no raw enum (${raw.slice(0, 3).join(' | ') || 'none'}); e.g. ${e?.words.find((w, k) => e.kinds[k] === 'station')?.join(' · ') ?? 'no station'}`,
    )
    ctx.check(!!e && e.head.join('|') === 'When|Graha|Kind|Event' && e.heights.every((h) => Math.abs(h - 24) < 0.5) && e.count === `${e.jds.length} events`, `its header, 24 px rows and count (${e?.head.join('|')}; ${e?.heights.join(', ')}; "${e?.count}")`)
    await checkScrollExtent(ctx, `the events table at its default selection (${e?.jds.length} rows)`)
    await sec.locator('select').first().selectOption('Mo')
    await sec.locator('select').nth(1).selectOption('nakshatra')
    await page.waitForTimeout(200)
    const m = await ev()
    ctx.check(
      !!m && m.jds.length > 700 && m.bodies.every((b) => b === 'Mo') && m.kinds.every((k) => k === 'nakshatra') && m.start === e?.start,
      `Graha Moon, Kind nakṣatra: the Moon's ${m?.jds.length} nakṣatra entries of the same window (about 27 a sidereal month)`,
    )
    await checkScrollExtent(ctx, `the events table with Graha Moon, Kind nakṣatra (${m?.jds.length} rows)`)
    await ctx.shot('transits-ledger-events', sec)
    await sec.locator('select').first().selectOption('all')
    await sec.locator('select').nth(1).selectOption('all')
    await page.waitForTimeout(200)
    // U5 f2 #5, #6: the events table names every graha as the gocara table does (its abbreviation, then its name
    // without the alias: `Guru`, never `Guru (Bṛhaspati)` beside it), and the Graha selector's options likewise, in
    // the label mode's language; the first choice names the Moon as the rows do.
    const names = await page.evaluate(() => {
      const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
      const txt = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
      // The abbreviation and the name, each with its language (the gocara table sets them on a stop, with no space).
      const name = (th) => `${txt(th?.querySelector('.gab'))} ${txt(th?.querySelector('.gname'))} [${th?.querySelector('.gname')?.getAttribute('lang') ?? 'none'}]`
      const gt = Object.fromEntries([...(root?.querySelectorAll('table.gt tbody tr[data-body]') ?? [])].map((r) => [r.dataset.body, name(r.querySelector('th'))]))
      const ev = {}
      for (const r of root?.querySelectorAll('.tr-events table.ev-t tbody tr[data-body]') ?? []) ev[r.dataset.body] ??= name(r.querySelector('th'))
      const sel = root?.querySelector('.tr-events select')
      const opts = Object.fromEntries([...(sel?.options ?? [])].map((o) => [o.value, { t: o.textContent.trim(), lang: o.getAttribute('lang') }]))
      return { gt, ev, opts }
    })
    const bodies = Object.keys(names.gt)
    const evOff = bodies.filter((b) => names.ev[b] !== undefined && names.ev[b] !== names.gt[b])
    const optOff = bodies.filter((b) => `${names.opts[b]?.t} [${names.opts[b]?.lang ?? 'none'}]` !== names.gt[b])
    ctx.check(
      bodies.length === 9 && Object.keys(names.ev).length >= 8 && evOff.length === 0 && !Object.values(names.ev).some((t) => /\(/.test(t)),
      `the events table names each graha as the gocara table does (${bodies.map((b) => `${names.gt[b]}${names.ev[b] === undefined ? '' : names.ev[b] === names.gt[b] ? '' : ` ≠ ${names.ev[b]}`}`).join(', ')})`,
    )
    const moonName = names.gt.Mo?.replace(/ \[.*\]$/, '').split(' ').slice(1).join(' ')
    ctx.check(
      optOff.length === 0 && (names.opts.noMoon?.t === 'All but the Moon' ? moonName === 'Moon' : names.opts.noMoon?.t === `All but ${moonName}`) && names.opts.all?.t === 'All nine',
      `the Graha selector's options name each graha as the rows do (${bodies.map((b) => `${names.opts[b]?.t}${names.opts[b]?.lang ? ` [${names.opts[b].lang}]` : ''}`).join(', ')}; "${names.opts.noMoon?.t}", "${names.opts.all?.t}")`,
    )
    await sec.locator('select').first().selectOption('noMoon')
    // U5 f2 #9: at a transit instant before 05:30 IST (03:00 on 9 December 2026) the window starts at 00:00 of that date
    // on the place's clock (18:30 UT on the 8th), the date the head shows, not at 00:00 UT (05:30 IST on the 8th).
    const field = () => page.locator('.view-transits .tr-at input').filter({ visible: true }).first()
    try {
      await top()
      await field().click()
      await field().fill('2026-12-09 03:00')
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => document.querySelector('.view-transits .tr-at input')?.value === '2026-12-09 03:00', undefined, { timeout: 10_000 })
      await sec.locator('table.ev-t').waitFor({ timeout: 30_000 })
      await page.waitForTimeout(300)
      const w = await page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
        const t = root?.querySelector('.tr-events table.ev-t')
        return {
          start: Number(t?.dataset.start),
          note: (root?.querySelector('.tr-events .panel-h .h-note')?.textContent ?? '').replace(/[\s\u200b]*·[\s\u200b]*/g, ' · ').replace(/\s+/g, ' ').trim(),
          zone: root?.querySelector('.tr-at .visually-hidden')?.textContent ?? '',
          title: (root?.querySelector('.tr-events .panel-h h3')?.textContent ?? '').trim(),
        }
      })
      const want = Date.UTC(2026, 11, 8, 18, 30) / 86_400_000 + 2440587.5
      ctx.check(
        /IST|\+05:30/.test(w.zone) && Math.abs(w.start - want) < 1e-6 && /years from the transit date · 2026-12-09 to /.test(w.note),
        `2026-12-09 03:00 IST: the events window starts at 00:00 IST of the transit date (JD ${w.start.toFixed(6)} against ${want.toFixed(6)}; "${w.note}")`,
      )
      // U5 f2 #10: one Gocara panel; the events panel is titled for what it lists.
      ctx.check(w.title === 'Transit events', `the events panel's title: "${w.title}"`)
      await ctx.shot('transits-ledger-events-presunrise-ist', sec.locator('.panel-h'))
    } finally {
      await page.locator('.view-transits .tr-now').filter({ visible: true }).click()
      await sec.locator('table.ev-t').waitFor({ timeout: 30_000 })
    }
  })

  await ctx.step('Transits: 1440 / 1280, light and dark', async () => {
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(400)
        await top()
        const f = await facts()
        ctx.check(f.overlaps.length === 0 && f.minText >= 10 - 1e-6 && f.over <= 0, `${w}×${h} ${theme}: wheel labels clear and ≥ 10 px, no sideways overflow (${f.over} px)`)
        // U5 q1 #7: at each size, the wheel's R as the D1 beside it places its own.
        const mv = markerVerdict(f)
        ctx.check(mv.grammarOk && mv.placeOk, `${w}×${h} ${theme}: ${mv.placeText}; ${mv.grammarText}`)
        await checkD1Legend(ctx, `${w}×${h} ${theme}`)
        await ctx.shot(`transits-${w}-${theme.replace('parchment-', '')}`)
      }
      await ctx.verifyNoOverflow(`transits ${w}`)
      await ctx.verifyNoClipping(`transits ${w}`)
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, W0.w, W0.h)
  })

  // U5 q1 #3: under Devanagari numerals the gocara table (pāda, houses, BAV, SAV, kakṣyā), the SAV strip and the head's
  // date write every figure in Devanagari digits.
  await ctx.step('Transits: Devanagari numerals in the gocara table, the SAV strip and the head', async () => {
    await setNumerals(ctx, 'devanagari')
    try {
      await ctx.openTab('Transits')
      await settle()
      await top()
      const parts = {}
      for (const sel of ['.view-transits.tr-root table.gt', '.view-transits.tr-root .sav', '.view-transits.tr-root .tr-head h2.date', '.view-transits.tr-root .tr-head .zone']) parts[sel.split(' ').slice(1).join(' ')] = await page.evaluate(latinDigitTexts, sel)
      const bad = Object.entries(parts).filter(([, g]) => g.latin.length > 0 || g.deva === 0)
      ctx.check(
        bad.length === 0,
        `Devanagari numerals: no Latin digit in ${Object.entries(parts).map(([k, g]) => `${k} (${g.deva} Devanagari texts)`).join(', ')}${bad.length ? `; Latin: ${bad.map(([k, g]) => `${k}: ${g.latin.slice(0, 8).join(' | ') || 'no Devanagari figure'}`).join('; ')}` : ''}`,
      )
      // r2-29: what the gocara table's and Śani timeline's titles say, too (the headers, each verdict's source, the
      // Disputed tag, each bar's phase or house): the display's digits, a verse as written
      const tips = {}
      for (const sel of ['.view-transits.tr-root table.gt', '.view-transits.tr-root .tr-saturn .sat-tl']) tips[sel.split(' ').slice(1).join(' ')] = await page.evaluate(latinDigitTitles, sel)
      const badTips = Object.entries(tips).filter(([, g]) => g.latin.length > 0 || g.deva === 0)
      ctx.check(
        badTips.length === 0,
        `Devanagari numerals: no Latin figure in a title but a verse, in ${Object.entries(tips).map(([k, g]) => `${k} (${g.n} titles, ${g.deva} with Devanagari figures)`).join(', ')}${badTips.length ? `; Latin: ${badTips.map(([k, g]) => `${k}: ${g.latin.slice(0, 8).join(' | ') || 'no Devanagari figure'}`).join('; ')}` : ''}`,
      )
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(400)
        await top()
        await ctx.shot(`transits-devanagari-numerals-${theme.replace('parchment-', '')}`)
        await page.locator('.view-transits.tr-root table.gt').filter({ visible: true }).scrollIntoViewIfNeeded()
        await ctx.shot(`transits-devanagari-numerals-gocara-${theme.replace('parchment-', '')}`, page.locator('.view-transits.tr-root section:has(table.gt)').filter({ visible: true }))
      }
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1280, 800)
      await top()
      await ctx.shot('transits-devanagari-numerals-1280-light')
      await setWindow(ctx, W0.w, W0.h)
    } finally {
      await setNumerals(ctx, 'latin')
      await ctx.openTab('Transits')
    }
    // U5 q2 #1: the numerals were set in Settings twice with the view out of sight (the legend's ⑪ changed with them).
    await settle()
    await top()
    await checkD1Legend(ctx, 'after the Settings round trip for Devanagari numerals')
  })

  await ctx.step('Transits: 150 % and 200 % zoom (the SAV strip wraps, nothing is cut)', async () => {
    const zoom = async (f) => {
      await ctx.app.evaluate(({ BrowserWindow }, z) => {
        BrowserWindow.getAllWindows()
          .find((x) => x.isVisible() && !x.isDestroyed())
          .webContents.setZoomFactor(z)
      }, f)
      await page.waitForTimeout(500)
    }
    await setWindow(ctx, 1280, 800)
    try {
      for (const z of [1.5, 2]) {
        await zoom(z)
        await top()
        const sav = await page.evaluate(() => {
          const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
          const cells = root ? [...root.querySelectorAll('.sav-c')] : []
          return {
            cells: cells.length,
            cut: cells.flatMap((c) => [...c.children]).filter((e) => e.scrollWidth > e.clientWidth || e.getBoundingClientRect().right > e.parentElement.getBoundingClientRect().right + 0.5).map((e) => `${e.className} "${e.textContent}"`),
            lists: cells.map((c) => c.querySelector('.g')?.textContent ?? '').filter((t) => t.includes(' ')),
            over: root ? root.scrollWidth - root.clientWidth : null,
            // U5 q2 #1: what makes the view scroll sideways, named: the outermost boxes of the view (none inside a box
            // that clips or scrolls them) whose right edge stands past the view's.
            wide: (() => {
              if (!root) return []
              const rr = root.getBoundingClientRect()
              const free = (e) => {
                for (let p = e.parentElement; p && p !== root; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return false
                return true
              }
              const past = [...root.querySelectorAll('*')].filter((e) => e.getClientRects().length > 0 && free(e) && e.getBoundingClientRect().right > rr.right + 0.5)
              return past
                .filter((e) => !past.includes(e.parentElement))
                .map((e) => `${e.tagName.toLowerCase()}${[...e.classList].map((c) => `.${c}`).join('')} ${(e.getBoundingClientRect().right - rr.right).toFixed(1)} px past "${(e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)}"`)
            })(),
          }
        })
        ctx.check(
          sav.cells === 13 && sav.cut.length === 0 && sav.over !== null && sav.over <= 0,
          `Transits at ${z * 100} %: the 13 SAV cells hold every text (grahas wrap: ${sav.lists.join(' | ') || 'no sign holds two'}; ${sav.cut.join('; ') || 'none cut'}), no sideways overflow (${sav.over} px${sav.wide.length ? `: ${sav.wide.slice(0, 4).join('; ')}` : ''})`,
        )
        await checkD1Legend(ctx, `Transits at ${z * 100} %`)
        // The view's own boxes (the shell's chrome is its owner's to audit, as in the Strength and Jaimini zoom steps):
        // no box that clips its text (an ellipsis, or overflow hidden or clip) is narrower than its text.
        const cut = await page.evaluate(() => {
          const root = [...document.querySelectorAll('.view-transits.tr-root')].find((r) => r.getClientRects().length > 0)
          if (!root) return ['no view']
          return [...root.querySelectorAll('*')]
            .filter((e) => !(e instanceof SVGElement) && e.getClientRects().length > 0 && !e.closest('.visually-hidden'))
            .filter((e) => {
              const cs = getComputedStyle(e)
              return (cs.textOverflow === 'ellipsis' || /hidden|clip/.test(cs.overflowX)) && e.scrollWidth > e.clientWidth
            })
            .map((e) => `.${[...e.classList].join('.')} "${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)}" ${e.scrollWidth} > ${e.clientWidth}`)
        })
        ctx.check(cut.length === 0, `Transits at ${z * 100} %: no text of the view is cut (${cut.slice(0, 4).join('; ') || 'none'})`)
        if (z === 2) {
          await ctx.panel().locator('.view-transits .sav').scrollIntoViewIfNeeded()
          await ctx.shot('transits-zoom200-sav', 'window')
        }
      }
    } finally {
      await zoom(1)
      await setWindow(ctx, W0.w, W0.h)
    }
  })
}
