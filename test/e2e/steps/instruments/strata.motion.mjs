/**
 * T1-04 Varga Strata motion (S9; IN-strata §6; INSTRUMENTS T1-04 Motion) under Playwright's fake clock: a set change
 * is a MORPH over `--dur-morph` drawn on the motion layer (the columns matched along their longest common subsequence,
 * the strip a partition at every frame), whose last frame is the cold render; under reduced motion it lands in its end
 * state in one frame. A hover and the focus row are state, drawn at once. During a MORPH the set control shows the set
 * it is going to, and a click back on the set being left is a new choice: the card, the table and the tab's record land
 * on it (IN-strata §6).
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { CARD, CARD_SET, ID, VIEW, chartTab, newChart, pickScheme, setOn, setRadio, toStrata } from './strata.mjs'
import { backOn, startTab } from './sandhi.mjs'

const NAME = 'E2E Strata motion Chennai 1987'
/** 4 May 1987 at Chennai, time unknown: in the Saptavarga the Sun's day range is narrow, its two level lines joined. */
const NAME_UT = 'E2E Strata motion May 1987, time unknown'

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
    startedOn = await startTab(ctx)
    await newChart(ctx, { name: NAME, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toStrata(ctx, null)
    const scheme = (short) => setRadio(page, CARD_SET, short)
    const tableSet = `${VIEW} .vg-vim [role="radiogroup"][aria-label="Varga set"]`
    const morph = await durMs(ctx, 'morph')
    ctx.check(morph > 0, `--dur-morph is ${morph} ms`)
    // the chart's notification goes before the clock stops (a paused clock never times it out)
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    // mid-tween: the motion layer draws the moving strata over the hidden static layer; at its end it is empty
    await scheme('Ṣaḍ').click()
    await page.clock.runFor(Math.round(morph / 2))
    const mid = await layers(ctx)
    const midOn = await setOn(page, CARD_SET)
    await page.clock.runFor(Math.round(morph / 2) + 64)
    const end = await layers(ctx)
    const on = await setOn(page, CARD_SET)
    ctx.check(
      mid.motion > 0 && mid.staticHidden && midOn === 'Ṣaḍvarga' && end.motion === 0 && !end.staticHidden && on === 'Ṣaḍvarga',
      `MORPH Ṣoḍaśa → Ṣaḍ: half-way ${mid.motion} marks drawn on the motion layer over the hidden static layer, the control on the set it goes to (${midOn}); at its end the layer is empty (${end.motion}) and the set committed (${on})`,
    )
    // a click back on the set being left, half-way: the MORPH stops and the set clicked is the tab's (card, table)
    await scheme('Ṣoḍaśa').click()
    await page.clock.runFor(Math.round(morph / 2))
    const goingOn = await setOn(page, CARD_SET)
    await scheme('Ṣaḍ').click()
    await page.clock.runFor(morph + 64)
    const backAt = await layers(ctx)
    const backSets = [await setOn(page, CARD_SET), await setOn(page, tableSet)]
    // each key's own text (its first node; the <title> after it names the varga and its weight)
    const keys = await page.locator(`${VIEW} ${CARD} svg.inst-svg text.st-hk`).evaluateAll((ts) => ts.map((t) => t.firstChild?.nodeValue ?? ''))
    ctx.check(
      goingOn === 'Ṣoḍaśavarga' && backSets.join() === 'Ṣaḍvarga,Ṣaḍvarga' && keys.join(' ') === 'D1 D2 D3 D9 D12 D30' && backAt.motion === 0 && !backAt.staticHidden,
      `a click back on Ṣaḍ half-way through Ṣaḍ → Ṣoḍaśa (the control on ${goingOn}) lands on it: card ${backSets[0]}, table ${backSets[1]}, header keys ${keys.join(' ')}, the motion layer empty (${backAt.motion})`,
    )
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
    const now = await setOn(page, CARD_SET)
    ctx.check(none === 0 && at.motion === 0 && !at.staticHidden && now === 'Saptavarga', `reduced motion: --dur-morph is ${none} ms and Daśa → Sapta lands at once (motion layer ${at.motion}, set ${now})`)
    await frameStrip(ctx, ID, 'scheme-reduced-sapta-to-shodasa', () => scheme('Ṣoḍaśa').click(), 0, cold)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    // a MORPH under way when the card is hidden (another view, another chart tab: both keep it mounted, hidden) stops,
    // and the set it was going to is the tab's at once: back on the card, the control, the table and the header keys read
    // it and nothing moves (IN-strata §6)
    const hidden = []
    for (const [what, to, away, back] of [
      ['the Overview view', 'Ṣaḍ', () => ctx.openTab('Overview'), () => ctx.openTab('Vargas')],
      ['another chart tab', 'Daśa', () => chartTab(ctx, startedOn).click(), () => chartTab(ctx, NAME).click()],
    ]) {
      await scheme(to).click()
      await page.clock.runFor(Math.round(morph / 2))
      await away()
      await page.clock.runFor(morph + 64)
      await back()
      await page.locator(`${VIEW} ${CARD} svg.inst-svg`).waitFor()
      await page.clock.runFor(64)
      const at = await layers(ctx)
      const keys = await page.locator(`${VIEW} ${CARD} svg.inst-svg text.st-hk`).evaluateAll((ts) => ts.map((t) => t.firstChild?.nodeValue ?? ''))
      hidden.push({ what, to, on: [await setOn(page, CARD_SET), await setOn(page, tableSet)], keys: keys.join(' '), at })
    }
    const wantKeys = { Ṣaḍ: 'D1 D2 D3 D9 D12 D30', Daśa: 'D1 D2 D3 D7 D9 D10 D12 D16 D30 D60' }
    const wantName = { Ṣaḍ: 'Ṣaḍvarga', Daśa: 'Daśavarga' }
    ctx.check(
      hidden.every((h) => h.on.every((x) => x === wantName[h.to]) && h.keys === wantKeys[h.to] && h.at.motion === 0 && !h.at.staticHidden),
      `a MORPH half-way when the card is hidden lands on its set: ${hidden.map((h) => `${h.what} during → ${h.to}: card ${h.on[0]}, table ${h.on[1]}, header keys ${h.keys}, the motion layer ${h.at.motion === 0 && !h.at.staticHidden ? 'empty' : `${h.at.motion} marks`}`).join('; ')}`,
    )
    await page.clock.resume()
    await pickScheme(ctx, 'Ṣoḍaśa')
  })
  await ctx.step('Varga Strata motion: under an unknown birth time a set MORPH carries the caution bands and both level lines, and ends on the cold render', async () => {
    await newChart(ctx, { name: NAME_UT, date: '4 may 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toStrata(ctx, null)
    const morph = await durMs(ctx, 'morph')
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    // half-way, the motion layer draws the bands (wash and dotted outline) and two level lines for a score the day decides
    await setRadio(page, CARD_SET, 'Sapta').click()
    await page.clock.runFor(Math.round(morph / 2))
    const mid = await page.evaluate((card) => {
      const m = document.querySelector(`${card} svg.inst-svg [data-layer="motion"]`)
      return { bands: m?.querySelectorAll('.st-cau').length ?? 0, outlines: m?.querySelectorAll('.st-cauo').length ?? 0, levels: m?.querySelectorAll('.st-lvl').length ?? 0 }
    }, `${VIEW} ${CARD}`)
    await page.clock.runFor(Math.round(morph / 2) + 64)
    ctx.check(mid.bands > 0 && mid.outlines === mid.bands && mid.levels > 7, `MORPH Ṣoḍaśa → Sapta under the unknown time, half-way: ${mid.bands} caution bands, ${mid.outlines} dotted outlines, ${mid.levels} level lines for 7 strata`)
    const cold = async () => {
      await ctx.openTab('Overview')
      await ctx.openTab('Vargas')
    }
    // the strip back, its last frame against a remount: the Saptavarga's bands, and the Sun's narrow range joined
    await frameStrip(ctx, ID, 'scheme-unknown-sapta-to-shodasa', () => setRadio(page, CARD_SET, 'Ṣoḍaśa').click(), morph, cold)
    await frameStrip(ctx, ID, 'scheme-unknown-shodasa-to-sapta', () => setRadio(page, CARD_SET, 'Sapta').click(), morph, cold)
    await page.clock.resume()
    await pickScheme(ctx, 'Ṣoḍaśa')
  })
  await ctx.step('Varga Strata motion: its chart tabs are closed and the chart it began on shows again', async () => {
    for (const name of [NAME, NAME_UT]) {
      if (!(await chartTab(ctx, name).count())) continue
      await chartTab(ctx, name).click()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, name).waitFor({ state: 'detached' })
    }
    await backOn(ctx, startedOn)
  })
}
