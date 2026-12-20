/**
 * Daśās (U4), run last because it installs Playwright's fake clock for the rest of the run: the running daśā path is
 * opened once; the NowProvider's minute tick must never re-open a branch the user collapsed (display §8.2; the
 * re-expand fix, docs/spec/redesign/U4.md §3).
 */
export async function run(ctx) {
  const { page } = ctx
  await ctx.step('Dashas: a collapsed running MD stays collapsed across clock ticks', async () => {
    await page.clock.install()
    await page.reload() // the app's minute-boundary timer is now created on the fake clock
    await page.waitForSelector('figure.chart[data-varga="D1"] svg')
    await ctx.openTab('Daśās')
    const grid = page.getByRole('treegrid')
    await grid.waitFor()
    const md = grid.locator('tr[aria-level="1"][aria-current="true"]')
    await grid.locator('tr[aria-level="2"][aria-current="true"]').waitFor() // the auto-expansion has run
    ctx.check((await md.getAttribute('aria-expanded')) === 'true', 'the running MD opens expanded')
    await md.locator('button.twisty').click()
    ctx.check((await md.getAttribute('aria-expanded')) === 'false', 'the running MD collapses on its twisty')
    /**
     * The lanes' now label (`now 2026-12-18 20:30`, a whole minute) and the page's clock: the label in minutes, and the
     * clock's minute, so a tick is proved by the label moving by the minutes the clock moved (detail-QA r2-27: the check
     * below held without it).
     */
    const nowRead = () =>
      page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const t = [...(panel?.querySelectorAll('svg text') ?? [])].map((x) => x.textContent ?? '').find((x) => /^now \d{4}-\d\d-\d\d \d\d:\d\d$/.test(x)) ?? null
        const m = t && /(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(t)
        return { text: t, label: m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : null, clock: Math.floor(Date.now() / 60000) }
      })
    let before = await nowRead()
    for (const n of [1, 2]) {
      await page.clock.fastForward('01:01') // passes a minute boundary: the "now" tick fires
      await page.waitForTimeout(500)
      const after = await nowRead()
      const moved = before.label !== null && after.label !== null ? after.label - before.label : null
      ctx.check(moved !== null && moved >= 1 && moved === after.clock - before.clock, `clock tick ${n} fired: the now label moved by the clock's ${after.clock - before.clock} min (“${before.text}” to “${after.text}”)`)
      ctx.check((await md.getAttribute('aria-expanded')) === 'false' && (await grid.locator('tr[aria-level="2"]').count()) === 0, `still collapsed after clock tick ${n}`)
      before = after
    }
    await md.locator('button.twisty').click()
    await grid.locator('tr[aria-level="2"][aria-current="true"]').waitFor()
    ctx.check((await md.getAttribute('aria-expanded')) === 'true', 'the running MD re-opens on its twisty')
  })
}
