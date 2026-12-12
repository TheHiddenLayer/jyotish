/**
 * Theme (U1): the dark theme applies to the whole window (data-theme on <html>, the DESIGN.md §2.1 dark canvas), then
 * the run returns to light (the light canvas).
 */
export async function run(ctx) {
  const { page } = ctx
  await ctx.step('dark theme', async () => {
    await ctx.setMode('English')
    await ctx.setStyle('North')
    await ctx.setTheme('parchment-dark')
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 5_000 }).catch(() => undefined)
    await ctx.shot('overview-north-dark')
    const dark = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }))
    ctx.check(dark.theme === 'dark' && dark.bg === 'rgb(8, 11, 18)', `dark theme applied (data-theme ${dark.theme}, body background ${dark.bg}, --bg-canvas #080B12)`)
    await ctx.verifyNoDevStrings('dark theme')
    await ctx.setTheme('parchment-light')
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5_000 }).catch(() => undefined)
    const light = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }))
    ctx.check(light.theme === 'light' && light.bg === 'rgb(242, 244, 248)', `light theme restored (data-theme ${light.theme}, body background ${light.bg}, --bg-canvas #F2F4F8)`)
  })
}
