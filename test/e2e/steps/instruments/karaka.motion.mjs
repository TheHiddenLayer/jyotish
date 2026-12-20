/**
 * T-MOTION of the Kāraka Ladder (S11; docs/spec/redesign/IN-karaka.md §4; INSTRUMENTS-PORT §4.7), under Playwright's
 * clock, paused: Show how through its five steps by D (DERIVE, `--dur-explain`), D from step 5 back to rest (instant),
 * ⇧D back a step and esc to rest (DERIVE), a DERIVE whose selection changes at half its time (the re-plan), and a
 * scheme change (SHIFT, `--dur-shift`). Each strip is shot at 0, 25,
 * 50, 75 and 100 % and its last frame is held to the cold render of a new mount (`coldMount`), in the DOM and in the
 * pixels. Under reduced motion each change is one discrete frame. The keys go to the card's Show how button, which
 * then lets the focus go, so no focus ring stands in the body the strips compare; the pointer is parked outside the
 * card before each strip, so no hover (a REVEAL, a row's wash) stands in one capture and not in the next.
 */
import { coldMount, frameStrip } from '../../lib/instruments.mjs'
import { REF, cardState, newChart, setScheme, toJaimini } from './karaka.mjs'
import { backOn, startTab } from './sandhi.mjs'

const ID = 'karaka'
const HOW = `[data-inst="${ID}"] button.kl-how`

/**
 * In the page: the ladder's birth lines (`.kl-t0`) drawn upright at full ink, by x, each as its vertical pieces, in the
 * motion layer (`motion`) or out of it; and the boxes of the texts the motion layer draws (any opacity above 0).
 */
function birthInk([k, motion]) {
  const svg = document.querySelector(`[data-inst="${k}"] svg.inst-svg`)
  if (!svg) return null
  const inMotion = (el) => !!el.closest('[data-layer="motion"]')
  const by = {}
  for (const el of svg.querySelectorAll('.kl-t0')) {
    if (inMotion(el) !== motion || (el.hasAttribute('opacity') && Number(el.getAttribute('opacity')) < 1)) continue
    const pcs =
      el.tagName === 'line'
        ? [[[Number(el.getAttribute('x1')), Number(el.getAttribute('y1'))], [Number(el.getAttribute('x2')), Number(el.getAttribute('y2'))]]]
        : (el.getAttribute('d') ?? '').split('M').filter(Boolean).map((seg) => seg.replace(/Z$/, '').split('L').map((q) => q.trim().split(/\s+/).map(Number)))
    for (const pc of pcs) {
      if (!pc.every((q) => Math.abs(q[0] - pc[0][0]) < 0.01)) continue
      const x = (Math.round(pc[0][0] * 100) / 100).toFixed(2)
      ;(by[x] ??= []).push([Math.min(...pc.map((q) => q[1])), Math.max(...pc.map((q) => q[1]))])
    }
  }
  const texts = motion
    ? [...svg.querySelectorAll('[data-layer="motion"] text')]
        .filter((t) => !t.hasAttribute('opacity') || Number(t.getAttribute('opacity')) > 0)
        .map((t) => {
          const b = t.getBBox()
          return [b.x, b.y, b.x + b.width, b.y + b.height]
        })
    : []
  return { by, texts }
}

/**
 * How far a text's rendered box may fall inside the box a scene breaks a line about, top and bottom: the kit's box is
 * Inter's em box, 0.969 em above the baseline and 0.242 em below it (kit/scene.ts `ASCENT`, `DESCENT`), and Chromium's
 * getBBox gives a text a box of its own (review 2 of the S11 wave 3, the fix's motion runs: the frame's 10 px
 * `+1 h 24 min`, faded over the birth line's break, read y 89.14–101.14 where the em box is 88.95–101.06, so the
 * break, 1.5 px about the em box, began 0.2 px above the rendered box's 1.5 px, and a 0.01 px check read it as bare).
 */
const FONT_BOX = 0.5

/**
 * The stretches of each birth line both rest poses draw (`a`, `b`: `birthInk` out of the motion layer) that a frame
 * (`f`, in it) leaves bare outside every text it draws there (1.5 px about each, as the scenes break a line, and
 * FONT_BOX more up and down), or the line not drawn at all: `[]` where it stands whole (review 2 of the S11 wave 3:
 * the Changes column's birth line, drawn at rest in both poses, blinked out at 50 % of the SHIFT; `bare`), and each
 * break under a text with that text's rendered box (`under`). A bare stretch names the texts the frame draws across the
 * line, if any, with their boxes.
 */
