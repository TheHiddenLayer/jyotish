/**
 * T1-10 Sūryāntara Dial motion (S16; IN-suryantara §6; INSTRUMENTS T1-10 Motion) under Playwright's fake clock: the dial
 * has no MORPH and no ambient motion. Birth ⇄ Transit and every instant change are a SCRUB: the next frame is the
 * scene at the new instant, drawn at once, with nothing on the motion layer and the static layer shown; a hover and the
 * focus graha are state, drawn at once. Under reduced motion nothing changes (nothing tweens). The last frame of Birth →
 * Transit, of a day's step and of Transit → Birth (and of Transit → Birth under reduced motion) is the cold render of a
 * new mount (`frameStrip` over a zero duration, its `cold` the kit's `coldMount`).
 */
import { coldMount, frameStrip } from '../../lib/instruments.mjs'
import { CARD, ID, SVG, VIEW, pickSegment } from './suryantara.mjs'
import { chartTab, newChart } from './strata.mjs'
import { backOn, startTab } from './sandhi.mjs'

const NAME = 'E2E Gati motion Chennai 1987'

/** The motion layer's drawn children and whether the static layer is hidden behind it. */
async function layers(ctx) {
  return ctx.page.evaluate((s) => {
    const svg = document.querySelector(s)
    return { motion: svg?.querySelector('[data-layer="motion"]')?.childElementCount ?? -1, staticHidden: svg?.querySelector('[data-layer="static"]')?.getAttribute('visibility') === 'hidden' }
  }, SVG)
}

