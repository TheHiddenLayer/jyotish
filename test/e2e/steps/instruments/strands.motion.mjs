/**
 * T1-03 Gocara Strands motion (S14; IN-strands §6; INSTRUMENTS T1-03 Motion) under Playwright's fake clock: a reference
 * change is a SHIFT over `--dur-shift`, the plot translating vertically along the wrap on the motion layer, whose last
 * frame is the cold render (Candra → Lagna by `R`; Lagna → Meṣa → Candra by the Ref control, the strip of each, so no
 * focus ring stands in the drawing's frames), the Ref control marking the target from the SHIFT's start; a second `R`
 * half-way retargets the SHIFT from where the plot stands (review 1 of the green-up); under reduced motion `R` cycles
 * in one frame each. The tab's instant is pinned to 2032-06-15 12:00 first, so the clock's runs move no line.
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { chartTab, newChart } from './strata.mjs'
import { CARD, ID, VIEW, pickView } from './strands.mjs'
import { backOn, startTab } from './sandhi.mjs'

const NAME = 'E2E Strands motion Chennai 1987'
const SVG = `${VIEW} ${CARD} svg.inst-svg`

/** A duration token (`--dur-<name>`) in ms as the card computes it. */
async function durMs(ctx, name) {
  return ctx.page.evaluate(
    ([card, n]) => {
      const el = document.querySelector(card) ?? document.documentElement
      const v = getComputedStyle(el).getPropertyValue(`--dur-${n}`).trim()
      return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : parseFloat(v) || 0
    },
    [`${VIEW} ${CARD}`, name],
  )
}

/** The motion layer's drawn children and whether the static layer is hidden behind it. */
async function layers(ctx) {
  return ctx.page.evaluate((svg) => {
    const s = document.querySelector(svg)
    return { motion: s?.querySelector('[data-layer="motion"]')?.childElementCount ?? -1, staticHidden: s?.querySelector('[data-layer="static"]')?.getAttribute('visibility') === 'hidden' }
  }, SVG)
}

/**
 * A SHIFT frame drawn whole (review 3): each BAV chip on the motion layer holds its digits, each leader ends at its
 * letter or numeral, the gutter's signs move with their bands; the instant and now lines stand through it (review 4,
 * IN-strands §6), each date shown over its own line on the motion layer, the hover preview's waiting with its line; in
 * the ghost margins (the 15° of the plot's 390° beyond each seam) ghosts alone, as at rest (review 1 of wave 3: full-ink
 * copies there and no ghosts), the standing marks aside (the year rules, the instant and now lines and their chips) and
 * a node's hairlines 1 px past its centre. Runs in the page.
 */
function wholeFrame(svg) {
  const s = document.querySelector(svg)
  const m = s?.querySelector('[data-layer="motion"]')
  if (!m) return null
  const texts = [...m.querySelectorAll('text')].map((t) => ({ cls: t.getAttribute('class') ?? '', b: t.getBBox() }))
  const chips = [...m.querySelectorAll('rect.st-chip')].map((c) => c.getBBox())
  const bare = chips.filter((r) => !texts.some((t) => /\bst-chipt\b/.test(t.cls) && t.b.x >= r.x - 0.5 && t.b.x + t.b.width <= r.x + r.width + 0.5 && t.b.y >= r.y - 1 && t.b.y + t.b.height <= r.y + r.height + 1))
  const leads = [...m.querySelectorAll('path.inst-leader')].map((l) => l.getBBox())
  const lone = leads.filter((l) => !texts.some((t) => /\bst-(stt|ctt|sl)\b/.test(t.cls) && l.x >= t.b.x - 4 && l.x <= t.b.x + t.b.width + 4 && (Math.abs(t.b.y + t.b.height - l.y) < 5 || Math.abs(t.b.y - (l.y + l.height)) < 5)))
  const shown = (t) => t.getAttribute('visibility') !== 'hidden'
  const dates = [...s.querySelectorAll('[data-layer="text"] text')].filter(shown).map((t) => /\bst-(inst|now|pv)-t\b/.exec(t.getAttribute('class') ?? '')?.[1]).filter((k) => k !== undefined)
  const plot = s.querySelector('[data-hit="plot"]')?.getBBox()
  const margin = plot ? (plot.height * 15) / 390 : 0
  const margins = plot
    ? [
        [plot.y, plot.y + margin],
        [plot.y + plot.height - margin, plot.y + plot.height],
      ]
    : []
  let ghosts = 0
  const full = []
  for (const e of m.querySelectorAll('path, rect, line, circle')) {
    const cls = e.getAttribute('class') ?? ''
    if (/\bst-(yr|inst|now|ko)\b/.test(cls)) continue
    const b = e.getBBox()
    const tol = /\bst-nd\b/.test(cls) && !/\bst-gh\b/.test(cls) ? 1.01 : 0.01
    if (!margins.some(([a, c]) => b.y + b.height > a + tol && b.y < c - tol)) continue
    if (/\bst-gh\b/.test(cls)) ghosts++
    else full.push(`${e.tagName}.${cls}`)
  }
  return {
    margin: margins.length > 0,
    ghosts,
    full,
    chips: chips.length,
    bare: bare.length,
    leaders: leads.length,
    lone: lone.length,
    signs: m.querySelectorAll('text.st-gs').length,
    dates: dates.join(' '),
    // a date shown without its line: the preview's (it waits for the commit), or an instant or now line not drawn
    lineless: dates.filter((k) => k === 'pv' || !m.querySelector(`line.st-${k}`)).length,
    instLines: m.querySelectorAll('line.st-inst').length,
  }
}

