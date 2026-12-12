/**
 * T1-06 Sandhi Ladder motion (S12; IN-sandhi §6; INSTRUMENTS T1-06 Motion) under Playwright's fake clock: a window preset
 * change is SHIFT, an x rescale about t₀ over `--dur-shift` drawn on the motion layer, whose last frame is the cold
 * render; under reduced motion it lands in its end state in one frame. The probe is SCRUB (no tween): each key's stop is
 * the frame drawn.
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { CARD, ID, chartTab, closeCard, newChart, openSandhi, toChart } from './sandhi.mjs'

const NAME = 'E2E Sandhi motion Chennai 1987'

/** A duration token (`--dur-<name>`) in ms as the page computes it. */
async function durMs(ctx, name) {
  return ctx.page.evaluate((n) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(`--dur-${n}`).trim()
    return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : parseFloat(v) || 0
  }, name)
}

/** The motion layer's drawn children and whether the static layer is hidden behind it. */
async function layers(ctx) {
  return ctx.page.evaluate((card) => {
    const svg = document.querySelector(`${card} svg.inst-svg`)
    return { motion: svg.querySelector('[data-layer="motion"]')?.childElementCount ?? -1, staticHidden: svg.querySelector('[data-layer="static"]')?.getAttribute('visibility') === 'hidden' }
  }, CARD)
}

export async function run(ctx) {
  const page = ctx.page
  let startedOn = null
  await ctx.step('Sandhi Ladder motion: SHIFT on a window preset, then at once under reduced motion', async () => {
    // a targeted run has no dashas-clock step before this one: the fake clock is installed here (and the page reloaded
    // so the app's timers are created on it); in a full run it is already installed. The chart tab to come back to is
    // read after the reload (the tabs it restores are the app's).
    if (ctx.partial && !ctx.partial.includes('dashas-clock')) {
      await page.clock.install()
      await page.reload()
      await page.locator('.chart-header .chart-name').waitFor()
    }
    startedOn = await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { selected: true }).getAttribute('aria-label')
    await newChart(ctx, { name: NAME, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata', acc: '±15 min' })
    await ctx.setWindow(1440, 900)
    await openSandhi(ctx)
    const card = page.locator(CARD)
    const shift = await durMs(ctx, 'shift')
    ctx.check(shift > 0, `--dur-shift is ${shift} ms`)
    // the chart's notification goes before the clock stops (a paused clock never times it out)
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    // mid-tween: the motion layer draws the rescaled lanes over the hidden static layer; at its end it is empty
    await card.getByRole('button', { name: '±60 min', exact: true }).click()
    await page.clock.runFor(Math.round(shift / 2))
    const mid = await layers(ctx)
    await page.clock.runFor(Math.round(shift / 2) + 64)
    const end = await layers(ctx)
    ctx.check(mid.motion > 0 && mid.staticHidden && end.motion === 0 && !end.staticHidden, `SHIFT ±30 → ±60 min: half-way ${mid.motion} marks drawn on the motion layer over the hidden static layer; at its end the layer is empty (${end.motion}) and the drawing is the committed one`)
    // the strip of the narrowing back, its last frame against a remount (a view switch away and back)
    const cold = async () => {
      await ctx.openTab('Vargas')
      await ctx.openTab('Overview')
    }
    await frameStrip(ctx, ID, 'shift-60-to-30', () => card.getByRole('button', { name: '±30 min', exact: true }).click(), shift, cold)
    // reduced motion: the change lands in one frame, nothing drawn between
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const none = await durMs(ctx, 'shift')
    await card.getByRole('button', { name: '±15 min', exact: true }).click()
    const at = await layers(ctx)
    ctx.check(none === 0 && at.motion === 0 && !at.staticHidden, `reduced motion: --dur-shift is ${none} ms and ±30 → ±15 min lands at once (motion layer ${at.motion})`)
    await frameStrip(ctx, ID, 'shift-reduced-15-to-30', () => card.getByRole('button', { name: '±30 min', exact: true }).click(), 0, cold)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.resume()
    await closeCard(ctx)
  })
  await ctx.step('Sandhi Ladder motion: its chart tab is closed and the chart it began on shows again', async () => {
    if (await chartTab(ctx, NAME).count()) {
      await toChart(ctx, NAME)
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, NAME).waitFor({ state: 'detached' })
    }
    if (startedOn) await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: startedOn, exact: true }).click()
  })
}