/** The dial's mode caption (its instant) and the dots' e, as drawn. */
async function drawn(ctx) {
  return ctx.page.evaluate((s) => {
    const svg = document.querySelector(s)
    const own = (t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
    const mode = svg?.querySelector('text[data-cap="cap-mode"]')
    return { mode: mode ? own(mode) : null, dots: [...(svg?.querySelectorAll('circle.sy-dot') ?? [])].map((d) => `${d.getAttribute('data-graha')}:${d.getAttribute('data-e')}`).join(' ') }
  }, SVG)
}

/** Runs the fake clock in 50 ms steps until the dial is audited and no series is pending (at most 10 s). */
async function landed(ctx) {
  for (let ran = 0; ran <= 10_000; ran += 50) {
    const ok = await ctx.page.evaluate(([k, c]) => window.__verify?.instruments?.[k]?.pending === false && !document.querySelector(`${c} [data-pending]`), [ID, `${VIEW} ${CARD}`])
    if (ok) return true
    await ctx.page.clock.runFor(50)
  }
  return false
}

/** The dial's mode by its control. */
const modeRadio = (ctx, label) => ctx.page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"]`).getByRole('radio', { name: label, exact: true })

/**
 * The dial's mode picked by its control, then the pointer parked off the card: a pointer left where the click put it
 * stands over whatever a capture's scroll brings under it, and its hover is the tab's shared state, not the scene.
 */
async function pickMode(ctx, label) {
  await modeRadio(ctx, label).check()
  await ctx.page.mouse.move(1, 1)
}

export async function run(ctx) {
  const page = ctx.page
  let startedOn = null
  await ctx.step('Sūryāntara Dial motion: Birth ⇄ Transit and a day’s step are SCRUBs, drawn at once, also under reduced motion', async () => {
    if (ctx.partial && !ctx.partial.includes('dashas-clock')) {
      await page.clock.install()
      await page.reload()
      await page.locator('.chart-header .chart-name').waitFor()
    }
    startedOn = await startTab(ctx)
    await newChart(ctx, { name: NAME, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await ctx.toWorkspace()
    await ctx.tab('Strength').click()
    // the segment control first (a pick before it renders is lost)
    await page.getByRole('radiogroup', { name: 'Strength view' }).waitFor()
    await page.waitForFunction(pickSegment, 'Gati')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    ctx.check(await landed(ctx), 'the dial lands on Birth under the paused clock')
    const birth = await drawn(ctx)
    // Birth → Transit: the next frame shows the time bar's instant; nothing on the motion layer
    await pickMode(ctx, 'Transit')
    await page.clock.runFor(32)
    const mid = await layers(ctx)
    const ok = await landed(ctx)
    const transit = await drawn(ctx)
    const end = await layers(ctx)
    ctx.check(ok && mid.motion === 0 && !mid.staticHidden && end.motion === 0 && /^Transit · /.test(transit.mode ?? '') && transit.dots !== birth.dots, `Birth → Transit is a SCRUB: no frame on the motion layer (${mid.motion}, ${end.motion}), the static layer shown; the dial at the instant (“${transit.mode}”)`)
    // → a day: one SCRUB, no tween
    await page.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus()
    await page.keyboard.press('ArrowRight')
    await page.clock.runFor(16)
    const step = await layers(ctx)
    await landed(ctx)
    const next = await drawn(ctx)
    ctx.check(step.motion === 0 && !step.staticHidden && next.mode !== transit.mode, `→ a day is a SCRUB (motion layer ${step.motion}): “${transit.mode}” → “${next.mode}”`)
    await page.keyboard.press('n')
    await landed(ctx)
    // The cold render: a new mount of the card (`coldMount`: Collapse, the cache emptied, Expand; IK.md §16), which
    // draws the state the strip ends in (the mode, the instant and the reference are the tab's), run on the clock until
    // the entry is audited with no series pending (30 s of real time at most: every series is asked afresh), then held
    // to be a new mount: a first paint newer than the last frame's, registered as a mount's. A view switch away and back
    // only shows the same mount again in its <Activity>, so a defect the commit leaves would be held to itself (review 2
    // of wave 3).
    const cold = async () => {
      const entry = () =>
        page.evaluate(([k, c]) => {
          const e = window.__verify?.instruments?.[k]
          return e ? { seq: e.firstPaintSeq ?? 0, from: e.firstPaintFrom ?? null, done: e.pending === false && !document.querySelector(`${c} [data-pending]`) } : null
        }, [ID, `${VIEW} ${CARD}`])
      const before = (await entry())?.seq ?? 0
      await coldMount(ctx, ID)
      const t0 = Date.now()
      let e = await entry()
      while (!e?.done && Date.now() - t0 < 30_000) {
        await page.clock.runFor(50)
        e = await entry()
      }
      ctx.check(!!e?.done, `${ID}: the cold mount is audited with no series pending within 30 s`)
      ctx.check(!!e && e.seq > before && e.from === 'mount', `${ID}: the cold render is a new mount (first paint ${e?.seq ?? 'none'} after ${before}, ${e?.from ?? 'no entry'})`)
    }
    await frameStrip(ctx, ID, 'transit-to-birth', () => pickMode(ctx, 'Birth'), 0, cold)
    // Birth → Transit and → a day, each strip's last frame the cold render (their series cached by the changes above)
    await frameStrip(ctx, ID, 'birth-to-transit', () => pickMode(ctx, 'Transit'), 0, cold)
    const target = page.locator(`${SVG} rect.inst-hit[tabindex="0"]`)
    await frameStrip(
      ctx,
      ID,
      'transit-day-step',
      async () => {
        await target.focus()
        await page.keyboard.press('ArrowRight')
        // the key's focus ring is keyboard state, not the scene; the cold render (a view switch) holds no focus. A blur in
        // flight stays a blur: the dial takes focus back only when its own commit took the focused element (§9 delta 67)
        await page.evaluate(() => document.activeElement?.blur?.())
      },
      0,
      cold,
    )
    await target.focus()
    await page.keyboard.press('n')
    await landed(ctx)
    await pickMode(ctx, 'Birth')
    await landed(ctx)
    // reduced motion: the same, at once
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await pickMode(ctx, 'Transit')
    await page.clock.runFor(16)
    const rm = await layers(ctx)
    await landed(ctx)
    const rmT = await drawn(ctx)
    ctx.check(rm.motion === 0 && !rm.staticHidden && /^Transit · /.test(rmT.mode ?? ''), `reduced motion: Birth → Transit lands at once (motion layer ${rm.motion}; “${rmT.mode}”)`)
    await frameStrip(ctx, ID, 'reduced-transit-to-birth', () => pickMode(ctx, 'Birth'), 0, cold)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.resume()
  })
  await ctx.step('Sūryāntara Dial motion: its chart tab is closed and the chart it began on shows again', async () => {
    if (await chartTab(ctx, NAME).count()) {
      await chartTab(ctx, NAME).click()
      await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, NAME).waitFor({ state: 'detached' })
    }
    await backOn(ctx, startedOn)
  })
}