/** The reference the card's control shows. */
const refNow = (ctx) => ctx.page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"] label.on`).textContent()

/** The reference chosen by the card's Ref control. */
const pickRef = (ctx, name) => ctx.page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Reference"]`).getByRole('radio', { name, exact: true }).click()

/** Waits on the clock until the card is audited with nothing pending. */
async function settledOnClock(ctx) {
  for (let ran = 0; ran <= 8000; ran += 50) {
    const ok = await ctx.page.evaluate(([k, c]) => window.__verify?.instruments?.[k]?.pending === false && !document.querySelector(`${c} [data-pending]`), [ID, `${VIEW} ${CARD}`])
    if (ok) return
    await ctx.page.clock.runFor(50)
  }
  ctx.check(false, `${ID}: settled within 8 s of the clock`)
}

export async function run(ctx) {
  const page = ctx.page
  let startedOn = null
  await ctx.step('Gocara Strands motion: the reference SHIFT, then at once under reduced motion', async () => {
    if (ctx.partial && !ctx.partial.includes('dashas-clock')) {
      await page.clock.install()
      await page.reload()
      await page.locator('.chart-header .chart-name').waitFor()
    }
    startedOn = await startTab(ctx)
    await newChart(ctx, { name: NAME, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await ctx.openTab('Transits')
    await pickView(ctx, 'Strands')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await settledOnClock(ctx)
    // the tab's instant pinned to a date whose window holds no `now` (the clock's own date): at the instant `now` each run
    // of the paused clock moved the instant line, so a strip's last frame and its cold render a few clock ms later
    // differed by its x (review 1 of wave 5); a now line in the window would move alike, so none stands there
    const at = page.locator(`${VIEW} .tr-at input`)
    await at.fill('2032-06-15 12:00')
    await at.press('Enter')
    await settledOnClock(ctx)
    const pinned = await page.evaluate((svg) => ({ inst: document.querySelectorAll(`${svg} line.st-inst`).length, now: document.querySelectorAll(`${svg} line.st-now`).length }), SVG)
    ctx.check(pinned.inst > 0 && pinned.now === 0, `the instant pinned at 2032-06-15 12:00: its line drawn (${pinned.inst} pieces), no now line in the window (${pinned.now})`)
    const shift = await durMs(ctx, 'shift')
    ctx.check(shift > 0, `--dur-shift is ${shift} ms`)
    const plot = page.locator(`${SVG} [data-hit="plot"]`)
    await plot.focus()
    // mid-tween: the moving marks on the motion layer over the hidden static layer; at its end the layer is empty
    const from = await refNow(ctx)
    await page.keyboard.press('r')
    await page.clock.runFor(Math.round(shift / 2))
    const mid = await layers(ctx)
    const whole = await page.evaluate(wholeFrame, SVG)
    // the Ref control marks the reference asked for from the SHIFT's start (review 4: it kept the old one to the commit,
    // its thumb's shadow over the drawing's top rows in the frame at p = 1, 2836 px by up to 9)
    const asked = await refNow(ctx)
    await page.clock.runFor(Math.round(shift / 2) + 64)
    await settledOnClock(ctx)
    const end = await layers(ctx)
    const to = await refNow(ctx)
    ctx.check(
      mid.motion > 0 && mid.staticHidden && end.motion === 0 && !end.staticHidden && from === 'Candra' && to === 'Lagna' && asked === 'Lagna',
      `SHIFT ${from} → ${to}: half-way ${mid.motion} marks on the motion layer over the hidden static layer, the Ref control already on ${asked}; at its end the layer is empty (${end.motion})`,
    )
    ctx.check(
      !!whole && whole.chips > 0 && whole.bare === 0 && whole.lone === 0 && whole.signs > 0 && /\binst\b/.test(whole.dates) && whole.instLines === 1 && whole.lineless === 0,
      `the half-way frame is drawn whole: ${whole?.chips} BAV chips, ${whole?.bare} without their digits; ${whole?.leaders} leaders, ${whole?.lone} without their text; ${whole?.signs} gutter signs moving with their bands; the instant line standing (${whole?.instLines}) with the dates shown (${whole?.dates}), ${whole?.lineless} of them without their line`,
    )
    ctx.check(
      !!whole && whole.margin && whole.ghosts > 0 && whole.full.length === 0,
      `the half-way frame's ghost margins hold ghosts alone, as at rest (IN-strands §6): ${whole?.ghosts} ghost marks, ${whole?.full.length} others${whole?.full.length ? ` (${whole.full.slice(0, 4).join('; ')})` : ''}`,
    )
    // the strips: each last frame against a cold render (a view switch away and back)
    // the cold render: a view switch away and back, the pointer then off the view tab it clicked (its tooltip)
    const cold = async () => {
      await ctx.openTab('Overview')
      await ctx.openTab('Transits')
      await page.mouse.move(2, 2)
    }
    await frameStrip(ctx, ID, 'shift-lagna-to-mesa', () => pickRef(ctx, 'Meṣa'), shift, cold)
    await settledOnClock(ctx)
    await frameStrip(ctx, ID, 'shift-mesa-to-candra', () => pickRef(ctx, 'Candra'), shift, cold)
    await settledOnClock(ctx)
    ctx.check((await refNow(ctx)) === 'Candra', `the Ref control moves Lagna → Meṣa → Candra (${await refNow(ctx)})`)
    // review 1 (IN-strands §6): a second R half-way through a SHIFT retargets it from where the plot stands: a frame
    // after it the gutter's signs stand near their half-way places (no jump back to the start), and its last frame is
    // the cold render. From Lagna (Karka here, beside Candra) R goes to Meṣa, some 100° away, so the half-way places
    // stand well clear of the start; the second R goes on to Candra. Each sign's place is its box's top on screen (the
    // shift's transform with it); a sign drawn twice in one reading is left out of that reading. The plot is blurred
    // after the keys, so no focus ring stands in the frames the cold render is compared with
    await pickRef(ctx, 'Lagna')
    await page.clock.runFor(shift + 64)
    await settledOnClock(ctx)
    const signsAt = (layer) =>
      page.evaluate(
        ([svg, l]) => {
          const own = (t) => [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.nodeValue).join('')
          const all = [...document.querySelectorAll(`${svg} [data-layer="${l}"] text.st-gs`)].filter((t) => t.getAttribute('visibility') !== 'hidden').map((t) => [own(t), t.getBoundingClientRect().y])
          return Object.fromEntries(all.filter(([k]) => all.filter(([j]) => j === k).length === 1))
        },
        [SVG, layer],
      )
    const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN
    let chain = null
    await plot.focus()
    const start = await signsAt('text')
    await frameStrip(
      ctx,
      ID,
      'shift-chained-r',
      async () => {
        await page.keyboard.press('r')
        await page.clock.runFor(Math.round(shift / 2))
        const half = await signsAt('motion')
        await page.keyboard.press('r')
        await page.clock.runFor(16)
        const next = await signsAt('motion')
        await page.evaluate(() => document.activeElement?.blur?.())
        const keys = Object.keys(half).filter((k) => k in next && k in start)
        chain = { n: keys.length, step: median(keys.map((k) => Math.abs(next[k] - half[k]))), back: median(keys.map((k) => Math.abs(next[k] - start[k]))) }
      },
      // the retargeted SHIFT runs a whole --dur-shift from the second R, 16 ms of it run above: the strip's 100 % is its
      // end. With the whole duration the strip ran 16 ms past it, and the commit fell before the search for the frame
      // at p = 1 whenever a frame stood at the end itself (the clock's phase, moved by settledOnClock's 50 ms steps)
      shift - 16,
      cold,
    )
    await settledOnClock(ctx)
    const chained = await refNow(ctx)
    ctx.check(
      !!chain && chain.n > 0 && chain.step < chain.back / 4 && chained === 'Candra',
      `a second R half-way through Lagna → Meṣa retargets from where the plot stands: a frame after it the gutter's signs moved ${chain?.step.toFixed(1)} px from their half-way places, ${chain?.back.toFixed(1)} px from the start (medians of ${chain?.n}); it lands on ${chained}`,
    )
    // reduced motion: each change lands in one frame, nothing drawn between; R cycles Candra → Lagna → Meṣa → Candra
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const none = await durMs(ctx, 'shift')
    await plot.focus()
    const cycle = []
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('r')
      const at = await layers(ctx)
      cycle.push(`${await refNow(ctx)}${at.motion === 0 && !at.staticHidden ? '' : ' (drawn between)'}`)
    }
    ctx.check(none === 0 && cycle.join(' → ') === 'Lagna → Meṣa → Candra', `reduced motion: --dur-shift is ${none} ms and R cycles Candra → ${cycle.join(' → ')}, each at once`)
    await frameStrip(ctx, ID, 'shift-reduced-candra-to-lagna', () => pickRef(ctx, 'Lagna'), 0, cold)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.resume()
  })
  await ctx.step('Gocara Strands motion: its chart tab is closed and the chart it began on shows again', async () => {
    if (await chartTab(ctx, NAME).count()) {
      await chartTab(ctx, NAME).click()
      await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, NAME).waitFor({ state: 'detached' })
    }
    await backOn(ctx, startedOn)
  })
}
