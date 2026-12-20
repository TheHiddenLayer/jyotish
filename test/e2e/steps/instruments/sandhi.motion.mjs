/**
 * T1-06 Sandhi Ladder motion (S12; IN-sandhi §6; INSTRUMENTS T1-06 Motion) under Playwright's fake clock: a window preset
 * change is SHIFT, an x rescale about t₀ over `--dur-shift` drawn on the motion layer, whose last frame is the cold
 * render; under reduced motion it lands in its end state in one frame. The probe is SCRUB (no tween): each key's stop is
 * the frame drawn.
 */
import { coldMount, frameStrip } from '../../lib/instruments.mjs'
import { CARD, ID, backOn, chartTab, closeCard, layersLanded, newChart, openSandhi, startTab, toChart } from './sandhi.mjs'

const NAME = 'E2E Sandhi motion Chennai 1987'

/** A duration token (`--dur-<name>`) in ms as the page computes it. */
async function durMs(ctx, name) {
  return ctx.page.evaluate((n) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(`--dur-${n}`).trim()
    return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : parseFloat(v) || 0
  }, name)
}

/**
 * The texts SHIFT keeps drawn (IN-sandhi §6a): the bar cells' words, the key line and the bar key's words, each in the
 * DOM and not hidden; and whether a plot text (a tick label) is hidden meanwhile: `plotHidden` is null where no tick
 * label is drawn at all, and `held` names the card's pending series, so a layer in flight reads as itself and never as
 * a plot left shown (S12 review 1 of wave 4, item 10). A cell's words are its key (`D3`, at
 * 600) and any suffix (`1`, `<2U`, at 400), two texts of class `sl-cell-t` (layout's bar): `cells` counts the shown
 * keys, `cellsHidden` every cell text hidden (run S12-green-w3-r1 counted 19 shown, the 16 keys and 3 suffixes, where
 * this read every `sl-cell-t` as a cell). The bar key's words are read by their `data-key` (layout `barkey-i`), all
 * three in their order (S12 review 1 of wave 3: a match on two of the words left `holds` unread). `moving` is the
 * motion layer's drawn children, so a capture taken with no SHIFT running reads as such.
 */
