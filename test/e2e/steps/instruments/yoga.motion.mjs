/**
 * T-MOTION of Yoga Figures, the rings phase (S13; docs/spec/redesign/IN-yoga.md §11; T1-09 Motion REVEAL): a yoga change
 * cross-fades the rings, every chart text standing at its anchor. REVEAL is INSTRUMENTS §1.6's: opacity only, a ring
 * arriving over --dur-fast on --ease-enter and a ring leaving over --dur-quick on --ease-exit (R12); the dimming, a
 * fill, switches at the change. Without reduced motion the change between two present yogas whose rings differ both
 * ways (each rings a graha the other does not) has its CSS transitions paused as they start and stepped through their
 * own timeline (the Web Animations API: each transition's `currentTime` at 0, 25, 50, 75 and 100 % of its duration), a
 * frame shot at each; every transition is of opacity alone, on its direction's token easing and duration, and at 50 %
 * each ring's opacity is the value its easing gives there (to 0.02). The figure's marks (lit, dashed and dotted
 * bhāvas, badges) are the yoga's statement and switch at the change (IN-yoga §11): at 0 % and 100 % of the strip, and
 * after every later change, they are the new yoga's as the engine's refs say, and the chart's own texts (a badge's words
 * left out: they are the yoga's) stand at their anchors. The last frame is the cold render's (the view switched away
 * and back, which runs no transition) in its DOM, in every element's computed paint and in its pixels, the whole chart,
 * with no tolerance (INSTRUMENTS-PORT §4.7); the settled frame is the cold render's in its DOM and paint. Under reduced
 * motion no animation runs and the change lands in one frame. Every change ends on the new yoga's rings and marks.
 */
import { firstDifference, settled } from '../../lib/instruments.mjs'
import { decodePng } from '../../lib/varies.mjs'
import { REF, bezier, easeAt, engineYogas, marksOf, readMarks, sameEasing, toYogas } from './yoga.mjs'
import { newChart } from './karaka.mjs'
import { backOn, startTab } from './sandhi.mjs'

const ID = 'yoga'
const VIEW = '.tab-panel:not([style*="none"]) .view-yogas'
const CARD = `${VIEW} [data-inst="${ID}"]`
const CHART = `${CARD} figure.chart`

/**
 * In the page: the chart's own texts by anchor (a badge's words left out: they are the yoga's, IN-yoga §13.2), the
 * figure's ring, the rings shown, and the animations running in the card.
 */
function readNow(card) {
  const el = document.querySelector(card)
  return {
    texts: [...(el?.querySelectorAll('svg.chart-svg text') ?? [])]
      .filter((t) => !t.closest('.fbdg'))
      .map((t) => `${t.getAttribute('x')} ${t.getAttribute('y')} ${t.textContent}`)
      .join('|'),
    ring: el?.querySelector('figure.chart')?.getAttribute('data-figure') ?? null,
    animations: document
      .getAnimations()
      .filter((a) => el?.contains(a.effect?.target ?? null))
      .map((a) => `${a.effect.target.tagName}.${a.effect.target.getAttribute('class') ?? ''} ${a.animationName ?? a.transitionProperty ?? ''}`),
  }
}

/**
 * In the page: the card's animations paused where they stand, each with its kind, property, target (a ring's graha, or
 * the target's tag and class), duration and easing (a CSS transition carries its timing function on its keyframe), and
 * the motion tokens in force.
 */
function pauseAll(card) {
  const el = document.querySelector(card)
  const anims = document.getAnimations().filter((a) => el?.contains(a.effect?.target ?? null))
  for (const a of anims) a.pause()
  const root = getComputedStyle(document.documentElement)
  const tok = (n) => root.getPropertyValue(n).trim()
  return {
    anims: anims.map((a) => {
      const t = a.effect.target
      const ring = t.matches('rect.pill-sel.ring') ? t.closest('g.lbl')?.getAttribute('data-point') : null
      const kf = a.effect.getKeyframes()[0]?.easing ?? 'linear'
      return {
        kind: a.constructor.name,
        prop: a.transitionProperty ?? a.animationName ?? '',
        target: ring ?? `${t.tagName}.${t.getAttribute('class') ?? ''}`,
        ring: ring !== null,
        dur: Number(a.effect.getComputedTiming().duration) || 0,
        easing: kf !== 'linear' ? kf : a.effect.getTiming().easing,
      }
    }),
    tokens: {
      fast: parseFloat(tok('--dur-fast')),
      quick: parseFloat(tok('--dur-quick')),
      enter: tok('--ease-enter'),
      exit: tok('--ease-exit'),
    },
  }
}

