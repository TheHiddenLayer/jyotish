/**
 * T-MOTION of the Bhāveśa Web (S17; docs/spec/redesign/IN-bhavesha.md §5; INSTRUMENTS-PORT §6.9), under Playwright's
 * clock, paused: Follow (`F`, DERIVE, `--dur-explain`, `--ease-standard`), hop by hop from bhāva 1 to the chain's end
 * and once past it (a new follow from bhāva 1), then Esc to rest. Each strip is shot at 0, 25, 50, 75 and 100 % and its
 * last frame is held to the cold render of a new mount (`remount`), in the DOM and in the pixels. Under reduced
 * motion each hop is one discrete step: the follow's ring stands at the next node as the key lands, the motion layer
 * empty. The keys go to the drawing, then the focus is let go, so no focus ring stands in the body the strips compare;
 * the pointer is parked outside the card before each strip. Then, on the real clock, a press past the end of a one-hop
 * chain (the reference chart's bhāva 1, its lord at home): the follow starts again, moved and said, and a label switch
 * after it moves and says nothing (IN-bhavesha §5).
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { chartTab, engineOf, newChart, REF, remount, sampleChart } from './bhavesha.mjs'
import { backOn, startTab } from './sandhi.mjs'

const ID = 'bhavesha'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
const VIEW = '.tab-panel:not([style*="none"]) .view-overview'

export async function run(ctx) {
  const page = ctx.page
  const startedOn = await startTab(ctx)

  /** Runs the paused clock in 50 ms steps until the web's entry is audited (the kit's `settledOnClock`). */
  const settle = async (what) => {
    for (let ran = 0; ran <= 5000; ran += 50) {
      if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
      await page.clock.runFor(50)
    }
    ctx.check(false, `${ID}: ${what}: audited within 5 s of the clock`)
  }
  const park = () => page.mouse.move(1, 1)
  /** A key on the drawing's Tab stop, then the focus let go (its ring would stand in the body the strips compare). */
  const press = (key) => async () => {
    await park()
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await page.keyboard.press(key)
    await page.evaluate(() => document.activeElement?.blur?.())
  }
  /**
   * The cold render: a real mount (slot 3 to the D9 and back to the web, `remount`), laid out afresh; the follow is the
   * tab's (R-Q), so the new mount draws it at rest. (A view switch away and back only shows the same mount again: the
   * Overview stays mounted in its <Activity>, and its last frame would be held to itself.)
   */
  const cold = () => remount(ctx)
  /**
   * The bhāva the follow stands at once the hop has run: its ring (`data-follow`, outside the motion layer), centred on
   * that node, with no dot drawn (at rest the dot would stand on the numeral); null with no follow.
   */
  const followAt = () =>
    page.evaluate((sel) => {
      const svg = document.querySelector(sel)
      const ring = [...(svg?.querySelectorAll('circle.bw-focus[data-follow]') ?? [])].find((c) => !c.closest('[data-layer="motion"]'))
      if (!ring) return null
      const node = svg.querySelector(`circle.bw-node[data-h="${ring.dataset.follow}"]`)
      const on = node && Math.hypot(Number(node.getAttribute('cx')) - Number(ring.getAttribute('cx')), Number(node.getAttribute('cy')) - Number(ring.getAttribute('cy'))) <= 0.01
      return on && !svg.querySelector('circle.bw-dot') ? Number(ring.dataset.follow) : -1
    }, SVG)

  await ctx.step('Bhāveśa Web motion: Follow (DERIVE) hop by hop along the chain and past its end, Esc to rest; reduced motion', async () => {
    await ctx.setWindow(1440, 900)
    const delhi = await sampleChart(ctx)
    await chartTab(ctx, delhi).first().click()
    await ctx.openTab('Overview')
    if (!(await page.locator(`${VIEW} ${CARD}`).count())) await page.locator(`${VIEW} button.vchip-bw`).click()
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    const path = (await engineOf(ctx, delhi))?.b?.cycles.paths[0] ?? null
    ctx.check(Array.isArray(path) && path.length >= 2, `the engine's chain from bhāva 1: ${path ? path.join(' → ') : 'none'}`)
    const dur = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-explain')))
    ctx.check(dur > 0, `the motion token: DERIVE ${dur} ms`)
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.install()
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    try {
      await settle('at rest under the paused clock')
      await press('Escape')()
      const hops = (path ?? []).length - 1
      for (let i = 1; i <= hops + 1; i++) {
        const label = i <= hops ? `follow-${i}` : 'follow-again-1'
        await frameStrip(ctx, ID, label, press('f'), dur, cold)
        const want = i <= hops ? path[i] : path[1]
        const got = await followAt()
        ctx.check(got === want, `${ID} ${label}: the follow at bhāva ${got} (${want}) once the hop has run, its ring on the node and no dot on the numeral`)
      }
      await frameStrip(ctx, ID, 'rest', press('Escape'), 0, cold)
      ctx.check((await followAt()) === null, `${ID}: Esc ends the follow`)
      // reduced motion: each hop is one discrete frame, the motion layer empty as the key lands
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [label, key, want] of [
        ['reduced-follow-1', 'f', path[1]],
        ['reduced-follow-2', 'f', path[2] ?? path[1]],
        ['reduced-rest', 'Escape', null],
      ]) {
        await press(key)()
        const motion = await page.evaluate((s) => document.querySelector(`${s} [data-layer="motion"]`)?.childElementCount ?? 0, SVG)
        const got = await followAt()
        ctx.check(motion === 0 && got === want, `${ID} ${label}: under reduced motion the hop draws no in-between frame (${motion} motion nodes), the follow at ${got} (${want})`)
        await frameStrip(ctx, ID, label, async () => undefined, 0, cold)
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await settle('at rest at the end')
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.clock.resume()
    }
    await backOn(ctx, startedOn)
  })

  await ctx.step('Bhāveśa Web motion: F past the end of a one-hop chain starts it again, moved and said anew; a label switch after it plays no hop', async () => {
    await ctx.setWindow(1440, 900)
    if (!(await chartTab(ctx, REF).count())) await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await chartTab(ctx, REF).first().click()
    await ctx.openTab('Overview')
    if (!(await page.locator(`${VIEW} ${CARD}`).count())) await page.locator(`${VIEW} button.vchip-bw`).click()
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    const path = (await engineOf(ctx, REF))?.b?.cycles.paths[0] ?? []
    const dur = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-explain')))
    await page.locator(`${SVG} [data-hit="h1"]`).focus()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    // from now on: the most marks the motion layer holds, and each text the live region says
    const record = () =>
      page.evaluate((sel) => {
        const layer = document.querySelector(`${sel} [data-layer="motion"]`)
        const live = document.querySelector(`${sel.replace(' svg.inst-svg', '')} [aria-live="polite"]`)
        const r = { max: 0, said: [], mo: null }
        r.mo = new MutationObserver(() => {
          r.max = Math.max(r.max, layer?.childElementCount ?? 0)
          const t = live?.textContent ?? ''
          if (t && r.said[r.said.length - 1] !== t) r.said.push(t)
        })
        if (layer) r.mo.observe(layer, { childList: true, subtree: true })
        if (live) r.mo.observe(live, { childList: true, characterData: true, subtree: true })
        window.__bwRecord = r
      }, SVG)
    const read = () =>
      page.evaluate(() => {
        const r = window.__bwRecord
        r.mo.disconnect()
        return { max: r.max, said: r.said }
      })
    await record()
    await page.keyboard.press('f')
    await page.waitForTimeout(dur + 400)
    const first = await read()
    await record()
    await page.keyboard.press('f')
    await page.waitForTimeout(dur + 400)
    const again = await read()
    ctx.check(
      path.length === 2 && path[1] === 1 && first.max > 0 && again.max > 0 && first.said.some((t) => t.startsWith('Follow from house 1: ')) && again.said.some((t) => t.startsWith('Follow again from house 1: ')),
      `F past the end of a one-hop chain (paths[1]: ${path.join(' → ')}) starts it again: the hop moves (at most ${again.max} motion marks; the first press ${first.max}) and is said anew (“${again.said.join(' / ')}”, after “${first.said.join(' / ')}”)`,
    )
    // a label switch after it: the layout changes, no hop runs and nothing is said
    const group = page.getByRole('radiogroup', { name: 'Label language' })
    let was = 'English'
    for (const [name, v] of [
      ['IAST', 'IAST'],
      ['देवनागरी', 'hi'],
    ])
      if (await group.getByRole('radio', { name, exact: true }).isChecked()) was = v
    await record()
    await ctx.setMode(was === 'IAST' ? 'English' : 'IAST')
    await page.waitForTimeout(dur + 400)
    const switched = await read()
    ctx.check(switched.max === 0 && switched.said.length === 0, `a label switch after the restart plays no hop (${switched.max} motion marks) and says nothing new (${switched.said.join(' / ') || 'nothing'})`)
    await ctx.setMode(was)
    await page.locator(`${SVG} [data-hit="h1"]`).focus()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await backOn(ctx, startedOn)
  })
}
