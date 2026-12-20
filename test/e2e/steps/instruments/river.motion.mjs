/**
 * T-MOTION of the Bhāva River (S18; docs/spec/redesign/IN-river.md §7; INSTRUMENTS-PORT §4.7, §6.10), under Playwright's
 * clock, paused: an X change (SHIFT: the link bodies cross-fade over `--dur-fast`), a zoom in and out by `+` and `−` and
 * a boundary step by `]` to a boundary the window does not hold (C74: the instant moves at once, the window follows, a
 * SHIFT over `--dur-shift`) on the reference chart; a reference change there,
 * whose Moon is in the Lagna's sign, moves no body and draws no fade; then a reference change on a chart whose Moon is
 * not in the Lagna's sign, which moves the bodies (they cross-fade). Each strip is shot at 0, 25, 50, 75 and 100 % and
 * its last frame and its frame at p = 1 are held to the cold render of a new mount (the kit's `coldMount`: Collapse, the
 * cache emptied, Expand, with the tab's X, reference and window kept; a view switch away and back shows the mount an
 * `<Activity>` kept, so it held the last frame to itself), in the DOM and in the pixels; an X or
 * reference strip changes at least one link body from before it to its end. Under reduced motion each change is one
 * discrete frame. The keys go to the river's row target, then the focus is let go and the pointer parked outside the
 * card, so no focus ring or hover stands in one capture and not the next. A strip that fails prints C25's diagnostics
 * (the kit's `frameStrip`).
 */
import { coldMount, frameStrip } from '../../lib/instruments.mjs'
import { newChart } from './karaka.mjs'
import { DELHI, DELHI_CHART, REF, toRiver } from './river.mjs'
import { backOn, startTab } from './sandhi.mjs'

