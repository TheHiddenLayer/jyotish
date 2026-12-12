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
    for (const n of [1, 2]) {
      await page.clock.fastForward('01:01') // passes a minute boundary: the "now" tick fires
      await page.waitForTimeout(500)
      ctx.check((await md.getAttribute('aria-expanded')) === 'false' && (await grid.locator('tr[aria-level="2"]').count()) === 0, `still collapsed after clock tick ${n}`)
    }
    await md.locator('button.twisty').click()
    await grid.locator('tr[aria-level="2"][aria-current="true"]').waitFor()
    ctx.check((await md.getAttribute('aria-expanded')) === 'true', 'the running MD re-opens on its twisty')
  })
}
