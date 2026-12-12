/**
 * T-MOTION of Yoga Figures, the rings phase (S13; docs/spec/redesign/IN-yoga.md §11; T1-09 Motion REVEAL): a yoga change
 * cross-fades the rings and the dimming over --dur-fast, every chart text standing at its anchor. Without reduced
 * motion the change between two present yogas whose rings differ both ways (each rings a graha the other does not) has
 * its CSS transitions paused as they start and stepped through their own timeline (the Web Animations API: each
 * transition's `currentTime` at 0, 25, 50, 75 and 100 % of its duration), a frame shot at each, the outgoing and
 * incoming rings half-way at 50 %; the last frame is the cold render's (the view switched away and back, which runs no
 * transition) in its DOM, in every element's computed paint and in its pixels where the cross-fade paints. Under
 * reduced motion no animation runs and the change lands in one frame.
 * Every change ends on the new yoga's rings.
 */
import { settled } from '../../lib/instruments.mjs'
import { decodePng } from '../../lib/varies.mjs'
import { REF, toYogas } from './yoga.mjs'
import { newChart } from './karaka.mjs'

const ID = 'yoga'
const VIEW = '.tab-panel:not([style*="none"]) .view-yogas'
const CARD = `${VIEW} [data-inst="${ID}"]`
const CHART = `${CARD} figure.chart`

/** In the page: the chart's texts by anchor, the figure's ring, the rings shown, and the animations running in the card. */
function readNow(card) {
  const el = document.querySelector(card)
  return {
    texts: [...(el?.querySelectorAll('svg.chart-svg text') ?? [])].map((t) => `${t.getAttribute('x')} ${t.getAttribute('y')} ${t.textContent}`).join('|'),
    ring: el?.querySelector('figure.chart')?.getAttribute('data-figure') ?? null,
    animations: document
      .getAnimations()
      .filter((a) => el?.contains(a.effect?.target ?? null))
      .map((a) => `${a.effect.target.tagName}.${a.effect.target.getAttribute('class') ?? ''} ${a.animationName ?? a.transitionProperty ?? ''}`),
  }
}

/** In the page: the card's CSS transitions paused where they stand; their count and longest duration (ms). */
function pauseAll(card) {
  const el = document.querySelector(card)
  const anims = document.getAnimations().filter((a) => el?.contains(a.effect?.target ?? null))
  for (const a of anims) a.pause()
  return { n: anims.length, props: [...new Set(anims.map((a) => a.transitionProperty ?? a.animationName ?? ''))].sort(), dur: Math.max(0, ...anims.map((a) => Number(a.effect.getComputedTiming().duration) || 0)) }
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
function marksOf(card) {
  const fig = document.querySelector(card)?.querySelector('figure.chart')
  const o = fig?.getBoundingClientRect()
  const k = devicePixelRatio
  return [...(fig?.querySelectorAll('svg.chart-svg g.lbl') ?? [])].map((g) => {
    const r = g.getBoundingClientRect()
    return [Math.floor((r.left - o.left) * k) - 2, Math.floor((r.top - o.top) * k) - 2, Math.ceil((r.right - o.left) * k) + 2, Math.ceil((r.bottom - o.top) * k) + 2]
  })
}

/**
 * Two captures compared pixel by pixel, inside the marks (device-pixel boxes) and outside them: how many differ in each,
 * the largest channel difference, and the bounding box of those outside.
 */
function pxDiff(a, b, marks) {
  const x = decodePng(a)
  const y = decodePng(b)
  if (x.w !== y.w || x.h !== y.h) return { inside: Infinity, text: `sizes ${x.w} × ${x.h} and ${y.w} × ${y.h}` }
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
  const where = outside ? `; ${outside} elsewhere, by up to ${max}, within x ${box[0]}–${box[2]}, y ${box[1]}–${box[3]}` : ''
  return { inside, text: `${inside} device pixels differ in the ${marks.length} tokens' boxes${where}` }
}

/** Two present yogas of the reference chart whose rings differ both ways: [from, to] keys, or null. */
async function fadePair(page) {
  return page.evaluate(async (name) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === name)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
    const ys = r.ok ? r.value.yogas.yogas.filter((y) => y.present && !y.participantsVary && y.participants.length) : []
    for (const a of ys)
      for (const b of ys)
        if (a.participants.some((p) => !b.participants.includes(p)) && b.participants.some((p) => !a.participants.includes(p))) return [a.key, b.key]
    return null
  }, REF)
}

