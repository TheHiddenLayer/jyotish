/**
 * T-MOTION of the Kakṣyā Field (S10; docs/spec/redesign/IN-kakshya.md §3; INSTRUMENTS-PORT §4.7), under Playwright's
 * clock, paused: Graha to Field and back at 1440, where Field holds in place (a MORPH, `--dur-morph`: the rings' radii
 * move along r, the angles stay). Each strip is shot at 0, 25, 50, 75 and 100 % and its last frame is held to the cold
 * render of a new mount (the kit's `coldMount`: Collapse, the cache emptied, Expand; the mode, the focus and the Stamp's
 * step kept), in the DOM and in the pixels; at the last frame no hover link stands in the field or the tables, and the
 * pointer is parked off the card after each action that clicks in it. Under reduced motion each change is one
 * discrete frame. The mode is switched by the card's segmented control, so no focus ring stands in the drawing the
 * strips compare. The step first sets the tab's focus graha to the Sun, so what it draws and says does not depend on the
 * steps run before it (the Aṣṭakavarga step leaves Saturn). A second G inside the MORPH turns it back (T1-05: `G` never
 * does nothing). A focus change in Graha
 * cross-fades the ring's marks over `--dur-fast` (a strip, and the opacities half-way); under reduced motion it is one
 * discrete change. The Stamp's first three steps (S10-AV3: appear, turn, drop) are strips of ≤ 480 ms each; under
 * reduced motion a step is one discrete change.
 */
import { coldMount, frameStrip } from '../../lib/instruments.mjs'
import { FROZEN, atRest, fieldFacts, focusGraha, toAv } from './kakshya.mjs'
import { backOn, startTab } from './sandhi.mjs'

const ID = 'kakshya'
const MODE = `[data-inst="${ID}"] [role="radiogroup"][aria-label="Slot field mode"]`
const SVG = `[data-inst="${ID}"] svg.inst-svg`
const VIEW = '.tab-panel:not([style*="none"]) .view-ashtakavarga'
const GRID_ROWS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
const LIVE = '.visually-hidden[aria-live="polite"][role="status"]'

/** In the page: the motion layer's nodes and the opacities they carry (a cross-fade's frame), and the mode control's pick. */
function motionFacts([svg, mode]) {
  const layer = document.querySelector(`${svg} [data-layer="motion"]`)
  return {
    nodes: layer?.childElementCount ?? 0,
    opacities: [...(layer?.querySelectorAll('[opacity]') ?? [])].map((n) => Number(n.getAttribute('opacity'))),
    shown: document.querySelector(`${mode} label.on`)?.textContent?.trim() ?? null,
  }
}