/** In the page: every paused transition of the card at `pc` % of its own duration; then each ring's opacity by graha. */
function seek({ card, pc }) {
  const el = document.querySelector(card)
  for (const a of document.getAnimations().filter((x) => el?.contains(x.effect?.target ?? null))) a.currentTime = (Number(a.effect.getComputedTiming().duration) * pc) / 100
  return new Promise((resolve) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const op = {}
        for (const g of el?.querySelectorAll('svg.chart-svg g.lbl[data-kind="natal"]') ?? []) {
          const r = g.querySelector('rect.pill-sel.ring')
          if (r) op[g.getAttribute('data-point')] = Number(getComputedStyle(r).opacity)
        }
        resolve(op)
      }),
    ),
  )
}

/** In the page: every element of the chart with its computed paint (opacity, fill, stroke, their opacities, visibility). */
function paintOf(card) {
  const svg = document.querySelector(card)?.querySelector('svg.chart-svg')
  return [...(svg?.querySelectorAll('*') ?? [])]
    .map((el) => {
      const c = getComputedStyle(el)
      return `${el.tagName}.${el.getAttribute('class') ?? ''} ${c.opacity} ${c.fill} ${c.fillOpacity} ${c.stroke} ${c.strokeOpacity} ${c.visibility}`
    })
    .join('|')
}

/** The elements whose computed paint differs between two `paintOf` readings (empty when none), the first three named. */
function paintDiff(a, b, what) {
  const x = a.split('|')
  const y = b.split('|')
  const d = x.map((v, i) => (v === y[i] ? null : `${v} / ${y[i] ?? 'absent'}`)).filter((v) => v !== null)
  return d.length || x.length !== y.length ? `; ${what}: ${d.length} differ, ${x.length} against ${y.length} elements: ${d.slice(0, 3).join('; ')}` : ''
}

/** In the page: the card's transitions run to their ends (each finished), and the chart's markup. */
function finishAll(card) {
  const el = document.querySelector(card)
  for (const a of document.getAnimations().filter((x) => el?.contains(x.effect?.target ?? null))) a.finish()
  return el?.querySelector('figure.chart')?.outerHTML ?? null
}

/**
 * In the page: the box of every graha's token in the chart (its text, ring and halo: what the cross-fade paints), in
 * device pixels from the chart figure's corner, grown by 2 for the edges' anti-aliasing.
 */
function tokenBoxes(card) {
  const fig = document.querySelector(card)?.querySelector('figure.chart')
  const o = fig?.getBoundingClientRect()
  const k = devicePixelRatio
  return [...(fig?.querySelectorAll('svg.chart-svg g.lbl') ?? [])].map((g) => {
    const r = g.getBoundingClientRect()
    return [Math.floor((r.left - o.left) * k) - 2, Math.floor((r.top - o.top) * k) - 2, Math.ceil((r.right - o.left) * k) + 2, Math.ceil((r.bottom - o.top) * k) + 2]
  })
}

/**
 * Two captures compared pixel by pixel over the whole chart: how many differ, inside the marks (device-pixel boxes,
 * where the cross-fade paints) and outside them, the largest channel difference, and the bounding box of those outside.
 */
function pxDiff(a, b, marks) {
  const x = decodePng(a)
  const y = decodePng(b)
  if (x.w !== y.w || x.h !== y.h)
    return {
      total: Infinity,
      text: `sizes ${x.w} × ${x.h} and ${y.w} × ${y.h}`,
    }
  let inside = 0
  let outside = 0
  let max = 0
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  for (let j = 0; j < x.h; j++)
    for (let i = 0; i < x.w; i++) {
      const p = x.px(i, j)
      const q = y.px(i, j)
      const d = Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2]))
      if (d === 0) continue
      max = Math.max(max, d)
      if (marks.some(([l, t, r, btm]) => i >= l && i <= r && j >= t && j <= btm)) {
        inside++
        continue
      }
      outside++
      box[0] = Math.min(box[0], i)
      box[1] = Math.min(box[1], j)
      box[2] = Math.max(box[2], i)
      box[3] = Math.max(box[3], j)
    }
  const where = outside ? `, within x ${box[0]}–${box[2]}, y ${box[1]}–${box[3]}` : ''
  return {
    total: inside + outside,
    text: `${inside + outside} device pixels differ (${inside} in the ${marks.length} tokens' boxes, ${outside} elsewhere${where}; by up to ${max})`,
  }
}

