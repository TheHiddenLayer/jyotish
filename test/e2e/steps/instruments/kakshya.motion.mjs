/**
 * T-MOTION of the Kakṣyā Field (S10; docs/spec/redesign/IN-kakshya.md §3; INSTRUMENTS-PORT §4.7), under Playwright's
 * clock, paused: Graha to Field and back at 1440, where Field holds in place (a MORPH, `--dur-morph`: the rings' radii
 * move along r, the angles stay). Each strip is shot at 0, 25, 50, 75 and 100 % and its last frame is held to the cold
 * render after a view switch away and back, in the DOM and in the pixels. Under reduced motion each change is one
 * discrete frame. The mode is switched by the card's segmented control, so no focus ring stands in the drawing the
 * strips compare.
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { atRest, fieldFacts, toAv } from './kakshya.mjs'

const ID = 'kakshya'
const MODE = `[data-inst="${ID}"] [role="radiogroup"][aria-label="Kakṣyā Field mode"]`

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')

  /** Runs the paused clock in 50 ms steps until the field's entry is audited (the kit's `settledOnClock`). */
  const settle = async (what) => {
    for (let ran = 0; ran <= 5000; ran += 50) {
      if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
      await page.clock.runFor(50)
    }
    ctx.check(false, `${ID}: ${what}: audited within 5 s of the clock`)
  }
  /** The mode by the card's segmented control. */
  const mode = (label) => async () => {
    await page.locator(MODE).locator('label', { hasText: label }).click()
  }
  /** The cold render: a view switch away and back (the mount shown again by its Activity, laid out cold). */
  const cold = async () => {
    await ctx.openTab('Overview')
    await ctx.openTab('Aṣṭakavarga')
  }

  await ctx.step('Kakṣyā Field motion: Graha to Field and back (MORPH) at 1440; reduced motion', async () => {
    await ctx.setWindow(1440, 900)
    await toAv(ctx, null)
    await atRest(ctx)
    await page.mouse.move(2, 2)
    const morph = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-morph')))
    ctx.check(morph > 0, `the motion token: MORPH ${morph} ms`)
    await page.clock.install()
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    try {
      await settle('at rest under the paused clock')
      for (const [label, to] of [
        ['morph-field', 'Field'],
        ['morph-graha', 'Graha'],
      ]) {
        await frameStrip(ctx, ID, label, mode(to), morph, cold)
        const f = await page.evaluate(fieldFacts)
        ctx.check(f.mode === to && !f.opened && f.rings.length === (to === 'Field' ? 7 : 1), `${ID} ${label}: ${f.mode} in place with ${f.rings.length} rings after the MORPH`)
      }
      // reduced motion: each change is one frame, the motion layer empty as it lands
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [label, to] of [
        ['reduced-field', 'Field'],
        ['reduced-graha', 'Graha'],
      ]) {
        await mode(to)()
        const nodes = await page.evaluate((k) => document.querySelector(`[data-inst="${k}"] svg.inst-svg [data-layer="motion"]`)?.childElementCount ?? 0, ID)
        const f = await page.evaluate(fieldFacts)
        ctx.check(nodes === 0 && f.mode === to, `${ID} ${label}: under reduced motion the change draws no in-between frame (${nodes} motion nodes; ${f.mode})`)
        await frameStrip(ctx, ID, label, async () => undefined, 0, cold)
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await settle('at rest at the end')
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.clock.resume()
    }
    await atRest(ctx)
    await tabs.getByRole('tab', { name: startedOn ?? '', exact: true }).click()
  })
}