function standingTexts(card) {
  const svg = document.querySelector(`${card} svg.inst-svg`)
  const texts = [...svg.querySelectorAll('[data-layer="text"] text')]
  const shown = (t) => t.getAttribute('visibility') !== 'hidden'
  const tick = texts.find((t) => t.classList.contains('inst-tick-t'))
  return {
    cells: texts.filter((t) => t.classList.contains('sl-cell-t') && /^D\d{1,2}$/.test(t.textContent ?? '') && shown(t)).length,
    cellsHidden: texts.filter((t) => t.classList.contains('sl-cell-t') && !shown(t)).length,
    keyLine: texts.some((t) => t.classList.contains('sl-kl') && shown(t)),
    barKey: texts
      .filter((t) => t.hasAttribute('data-key') && shown(t))
      .sort((a, b) => Number(a.dataset.key) - Number(b.dataset.key))
      .map((t) => t.textContent)
      .join(' | '),
    plotHidden: tick ? !shown(tick) : null,
    held: [...document.querySelectorAll(`${card} [data-pending]`)].map((p) => p.getAttribute('data-pending')),
    moving: svg.querySelector('[data-layer="motion"]')?.childElementCount ?? 0,
  }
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
    startedOn = await startTab(ctx)
    // the chart is made on the real clock, before a targeted run installs the fake one: a reload under the fake clock
    // once restored a tab set naming a chart an earlier step had closed, and the intake then waited on `Creating…`
    // past newChart's 20 s (IN-sandhi §11). The kit reads the page's clock at each call (kit/motion PAGE_CLOCK), so the
    // clock installed after the app's start drives SHIFT's frames, as in the Kakṣyā and Kāraka motion steps.
    await newChart(ctx, { name: NAME, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata', acc: '±15 min' })
    await ctx.setWindow(1440, 900)
    await openSandhi(ctx)
    const card = page.locator(CARD)
    const shift = await durMs(ctx, 'shift')
    ctx.check(shift > 0, `--dur-shift is ${shift} ms`)
    // the Window control is a radiogroup (IN-sandhi §5): a preset is a radio
    const preset = (w) => card.getByRole('radio', { name: `±${w} min`, exact: true })
    // The SHIFT read below runs between two windows whose lists have landed. The chart's prefetch (§3) does not ask
    // them here: since SCOPE C101 the prefetcher waits for a request the user caused to start host B, and the Sandhi
    // Ladder's own requests run on host A, so a chart with no such view open never prefetches (S12 review 1 of wave 4,
    // item 10: the ±60 lists were in flight at the SHIFT and no tick label stood to hide). The user's own way to the
    // same state: ±60 once, its lists landed, and back, on the real clock.
    await preset(60).click()
    await layersLanded(ctx)
    await preset(30).click()
    await layersLanded(ctx)
    await page.waitForFunction((c) => document.querySelector(`${c} svg.inst-svg [data-layer="motion"]`)?.childElementCount === 0, CARD)
    // the chart's notification goes before the clock stops (a paused clock never times it out)
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    // a targeted run has no dashas-clock step before this one: the fake clock is installed here; in a full run it is
    // already installed
    if (ctx.partial && !ctx.partial.includes('dashas-clock')) await page.clock.install()
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    // mid-tween: the motion layer draws the rescaled lanes over the hidden static layer; at its end it is empty. At
    // 25, 50 and 75 % the bar's words, the key line and the bar key stand; only the plot's texts are hidden (§6a). Read
    // on this first SHIFT, both windows' lists landed above: the strip's remount below empties the cache, and a SHIFT
    // into a window whose lists are in flight draws no tick label to hide (run S12-w3-fix1-r1 read `plotHidden: false`
    // there, after the remount)
    await preset(60).click()
    const standing = []
    let mid = null
    for (let i = 0; i < 3; i++) {
      await page.clock.runFor(Math.round(shift / 4))
      standing.push(await page.evaluate(standingTexts, CARD))
      if (i === 1) mid = await layers(ctx)
    }
    await page.clock.runFor(Math.round(shift / 4) + 64)
    const end = await layers(ctx)
    ctx.check(mid.motion > 0 && mid.staticHidden && end.motion === 0 && !end.staticHidden, `SHIFT ±30 → ±60 min: half-way ${mid.motion} marks drawn on the motion layer over the hidden static layer; at its end the layer is empty (${end.motion}) and the drawing is the committed one`)
    ctx.check(
      standing.every((x) => x.moving > 0 && x.cells === 16 && x.cellsHidden === 0 && x.keyLine && x.barKey === 'holds | changes within ±U | lasts under 2U' && x.held.length === 0 && x.plotHidden === true),
      `SHIFT ±30 → ±60 min: at 25, 50 and 75 % (the motion layer drawn) the 16 bar cells' words, the key line and the bar key's three words (holds, changes within ±U, lasts under 2U) stand while the plot's texts are hidden, no series in flight (${JSON.stringify(standing)})`,
    )
    // the strip of the narrowing back, its last frame against a remount: the card's Collapse and Expand (the kit's
    // coldMount), which mounts the body afresh, the cache emptied; a view switch away and back shows the drawing an
    // <Activity> kept, no remount (S12 review 1 of wave 3, C59). The new mount is audited on the paused clock.
    const cold = async () => {
      await coldMount(ctx, ID)
      for (let ran = 0; ran <= 5000; ran += 50) {
        if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
        await page.clock.runFor(50)
      }
      ctx.check(false, `${ID}: the remount is audited within 5 s of the clock`)
    }
    await frameStrip(ctx, ID, 'shift-60-to-30', () => preset(30).click(), shift, cold)
    // reduced motion: the change lands in one frame, nothing drawn between
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const none = await durMs(ctx, 'shift')
    await preset(15).click()
    const at = await layers(ctx)
    ctx.check(none === 0 && at.motion === 0 && !at.staticHidden, `reduced motion: --dur-shift is ${none} ms and ±30 → ±15 min lands at once (motion layer ${at.motion})`)
    await frameStrip(ctx, ID, 'shift-reduced-15-to-30', () => preset(30).click(), 0, cold)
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
    await backOn(ctx, startedOn)
  })
}
