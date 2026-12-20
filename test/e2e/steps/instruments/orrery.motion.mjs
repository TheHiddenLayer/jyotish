/**
 * T-MOTION of the Pañcāṅga Orrery (S15; docs/spec/redesign/IN-orrery.md; INSTRUMENTS-PORT §6.7), under Playwright's
 * clock, paused: Sky → Sun and back at 1440 (a MORPH, `--dur-morph`: every mark of the dial turns by −λ☉ along its arc,
 * the readout and the legend still, their key glyphs drawn by the frame where they stand at rest, checked at 50 %).
 * Each strip is shot at 0, 25, 50, 75 and 100 % and its last frame is held to the cold render after a view switch away
 * and back, in the DOM and in the pixels. Under reduced motion (R18) each change is
 * one discrete frame. The frame is switched by the card's segmented control, so no focus ring stands in the drawing the
 * strips compare. The Year scope (IN-orrery §13.5): the scope change is a cut in both motion modes, and Play under
 * reduced motion steps whole days there too.
 */
import { frameStrip } from '../../lib/instruments.mjs'
import { backOn, startTab } from './sandhi.mjs'

const ID = 'orrery'
const FRAME = `[data-inst="${ID}"] [role="radiogroup"][aria-label="Pañcāṅga Orrery frame"]`
const SCOPE = `[data-inst="${ID}"] [role="radiogroup"][aria-label="Pañcāṅga Orrery scope"]`

