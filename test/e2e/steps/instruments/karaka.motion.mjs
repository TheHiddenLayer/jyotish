/**
 * T-MOTION of the Kāraka Ladder (S11; docs/spec/redesign/IN-karaka.md §4; INSTRUMENTS-PORT §4.7), under Playwright's
 * clock, paused: Show how through its five steps by D (DERIVE, `--dur-explain`), D from step 5 back to rest (instant),
 * ⇧D back a step and esc to rest (DERIVE), and a scheme change (SHIFT, `--dur-shift`). Each strip is shot at 0, 25,
 * 50, 75 and 100 % and its last frame is held to the cold render after a view switch away and back, in the DOM and in
 * the pixels. Under reduced motion each change is one discrete frame. The keys go to the card's Show how button, which
 * then lets the focus go, so no focus ring stands in the body the strips compare.
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { REF, cardState, newChart, setScheme, toJaimini } from './karaka.mjs'

const ID = 'karaka'
const HOW = `[data-inst="${ID}"] button.kl-how`

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')

  /** Runs the paused clock in 50 ms steps until the ladder's entry is audited (the kit's `settledOnClock`). */
  const settle = async (what) => {
    for (let ran = 0; ran <= 5000; ran += 50) {
      if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
      await page.clock.runFor(50)
    }
    ctx.check(false, `${ID}: ${what}: audited within 5 s of the clock`)
  }
  /**
   * A key on the Show how button (the card's keys reach it there), then the focus let go: the button's focus ring
   * stands 2 px into the card's body, which the strips compare with a cold render that has no focus.
   */
  const press = (key) => async () => {
    await page.locator(HOW).focus()
    await page.keyboard.press(key)
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  }
  /** The cold render: a view switch away and back (the mount shown again by its Activity, laid out cold). */
  const cold = async () => {
    await ctx.openTab('Overview')
    await ctx.openTab('Jaimini')
  }
  /**
   * Waits in real time (the page's clock paused) until the table's Pitṛkāraka row is vacant (`sevenNoPitri`) or held
   * (`eight`): the recomputed chart is drawn. Both schemes give the table eight rows (IN-karaka §2).
   */
  const pikVacant = async (vacant) => {
    for (let t = 0; t < 200; t++) {
      const got = await page.evaluate(() => document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini table.jm-kt tbody tr[data-k="PiK"]')?.classList.contains('dim') ?? null)
      if (got === vacant) return
      await new Promise((r) => setTimeout(r, 50))
    }
    ctx.check(false, `${ID}: the table's PiK row was not ${vacant ? 'vacant' : 'held'} within 10 s`)
  }
  /** The ladder's kāraka column, top to bottom, and the rows whose Graha column reads `vacant`. */
  const ladderRows = () =>
    page.evaluate((k) => {
      const ts = [...document.querySelectorAll(`[data-inst="${k}"] svg.inst-svg text[data-col]`)]
      const of = (col) => ts.filter((t) => t.dataset.col === col).sort((a, b) => Number(a.dataset.row) - Number(b.dataset.row))
      return { order: of('k').map((t) => t.textContent).join(' '), vacant: of('g').filter((t) => t.textContent === 'vacant').map((t) => t.dataset.k).join(' ') }
    }, ID)

  await ctx.step('Kāraka Ladder motion: Show how (DERIVE) through the five steps, back and to rest; a scheme change (SHIFT); reduced motion', async () => {
    if (!(await tabs.getByRole('tab', { name: new RegExp(REF) }).count())) await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toJaimini(ctx, REF)
    if ((await cardState(ctx)).step > 0) await press('Escape')()
    const dur = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement)
      return { explain: parseFloat(cs.getPropertyValue('--dur-explain')), shift: parseFloat(cs.getPropertyValue('--dur-shift')) }
    })
    ctx.check(dur.explain > 0 && dur.shift > 0, `the motion tokens: DERIVE ${dur.explain} ms, SHIFT ${dur.shift} ms`)
    // a notification (the chart just saved) goes before the clock stops: its timer runs on the paused clock, and its
    // exit, on the real one, would stand over the card in one capture of a strip and not in the next
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.install()
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    let scheme = 'eight'
    try {
      await settle('at rest under the paused clock')
      for (const [label, key, want, ms] of [
        ['derive-1', 'd', 1, dur.explain],
        ['derive-2', 'd', 2, dur.explain],
        ['derive-3', 'd', 3, dur.explain],
        ['derive-4', 'd', 4, dur.explain],
        ['derive-5', 'd', 5, dur.explain],
        ['derive-rest', 'd', 0, 0],
        ['derive-1-again', 'd', 1, dur.explain],
        ['derive-2-again', 'd', 2, dur.explain],
        ['back-1', 'Shift+D', 1, dur.explain],
        ['esc-rest', 'Escape', 0, dur.explain],
      ]) {
        await frameStrip(ctx, ID, label, press(key), ms, cold)
        const st = await cardState(ctx)
        ctx.check(st.step === want, `${ID} ${label}: Show how at step ${st.step} (${want})`)
      }
      // SHIFT: the rows re-sort once the recomputed chart is drawn (Settings → Cara kāraka scheme)
      await frameStrip(
        ctx,
        ID,
        'scheme-seven',
        async () => {
          scheme = 'sevenNoPitri'
          await setScheme(ctx, scheme)
          await pikVacant(true)
        },
        dur.shift,
        cold,
      )
      const seven = await ladderRows()
      ctx.check(seven.order === 'AK AmK BK MK PiK PK GK DK' && seven.vacant === 'PiK', `${ID} scheme-seven: after the SHIFT the rows ${seven.order}, PiK vacant (${seven.vacant || 'none vacant'})`)
      await frameStrip(
        ctx,
        ID,
        'scheme-eight',
        async () => {
          scheme = 'eight'
          await setScheme(ctx, scheme)
          await pikVacant(false)
        },
        dur.shift,
        cold,
      )
      // reduced motion: each change is one frame, the motion layer empty as the key lands
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [label, key] of [
        ['reduced-derive-1', 'd'],
        ['reduced-rest', 'Escape'],
      ]) {
        await press(key)()
        const motion = await page.evaluate((k) => document.querySelector(`[data-inst="${k}"] svg.inst-svg [data-layer="motion"]`)?.childElementCount ?? 0, ID)
        ctx.check(motion === 0, `${ID} ${label}: under reduced motion the change draws no in-between frame (${motion} motion nodes)`)
        await frameStrip(ctx, ID, label, async () => undefined, 0, cold)
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await settle('at rest at the end')
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.clock.resume()
      if (scheme !== 'eight') await setScheme(ctx, 'eight')
    }
    await tabs.getByRole('tab', { name: startedOn ?? '', exact: true }).click()
  })
}