/** The engine's participants of a yoga on the reference chart as the figure rings them (none where they vary). */
async function engineRing(page, key) {
  return page.evaluate(
    async ([k, name]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === name)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
      const y = r.ok ? r.value.yogas.yogas.find((x) => x.key === k) : null
      return y ? (y.participantsVary ? '' : y.participants.join(' ')) : null
    },
    [key, REF],
  )
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
  const option = (key) => page.locator(`${VIEW} section.yo-list .yo-opt[data-key="${key}"]`)

  await ctx.step('Yoga Figures motion: a yoga change cross-fades the rings over --dur-fast (frame strip 0–100 %, the last frame the cold render’s), and lands in one frame under reduced motion; the chart still', async () => {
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
      const before = await page.evaluate(readNow, CARD)
      await option(b).click()
      const p = await page.evaluate(pauseAll, CARD)
      const ops = {}
      for (const pc of [0, 25, 50, 75, 100]) {
        ops[pc] = await page.evaluate(seek, { card: CARD, pc })
        await ctx.shot(`yoga-crossfade-${pc}`, page.locator(CHART))
      }
      const lastPx = await page.locator(CHART).screenshot()
      const marks = await page.evaluate(marksOf, CARD)
      const lastPaint = await page.evaluate(paintOf, CARD)
      const lastDom = await page.evaluate(finishAll, CARD)
      // the settled frame: the transitions finished, nothing else changed (the same raster history as the strip)
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const endPaint = await page.evaluate(paintOf, CARD)
      const endPx = await page.locator(CHART).screenshot()
      const outgoing = from.filter((g) => !to.includes(g))
      const incoming = to.filter((g) => !from.includes(g))
      const half = (g) => ops[50][g] > 0.25 && ops[50][g] < 0.75
      ctx.check(
        p.n > 0 && p.props.includes('opacity') && Math.abs(p.dur - 120) < 60 && outgoing.length > 0 && incoming.length > 0 && outgoing.every((g) => ops[0][g] > 0.95 && half(g) && ops[100][g] < 0.05) && incoming.every((g) => ops[0][g] < 0.05 && half(g) && ops[100][g] > 0.95),
        `${ID} cross-fade ${a} → ${b}: ${p.n} transitions (${p.props.join(', ')}) over ${p.dur} ms; outgoing ${outgoing.join(' ')} ${outgoing.map((g) => `${ops[0][g]}→${ops[50][g]?.toFixed(2)}→${ops[100][g]}`).join(', ')}; incoming ${incoming.join(' ')} ${incoming.map((g) => `${ops[0][g]}→${ops[50][g]?.toFixed(2)}→${ops[100][g]}`).join(', ')}`,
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
      ctx.check(lastDom !== null && lastDom === coldDom, `${ID} cross-fade: the last frame's DOM is the cold render's`)
      // the cold render matched by each chart element's computed paint, exactly; and by its pixels where the cross-fade
      // paints (every graha's token: text, ring, halo). Two captures of one paint are not always equal pixel for pixel
      // elsewhere: the rev2 fix runs found 78 device pixels of the chart's outer frame, which no transition touches, at
      // blue 86 in one capture and 87 in another (the last frame against the cold capture in one run, against the settled
      // frame in the next), as the raster re-draws a tile in part or whole
      ctx.check(
        lastPaint.length > 0 && lastPaint === coldPaint && endPaint === coldPaint,
        `${ID} cross-fade: every chart element's computed paint (opacity, fill, stroke, their opacities, visibility) in the last frame and once settled is the cold render's (${lastPaint.split('|').length} elements)`,
      )
      const vsCold = pxDiff(lastPx, coldPx, marks)
      const vsEnd = pxDiff(lastPx, endPx, marks)
      ctx.check(
        marks.length > 0 && vsCold.inside === 0 && vsEnd.inside === 0,
        `${ID} cross-fade: the last frame's pixels are the cold render's and the settled frame's where the cross-fade paints (against the cold capture: ${vsCold.text}; against the settled frame: ${vsEnd.text})`,
      )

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
          ctx.check(
            next.texts === was.texts && after.texts === was.texts && next.ring === want && after.ring === want && oneFrame && after.animations.length === 0,
            `${ID} ${motion} → ${key}: the rings ${next.ring} (${want}), every chart text at its anchor, ${next.animations.length} animations two frames after the click (${motion === 'reduce' ? 'none: one frame' : 'the cross-fade'}), ${after.animations.length} once settled`,
          )
        }
      }
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
    }
    await ctx.shot('yoga-motion-end', page.locator(CARD))
    await tabs.getByRole('tab', { name: startedOn ?? '', exact: true }).click()
  })
}