const ID = 'river'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)

  /** Runs the paused clock in 50 ms steps until the river's entry is audited (the kit's `settledOnClock`). */
  const settle = async (what) => {
    for (let ran = 0; ran <= 5000; ran += 50) {
      if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
      await page.clock.runFor(50)
    }
    ctx.check(false, `${ID}: ${what}: audited within 5 s of the clock`)
  }
  const park = () => page.mouse.move(1, 1)
  const blur = () => page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  /** A key on the river's row target, then the focus let go. */
  const key = (k) => async () => {
    await park()
    await page.locator(`${SVG} rect.inst-hit[data-hit^="row-"][tabindex="0"]`).first().focus()
    await page.keyboard.press(k)
    await page.evaluate(() => {
      const a = document.activeElement
      if (a instanceof SVGElement || a instanceof HTMLElement) a.blur()
    })
  }
  /** X by the picker, then the focus let go. */
  const pickX = (x) => async () => {
    await park()
    await page.locator(`${CARD} .br-x select`).selectOption(String(x))
    await blur()
  }
  /** The reference by its radio (the Ref control), then the focus let go. */
  const pickRef = (name) => async () => {
    await park()
    await page.locator(CARD).getByRole('radiogroup', { name: 'Reference' }).getByRole('radio', { name }).check()
    await blur()
  }
  /** The cold render: a new mount (the kit's `coldMount`), audited on the paused clock. */
  const cold = async () => {
    await coldMount(ctx, ID)
    await settle('the new mount')
  }
  /**
   * The committed scene's link bodies (`br-lb`), each as drawn (its kind, class and geometry, as layout.ts `bodyKey`;
   * its title and data left out, which name the reference), in a fixed order.
   */
  const bodies = () =>
    page.evaluate(
      (s) =>
        [...(document.querySelector(s)?.querySelectorAll('[data-layer="static"] .br-lb') ?? [])]
          .map((e) => [e.tagName, e.getAttribute('class'), ...['x', 'y', 'width', 'height', 'd', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2'].map((a) => e.getAttribute(a) ?? '')].join(' '))
          .sort(),
      SVG,
    )
  /** The motion layer's nodes now. */
  const motionNodes = () => page.evaluate((s) => document.querySelector(`${s} [data-layer="motion"]`)?.childElementCount ?? 0, SVG)
  /** The link bodies the motion layer draws dimmed (an opacity under 1) now. */
  const dimmed = () => page.evaluate((s) => [...(document.querySelector(`${s} [data-layer="motion"]`)?.querySelectorAll('.br-lb') ?? [])].filter((e) => e.hasAttribute('opacity') && Number(e.getAttribute('opacity')) < 1).length, SVG)
  /** A strip whose change moves the link bodies: shot over `ms`, and its bodies at its end are not those before it. */
  const bodyStrip = async (label, act, ms) => {
    const before = await bodies()
    await frameStrip(ctx, ID, label, act, ms, cold)
    await settle(`${label} at rest`)
    const after = await bodies()
    const gone = before.filter((b) => !after.includes(b)).length
    const came = after.filter((b) => !before.includes(b)).length
    ctx.check(gone + came > 0, `${ID} ${label}: the change moves the link bodies, so the strip shows a cross-fade (${before.length} bodies before, ${after.length} after; ${gone} gone, ${came} new)`)
  }
  /**
   * Pauses the page's clock 1 s past its next minute boundary (IN-river §7): the app's minute tick (`NowProvider`) fires
   * as the clock jumps there, and no later tick falls inside a strip, between its last frame and its cold render, where
   * it moved the now pin and the gocara legend kept clear of it (the cold render's now 38 s on, S18 fix 1).
   */
  const pauseAfterTick = async () => {
    const t = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(Math.ceil((t + 1) / 60_000) * 60_000 + 1000)
  }
  /** The motion tokens: SHIFT's and the bodies' cross-fade's (`--dur-fast`, INSTRUMENTS T1-02 Motion). */
  const tokens = () =>
    page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement)
      return { shift: parseFloat(cs.getPropertyValue('--dur-shift')), fast: parseFloat(cs.getPropertyValue('--dur-fast')) }
    })

  await ctx.step('Bhāva River motion: X changes (the bodies cross-fade), zoom and boundary (the window SHIFTs), a reference change that moves no body; reduced motion', async () => {
    if (!(await tabs.getByRole('tab', { name: new RegExp(REF) }).count())) await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toRiver(ctx, REF)
    const { shift, fast } = await tokens()
    ctx.check(shift > 0 && fast > 0 && fast < shift, `the motion tokens: SHIFT ${shift} ms, the link bodies' cross-fade ${fast} ms (--dur-fast, inside the SHIFT)`)
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await page.clock.install()
    // without `dashas-clock` (which installs the clock and reloads) the app's minute tick is still on a timer set before
    // the clock was installed, on the real clock: it fires once, at the next real minute boundary, before the strips
    if (ctx.partial && !ctx.partial.includes('dashas-clock')) await page.waitForTimeout(60_000 - (Date.now() % 60_000) + 500)
    await pauseAfterTick()
    try {
      await settle('at rest under the paused clock')
      for (const [label, act] of [
        ['x-7', pickX(7)],
        ['x-10', pickX(10)],
      ])
        await bodyStrip(label, act, fast)
      // the reference chart's Moon is in the Lagna's sign (Karka): from Candra X and its links are the Lagna's, so the
      // change moves no body and draws no fade: while Candra's DA1 is on its way the bodies on screen stand, and once it
      // lands they are the scene's own (a fade there dimmed the unchanged bodies and brought them back)
      {
        const before = await bodies()
        await pickRef('Candra')()
        const first = await dimmed()
        await page.clock.runFor(Math.round(fast / 2))
        const mid = await dimmed()
        await settle('ref-candra (no body moved) at rest')
        const after = await bodies()
        const rest = await motionNodes()
        const same = before.length > 0 && before.length === after.length && before.every((b, i) => b === after[i])
        ctx.check(same && first === 0 && mid === 0 && rest === 0, `${ID} ref-candra on ${REF}: the bodies are the Lagna's (${same ? 'the same' : 'not the same'}, ${before.length} bodies), so none is dimmed (${first} at once, ${mid} at 50 %) and nothing is left in the motion layer at rest (${rest} nodes)`)
        await pickRef('Lagna')()
        await settle('ref-lagna at rest')
      }
      for (const [label, act] of [
        ['zoom-in', key('+')],
        ['zoom-out', key('-')],
      ]) {
        await frameStrip(ctx, ID, label, act, shift, cold)
        await settle(`${label} at rest`)
      }
      // C74: `]` sets the instant to the next boundary; the window follows (a SHIFT) only where it does not hold it, so
      // the window is panned back a span first (a horizontal wheel over the MD row), its end at or before now
      {
        const f = await page.evaluate((k) => window.__verify?.instruments?.[k]?.frameDefs?.time?.f ?? null, ID)
        const box = await page.locator(`${SVG} rect.inst-hit[data-hit="row-0"]`).boundingBox()
        if (f && box) {
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
          await page.mouse.wheel(-f.W, 0)
          await park()
        }
        await settle('panned back a span at rest')
        const back = await page.evaluate((k) => window.__verify?.instruments?.[k]?.frameDefs?.time?.f ?? null, ID)
        const now = await page.evaluate(() => Date.now() / 86_400_000 + 2440587.5)
        ctx.check(!!back && back.t1 <= now, `${ID} boundary-next: the window panned back to end at or before now (${back ? `${back.t1.toFixed(3)} for now ${now.toFixed(3)}` : 'no frame'}), so the next boundary lies outside it`)
        await frameStrip(ctx, ID, 'boundary-next', key(']'), shift, cold)
        await settle('boundary-next at rest')
        const moved = await page.evaluate((k) => window.__verify?.instruments?.[k]?.frameDefs?.time?.f ?? null, ID)
        ctx.check(!!back && !!moved && moved.t0 > back.t0, `${ID} boundary-next: the window followed the instant to the boundary (from ${back?.t0.toFixed(3)} to ${moved?.t0.toFixed(3)})`)
        // N puts the instant back to now (the Daśā view's N, Dashas.tsx focusNow)
        await key('n')()
        await settle('back to now at rest')
      }
      // R-R mid-fade: the fade's first frame is drawn before the paint (the old bodies at once, never the new scene
      // alone first), and a series that lands during it (GO2, GO3 for the new X) is in the frame on screen: the motion
      // layer holds every gocara bar and bracket the committed scene holds, never the lanes empty
      {
        await park()
        await page.locator(`${CARD} .br-x select`).selectOption('4')
        await blur()
        const first = await motionNodes()
        await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
        await page.clock.runFor(Math.round(fast / 2))
        const mid = await page.evaluate((s) => {
          const svg = document.querySelector(s)
          const count = (name) => svg?.querySelector(`[data-layer="${name}"]`)?.querySelectorAll('.br-trs, .br-tro, .br-dt').length ?? 0
          return { motion: count('motion'), stat: count('static'), hidden: svg?.querySelector('[data-layer="static"]')?.getAttribute('visibility') === 'hidden' }
        }, SVG)
        ctx.check(first > 0, `${ID} x-4: the fade's first frame is drawn before the paint (${first} motion nodes)`)
        ctx.check(mid.hidden && mid.stat > 0 && mid.motion === mid.stat, `${ID} x-4 at 50 %: the frame on screen holds the gocara bars and brackets that landed (${mid.motion} drawn, ${mid.stat} in the committed scene)`)
        await settle('x-4 at rest')
        await pickX(10)()
        await settle('x-10 at rest')
      }
      // reduced motion: one frame, no in-between frame drawn
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [label, act] of [
        ['reduced-x-7', pickX(7)],
        ['reduced-zoom-in', key('+')],
      ]) {
        await act()
        const motion = await motionNodes()
        ctx.check(motion === 0, `${ID} ${label}: under reduced motion the change draws no in-between frame (${motion} motion nodes)`)
        await frameStrip(ctx, ID, label, async () => undefined, 0, cold)
      }
      await pickX(10)()
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await settle('at rest at the end')
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.clock.resume()
    }
  })

  await ctx.step(`Bhāva River motion: a reference change on ${DELHI}, whose Moon is not in the Lagna's sign (the bodies cross-fade)`, async () => {
    if (!(await tabs.getByRole('tab', { name: new RegExp(DELHI) }).count())) await newChart(ctx, DELHI_CHART)
    await ctx.setWindow(1440, 900)
    await toRiver(ctx, DELHI)
    const { fast } = await tokens()
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
    await pauseAfterTick()
    try {
      await settle('at rest under the paused clock')
      for (const [label, act] of [
        ['ref-candra', pickRef('Candra')],
        ['ref-lagna', pickRef('Lagna')],
      ])
        await bodyStrip(label, act, fast)
    } finally {
      await page.clock.resume()
    }
    await backOn(ctx, startedOn)
  })
}