export async function run(ctx) {
  const page = ctx.page
  const startedOn = await startTab(ctx)

  /** Runs the paused clock in 50 ms steps until the field's entry is audited (the kit's `settledOnClock`). */
  const settle = async (what) => {
    for (let ran = 0; ran <= 5000; ran += 50) {
      if (await page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, ID)) return
      await page.clock.runFor(50)
    }
    ctx.check(false, `${ID}: ${what}: audited within 5 s of the clock`)
  }
  /** The pointer at the window's top-left corner, over no card, table or control. */
  const park = () => page.mouse.move(1, 1)
  /**
   * The mode by the card's segmented control, the pointer then parked: left on the control, a later scroll or layout
   * moved the field under it, and the browser's hover update linked a cell in the last frame alone (review 1 of wave 4,
   * run m1: `kx-on` over Venus's band at Cancer).
   */
  const mode = (label) => async () => {
    await page.locator(MODE).locator('label', { hasText: label }).click()
    await park()
  }
  /**
   * The cold render: a new mount of the card (`coldMount`: Collapse, the cache emptied, Expand; IK.md §16), which draws
   * the state the strip ends in (the mode, the focus and the selection are the tab's, the Stamp's step the card's,
   * kept while its body remounts), run on the clock until the entry is audited, then held to be a new mount: a first
   * paint newer than the last frame's, registered as a mount's. A view switch away and back only shows the same mount
   * again in its <Activity> (the kit's frameStrip contract; review 1 of wave 4). Called right after the last frame is
   * captured, it first holds that frame free of a hover link (the field's `kx-on`, the tables' `lk`), so a stray hover
   * fails under its own name rather than as a difference in pixels.
   */
  const cold = async () => {
    const links = await page.evaluate(
      ([v, k]) => ({ field: document.querySelectorAll(`${v} [data-inst="${k}"] svg.inst-svg .kx-on`).length, tables: document.querySelectorAll(`${v} table .lk`).length }),
      [VIEW, ID],
    )
    ctx.check(links.field === 0 && links.tables === 0, `${ID}: no hover link stands at the last frame (${links.field} in the field, ${links.tables} in the tables)`)
    const entry = () =>
      page.evaluate((k) => {
        const e = window.__verify?.instruments?.[k]
        return e ? { seq: e.firstPaintSeq ?? 0, from: e.firstPaintFrom ?? null, pending: e.pending } : null
      }, ID)
    const before = (await entry())?.seq ?? 0
    await coldMount(ctx, ID)
    const t0 = Date.now()
    let e = await entry()
    while (!(e && e.pending === false) && Date.now() - t0 < 10_000) {
      await page.clock.runFor(50)
      e = await entry()
    }
    ctx.check(!!e && e.pending === false, `${ID}: the cold mount is audited within 10 s`)
    ctx.check(!!e && e.seq > before && e.from === 'mount', `${ID}: the cold render is a new mount (first paint ${e?.seq ?? 'none'} after ${before}, ${e?.from ?? 'no entry'})`)
  }
  const head = (g) => page.locator(`${VIEW} table.avg tbody tr:nth-child(${GRID_ROWS.indexOf(g) + 1}) th button.avg-row`)

  await ctx.step('Kakṣyā Field motion: Graha to Field and back (MORPH) at 1440; reduced motion', async () => {
    await ctx.setWindow(1440, 900)
    await toAv(ctx, null)
    await atRest(ctx)
    await focusGraha(ctx, 'Su')
    const morph = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-morph')))
    ctx.check(morph > 0, `the motion token: MORPH ${morph} ms`)
    // I5: the strips at the instant every Kakṣyā step runs at (the pins and the next point those of FROZEN), Playwright's
    // clock paused a second on, and set back to the real time at the end for the motion steps after this one
    await page.clock.install({ time: new Date(FROZEN) })
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.clock.pauseAt(new Date(Date.parse(FROZEN) + 1000))
    try {
      await settle('at rest under the paused clock')
      for (const [label, to] of [
        ['morph-field', 'Field'],
        ['morph-graha', 'Graha'],
      ]) {
        await frameStrip(ctx, ID, label, mode(to), morph, cold)
        const f = await page.evaluate(fieldFacts)
        ctx.check(f.mode === to && !f.opened && f.rings.length === (to === 'Field' ? 7 : 1), `${ID} ${label}: ${f.mode} in place with ${f.rings.length} rings after the MORPH`)
      }
      // G, then G again 200 ms into the MORPH: the second turns it back from the frame on screen, the mode control shows
      // Graha from that press, and it lands in Graha on the focus graha's ring with Graha said (round 1 swallowed it: the
      // field landed in Field)
      {
        await page.locator(`${SVG} [tabindex="0"]`).first().focus()
        await page.keyboard.press('g')
        await page.clock.runFor(200)
        const first = await page.evaluate(motionFacts, [SVG, MODE])
        await page.keyboard.press('g')
        const second = await page.evaluate(motionFacts, [SVG, MODE])
        await page.clock.runFor(morph + 300)
        await settle('after G, G')
        const f = await page.evaluate(fieldFacts)
        const said = await page.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? '', LIVE)
        const g = f.rings[0]?.g
        ctx.check(
          first.nodes > 0 && first.shown === 'Field' && second.shown === 'Graha' && f.mode === 'Graha' && f.rings.length === 1 && g === 'Su' && said === 'Graha: the Sun’s ring',
          `${ID}: G, then G 200 ms into the MORPH: mid-way ${first.nodes} motion nodes, the control on ${first.shown}, then ${second.shown}; it lands in ${f.mode} (${f.rings.length} ring, ${g}), said “${said}”`,
        )
        await page.evaluate(() => (document.activeElement instanceof SVGElement ? document.activeElement.blur() : null))
      }
      // a focus change in Graha (a row head's hover, then its click): the ring's marks cross-fade over --dur-fast, half-way
      // the old ring's at 1 − q and the new ring's at q; the strip's last frame is the cold render
      {
        const fast = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-fast')))
        const g0 = (await page.evaluate(fieldFacts)).rings[0].g
        const other = GRID_ROWS.find((x) => x !== g0)
        await head(other).hover()
        await page.clock.runFor(fast / 2)
        const mid = await page.evaluate(motionFacts, [SVG, MODE])
        await page.clock.runFor(fast)
        await page.mouse.move(2, 2)
        await page.clock.runFor(fast + 50)
        await settle('after a row head hover')
        const fading = mid.opacities.filter((o) => o > 0.02 && o < 0.98)
        ctx.check(fast > 0 && mid.nodes > 0 && fading.length >= 2 && mid.opacities.some((o) => o > 0.5) && mid.opacities.some((o) => o < 0.5), `${ID}: hovering ${other}'s row head cross-fades the ring (--dur-fast ${fast} ms): half-way ${mid.nodes} motion nodes, ${fading.length} fading (${[...new Set(fading.map((o) => o.toFixed(2)))].join(', ')})`)
        await frameStrip(
          ctx,
          ID,
          'focus-fade',
          async () => {
            await head(other).click()
            await page.mouse.move(2, 2)
          },
          fast,
          cold,
        )
        const f = await page.evaluate(fieldFacts)
        ctx.check(f.mode === 'Graha' && f.rings[0]?.g === other, `${ID} focus-fade: ${other}'s ring drawn after the cross-fade (${f.rings[0]?.g})`)
        // the selection cleared by a second click on the row head, while the focus graha stays the one clicked (the
        // prastāra's graha), so the Stamp's strips and the reduced-motion strips below draw that graha's ring
        await head(other).click()
        await page.mouse.move(2, 2)
        await page.clock.runFor(fast + 50)
        await settle('the selection cleared')
      }
      // S10-AV3 the Stamp (IN-kakshya §16): its first three steps, each a strip (appear and drop DERIVE over --dur-explain,
      // the turn a MORPH over --dur-morph, each ≤ 480 ms: R6 as ratified), each step's last frame the cold render's
      {
        const explain = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-explain')))
        const stampBtn = page.locator(`[data-inst="${ID}"] button.kx-stamp`)
        // D from the drawing's focused sign, the focus then let go: the cold render holds no focus, so no frame draws its ring
        const stepD = async () => {
          await page.locator(`${SVG} [tabindex="0"]`).first().focus()
          await page.keyboard.press('d')
          await page.evaluate(() => (document.activeElement instanceof SVGElement ? document.activeElement.blur() : null))
        }
        const steps = []
        for (const [label, ms, act] of [
          [
            'stamp-appear',
            explain,
            async () => {
              await stampBtn.click()
              await park()
            },
          ],
          ['stamp-rotate', morph, stepD],
          ['stamp-drop', explain, stepD],
        ]) {
          await frameStrip(ctx, ID, label, act, ms, cold)
          const f = await page.evaluate(fieldFacts)
          steps.push(`${label} ${ms} ms: step ${f.stamp?.step}, ${f.pat.length} houses${f.drop.length ? `, ${f.drop[0].pieces} dropped` : ''}`)
        }
        ctx.check(explain > 0 && explain <= 480 && morph <= 480 && steps.length === 3, `${ID}: the Stamp's steps as strips, each ≤ 480 ms (${steps.join('; ')})`)
        await page.locator(`${SVG} [tabindex="0"]`).first().focus()
        await page.keyboard.press('Escape')
        await page.clock.runFor(50)
        await settle('the Stamp ended')
        await page.evaluate(() => (document.activeElement instanceof SVGElement ? document.activeElement.blur() : null))
      }
      // reduced motion: each change is one frame, the motion layer empty as it lands
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [label, to] of [
        ['reduced-field', 'Field'],
        ['reduced-graha', 'Graha'],
      ]) {
        await mode(to)()
        const nodes = await page.evaluate((k) => document.querySelector(`[data-inst="${k}"] svg.inst-svg [data-layer="motion"]`)?.childElementCount ?? 0, ID)
        const f = await page.evaluate(fieldFacts)
        ctx.check(nodes === 0 && f.mode === to, `${ID} ${label}: under reduced motion the change draws no in-between frame (${nodes} motion nodes; ${f.mode})`)
        await frameStrip(ctx, ID, label, async () => undefined, 0, cold)
      }
      // and a focus change is one discrete change: the hovered graha's ring at once, no motion node
      {
        const g0 = (await page.evaluate(fieldFacts)).rings[0].g
        const other = GRID_ROWS.find((x) => x !== g0)
        await head(other).hover()
        const m = await page.evaluate(motionFacts, [SVG, MODE])
        const f = await page.evaluate(fieldFacts)
        await page.mouse.move(2, 2)
        ctx.check(m.nodes === 0 && f.rings[0]?.g === other, `${ID} reduced-focus: under reduced motion a row head's hover draws ${f.rings[0]?.g}'s ring at once (${m.nodes} motion nodes)`)
      }
      // and each Stamp step is one discrete change (the step at once, no motion node), Esc ending it
      {
        await page.locator(`[data-inst="${ID}"] button.kx-stamp`).click()
        await page.locator(`${SVG} [tabindex="0"]`).first().focus()
        await page.keyboard.press('d')
        const m = await page.evaluate(motionFacts, [SVG, MODE])
        const f = await page.evaluate(fieldFacts)
        await page.keyboard.press('Escape')
        await page.evaluate(() => (document.activeElement instanceof SVGElement ? document.activeElement.blur() : null))
        ctx.check(m.nodes === 0 && f.stamp?.step === '2' && f.pat.length === 12, `${ID} reduced-stamp: under reduced motion a Stamp step lands at once (step ${f.stamp?.step}, ${m.nodes} motion nodes)`)
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await settle('at rest at the end')
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.clock.resume()
      await page.clock.setSystemTime(new Date())
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    }
    await atRest(ctx)
    await backOn(ctx, startedOn)
  })
}