/** Two present yogas of the reference chart whose rings differ both ways: [from, to] keys, or null. */
async function fadePair(page) {
  return page.evaluate(async (name) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === name)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({
      input: file.input,
      settings: (await api.getSettings()).value.calc,
    })
    const ys = r.ok ? r.value.yogas.yogas.filter((y) => y.present && y.participants.length) : []
    for (const a of ys) for (const b of ys) if (a.participants.some((p) => !b.participants.includes(p)) && b.participants.some((p) => !a.participants.includes(p))) return [a.key, b.key]
    return null
  }, REF)
}

/** The engine's participants of a yoga on the reference chart, as the figure rings them (IN-yoga §2). */
async function engineRing(page, key) {
  return page.evaluate(
    async ([k, name]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === name)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({
        input: file.input,
        settings: (await api.getSettings()).value.calc,
      })
      const y = r.ok ? r.value.yogas.yogas.find((x) => x.key === k) : null
      return y ? y.participants.join(' ') : null
    },
    [key, REF],
  )
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)
  const option = (key) => page.locator(`${VIEW} section.yo-list .yo-opt[data-key="${key}"]`)

  await ctx.step(
    'Yoga Figures motion: a yoga change REVEALs the rings (opacity only; in over --dur-fast on --ease-enter, out over --dur-quick on --ease-exit; frame strip 0–100 %, the marks the new yoga’s from 0 %, the last frame the cold render’s, the whole chart), and lands in one frame under reduced motion; the chart still',
    async () => {
      if (!(await tabs.getByRole('tab', { name: new RegExp(REF) }).count()))
        await newChart(ctx, {
          name: REF,
          date: '23 aug 1987',
          time: '4:52 am',
          place: 'Chennai',
          tz: 'Asia/Kolkata',
        })
      await ctx.setWindow(1440, 900)
      await toYogas(ctx, REF)
      try {
        // the frame strip: two present yogas whose rings differ both ways, so a ring fades out and another in
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        const pair = await fadePair(page)
        ctx.check(pair !== null, `${ID} cross-fade: two present yogas whose rings differ both ways (${pair?.join(' → ')})`)
        const [a, b] = pair ?? ['sunapha', 'sunapha']
        await option(a).click()
        await settled(ctx, ID)
        const from = (await engineRing(page, a))?.split(' ').filter(Boolean) ?? []
        const to = (await engineRing(page, b))?.split(' ').filter(Boolean) ?? []
        // the marks each yoga of the reference chart shows, as the engine's refs say (IN-yoga §13.1), and as drawn: the lit,
        // dashed and dotted bhāvas, and each badge on the chart or listed in the caption
        const engine = Object.fromEntries((await engineYogas(ctx, REF)).map((y) => [y.key, marksOf(y)]))
        const marksNow = async (key) => {
          const m = await page.evaluate(readMarks)
          const w = engine[key]
          const drawn = { lit: m.lit, dash: m.dash, dot: m.dot, badges: [...m.badges, ...m.listed.filter((k) => w.badges.includes(k))].sort() }
          return { ok: JSON.stringify(drawn) === JSON.stringify(w), text: `lit ${drawn.lit.join(' ') || 'none'}, dashed ${drawn.dash.join(' ') || 'none'}, dotted ${drawn.dot.join(' ') || 'none'}, badges ${drawn.badges.join(' ') || 'none'}${JSON.stringify(drawn) === JSON.stringify(w) ? '' : ` (the engine's: ${w.lit.join(' ') || 'none'} / ${w.dash.join(' ') || 'none'} / ${w.dot.join(' ') || 'none'} / ${w.badges.join(' ') || 'none'})`}` }
        }
        const before = await page.evaluate(readNow, CARD)
        await option(b).click()
        const p = await page.evaluate(pauseAll, CARD)
        const ops = {}
        const held = {}
        for (const pc of [0, 25, 50, 75, 100]) {
          ops[pc] = await page.evaluate(seek, { card: CARD, pc })
          if (pc === 0 || pc === 100) held[pc] = await marksNow(b)
          await ctx.shot(`yoga-crossfade-${pc}`, page.locator(CHART))
        }
        // the marks switch at the change, as the dimming does (IN-yoga §11): the new yoga's in the strip's first frame
        ctx.check(held[0].ok && held[100].ok, `${ID} cross-fade ${a} → ${b}: the marks ${b}'s at 0 % (${held[0].text}) and at 100 % (${held[100].text})`)
        const lastPx = await page.locator(CHART).screenshot()
        const marks = await page.evaluate(tokenBoxes, CARD)
        const lastPaint = await page.evaluate(paintOf, CARD)
        const lastDom = await page.evaluate(finishAll, CARD)
        // the settled frame: the transitions finished, nothing else changed; held to the cold render by its DOM and paint
        // (IN-yoga §11: under GPU raster a later capture of the same frame differs by 1 level in scattered pixels)
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const endPaint = await page.evaluate(paintOf, CARD)
        const outgoing = from.filter((g) => !to.includes(g))
        const incoming = to.filter((g) => !from.includes(g))
        // REVEAL (INSTRUMENTS §1.6, R12): every animation a CSS transition of a ring's opacity; an incoming ring's on
        // --ease-enter over --dur-fast, an outgoing ring's on --ease-exit over --dur-quick
        const tk = p.tokens
        const by = Object.fromEntries(p.anims.filter((x) => x.ring).map((x) => [x.target, x]))
        const odd = p.anims.filter((x) => x.kind !== 'CSSTransition' || x.prop !== 'opacity' || !x.ring).map((x) => `${x.kind} ${x.prop} on ${x.target}`)
        const timed = (g, dur, ease) => by[g] && Math.abs(by[g].dur - dur) < 0.5 && sameEasing(by[g].easing, ease)
        const wrongTiming = [...incoming.filter((g) => !timed(g, tk.fast, tk.enter)), ...outgoing.filter((g) => !timed(g, tk.quick, tk.exit))].map((g) => `${g}: ${by[g] ? `${by[g].dur} ms ${by[g].easing}` : 'no transition'}`)
        // at 50 % of each ring's own duration its opacity is its easing's value there (out: 1 − it), to 0.02
        const midIn = bezier(tk.enter) ? easeAt(tk.enter, 0.5) : NaN
        const midOut = bezier(tk.exit) ? 1 - easeAt(tk.exit, 0.5) : NaN
        const offMid = [
          ...incoming.filter((g) => !(Math.abs(ops[50][g] - midIn) <= 0.02)).map((g) => `${g} in ${ops[50][g]?.toFixed(3)} (${midIn.toFixed(3)})`),
          ...outgoing.filter((g) => !(Math.abs(ops[50][g] - midOut) <= 0.02)).map((g) => `${g} out ${ops[50][g]?.toFixed(3)} (${midOut.toFixed(3)})`),
        ]
        const ends = outgoing.every((g) => ops[0][g] > 0.95 && ops[100][g] < 0.05) && incoming.every((g) => ops[0][g] < 0.05 && ops[100][g] > 0.95)
        ctx.check(
          p.anims.length > 0 && outgoing.length > 0 && incoming.length > 0 && odd.length === 0 && wrongTiming.length === 0 && offMid.length === 0 && ends,
          `${ID} cross-fade ${a} → ${b}: ${p.anims.length} transitions, every one a ring's opacity${odd.length ? ` (also ${odd.slice(0, 3).join('; ')})` : ''}; in over ${tk.fast} ms on ${tk.enter}, out over ${tk.quick} ms on ${tk.exit}${wrongTiming.length ? ` (off: ${wrongTiming.slice(0, 3).join('; ')})` : ''}; outgoing ${outgoing.join(' ')} ${outgoing.map((g) => `${ops[0][g]}→${ops[50][g]?.toFixed(3)}→${ops[100][g]}`).join(', ')}; incoming ${incoming.join(' ')} ${incoming.map((g) => `${ops[0][g]}→${ops[50][g]?.toFixed(3)}→${ops[100][g]}`).join(', ')}; at 50 % in ${midIn.toFixed(3)}, out ${midOut.toFixed(3)} by the easings${offMid.length ? ` (off: ${offMid.join('; ')})` : ''}`,
        )
        await settled(ctx, ID)
        const mid = await page.evaluate(readNow, CARD)
        // the cold render: the view switched away and back (shown again, no transition runs)
        await ctx.openTab('Overview')
        await ctx.openTab('Yogas')
        await page.locator(CHART).waitFor()
        await settled(ctx, ID)
        const cold = await page.evaluate(readNow, CARD)
        const coldDom = await page.evaluate((c) => document.querySelector(c)?.querySelector('figure.chart')?.outerHTML ?? null, CARD)
        const coldPaint = await page.evaluate(paintOf, CARD)
        const coldPx = await page.locator(CHART).screenshot()
        await ctx.shot('yoga-crossfade-cold', page.locator(CHART))
        ctx.check(
          mid.texts === before.texts && cold.animations.length === 0 && mid.ring === to.join(' '),
          `${ID} cross-fade: every chart text at its anchor through the change, the rings ${b}'s (${mid.ring}), no animation in the cold render (${cold.animations.length})`,
        )
        ctx.check(lastDom !== null && lastDom === coldDom, `${ID} cross-fade: the last frame's DOM is the cold render's${lastDom === coldDom ? '' : ` (${firstDifference(lastDom, coldDom)})`}`)
        // the cold render matched by each chart element's computed paint, exactly, and by its pixels over the whole chart
        // with no tolerance (INSTRUMENTS-PORT §4.7: the same DOM serialisation, then pixel equality); a difference is
        // reported with its count and where it lies, in the tokens' boxes (where the cross-fade paints) or elsewhere
        ctx.check(
          lastPaint.length > 0 && lastPaint === coldPaint && endPaint === coldPaint,
          `${ID} cross-fade: every chart element's computed paint (opacity, fill, stroke, their opacities, visibility) in the last frame and once settled is the cold render's (${lastPaint.split('|').length} elements${paintDiff(lastPaint, coldPaint, 'the last frame')}${paintDiff(endPaint, coldPaint, 'settled')})`,
        )
        const vsCold = pxDiff(lastPx, coldPx, marks)
        ctx.check(marks.length > 0 && vsCold.total === 0, `${ID} cross-fade: the last frame's pixels are the cold render's over the whole chart (${vsCold.text})`)

        // every change, under reduced motion and without: the chart still, the new yoga's rings; reduced, in one frame
        for (const motion of ['no-preference', 'reduce']) {
          await page.emulateMedia({ reducedMotion: motion })
          for (const key of ['gajakesari', 'sunapha', 'kemadruma']) {
            const was = await page.evaluate(readNow, CARD)
            await option(key).click()
            const next = await page.evaluate((c) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(c)))), CARD).then((c) => page.evaluate(readNow, c))
            await settled(ctx, ID)
            const after = await page.evaluate(readNow, CARD)
            const want = await engineRing(page, key)
            const oneFrame = motion === 'reduce' ? next.animations.length === 0 : true
            const now = await marksNow(key)
            ctx.check(
              next.texts === was.texts && after.texts === was.texts && next.ring === want && after.ring === want && oneFrame && after.animations.length === 0 && now.ok,
              `${ID} ${motion} → ${key}: ${next.ring ? `the rings ${next.ring}` : 'no rings'} (the engine's: ${want === null ? 'no such yoga' : want || 'none'}), the marks ${now.text}, every chart text at its anchor, ${next.animations.length} animations two frames after the click (${motion === 'reduce' ? 'none: one frame' : 'the cross-fade'}), ${after.animations.length} once settled`,
            )
          }
        }
      } finally {
        await page.emulateMedia({ reducedMotion: 'no-preference' })
      }
      await ctx.shot('yoga-motion-end', page.locator(CARD))
      await backOn(ctx, startedOn)
    },
  )
}
