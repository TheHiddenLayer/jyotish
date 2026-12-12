/**
 * T1-04 Varga Strata motion (S9; IN-strata §6; INSTRUMENTS T1-04 Motion) under Playwright's fake clock: a set change
 * is a MORPH over `--dur-morph` drawn on the motion layer (the columns matched along their longest common subsequence,
 * the strip a partition at every frame), whose last frame is the cold render; under reduced motion it lands in its end
 * state in one frame. A hover and the focus row are state, drawn at once.
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { CARD, ID, VIEW, chartTab, newChart, pickScheme, toStrata } from './strata.mjs'

const NAME = 'E2E Strata motion Chennai 1987'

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
  return ctx.page.evaluate((card) => {
    const svg = document.querySelector(`${card} svg.inst-svg`)
    return { motion: svg?.querySelector('[data-layer="motion"]')?.childElementCount ?? -1, staticHidden: svg?.querySelector('[data-layer="static"]')?.getAttribute('visibility') === 'hidden' }
  }, `${VIEW} ${CARD}`)
}

export async function run(ctx) {
  const page = ctx.page
  let startedOn = null
  await ctx.step('Varga Strata motion: a set MORPH, then at once under reduced motion', async () => {
    // a targeted run has no dashas-clock step before this one: the fake clock is installed here (and the page reloaded
    // so the app's timers are created on it); in a full run it is already installed. The chart tab to come back to is
    // read after the reload (the tabs it restores are the app's).
    if (ctx.partial && !ctx.partial.includes('dashas-clock')) {
      await page.clock.install()
      await page.reload()
      await page.locator('.chart-header .chart-name').waitFor()
    }
    startedOn = await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { selected: true }).getAttribute('aria-label')
    await newChart(ctx, { name: NAME, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toStrata(ctx, null)
    const scheme = (short) => page.locator(`${VIEW} ${CARD}`).getByRole('radiogroup', { name: 'Varga set' }).getByRole('radio', { name: short, exact: true })
    const morph = await durMs(ctx, 'morph')
    ctx.check(morph > 0, `--dur-morph is ${morph} ms`)
    // the chart's notification goes before the clock stops (a paused clock never times it out)
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    // mid-tween: the motion layer draws the moving strata over the hidden static layer; at its end it is empty
    await scheme('Ṣaḍ').click()
    await page.clock.runFor(Math.round(morph / 2))
    const mid = await layers(ctx)
    await page.clock.runFor(Math.round(morph / 2) + 64)
    const end = await layers(ctx)
    const on = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Varga set"] label.on`).textContent()
    ctx.check(mid.motion > 0 && mid.staticHidden && end.motion === 0 && !end.staticHidden && on === 'Ṣaḍ', `MORPH Ṣoḍaśa → Ṣaḍ: half-way ${mid.motion} marks drawn on the motion layer over the hidden static layer; at its end the layer is empty (${end.motion}) and the set committed (${on})`)
    // the strip of the way back, its last frame against a remount (a view switch away and back)
    const cold = async () => {
      await ctx.openTab('Overview')
      await ctx.openTab('Vargas')
    }
    await frameStrip(ctx, ID, 'scheme-shad-to-shodasa', () => scheme('Ṣoḍaśa').click(), morph, cold)
    await frameStrip(ctx, ID, 'scheme-shodasa-to-dasa', () => scheme('Daśa').click(), morph, cold)
    // reduced motion: the change lands in one frame, nothing drawn between
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const none = await durMs(ctx, 'morph')
    await scheme('Sapta').click()
    const at = await layers(ctx)
    const now = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Varga set"] label.on`).textContent()
    ctx.check(none === 0 && at.motion === 0 && !at.staticHidden && now === 'Sapta', `reduced motion: --dur-morph is ${none} ms and Daśa → Sapta lands at once (motion layer ${at.motion}, set ${now})`)
    await frameStrip(ctx, ID, 'scheme-reduced-sapta-to-shodasa', () => scheme('Ṣoḍaśa').click(), 0, cold)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.resume()
    await pickScheme(ctx, 'Ṣoḍaśa')
  })
  await ctx.step('Varga Strata motion: its chart tab is closed and the chart it began on shows again', async () => {
    if (await chartTab(ctx, NAME).count()) {
      await chartTab(ctx, NAME).click()
      await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, NAME).waitFor({ state: 'detached' })
    }
    if (startedOn) await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: startedOn, exact: true }).click()
  })
}