export async function run(ctx) {
  const page = ctx.page
  const startedOn = await startTab(ctx)

  /** Runs the paused clock in 50 ms steps until the dial's entry is audited (the kit's `settledOnClock`). */
  const settle = async (what) => {
    for (let ran = 0; ran <= 5000; ran += 50) {
      if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
      await page.clock.runFor(50)
    }
    ctx.check(false, `${ID}: ${what}: audited within 5 s of the clock`)
  }
  /**
   * `settle`, and the readout landed: no line pending. The host's day record and the engine's answers come in on real
   * time (no timer of the page's), so this waits on real time and runs the paused clock only while the entry is
   * unaudited; line 1 stays pending until the record for the instant lands (IN-orrery §3).
   */
  const landed = async (what) => {
    for (let waited = 0; waited <= 10_000; waited += 50) {
      const s = await page.evaluate((k) => {
        const svg = document.querySelector(`[data-inst="${k}"] svg.inst-svg`)
        const own = (t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
        return { unaudited: window.__verify?.instruments?.[k]?.pending !== false, computing: !svg || [...svg.querySelectorAll('text.orr-ro')].some((t) => /computing/.test(own(t))) }
      }, ID)
      if (!s.unaudited && !s.computing) return
      if (s.unaudited) await page.clock.runFor(50)
      else await page.waitForTimeout(50)
    }
    ctx.check(false, `${ID}: ${what}: the readout landed within 10 s`)
  }
  /** The frame by the card's segmented control. */
  const frame = (label) => async () => {
    await page.locator(FRAME).locator('label', { hasText: new RegExp(`^${label}$`) }).click()
  }
  const shown = () => page.locator(`${FRAME} label.on`).textContent()
  /** The cold render: a view switch away and back. */
  const cold = async () => {
    await ctx.openTab('Overview')
    await ctx.openTab('Pañcāṅga')
  }
  /** The key glyphs of the legend and of line 5 that are seen (none in a hidden layer), each by its tag and geometry, sorted. */
  const glyphs = () =>
    page.evaluate(
      (k) =>
        [...document.querySelectorAll(`[data-inst="${k}"] svg.inst-svg .orr-lg-g`)]
          .filter((e) => getComputedStyle(e).visibility !== 'hidden')
          .map((e) => `${e.tagName}:${['x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'd'].map((a) => e.getAttribute(a)).filter((v) => v !== null).join(',')}`)
          .sort()
          .join(' '),
      ID,
    )
  /** The dial's text lines (readout and legend) and their places, and the key glyphs: they stand still through a MORPH. */
  const still = async () =>
    `${await page.evaluate((k) => [...document.querySelectorAll(`[data-inst="${k}"] svg.inst-svg text.orr-ro, [data-inst="${k}"] svg.inst-svg text[data-role="legend"]`)].map((t) => `${t.getAttribute('x')},${t.getAttribute('y')}`).join(' '), ID)} | ${await glyphs()}`

  await ctx.step('Pañcāṅga Orrery motion: Sky → Sun and back (MORPH) at 1440; reduced motion (R18)', async () => {
    await ctx.setWindow(1440, 900)
    await ctx.openTab('Pañcāṅga')
    await page.locator(`[data-inst="${ID}"]`).waitFor()
    if ((await shown())?.trim() !== 'Sky') await frame('Sky')()
    await page.waitForFunction((k) => {
      const svg = document.querySelector(`[data-inst="${k}"] svg.inst-svg`)
      const own = (t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
      return !!svg && window.__verify?.instruments?.[k]?.pending === false && ![...svg.querySelectorAll('text.orr-ro')].some((t) => /computing/.test(own(t)))
    }, ID, { timeout: 30_000 })
    // The instant fixed off now before the clock is paused: the same clock time a civil day on and back (⇧→, ⇧←), so no
    // step of the paused clock moves the readout or a mark the strips compare (review 2: following now, the clock's
    // minute turned between a strip's last frame and its cold render, 05:23 against 05:24, and once inside a MORPH, so
    // its frame at p = 1 drew the minute before the commit's).
    const dial = page.locator(`[data-inst="${ID}"] svg.inst-svg [data-hit="dial"]`)
    await dial.focus()
    await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('Shift+ArrowLeft')
    await dial.evaluate((e) => e.blur())
    await page.waitForFunction((k) => {
      const svg = document.querySelector(`[data-inst="${k}"] svg.inst-svg`)
      const own = (t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
      const ro = svg ? [...svg.querySelectorAll('text.orr-ro')] : []
      const line1 = ro.filter((t) => t.getAttribute('data-line') === '1').map((t) => t.textContent).join(' ')
      return !!svg && window.__verify?.instruments?.[k]?.pending === false && !ro.some((t) => /computing/.test(own(t))) && /\binstant\b/.test(line1)
    }, ID, { timeout: 30_000 })
    await page.mouse.move(2, 2)
    const morph = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-morph')))
    ctx.check(morph > 0, `the motion token: MORPH ${morph} ms`)
    await page.clock.install()
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    try {
      await settle('at rest under the paused clock')
      // mid-MORPH the dial's layers are hidden and the frame draws the legend's and line 5's key glyphs where they
      // stand at rest: at 50 % the glyphs seen are the glyphs at rest, none missing, none moved
      for (const to of ['Sun', 'Sky']) {
        const rest = await glyphs()
        await frame(to)()
        await page.clock.runFor(morph / 2)
        const mid = await glyphs()
        await page.clock.runFor(morph / 2 + 32)
        await settle(`after the MORPH to ${to}`)
        const r = rest ? rest.split(' ') : []
        const m = mid ? mid.split(' ') : []
        const odd = [...m.filter((x) => !r.includes(x)).map((x) => `+${x}`), ...r.filter((x) => !m.includes(x)).map((x) => `−${x}`)]
        ctx.check(r.length > 0 && mid === rest, `${ID} → ${to}: at 50 % of the MORPH the key glyphs seen are those at rest (${m.length} seen, ${r.length} at rest${odd.length ? `; ${odd.slice(0, 6).join(' ')}` : ''})`)
      }
      for (const [label, to] of [
        ['morph-sun', 'Sun'],
        ['morph-sky', 'Sky'],
      ]) {
        const before = await still()
        await frameStrip(ctx, ID, label, frame(to), morph, cold)
        ctx.check((await shown())?.trim() === to, `${ID} ${label}: the ${to} frame shown after the MORPH`)
        ctx.check((await still()) === before, `${ID} ${label}: the readout and the legend stand where they stood`)
      }
      // Play at full motion, frame by frame (ruling C117; wave 5, the user: the numeral the Moon hand neared jumped
      // between neighbouring frames, placed clear of the hand afresh at each instant): every tithi numeral holds its
      // place in the Sun frame, and in the Sky frame drifts only with the Sun (a day a second: about 0.04 px a frame),
      // while the hand crosses at least one numeral (it passes behind that numeral's chip)
      const numerals = () =>
        page.evaluate((k) => [...document.querySelectorAll(`[data-inst="${k}"] svg.inst-svg text[data-tithi]`)].map((t) => [Number(t.getAttribute('data-tithi')), Number(t.getAttribute('x')), Number(t.getAttribute('y'))]), ID)
      const chipped = () => page.evaluate((k) => document.querySelectorAll(`[data-inst="${k}"] svg.inst-svg rect.orr-chip[data-chip]`).length, ID)
      for (const [to, most] of [
        ['Sun', 0.01],
        ['Sky', 0.1],
      ]) {
        if ((await shown())?.trim() !== to) {
          await frame(to)()
          await page.clock.runFor(morph + 32)
        }
        await landed(`before Play in ${to}`)
        await page.locator(`[data-inst="${ID}"] .orr-play`).click()
        let prev = await numerals()
        let frames = 0
        let chips = 0
        let worst = { d: 0, at: '' }
        // 90 frames of 16 ms: about a day and a half, so the hand sweeps about 18° of elongation, more than a cell
        for (let k = 0; k < 90; k++) {
          await page.clock.runFor(16)
          const now = await numerals()
          if (now.length === 30 && prev.length === 30) {
            frames += 1
            for (const [i, x, y] of now) {
              const p = prev.find((q) => q[0] === i)
              const d = p ? Math.hypot(x - p[1], y - p[2]) : Infinity
              if (d > worst.d) worst = { d, at: `numeral ${i + 1} at frame ${k}` }
            }
          }
          if ((await chipped()) > 0) chips += 1
          prev = now
        }
        await page.locator(`[data-inst="${ID}"] .orr-play`).click()
        await page.clock.runFor(32)
        await landed(`after Play in ${to}`)
        ctx.check(
          frames >= 60 && chips > 0 && worst.d <= most,
          `${ID} Play in ${to}: the tithi numerals hold their places frame to frame (largest move ${worst.d.toFixed(3)} px${worst.at ? `, ${worst.at}` : ''}; at most ${most}) over ${frames} frames, the Moon hand behind a numeral's chip in ${chips}`,
        )
      }
      // reduced motion: each change is one frame, the motion layer empty as it lands
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [label, to] of [
        ['reduced-sun', 'Sun'],
        ['reduced-sky', 'Sky'],
      ]) {
        await frame(to)()
        const nodes = await page.evaluate((k) => document.querySelector(`[data-inst="${k}"] svg.inst-svg [data-layer="motion"]`)?.childElementCount ?? 0, ID)
        ctx.check(nodes === 0 && (await shown())?.trim() === to, `${ID} ${label}: under reduced motion the change draws no in-between frame (${nodes} motion nodes)`)
        await frameStrip(ctx, ID, label, async () => undefined, 0, cold)
      }
      // R18: Play under reduced motion advances in whole days, once a second
      const line1 = () => page.evaluate((k) => [...document.querySelectorAll(`[data-inst="${k}"] svg.inst-svg text.orr-ro[data-line="1"]`)].map((t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')).join(' '), ID)
      const day = (s) => /\d{4}-\d{2}-\d{2}/.exec(s)?.[0] ?? null
      const time = (s) => /\d{4}-\d{2}-\d{2} (\d{2}:\d{2})/.exec(s)?.[1] ?? null
      await landed('before Play')
      const l0 = await line1()
      await page.locator(`[data-inst="${ID}"] .orr-play`).click()
      await page.clock.runFor(1000)
      await landed('after a second of Play')
      const l1 = await line1()
      await page.clock.runFor(1000)
      await landed('after two seconds of Play')
      const l2 = await line1()
      await page.locator(`[data-inst="${ID}"] .orr-play`).click()
      const days = [l0, l1, l2].map(day)
      const ms = days.map((d) => (d ? Date.parse(`${d}T00:00:00Z`) : NaN))
      ctx.check(
        ms[1] - ms[0] === 86_400_000 && ms[2] - ms[1] === 86_400_000 && time(l0) === time(l1) && time(l1) === time(l2),
        `R18: under reduced motion Play steps a whole day each second (${[l0, l1, l2].map((l) => `“${l}”`).join(' → ')})`,
      )
      // the Year scope (IN-orrery §13.5; review 2: the motion step had no Year case): the scope change is a cut, the
      // motion layer empty and no tween running as it lands, in both motion modes; under reduced motion Play steps
      // whole days in Year too (line 2 names the instant there)
      const scope = (label) => page.locator(SCOPE).locator('label', { hasText: new RegExp(`^${label}$`) }).click()
      const cut = () =>
        page.evaluate((k) => ({ nodes: document.querySelector(`[data-inst="${k}"] svg.inst-svg [data-layer="motion"]`)?.childElementCount ?? 0, running: window.__verify?.motion?.running ?? 0 }), ID)
      const yearDrawn = async (what) => {
        for (let waited = 0; waited <= 30_000; waited += 50) {
          if (await page.evaluate((k) => !!document.querySelector(`[data-inst="${k}"] svg.inst-svg path.orr-yr-sp[data-month]`), ID)) return landed(what)
          await page.waitForTimeout(50)
        }
        ctx.check(false, `${ID}: ${what}: the Year drawn within 30 s`)
      }
      const line2 = () => page.evaluate((k) => [...document.querySelectorAll(`[data-inst="${k}"] svg.inst-svg text.orr-ro[data-line="2"]`)].map((t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')).join(' '), ID)
      for (const reduced of [true, false]) {
        await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' })
        for (const to of ['Year', 'Day']) {
          await scope(to)
          const c = await cut()
          if (to === 'Year') await yearDrawn(`the Year scope${reduced ? ' under reduced motion' : ''}`)
          else await landed('back in the Day scope')
          const c2 = await cut()
          ctx.check(
            c.nodes === 0 && c.running === 0 && c2.nodes === 0 && c2.running === 0,
            `${ID} → ${to}${reduced ? ' under reduced motion' : ''}: the scope change is a cut (${c.nodes} and ${c2.nodes} motion nodes, ${c.running} and ${c2.running} tweens running)`,
          )
          // the cut's last frame is the cold render's, in the DOM and the pixels (a strip of 0 ms: no frame between)
          if (!reduced) await frameStrip(ctx, ID, `scope-${to.toLowerCase()}`, async () => undefined, 0, cold)
          if (to !== 'Year' || !reduced) continue
          const y0 = await line2()
          await page.locator(`[data-inst="${ID}"] .orr-play`).click()
          await page.clock.runFor(1000)
          await landed('after a second of Play in Year')
          const y1 = await line2()
          await page.clock.runFor(1000)
          await landed('after two seconds of Play in Year')
          const y2 = await line2()
          await page.locator(`[data-inst="${ID}"] .orr-play`).click()
          const ys = [y0, y1, y2].map(day).map((d) => (d ? Date.parse(`${d}T00:00:00Z`) : NaN))
          ctx.check(
            ys[1] - ys[0] === 86_400_000 && ys[2] - ys[1] === 86_400_000 && time(y0) === time(y1) && time(y1) === time(y2),
            `R18 in Year: under reduced motion Play steps a whole day each second (${[y0, y1, y2].map((l) => `“${l}”`).join(' → ')})`,
          )
        }
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.locator(`[data-inst="${ID}"] svg.inst-svg [data-hit="dial"]`).focus()
      await page.keyboard.press('n')
      await settle('at rest at the end')
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.clock.resume()
    }
    await backOn(ctx, startedOn)
  })
}