function birthGaps(a, b, f) {
  const out = []
  const under = []
  for (const [x, ia] of Object.entries(a.by)) {
    const ib = b.by[x]
    if (!ib) continue
    const lo = Math.max(Math.min(...ia.map((v) => v[0])), Math.min(...ib.map((v) => v[0])))
    const hi = Math.min(Math.max(...ia.map((v) => v[1])), Math.max(...ib.map((v) => v[1])))
    if (hi - lo < 1) continue
    const ink = f.by[x] ?? []
    if (!ink.length) {
      out.push(`x ${x}: not drawn`)
      continue
    }
    let bare = [[lo, hi]]
    for (const [u, v] of ink) bare = bare.flatMap(([s0, s1]) => [...(u > s0 ? [[s0, Math.min(s1, u)]] : []), ...(v < s1 ? [[Math.max(s0, v), s1]] : [])]).filter(([s0, s1]) => s1 - s0 > 0.01)
    const across = f.texts.filter((t) => t[0] - 1.5 <= Number(x) && Number(x) <= t[2] + 1.5)
    for (const [s0, s1] of bare) {
      const t = across.find((u) => u[1] - 1.5 - FONT_BOX <= s0 + 0.01 && s1 - 0.01 <= u[3] + 1.5 + FONT_BOX)
      if (t) under.push(`x ${x}: ${s0.toFixed(2)}–${s1.toFixed(2)} under a text at y ${t[1].toFixed(2)}–${t[3].toFixed(2)}`)
      else out.push(`x ${x}: ${s0.toFixed(1)}–${s1.toFixed(1)} bare${across.length ? `, the texts across it at y ${across.map((u) => `${u[1].toFixed(2)}–${u[3].toFixed(2)}`).join(', ')}` : ''}`)
    }
  }
  return { bare: out, under }
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)

  /** Runs the paused clock in 50 ms steps until the ladder's entry is audited (the kit's `settledOnClock`). */
  const settle = async (what) => {
    for (let ran = 0; ran <= 5000; ran += 50) {
      if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
      await page.clock.runFor(50)
    }
    ctx.check(false, `${ID}: ${what}: audited within 5 s of the clock`)
  }
  /** The pointer at the window's top-left corner, over no card and no control. */
  const park = () => page.mouse.move(1, 1)
  /**
   * A key on the Show how button (the card's keys reach it there), then the focus let go: the button's focus ring
   * stands 2 px into the card's body, which the strips compare with a cold render that has no focus.
   */
  const press = (key) => async () => {
    await park()
    await page.locator(HOW).focus()
    await page.keyboard.press(key)
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  }
  /**
   * The cold render: a new mount of the card (`coldMount`: Collapse, the cache emptied, Expand), which draws the state
   * the strip ends in (the Show how step and the scheme are the tab's), run on the clock until the entry is audited with
   * no layer pending (10 s of real time at most), then held to be a new mount: a first paint newer than the last
   * frame's, registered as a mount's. A view switch away and back only shows the same mount again in its <Activity>,
   * so a defect the commit leaves (a motion node, a hidden layer) would be held to itself (review 1 of the S11 wave 3).
   */
  const cold = async () => {
    const entry = () => page.evaluate((k) => {
      const e = window.__verify?.instruments?.[k]
      return e ? { seq: e.firstPaintSeq ?? 0, from: e.firstPaintFrom ?? null, pending: e.pending, waiting: !!document.querySelector(`.tab-panel:not([style*="none"]) .view-jaimini [data-inst="${k}"] [data-pending]`) } : null
    }, ID)
    const before = (await entry())?.seq ?? 0
    await coldMount(ctx, ID)
    const t0 = Date.now()
    let e = await entry()
    while (!(e && e.pending === false && !e.waiting) && Date.now() - t0 < 10_000) {
      await page.clock.runFor(50)
      e = await entry()
    }
    ctx.check(!!e && e.pending === false && !e.waiting, `${ID}: the cold mount is audited with no layer pending within 10 s`)
    ctx.check(!!e && e.seq > before && e.from === 'mount', `${ID}: the cold render is a new mount (first paint ${e?.seq ?? 'none'} after ${before}, ${e?.from ?? 'no entry'})`)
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
      // a vacant row's first word is `vacant:` (the companion's wording in its short form) or, narrow, `vacant`
      return { order: of('k').map((t) => t.textContent).join(' '), vacant: of('g').filter((t) => /^vacant:?$/.test(t.textContent ?? '')).map((t) => t.dataset.k).join(' ') }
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
      // a selection that changes while a tween runs re-plans it (IN-karaka §4; review 1 of the S11 wave 4: no strip
      // changed the selection or the shared hover mid-tween, so the re-plan was never reached): D from rest, and at half
      // the DERIVE's time the AK's graha selected on the Cara kāraka table (its button focused and Enter pressed, the
      // focus then let go, so no hover and no focus ring stands); the tween's frame at p = 1 and the last frame are the
      // cold render's, which draws the selection's wash at step 1, where a tween planned only from the washes it began
      // with would draw none
      const ak = await page.evaluate(() => document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini table.jm-kt tbody tr[data-k="AK"] button.jm-g')?.getAttribute('data-graha') ?? null)
      ctx.check(ak !== null, `${ID} select-mid: the table names the AK's graha (${ak ?? 'none'})`)
      const shared = () => page.evaluate((k) => window.__verify?.shared?.[k] ?? null, ID)
      await frameStrip(
        ctx,
        ID,
        'select-mid',
        async () => {
          await press('d')()
          await page.clock.runFor(dur.explain / 2)
          await page.locator(`.tab-panel:not([style*="none"]) .view-jaimini table.jm-kt button.jm-g[data-graha="${ak}"]`).first().focus()
          await page.keyboard.press('Enter')
          await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
        },
        dur.explain / 2,
        cold,
      )
      const sel = await shared()
      ctx.check((await cardState(ctx)).step === 1 && sel?.selection === JSON.stringify({ kind: 'graha', code: ak }) && sel?.hover === 'null', `${ID} select-mid: at step 1 with ${ak} selected and no hover (${JSON.stringify(sel)})`)
      // back to rest with no selection: the table's button again, then esc (a DERIVE run out on the clock)
      await page.locator(`.tab-panel:not([style*="none"]) .view-jaimini table.jm-kt button.jm-g[data-graha="${ak}"]`).first().focus()
      await page.keyboard.press('Enter')
      await press('Escape')()
      await page.clock.runFor(dur.explain + 64)
      await settle('at rest after the selection strip')
      const after = await shared()
      ctx.check((await cardState(ctx)).step === 0 && after?.selection === 'null', `${ID} select-mid: back at rest with no selection (${JSON.stringify(after)})`)
      // SHIFT: the rows re-sort once the recomputed chart is drawn (Settings → Cara kāraka scheme)
      await frameStrip(
        ctx,
        ID,
        'scheme-seven',
        async () => {
          scheme = 'sevenNoPitri'
          await setScheme(ctx, scheme)
          await park()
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
          await park()
          await pikVacant(false)
        },
        dur.shift,
        cold,
      )
      // each birth line both poses draw stands at full ink through a SHIFT, bare only under a text the frame draws there
      // (review 2 of the S11 wave 3: the Changes column's, broken about the nearest change's label in the eight-kāraka
      // pose alone, blinked out at 50 %), eight to seven and back
      for (const [to, vacant] of [
        ['sevenNoPitri', true],
        ['eight', false],
      ]) {
        const a = await page.evaluate(birthInk, [ID, false])
        scheme = to
        await setScheme(ctx, scheme)
        await park()
        await pikVacant(vacant)
        const frames = []
        let done = 0
        for (const pc of [25, 50, 75]) {
          const at = (dur.shift * pc) / 100
          await page.clock.runFor(at - done)
          done = at
          frames.push([pc, await page.evaluate(birthInk, [ID, true])])
        }
        await page.clock.runFor(dur.shift - done + 64)
        await settle(`at rest after the SHIFT to ${to}`)
        const b = await page.evaluate(birthInk, [ID, false])
        const both = Object.keys(a?.by ?? {}).filter((x) => b?.by[x])
        const got = frames.map(([pc, f]) => [pc, a && b && f ? birthGaps(a, b, f) : { bare: ['no drawing'], under: [] }])
        const gaps = got.flatMap(([pc, g]) => g.bare.map((x) => `${pc} %: ${x}`))
        const under = got.flatMap(([pc, g]) => g.under.map((x) => `${pc} %: ${x}`))
        ctx.check(both.length > 0 && gaps.length === 0, `${ID} SHIFT to ${to}: the birth lines both poses draw (x ${both.join(', ') || 'none'}) stand at full ink at 25, 50 and 75 %, bare only under a text the frame draws (${[...gaps.slice(0, 4), ...under].join('; ') || 'no break'})`)
      }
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
    await backOn(ctx, startedOn)
  })
}
