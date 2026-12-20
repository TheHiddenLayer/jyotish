/**
 * T1-06 Sandhi Ladder (S12; docs/spec/redesign/IN-sandhi.md; INSTRUMENTS-PORT §6.4): the Overview's Sandhi state on
 * charts made through the intake sheet: the reference Chennai chart at ±15 min, the Tromsø chart beyond the polar
 * limit, and the Chennai date with the time unknown. The card's plan size and its default rows; T-TIME read from the
 * drawn edges; the keys; the trial off the bus on another view; T-EQ through the trial chart (BT6) on the default rows
 * at t₀, at the flips either side of it, 10 s before one and at ±U, and over the sixteen; the 2A-4 layers (BT5's tick
 * readings at every window against `wallAt`, BT2's part names, T-EQ beyond ±U over BT1's lists); T-LINK both ways, a press in
 * a lane included; the Esc chain and the saved chart untouched; S12-A2 (a drag in whole seconds) and S12-A3 at every
 * height where the body scrolls; then the kit's audits, Copy as text, T-TRAD, the collapsed control row, Expand painting
 * the settled card from its first frame (at 1366 × 768 and 1440 × 900), T-IDLE,
 * T-PERF with T1-06's own budgets, the warm switch back to the Overview off t₀ (an `<Activity>` shows it again), the
 * cold view switches at t₀ and off t₀ (the trial chart, BT6, timed from the key), the polar and unknown-time layouts with the day
 * ladder's T-STATE, the other clocks of a Bombay birth before 1956, Devanagari numerals and state coverage. It opens
 * the state from ⌘K, from the intake Sensitivity strip's Expand and from the chart header's Time chip. The view switch
 * (R-R; SCOPE C59, C60) is timed from the chip, the number key and Expand, each p95 of 20 presses alone and with host B
 * busy (the kit's cache hook empties the cache before each press, so BT1 and BT5 are pending at the paint and their
 * landings timed); each Expand press makes a chart, whose computation is the named slow request `the chart`
 * (IN-sandhi §8, §11).
 *
 * One Sandhi card is open at a time: a chart tab's panels stay in the DOM while hidden, and the kit's helpers read the
 * first `[data-inst="sandhi"]`, so a step closes the card before it shows another chart tab. The chart and card helpers
 * are exported for sandhi.motion.mjs.
 */
import { readFileSync } from 'node:fs'
import {
  PERF_BUDGET,
  REDUCED_HEIGHTS,
  a11yTabStops,
  auditInstrument,
  axTree,
  copyEqualsSpoken,
  devStrings,
  focusSweep,
  freshTab,
  hostBLoad,
  idle,
  p95,
  perf,
  pressCopy,
  registry,
  scanNoon,
  settled,
  settledShot,
  stateCoverage,
  traditionManifest,
  valueOf,
  viewSwitch,
  writeCaptures,
} from '../../lib/instruments.mjs'
import { settledRead } from '../../lib/harness.mjs'

export const ID = 'sandhi'
export const CARD = `[data-inst="${ID}"]`
const PROBE = `${CARD} svg.inst-svg [data-hit="probe"]`
const CLOSE = `${CARD} button[aria-label="Close Sandhi Ladder"]`
const SHEET = '.view-birthform .bf-sheet'
const REF = 'E2E Sandhi Chennai 1987'
const POLAR = 'E2E Sandhi Tromsø 1995'
const UNKNOWN = 'E2E Sandhi Chennai, time unknown'
const BOMBAY = 'E2E Sandhi Bombay 1950'
/** The second chart T-STATE covers (test/fixtures/instrument-states.json `secondChart`, the kit's `secondChart()`), saved under this name. */
const SECOND = 'E2E Sandhi Delhi 2000 (second chart)'
const MIN = 60_000
const U = 15 * MIN
/**
 * The chart's own first-paint budget (NORTH-STAR B6: open chart to first chart paint, cold, the engine's work and the
 * vault's), ms: the figure of Expand's named slow request, the chart's computation and save (SCOPE C60).
 */
const CHART_FIRST_PAINT_MS = 100
/** The ṣoḍaśavarga in chart varga order (IN-sandhi §2: slot 3's ties). */
const SHODASHA = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
/** The label language's three radios (the view bar's segmented control on the Overview). */
const LABEL_RADIOS = ['English', 'IAST', 'देवनागरी']
/**
 * The navāṃśa, daśāṃśa and akṣavedāṃśa parts (BPHS 6.12–14, 6.31–32), the engine's spelling to the IAST the app writes
 * (IN-sandhi §3): the reference chart's default rows (D9, D10 and slot 3's D45), which the BT2 checks read. A part
 * outside the table fails them.
 */
const PART_IAST = { Deva: 'Deva', Manushya: 'Manuṣya', Rakshasa: 'Rākṣasa', Indra: 'Indra', Agni: 'Agni', Yama: 'Yama', Varuna: 'Varuṇa', Vayu: 'Vāyu', Kubera: 'Kubera', Isana: 'Īśāna', Brahma: 'Brahmā', Anantha: 'Ananta', Siva: 'Śiva', Vishnu: 'Viṣṇu' }

/**
 * sandhi/model.ts `offsetSec`, the words a trial offset is written in on the card and the slots (`+2:33`): truncated
 * toward t₀ to the second, under a second before t₀ `−0:00` (IN-sandhi §5).
 */
function offsetSec(ms) {
  const t = Math.trunc(ms / 1000) * 1000
  if (t === 0 && ms < 0) return '−0:00'
  const sign = t < 0 ? '−' : '+'
  const a = Math.abs(t)
  const h = Math.floor(a / 3_600_000)
  const m = Math.floor((a % 3_600_000) / 60_000)
  const s = String(Math.floor((a % 60_000) / 1000)).padStart(2, '0')
  return h ? `${sign}${h}:${String(m).padStart(2, '0')}:${s}` : `${sign}${m}:${s}`
}
const trialMark = (ms) => (ms === 0 ? null : `Trial ${offsetSec(ms)}`)
/** Slot 3's varga (IN-sandhi §2): among the sixteen, D1 and D9 excluded, the nearest listed edge to t₀, ties in chart varga order. */
function slot3Of(s) {
  let best = null
  for (const v of SHODASHA) {
    if (v === 'D1' || v === 'D9') continue
    const f = s.facts.find((x) => x.fact === 'lagna' && x.varga === v)
    for (const at of [f.prevMs, f.nextMs]) if (at !== null && (best === null || Math.abs(at) < Math.abs(best.at))) best = { v, at }
  }
  return best
}
/**
 * The text baseline of each slot heading's varga key (`.vn-name > b`), viewport px: a 0 × 0 inline-block set on the
 * key's baseline for the read and taken out at once. The three keys stand on one baseline whatever each name shows
 * (IN-sandhi §2; S12 review 1 of wave 3: in a trial at 1440 the D45 key alone stood a device row lower, shot 337).
 */
const slotKeyBaselines = (ctx) =>
  ctx.page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    return [...panel.querySelectorAll('.view-overview .slots .slot')].flatMap((slot) => {
      const b = slot.querySelector('.chart-h .vn-name > b')
      if (!b) return []
      const key = b.textContent
      const at = document.createElement('span')
      at.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
      b.appendChild(at)
      const y = at.getBoundingClientRect().bottom
      at.remove()
      return [{ key, y }]
    })
  })
const oneBaseline = (keys) => keys.length === 3 && Math.max(...keys.map((k) => k.y)) - Math.min(...keys.map((k) => k.y)) <= 0.05
const baselinesSaid = (keys) => keys.map((k) => `${k.key} ${k.y.toFixed(2)}`).join(', ')

/**
 * Slot 3's heading note (IN-sandhi §2): its words, its title, whether it stands whole in its heading row, clear of the
 * row's other items (never an ellipsis, never cut), and whether every other item of the row stands whole in it (where
 * the note is left out). Where it is left out it is hidden (no empty box, no gap: the row's last shown item ends flush
 * at the row's content edge, `flush`), and the slot's chart name (its drawing's title) carries the rule (C21).
 */
const slot3Note = (ctx) =>
  ctx.page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const slot = panel.querySelectorAll('.view-overview .slots .slot')[2]
    const n = [...(slot?.querySelectorAll('.h-note') ?? [])].find((x) => !x.classList.contains('ov-trial'))
    if (!n) return null
    const r = n.getBoundingClientRect()
    const rowEl = n.parentElement
    const row = rowEl.getBoundingClientRect()
    const others = [...rowEl.children].filter((k) => k !== n && !k.classList.contains('vn-grow')).map((k) => k.getBoundingClientRect())
    const shown = [...rowEl.children].filter((k) => k.getClientRects().length > 0)
    const end = row.right - parseFloat(getComputedStyle(rowEl).paddingRight) - parseFloat(getComputedStyle(rowEl).borderRightWidth)
    const vn = rowEl.querySelector('.vn-name')
    return {
      text: n.textContent,
      heading: [...rowEl.children].filter((k) => k.getClientRects().length > 0).map((k) => k.textContent.replace(/\s+/g, ' ').trim()).join('  '),
      key: vn?.querySelector('b')?.textContent ?? '',
      shown: !vn ? 'absent' : vn.querySelector('.deva') ? 'whole' : vn.querySelector('[lang="sa-Latn"]') ? 'without its Devanagari' : 'its key alone',
      hidden: n.hidden && n.getClientRects().length === 0,
      name: slot.querySelector('figure.chart svg.chart-svg > title')?.textContent ?? '',
      flush: Math.round((end - shown.at(-1).getBoundingClientRect().right) * 10) / 10,
      title: n.getAttribute('title') ?? '',
      whole: n.scrollWidth <= n.clientWidth && r.left >= row.left - 0.5 && r.right <= row.right + 0.5 && !others.some((k) => k.right > r.left + 0.5 && k.left < r.right - 0.5),
      rowWhole: others.every((k) => k.left >= row.left - 0.5 && k.right <= row.right + 0.5),
      // the room the row leaves the note (Overview FitHNote's sum), the last rung's width in the note's face, and the
      // room the name's Devanagari takes (its width, its margin and the name's gap)
      free: Math.round((n.parentElement.clientWidth - others.reduce((w, k) => w + k.width, 0) - (parseFloat(getComputedStyle(n.parentElement).columnGap) || 0) * (n.parentElement.children.length - 1)) * 10) / 10,
      need: (() => {
        const g = document.createElement('canvas').getContext('2d')
        g.font = getComputedStyle(n).font
        return Math.round(g.measureText('nearest flip').width * 10) / 10
      })(),
      deva: (() => {
        const d = n.parentElement.querySelector('.vn-name > .deva')
        return d ? Math.round((d.getBoundingClientRect().width + parseFloat(getComputedStyle(d).marginLeft) + parseFloat(getComputedStyle(d.parentElement).columnGap)) * 10) / 10 : 0
      })(),
    }
  })
/**
 * Each slot's shown heading notes (the trial mark, the method, slot 3's note), as they stand: whether each is whole,
 * inside its heading row and its slot's card, never cut, clear of the row's other items (IN-sandhi §2), and how far it
 * stands past the row's or the card's edge.
 */
const slotHeadNotes = (ctx) =>
  ctx.page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    return [...panel.querySelectorAll('.view-overview .slots .slot')].flatMap((slot) => {
      const id = slot.querySelector('figure.chart')?.getAttribute('data-chart-id') ?? '?'
      const card = slot.getBoundingClientRect()
      return [...slot.querySelectorAll('.chart-h .h-note')]
        .filter((n) => n.getClientRects().length > 0)
        .map((n) => {
          const r = n.getBoundingClientRect()
          const rowEl = n.parentElement
          const row = rowEl.getBoundingClientRect()
          const others = [...rowEl.children].filter((k) => k !== n && !k.classList.contains('vn-grow') && k.getClientRects().length > 0).map((k) => k.getBoundingClientRect())
          return {
            id,
            text: n.textContent,
            past: Math.round(Math.max(r.right - row.right, r.right - card.right, row.left - r.left) * 100) / 100,
            whole: n.scrollWidth <= n.clientWidth && r.left >= row.left - 0.5 && r.right <= row.right + 0.5 && r.right <= card.right + 0.5 && !others.some((k) => k.right > r.left + 0.5 && k.left < r.right - 0.5),
          }
        })
    })
  })
/** The inspector's Trial time section (IN-sandhi §2a), as it reads: null where it is not drawn. */
const TRIAL_SEC = 'aside.inspector section.ins-sec[data-sec="sandhi.trialTime"]'
const trialSection = (ctx) =>
  ctx.page.evaluate((sel) => {
    const s = document.querySelector(sel)
    if (!s) return null
    const back = [...s.querySelectorAll('button')].find((b) => b.textContent === 'Back to t₀')
    return {
      h: s.querySelector('h2')?.textContent ?? '',
      r: s.querySelector('.sl-ins-r')?.textContent ?? '',
      trial: !!s.querySelector('.sl-ins-r.sl-ins-trial'),
      p: s.querySelector('.sl-ins-p')?.textContent ?? null,
      pins: [...s.querySelectorAll('.sl-ins-pins > *')].map((x) => x.textContent),
      backOff: back?.getAttribute('aria-disabled') === 'true',
      backOpacity: back ? getComputedStyle(back).opacity : null,
    }
  }, TRIAL_SEC)
/** The Sandhi card's plan size at the reference viewports (IN-sandhi §2): the reference chart's four default Lagna rows. */
const PLAN = { 1440: { w: 1100, h: 311, body: 235 }, 1280: { w: 940, h: 311, body: 235 } }
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** An offset as the card writes it (`−1:24:27`, `+26:09`), in ms; NaN for any other words. */
function msOfOffset(t) {
  const m = /^([−+])(\d+(?::\d\d){1,2})$/.exec(t)
  if (!m) return Number.NaN
  const v = m[2].split(':').reduce((a, x) => a * 60 + Number(x), 0) * 1000
  return m[1] === '−' ? -v : v
}

/**
 * The plot's pointer title over a stretch of a row (SCOPE C36, IN-sandhi §4: no stretch draws a `<title>`), read
 * against what the page draws and says apart from it. The stretch is the row's `k`-th fill in x order, or (`'rec'`) the
 * one under the recorded value's words; the pointer stands at its middle (`'mid'`), over its words (`'words'`), or a
 * number of px left of its right end. Returns the title and every way it disagrees with the page: its head is not the
 * row's name and the stretch's value as the row's spoken line says them, an end is not the fill's end read back
 * through the frame `sl` (truncated toward t₀ to the second: within 1 s), or `· as recorded` stands where the spoken
 * line's stretch is not the recorded one, or the reverse.
 */
async function hoverTitle(ctx, row, k, at) {
  const page = ctx.page
  const def = (await registry(ctx, ID)).frameDefs.sl
  const jd0 = (def.f.t0 + def.f.t1) / 2
  const f = await page.evaluate(
    ({ card, row, k, at }) => {
      const rects = [...document.querySelectorAll(`${card} svg.inst-svg rect[data-row="${row}"]:is(.inst-seg-a, .inst-seg-b, .sl-unl)`)].sort((a, b) => Number(a.getAttribute('x')) - Number(b.getAttribute('x')))
      const span = (r) => [Number(r.getAttribute('x')), Number(r.getAttribute('x')) + Number(r.getAttribute('width'))]
      const texts = [...document.querySelectorAll(`${card} svg.inst-svg text.sl-v[data-row="${row}"]`)]
      const rec = texts.find((t) => t.classList.contains('sl-v-rec'))
      const i = k === 'rec' ? rects.findIndex((r) => rec && span(r)[0] <= Number(rec.getAttribute('x')) && Number(rec.getAttribute('x')) < span(r)[1]) : k
      const r = rects[i]
      if (!r) return null
      const [x0, x1] = span(r)
      const words = texts.find((t) => x0 <= Number(t.getAttribute('x')) && Number(t.getAttribute('x')) < x1) ?? null
      const b = r.getBoundingClientRect()
      const wb = words?.getBoundingClientRect()
      const pt = at === 'mid' ? [b.left + b.width / 2, b.top + b.height / 2] : at === 'words' ? (wb ? [wb.left + wb.width / 2, wb.top + wb.height / 2] : null) : [b.right - at, b.top + b.height / 2]
      return { i, x0, x1, pt, line: document.querySelector(`${card} .sl-row[data-row="${row}"]`)?.getAttribute('aria-label') ?? '', n: rects.length }
    },
    { card: CARD, row, k, at },
  )
  if (!f || !f.pt) return { title: null, bad: [`${row}: no stretch ${k} with ${at === 'words' ? 'words' : 'a fill'} to hover`] }
  await page.mouse.move(f.pt[0], f.pt[1])
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const title = await page.locator(`${CARD} .sl-plot`).getAttribute('title')
  const bad = []
  const said = /^(.+?), ±[^:(]*?(?: \([^)]*\))*: (.*)$/.exec(f.line)
  const items = said ? said[2].split('; ') : []
  const item = items[f.i] ?? ''
  if (!said || items.length !== f.n) bad.push(`the row's spoken line has ${items.length} stretches, the drawing ${f.n} (“${f.line}”)`)
  const t = /^(.+?) from (.+?) until (.+?)(?: · (.+))?$/.exec(title ?? '')
  if (!t) return { title, bad: [...bad, `“${title}” is not a stretch's title`] }
  if (said && t[1] !== `${said[1]} ${item.split(', ')[0]}`) bad.push(`its head “${t[1]}” is not the row's name and the spoken stretch's value (“${said[1]} ${item.split(', ')[0]}”)`)
  for (const [word, x] of [
    [t[2], f.x0],
    [t[3], f.x1],
  ]) {
    const ms = (valueOf(def, [x, 0]) - jd0) * 86_400_000
    const got = msOfOffset(word.replace(/^(before|after) /, '').replace(/ or earlier$/, ''))
    if (!(Math.abs(got - ms) < 1001 && Math.abs(got) <= Math.abs(ms) + 1)) bad.push(`its end “${word}” is not the fill's end at ${offsetSec(ms)} (read back through the frame sl)`)
  }
  if ((t[4] ?? '').includes('as recorded') !== item.includes(', as recorded')) bad.push(`its “as recorded” does not match the spoken stretch (“${item}”)`)
  return { title, bad }
}

/** The chart tab of a name (its accessible name is the name, then `, birth time …` when one is recorded). */
export const chartTab = (ctx, name) => ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(`^${escapeRe(name)}(,|$)`) })

/**
 * Back on the chart tab a step began on (`startedOn`, its exact name), checked: a chart tab activates in a transition
 * (AppShell's activate), so the selected tab is read once the click's tab is selected, at most 5 s, never at once (the
 * read at once saw the tab the last close left showing: detail-QA round 1, overview-14).
 */
export async function backOn(ctx, startedOn) {
  if (!startedOn) {
    ctx.check(false, 'back on the chart the step began on: no start tab was read')
    return
  }
  const tabs = ctx.page.getByRole('tablist', { name: 'Open charts' })
  const want = { name: startedOn, exact: true }
  await tabs.getByRole('tab', want).click()
  await tabs
    .getByRole('tab', { ...want, selected: true })
    .waitFor({ timeout: 5000 })
    .catch(() => undefined)
  const on = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
  ctx.check(on === startedOn, `back on ${startedOn} (the selected tab: ${on})`)
}

/**
 * The chart tab a step begins on (its exact name), read once the selection has settled (SCOPE C168): a chart tab
 * activates in a transition (AppShell's activate), so a read straight after the last step's click can name the tab it
 * is leaving (detail-QA round 2, r2-22: 13 such reads in 20 named it). Two reads that agree `SETTINGS_SETTLE_MS` apart
 * (the harness's `settledRead`).
 */
export function startTab(ctx) {
  const selected = ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { selected: true })
  return settledRead(
    () => selected.getAttribute('aria-label'),
    (ms) => ctx.page.waitForTimeout(ms),
  )
}

/**
 * A chart through the intake sheet: name, date, time (none when unknown), place and its zone, the uncertainty; with
 * `keepZone`, the historical dialog an Indian birth before 1956 raises (astro-core §4.5) keeps the zone's offset.
 */
export async function newChart(ctx, o) {
  const page = ctx.page
  await page.getByRole('button', { name: 'New chart' }).first().click()
  await page.locator(SHEET).waitFor()
  const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.count()) await clear.click()
  await page.locator('#bf-name').fill(o.name)
  await page.locator('#bf-date').fill(o.date)
  if (o.time) await page.locator('#bf-time').fill(o.time)
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially(o.place, { delay: 30 })
  const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: o.place }).filter({ hasText: o.tz }).first()
  await opt.waitFor()
  await opt.click()
  await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: o.acc, exact: true }).click()
  await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
  if (o.keepZone) await page.getByRole('button', { name: /^Keep / }).click()
  await page.locator('.chart-header .chart-name', { hasText: o.name }).waitFor()
}

/** The intake sheet's Sensitivity strip's `Expand` (IN-sandhi §2). */
const EXPAND = `${SHEET} button[aria-label="Expand to the Sandhi Ladder"]`

/**
 * The intake sheet opened and filled as `newChart` fills it, up to its Sensitivity strip's `Expand`, drawn once the
 * sheet's sensitivity preview is fresh.
 */
async function fillIntake(ctx, o) {
  const page = ctx.page
  await page.getByRole('button', { name: 'New chart' }).first().click()
  await page.locator(SHEET).waitFor()
  const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.count()) await clear.click()
  await page.locator('#bf-name').fill(o.name)
  await page.locator('#bf-date').fill(o.date)
  await page.locator('#bf-time').fill(o.time)
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially(o.place, { delay: 30 })
  const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: o.place }).filter({ hasText: o.tz }).first()
  await opt.waitFor()
  await opt.click()
  await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: o.acc, exact: true }).click()
  await page.locator(`${SHEET} .sens-sec:not(.stale)`).waitFor()
  await page.locator(EXPAND).waitFor()
}

/**
 * The intake sheet filled (`fillIntake`), then its `Expand` pressed instead of the primary button (IN-sandhi §2): the
 * sheet submits and the chart's tab opens on the Overview in the Sandhi state. Returns the card's mount-to-paint figure.
 */
async function expandChart(ctx, o) {
  const page = ctx.page
  await fillIntake(ctx, o)
  await page.evaluate((k) => {
    if (window.__verify?.instruments) delete window.__verify.instruments[k]
  }, ID)
  await page.locator(EXPAND).click()
  await page.locator('.chart-header .chart-name', { hasText: o.name }).waitFor()
  await page.locator(CARD).waitFor()
  await page.waitForFunction((k) => window.__verify?.instruments?.[k]?.firstPaintMs != null, ID)
  return page.evaluate((k) => ({ mountToPaint: window.__verify.instruments[k].firstPaintMs }), ID)
}

/** Closes the Sandhi card where one is open (its × sets the trial to t₀ and clears the selection). */
export async function closeCard(ctx) {
  if (await ctx.page.locator(CLOSE).count()) {
    await ctx.page.locator(CLOSE).click()
    await ctx.page.locator(CARD).waitFor({ state: 'detached' })
  }
}

/**
 * The second chart's tab (T-STATE, ruling I7): the fixture's input saved under SECOND through the app's API (as the
 * Bhāveśa step saves it), then its tab opened afresh on the Overview, the Sandhi card of the tab shown before closed
 * first. Returns its name.
 */
async function secondChartTab(ctx) {
  await closeCard(ctx)
  const input = { ...JSON.parse(readFileSync(new URL('../../../fixtures/instrument-states.json', import.meta.url), 'utf8')).secondChart.input, name: SECOND }
  const err = await ctx.page.evaluate(async (inp) => {
    const api = window.jyotish
    if ((await api.listCharts()).value?.some((c) => c.name === inp.name)) return null
    const s = (await api.getSettings()).value
    const r = await api.computeChart({ input: inp, settings: s.calc })
    if (!r.ok) return r.error.message
    const t = r.value.time
    const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
    const sv = await api.saveChart({ input: inp, resolved, settings: s.calc })
    return sv.ok ? null : sv.error.message
  }, input)
  ctx.check(err === null, `${ID}: the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  if (await chartTab(ctx, SECOND).count()) await toChart(ctx, SECOND)
  else await freshTab(ctx, SECOND, { section: 'overview' })
  await ctx.page.locator('.chart-header .chart-name', { hasText: SECOND }).waitFor()
  return SECOND
}

/** The sign abbreviations the app writes (shared/constants/labels.ts `SIGN_NAMES`), by label script, for reading a title. */
const SIGN_ABBR = {
  en: ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'],
  hi: ['मे', 'वृष', 'मि', 'कर्क', 'सिं', 'कन्या', 'तु', 'वृश्चि', 'ध', 'मक', 'कुं', 'मी'],
}

/**
 * The unknown time's Moon rāśi as the day ladder and the Grahas table show it (T-EQ, T-STATE): the signs the ladder's
 * Moon rāśi stretches draw, in time order (each stretch's `data-value`), with their left edges; and the signs the
 * Moon's row of the Grahas table starts and ends the birth day in, read from its longitude's title (`Sidereal
 * longitude over the birth day Cn 16°28′ → Cn 28°23′`, in the labels' script), null where it does not read so.
 */
async function moonDayShown(ctx) {
  const drawn = await ctx.page.evaluate(
    (card) =>
      [...document.querySelectorAll(`${card} svg.inst-svg rect[data-row="moonSign"]:is(.inst-seg-a, .inst-seg-b)`)]
        .map((e) => ({ x: Number(e.getAttribute('x')), v: e.hasAttribute('data-value') ? Number(e.getAttribute('data-value')) : null }))
        .sort((a, b) => a.x - b.x),
    CARD,
  )
  const title = (await ctx.page.locator('.tab-panel:visible .view-overview .panel.lower button.row-btn[data-graha="Mo"]').first().locator('xpath=ancestor::tr').locator('.lon').getAttribute('title')) ?? ''
  const m = /over the birth day (.+?) → (.+)$/.exec(title)
  const signOf = (end) => {
    const ab = end.trim().split(/[\s0-9०-९]/)[0]
    const i = [SIGN_ABBR.en.indexOf(ab), SIGN_ABBR.hi.indexOf(ab)].find((k) => k >= 0)
    return i ?? null
  }
  return { signs: drawn.map((d) => d.v), xs: drawn.map((d) => d.x), table: m ? { from: signOf(m[1]), to: signOf(m[2]) } : null, title }
}

/**
 * The unknown time's Moon rāśi T-EQ, its failures in words (none: it holds), `shown` from `moonDayShown` against the
 * engine's day (`eng`: its `signs` in time order, and the signs the Moon's day arc starts and ends in, `from` and
 * `to`): the drawn signs are the engine's, in order; the first is the sign the table's day arc starts in and the
 * engine's arc's start, the last the one it ends in and the arc's end.
 */
function moonDayBad(shown, eng) {
  const bad = []
  if (eng === null) return ['no engine day']
  if (JSON.stringify(shown.signs) !== JSON.stringify(eng.signs)) bad.push(`the stretches draw signs ${shown.signs.join(', ')}, the engine ${eng.signs.join(', ')}`)
  if (shown.table === null || shown.table.from === null || shown.table.to === null) bad.push(`the table's title is not read (“${shown.title}”)`)
  else {
    if (shown.signs[0] !== shown.table.from || shown.table.from !== eng.from) bad.push(`the first stretch draws ${shown.signs[0]}, the table's arc starts in ${shown.table.from}, the engine's in ${eng.from}`)
    if (shown.signs[shown.signs.length - 1] !== shown.table.to || shown.table.to !== eng.to) bad.push(`the last stretch draws ${shown.signs[shown.signs.length - 1]}, the table's arc ends in ${shown.table.to}, the engine's in ${eng.to}`)
  }
  return bad
}

/**
 * T-EQ for state coverage (INSTRUMENTS §1.14 T-STATE: T-EQ holds for a second chart, under Devanagari labels, an
 * unknown time, a polar place and reduced motion; IN-sandhi §8). With a known time, at t₀ and at +1:00 (`→`), every
 * slot reads the probe's trial mark and draws the engine's chart at the probe, and the rows show the same: each varga
 * slot's Lagna its row's value where the row lists one (beyond the polar limit no Lagna row does), the D1 slot's and
 * the Candra slot's Moon the Moon rāśi row's. With the time unknown (no probe), the day ladder's Moon rāśi stretches
 * run from the sign the Grahas table's day arc starts in to the one it ends in, and the table says that arc.
 */
async function stateTeq(ctx, name, where) {
  const page = ctx.page
  if (!(await page.locator(PROBE).count())) {
    const eng = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: {} })
      const ut = r.ok ? r.value.unknownTime : null
      if (!ut) return null
      const a = ut.arcs.Mo
      const sign = (lon) => Math.floor((((lon % 360) + 360) % 360) / 30)
      return { from: sign(a.startLon), to: sign(a.endLon), signs: ut.moonSigns.map((m) => m.value), edges: ut.moonSigns.slice(1).map((m) => m.start) }
    }, name)
    // each drawn stretch's sign (its `data-value`) and edge through the frame `day`, against the engine's and the
    // Grahas table's day arc as the table writes it (S12 review 2 of wave 4: the check compared the engine with itself)
    const mo = await moonDayShown(ctx)
    const dayDef = (await registry(ctx, ID)).frameDefs.day
    const off = eng && dayDef && mo.xs.length === eng.signs.length ? mo.xs.slice(1).map((x, i) => Math.abs(valueOf(dayDef, [x, 0]) - eng.edges[i]) * 86_400) : null
    const bad = moonDayBad(mo, eng)
    ctx.check(
      off !== null && off.every((o) => o <= 1) && bad.length === 0,
      `T-EQ, ${where}: the day ladder's ${mo.signs.length} Moon rāśi stretches draw signs ${mo.signs.join(', ')} (the engine's ${eng ? eng.signs.join(', ') : '?'}), ${off === null ? 'edges not read' : off.length ? `each edge within ${Math.max(...off).toFixed(2)} s through the frame day` : 'one stretch over the day'}, from the sign the Grahas table's day arc starts in to the one it ends in (the table ${mo.table ? `${mo.table.from} → ${mo.table.to}` : 'not read'}, the engine's arc ${eng ? `${eng.from} → ${eng.to}` : '?'}; “${mo.title}”)${bad.length ? `: ${bad.join('; ')}` : ''}`,
    )
    return
  }
  await page.locator(PROBE).focus()
  await page.keyboard.press('Home')
  for (const ms of [0, MIN]) {
    if (ms !== 0) await page.keyboard.press('ArrowRight')
    await slotsAt(ctx, trialMark(ms))
    await settled(ctx, ID)
    const v = await shown(ctx)
    const eng = await engineAt(ctx, name, ms === 0 ? null : ms)
    const bad = []
    let rows = 0
    if ((await probeSec(ctx)) !== ms / 1000) bad.push(`the probe at ${await probeSec(ctx)} s`)
    if (eng === null) bad.push('no engine chart')
    for (const sl of eng === null ? [] : v.slots) {
      if (sl.id === 'ov-moon') {
        if (sl.moon !== eng.moon || sl.moon !== v.rows.moonSign) bad.push(`the Candra slot draws the Moon in sign ${sl.moon}, the Moon rāśi row ${v.rows.moonSign}, the engine ${eng.moon}`)
        continue
      }
      if (sl.lagna !== eng.lag[sl.varga]) bad.push(`the ${sl.varga} slot draws sign ${sl.lagna}, the engine ${eng.lag[sl.varga]}`)
      const row = v.rows[`lagna-${sl.varga}`]
      if (row !== undefined && row !== null) {
        rows++
        if (row !== sl.lagna) bad.push(`the ${sl.varga} row shows ${row}, its slot ${sl.lagna}`)
      }
      if (sl.varga === 'D1' && (sl.moon !== v.rows.moonSign || sl.moon !== eng.moon)) bad.push(`the D1 slot draws the Moon in sign ${sl.moon}, the Moon rāśi row ${v.rows.moonSign}, the engine ${eng.moon}`)
    }
    ctx.check(v.slots.length === 3 && bad.length === 0, `T-EQ, ${where}, at ${ms === 0 ? 't₀' : '+1:00'}: the three slots (${v.slots.map((x) => `${x.id} ${x.lagna}/${x.moon}`).join(', ')}) draw the engine's chart at the probe, ${rows} of their Lagna rows and the Moon rāśi row (${v.rows.moonSign}) showing the same${bad.length ? ` (${bad.join('; ')})` : ''}`)
  }
  await page.keyboard.press('Home')
  await slotsAt(ctx, null)
}

/** Shows a chart tab by its name, the Sandhi card of the tab shown before closed first. */
export async function toChart(ctx, name) {
  await closeCard(ctx)
  await chartTab(ctx, name).click()
  await ctx.page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
}

/** The Sandhi state from ⌘K on the Overview, audited once. */
export async function openSandhi(ctx) {
  await ctx.openTab('Overview')
  if (!(await ctx.page.locator(CARD).count())) await ctx.palette('birth-time sensitivity', 'Birth-time sensitivity')
  await ctx.page.locator(CARD).waitFor()
  await settled(ctx, ID)
}

/**
 * A cold mount of the card for T-PERF: closed, then opened by ⌘K, then its audit settled, so the node count T-PERF
 * reads is the new mount's (the entry's count is written when its audits run).
 */
async function coldMount(ctx) {
  await closeCard(ctx)
  await ctx.palette('birth-time sensitivity', 'Birth-time sensitivity')
  await settled(ctx, ID)
  return ctx.page
}

/** The saved chart as the app reads it back: the ladder never changes the recorded input. */
async function savedChart(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const s = (await window.jyotish.listCharts()).value.find((c) => c.name === n)
    return s ? JSON.stringify((await window.jyotish.loadChart(s.id)).value) : null
  }, name)
}

/**
 * The engine's chart of the saved input: the recorded chart with its stability windows (`ms` null), or the trial chart
 * at t₀ + ms (BT6, `sensitivity: false`). Each varga's Lagna sign 0..11, the Moon's sign 0..11, the D1 Lagna's lord
 * (the 1st bhāva's lord, `bhavesha`; null where it is not counted from the Lagna), the trial offset it echoes, the
 * windows.
 */
async function engineAt(ctx, name, ms) {
  return ctx.page.evaluate(
    async ([n, t]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({ input: file.input, settings, opts: t === null ? {} : { sensitivity: false, trialOffsetMs: t } })
      if (!r.ok) return null
      const lag = { D1: r.value.lagna.sign }
      for (const [k, c] of Object.entries(r.value.vargas.charts)) if (k !== 'D1') lag[k] = c.lagnaSign
      // the MOON and DAY rows' values as the engine's facts hold them (sensitivity `value`): the Moon's sign 0..11, its
      // nakṣatra 0..26 and pāda 0..107, the Vedic day's vāra 0..6 (null with no sunrise)
      const mo = r.value.bodies.Mo
      const row = { moonSign: mo.sign, moonNakshatra: mo.nakshatra.index, moonPada: mo.nakshatra.padaIndex, vara: r.value.panchanga.vara?.index ?? null }
      const lord = r.value.bhavesha?.reference === 'lagna' ? r.value.bhavesha.houses[0].lord : null
      return { lag, row, moon: mo.sign, lord, s: r.value.sensitivity ?? null, trial: r.value.meta.trialOffsetMs ?? 0 }
    },
    [name, ms],
  )
}

/**
 * Each varga Lagna's sign and BT2 part in the saved chart's engine chart, the trial chart at `ms` (or the recorded
 * chart where null): `{ D10: { sign: 5, deity: 'Agni' }, … }`.
 */
async function lagnaParts(ctx, name, ms) {
  return ctx.page.evaluate(
    async ([n, t]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({ input: file.input, settings, opts: t === null ? { sensitivity: false } : { sensitivity: false, trialOffsetMs: t } })
      if (!r.ok) return null
      return Object.fromEntries(Object.entries(r.value.vargas.charts).map(([k, c]) => [k, { sign: c.positions.As.sign, deity: c.positions.As.deity ?? null }]))
    },
    [name, ms],
  )
}

/** The probe's offset in whole seconds (its aria-valuenow). */
const probeSec = async (ctx) => Number(await ctx.page.locator(PROBE).getAttribute('aria-valuenow'))

/** A row's value in an engine chart of `engineAt` (a Lagna row's by its varga). */
const engineValue = (eng, id) => (id.startsWith('lagna-') ? eng.lag[id.slice(6)] : eng.row[id])

/**
 * The values drawn either side of the probe's stem: each row's stretch ending at the probe (`left`, `[from, to)` holds
 * the instant before it) and beginning there (`right`), by row id; null for a listed stretch with no value (the vāra's
 * `no vāra`); a row whose stretch there is `not listed` is left out.
 */
async function sidesAt(ctx) {
  return ctx.page.evaluate((card) => {
    const stem = document.querySelector(`${card} svg.inst-svg path.sl-probe`)
    const px = Number(/M\s*(-?[\d.]+(?:e-?\d+)?)/.exec(stem?.getAttribute('d') ?? '')?.[1] ?? NaN)
    const out = { left: {}, right: {} }
    for (const r of document.querySelectorAll(`${card} svg.inst-svg rect[data-row]:is(.inst-seg-a, .inst-seg-b)`)) {
      const x = Number(r.getAttribute('x'))
      const w = Number(r.getAttribute('width'))
      const id = r.getAttribute('data-row')
      const v = r.hasAttribute('data-value') ? Number(r.getAttribute('data-value')) : null
      if (x < px - 1e-6 && px <= x + w + 1e-6) out.left[id] = v
      if (x <= px + 1e-6 && px < x + w - 1e-6) out.right[id] = v
    }
    return out
  }, CARD)
}

/**
 * T-EQ either side of every edge of a MOON or DAY row the ladder draws at ±120 min (IN-sandhi §8: the stretches, not
 * the Lagna rows alone): the probe stepped onto the edge with `[` / `]` (it lands on the edge's own millisecond), then
 * every row's stretch ending there against the engine's trial chart at F − 1 ms and every one beginning there against
 * the chart at F + 1 ms, the Lagna rows included; the edge's own row must change there, its far side (beyond ±U) BT1's
 * next value where BT1 lists the row over the window, `not listed` only where its list is null or BT1 failed. Leaves
 * the window at ±120 min and the probe at t₀. Returns the edges probed, `vara +1:08:42`.
 */
async function edgeTeq(ctx, name) {
  const page = ctx.page
  await page.locator(CARD).getByRole('radio', { name: '±120 min', exact: true }).click()
  await settled(ctx, ID)
  const W = 120 * MIN
  const rec = await engineAt(ctx, name, null)
  const U = rec.s.uncertaintySec * 1000
  // BT1's record at ±120 min, as the card asks it (null where the engine refused it)
  const win = (await engineLayers(ctx, name, 120)).win
  const shownRows = await rowIds(ctx)
  const edges = rec.s.facts
    .filter((f) => f.fact !== 'lagna' && shownRows.includes(f.fact))
    .flatMap((f) => [...(f.changes ?? []).map((c) => c.atMs), f.prevMs, f.nextMs].filter((ms) => ms !== null && ms > -W && ms < W).map((ms) => ({ fact: f.fact, ms })))
  const probed = []
  const bad = []
  for (const { fact, ms } of edges) {
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    for (let i = 0; i < 64 && (await probeSec(ctx)) !== Math.trunc(ms / 1000); i++) await page.keyboard.press(ms > 0 ? ']' : '[')
    if ((await probeSec(ctx)) !== Math.trunc(ms / 1000)) {
      bad.push(`${fact} ${offsetSec(ms)}: \`[\` / \`]\` never reach it (the probe at ${await probeSec(ctx)} s)`)
      continue
    }
    await settled(ctx, ID)
    const sides = await sidesAt(ctx)
    const before = await engineAt(ctx, name, ms - 1)
    const after = await engineAt(ctx, name, ms + 1)
    for (const [side, eng] of [
      ['left', before],
      ['right', after],
    ])
      for (const [id, val] of Object.entries(sides[side]))
        if (val !== engineValue(eng, id)) bad.push(`${id} ${side === 'left' ? 'before' : 'from'} the ${fact} edge at ${offsetSec(ms)} draws ${val}, the engine at ${side === 'left' ? 'F − 1' : 'F + 1'} ms ${engineValue(eng, id)}`)
    // the edge's own row changes there: a stretch on each side with another value. Beyond ±U the side toward t₀ holds
    // the birth value, and the side away from it BT1's next value where BT1 lists the row over the window; it reads
    // `not listed` (§3) only where BT1's list for the row is null (its cap) or BT1 failed (S12 review 1 of wave 3)
    const [near, far] = ms > 0 ? ['left', 'right'] : ['right', 'left']
    const beyond = Math.abs(ms) > U
    const bt1 = win?.facts.find((f) => f.fact === fact)?.changes ?? null
    const c = bt1?.find((x) => x.atMs === ms) ?? null
    const next = c === null ? undefined : ms > 0 ? c.to : c.from
    const listedFar = !beyond || bt1 !== null
    const changes =
      fact in sides[near] &&
      (!beyond || sides[near][fact] === engineValue(rec, fact)) &&
      (listedFar ? fact in sides[far] && sides.left[fact] !== sides.right[fact] && (!beyond || sides[far][fact] === next) : !(fact in sides[far]))
    if (!changes)
      bad.push(
        `the ${fact} row does not change at its edge ${offsetSec(ms)} as listed (before ${fact in sides.left ? sides.left[fact] : 'not listed'}, from ${fact in sides.right ? sides.right[fact] : 'not listed'}; BT1 ${win === null ? 'failed' : bt1 === null ? 'caps the row' : `lists ${next === undefined ? 'no change there' : `${next} beyond it`}`})`,
      )
    probed.push(`${fact} ${offsetSec(ms)} (${Object.keys(sides.left).length} rows)`)
  }
  await page.locator(PROBE).focus()
  await page.keyboard.press('Home')
  return { probed, bad }
}

/** The axis's tick step per window, minutes (sandhi/model.ts `TICK_STEP_MIN`: BT5 reads every tick from −W to +W). */
const TICK_STEP = { 5: 1, 15: 5, 30: 10, 60: 20, 120: 30 }

/**
 * The probe's keys for the kit's focus sweep (T-A11Y), from t₀ and back to it: each key must be seen to act, so `Home`
 * is pressed with the probe off t₀, twice, and the sweep ends where it began, ready for the next height's (S12 review 2
 * of wave 4: `Home` came after `←` had brought the probe back to t₀, did nothing, and failed every sweep).
 */
const PROBE_SWEEP = ['ArrowRight', 'Home', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'Home']

/**
 * In the page (IN-sandhi §2, §4; detail-QA round 1, overview-19): presses the collapsed card's Expand, in a task of its
 * own as a user's press comes, and reads each frame as it is painted, from the first that draws the body until 1.5 s
 * on, then the settled card. A frame's read is its last before the paint: the read in its requestAnimationFrame
 * callback, then each read of a ResizeObserver made afresh in that callback. The newest observer is called after the
 * app's own in each of the frame's observer rounds, so it reads what they commit before the paint (`flushSync`). Each
 * read is the drawing's viewBox and width, the card's, the body's and the scroll box's boxes, the scroll box's view
 * width (its content box, the scrollbar left out), the title row as `titleRow` reads it, and whether the card is
 * pending.
 */
async function expandFrames(card) {
  const box = (e) => {
    const b = e.getBoundingClientRect()
    return [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 100) / 100)
  }
  const read = () => {
    const c = document.querySelector(card)
    const body = c?.querySelector('.sl-body')
    const sc = body?.querySelector('.sl-scroll')
    const svg = sc?.querySelector('svg.inst-svg')
    if (!c || !body || !sc || !svg) return null
    const n = c.querySelector('.inst-h > .inst-note')
    const head = { note: n?.textContent ?? null, noteW: n?.clientWidth ?? null, chip: c.querySelector('.sl-chip')?.textContent ?? null, all: c.querySelector('.sl-all')?.textContent ?? null }
    return { vb: svg.getAttribute('viewBox'), w: svg.getAttribute('width'), card: box(c), body: box(body), scroll: box(sc), view: sc.clientWidth, head }
  }
  const frames = []
  let ro = null
  let on = true
  const tick = () => {
    if (!on) return
    const at = frames.length
    frames.push(read())
    ro?.disconnect()
    ro = new ResizeObserver(() => {
      frames[at] = read()
    })
    const c = document.querySelector(card)
    for (const e of [c, c?.querySelector('.sl-body'), c?.querySelector('.sl-scroll'), c?.querySelector('.sl-scroll svg.inst-svg')]) if (e) ro.observe(e)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  await new Promise((res) => requestAnimationFrame(() => res()))
  await new Promise((res) => setTimeout(res, 0))
  document.querySelector(`${card} .inst-col`)?.click()
  await new Promise((res) => setTimeout(res, 1500))
  on = false
  ro?.disconnect()
  const first = frames.findIndex((f) => f !== null)
  return { frames: first < 0 ? [] : frames.slice(first), settled: read(), pending: window.__verify?.instruments?.sandhi?.pending ?? null }
}

/**
 * The faults of an Expand landing (`expandFrames`): fewer than two frames read, the card still pending, a frame that
 * differs from the settled read (the drawing's viewBox or width, a box), and a settled drawing wider than the scroll
 * box's view, its right edge under the scrollbar (IN-sandhi §4).
 */
function expandFaults(r) {
  if (!r.settled) return ['no body drawn 1.5 s after Expand']
  const out = []
  if (r.pending !== false) out.push(`the card ${r.pending === null ? 'not registered' : 'still pending'} 1.5 s after Expand`)
  if (r.frames.length < 2) out.push(`${r.frames.length} frames read`)
  const key = (f) => JSON.stringify(f)
  r.frames.forEach((f, i) => {
    if (key(f) === key(r.settled)) return
    const diff = f ? Object.keys(r.settled).filter((k) => key(f[k]) !== key(r.settled[k])) : ['the body']
    out.push(`frame ${i + 1} ${f ? diff.map((k) => `${k} ${key(f[k])}`).join(', ') : 'draws no body'}`)
  })
  const w = Number(r.settled.w)
  if (!(w <= r.settled.view + 0.5)) out.push(`the drawing ${w} px wide in the scroll box's ${r.settled.view} px view, ${(w - r.settled.view).toFixed(0)} px under its scrollbar`)
  return out
}

/**
 * In the page (IN-sandhi §5): the title row as the header's fit ladder drew it, the note's words and its box's width,
 * the Daśā chip's words and the All 16 toggle's (`expandFrames` reads the same in each frame).
 */
function titleRow(card) {
  const c = document.querySelector(card)
  const n = c?.querySelector('.inst-h > .inst-note')
  return { note: n?.textContent ?? null, noteW: n?.clientWidth ?? null, chip: c?.querySelector('.sl-chip')?.textContent ?? null, all: c?.querySelector('.sl-all')?.textContent ?? null }
}

/**
 * What the ladder tells apart under Increase Contrast (T-A11Y, I6), read in the page: each mark's ink against the card's
 * surface as WCAG's contrast ratio (any CSS colour through a canvas pixel), and each bar texture's form (filled or not,
 * dashed or not) apart from its colour. Each word is rated on what it stands on: the surface with every fill the
 * drawing paints under it composited over it in paint order (a lane's stretch, the ±U band, the bar's solid cell, each
 * with its opacity), at five points along its box's middle, the least of them; `ground` names the fills (S12 review 2
 * of wave 4: the words were rated on the surface while they stand on the band and the stretches). `vy` is the Varies
 * mark (W16) where the card draws one.
 */
function contrastMarks(card) {
  const root = document.querySelector(card)
  const svg = root.querySelector('svg.inst-svg')
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgb = (c) => {
    if (!c || c === 'none' || c === 'transparent') return null
    g.clearRect(0, 0, 1, 1)
    g.fillStyle = '#000'
    g.fillStyle = c
    g.fillRect(0, 0, 1, 1)
    const [r, gg, b, a] = g.getImageData(0, 0, 1, 1).data
    return a === 0 ? null : [r, gg, b]
  }
  const lum = (c) => {
    const [r, gg, b] = c.map((v) => {
      const x = v / 255
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * gg + 0.0722 * b
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const probe = document.createElement('span')
  svg.parentElement.appendChild(probe)
  probe.style.color = 'var(--bg-surface)'
  const surface = rgb(getComputedStyle(probe).color)
  probe.remove()
  const on = (c, bg = surface) => {
    const x = rgb(c)
    return x ? Math.round(ratio(x, bg) * 100) / 100 : 0
  }
  const form = (el) => {
    const cs = getComputedStyle(el)
    return { cls: [...el.classList].join(' '), filled: rgb(cs.fill) !== null, dashed: cs.strokeDasharray !== 'none', stroke: on(cs.stroke), fill: on(cs.fill) }
  }
  const swatches = [...svg.querySelectorAll('rect.sl-cell[data-key]')].map(form)
  const cells = [...svg.querySelectorAll('rect.sl-cell[data-varga]')].map((el) => ({ varga: el.getAttribute('data-varga'), ...form(el) }))
  // a colour with its alpha (0..1), null where it paints nothing
  const rgba = (c) => {
    if (!c || c === 'none' || c === 'transparent' || c.startsWith('url(')) return null
    g.clearRect(0, 0, 1, 1)
    g.fillStyle = '#000'
    g.fillStyle = c
    g.fillRect(0, 0, 1, 1)
    const [r, gg, b, a] = g.getImageData(0, 0, 1, 1).data
    return a === 0 ? null : [r, gg, b, a / 255]
  }
  // the fills under the texts, in paint order: every shape of the layers drawn before the text layer (static, dynamic,
  // motion) that paints a fill, its alpha the colour's times its fill-opacity times the opacity of it and its groups
  // up to the drawing
  const fills = [...svg.querySelectorAll(':is([data-layer="static"], [data-layer="dynamic"], [data-layer="motion"]) :is(rect, path, circle, ellipse, polygon)')]
    .filter((el) => !el.closest('mask, defs, clipPath, pattern') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
    .flatMap((el) => {
      const cs = getComputedStyle(el)
      const c = rgba(cs.fill)
      let a = c ? c[3] * parseFloat(cs.fillOpacity) * parseFloat(cs.opacity) : 0
      for (let p = el.parentElement; p && p !== svg && a > 0; p = p.parentElement) a *= parseFloat(getComputedStyle(p).opacity)
      const m = el.getScreenCTM()
      return c && a > 0 && m ? [{ el, c, a, m: m.inverse(), name: el.getAttribute('class') || el.tagName.toLowerCase() }] : []
    })
  const groundAt = (x, y) => {
    let gr = surface
    const names = []
    for (const f of fills) {
      if (!f.el.isPointInFill(new DOMPoint(x, y).matrixTransform(f.m))) continue
      gr = gr.map((v, i) => f.a * f.c[i] + (1 - f.a) * v)
      names.push(f.name)
    }
    return { rgb: gr.map((v) => Math.round(v)), name: names.join(' + ') || 'the surface' }
  }
  const texts = [...svg.querySelectorAll('[data-layer="text"] text')]
    .filter((t) => t.getAttribute('visibility') !== 'hidden' && t.getClientRects().length > 0)
    .map((t) => {
      const b = t.getBoundingClientRect()
      const cs = getComputedStyle(t)
      const ink = rgba(cs.fill)
      const ia = ink ? ink[3] * parseFloat(cs.fillOpacity) : 0
      let least = null
      for (const f of [0.05, 0.25, 0.5, 0.75, 0.95]) {
        const gr = groundAt(b.left + f * b.width, b.top + b.height / 2)
        const shown = ink ? gr.rgb.map((v, i) => Math.round(ia * ink[i] + (1 - ia) * v)) : gr.rgb
        const r = ink ? Math.round(ratio(shown, gr.rgb) * 100) / 100 : 0
        if (least === null || r < least.ratio) least = { ratio: r, ground: gr.name }
      }
      return { text: t.textContent, cls: t.getAttribute('class') ?? '', ratio: least.ratio, ground: least.ground }
    })
  const strokes = (sel) => [...svg.querySelectorAll(sel)].map((el) => ({ w: parseFloat(getComputedStyle(el).strokeWidth), ratio: on(getComputedStyle(el).stroke), dashed: getComputedStyle(el).strokeDasharray !== 'none' }))
  // the focused row option's ring (its outline) and the selected row's 2 px rule (its ::after)
  const a = document.activeElement
  const focused = a && root.contains(a) && a.classList.contains('sl-row') ? getComputedStyle(a) : null
  const sel = root.querySelector('.sl-row.sel')
  return {
    rowRing: focused ? { row: a.getAttribute('data-row'), outline: `${focused.outlineStyle} ${focused.outlineWidth}`, ratio: on(focused.outlineColor) } : null,
    rowMark: sel ? on(getComputedStyle(sel, '::after').backgroundColor) : null,
    swatches,
    cells,
    texts,
    band: svg.querySelectorAll('.sl-band').length,
    caps: strokes('.sl-cap'),
    probe: strokes('.sl-probe'),
    junctions: strokes('.sl-junc:not(.sl-lead)'),
    selrow: strokes('rect.sl-selrow'),
    vy: strokes('.sl-vy'),
  }
}

/** Waits until the card holds no pending series (BT1's held lanes, BT5's held tick labels: R-R) and its audit settles. */
export async function layersLanded(ctx) {
  await ctx.page.waitForFunction((card) => !document.querySelector(`${card} [data-pending]`), CARD, { timeout: 30000 })
  await settled(ctx, ID)
}

/**
 * The engine's own layers for the saved chart at ±w min, asked on the page's API: BT1's record (`sensitivityWindow` at
 * `windowSec` 60·w, IR-BT §2) and BT5's readings at the window's ticks (`wallAt`, every tick step from −W to +W, both
 * ends included, IR-BT §4); with the chart's birth reading.
 */
async function engineLayers(ctx, name, w) {
  return ctx.page.evaluate(
    async ([n, wMin, step]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const ms = []
      for (let x = -wMin * 60_000; x <= wMin * 60_000; x += step * 60_000) ms.push(x)
      const win = await api.sensitivityWindow({ input: file.input, settings, windowSec: wMin * 60 })
      const walls = await api.wallAt({ input: file.input, settings, ms })
      return { win: win.ok ? win.value : null, ticks: walls.ok ? ms.map((x, i) => ({ ms: x, wall: walls.value.wallMs[i] })) : null }
    },
    [name, w, TICK_STEP[w]],
  )
}

/**
 * T-EQ beyond ±U (BT1, IN-sandhi §8) at ±120 min with the sixteen shown: each row reads BT1's list over the window, or,
 * where BT1 caps it (more than 64 changes), the chart's; the Flip stepper visits every flip of the shown rows (their
 * listed changes and the birth value's edges) in order, and at each one every row's stretch ending there is read
 * against the engine's trial chart at F − 1 ms and every one beginning there against F + 1 ms. Returns the stops, the
 * stretches read, the rows BT1 caps and every problem; leaves the window at ±120 min with the sixteen and the probe at
 * t₀.
 */
async function windowTeq(ctx, name) {
  const page = ctx.page
  const W = 120 * MIN
  await page.locator(CARD).getByRole('radio', { name: '±120 min', exact: true }).click()
  await page.locator(PROBE).focus()
  await page.keyboard.press('Home')
  if (!(await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).count())) await page.keyboard.press('e')
  await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor()
  await layersLanded(ctx)
  const rec = await engineAt(ctx, name, null)
  const { win } = await engineLayers(ctx, name, 120)
  const shownRows = await rowIds(ctx)
  const bad = []
  if (!win) return { stops: 0, n: 0, capped: [], bad: ['the engine refused sensitivityWindow at ±120 min'] }
  const idOf = (f) => (f.fact === 'lagna' ? `lagna-${f.varga}` : f.fact)
  const flips = new Set()
  const capped = []
  for (const f of rec.s.facts) {
    if (!shownRows.includes(idOf(f))) continue
    const wf = win.facts.find((x) => x.fact === f.fact && x.varga === f.varga)
    if (!wf) {
      bad.push(`BT1 does not list ${idOf(f)}`)
      continue
    }
    if (wf.changes === null) capped.push(idOf(f))
    for (const ms of [...(wf.changes ?? f.changes ?? []).map((c) => c.atMs), f.prevMs, f.nextMs]) if (ms !== null && ms > -W && ms < W && ms !== 0) flips.add(ms)
  }
  // a capped row says why its other stretches are not listed; no other row does (IN-sandhi §3)
  const labels = await page.locator(`${CARD} .sl-row`).evaluateAll((els) => Object.fromEntries(els.map((x) => [x.getAttribute('data-row'), x.getAttribute('aria-label') ?? ''])))
  for (const [id, label] of Object.entries(labels)) if (label.includes('(more than 64 changes within ±120 min)') !== capped.includes(id)) bad.push(`${id} ${capped.includes(id) ? 'is capped by BT1 but does not say so' : 'says it is capped, which BT1 does not'} (“${label.slice(0, 90)}”)`)
  const sorted = [...flips].sort((a, b) => a - b)
  // the engine's trial charts either side of each flip, asked once (BT6, `sensitivity: false`)
  const sides = await page.evaluate(
    async ([n, list]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const at = async (t) => {
        const r = await api.computeChart({ input: file.input, settings, opts: { sensitivity: false, trialOffsetMs: t } })
        if (!r.ok) return null
        const lag = { D1: r.value.lagna.sign }
        for (const [k, c] of Object.entries(r.value.vargas.charts)) if (k !== 'D1') lag[k] = c.lagnaSign
        const mo = r.value.bodies.Mo
        return { lag, row: { moonSign: mo.sign, moonNakshatra: mo.nakshatra.index, moonPada: mo.nakshatra.padaIndex, vara: r.value.panchanga.vara?.index ?? null } }
      }
      const out = {}
      for (const ms of list) out[ms] = { before: await at(ms - 1), after: await at(ms + 1) }
      return out
    },
    [name, sorted],
  )
  let stops = 0
  let n = 0
  for (const dir of [1, -1]) {
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    for (const ms of dir > 0 ? sorted.filter((x) => x > 0) : sorted.filter((x) => x < 0).reverse()) {
      await page.keyboard.press(dir > 0 ? ']' : '[')
      const sec = await probeSec(ctx)
      if (sec !== Math.trunc(ms / 1000)) {
        bad.push(`${dir > 0 ? ']' : '['} stops at ${sec} s where the flip at ${offsetSec(ms)} was due`)
        break
      }
      stops++
      const drawn = await sidesAt(ctx)
      const eng = sides[ms]
      if (!eng.before || !eng.after) {
        bad.push(`the engine refused the trial chart either side of ${offsetSec(ms)}`)
        continue
      }
      for (const [side, e] of [
        ['left', eng.before],
        ['right', eng.after],
      ])
        for (const [id, val] of Object.entries(drawn[side])) {
          n++
          if (val !== engineValue(e, id)) bad.push(`${id} ${side === 'left' ? 'before' : 'from'} ${offsetSec(ms)} draws ${val}, the engine at ${side === 'left' ? 'F − 1' : 'F + 1'} ms ${engineValue(e, id)}`)
        }
    }
    // past the last flip the stepper has none: the probe stays
    const last = await probeSec(ctx)
    await page.keyboard.press(dir > 0 ? ']' : '[')
    if ((await probeSec(ctx)) !== last) bad.push(`${dir > 0 ? ']' : '['} moves the probe past the last listed flip (${last} s → ${await probeSec(ctx)} s)`)
  }
  await page.keyboard.press('Home')
  return { stops, flips: sorted.length, n, capped, bad }
}

/**
 * BT5's ticks (IN-sandhi §3, §8) at a window: every tick label drawn is the engine's `wallAt` reading at its offset
 * (the tick read back through the frame `sl`), written `hh:mm` on the app's 24-hour clock, `hh:mm:ss` where any reading
 * of the window is off a whole minute; t₀'s label among them.
 */
async function tickTeq(ctx, name, w) {
  const page = ctx.page
  const { ticks } = await engineLayers(ctx, name, w)
  if (!ticks) return { drawn: [], bad: [`the engine refused wallAt at ±${w} min`] }
  const def = (await registry(ctx, ID)).frameDefs.sl
  const jd0 = (def.f.t0 + def.f.t1) / 2
  const step = TICK_STEP[w] * MIN
  const seconds = ticks.some((t) => t.wall % MIN !== 0)
  const words = (wall) => new Date(wall).toISOString().slice(11, seconds ? 19 : 16)
  // a label's own words (a <title> child is not drawn)
  const drawn = await page.evaluate((card) => [...document.querySelectorAll(`${card} svg.inst-svg text:is(.inst-tick-t, .sl-t0-t)`)].map((t) => ({ x: Number(t.getAttribute('x')), text: [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.data).join('') })), CARD)
  const bad = []
  for (const d of drawn) {
    const ms = (valueOf(def, [d.x, 0]) - jd0) * 86_400_000
    const tick = ticks.find((t) => Math.abs(t.ms - ms) <= 1000)
    if (!tick) bad.push(`“${d.text}” stands at ${ms.toFixed(0)} ms, on no tick (every ${step} ms)`)
    else if (d.text !== words(tick.wall)) bad.push(`the tick at ${offsetSec(tick.ms)} reads “${d.text}”, the engine's reading ${words(tick.wall)}`)
  }
  if (!drawn.some((d) => Math.abs((valueOf(def, [d.x, 0]) - jd0) * 86_400_000) <= 1000)) bad.push("t₀'s label is not drawn")
  return { drawn: drawn.map((d) => d.text), bad }
}

/**
 * What the page shows at the probe: each slot chart's id, varga, drawn Lagna and Moon (`g.lbl[data-point="As"]`,
 * `[data-point="Mo"]`, signs 1..12, returned 0..11) and trial mark; and each row's value under the probe as drawn: the stretch `[x, x + w)` that holds
 * the x of the probe's stem, the one that begins there at a shared edge (`[from, to)`); null where it is `not listed`.
 */
async function shown(ctx) {
  return ctx.page.evaluate((card) => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const slots = [...panel.querySelectorAll('.view-overview .slots figure.chart')].map((f) => ({
      id: f.getAttribute('data-chart-id'),
      varga: f.getAttribute('data-varga'),
      lagna: Number(f.querySelector('g.lbl[data-point="As"]')?.getAttribute('data-sign') ?? NaN) - 1,
      moon: Number(f.querySelector('g.lbl[data-point="Mo"]')?.getAttribute('data-sign') ?? NaN) - 1,
      trial: f.closest('.slot')?.querySelector('.ov-trial')?.textContent ?? null,
    }))
    const stem = document.querySelector(`${card} svg.inst-svg path.sl-probe`)
    const m = /M\s*(-?[\d.]+(?:e-?\d+)?)/.exec(stem?.getAttribute('d') ?? '')
    const px = m ? Number(m[1]) : null
    const at = {}
    if (px !== null)
      for (const r of document.querySelectorAll(`${card} svg.inst-svg rect[data-row]:is(.inst-seg-a, .inst-seg-b, .sl-unl)`)) {
        const x = Number(r.getAttribute('x'))
        const w = Number(r.getAttribute('width'))
        if (!(x <= px + 1e-6 && px < x + w - 1e-6)) continue
        const id = r.getAttribute('data-row')
        if (!at[id] || x > at[id].x) at[id] = { x, value: r.hasAttribute('data-value') ? Number(r.getAttribute('data-value')) : null }
      }
    return { slots, px, rows: Object.fromEntries(Object.entries(at).map(([k, v]) => [k, v.value])) }
  }, CARD)
}

/** Waits until every slot draws the chart of the probe's offset: its `Trial …` mark, or none at t₀. */
async function slotsAt(ctx, mark) {
  await ctx.page.waitForFunction((t) => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const marks = [...panel.querySelectorAll('.view-overview .slots .slot')].map((s) => s.querySelector('.ov-trial')?.textContent ?? null)
    return marks.length === 3 && marks.every((m) => m === t)
  }, mark)
}

/** The shown rows' ids, in order. */
const rowIds = (ctx) => ctx.page.locator(`${CARD} .sl-row`).evaluateAll((els) => els.map((x) => x.getAttribute('data-row')))

/**
 * The card's box, its body's height, whether the body scrolls or folds rows under its footer (the footer's cue
 * `↓ n more rows`), and whether the bracket row (the time ladder's 3-second read) is drawn whole in the body's view: in
 * the footer when the body scrolls (SCOPE C14), else in the ladder's drawing.
 */
async function cardFit(ctx) {
  return ctx.page.evaluate((card) => {
    const c = document.querySelector(card).getBoundingClientRect()
    const sc = document.querySelector(`${card} .sl-scroll`)
    const v = sc.getBoundingClientRect()
    const foot = document.querySelector(`${card} .sl-foot-svg`)
    const svg = foot ?? document.querySelector(`${card} svg.inst-svg`)
    // the bracket row: its lead (`Shown rows hold as recorded`; the key line's `All 16 Lagnas hold …` is another) or the
    // cue in its place, its line and its end words
    const own = (t) => [...t.childNodes].filter((x) => x.nodeName !== 'title').map((x) => x.textContent).join('')
    const lead = [...svg.querySelectorAll('text')].filter((t) => t.matches('.sl-cue') || /^(Shown|Moon) rows hold as recorded$/.test(own(t)))
    const row = [...lead, ...svg.querySelectorAll('path.sl-bra, text.sl-bra-t')].map((e) => e.getBoundingClientRect())
    const inView = (b) => b.top >= v.top - 0.5 && b.bottom <= v.bottom + 0.5
    return { w: c.width, h: c.height, body: sc.clientHeight, scrolls: sc.scrollHeight > sc.clientHeight + 0.5, fold: !!foot?.querySelector('text.sl-cue'), bracket: lead.length === 1 ? row.every(inView) : null }
  }, CARD)
}

/**
 * The lane grammar read from the drawing (T1-06, IN-sandhi §4): in each lane's box (its fills' rows) the vertical
 * strokes of the edges (`inst-fr`) and the junction columns (`sl-junc`, the day ladder's leader among them); the
 * problems: a solid column in a lane's box, or an edge where the lane's own stretches do not meet (a solid stroke at
 * another lane's flip would split the lane's stretch in two). The day ladder's leader runs on through the lanes under
 * its column's last member to its tag (§7): dashed, so it never reads as an edge; it is counted, and must be dashed.
 * The fills' ends are the engine's flips (T-TIME, T-EQ, T-STATE).
 */
async function laneStrokes(ctx) {
  return ctx.page.evaluate((card) => {
    const svg = document.querySelector(`${card} svg.inst-svg`)
    const at = (e, a) => Number(e.getAttribute(a))
    const lanes = new Map()
    for (const r of svg.querySelectorAll('rect[data-row]:is(.inst-seg-a, .inst-seg-b, .sl-unl)')) {
      const l = lanes.get(r.getAttribute('data-row')) ?? { y0: at(r, 'y'), y1: at(r, 'y') + at(r, 'height'), ends: [] }
      l.ends.push(at(r, 'x'), at(r, 'x') + at(r, 'width'))
      lanes.set(r.getAttribute('data-row'), l)
    }
    const verticals = []
    const add = (e, pts) => {
      if (pts.length === 2 && pts[0][0] === pts[1][0]) verticals.push({ cls: e.getAttribute('class'), dashed: getComputedStyle(e).strokeDasharray !== 'none', x: pts[0][0], y0: Math.min(pts[0][1], pts[1][1]), y1: Math.max(pts[0][1], pts[1][1]) })
    }
    // the time ladder draws its edges and columns as paths, the day ladder its edges as lines
    for (const p of svg.querySelectorAll('path:is(.inst-fr, .sl-junc)'))
      for (const piece of (p.getAttribute('d') ?? '').split('M').filter(Boolean)) add(p, piece.split('L').map((s) => s.trim().split(/\s+/).map(Number)))
    for (const l of svg.querySelectorAll('line:is(.inst-fr, .sl-junc)'))
      add(l, [
        [at(l, 'x1'), at(l, 'y1')],
        [at(l, 'x2'), at(l, 'y2')],
      ])
    const bad = []
    let n = 0
    let leads = 0
    for (const [id, l] of lanes) {
      const lo = Math.min(...l.ends)
      const hi = Math.max(...l.ends)
      const meets = l.ends.filter((x) => x > lo + 0.01 && x < hi - 0.01)
      for (const v of verticals) {
        if (!(v.y0 < l.y1 - 0.01 && v.y1 > l.y0 + 0.01)) continue
        if (v.cls === 'sl-junc sl-lead') {
          leads++
          if (!v.dashed) bad.push(`${id}: a solid leader in its box at x ${v.x}`)
          continue
        }
        n++
        if (v.cls !== 'inst-fr') bad.push(`${id}: a ${v.cls} stroke in its box at x ${v.x}`)
        else if (!meets.some((x) => Math.abs(x - v.x) < 0.01)) bad.push(`${id}: an edge at x ${v.x}, where its stretches do not meet`)
      }
    }
    return { lanes: lanes.size, strokes: n, leads, columns: verticals.filter((v) => v.cls === 'sl-junc').length, bad }
  }, CARD)
}

/**
 * Settings → Numerals (display.format.numerals) by the option's value ('latin' | 'devanagari'), then back to the chart
 * tab (the pattern of ashtakavarga.mjs: the value, not the catalogue's label).
 */
async function setNumerals(ctx, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('Numerals')
  const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
  await row.waitFor()
  await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await find.fill('')
  await ctx.toWorkspace()
}

/**
 * Where the focus stands after the card closed (IN-sandhi §2): an element shown, outside the card, not the body.
 */
async function focusAfterClose(ctx) {
  return ctx.page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => {
          const a = document.activeElement
          const shown = !!a && a !== document.body && a.isConnected && a.getClientRects().length > 0
          r({ ok: shown, at: a ? `${a.tagName.toLowerCase()}${a.className ? `.${String(a.className).split(' ').join('.')}` : ''} “${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40)}”` : 'nothing' })
        }),
      ),
  )
}

/** The ladder body's scroll box, its view down to the footer's top (SCOPE C14), and the rows S12-A2 reads (viewport px). */
async function bodyBoxes(ctx) {
  return ctx.page.evaluate((card) => {
    const sc = document.querySelector(`${card} .sl-scroll`)
    const r = sc.getBoundingClientRect()
    const foot = document.querySelector(`${card} .sl-fold`)?.getBoundingClientRect().top ?? r.top + sc.clientHeight
    const box = (sel) => {
      const b = document.querySelector(sel)?.getBoundingClientRect()
      return b ? [b.top, b.bottom] : null
    }
    return { top: sc.scrollTop, scrolls: sc.scrollHeight > sc.clientHeight + 0.5, view: [r.top, foot], bar: box(`${card} .sl-cellb`), axis: box(`${card} svg.inst-svg text.sl-t0-t`) }
  }, CARD)
}

/** A pointer drag of the probe by `dx` px, from a point of its hit target inside the scrolled view. */
async function dragProbe(ctx, dx) {
  const page = ctx.page
  const hit = await page.locator(PROBE).boundingBox()
  const b0 = await bodyBoxes(ctx)
  const x = hit.x + hit.width / 2
  const y = Math.max(hit.y + 4, b0.view[0] + 4)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 4 })
  await page.mouse.up()
  return b0
}

/**
 * Marks the showing Overview's slots, and its Grahas table where it is shown (the card takes its place unless collapsed),
 * for the noon scan: a hidden tab's Overview and a hidden table stay in the DOM, and neither is drawn nor said.
 */
async function markNoonScope(ctx) {
  await ctx.page.evaluate(() => {
    for (const e of document.querySelectorAll('[data-sl-noon]')) e.removeAttribute('data-sl-noon')
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    for (const e of panel?.querySelectorAll('.view-overview .slots, .view-overview .panel.lower') ?? []) if (e.getClientRects().length > 0) e.setAttribute('data-sl-noon', '')
  })
}

export async function run(ctx) {
  const page = ctx.page
  let before = null
  const startedOn = await startTab(ctx)

  await ctx.step('Sandhi Ladder: ⌘K Birth-time sensitivity opens it on the Overview of a chart made at ±15 min; T-TIME', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata', acc: '±15 min' })
    before = await savedChart(ctx, REF)
    await ctx.setWindow(1440, 900)
    await openSandhi(ctx)
    const e = await engineAt(ctx, REF, null)
    // slot 3: among the sixteen, D1 and D9 excluded, the nearest listed edge to t₀, ties in chart varga order
    const best = slot3Of(e.s)
    const s = await shown(ctx)
    ctx.check(s.slots.map((x) => x.id).join(' ') === `ov-D1 ov-D9 ov-${best.v}`, `the Sandhi state's slots are D1, D9 and ${best.v}, the varga whose edge is nearest t₀ (${best.at} ms): ${s.slots.map((x) => x.id).join(', ')}`)
    // the default Lagna rows are D1, D9, D10 and slot 3's varga, in chart varga order (IN-sandhi §3)
    const ids = await rowIds(ctx)
    const want = [...SHODASHA.filter((v) => ['D1', 'D9', 'D10', best.v].includes(v)).map((v) => `lagna-${v}`), 'moonSign', 'moonNakshatra', 'moonPada', 'vara']
    ctx.check(ids.join(' ') === want.join(' '), `eight rows: the D1, D9, D10 and slot 3's ${best.v} Lagnas, the Moon's rāśi, nakṣatra and pāda, the vāra (${ids.join(', ')})`)
    // T-TIME from the drawn edges: every engine edge of the rows inside ±W is drawn within 1 s of its instant
    const def = (await registry(ctx, ID)).frameDefs.sl
    const jd0 = (def.f.t0 + def.f.t1) / 2
    const edges = await page.evaluate((card) => [...document.querySelectorAll(`${card} svg.inst-svg rect[data-row]:is(.inst-seg-a, .inst-seg-b, .sl-unl)`)].map((r) => ({ row: r.getAttribute('data-row'), x: Number(r.getAttribute('x')) })), CARD)
    const wMs = 30 * MIN
    const bad = []
    let n = 0
    for (const f of e.s.facts) {
      const row = f.fact === 'lagna' ? `lagna-${f.varga}` : f.fact
      if (!ids.includes(row)) continue
      const read = edges.filter((r) => r.row === row).map((r) => (valueOf(def, [r.x, 0]) - jd0) * 86_400_000)
      for (const at of new Set([...(f.changes ?? []).map((c) => c.atMs), f.prevMs, f.nextMs].filter((x) => x !== null && x > -wMs && x < wMs))) {
        n++
        const off = Math.min(...read.map((t) => Math.abs(t - at)))
        if (!(off <= 1000)) bad.push(`${row} at ${at} ms: the nearest drawn edge is ${off.toFixed(1)} ms away`)
      }
    }
    ctx.check(n > 0 && bad.length === 0, `T-TIME: ${n} engine edges of the ${ids.length} rows, each drawn within 1 s of its instant, read through the frame sl${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
    // the lane grammar (T1-06, IN-sandhi §4): in each lane's box the only strokes are its own edges, where its stretches
    // meet; a junction column stands between the lanes (it once crossed the D10 lane at D9's flips)
    const lanes30 = await laneStrokes(ctx)
    ctx.check(lanes30.lanes === ids.length && lanes30.strokes > 0 && lanes30.bad.length === 0, `T1-06 lane grammar at ±30 min: in the ${lanes30.lanes} lanes' boxes the ${lanes30.strokes} vertical strokes are each the lane's own edge; the ${lanes30.columns} junction pieces stand between the lanes${lanes30.bad.length ? ` (${lanes30.bad.slice(0, 4).join('; ')})` : ''}`)
    // the Daśā chip names its system and, in its title, what it measures (IN-sandhi §5)
    const chip = page.locator(`${CARD} .sl-chip`)
    const chipText = (await chip.textContent()) ?? ''
    const chipTitle = (await chip.getAttribute('title')) ?? ''
    ctx.check(/^Viṃśottarī [−+]?\d+\.\d d per \+1 min/.test(chipText) && chipTitle.startsWith("Viṃśottarī: the first mahādaśā's end "), `the Daśā chip names Viṃśottarī (“${chipText}”; its title “${chipTitle}”)`)
    // the title row at t₀ (IN-sandhi §5): the note always shows one of its rungs whole, every rung with its subject, and
    // at 1280 the header's rungs leave it `facts that may differ` with NOTE_SLACK (4 px) to spare (`facts may differ`
    // is the last rung, for a narrower card still); the header's rung depends on the width alone: 1440 after 1280 draws
    // what the first 1440 drew, `All 16 Lagnas` with the chip's full form
    const NOTE_RUNGS = ['which facts may differ within ±15 min of 04:52 IST', 'facts that may differ within ±15 min', 'facts that may differ', 'facts may differ']
    const header = () =>
      page.evaluate((c) => {
        const n = document.querySelector(`${c} .inst-h > .inst-note`)
        // the words' own width (a range over them), against the note's box
        const r = document.createRange()
        if (n) r.selectNodeContents(n)
        return { note: n?.textContent ?? '', sw: n?.scrollWidth ?? 0, cw: n?.clientWidth ?? 0, tw: n ? Math.round(r.getBoundingClientRect().width * 10) / 10 : 0, chip: document.querySelector(`${c} .sl-chip`)?.textContent ?? '', all: document.querySelector(`${c} .sl-all`)?.textContent ?? '' }
      }, CARD)
    const heads = {}
    const headLine = (h) => `“${h.note}” (${h.tw} px of words, ${h.sw} ≤ ${h.cw} px), “${h.chip}”, “${h.all}”`
    // the kept rung `facts that may differ` stands with 4 px to spare; a fuller rung shown fits whole
    const spare = (h) => h.note !== NOTE_RUNGS[2] || h.tw <= h.cw - 4 + 0.5
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      // the card ends the canvas: its 1 px ring (outside its box) stands inside the canvas and the workspace's view
      const ring = await page.evaluate((c) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const ws = panel.closest('.workspace')
        const wr = ws.getBoundingClientRect()
        return { end: document.querySelector(c).getBoundingClientRect().bottom + 1, foot: Math.min(panel.querySelector('.view-overview.ov-canvas').getBoundingClientRect().bottom, wr.top + ws.clientTop + ws.clientHeight) }
      }, CARD)
      ctx.check(ring.end <= ring.foot + 0.01, `at ${w} × 900 the card's ring ends at ${ring.end.toFixed(2)}, inside the canvas's view (${ring.foot.toFixed(2)})`)
      const h = await header()
      ctx.check(NOTE_RUNGS.slice(0, 3).includes(h.note) && h.sw <= h.cw && spare(h) && (w === 1280 || h.all === 'All 16 Lagnas'), `at ${w} × 900 (${th}) the title row at t₀ shows a rung with its subject, \`facts that may differ\` (with 4 px to spare) or fuller: ${headLine(h)}`)
      if (heads[w]) ctx.check(JSON.stringify(h) === JSON.stringify(heads[w]), `at ${w} × 900 after the other width the title row is the one it first drew (${headLine(h)}; first ${headLine(heads[w])})`)
      else heads[w] = h
      // the All 16 toggle keeps one name at every rung (IN-sandhi §5; review 3: `All 16` at 1280); the Window control,
      // the Flip stepper and the toggle share one 24 px box, the head's segmented control's (IK §11), ring included,
      // tops and bottoms level
      const ctl = await page.evaluate((c) => {
        const outer = (el) => {
          const r = el.getBoundingClientRect()
          const sh = getComputedStyle(el).boxShadow
          const m = /(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(sh)
          const sp = m && !sh.includes('inset') ? Number(m[4]) : 0
          return { top: r.top - sp, bottom: r.bottom + sp }
        }
        const all = document.querySelector(`${c} .sl-all`)
        return { name: all?.getAttribute('aria-label') ?? null, boxes: ['.sl-win .segmented', '.sl-step', '.sl-all'].map((sel) => outer(document.querySelector(`${c} ${sel}`))) }
      }, CARD)
      const b0 = ctl.boxes[0]
      ctx.check(
        ctl.name === 'All 16 Lagnas' && ctl.boxes.every((b) => Math.abs(b.top - b0.top) <= 0.5 && Math.abs(b.bottom - b0.bottom) <= 0.5 && Math.abs(b.bottom - b.top - 24) <= 0.5),
        `at ${w} × 900 the toggle is named “${ctl.name}” (it reads “${h.all}”); the Window control, the Flip stepper and the toggle are ${ctl.boxes.map((b) => `${b.top.toFixed(1)}–${b.bottom.toFixed(1)}`).join(', ')} (one 24 px box)`,
      )
      // slot 3's heading says why its varga is shown (IN-sandhi §2): `nearest flip · −0:17` or `nearest flip`, whole
      const n3 = await slot3Note(ctx)
      const off3 = offsetSec(best.at)
      ctx.check(
        n3 !== null && [`nearest flip · ${off3}`, 'nearest flip'].includes(n3.text) && n3.whole && n3.title.endsWith(`: ${best.v}, ${off3}`) && n3.name.endsWith(`, nearest flip ${off3}`),
        `at ${w} × 900 slot 3's heading note reads “${n3?.text}”, whole in its row: ${n3?.whole}; its title “${n3?.title}”; the slot's chart name “${n3?.name}”`,
      )
      const keys0 = await slotKeyBaselines(ctx)
      ctx.check(oneBaseline(keys0), `at ${w} × 900 the slot keys stand on one baseline (within 0.05 px): ${baselinesSaid(keys0)}`)
      // the plan's size (T1-06 Placement): the slots yield, so every default row and the bracket show, nothing folded
      const fit = await cardFit(ctx)
      const p = PLAN[w]
      ctx.check(
        Math.abs(fit.w - p.w) <= 1 && Math.abs(fit.h - p.h) <= 1 && fit.body === p.body && !fit.scrolls && !fit.fold && fit.bracket === true,
        `at ${w} × 900 (${th}) the card is ${fit.w.toFixed(1)} × ${fit.h.toFixed(1)} with a ${fit.body} px body (the plan's ${p.w} × ${p.h}, ${p.body}): the body ${fit.scrolls ? 'scrolls' : 'does not scroll'}, ${fit.fold ? 'rows fold under its footer' : 'no row folds'}, the bracket ${fit.bracket ? 'shows whole' : 'is out of view'}`,
      )
      // the rule line's tags (IN-sandhi §5, R22), T1-06's four in its order: U and where it comes from, the Moon rows'
      // basis (titled with which Moon), the ayanāṃśa, the sunrise. The line gives way in SCOPE C72's order, its citation
      // outranking the tags, which move to the title of the line's words from the last: the tags drawn are the first
      // ones, the title's the rest, and the words keep the source. Its `Rule` key whole in its box at both widths
      const rl = await page.evaluate((card) => {
        const k = document.querySelector(`${card} .inst-rule .inst-rl-k`)
        const box = document.querySelector(`${card} .inst-rule .inst-rl-what`)
        return {
          tags: [...document.querySelectorAll(`${card} .inst-rule .inst-tag`)].map((t) => t.textContent),
          basisTitle: [...document.querySelectorAll(`${card} .inst-rule .inst-tag`)].find((t) => t.textContent === 'basis: chart')?.getAttribute('title') ?? null,
          k: k?.getBoundingClientRect().width ?? 0,
          room: box?.getBoundingClientRect().width ?? 0,
          words: box?.querySelector(':scope > [aria-hidden="true"]')?.textContent ?? '',
          title: box?.getAttribute('title') ?? '',
        }
      }, CARD)
      const tags = ['U recorded ±15\u00a0min', 'basis: chart', 'Lahiri', 'sunrise: Hindu geometric']
      const moved = rl.title.includes('; tags: ') ? rl.title.slice(rl.title.indexOf('; tags: ') + '; tags: '.length).split('; ') : []
      const n = rl.tags.length
      const parted = rl.tags.join(' | ') === tags.slice(0, n).join(' | ') && moved.join(' | ') === tags.slice(n).join(' | ')
      const basisTitled = n < 2 || rl.basisTitle === 'The Moon rows are on the chart’s basis: the chart’s own Moon under the chart’s ayanāṃśa, Lahiri, as the Lagna rows are, never the calendar ayanāṃśa of Settings'
      ctx.check(
        parted && basisTitled && (w !== 1440 || n > 0) && rl.words.endsWith(' · astro-core section 1.4') && rl.k > 0 && rl.room >= rl.k,
        `at ${w} × 900 the rule line draws ${n ? `the tags “${rl.tags.join('”, “')}”` : 'no tag'}${n < tags.length ? `; its title's tags “${moved.join('”, “')}”` : ''}${n >= 2 ? `; the basis tag titled “${rl.basisTitle}”` : ''}; its words “${rl.words}”; its Rule key ${rl.k.toFixed(1)} px in a ${rl.room.toFixed(1)} px box`,
      )
      // the Varga Lagnas bar's textures (T1-06, INSTRUMENTS §1.5; S12 review 1): a Lagna that holds a solid --text-2
      // cell, its words knocked out in the surface; one that flips within ±U a --caution outline; one whose sign lasts
      // under 2U the wash with a dotted, round-capped outline; the key line's swatches the same. Every cell names its
      // varga at 600, and a status's suffix (a flipping cell's count, `<2U`) at 400 stands in every cell of that status
      // or in none (S12 review 2 read `D40 9 | 11 | 14` at 1280); every cell's words 2 px clear of its 1 px outline's
      // inner edge (centred on the cell's edge: 0.5 px in), at 1280 too (D45 and D60 stood 1 to 1.5 px from it)
      const bar = await page.evaluate((card) => {
        const svg = document.querySelector(`${card} svg.inst-svg`)
        const probe = document.createElement('span')
        svg.parentElement.appendChild(probe)
        const token = (v) => {
          probe.style.color = `var(${v})`
          return getComputedStyle(probe).color
        }
        const tok = { text2: token('--text-2'), surface: token('--bg-surface'), caution: token('--caution') }
        probe.remove()
        const texts = [...svg.querySelectorAll('text.sl-cell-t')].map((t) => ({ t, r: t.getBoundingClientRect() }))
        const cells = [...svg.querySelectorAll('rect.sl-cell[data-varga]')].map((rect) => {
          const r = rect.getBoundingClientRect()
          const cs = getComputedStyle(rect)
          // the cell's words: its key, and its suffix where drawn, left to right
          const mine = texts.filter((x) => x.r.left + x.r.width / 2 > r.left && x.r.left + x.r.width / 2 < r.right).sort((a, b) => a.r.left - b.r.left)
          const words = mine.length ? { t: mine[0].t, r: { left: mine[0].r.left, right: mine.at(-1).r.right } } : null
          return {
            varga: rect.getAttribute('data-varga'),
            kind: rect.classList.contains('sl-cell-s') ? 's' : rect.classList.contains('sl-cell-u') ? 'u' : rect.classList.contains('sl-cell-b') ? 'b' : '?',
            fill: cs.fill,
            stroke: cs.stroke,
            dash: cs.strokeDasharray,
            cap: cs.strokeLinecap,
            ink: words ? getComputedStyle(words.t).fill : null,
            text: mine.map((x) => x.t.textContent).join(' ') || null,
            key: mine[0]?.t.textContent ?? null,
            keyWeight: mine[0] ? getComputedStyle(mine[0].t).fontWeight : null,
            suffixWeight: mine[1] ? getComputedStyle(mine[1].t).fontWeight : null,
            suffix: mine.length > 1,
            gap: words ? Math.min(words.r.left - (r.left + 0.5), r.right - 0.5 - words.r.right) : null,
          }
        })
        const keys = [...svg.querySelectorAll('rect.sl-cell[data-key]')].map((k) => [...k.classList].join(' '))
        return { tok, cells, keys }
      }, CARD)
      const texBad = bar.cells.filter((c) =>
        c.kind === 's' ? c.fill !== bar.tok.text2 || c.ink !== bar.tok.surface : c.kind === 'u' ? c.fill !== 'none' || c.stroke !== bar.tok.caution || c.dash !== 'none' : c.kind === 'b' ? c.fill === 'none' || c.stroke !== bar.tok.caution || !/^0\.001(px)?,? 3(px)?$/.test(c.dash) || c.cap !== 'round' : true,
      )
      const tight = bar.cells.filter((c) => c.gap === null || c.gap < 2 - 0.25)
      // every cell names its varga at 600; a suffix at 400, and in all the cells of its kind or in none
      const unnamed = bar.cells.filter((c) => c.key !== c.varga || c.keyWeight !== '600' || (c.suffix && c.suffixWeight !== '400'))
      const mixed = ['s', 'u', 'b'].filter((k) => new Set(bar.cells.filter((c) => c.kind === k).map((c) => c.suffix)).size > 1)
      ctx.check(
        bar.cells.length === 16 && bar.cells.some((c) => c.kind === 's') && texBad.length === 0 && tight.length === 0 && unnamed.length === 0 && mixed.length === 0 && bar.keys.join(' | ') === 'sl-cell sl-cell-s | sl-cell sl-cell-u | sl-cell sl-cell-b',
        `at ${w} × 900 (${th}) the bar's cells: ${bar.cells.filter((c) => c.kind === 's').length} solid (hold), ${bar.cells.filter((c) => c.kind === 'u').length} outlined, ${bar.cells.filter((c) => c.kind === 'b').length} washed and dotted${texBad.length ? `; not as T1-06 draws them: ${texBad.map((c) => `${c.varga} ${c.kind} fill ${c.fill} stroke ${c.stroke} dash ${c.dash} cap ${c.cap} words ${c.ink}`).join('; ')}` : ''}; their words “${bar.cells.map((c) => c.text).join(' | ')}”${unnamed.length ? ` (not the varga at 600, a suffix at 400: ${unnamed.map((c) => `${c.varga} “${c.text}” ${c.keyWeight}/${c.suffixWeight}`).join(', ')})` : ''}${mixed.length ? ` (a suffix in some cells of a kind only: ${mixed.join(', ')})` : ''}; the least room between a cell's words and its outline ${Math.min(...bar.cells.map((c) => c.gap ?? -1)).toFixed(2)} px${tight.length ? ` (under 2 px: ${tight.map((c) => `${c.varga} “${c.text}” ${c.gap?.toFixed(2)}`).join(', ')})` : ''}; the key's swatches ${bar.keys.join(', ')}`,
      )
      await ctx.shot(`sandhi-overview-${w}-${th}`, page.locator('.tab-panel:visible .view-overview.ov-canvas'))
      await ctx.shot(`sandhi-card-${w}-${th}`, page.locator(CARD))
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1280, 800)
    await settled(ctx, ID)
    const h800 = await header()
    ctx.check(NOTE_RUNGS.slice(0, 3).includes(h800.note) && h800.sw <= h800.cw && spare(h800), `at 1280 × 800 the title row at t₀ shows a rung with its subject: ${headLine(h800)}`)
    // at 1280 × 720 the workspace's scrollbar takes its width from the card, and the note may fall to its last rung,
    // `facts may differ`: whole, with its subject (once `may differ` alone, S12 review 2)
    await ctx.setWindow(1280, 720)
    await settled(ctx, ID)
    const h720 = await header()
    ctx.check(NOTE_RUNGS.includes(h720.note) && h720.sw <= h720.cw && spare(h720), `at 1280 × 720 the title row at t₀ shows a rung with its subject: ${headLine(h720)}`)
    await ctx.shot('sandhi-header-1280x720', page.locator(`${CARD} .inst-h`))
    // the title row's fit is one ladder in T1-06's give-way order (the caption shortens first, then `All 16 Lagnas`,
    // then the chip), so a narrower row never says more than a wider one (S12 review 1: at 1366 × 768 the stepped-down
    // header left the note `facts that may differ within ±15 min`, more than 1440 × 800's `facts that may differ`)
    const ladder = []
    for (const [w, h] of [
      [1440, 900],
      [1440, 800],
      [1366, 768],
      [1280, 900],
      [1280, 800],
      [1280, 720],
    ]) {
      await ctx.setWindow(w, h)
      await settled(ctx, ID)
      ladder.push({ at: `${w} × ${h}`, row: await page.locator(`${CARD} .inst-h`).evaluate((e) => e.clientWidth), ...(await header()) })
    }
    ladder.sort((a, b) => b.row - a.row)
    const more = ladder.slice(1).filter((b, i) => {
      const a = ladder[i]
      return NOTE_RUNGS.indexOf(b.note) < NOTE_RUNGS.indexOf(a.note) || b.chip.length > a.chip.length || b.all.length > a.all.length
    })
    ctx.check(
      more.length === 0 && ladder.every((x) => NOTE_RUNGS.includes(x.note)),
      `the title row says no more as it narrows: ${ladder.map((x) => `${x.at} (${x.row} px) “${x.note}”, “${x.chip}”, “${x.all}”`).join('; ')}${more.length ? ` (says more: ${more.map((x) => x.at).join(', ')})` : ''}`,
    )
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Sandhi Ladder: opened from the intake Sensitivity strip’s Expand at 1440 and 1280 (IN-sandhi §2)', async () => {
    await closeCard(ctx)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      const name = `E2E Sandhi Expand ${w}`
      const t = await expandChart(ctx, { name, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata', acc: '±15 min' })
      await settled(ctx, ID)
      // the chart's tab on the Overview in the Sandhi state (its bus key `open.sandhi`: the card and the three slots
      // D1, D9 and slot 3), the focus on the card's checked Window button, and neither the body nor the workspace
      // scrolled by the opening
      const at = await page.evaluate((c) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const a = document.activeElement
        return {
          slots: [...panel.querySelectorAll('.view-overview .slots figure.chart')].map((f) => f.getAttribute('data-chart-id')),
          focus: a?.closest(`${c} .sl-win`) ? `${a.closest('label')?.textContent?.replace(/\s+/g, ' ') ?? ''}${a.checked ? ' (checked)' : ''}` : `${a?.tagName} ${a?.getAttribute('aria-label') ?? ''}`,
          body: document.querySelector(`${c} .sl-scroll`)?.scrollTop ?? null,
          ws: panel.closest('.workspace')?.scrollTop ?? null,
        }
      }, CARD)
      const overview = (await ctx.tab('Overview').getAttribute('aria-selected')) === 'true'
      ctx.check(
        overview && at.slots.length === 3 && at.slots[0] === 'ov-D1' && at.slots[1] === 'ov-D9' && /^±30 min \(checked\)$/.test(at.focus) && at.body === 0 && at.ws === 0,
        `Expand at ${w} × 900 opens ${name} on the Overview (${overview ? 'its tab selected' : 'another view'}) in the Sandhi state, slots ${at.slots.join(', ')}; the focus on ${at.focus}; the body scrolled ${at.body} px, the workspace ${at.ws} px`,
      )
      // Expand's card: its mount to its first paint, judged as T-PERF judges a cold mount; the press to the paint is the
      // cold view switch's, timed in the T-PERF step (SCOPE C60, IN-sandhi §8)
      ctx.check(t.mountToPaint <= PERF_BUDGET.firstPaintMs, `Expand at ${w} × 900: the card's first paint ${t.mountToPaint.toFixed(1)} ms after its mount (≤ ${PERF_BUDGET.firstPaintMs}, T-PERF's cold mount)`)
      // every slot's heading note (at t₀ the D1 card's method and slot 3's note) stands whole in its row and its card,
      // and slot 3's rests at the row's end beside the name its fit leaves (IN-sandhi §2, §9 R36), the heading the ⌘K
      // opener draws for the same chart at the same size (below). G1 verify 2 of wave 7 read slot 3's note 44.29 px past
      // its row at both widths here, the name whole: its heading mounted out of the document (the opening tab's pane is
      // attached after its content's layout effects) and was fitted from the zero widths read there
      const notes = await slotHeadNotes(ctx)
      const n3 = await slot3Note(ctx)
      ctx.check(
        notes.length >= 2 && notes.every((n) => n.whole) && n3 !== null && n3.whole && n3.rowWhole && !n3.hidden && Math.abs(n3.flush) <= 0.5,
        `Expand at ${w} × 900: the slots' heading notes ${notes.map((n) => `${n.id} “${n.text}” ${n.whole ? 'whole' : `not whole (${n.past} px past its row or card)`}`).join(', ')}; slot 3 reads “${n3?.heading}”, the name ${n3?.shown}, its note's row ending ${n3?.flush} px from its content edge`,
      )
      await ctx.shot(`sandhi-expand-${w}`, page.locator('.tab-panel:visible .view-overview.ov-canvas'))
      await closeCard(ctx)
      await openSandhi(ctx)
      const k3 = await slot3Note(ctx)
      ctx.check(
        n3 !== null && k3 !== null && k3.heading === n3.heading && k3.shown === n3.shown && k3.text === n3.text,
        `at ${w} × 900 slot 3's heading from Expand (“${n3?.heading}”, the name ${n3?.shown}) is the one ⌘K draws for the same chart (“${k3?.heading}”, the name ${k3?.shown})`,
      )
      await closeCard(ctx)
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, name).waitFor({ state: 'detached' })
    }
    await ctx.setWindow(1440, 900)
    await toChart(ctx, REF)
  })

  await ctx.step('Sandhi Ladder: the keys and the trial chart; T-EQ at t₀, at the flips either side of it, 10 s before one, and at ±U', async () => {
    await openSandhi(ctx)
    // the probe's focused form and its ring are one state, its :focus-visible (IN-sandhi §4, §6): a pointer's press
    // gives neither, and the first key then gives both (the ring alone came, and the form stayed at rest)
    const form = () =>
      page.evaluate((card) => {
        const hit = document.querySelector(`${card} svg.inst-svg [data-hit="probe"]`)
        return {
          ring: !!hit && document.activeElement === hit && hit.matches(':focus-visible'),
          stem: !!document.querySelector(`${card} svg.inst-svg path.sl-probe.sl-probe-f`),
          head: !!document.querySelector(`${card} svg.inst-svg .inst-now.sl-now-f`),
        }
      }, CARD)
    const hb = await page.locator(PROBE).boundingBox()
    await page.mouse.click(hb.x + hb.width / 2, hb.y + 4)
    await settled(ctx, ID)
    const pressed = await form()
    await page.keyboard.press('ArrowRight')
    await settled(ctx, ID)
    const keyed = await form()
    ctx.check(
      !pressed.ring && !pressed.stem && !pressed.head && keyed.ring && keyed.stem && keyed.head,
      `the probe pressed by the pointer: ring ${pressed.ring}, focused stem ${pressed.stem}, head ${pressed.head}; after one key: ring ${keyed.ring}, focused stem ${keyed.stem}, head ${keyed.head}`,
    )
    await page.keyboard.press('Home')
    await page.locator(PROBE).focus()
    for (const [key, want, what] of [
      ['ArrowRight', 60, '→ +1 min'],
      ['Shift+ArrowRight', 70, '⇧→ +10 s'],
      ['ArrowUp', 130, '↑ on the probe +1 min'],
      ['PageDown', -470, 'PageDown on the probe −10 min'],
    ]) {
      await page.keyboard.press(key)
      const got = await probeSec(ctx)
      ctx.check(got === want, `${what}: the probe at ${got} s (${want})`)
    }
    await slotsAt(ctx, 'Trial −7:50')
    const status = (await page.locator('.inst-status').textContent()) ?? ''
    ctx.check(status.includes('Trial −7:50 · not the recorded time'), `the status bar reads the trial (“${status}”)`)
    // the D1 slot's r1 keeps its method beside the trial mark: the trial chart is cast by the same house rule
    const d1Notes = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const slot = panel.querySelector('.view-overview .slots figure.chart[data-chart-id="ov-D1"]')?.closest('.slot')
      return [...(slot?.querySelectorAll('.h-note') ?? [])].map((n) => n.textContent)
    })
    ctx.check(d1Notes.join(' | ') === 'Trial −7:50 | whole sign', `the D1 slot's heading reads the trial mark beside its method (“${d1Notes.join('”, “')}”)`)
    // in a trial slot 3's note says its varga was chosen at t₀ (`t₀’s nearest flip · −0:17`), its words always in the
    // heading: where no rung fits beside the name and the trial mark, the name gives way, its Devanagari, then its IAST
    // name, the key staying (IN-sandhi §2, §9 R36). S12 review 3 read `Trial −7:50 nearest fli` here; S12 review 2 found
    // the note left out, the rule only in the slot's hidden heading and its drawing's title (shot 337)
    const best3 = slot3Of((await engineAt(ctx, REF, null)).s)
    const n3 = await slot3Note(ctx)
    const off3 = offsetSec(best3.at)
    ctx.check(
      n3 !== null &&
        n3.rowWhole &&
        Math.abs(n3.flush) <= 0.5 &&
        n3.name.endsWith(`, t₀’s nearest flip ${off3}`) &&
        n3.key === best3.v &&
        [`t₀’s nearest flip · ${off3}`, `nearest flip · ${off3}`, 'nearest flip'].includes(n3.text) &&
        n3.whole &&
        !n3.hidden,
      `in the trial at 1440 slot 3's heading reads “${n3?.heading}”: its note “${n3?.text}”, whole in its row: ${n3?.whole}, shown: ${!n3?.hidden}; the name ${n3?.shown}; the name and the trial mark whole in the row: ${n3?.rowWhole}; the row's last item ${n3?.flush} px from its content edge; the slot's chart name “${n3?.name}”`,
    )
    const keysTrial = await slotKeyBaselines(ctx)
    ctx.check(oneBaseline(keysTrial), `in the trial at 1440 the slot keys stand on one baseline (within 0.05 px), slot 3's name ${n3?.shown}: ${baselinesSaid(keysTrial)}`)
    await ctx.shot('sandhi-trial-1440', page.locator('.tab-panel:visible .view-overview.ov-canvas'))
    // the trial lives while the Overview shows (IN-sandhi §2): on another view the status bar and the header say
    // nothing of it; back on the Overview it is on the bus again and the slots draw it
    await ctx.openTab('Vargas')
    const away = { status: await page.locator('.inst-status').count(), chip: await page.locator('.chart-header .inst-trial').count() }
    ctx.check(away.status === 0 && away.chip === 0, `on the Vargas view no trial is shown (status bar ${away.status}, header chip ${away.chip})`)
    await ctx.openTab('Overview')
    await slotsAt(ctx, 'Trial −7:50')
    const back = (await page.locator('.inst-status').textContent()) ?? ''
    ctx.check((await probeSec(ctx)) === -470 && back.includes('Trial −7:50 · not the recorded time'), `back on the Overview the probe holds −470 s and the status bar reads the trial again (“${back}”)`)
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    ctx.check((await probeSec(ctx)) === 0, 'Home returns the probe to t₀')
    await slotsAt(ctx, null)
    // on a Varga Lagnas bar cell ⇧→ and ⇧← step the probe by 10 s, as everywhere on the card (IN-sandhi §6; review 3:
    // the bar's roving focus took them), and the focus stays on the cell
    const cell = page.locator(`${CARD} .sl-cellb`).first()
    await cell.focus()
    await page.keyboard.press('Shift+ArrowRight')
    const shR = { sec: await probeSec(ctx), on: await cell.evaluate((el) => el === document.activeElement) }
    await page.keyboard.press('Shift+ArrowLeft')
    const shL = await probeSec(ctx)
    ctx.check(shR.sec === 10 && shR.on && shL === 0, `on a bar cell ⇧→ moves the probe to ${shR.sec} s (10), the focus kept on the cell: ${shR.on}; ⇧← back to ${shL} s`)
    await slotsAt(ctx, null)
    await page.locator(PROBE).focus()
    // T-EQ on the default rows: slot 3's varga is one of them
    const shownRows = await rowIds(ctx)
    const e = await engineAt(ctx, REF, null)
    const wMs = 30 * MIN
    const listed = e.s.facts.filter((f) => shownRows.includes(f.fact === 'lagna' ? `lagna-${f.varga}` : f.fact))
    const flips = [...new Set(listed.flatMap((f) => [...(f.changes ?? []).map((c) => c.atMs), f.prevMs, f.nextMs]).filter((x) => x !== null && x > -wMs && x < wMs))].sort((a, b) => a - b)
    const next = flips.find((x) => x > 0)
    const prev = [...flips].reverse().find((x) => x < 0)
    const teq = async (label, ms) => {
      await slotsAt(ctx, trialMark(ms))
      await settled(ctx, ID)
      const sec = await probeSec(ctx)
      const v = await shown(ctx)
      const eng = await engineAt(ctx, REF, ms === 0 ? null : ms)
      const bad = []
      let rows = 0
      if (sec !== Math.trunc(ms / 1000)) bad.push(`the probe reads ${sec} s, not ${Math.trunc(ms / 1000)} s`)
      if (ms !== 0 && eng.trial !== ms) bad.push(`the engine's trial chart echoes ${eng.trial} ms`)
      // the D1 slot's Moon is the Moon rāśi row's value at the probe (T-EQ on the MOON group too)
      const d1 = v.slots.find((x) => x.varga === 'D1')
      if (!d1 || d1.moon !== v.rows.moonSign) bad.push(`the D1 slot draws the Moon in sign ${d1?.moon}, the Moon rāśi row shows ${v.rows.moonSign} at the probe`)
      if (d1 && d1.moon !== eng.moon) bad.push(`the D1 slot draws the Moon in sign ${d1.moon}, the engine ${eng.moon}`)
      // every shown Lagna row (the sixteen too) holds the trial chart's varga Lagna at the probe
      let lagnaRows = 0
      for (const [id, val] of Object.entries(v.rows)) {
        if (!id.startsWith('lagna-') || val === null) continue
        lagnaRows++
        if (val !== eng.lag[id.slice(6)]) bad.push(`the ${id.slice(6)} row shows ${val} at the probe, the trial chart ${eng.lag[id.slice(6)]}`)
      }
      if (lagnaRows < 3) bad.push(`${lagnaRows} Lagna rows listed at the probe`)
      for (const sl of v.slots) {
        if (sl.id === 'ov-moon') continue
        if (sl.lagna !== eng.lag[sl.varga]) bad.push(`the ${sl.varga} slot draws sign ${sl.lagna}, the engine ${eng.lag[sl.varga]}`)
        const row = v.rows[`lagna-${sl.varga}`]
        if (row === undefined || row === null) bad.push(`the ${sl.varga} row shows ${row === null ? 'not listed' : 'nothing'} at the probe`)
        else {
          rows++
          if (row !== sl.lagna) bad.push(`the ${sl.varga} row shows ${row}, its slot ${sl.lagna}`)
        }
      }
      ctx.check(bad.length === 0 && rows === 3, `T-EQ at ${label} (${ms} ms): the three slots draw the trial chart's Lagnas (${v.slots.map((x) => `${x.varga} ${x.lagna}`).join(', ')}) and their ${rows} rows show the same at the probe; the D1 slot's Moon (sign ${d1?.moon}) is the Moon rāśi row's${bad.length ? ` (${bad.join('; ')})` : ''}`)
    }
    await teq('t₀', 0)
    await page.keyboard.press(']')
    ctx.check((await probeSec(ctx)) === Math.trunc(next / 1000), `] steps to the next listed flip, ${next} ms (${await probeSec(ctx)} s)`)
    await teq('the next flip', next)
    // either side of the flip at ±1 ms (INSTRUMENTS-PORT §6.4; no key reaches them): the engine's chart at F − 1 ms
    // holds the values the stretches ending at the probe draw, at F + 1 ms the ones beginning there ([from, to))
    {
      const sides = await sidesAt(ctx)
      const before = await engineAt(ctx, REF, next - 1)
      const after = await engineAt(ctx, REF, next + 1)
      const bad = []
      let n = 0
      for (const [side, eng] of [
        ['left', before],
        ['right', after],
      ])
        for (const [id, val] of Object.entries(sides[side])) {
          if (!id.startsWith('lagna-') || val === null) continue
          n++
          if (val !== eng.lag[id.slice(6)]) bad.push(`${id} ${side === 'left' ? 'before' : 'from'} the flip draws ${val}, the engine at ${side === 'left' ? 'F − 1' : 'F + 1'} ms ${eng.lag[id.slice(6)]}`)
        }
      const changed = Object.keys(sides.left).filter((id) => id.startsWith('lagna-') && sides.left[id] !== sides.right[id])
      ctx.check(n >= 6 && changed.length >= 1 && bad.length === 0, `T-EQ either side of the flip at ${next} ms (±1 ms): ${n} Lagna stretches drawn against the engine's charts at F − 1 and F + 1 ms, ${changed.join(', ')} changing there${bad.length ? ` (${bad.join('; ')})` : ''}`)
    }
    await page.keyboard.press('Shift+ArrowLeft')
    await teq('10 s before it', next - 10_000)
    await page.keyboard.press('Home')
    await page.keyboard.press('[')
    await teq('the flip before t₀', prev)
    await page.keyboard.press('Home')
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowLeft')
    await teq('−U', -U)
    await page.keyboard.press('Home')
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowRight')
    await teq('+U', U)
    // the legend line keys the slots shown (IN-sandhi §2): past the D1 flip after t₀ (+0:44:57 on this chart, beyond the
    // default ±30 min, so at ±60 min) the legend's lord sample is the D1 slot's underlined token and the trial chart's
    // Lagna lord, not the recorded chart's (S12 review 2 of wave 4: it read `Mo Lagna lord` while the slots drew Siṃha)
    {
      const d1Next = e.s.facts.find((f) => f.fact === 'lagna' && f.varga === 'D1')?.nextMs ?? null
      const k = d1Next === null ? null : Math.floor(d1Next / MIN) + 1
      const lordShown = () =>
        page.evaluate(() => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const lk = panel.querySelector('.view-overview .ov-mid .lk[data-key="lord"]')
          const tok = panel.querySelector('.view-overview .slots figure.chart[data-chart-id="ov-D1"] g.lbl:has(> line.ll)')
          return { legend: lk?.querySelector('.lg-ab')?.textContent ?? null, words: (lk?.textContent ?? '').trim(), slot: tok?.querySelector('text.tk')?.textContent ?? null, point: tok?.getAttribute('data-point') ?? null }
        })
      const said = (x) => `legend “${x.words}”, the D1 slot's underlined ${x.slot} (${x.point})`
      ctx.check(k !== null && k <= 60, `the D1 Lagna's next flip after t₀ is at ${d1Next} ms, inside ±60 min (the probe to +${k} min)`)
      if (k !== null && k <= 60) {
        await page.locator(CARD).getByRole('radio', { name: '±60 min', exact: true }).click()
        await settled(ctx, ID)
        await page.locator(PROBE).focus()
        await page.keyboard.press('Home')
        await slotsAt(ctx, null)
        const at0 = await lordShown()
        const eng0 = await engineAt(ctx, REF, null)
        for (let i = 0; i < Math.floor(k / 10); i++) await page.keyboard.press('PageUp')
        for (let i = 0; i < k % 10; i++) await page.keyboard.press('ArrowUp')
        await slotsAt(ctx, trialMark(k * MIN))
        await settled(ctx, ID)
        const past = await lordShown()
        const engK = await engineAt(ctx, REF, k * MIN)
        ctx.check(
          at0.legend !== null && at0.legend === at0.slot && at0.point === eng0.lord && past.legend !== null && past.legend === past.slot && past.point === engK.lord && engK.lord !== eng0.lord,
          `the legend keys the slots shown: at t₀ ${said(at0)}, the engine's lord ${eng0.lord}; at +${k} min, past the D1 flip, ${said(past)}, the trial chart's lord ${engK.lord}`,
        )
        await page.keyboard.press('Home')
        await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
        await settled(ctx, ID)
        await page.locator(PROBE).focus()
        for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowRight')
        await slotsAt(ctx, trialMark(U))
      }
    }
    // the sixteen, and T-EQ again over them
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor()
    const n16 = await page.locator(`${CARD} .sl-row`).count()
    ctx.check(n16 === 20, `E shows the sixteen Lagnas: 20 rows (${n16})`)
    await teq('+U with the sixteen shown', U)
    await ctx.shot('sandhi-all16-at-plus-U-1440', page.locator(CARD))
    // here the key line's words stand over the probe (the bar key's `holds`, IN-sandhi §4): the key line keeps its room
    // over the axis row, so the probe's ring is the cap over its head, centred on the stem (SCOPE C93; S12 review 1 of
    // wave 4: the cap gave way there and the ring round the head and stem was a lone rail), and T-A11Y's sweep reads it
    // there and a key away
    {
      const ring = await page.evaluate((p) => {
        const a = document.querySelector(p)
        const id = /url\(#([^)]+)\)/.exec(a?.getAttribute('mask') ?? '')?.[1]
        const areas = [...((id ? document.getElementById(id)?.querySelectorAll('rect') : null) ?? [])].map((e) => ['x', 'y', 'width', 'height'].map((k) => Number(e.getAttribute(k))))
        const head = a?.closest('svg')?.querySelector('.inst-now.sl-now-f')?.getBBox()
        return { areas, head: head ? head.x + head.width / 2 : null }
      }, PROBE)
      const cap = ring.areas[0]
      const mid = cap ? cap[0] + cap[2] / 2 : null
      ctx.check(ring.areas.length === 1 && ring.head !== null && Math.abs(mid - ring.head) < 0.01, `C93: at +U with the sixteen at 1440 the probe's ring is the cap over its head, centred on the stem (${ring.areas.length} areas; the cap's middle ${mid?.toFixed(2) ?? '—'}, the head's ${ring.head?.toFixed(2) ?? '—'})`)
      await focusSweep(ctx, ID, ['ArrowLeft', 'ArrowRight'], 'at +U with the sixteen, 1440 × 900')
    }
    await page.keyboard.press('Home')
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor({ state: 'detached' })
    // ±1 ms either side of the edges of the MOON and DAY rows too (IN-sandhi §8): at ±120 min the vāra's edge at the
    // sunrise after the birth, 06:00:42 (+1:08:42), is drawn; the Moon's edges lie beyond the window (the Bombay chart
    // probes a pāda edge)
    const moonDay = await edgeTeq(ctx, REF)
    ctx.check(moonDay.bad.length === 0 && moonDay.probed.some((x) => x.startsWith('vara ')), `T-EQ either side of each MOON and DAY edge drawn at ±120 min (±1 ms; ${moonDay.probed.join(', ') || 'none'})${moonDay.bad.length ? `: ${moonDay.bad.join('; ')}` : ''}`)
    await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
    await settled(ctx, ID)
  })

  await ctx.step('Sandhi Ladder: BT1, BT2 and BT5 over the windows: the ticks’ clock readings, the part names, T-EQ beyond ±U (IN-sandhi §3, §8)', async () => {
    await openSandhi(ctx)
    // BT5: at every preset each tick label drawn is the engine's own reading at its offset
    for (const w of [5, 15, 30, 60, 120]) {
      await page.locator(CARD).getByRole('radio', { name: `±${w} min`, exact: true }).click()
      await layersLanded(ctx)
      const t = await tickTeq(ctx, REF, w)
      ctx.check(t.drawn.length >= 3 && t.bad.length === 0, `BT5 ticks at ±${w} min: the ${t.drawn.length} labels drawn (${t.drawn.join(' ')}) are the engine's wallAt readings at their offsets${t.bad.length ? ` (${t.bad.slice(0, 4).join('; ')})` : ''}`)
    }
    // BT2: at ±30 min the D9 row names each stretch's part as BT1's record gives them, in order, the recorded one too
    await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
    await layersLanded(ctx)
    const { win } = await engineLayers(ctx, REF, 30)
    const d9 = win?.facts.find((f) => f.fact === 'lagna' && f.varga === 'D9')?.changes ?? null
    const wantParts = d9 && d9.length ? [d9[0].part?.fromName, ...d9.map((c) => c.part?.toName)].map((x) => PART_IAST[x] ?? `${x} (not in the step's table)`) : []
    const d9Line = (await page.locator(`${CARD} .sl-row[data-row="lagna-D9"]`).getAttribute('aria-label')) ?? ''
    const saidParts = d9Line
      .slice(d9Line.indexOf(': ') + 2)
      .split('; ')
      .map((x) => x.split(', ')[0].split(' · ')[1])
      .filter((x) => x !== undefined)
    ctx.check(
      wantParts.length >= 3 && saidParts.join(' | ') === wantParts.join(' | ') && /Manuṣya|Rākṣasa/.test(d9Line) && !/Manushya|Rakshasa/.test(d9Line),
      `BT2: the D9 row at ±30 min names its parts as the engine does, in IAST (${saidParts.join(', ')}; the engine's ${wantParts.join(', ')}): “${d9Line}”`,
    )
    // the drawn words: each part a Lagna lane draws is the engine's for the stretch it stands in (IN-sandhi §8): the
    // word read back through the frame `sl` to the stretch under its x, its sign the stretch's value and its part the
    // toName of the change the stretch begins at, else the fromName of the change it ends at, else the chart's own
    // (`positions.As.deity`), in IAST; a stretch with no room for words is skipped, and at least one lane draws them
    const def = (await registry(ctx, ID)).frameDefs.sl
    const jd0 = (def.f.t0 + def.f.t1) / 2
    const own = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: {} })
      return r.ok ? Object.fromEntries(Object.entries(r.value.vargas.charts).map(([k, c]) => [k, c.positions.As?.deity ?? null])) : {}
    }, REF)
    const drawn = await page.evaluate(
      (card) =>
        [...document.querySelectorAll(`${card} svg.inst-svg text.sl-v[data-row^="lagna-"]`)].flatMap((t) => {
          const words = [...t.childNodes]
            .filter((n) => n.nodeType === Node.TEXT_NODE)
            .map((n) => n.data)
            .join('')
          const part = words.split(' · ')[1]
          return part === undefined ? [] : [{ row: t.getAttribute('data-row'), x: Number(t.getAttribute('x')), value: t.hasAttribute('data-value') ? Number(t.getAttribute('data-value')) : null, words, part }]
        }),
      CARD,
    )
    const wrongParts = []
    for (const d of drawn) {
      const ms = (valueOf(def, [d.x, 0]) - jd0) * 86_400_000
      const f = win?.facts.find((x) => x.fact === 'lagna' && `lagna-${x.varga}` === d.row)
      const ch = [...(f?.changes ?? [])].sort((a, b) => a.atMs - b.atMs)
      const begins = [...ch].reverse().find((c) => c.atMs <= ms)
      const ends = ch.find((c) => c.atMs > ms)
      const name = begins?.part?.toName ?? ends?.part?.fromName ?? own[d.row.slice(6)]
      const sign = begins ? begins.to : ends ? ends.from : null
      const want = PART_IAST[name]
      if (want === undefined) wrongParts.push(`${d.row} “${d.words}”: the engine's ${name} has no spelling in the step's table`)
      else if (d.part !== want || (sign !== null && d.value !== sign)) wrongParts.push(`${d.row} “${d.words}” at ${offsetSec(ms)}: the engine's stretch there is sign ${sign}, ${want}`)
    }
    ctx.check(
      drawn.length >= 1 && wrongParts.length === 0,
      `BT2: each part a lane draws is the engine's for its own stretch, in IAST (${drawn.map((d) => `${d.row} ${d.part}`).join(', ') || 'no lane draws them'})${wrongParts.length ? `; ${wrongParts.slice(0, 4).join('; ')}` : ''}`,
    )
    // the hover title (SCOPE C36, IN-sandhi §4): no stretch draws a `<title>`, on its fill or its words; the plot's
    // pointer title names the stretch under the pointer, the same over its words as over its fill far from them, read
    // against the row's spoken line and the fill's ends through the frame `sl`; off the lanes it names none
    const stretchTitles = await page.locator(`${CARD} svg.inst-svg :is(rect[data-row], text.sl-v, text.sl-unl-t) > title`).count()
    const overWords = await hoverTitle(ctx, 'lagna-D1', 'rec', 'words')
    const overFill = await hoverTitle(ctx, 'lagna-D1', 'rec', 12)
    await page.mouse.move(0, 0)
    const left = await page.locator(`${CARD} .sl-plot`).getAttribute('title')
    ctx.check(
      stretchTitles === 0 && overWords.title !== null && overWords.title === overFill.title && /· as recorded/.test(overWords.title) && overWords.bad.length + overFill.bad.length === 0 && left === null,
      `the hover title (no stretch draws a <title>: ${stretchTitles} found): over the recorded D1 stretch's words and over its fill 12 px from its end the plot reads “${overWords.title}” and “${overFill.title}”, the row's spoken stretch and the fill's ends; none once the pointer leaves (${left})${[...overWords.bad, ...overFill.bad].length ? ` (${[...overWords.bad, ...overFill.bad].join('; ')})` : ''}`,
    )
    // BT1: at ±120 min with the sixteen, every flip of every shown row, either side, against the engine's charts
    const teq = await windowTeq(ctx, REF)
    ctx.check(
      teq.stops === teq.flips && teq.n > teq.stops && teq.capped.length >= 1 && teq.bad.length === 0,
      `T-EQ beyond ±U: at ±120 min with the sixteen, the Flip stepper stops at all ${teq.flips} flips the rows list (${teq.stops} reached) and the ${teq.n} stretches either side are the engine's charts at F ∓ 1 ms; ${teq.capped.join(', ') || 'no row'} capped by BT1, reading the chart's lists and saying so${teq.bad.length ? ` (${teq.bad.slice(0, 4).join('; ')})` : ''}`,
    )
    const lanes120 = await laneStrokes(ctx)
    ctx.check(lanes120.lanes >= 20 && lanes120.strokes > 0 && lanes120.columns > 0 && lanes120.bad.length === 0, `T1-06 lane grammar at ±120 min with the sixteen: in the ${lanes120.lanes} lanes' boxes the ${lanes120.strokes} vertical strokes are each the lane's own edge; the ${lanes120.columns} junction pieces stand between the lanes${lanes120.bad.length ? ` (${lanes120.bad.slice(0, 4).join('; ')})` : ''}`)
    await ctx.shot('sandhi-all16-120-1440', page.locator(CARD))
    // the probe at +1:00:00 names the rows BT1 caps there, not a count (IN-sandhi §5)
    await page.locator(PROBE).focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('PageUp')
    const capVt = (await page.locator(PROBE).getAttribute('aria-valuetext')) ?? ''
    ctx.check((await probeSec(ctx)) === 3600 && capVt.endsWith('; D40, D45 and D60 Lagnas not listed'), `at +1:00:00 (±120 min, the sixteen) the probe names the rows not listed: “${capVt}”`)
    // and against BT1's record and the engine's trial chart, the rows it names and the count it calls as recorded
    // (IN-sandhi §5; review 3: D10 and D24 were counted as recorded at +1:00:00, back in the birth's sign in another
    // part): a listed row is as recorded where no change of BT1's list falls in (0, +1:00:00], else named, a Lagna by
    // the trial chart's part
    const { win: win120 } = await engineLayers(ctx, REF, 120)
    const recParts = await lagnaParts(ctx, REF, null)
    const trialParts = await lagnaParts(ctx, REF, 3600 * 1000)
    const wantNamed = []
    let held = 0
    for (const id of await rowIds(ctx)) {
      const f = win120.facts.find((x) => (x.fact === 'lagna' ? `lagna-${x.varga}` : x.fact) === id)
      if (!f || f.changes === null) continue
      if (f.changes.some((c) => c.atMs > 0 && c.atMs <= 3600 * 1000)) wantNamed.push(f.fact === 'lagna' ? f.varga : id)
      else held++
    }
    const namedWords = capVt.slice(capVt.indexOf(': ') + 2, capVt.indexOf('; ')).split(', ')
    const namedLagnas = namedWords.map((w) => /^(D\d+) Lagna /.exec(w)?.[1]).filter(Boolean)
    const partBad = []
    for (const v of namedLagnas) {
      const t = trialParts[v]
      const w = namedWords.find((x) => x.startsWith(`${v} Lagna `))
      if (t.deity !== null && PART_IAST[t.deity] !== undefined && !w.endsWith(` · ${PART_IAST[t.deity]}`)) partBad.push(`${w}: the trial chart's part is ${PART_IAST[t.deity]}`)
    }
    for (const v of SHODASHA.filter((x) => !namedLagnas.includes(x) && !['D40', 'D45', 'D60'].includes(x)))
      if (trialParts[v].sign !== recParts[v].sign || trialParts[v].deity !== recParts[v].deity) partBad.push(`${v} counted as recorded: the trial chart's ${trialParts[v].sign} ${trialParts[v].deity}, the recorded ${recParts[v].sign} ${recParts[v].deity}`)
    ctx.check(
      namedLagnas.join(' ') === wantNamed.filter((x) => /^D\d+$/.test(x)).join(' ') && namedLagnas.includes('D10') && namedLagnas.includes('D24') && capVt.includes(`; ${held} others as recorded; `) && partBad.length === 0,
      `at +1:00:00 the probe names the Lagnas ${namedLagnas.join(', ')} (BT1: ${wantNamed.join(', ')}) and calls ${held} others as recorded, each against the trial chart${partBad.length ? ` (${partBad.slice(0, 4).join('; ')})` : ''}`,
    )
    await page.keyboard.press('Home')
    await settled(ctx, ID)
    // T-AUDIT at the widest window with the sixteen (the longest lists, and the capped rows' stretches not listed)
    const a120 = await registry(ctx, ID)
    const unread = Object.entries(a120.frames).filter(([, f]) => f.unread > 0)
    ctx.check(
      a120.overlaps === 0 && a120.clipped === 0 && a120.crossings === 0 && a120.small === 0 && a120.problems.length === 0 && unread.length === 0 && typeof a120.timeErrMax === 'number' && a120.timeErrMax <= 1,
      `T-AUDIT at ±120 min with the sixteen at 1440: ${a120.texts} texts, ${a120.strokes} strokes, ${a120.overlaps} overlaps, ${a120.clipped} clipped, ${a120.crossings} crossings, ${a120.small} small, frames within ${a120.timeErrMax} s${a120.problems.length ? ` (${a120.problems.slice(0, 4).join('; ')})` : ''}`,
    )
    ctx.check(a120.nodes > 0 && a120.nodes <= 800, `T-PERF at ±120 min with the sixteen at 1440: ${a120.nodes} nodes (≤ 800 at every window, SCOPE C36)`)
    // a narrow stretch, too narrow for any words (SCOPE C36): the narrowest listed one whose fill lies whole in the view
    // above the footer, at least 3 px wide so the pointer lands in it; the plot's pointer title over it is its title
    const narrow = await page.evaluate((card) => {
      const sc = document.querySelector(`${card} .sl-scroll`).getBoundingClientRect()
      const foot = document.querySelector(`${card} .sl-fold`)?.getBoundingClientRect().top ?? sc.bottom
      const plot = document.querySelector(`${card} svg.inst-svg`).getBoundingClientRect()
      let best = null
      for (const row of new Set([...document.querySelectorAll(`${card} svg.inst-svg rect[data-row]`)].map((r) => r.getAttribute('data-row')))) {
        const rects = [...document.querySelectorAll(`${card} svg.inst-svg rect[data-row="${row}"]:is(.inst-seg-a, .inst-seg-b, .sl-unl)`)].sort((a, b) => Number(a.getAttribute('x')) - Number(b.getAttribute('x')))
        const xs = [...document.querySelectorAll(`${card} svg.inst-svg text.sl-v[data-row="${row}"]`)].map((t) => Number(t.getAttribute('x')))
        rects.forEach((r, k) => {
          const b = r.getBoundingClientRect()
          const x0 = Number(r.getAttribute('x'))
          const x1 = x0 + Number(r.getAttribute('width'))
          if (r.classList.contains('sl-unl') || b.width < 3 || b.top < sc.top || b.bottom > foot || b.left < plot.left || xs.some((x) => x0 <= x && x < x1)) return
          if (!best || b.width < best.w) best = { row, k, w: b.width }
        })
      }
      return best
    }, CARD)
    const nt = narrow ? await hoverTitle(ctx, narrow.row, narrow.k, 'mid') : { title: null, bad: ['no stretch without words in view'] }
    await page.mouse.move(0, 0)
    ctx.check(
      narrow !== null && nt.title !== null && nt.bad.length === 0,
      `a narrow stretch with no words (${narrow ? `${narrow.row} stretch ${narrow.k + 1}, ${narrow.w.toFixed(1)} px` : 'none found'}): the plot's pointer title over it reads “${nt.title}”, the row's spoken stretch and the fill's ends${nt.bad.length ? ` (${nt.bad.join('; ')})` : ''}`,
    )
    // the body scrolled to the capped rows: their stretches beyond the chart's lists drawn `not listed`
    const capRows = await page.evaluate((card) => {
      const sc = document.querySelector(`${card} .sl-scroll`)
      const row = document.querySelector(`${card} .sl-row[data-row="lagna-D40"]`)
      sc.scrollTop += row.getBoundingClientRect().top - sc.getBoundingClientRect().top - 40
      // in view: in the scroll box above the pinned footer, which covers its foot (review 3: the whole box was read)
      const v = sc.getBoundingClientRect()
      const fold = document.querySelector(`${card} .sl-fold`)?.getBoundingClientRect()
      const bottom = fold ? Math.min(v.bottom, fold.top) : v.bottom
      const words = [...document.querySelectorAll(`${card} svg.inst-svg text.sl-unl-t`)].map((t) => ({ r: t.getBoundingClientRect(), text: (t.textContent ?? '').replace(/\u00a0/g, ' ') }))
      return ['lagna-D40', 'lagna-D45', 'lagna-D60'].map((id) => {
        const rects = [...document.querySelectorAll(`${card} svg.inst-svg rect.sl-unl[data-row="${id}"]`)].map((r) => r.getBoundingClientRect()).sort((a, b) => a.left - b.left)
        // each stretch's words: the lane text whose middle stands in it
        const said = rects.map((b) => words.find((w) => w.r.left + w.r.width / 2 > b.left && w.r.left + w.r.width / 2 < b.right && w.r.top + w.r.height / 2 > b.top && w.r.top + w.r.height / 2 < b.bottom)?.text ?? null)
        return { id, unlisted: rects.length, said, inView: rects.length > 0 && rects.every((b) => b.top >= v.top - 0.5 && b.bottom <= bottom + 0.5) }
      })
    }, CARD)
    await settled(ctx, ID)
    ctx.check(capRows.every((r) => r.unlisted >= 1 && r.inView), `scrolled to the capped rows at ±120 min: ${capRows.map((r) => `${r.id} ${r.unlisted} stretches not listed${r.inView ? ', in view' : ', out of view'}`).join('; ')}`)
    // the lane says why past its listing, the cap's words, and `not listed` before it (T1-06 Caps, IN-sandhi §7; S12
    // review 1 of wave 4, item 15: the words were in the spoken line and the titles only)
    ctx.check(
      capRows.every((r) => r.unlisted === 2 && r.said[0] === 'not listed' && r.said[1] === 'more than 64 changes within ±120 min'),
      `the capped rows' lanes at ±120 min, 1440: ${capRows.map((r) => `${r.id} “${r.said.map((x) => x ?? '(no words)').join('” … “')}”`).join('; ')} (want “not listed” before the listing, “more than 64 changes within ±120 min” past it)`,
    )
    // the shot of the capped rows is taken here, the body scrolled to them (S12 review 1: taken after the wheel checks
    // below, it showed the top of the body and no capped row)
    const cappedTop = await page.locator(`${CARD} .sl-scroll`).evaluate((sc) => sc.scrollTop)
    ctx.check(cappedTop > 0, `the capped rows' shot is taken with the body scrolled to them (${cappedTop} px)`)
    await ctx.shot('sandhi-all16-120-capped-1440', page.locator(CARD))
    // a wheel over the pinned footer, and over the band the card's surface covers at a row's snap point, scrolls the
    // body, not the canvas (IN-sandhi §6; review 3: the footer is not in the scroll box, so its wheel went to the canvas)
    const scrolls = () =>
      page.evaluate((card) => {
        const sc = document.querySelector(`${card} .sl-scroll`)
        const ws = document.querySelector(card).closest('.workspace')
        return { sc: sc.scrollTop, ws: ws?.scrollTop ?? 0 }
      }, CARD)
    await page.locator(`${CARD} .sl-scroll`).evaluate((sc) => {
      sc.scrollTop = 0
    })
    await settled(ctx, ID)
    const foldBox = await page.locator(`${CARD} .sl-fold`).boundingBox()
    const w0 = await scrolls()
    await page.mouse.move(foldBox.x + foldBox.width / 2, foldBox.y + foldBox.height / 2)
    await page.mouse.wheel(0, 100)
    await page.waitForTimeout(300)
    const w1 = await scrolls()
    // to a later row's snap point (its option top): the top band shows, and a wheel up over it scrolls the body back
    await page.locator(`${CARD} .sl-scroll`).evaluate((sc) => {
      sc.scrollTop = parseFloat(sc.querySelectorAll('.sl-snap')[3].style.top)
    })
    await settled(ctx, ID)
    const topBox = await page.locator(`${CARD} .sl-top`).boundingBox()
    const w2 = await scrolls()
    if (topBox) {
      await page.mouse.move(topBox.x + topBox.width / 2, topBox.y + topBox.height / 2)
      await page.mouse.wheel(0, -100)
      await page.waitForTimeout(300)
    }
    const w3 = await scrolls()
    await page.mouse.move(0, 0)
    ctx.check(
      w1.sc > w0.sc && w1.ws === w0.ws && topBox !== null && topBox.height > 0 && topBox.height <= 3.5 && w3.sc < w2.sc && w3.ws === w2.ws,
      `a wheel over the footer scrolls the body ${w0.sc} → ${w1.sc} px (the canvas ${w0.ws} → ${w1.ws}); at the snap point ${w2.sc} px the top band is ${topBox?.height.toFixed(1)} px, and a wheel up over it scrolls the body to ${w3.sc} px (the canvas ${w2.ws} → ${w3.ws})`,
    )
    await page.locator(`${CARD} .sl-scroll`).evaluate((el) => el.scrollTo(0, 0))
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor({ state: 'detached' })
    await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
    await layersLanded(ctx)
  })

  await ctx.step('Sandhi Ladder: T-LINK both ways between the D9 row and the D9 slot chart', async () => {
    await openSandhi(ctx)
    const fig = 'figure.chart[data-chart-id="ov-D9"]'
    const chartState = async () =>
      page.evaluate((f) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const el = panel.querySelector(f)
        return {
          lagna: Number(el.querySelector('g.lbl[data-point="As"]')?.getAttribute('data-sign')),
          hover: el.querySelector('svg[data-hover-sign]')?.getAttribute('data-hover-sign') ?? null,
          pressed: [...el.querySelectorAll('polygon.cell-hit[aria-pressed="true"]')].map((p) => Number(p.getAttribute('data-hit'))),
        }
      }, fig)
    // the selected rows, and the values (signs 0..11) of the D9 row's outlined stretches
    const ladder = async () => ({
      selected: await page.locator(`${CARD} .sl-row[aria-selected="true"]`).evaluateAll((els) => els.map((x) => x.getAttribute('data-row'))),
      linked: await page.locator(`${CARD} svg.inst-svg rect.sl-linked[data-row="lagna-D9"]`).evaluateAll((els) => els.map((x) => Number(x.getAttribute('data-value')))),
    })
    // the point of the Lagna house farthest from every token (the chart's hit test gives a token the pointer before its
    // house, and a token's hit reaches past its glyphs), at least 8 px inside the house, with the chart's own drawing
    // topmost there (its marks pass the pointer through; the drawing's hit test finds the house)
    const houseSpot = async (sign) =>
      page.evaluate(
        ([f, s]) => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const poly = panel.querySelector(`${f} polygon.cell-hit[data-hit="${s}"]`)
          const svg = poly.ownerSVGElement
          const bb = poly.getBBox()
          const ctm = poly.getScreenCTM()
          const toks = [...panel.querySelectorAll(`${f} g.lbl`)].map((g) => g.getBoundingClientRect())
          const inside = (x, y) => {
            const pt = svg.createSVGPoint()
            pt.x = x
            pt.y = y
            return poly.isPointInFill(pt)
          }
          const k = ctm.a
          let best = null
          // why no point qualifies, when none does: the grid points inside, those where another element is topmost
          const why = { inside: 0, covered: {}, best: null }
          for (let i = 1; i < 24; i++)
            for (let j = 1; j < 24; j++) {
              const x = bb.x + (bb.width * i) / 24
              const y = bb.y + (bb.height * j) / 24
              const m = 8 / k
              if (![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([dx, dy]) => inside(x + dx, y + dy))) continue
              why.inside += 1
              const pt = svg.createSVGPoint()
              pt.x = x
              pt.y = y
              const q = pt.matrixTransform(ctm)
              const top = document.elementFromPoint(q.x, q.y)
              if (top !== svg) {
                const name = top ? `${top.tagName.toLowerCase()}${top.getAttribute('class') ? `.${top.getAttribute('class').split(/\s+/).join('.')}` : ''}` : 'nothing'
                why.covered[name] = (why.covered[name] ?? 0) + 1
                continue
              }
              const d = Math.min(...toks.map((r) => Math.hypot(Math.max(0, r.left - q.x, q.x - r.right), Math.max(0, r.top - q.y, q.y - r.bottom))))
              if (best === null || d > best.d) best = { x: q.x, y: q.y, d }
            }
          why.best = best && Math.round(best.d * 10) / 10
          return best && best.d >= 8 ? { spot: best, why: null } : { spot: null, why: JSON.stringify(why) }
        },
        [fig, sign],
      )
    const row = page.locator(`${CARD} .sl-row[data-row="lagna-D9"]`)
    const lagnaCell = (L) => page.locator(`.tab-panel:visible ${fig} polygon.cell-hit[data-hit="${L}"]`)
    const clear = async () => {
      if ((await ladder()).selected.length) {
        await row.focus()
        await page.keyboard.press('Escape')
      }
      await page.mouse.move(2, 2)
    }
    const L = (await chartState()).lagna
    const found = await houseSpot(L)
    ctx.check(found.spot !== null, `the D9 chart's Lagna house (sign ${L}) has a point 8 px inside it, 8 px clear of its tokens, where it is topmost${found.why ? ` (${found.why})` : ''}`)
    await row.hover()
    const h1 = await chartState()
    const l1 = await ladder()
    const here = (await houseSpot(L)).spot
    await page.mouse.move(here.x, here.y)
    await settled(ctx, ID)
    const l2 = await ladder()
    const h2 = await chartState()
    ctx.check(
      h1.hover === String(L) && l2.linked.length > 0 && l2.linked.every((v) => v === L - 1) && l1.selected.length === 0 && l2.selected.length === 0 && h1.pressed.length === 0 && h2.pressed.length === 0,
      `T-LINK hover: the D9 row lights the D9 chart's Lagna sign ${L} (${h1.hover}); the chart's Lagna house outlines ${l2.linked.length} stretches of the D9 row, each holding sign ${L} (${l2.linked.map((v) => v + 1).join(', ') || 'none'}); nothing is selected`,
    )
    await page.mouse.move(2, 2)
    for (const [what, act] of [
      ['a click on the D9 row', () => row.click()],
      ['Enter on the D9 row', () => row.focus().then(() => page.keyboard.press('Enter'))],
      // the spot is read again here: focusing a row scrolls the Overview, so the chart may stand elsewhere by now
      [
        'a click in the D9 chart’s Lagna house',
        async () => {
          const at = (await houseSpot(L)).spot
          await page.mouse.click(at.x, at.y)
        },
      ],
      ['Enter on the D9 chart’s Lagna house', () => lagnaCell(L).focus().then(() => page.keyboard.press('Enter'))],
    ]) {
      await clear()
      await act()
      await settled(ctx, ID)
      const c = await chartState()
      const l = await ladder()
      ctx.check(c.pressed.includes(L) && l.selected.includes('lagna-D9'), `T-LINK: ${what} selects the D9 Lagna in both: the chart presses sign ${c.pressed.join(', ') || 'none'}, the ladder selects ${l.selected.join(', ') || 'no row'}`)
    }
    await clear()
    ctx.check((await chartState()).pressed.length === 0 && (await ladder()).selected.length === 0, 'T-LINK: the ladder’s second Esc clears the selection in both')
    // a press in a stretch of the D9 lane the recorded chart does not hold (IN-sandhi §6): the probe moves there and the
    // row is selected in the ladder only. The inspector reads the recorded chart, so the D9 slot (now the trial chart)
    // presses no sign, and the sign selected there at t₀ just before is cleared: no description of the trial slot's
    // sign against the recorded Lagna. The widest such stretch, at a point 16 px or more clear of the probe's stem
    await row.click()
    await settled(ctx, ID)
    const pre = await chartState()
    const spot = await page.evaluate(
      ([card, rec]) => {
        const svg = document.querySelector(`${card} svg.inst-svg`)
        const px = svg.querySelector('[data-hit="probe"]').getBoundingClientRect()
        const stem = px.left + px.width / 2
        const segs = [...svg.querySelectorAll('rect[data-row="lagna-D9"][data-value]:is(.inst-seg-a, .inst-seg-b)')]
          .map((r) => ({ b: r.getBoundingClientRect(), v: Number(r.getAttribute('data-value')) }))
          .filter((x) => x.v !== rec)
          .sort((a, b) => b.b.width - a.b.width)
        for (const s of segs)
          for (const f of [0.5, 0.25, 0.75]) {
            const x = s.b.left + s.b.width * f
            if (Math.abs(x - stem) >= 16) return { x, y: s.b.top + s.b.height / 2, v: s.v }
          }
        return null
      },
      [CARD, L - 1],
    )
    ctx.check(spot !== null, 'the D9 lane has a listed stretch the recorded chart does not hold, with a point 16 px clear of the probe')
    if (spot) {
      await page.mouse.click(spot.x, spot.y)
      await settled(ctx, ID)
      await slotsAt(ctx, trialMark((await probeSec(ctx)) * 1000))
      const c = await chartState()
      const l = await ladder()
      const sec = await probeSec(ctx)
      const ins = ((await page.locator('aside.inspector .hero .pos-sub').first().textContent().catch(() => null)) ?? '').trim()
      ctx.check(
        pre.pressed.includes(L) && sec !== 0 && l.selected.includes('lagna-D9') && c.pressed.length === 0 && c.lagna === spot.v + 1 && !/\bD9\b/.test(ins),
        `T-LINK off t₀: a press in the D9 lane's ${spot.v + 1} stretch (not the recorded ${L}) moves the probe to ${sec} s and selects the row in the ladder (${l.selected.join(', ') || 'none'}) only: the D9 slot draws the trial Lagna ${c.lagna} and presses ${c.pressed.join(', ') || 'no sign'} (sign ${pre.pressed.join(', ') || 'none'} pressed at t₀ before, now cleared), the inspector names no D9 sign (“${ins}”)`,
      )
      await page.keyboard.press('Home')
      await clear()
    }
  })

  await ctx.step('Sandhi Ladder: pins, the window, the row list and the Esc chain; the saved chart is untouched', async () => {
    await openSandhi(ctx)
    const card = page.locator(CARD)
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('p')
    await settled(ctx, ID)
    const tag = (await card.locator('svg.inst-svg text.sl-pin-t').allTextContents()).join(' ')
    ctx.check(/^P1( \+1:00)?$/.test(tag), `P pins the probe: its tag reads “${tag}”`)
    // the inspector's Trial time section (IN-sandhi §2a): off t₀ the trial note and the card's words at the probe (its
    // value text less the offset), the Pins list the card's pin; its Pin says a pin already set, Back to t₀ returns
    await page.waitForFunction((sel) => document.querySelector(`${sel} .sl-ins-p`) !== null, TRIAL_SEC)
    const sec1 = await trialSection(ctx)
    const vt = (await page.locator(PROBE).getAttribute('aria-valuetext')) ?? ''
    ctx.check(
      sec1 !== null && sec1.h === 'Trial time' && sec1.trial && sec1.r === 'Trial +1:00 · not the recorded time' && sec1.p !== null && vt === `plus 1 minute, ${sec1.p}` && sec1.pins[0] === 'P1' && sec1.pins[1]?.startsWith('+1:00 · ') && !sec1.backOff,
      `the inspector's Trial time section at +1:00 reads “${sec1?.r}”, “${sec1?.p}” (the probe says “${vt}”), pins “${sec1?.pins.join(' ')}”`,
    )
    const sec = page.locator(TRIAL_SEC)
    await sec.getByRole('button', { name: 'Pin', exact: true }).click()
    await page.waitForTimeout(400)
    const again = (await page.locator('[role="status"][aria-live="polite"]').last().textContent()) ?? ''
    ctx.check(again === 'P1 +1:00 is pinned already' && (await card.locator('svg.inst-svg text.sl-pin-t').count()) === 1, `its Pin on the pinned offset says “${again}” and adds no pin`)
    await sec.getByRole('button', { name: 'Back to t₀', exact: true }).click()
    await page.waitForFunction((sel) => document.querySelector(`${sel} .sl-ins-r`)?.textContent.startsWith('Recorded'), TRIAL_SEC)
    const sec0 = await trialSection(ctx)
    ctx.check(
      (await probeSec(ctx)) === 0 && sec0.r === 'Recorded · U ±15\u00a0min' && !sec0.trial && sec0.p === null && sec0.backOff && sec0.backOpacity === '0.55' && sec1.backOpacity === '1' && sec0.pins[0] === 'P1',
      `its Back to t₀ returns the probe to ${await probeSec(ctx)} s; the section reads “${sec0.r}”, Back to t₀ disabled: ${sec0.backOff} (opacity ${sec0.backOpacity}, ${sec1.backOpacity} off t₀), pins “${sec0.pins.join(' ')}”`,
    )
    await ctx.shot('sandhi-inspector-trial-time', page.locator(TRIAL_SEC))
    // one title per section (IN-sandhi §2a, §9 R35): with no focus the Inspector heads its own section `Birth time` (the
    // U note and the Lagnas' stability) and the ladder's stands under it as `Trial time` (S12 review 2: both read `Birth
    // time`)
    const heads = await page.evaluate(() => [...document.querySelectorAll('aside.inspector section.ins-sec > .sec-h > h2')].map((h) => ({ sec: h.closest('section')?.getAttribute('data-sec') ?? '', h: h.textContent ?? '' })))
    const twice = heads.filter((x, i) => heads.findIndex((y) => y.h === x.h) !== i)
    ctx.check(
      twice.length === 0 && heads.some((x) => x.sec === 'sensitivity' && x.h === 'Birth time') && heads.some((x) => x.sec === 'sandhi.trialTime' && x.h === 'Trial time'),
      `the inspector heads each of its sections once: ${heads.map((x) => `${x.sec} “${x.h}”`).join(', ')}${twice.length ? ` (twice: ${twice.map((x) => x.h).join(', ')})` : ''}`,
    )
    await ctx.shot('sandhi-inspector-whole', page.locator('aside.inspector'))
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('+')
    ctx.check(await card.getByRole('radio', { name: '±60 min', exact: true }).isChecked(), '+ widens the window to ±60 min (its radio checked)')
    await page.keyboard.press('-')
    ctx.check(await card.getByRole('radio', { name: '±30 min', exact: true }).isChecked(), '− narrows it back to ±30 min')
    // with the focus on a Window radio, + and − move the focus to the preset they check, as the group's arrows do, so
    // the focused radio says the new window and Space never checks the old one again (S12 review 1: the focus stayed
    // on the radio left unchecked, and nothing was said)
    await card.getByRole('radio', { name: '±30 min', exact: true }).focus()
    const winFocus = () => page.evaluate(() => ({ name: document.activeElement?.closest('label')?.textContent?.replace(/\s+/g, ' ').trim() ?? document.activeElement?.tagName, checked: document.activeElement?.checked === true }))
    await page.keyboard.press('+')
    const onPlus = await winFocus()
    await page.keyboard.press('Space')
    const afterSpace = await card.getByRole('radio', { name: '±60 min', exact: true }).isChecked()
    await page.keyboard.press('-')
    const onMinus = await winFocus()
    ctx.check(
      onPlus.name === '±60 min' && onPlus.checked && afterSpace && onMinus.name === '±30 min' && onMinus.checked && (await card.getByRole('radio', { name: '±30 min', exact: true }).isChecked()),
      `+ on the ±30 min radio checks ±60 min and moves the focus to it (${onPlus.name}, checked: ${onPlus.checked}); Space keeps ±60 min: ${afterSpace}; − moves it back to ±30 min (${onMinus.name}, checked: ${onMinus.checked})`,
    )
    await page.locator(PROBE).focus()
    // a pointer's grab of the probe, then a click on a row's header in the plot: the row takes the focus and keeps it
    // through the re-render the click makes, so the next key acts on the row (IN-sandhi §6)
    await dragProbe(ctx, 24)
    await settled(ctx, ID)
    await card.locator('.sl-row[data-row="lagna-D10"]').click()
    await settled(ctx, ID)
    const took = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(document.activeElement?.getAttribute('data-row') ?? document.activeElement?.getAttribute('data-hit') ?? document.activeElement?.tagName ?? null)))))
    ctx.check(took === 'lagna-D10', `after a drag of the probe, a click on the D10 row's header leaves the focus on that row (${took})`)
    await page.keyboard.press('ArrowUp')
    const up = await page.evaluate(() => document.activeElement?.getAttribute('data-row') ?? document.activeElement?.getAttribute('data-hit') ?? null)
    ctx.check(up !== null && up !== 'lagna-D10' && up.startsWith('lagna-'), `and ↑ then moves the focus to the row above it (${up}), not the probe`)
    await card.locator('.sl-row').first().focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-row'))
    ctx.check(focused === 'lagna-D10', `↓ ↓ in the row list reach the D10 row (${focused})`)
    await page.keyboard.press('Enter')
    ctx.check((await card.locator('.sl-row[aria-selected="true"]').getAttribute('data-row')) === 'lagna-D10', 'Enter selects the row')
    await settled(ctx, ID)
    ctx.check((await card.locator('svg.inst-svg rect.sl-selrow').count()) === 1, 'the selected row is outlined in the drawing')
    await page.keyboard.press('Escape')
    // off the probe (the focus on the D10 row) the first Esc says where the probe went, as Home does (IN-sandhi §5)
    await page.waitForTimeout(400)
    const escSaid = (await page.locator('[role="status"][aria-live="polite"]').last().textContent()) ?? ''
    const escAt = (await page.locator(PROBE).getAttribute('aria-valuetext')) ?? ''
    ctx.check(
      (await probeSec(ctx)) === 0 && (await card.locator('.sl-row[aria-selected="true"]').count()) === 1 && escSaid === `Probe: ${escAt}`,
      `the first Esc returns the probe to t₀, keeps the selection, and says “${escSaid}” (the probe reads “${escAt}”)`,
    )
    await page.keyboard.press('Escape')
    ctx.check((await card.locator('.sl-row[aria-selected="true"]').count()) === 0, 'the second Esc clears the selection')
    // off the row list the second Esc says what it cleared, as the card's other keys off their controls do (IN-sandhi
    // §5; S12 review 1 of wave 3: from the probe it cleared the row and the slot's sign in silence)
    await card.locator('.sl-row[data-row="lagna-D10"]').click()
    await card.locator('.sl-row[data-row="lagna-D10"][aria-selected="true"]').waitFor()
    await page.locator(PROBE).focus()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    const clearSaid = (await page.locator('[role="status"][aria-live="polite"]').last().textContent()) ?? ''
    ctx.check(
      (await probeSec(ctx)) === 0 && (await card.locator('.sl-row[aria-selected="true"]').count()) === 0 && (await card.count()) === 1 && clearSaid === 'Selection cleared',
      `with the probe at t₀, Esc on the probe clears the D10 row's selection, keeps the card open and says “${clearSaid}”`,
    )
    await page.keyboard.press('Escape')
    await page.locator(CARD).waitFor({ state: 'detached' })
    // the focus goes back to the opener where it still stands, else to the chart's name (IN-sandhi §2): never left on
    // the body
    const back = await focusAfterClose(ctx)
    ctx.check(back.ok, `the third Esc hands the focus back (${back.at}), not to the body`)
    const ids = await page.evaluate(() => [...[...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0).querySelectorAll('.view-overview .slots figure.chart')].map((f) => f.getAttribute('data-chart-id')).join(' '))
    ctx.check(ids === 'ov-D1 ov-moon ov-D9', `the third Esc closes it and the user's slots return (${ids})`)
    ctx.check((await page.locator('.inst-status').count()) === 0, 'the status bar holds no trial once it is closed')
    ctx.check((await page.locator(TRIAL_SEC).count()) === 0, 'the inspector draws no Trial time section once it is closed')
    ctx.check((await savedChart(ctx, REF)) === before, 'the saved chart reads back identical after the session: the recorded time was never changed')
  })

  await ctx.step('Sandhi Ladder: the header controls, the trial note, the row list after E, the announcements, the keys and a trial slot', async () => {
    await openSandhi(ctx)
    const card = page.locator(CARD)
    // the header (IN-sandhi §5): the Window control a radiogroup of one Tab stop whose arrows stay in it; the Flip
    // stepper named; `All 16 Lagnas`; the controls 8 px apart
    const head = await page.evaluate((c) => {
      const ctl = document.querySelector(`${c} .sl-ctl`)
      const kids = [...ctl.children].map((e) => e.getBoundingClientRect())
      const gaps = kids.slice(1).map((r, i) => Math.round((r.left - kids[i].right) * 10) / 10)
      const group = document.querySelector(`${c} .sl-win [role="radiogroup"]`)
      return {
        gaps,
        radios: group ? [...group.querySelectorAll('input[type="radio"]')].map((r) => ({ name: r.closest('label').textContent.replace(/\s+/g, ' '), checked: r.checked })) : [],
        step: document.querySelector(`${c} .sl-step`)?.textContent ?? null,
        all: [...document.querySelectorAll(`${c} .sl-all`)].map((b) => b.textContent).join(),
      }
    }, CARD)
    ctx.check(head.radios.length === 5 && head.radios.filter((r) => r.checked).length === 1 && head.step === 'Flip' && head.all === 'All 16 Lagnas' && head.gaps.every((g) => g === 8), `the header: a Window radiogroup of ${head.radios.length} presets (${head.radios.filter((r) => r.checked).map((r) => r.name)} checked), the stepper “${head.step}”, “${head.all}”, the controls ${head.gaps.join(', ')} px apart`)
    await card.getByRole('radio', { name: '±30 min', exact: true }).focus()
    await page.keyboard.press('ArrowRight')
    const win = { probe: await probeSec(ctx), checked: await card.getByRole('radio', { name: '±60 min', exact: true }).isChecked(), focus: await page.evaluate(() => document.activeElement?.closest('label')?.textContent?.replace(/\s+/g, ' ') ?? null) }
    ctx.check(win.probe === 0 && win.checked && win.focus === '±60 min', `→ in the Window control moves the preset (±60 min checked, focus on ${win.focus}) and not the probe (${win.probe} s)`)
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Tab')
    const afterWin = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    ctx.check(afterWin === 'Previous flip', `Tab leaves the Window control in one stop, to the Flip stepper (${afterWin})`)
    // the trial note is fitted at the weight it is drawn at: never cut, Latin and Devanagari, at 1280, 1366 and 1440
    const noteFits = []
    for (const numerals of ['latin', 'devanagari']) {
      if (numerals === 'devanagari') {
        await setNumerals(ctx, 'devanagari')
        await openSandhi(ctx)
      }
      for (const [w, h] of [[1280, 900], [1366, 768], [1440, 900]]) {
        await ctx.setWindow(w, h)
        await page.locator(PROBE).focus()
        await page.keyboard.press('ArrowRight')
        await settled(ctx, ID)
        const n = await page.evaluate((c) => {
          const el = document.querySelector(`${c} .inst-h > .inst-note`)
          const span = el?.querySelector('.sl-trial')
          return { text: span?.textContent ?? '', sw: el?.scrollWidth ?? 0, cw: el?.clientWidth ?? 0, weight: span ? getComputedStyle(span).fontWeight : '' }
        }, CARD)
        noteFits.push(`${numerals} ${w}: “${n.text}” ${n.sw}/${n.cw}`)
        ctx.check(n.text.startsWith(numerals === 'latin' ? 'Trial +1:00' : 'Trial +१:००') && n.sw <= n.cw && n.weight === '500', `the trial note at ${w} × ${h} (${numerals}) is whole in its box at 500: “${n.text}” (${n.sw} ≤ ${n.cw} px)`)
        await page.keyboard.press('Home')
      }
      if (numerals === 'devanagari') {
        await setNumerals(ctx, 'latin')
        await openSandhi(ctx)
      }
    }
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    // the selected row's mark: a straight 2 px rule (IN-sandhi §6)
    await card.locator('.sl-row[data-row="lagna-D9"]').click()
    // 12 px, the 18 px row less 3 px each end, centred on the row: 6 px inside its 24 px option, so it never continues
    // the ring of a focused row above it (S12 review 2 of wave 4: an 18 px rule met that ring 1.5 px under its corner)
    const mark = await card.locator('.sl-row[data-row="lagna-D9"]').evaluate((el) => {
      const cs = getComputedStyle(el, '::after')
      return { w: cs.width, h: cs.height, top: cs.top, option: el.getBoundingClientRect().height, radius: cs.borderTopLeftRadius, shadow: cs.boxShadow, bg: cs.backgroundColor }
    })
    ctx.check(
      mark.w === '2px' && mark.h === '12px' && mark.top === '6px' && mark.option === 24 && mark.radius === '0px' && mark.shadow === 'none' && mark.bg !== 'rgba(0, 0, 0, 0)',
      `the selected row's mark is a straight 2 × 12 px rule, centred on its 18 px row (${JSON.stringify(mark)})`,
    )
    // the Esc chain (t₀, then the selection, then close): Esc until the selection is clear, the card still open
    for (let i = 0; i < 2 && (await card.locator('.sl-row[data-row="lagna-D9"]').getAttribute('aria-selected')) === 'true'; i++) await page.keyboard.press('Escape')
    // the row list's roving position is a row: D45 focused with the sixteen shown, then E, keeps one row Tab stop and
    // the focus on a row (IN-sandhi §6)
    await page.locator(PROBE).focus()
    await page.keyboard.press('e')
    await card.locator('.sl-row[data-row="lagna-D60"]').waitFor()
    await card.locator('.sl-row[data-row="lagna-D40"]').focus()
    await page.keyboard.press('e')
    await card.locator('.sl-row[data-row="lagna-D60"]').waitFor({ state: 'detached' })
    await settled(ctx, ID)
    const rov = await page.evaluate((c) => ({ stops: [...document.querySelectorAll(`${c} .sl-row`)].filter((r) => r.tabIndex === 0).map((r) => r.getAttribute('data-row')), active: document.activeElement?.getAttribute('data-row') ?? document.activeElement?.tagName }), CARD)
    await card.locator('.sl-cellb').first().focus()
    await page.keyboard.press('Tab')
    const fromBar = await page.evaluate(() => document.activeElement?.getAttribute('data-row') ?? document.activeElement?.getAttribute('data-hit'))
    // D40 gone, the next row of the sixteen that still stands is D45
    ctx.check(rov.stops.length === 1 && rov.stops[0] === 'lagna-D45' && rov.active === 'lagna-D45' && fromBar === 'lagna-D45', `E with the focus on D40, a row the sixteen alone show: one row Tab stop (${rov.stops}), the focus on ${rov.active}, and Tab from the bar lands on ${fromBar}`)
    // the keys the review found unpressed: a row's ←/→ move the probe and say so; the bar's ←/→/Home/End, Enter on a
    // varga outside the default rows and on one of them; PageUp then ↓ on the probe; Copy as text off t₀ with a pin
    // → and ← on a row put the probe at the midpoint of the next and the previous listed stretch (IN-sandhi §6,
    // RowsOverlay): the D9 row's stretches from the engine's list over the window (BT1's beyond ±U, the chart's within),
    // the probe at t₀ first; the live region names the instant by its clock reading (S12 review 1 of wave 3: the check
    // took any move right and any move back)
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    const wRow = Number((await page.evaluate((c) => document.querySelector(`${c} .sl-win input:checked`)?.closest('label')?.textContent ?? '', CARD)).match(/±(\d+)/)?.[1])
    const recRow = await engineAt(ctx, REF, null)
    const d9Changes = wRow * MIN > recRow.s.uncertaintySec * 1000 ? (await engineLayers(ctx, REF, wRow)).win?.facts.find((f) => f.fact === 'lagna' && f.varga === 'D9')?.changes : recRow.s.facts.find((f) => f.fact === 'lagna' && f.varga === 'D9')?.changes
    const ends = [-wRow * MIN, ...(d9Changes ?? []).map((c) => c.atMs).filter((ms) => ms > -wRow * MIN && ms < wRow * MIN), wRow * MIN]
    const k0 = ends.findIndex((x, i) => x <= 0 && 0 < ends[i + 1])
    const mid = (i) => Math.round((ends[i] + ends[i + 1]) / 2)
    const wantR = k0 >= 0 && k0 + 2 < ends.length ? mid(k0 + 1) : null
    const wantL = k0 >= 0 ? mid(k0) : null
    // the birthplace clock's reading at an offset from 04:52:00 IST: the second it falls in, as the card writes a clock
    // time (an offset truncates toward t₀, a clock time floors: −4:36.5 reads 04:47:23)
    const readingAt = (ms) => {
      const t = 4 * 3600 + 52 * 60 + Math.floor(ms / 1000)
      return [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60].map((x) => String(x).padStart(2, '0')).join(':')
    }
    const liveNow = async () => {
      await page.waitForTimeout(400)
      return (await page.locator('[role="status"][aria-live="polite"]').last().textContent()) ?? ''
    }
    await card.locator('.sl-row[data-row="lagna-D9"]').focus()
    await page.keyboard.press('ArrowRight')
    const r1 = await probeSec(ctx)
    const said = await liveNow()
    ctx.check(
      d9Changes != null && wantR !== null && r1 === Math.trunc(wantR / 1000) && said.startsWith('Probe: ') && said.includes(`, ${readingAt(wantR)}:`),
      `→ on the D9 row at ±${wRow} min puts the probe at the midpoint of its next stretch, ${wantR === null ? 'none' : offsetSec(wantR)} (${r1} s), and says where (“${said}”, ${wantR === null ? '' : readingAt(wantR)})`,
    )
    await page.keyboard.press('ArrowLeft')
    const r0 = await probeSec(ctx)
    const saidBack = await liveNow()
    ctx.check(
      wantL !== null && r0 === Math.trunc(wantL / 1000) && saidBack.startsWith('Probe: ') && saidBack.includes(`, ${readingAt(wantL)}:`),
      `← on the row puts it back at the midpoint of the stretch holding t₀, ${wantL === null ? 'none' : offsetSec(wantL)} (${r0} s), and says where (“${saidBack}”)`,
    )
    // Home in the row list goes to its first row and leaves the probe where it is, off t₀ (keymap `sandhi.home` acts
    // outside the row list and the varga bar; IN-sandhi §6: Home at D1 once fell through to Back to t₀)
    const firstRow = (await rowIds(ctx))[0]
    await page.keyboard.press('End')
    await page.keyboard.press('Home')
    const rowHome = { probe: await probeSec(ctx), row: await page.evaluate(() => document.activeElement?.getAttribute('data-row') ?? document.activeElement?.tagName ?? null) }
    ctx.check(r0 !== 0 && rowHome.probe === r0 && rowHome.row === firstRow, `End then Home in the row list put the focus on its first row (${rowHome.row}, the list's ${firstRow}) and leave the probe off t₀ where it was (${rowHome.probe} s, ${r0} s before)`)
    // the live region's words once the app's 250 ms debounce has set them
    const live = async () => {
      await page.waitForTimeout(400)
      return (await page.locator('[role="status"][aria-live="polite"]').last().textContent()) ?? ''
    }
    // with the sixteen hidden, Enter on D2, whose row the defaults do not show (the defaults D1, D9, D10 and slot 3's
    // D45): the sixteen turn on, D2's row is selected, the focus stays on the cell, and the live region says so, as E
    // off the toggle does (IN-sandhi §5, §6; S12 review 2: the step pressed Enter on D45, a default row)
    const ALL = card.getByRole('button', { name: 'All 16 Lagnas', exact: true })
    const allBefore = await ALL.getAttribute('aria-pressed')
    // Home in the bar goes to its first cell and leaves the probe where it is, off t₀ (as in the row list above)
    const cellAt = () => page.evaluate(() => (document.activeElement?.classList.contains('sl-cellb') ? (document.activeElement.getAttribute('aria-label') ?? '').split(' ')[0] : null))
    await card.locator('.sl-cellb').first().focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    const barFrom = await cellAt()
    await page.keyboard.press('Home')
    const barHome = { probe: await probeSec(ctx), cell: await cellAt() }
    ctx.check(barFrom === 'D3' && barHome.cell === 'D1' && barHome.probe === r0, `Home in the varga bar from ${barFrom} puts the focus on its first cell (${barHome.cell}) and leaves the probe off t₀ where it was (${barHome.probe} s, ${r0} s before)`)
    await page.keyboard.press('ArrowRight')
    const d2At = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
    await page.keyboard.press('Enter')
    await card.locator('.sl-row[data-row="lagna-D2"][aria-selected="true"]').waitFor()
    const d2Said = await live()
    const d2 = { all: await ALL.getAttribute('aria-pressed'), focus: await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '') }
    ctx.check(
      allBefore === 'false' && d2At.startsWith('D2 ') && d2.all === 'true' && d2.focus === d2At && d2Said === 'All 16 Lagnas shown',
      `with the sixteen hidden (All 16 Lagnas pressed: ${allBefore}), Enter on “${d2At.split(':')[0]}” turns them on (pressed: ${d2.all}), selects the D2 row, keeps the focus on the cell (“${d2.focus.split(':')[0]}”) and says “${d2Said}”`,
    )
    // E on the cell hides them again; then Enter on D45, a default row, selects it with the sixteen still hidden
    await page.keyboard.press('e')
    await card.locator('.sl-row[data-row="lagna-D60"]').waitFor({ state: 'detached' })
    await page.keyboard.press('End')
    await page.keyboard.press('ArrowLeft')
    const barAt = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    await page.keyboard.press('Enter')
    await card.locator('.sl-row[data-row="lagna-D45"][aria-selected="true"]').waitFor()
    const d45All = await ALL.getAttribute('aria-pressed')
    await page.keyboard.press('Home')
    const d45Home = { probe: await probeSec(ctx), cell: await cellAt() }
    ctx.check(
      /^D45 /.test(barAt ?? '') && d45All === 'false' && d45Home.cell === 'D1' && d45Home.probe === r0,
      `End then ← in the bar reach D45 (${barAt?.split(':')[0]}); Enter selects its row, a default row, the sixteen still hidden (pressed: ${d45All}); Home then goes to ${d45Home.cell} and leaves the probe at ${d45Home.probe} s (${r0} s before)`,
    )
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('PageUp')
    const up = await probeSec(ctx)
    await page.keyboard.press('ArrowDown')
    ctx.check(up === 600 && (await probeSec(ctx)) === 540, `PageUp then ↓ on the probe: +600 s, then +540 s (${up}, ${await probeSec(ctx)})`)
    // the card's keys off their controls say what they did (IN-sandhi §5): + and − the window, E the sixteen, P the pin,
    // ] with no flip further on why it does not step
    await page.keyboard.press('+')
    const wider = await live()
    await page.keyboard.press('-')
    const narrower = await live()
    // `=`, the unshifted `+` the keymap lists beside it (shell/keymap.ts `sandhi.window`), widens as `+` does
    await page.keyboard.press('=')
    const equals = { said: await live(), checked: await card.getByRole('radio', { name: '±60 min', exact: true }).isChecked() }
    await page.keyboard.press('-')
    const back = { said: await live(), checked: await card.getByRole('radio', { name: '±30 min', exact: true }).isChecked() }
    await page.keyboard.press('e')
    const shownAll = await live()
    await page.keyboard.press('e')
    const hiddenAll = await live()
    ctx.check(
      wider === 'Window ±60\u00a0min' && narrower === 'Window ±30\u00a0min' && shownAll === 'All 16 Lagnas shown' && hiddenAll === 'All 16 Lagnas hidden',
      `+, −, E and E again with the focus on the probe say “${wider}”, “${narrower}”, “${shownAll}”, “${hiddenAll}”`,
    )
    ctx.check(
      equals.said === 'Window ±60\u00a0min' && equals.checked && back.said === 'Window ±30\u00a0min' && back.checked,
      `= with the focus on the probe says “${equals.said}” and checks ±60 min (${equals.checked}); − then says “${back.said}” and checks ±30 min (${back.checked})`,
    )
    await page.keyboard.press('p')
    await settled(ctx, ID)
    const pinned = await live()
    ctx.check(/^Pin P[1-3] \+9:00( \(at most 3 pins: the first one goes\))?$/.test(pinned), `P on the probe at +9:00 says “${pinned}”`)
    await copyEqualsSpoken(ctx, ID)
    // the card's accessibility tree (T-A11Y `axTree`, logged for IQ's VoiceOver pass; S12 review 1 of wave 3: never
    // taken): one slider, the probe; the row list, whose options are the rows' spoken lines in order, the selected row's
    // alone selected; the Window radiogroup, its preset checked. Playwright's snapshot gives an SVG slider its role, name
    // and states but no value, so the probe's value text is read from its node. Its YAML single-quotes a key that holds
    // a YAML mark (`''` for a quote; the name inside is JSON) and leaves out a name over 900 characters (Playwright 1.65
    // renderAriaSnapshotAsYaml), as the D45 row's at ±30 min: such a row's name is read through getByRole, which
    // matches the whole accessible name
    const ax = await axTree(ctx, ID)
    console.log(`S12 axTree at +9:00 with a pin:\n${ax}`)
    const axLines = ax.split('\n').map((l) => l.trim())
    const axNode = (l) => {
      const body = l.replace(/^- /, '')
      const quoted = body.match(/^'((?:[^']|'')*)'/)
      const key = quoted ? quoted[1].replace(/''/g, "'") : body
      const m = key.match(/^([a-z]+)(?: ("(?:[^"\\]|\\.)*"))?(.*)$/)
      return m ? { role: m[1], name: m[2] ? JSON.parse(m[2]) : null, states: m[3] } : null
    }
    const nodes = axLines.filter((l) => l.startsWith('- ')).map(axNode).filter((n) => n !== null)
    const ofRole = (role) => nodes.filter((n) => n.role === role)
    const sliders = ofRole('slider')
    const options = ofRole('option')
    const rowsSaid = await card.locator('.sl-row').evaluateAll((els) => els.map((e) => ({ said: (e.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim(), selected: e.getAttribute('aria-selected') === 'true' })))
    const spokenRows = rowsSaid.map((r) => r.said)
    const byRole = []
    for (const r of rowsSaid) byRole.push(await card.getByRole('option', { name: r.said, exact: true, selected: r.selected }).count())
    const optionApart = options.findIndex((o, i) => (o.name === null ? !(spokenRows[i]?.length > 900) : o.name !== spokenRows[i]) || o.states.includes('[selected]') !== rowsSaid[i].selected)
    const longRows = options.filter((o) => o.name === null).length
    const radios = ofRole('radio')
    const checkedRadio = radios.filter((n) => n.states.includes('[checked]')).map((n) => n.name)
    const vtext = (await page.locator(PROBE).getAttribute('aria-valuetext')) ?? ''
    ctx.check(
      sliders.length === 1 &&
        sliders[0].name === 'Trial time' &&
        vtext.startsWith('plus 9 minutes, ') &&
        ofRole('listbox').some((n) => n.name === 'Facts') &&
        options.length === spokenRows.length &&
        optionApart < 0 &&
        byRole.every((n) => n === 1) &&
        rowsSaid.filter((r) => r.selected).length === 1 &&
        ofRole('radiogroup').some((n) => n.name === 'Window') &&
        radios.length === 5 &&
        checkedRadio.join() === '±30 min',
      `the card's accessibility tree (${axLines.length} lines): ${sliders.length} slider (${sliders.map((n) => n.name).join(', ')}, its value text “${vtext.slice(0, 40)}…”), the listbox “Facts” with ${options.length} options for ${spokenRows.length} rows${optionApart < 0 ? ', each the row’s spoken line in order' : ` (first apart: row ${optionApart}, “${options[optionApart]?.name?.slice(0, 60)}” ${options[optionApart]?.states})`}, ${longRows} of them over the snapshot's 900 characters; each row's whole line its option's name with its selection (${byRole.join(',')}), ${rowsSaid.filter((r) => r.selected).length} selected; the Window radiogroup's ${radios.length} radios with ${checkedRadio.join(', ') || 'none'} checked`,
    )
    let last = null
    for (let i = 0; i < 80 && last !== (await probeSec(ctx)); i++) {
      last = await probeSec(ctx)
      await page.keyboard.press(']')
    }
    const noFlip = await live()
    ctx.check(noFlip === 'No flip listed after the probe within ±30\u00a0min', `] past the last flip (the probe at ${last} s) says why it does not step: “${noFlip}”`)
    await page.keyboard.press('Home')
    if (await card.locator('.sl-row[data-row="lagna-D60"]').count()) await page.keyboard.press('e')
    await page.keyboard.press('Escape')
    // off t₀ a house or a graha chosen in a trial slot is not pushed to the inspector, which reads the recorded chart:
    // the ladder selects the varga's row instead (IN-sandhi §6)
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await slotsAt(ctx, 'Trial +1:00')
    const inspectorBefore = (await page.locator('aside.inspector').textContent()) ?? ''
    const cell = page.locator('.tab-panel:visible figure.chart[data-chart-id="ov-D9"] polygon.cell-hit[tabindex="0"]')
    await cell.focus()
    await page.keyboard.press('Enter')
    await settled(ctx, ID)
    const afterHouse = await page.evaluate(() => ({ pressed: document.querySelectorAll('.tab-panel:not([hidden]) .view-overview .slots polygon.cell-hit[aria-pressed="true"]').length }))
    const rowSel = await card.locator('.sl-row[aria-selected="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-row')))
    const inspectorAfter = (await page.locator('aside.inspector').textContent()) ?? ''
    ctx.check(afterHouse.pressed === 0 && rowSel.join() === 'lagna-D9' && inspectorAfter === inspectorBefore, `off t₀ a house chosen in the trial D9 slot selects the D9 row (${rowSel.join() || 'none'}), presses no house (${afterHouse.pressed}) and leaves the inspector as it was (${inspectorAfter === inspectorBefore ? 'unchanged' : 'changed'})`)
    await cell.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await settled(ctx, ID)
    const inspectorGraha = (await page.locator('aside.inspector').textContent()) ?? ''
    ctx.check(inspectorGraha === inspectorBefore, `off t₀ a graha chosen in the trial slot leaves the inspector as it was (${inspectorGraha === inspectorBefore ? 'unchanged' : 'changed'})`)
    await closeCard(ctx)
  })

  await ctx.step('Sandhi Ladder: per-tab state (R-Q): the window, the sixteen, the selected row, the probe and the pins survive a view switch and a chart-tab switch, and never cross tabs', async () => {
    await openSandhi(ctx)
    const OTHER = 'E2E Sandhi second tab'
    // the visible tab's card: a hidden tab's panels stay in the DOM, and both tabs hold a card here
    const card = () => page.locator(`.tab-panel:visible ${CARD}`)
    // the pins (per-tab state, IN-sandhi §3: kept while the state is open, a view switch keeping them, cleared when it
    // closes; S12 review 1 of wave 3: never checked across a switch) as the card's spoken list names them (a tag with no
    // room near the probe is left out of the drawing, its pin is not: labelsLeftOut) and as the inspector's Trial time
    // section lists them (its `Pins —` with none, W15)
    const state = async () => {
      const c = card()
      const radios = await c.locator('.sl-win input[type="radio"]').evaluateAll((rs) => rs.filter((r) => r.checked).map((r) => r.closest('label').textContent.replace(/\s+/g, ' ')))
      const sec = await trialSection(ctx)
      return {
        window: radios.join(),
        all: await c.getByRole('button', { name: 'All 16' }).getAttribute('aria-pressed'),
        selected: await c.locator('.sl-row[aria-selected="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-row')).join()),
        probe: Number(await c.locator('svg.inst-svg [data-hit="probe"]').getAttribute('aria-valuenow')),
        pins: (await c.locator('ul.inst-spoken > li').allTextContents()).flatMap((t) => t.match(/^Pin (P\d) /)?.[1] ?? []).join(),
        inspector: sec === null ? 'no section' : sec.pins[0] === 'Pins' ? (sec.pins[1] === '—none' ? '' : `Pins ${sec.pins[1]}`) : sec.pins.filter((_, i) => i % 2 === 0).join(),
      }
    }
    const said = (s) => `window ${s.window}, All 16 ${s.all}, selected ${s.selected || 'none'}, probe ${s.probe} s, pins ${s.pins || 'none'} (the inspector's ${s.inspector || '—'})`
    const DEFAULTS = { window: '±30 min', all: 'false', selected: '', probe: 0, pins: '', inspector: '' }
    await card().getByRole('radio', { name: '±60 min', exact: true }).click()
    await card().getByRole('button', { name: 'All 16' }).click()
    await card().locator('.sl-row[data-row="lagna-D10"]').click()
    await card().locator('svg.inst-svg [data-hit="probe"]').focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('p')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('p')
    await settled(ctx, ID)
    const set = await state()
    const want = { window: '±60 min', all: 'true', selected: 'lagna-D10', probe: 120, pins: 'P1,P2', inspector: 'P1,P2' }
    ctx.check(JSON.stringify(set) === JSON.stringify(want), `R-Q: set on ${REF}: ${said(set)}`)
    await ctx.openTab('Vargas')
    await ctx.openTab('Overview')
    await settled(ctx, ID)
    const afterView = await state()
    ctx.check(JSON.stringify(afterView) === JSON.stringify(want), `R-Q: after a switch to Vargas and back: ${said(afterView)}`)
    // a newly made chart tab opens the state at its defaults: nothing of the other tab's crosses
    await newChart(ctx, { name: OTHER, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata', acc: '±15 min' })
    await ctx.openTab('Overview')
    await ctx.palette('birth-time sensitivity', 'Birth-time sensitivity')
    await card().waitFor()
    await settled(ctx, ID)
    const fresh = await state()
    ctx.check(JSON.stringify(fresh) === JSON.stringify(DEFAULTS), `R-Q: on a new chart tab the state opens at its defaults: ${said(fresh)}`)
    // back on the first tab (the second's card left open: the chart-tab switch alone), its state stands
    await chartTab(ctx, REF).click()
    await page.locator('.chart-header .chart-name', { hasText: REF }).waitFor()
    await card().waitFor()
    await settled(ctx, ID)
    const afterTab = await state()
    ctx.check(JSON.stringify(afterTab) === JSON.stringify(want), `R-Q: after a switch to ${OTHER} and back: ${said(afterTab)}`)
    // and the second tab's still at its defaults
    await chartTab(ctx, OTHER).click()
    await page.locator('.chart-header .chart-name', { hasText: OTHER }).waitFor()
    await settled(ctx, ID)
    const other = await state()
    ctx.check(JSON.stringify(other) === JSON.stringify(DEFAULTS), `R-Q: ${OTHER} after the first tab was shown again: ${said(other)}`)
    // the second tab closed with its card (closeCard would find the first tab's hidden card too)
    await ctx.palette('close chart tab', 'Close chart tab')
    await chartTab(ctx, OTHER).waitFor({ state: 'detached' })
    // the first tab back to the defaults the later steps start from
    await chartTab(ctx, REF).click()
    await page.locator('.chart-header .chart-name', { hasText: REF }).waitFor()
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('Escape')
    await page.locator(CARD).getByRole('button', { name: 'All 16' }).click()
    await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
    // closing the state clears its pins (IN-sandhi §3); opened again it holds none
    await closeCard(ctx)
    await openSandhi(ctx)
    const reset = await state()
    ctx.check(JSON.stringify(reset) === JSON.stringify(DEFAULTS), `R-Q: ${REF} set back to the defaults for the later steps, its pins cleared by the close: ${said(reset)}`)
  })

  await ctx.step('S12-A2 probe drag does not scroll the body', async () => {
    await ctx.setWindow(1280, 720)
    await openSandhi(ctx)
    // the body keeps its least height in a window this short and the workspace scrolls: the card is brought into view
    await page.locator(CARD).scrollIntoViewIfNeeded()
    const b0 = await bodyBoxes(ctx)
    ctx.check(b0.scrolls, `S12-A2: at 1280 × 720 the ladder's body scrolls (scrollTop ${b0.top})`)
    const hit = await page.locator(PROBE).boundingBox()
    const x = hit.x + hit.width / 2
    const y = Math.max(hit.y + 4, b0.view[0] + 4)
    await page.mouse.move(x, y)
    await page.mouse.down()
    const tops = [(await bodyBoxes(ctx)).top]
    for (let i = 1; i <= 5; i++) {
      await page.mouse.move(x + 16 * i, y)
      tops.push((await bodyBoxes(ctx)).top)
    }
    await page.mouse.up()
    await settled(ctx, ID)
    const b1 = await bodyBoxes(ctx)
    tops.push(b1.top)
    const inView = (r) => r !== null && r[0] >= b1.view[0] - 0.5 && r[1] <= b1.view[1] + 0.5
    ctx.check(tops.every((t) => t === b0.top), `S12-A2: the drag never scrolls the body (scrollTop ${tops.join(', ')})`)
    ctx.check(inView(b1.bar) && inView(b1.axis), `S12-A2: the Varga Lagnas row and the axis row stay in view (bar ${JSON.stringify(b1.bar)}, axis ${JSON.stringify(b1.axis)}, view ${JSON.stringify(b1.view)})`)
    const dragged = await probeSec(ctx)
    ctx.check(dragged > 0, `S12-A2: the drag scrubbed the probe to ${dragged} s`)
    // a drag moves in whole seconds (IN-sandhi §5): the bus holds whole seconds, so the status bar's trial (the kit
    // writes milliseconds where there are any) and the slots' marks read the same `+m:ss`
    await slotsAt(ctx, trialMark(dragged * 1000))
    const st = (await page.locator('.inst-status').textContent()) ?? ''
    ctx.check(st.includes(`${trialMark(dragged * 1000)} · not the recorded time`), `S12-A2: the dragged trial is whole seconds: the slots read ${trialMark(dragged * 1000)} and the status bar “${st}”`)
    ctx.check(await page.evaluate((p) => document.activeElement === document.querySelector(p), PROBE), 'S12-A2: the probe holds the focus after the grab')
    await ctx.shot('sandhi-S12-A2-1280x720', page.locator(CARD))
    await page.keyboard.press('Home')
    // the same grab with the body scrolled to a row's snap point, the probe's head and the axis row above the view:
    // there a keyboard focus would scroll them back into view (layout restScroll), so only the pointer's guard keeps
    // the body still. At scrollTop 0 the probe's range is in view, guard or none (S12 review 1 of wave 3); the focus is
    // let go first, so the press focuses the probe afresh
    await page.locator(`${CARD} .sl-scroll`).evaluate((sc) => {
      sc.scrollTop = parseFloat(sc.querySelectorAll('.sl-snap')[2].style.top)
    })
    await settled(ctx, ID)
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    const s0 = await bodyBoxes(ctx)
    const hit2 = await page.locator(PROBE).boundingBox()
    const x2 = hit2.x + hit2.width / 2
    const y2 = Math.max(hit2.y + 4, s0.view[0] + 4)
    await page.mouse.move(x2, y2)
    await page.mouse.down()
    const tops2 = [(await bodyBoxes(ctx)).top]
    for (let i = 1; i <= 5; i++) {
      await page.mouse.move(x2 + 16 * i, y2)
      tops2.push((await bodyBoxes(ctx)).top)
    }
    await page.mouse.up()
    await settled(ctx, ID)
    tops2.push((await bodyBoxes(ctx)).top)
    const grabbed = await page.evaluate((p) => document.activeElement === document.querySelector(p), PROBE)
    ctx.check(
      s0.top > 0 && s0.axis !== null && s0.axis[1] <= s0.view[0] && grabbed && (await probeSec(ctx)) > 0 && tops2.every((t) => t === s0.top),
      `S12-A2: scrolled to the snap point ${s0.top} px, the axis row above the view (its words at ${JSON.stringify(s0.axis)}, the view from ${s0.view[0]}), a drag that grabs the probe (focused: ${grabbed}, at ${await probeSec(ctx)} s) never scrolls the body (scrollTop ${tops2.join(', ')})`,
    )
    await page.keyboard.press('Home')
    await page.locator(`${CARD} .sl-scroll`).evaluate((sc) => sc.scrollTo(0, 0))
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('S12-A3 the T-A11Y walk of a scrolling body: every focus whole above the footer, the bracket row pinned in it, the body at a snap point', async () => {
    await openSandhi(ctx)
    const all = page.locator(CARD).getByRole('button', { name: 'All 16' })
    const walked = []
    // the reduced heights with the default rows, and the reference heights and the least with the sixteen (where the body
    // scrolls)
    for (const [w, h, sixteen] of [...REDUCED_HEIGHTS.map(([x, y]) => [x, y, false]), [1440, 900, true], [1280, 900, true], [1280, 720, true]]) {
      await ctx.setWindow(w, h)
      if (((await all.getAttribute('aria-pressed')) === 'true') !== sixteen) await all.click()
      await settled(ctx, ID)
      const at = `${w} × ${h}${sixteen ? ' with the sixteen' : ''} (body ${(await cardFit(ctx)).body} px)`
      if (!(await bodyBoxes(ctx)).scrolls) {
        // a log line, not a check (SCOPE C83): the walk's own check below counts the heights walked
        console.log(`  note S12-A3: at ${at} the body does not scroll (no walk to make)`)
        continue
      }
      walked.push(at)
      await page.locator(`${CARD} .sl-scroll`).evaluate((el) => el.scrollTo(0, 0))
      // scrolled to the top, the body rests under a whole row (IN-sandhi §2): the footer is the foot band (the bracket
      // row, 3 + 14 px), with no band of empty surface under it, and the bracket row whole in it (SCOPE C14)
      const foot = await page.evaluate((card) => {
        const f = document.querySelector(`${card} .sl-fold`)
        return f ? { h: f.getBoundingClientRect().height, band: f.querySelector('.sl-foot-svg')?.getBoundingClientRect().height ?? null } : null
      }, CARD)
      const fit = await cardFit(ctx)
      ctx.check(
        foot !== null && foot.band === 17 && foot.h <= foot.band + 2 && fit.bracket === true,
        `S12-A3: at ${at}, scrolled to the top, the footer and its backing are ${foot?.h.toFixed(1)} px over a ${foot?.band} px foot band (its 17 px, within the 2 px the slots' whole-pixel edge and the card's leave; no empty band under it), the bracket row ${fit.bracket ? 'whole in it' : 'not whole in view'}${fit.fold ? ', the cue in its lead' : ''}`,
      )
      const bad = []
      const forms = new Set()
      let steps = 0
      // two frames after each key: the focus, its box against the scrolled view (the footer lies below it), its ring,
      // and whether the body rests at a snap point or the end of the scroll
      const look = async (what, want, wantRow = null) => {
        steps++
        const r = await page.evaluate(
          (card) =>
            new Promise((res) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const a = document.activeElement
                  const sc = document.querySelector(`${card} .sl-scroll`)
                  const v = sc.getBoundingClientRect()
                  const foot = document.querySelector(`${card} .sl-fold`)?.getBoundingClientRect().top ?? v.top + sc.clientHeight
                  // the bracket row in the footer: its line and words whole in the body's view (SCOPE C14)
                  const bra = [...document.querySelectorAll(`${card} .sl-foot-svg :is(path.sl-bra, text.sl-bra-t)`)].map((e) => e.getBoundingClientRect())
                  const b = a.getBoundingClientRect()
                  const cs = getComputedStyle(a)
                  const end = sc.scrollHeight - sc.clientHeight
                  const stops = [...sc.querySelectorAll('.sl-snap')].map((e) => parseFloat(e.style.top))
                  const kind = a.getAttribute('data-hit') === 'probe' ? 'probe' : a.classList.contains('sl-row') ? 'row' : a.classList.contains('sl-cellb') ? 'bar' : a.tagName
                  const stroked = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 2
                  // the probe's ring is its target's stroke drawn through a mask (IN-sandhi §4, SCOPE C93): the cap over
                  // its head, centred on the stem, in the view above the footer; and its focused form, the 11 × 3 head
                  // and the stem. What is drawn is read, not the computed stroke, which stays set under a mask that
                  // draws nothing (S12 review 2 of wave 3)
                  let ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || stroked
                  let form = null
                  if (kind === 'probe') {
                    const id = /url\(#([^)]+)\)/.exec(a.getAttribute('mask') ?? '')?.[1]
                    const mask = id ? document.getElementById(id) : null
                    const m = a.getScreenCTM()
                    // what an area draws: the target's 2 px stroke, 1 px either side of its edges, within the area (the
                    // cap's area holds 1 px of paper over the stroke and runs down to the axis row's halo)
                    const areas = [...(mask?.querySelectorAll('rect') ?? [])]
                      .map((e) => ['x', 'y', 'width', 'height'].map((k) => Number(e.getAttribute(k))))
                      .filter(([, , wd, ht]) => wd > 0 && ht > 0)
                      .map(([, y, wd, ht]) => ({ top: Math.max(m.d * y + m.f, b.top - 1), bottom: Math.min(m.d * (y + ht) + m.f, b.bottom + 1), len: Math.max(wd, ht) - 2 }))
                    const shown = areas.filter((q) => q.top >= v.top - 0.5 && q.bottom <= foot + 0.5)
                    const head = document.querySelector(`${card} svg.inst-svg .inst-now.sl-now-f`)?.getBoundingClientRect()
                    const hb = head && head.width >= 10 && head.height >= 2
                    const stem = document.querySelector(`${card} svg.inst-svg path.sl-probe`) !== null
                    // the cap's middle on the head's (screen px)
                    const r0 = mask?.querySelector('rect')
                    const mid = r0 ? m.a * (Number(r0.getAttribute('x')) + Number(r0.getAttribute('width')) / 2) + m.e : null
                    const centred = mid !== null && hb && Math.abs(mid - (head.left + head.width / 2)) < 0.01
                    ring = stroked && areas.length === 1 && shown.length === 1 && hb && stem && centred
                    form = areas.length === 1 ? `the cap over the head${centred ? ', centred on it' : `, its middle ${mid?.toFixed(2)} off the head's ${(head.left + head.width / 2).toFixed(2)}`}${shown.length ? '' : ', out of the view'}` : `${areas.length} areas, not the cap`
                  }
                  // a row option is a 24 px target over its 18 px row: the row (and its ring) is the box inset 3 px
                  const inset = kind === 'row' ? 3 : 0
                  // the probe is whole when its focus cap (the hit's top), the axis row and the first row are: the first
                  // row's foot above the footer's top (IN-sandhi §6)
                  const first = document.querySelector(`${card} .sl-row`)?.getBoundingClientRect()
                  res({ kind, row: a.getAttribute('data-row'), top: b.top + inset - v.top, bottom: b.bottom - inset - foot, firstFoot: first ? first.bottom - 3 - foot : null, view: foot - v.top, ring, form, st: sc.scrollTop, atSnap: [...stops, end].some((y) => Math.abs(y - sc.scrollTop) < 0.75), bra: bra.length > 0 && bra.every((x) => x.top >= foot - 0.5 && x.bottom <= v.bottom + 0.5) })
                }),
              ),
            ),
          CARD,
        )
        // the probe spans every lane: its focus cap (the hit's top) lies in view and the first row is whole above the
        // footer; any other focus is whole in view
        const whole = r.kind === 'probe' ? r.top >= -0.5 && r.firstFoot !== null && r.firstFoot <= 0.5 : r.top >= -0.5 && r.bottom <= 0.5
        if (r.form) forms.add(r.form)
        if (wantRow !== null && r.row !== wantRow) bad.push(`${what}: the focus on ${r.row ?? r.kind}, not ${wantRow}`)
        if (r.kind !== want || !r.ring || !whole || !r.atSnap || !r.bra) bad.push(`${what}: ${r.kind}${r.row ? ` ${r.row}` : ''} top ${r.top.toFixed(1)}, bottom ${r.bottom.toFixed(1)}${r.kind === 'probe' ? `, the first row's foot ${r.firstFoot?.toFixed(1)} from the footer` : ''}, ring ${r.ring}, scrollTop ${r.st}${r.atSnap ? '' : ' (not at a snap point)'}${r.bra ? '' : ' (the bracket row not whole in the footer)'}`)
      }
      // to the bar by the keyboard (a ring shows for keyboard focus): the row list, then ⇧Tab
      await page.locator(`${CARD} .sl-row`).first().focus()
      await page.keyboard.press('Shift+Tab')
      await look('the bar', 'bar')
      await page.keyboard.press('Tab')
      await look('Tab to the row list', 'row')
      // each key lands on its row: ↓ and ↑ the next and the previous in the list, End the last, Home the first (S12
      // review 1 of wave 3: the walk read only that a row held the focus)
      const order = await rowIds(ctx)
      const n = order.length
      for (let i = 1; i < n; i++) {
        await page.keyboard.press('ArrowDown')
        await look(`↓ ${i}`, 'row', order[i])
      }
      for (let i = 1; i < n; i++) {
        await page.keyboard.press('ArrowUp')
        await look(`↑ ${i}`, 'row', order[n - 1 - i])
      }
      await page.keyboard.press('End')
      await look('End', 'row', order[n - 1])
      await page.keyboard.press('Home')
      await look('Home', 'row', order[0])
      await page.keyboard.press('Tab')
      await look('Tab to the probe', 'probe')
      await page.keyboard.press('ArrowRight')
      await look('→ on the probe', 'probe')
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Shift+Tab')
      await look('⇧Tab ⇧Tab to a bar cell', 'bar')
      await page.keyboard.press('Tab')
      await look('Tab to the first row again', 'row')
      await page.keyboard.press('Escape')
      ctx.check(bad.length === 0, `S12-A3: at ${at}, ${steps} focus steps (the bar, the ${n} rows down and back, End on ${order[n - 1]}, Home on ${order[0]}, the probe and a move of it, a bar cell, the first row): each on its row, each ring in the body above the footer (the probe's ring as drawn: ${[...forms].join('; ') || 'none'}), its row whole, the bracket row whole in the footer, the body at a snap point${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
      await ctx.shot(`sandhi-S12-A3-${w}x${h}${sixteen ? '-all16' : ''}`, page.locator(CARD))
    }
    // every body height between the least and the stack is swept in the unit test (`S12-A3 at every body height that
    // scrolls`); here the heights the app lays out at the reduced viewports and with the sixteen
    // the plan names 1280 × 720 and × 800 with the default rows: their bodies must scroll and be walked, so a layout that
    // stopped them scrolling fails here rather than passing as `no walk to make` (S12 review 2)
    const named = ['1280 × 720 (', '1280 × 800 (', ...['1440 × 900', '1280 × 900', '1280 × 720'].map((wh) => `${wh} with the sixteen`)]
    ctx.check(named.every((n) => walked.some((x) => x.startsWith(n))), `S12-A3: the walk ran at every body height the app lays out that scrolls, 1280 × 720 and × 800 with the default rows and the 900 heights and 1280 × 720 with the sixteen among them (${walked.join('; ')})${named.filter((n) => !walked.some((x) => x.startsWith(n))).map((n) => `; not walked: ${n.replace(' (', '')}`).join('')}`)
    // a pointer's press, then a keyboard focus that comes back from outside the card (⇧Tab from the inspector): the
    // keyboard focus is kept whole, the pointer's press not counting against it (IN-sandhi §6)
    {
      await ctx.setWindow(1280, 720)
      await settled(ctx, ID)
      await page.locator(CARD).scrollIntoViewIfNeeded()
      const hit = await page.locator(PROBE).boundingBox()
      await page.mouse.click(hit.x + hit.width / 2, Math.max(hit.y + 4, (await bodyBoxes(ctx)).view[0] + 4))
      await page.locator(`${CARD} .sl-scroll`).evaluate((el) => el.scrollTo(0, el.scrollHeight))
      // the first stop after the card in the page's order (the inspector's, when it has one)
      const outside = await page.evaluate((c) => {
        const card = document.querySelector(c)
        const next = [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].find(
          (e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length > 0 && !card.contains(e) && card.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING,
        )
        next?.focus()
        return next ? `${next.tagName.toLowerCase()} ${next.getAttribute('aria-label') ?? next.textContent.trim().slice(0, 30)}` : null
      }, CARD)
      ctx.check(outside !== null, `S12-A3: a stop after the card takes the focus (${outside})`)
      let at = null
      for (let i = 0; i < 12 && at !== 'probe'; i++) {
        await page.keyboard.press('Shift+Tab')
        at = await page.evaluate(() => document.activeElement?.getAttribute('data-hit') ?? null)
      }
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const b = await page.evaluate((card) => {
        const sc = document.querySelector(`${card} .sl-scroll`)
        const v = sc.getBoundingClientRect()
        const r = document.activeElement.getBoundingClientRect()
        return { top: r.top - v.top, st: sc.scrollTop }
      }, CARD)
      ctx.check(at === 'probe' && b.top >= -0.5, `S12-A3: after a pointer press and a scroll to the end, ⇧Tab back from the inspector to the probe keeps its head in view (${at}, top ${b.top.toFixed(1)} px from the view's, scrollTop ${b.st})`)
      await page.keyboard.press('Home')
    }
    if ((await all.getAttribute('aria-pressed')) === 'true') await all.click()
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Sandhi Ladder: T-AUDIT, Copy as text, T-TRAD, T-IDLE, T-PERF and the cold view switch', async () => {
    await openSandhi(ctx)
    const drag = async () => {
      const b0 = await dragProbe(ctx, 40)
      ctx.check((await bodyBoxes(ctx)).top === b0.top, `the probe drag left the body where it was (scrollTop ${b0.top})`)
      await page.keyboard.press('Home')
    }
    await auditInstrument(ctx, ID, { away: () => ctx.openTab('Vargas'), back: () => ctx.openTab('Overview'), keys: PROBE_SWEEP, drag })
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    await copyEqualsSpoken(ctx, ID)
    // T-TRAD: the slot charts (the companion) as they stand in the Sandhi state, unchanged by collapsing the card
    await page.evaluate(() => [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0).querySelector('.view-overview .slots').setAttribute('data-trad', 'slots'))
    const rec = await traditionManifest(ctx, 'capture', { companion: '[data-trad="slots"]' })
    await traditionManifest(ctx, 'assert', { companion: '[data-trad="slots"]', instrument: CARD }, rec)
    // the card's state as its controls read it, before the collapse and after the Expand
    const cardState = () =>
      page.evaluate((c) => {
        const el = document.querySelector(c)
        return {
          window: [...el.querySelectorAll('.sl-win input[type="radio"]')].filter((r) => r.checked).map((r) => r.closest('label').textContent.replace(/\s+/g, ' ')).join(),
          all: el.querySelector('.sl-all')?.getAttribute('aria-pressed') ?? null,
          probe: el.querySelector('svg.inst-svg [data-hit="probe"]')?.getAttribute('aria-valuenow') ?? null,
          pins: [...el.querySelectorAll('ul.inst-spoken > li')].flatMap((li) => li.textContent.match(/^Pin (P\d) /)?.[1] ?? []).join(),
        }
      }, CARD)
    // off its default window (the slots read t₀ and U, not the window, so the companion stands as recorded), so a
    // collapse that reset the state would show
    await page.locator(CARD).getByRole('radio', { name: '±60 min', exact: true }).click()
    await settled(ctx, ID)
    const preCollapse = await cardState()
    await page.locator(`${CARD} .inst-col`).click()
    await traditionManifest(ctx, 'assert', { companion: '[data-trad="slots"]', instrument: CARD }, rec)
    // a collapsed card takes no keys (IN-sandhi §6, onCardKey): with the focus on its Expand control, every key of the
    // card changes nothing and says nothing, Escape too, which closes the open card and is gated on its own (S12 review
    // 1 of wave 3: no key was pressed on a collapsed card; review 2 of wave 4: only E, P, [, ] and + were)
    await page.locator(`${CARD} .inst-col`).focus()
    const quiet = () =>
      page.evaluate(
        ([c, sec]) => ({
          trial: document.querySelectorAll('.inst-status').length,
          pins: [...document.querySelectorAll(`${sec} .sl-ins-pins > *`)].map((x) => x.textContent).join(' '),
          expanded: document.querySelector(`${c} .inst-col`)?.getAttribute('aria-expanded') ?? null,
          body: document.querySelector(`${c} .sl-scroll`) !== null,
        }),
        [CARD, TRIAL_SEC],
      )
    await page.evaluate(() => {
      const r = [...document.querySelectorAll('[role="status"][aria-live="polite"]')].pop()
      window.__slSaid = []
      window.__slMo = new MutationObserver(() => window.__slSaid.push(r.textContent ?? ''))
      window.__slMo.observe(r, { childList: true, characterData: true, subtree: true })
    })
    const q0 = await quiet()
    const COLLAPSED_KEYS = ['e', 'p', '[', ']', '+', '-', '=', 'Home', 'ArrowLeft', 'ArrowRight', 'Shift+ArrowLeft', 'Shift+ArrowRight', 'Escape']
    for (const k of COLLAPSED_KEYS) await page.keyboard.press(k)
    await page.waitForTimeout(400)
    const q1 = await quiet()
    const heard = await page.evaluate(() => {
      window.__slMo.disconnect()
      return window.__slSaid.filter(Boolean)
    })
    const keptOn = await page.evaluate((c) => document.activeElement === document.querySelector(`${c} .inst-col`), CARD)
    ctx.check(
      JSON.stringify(q0) === JSON.stringify(q1) && !q1.body && heard.length === 0 && keptOn,
      `collapsed, ${COLLAPSED_KEYS.join(' ')} with the focus on its Expand change nothing, the card still collapsed after Escape (${JSON.stringify(q1)}${JSON.stringify(q0) === JSON.stringify(q1) ? '' : `, before ${JSON.stringify(q0)}`}), say nothing (${heard.join('; ') || 'silent'}) and leave the focus on Expand: ${keptOn}`,
    )
    // collapsed (IN-sandhi §2), the card is one 28 px control row under the Grahas table, and the table has the full
    // width again: no cell of it is cut (a box that clips holds more than it shows); the card's ring and the focused
    // Expand's focus ring stand whole inside the canvas and the workspace's view (S12 review 2 of wave 3: the Expand's
    // ring, 2 px under the card, was cut to 1 px at the canvas's foot)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      const col = await page.evaluate((card) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const table = panel.querySelector('.view-overview .ov-sl-row > .panel.lower')
        const c = document.querySelector(card).getBoundingClientRect()
        const t = table?.getBoundingClientRect() ?? null
        const mid = panel.querySelector('.view-overview .ov-mid').getBoundingClientRect()
        const cut = []
        for (const e of table?.querySelectorAll('th, td, th *, td *') ?? []) {
          if (e.closest('.visually-hidden') || e.getClientRects().length === 0 || e.clientWidth === 0) continue
          if (getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 0.5) cut.push((e.textContent ?? '').trim())
        }
        // the card's 1 px ring (box-shadow) lies outside its box: it must stand inside the canvas and the workspace's view
        const canvas = panel.querySelector('.view-overview.ov-canvas').getBoundingClientRect()
        const ws = panel.closest('.workspace')
        const wr = ws.getBoundingClientRect()
        // the focused Expand's ring: its outline, `outline-offset` out from its box and `outline-width` wide
        const ex = document.querySelector(`${card} .inst-col`)
        const es = getComputedStyle(ex)
        const reach = parseFloat(es.outlineOffset) + parseFloat(es.outlineWidth)
        const eb = ex.getBoundingClientRect()
        const ring = document.activeElement === ex && ex.matches(':focus-visible') && es.outlineStyle !== 'none' ? { top: eb.top - reach, bottom: eb.bottom + reach, right: eb.right + reach } : null
        return { card: { top: c.top, bottom: c.bottom, right: c.right, h: c.height, w: c.width }, table: t && { bottom: t.bottom, w: t.width }, mid: mid.width, cut, foot: Math.min(canvas.bottom, wr.top + ws.clientTop + ws.clientHeight), ring }
      }, CARD)
      // the focused Expand's ring stands inside the card's box with 1 px of paper to its edge, never over the card's
      // own ring (S12 review 1 of wave 4, item 23: it lay over the card's ring and ran 1 px past it, top and foot)
      const inside = col.ring !== null && col.ring.top >= col.card.top + 1 - 0.01 && col.ring.bottom <= col.card.bottom - 1 + 0.01 && col.ring.right <= col.card.right - 1 + 0.01
      ctx.check(
        col.table !== null && col.card.h <= 30 && col.card.top >= col.table.bottom - 0.5 && Math.abs(col.table.w - col.mid) <= 1 && Math.abs(col.card.w - col.mid) <= 1 && col.cut.length === 0 && col.card.bottom + 1 <= col.foot + 0.01 && inside,
        `collapsed at ${w} × 900: the card is a ${col.card.w.toFixed(1)} × ${col.card.h.toFixed(1)} control row ${col.table && col.card.top >= col.table.bottom - 0.5 ? 'under' : 'not under'} the Grahas table, the table ${col.table ? col.table.w.toFixed(1) : 'absent'} px wide (the canvas's ${col.mid.toFixed(1)}), ${col.cut.length} cells cut${col.cut.length ? ` (${col.cut.slice(0, 4).join(', ')})` : ''}; its ring ends at ${(col.card.bottom + 1).toFixed(2)}, the canvas's view at ${col.foot.toFixed(2)}; the focused Expand's ring ${col.ring === null ? 'none (Expand without a visible focus)' : `from ${col.ring.top.toFixed(2)} to ${col.ring.bottom.toFixed(2)}, its right at ${col.ring.right.toFixed(2)}, ${inside ? 'inside' : 'not inside'} the card's box ${col.card.top.toFixed(2)} to ${col.card.bottom.toFixed(2)} (right ${col.card.right.toFixed(2)}) with 1 px of paper`}`,
      )
      await ctx.shot(`sandhi-collapsed-${w}`, page.locator('.tab-panel:visible .view-overview.ov-canvas'))
    }
    // an expanded card's title row is the one its width alone gives (IN-sandhi §5): the row read now equals the row read
    // after a resize away and back, which chooses the header's rung afresh, and its note is wider than 0
    const rowLine = (t) => `“${t.note}” ${t.noteW} px wide, “${t.chip}”, “${t.all}”`
    const rowAsWidthGives = async (what, w, h) => {
      const row = await page.evaluate(titleRow, CARD)
      await ctx.setWindow(...(w === 1440 ? [1280, 900] : [1440, 900]))
      await ctx.setWindow(w, h)
      await settled(ctx, ID)
      const fresh = await page.evaluate(titleRow, CARD)
      const same = JSON.stringify(row) === JSON.stringify(fresh)
      ctx.check(same && row.noteW > 0, `${what} draws the title row its width alone gives: ${rowLine(row)}${same ? '' : `; after a resize away and back ${rowLine(fresh)}`}`)
    }
    // Expanded again, the card paints its settled layout from its first frame, its title row with it (IN-sandhi §2,
    // §4, §5; detail-QA round 1, overview-19): at 1366 × 768, where the body scrolls, the drawing painted 240, 239, then
    // 240 px tall, each time laid out for the body's height before, and stood 11 px under the scroll box's scrollbar once
    // settled; in fix pass 2's probe the note painted one frame of its last rung at 1440 × 900. At 1280 × 800, where the
    // body scrolls too, the slots' edge a frame late moves the card most: one frame 231 px tall at y 486, settled 215 px
    // at y 502 (detail-QA round 2). The settled title row is the one the width gives, after an Expand from another width
    // and after a collapse and Expand at the same one (detail-QA fix pass 2: opened at 1366 × 768, where the collapsed
    // card is 1015 px wide and the open one 1026, then collapsed and expanded, it drew `All 16 Lagnas` and the chip's
    // full form, and the note 0 px wide). Collapsed again after each size but the last, and expanded at 1440 × 900
    for (const [w, h] of [
      [1366, 768],
      [1280, 800],
      [1440, 900],
    ]) {
      await ctx.setWindow(w, h)
      const r = await page.evaluate(expandFrames, CARD)
      await settled(ctx, ID)
      const faults = expandFaults(r)
      ctx.check(
        faults.length === 0,
        `Expand at ${w} × ${h} paints the settled card from its first frame: ${r.frames.length} frames read, each as settled (the drawing ${r.settled?.w ?? '—'} px wide in a ${r.settled?.view ?? '—'} px view, viewBox ${r.settled?.vb ?? '—'}, the body ${r.settled?.body.slice(2).join(' × ') ?? '—'})${faults.length ? `; not: ${faults.slice(0, 4).join('; ')}` : ''}`,
      )
      await rowAsWidthGives(`Expand at ${w} × ${h}`, w, h)
      // collapsed and expanded at the size it was just read open at: at 1366 × 768 the collapsed card's own width is
      // read first, so Expand comes back to a width the header read before the collapse
      await page.locator(`${CARD} .inst-col`).click()
      await page.locator(`${CARD}.inst-collapsed`).waitFor()
      await page.waitForTimeout(400)
      await page.locator(`${CARD} .inst-col`).click()
      await settled(ctx, ID)
      await rowAsWidthGives(`collapsed and expanded again at ${w} × ${h}`, w, h)
      if (w !== 1440) await page.locator(`${CARD} .inst-col`).click()
    }
    const postExpand = await cardState()
    ctx.check(postExpand.window === '±60 min' && JSON.stringify(postExpand) === JSON.stringify(preCollapse), `expanded again the card's window, sixteen, probe and pins are those it was collapsed with: ${JSON.stringify(postExpand)}`)
    // a card mounted collapsed (the kit's stored state, as a restart leaves it), then expanded, draws the title row its
    // width gives (IN-sandhi §5; detail-QA fix pass 2: it kept the header's first rung at every width, the note 0 px wide
    // at 1280 × 800)
    await ctx.setWindow(1280, 800)
    await closeCard(ctx)
    await page.evaluate((k) => {
      const all = JSON.parse(localStorage.getItem(k) ?? '{}')
      all['overview/sandhi'] = true
      localStorage.setItem(k, JSON.stringify(all))
    }, 'jyotish.ui.instrumentCollapsed.v1')
    await ctx.palette('birth-time sensitivity', 'Birth-time sensitivity')
    await page.locator(`${CARD}.inst-collapsed`).waitFor()
    await page.locator(`${CARD} .inst-col`).click()
    await settled(ctx, ID)
    await rowAsWidthGives('mounted collapsed, then expanded at 1280 × 800,', 1280, 800)
    await ctx.setWindow(1440, 900)
    await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
    await settled(ctx, ID)
    await idle(ctx, ID)
    const cold = () => coldMount(ctx)
    const pr = await perf(ctx, ID, { cold, focus: async (p) => p.locator(PROBE).focus(), scrubKey: 'Shift+ArrowRight' })
    // T1-06's own budgets (INSTRUMENTS-PORT §6.4 Performance): at most 800 nodes, the sixteen shown too
    for (const [w, r] of Object.entries(pr ?? {})) ctx.check(r.nodes <= 800, `${ID}: the drawing at ${w} has ${r.nodes} nodes (≤ 800, T1-06)`)
    // with the sixteen shown, at every window and at both widths (SCOPE C36: the budget holds at every window; no
    // stretch draws a `<title>`)
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor()
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      const n16 = []
      for (const W of [5, 15, 30, 60, 120]) {
        await page.locator(CARD).getByRole('radio', { name: `±${W} min`, exact: true }).click()
        await layersLanded(ctx)
        n16.push([W, (await registry(ctx, ID)).nodes])
      }
      ctx.check(n16.every(([, n]) => n > 0 && n <= 800), `${ID}: with the sixteen shown the drawing at ${w} has ${n16.map(([W, n]) => `${n} nodes at ±${W} min`).join(', ')} (≤ 800 at every window, T1-06, SCOPE C36)`)
    }
    await ctx.setWindow(1440, 900)
    await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
    await layersLanded(ctx)
    await page.locator(PROBE).focus()
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor({ state: 'detached' })
    // the trial chart's own budget (≤ 15 ms in the engine) is held where the engine's time can be read alone:
    // `npm run bench:host`, instrument line 1 (`BT6 trial chart`, judged)
    // the warm switch back with the probe off t₀ (IN-sandhi §2): the trial goes off the bus on the Vargas view and back
    // on the Overview, which an `<Activity>` kept, so this is no first mount (the cold switch off t₀, BT6 first, is
    // timed below, SCOPE C59); the slots paint the trial chart the Overview kept, so no frame of the way back draws the
    // recorded chart in a slot
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await slotsAt(ctx, 'Trial +1:00')
    await ctx.openTab('Vargas')
    await page.evaluate(() => {
      const w = window
      w.__slFrames = []
      const look = () => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const slots = [...(panel?.querySelectorAll('.view-overview .slots .slot') ?? [])]
        if (slots.length) w.__slFrames.push(slots.map((x) => x.querySelector('.ov-trial')?.textContent ?? null).join(' | '))
        if (w.__slFrames.length < 20) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    await ctx.tab('Overview').click()
    await page.waitForFunction(() => window.__slFrames.length >= 20, null, { timeout: 5000 })
    const frames = await page.evaluate(() => window.__slFrames)
    ctx.check(frames.length >= 1 && frames.every((f) => f === 'Trial +1:00 | Trial +1:00 | Trial +1:00'), `the warm switch back to the Overview (an <Activity> re-show): from its first frame each slot reads Trial +1:00 (${[...new Set(frames)].join(' / ')})`)
    // the layers' named exceptions (INSTRUMENTS-PORT §6.4 Performance, IN-sandhi §8): BT1's lists 215 ms, BT5's
    // readings 365 ms; the kit's cache hook empties the cache and holds the prefetcher before each press, so both are
    // pending at the paint and timed as they land. A view switch away and back shows again the Overview and the card an
    // `<Activity>` keeps (S12 review 1 of wave 3: 20 of 20 runs warm), so each run makes the tab afresh on the Vargas
    // view (`freshTab`, section `vargas`; SCOPE C59, C81) and opens the state on its bus (`prepare`'s open keys), and
    // the press of `1` mounts the Overview and the card afresh. These runs are at t₀ (no BT6); the cold switch with the
    // probe off t₀, BT6 first, is timed after them, the kit's `prepare` taking the trial offset
    const exceptions = { 'changes over the window': 215, 'clock readings': 365 }
    await viewSwitch(ctx, ID, {
      cold: () => freshTab(ctx, REF, { section: 'vargas' }),
      open: { sandhi: true },
      busyHostB: () => hostBLoad(ctx, REF),
      press: () => page.keyboard.press('1'),
      exceptions,
    })
    await page.locator(CARD).waitFor()
    await settled(ctx, ID)
    await slotsAt(ctx, null)
    ctx.check((await probeSec(ctx)) === 0, `after the cold switches the new tab shows the state at t₀ and the slots draw the recorded charts (the probe at ${await probeSec(ctx)} s)`)
    // the cold switch with the probe off t₀ (INSTRUMENTS-PORT §6.4 Performance: S12 issues BT6, the trial chart, first,
    // and the frame paints with it; R-R; SCOPE C59): each run makes the tab afresh on the Vargas view with the state open
    // and its trial at +1:00 (`viewSwitch`'s `trialOffsetMs`, which the kit passes to its `prepare`, kit/cache
    // `prepareView`), so the press of `1` mounts the Overview and the card at +1:00. The Overview holds the state's frame, slots and card, until BT6 answers
    // (IN-sandhi §2; BT6 is recorded as the view's first request, so the kit times the card's paint and the named
    // exceptions from it). Timed here besides: from the key's keydown to the frame after the first in which the card is
    // drawn and every slot reads `Trial +1:00`; any frame before it that draws the card or a slot is a wrong paint (a
    // slot drawing the recorded chart beside a card at +1:00, S12 review 1 of wave 4), and so is a slot marked for
    // another offset
    const watchTrial = (card) => {
      const rec = { mode: window.__slMode ?? null, w: window.innerWidth, at: null, before: [], wrong: [] }
      ;(window.__slTrial ??= []).push(rec)
      let t0 = null
      window.addEventListener('keydown', (e) => (t0 = e.timeStamp), { capture: true, once: true })
      const look = () => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const marks = [...(panel?.querySelectorAll('.view-overview .slots .slot') ?? [])].map((x) => x.querySelector('.ov-trial')?.textContent ?? null)
        const drawn = !!panel?.querySelector(card)
        if (t0 !== null && drawn && marks.length === 3 && marks.every((m) => m === 'Trial +1:00')) {
          requestAnimationFrame((ts) => (rec.at = ts - t0))
          return
        }
        if (marks.length || drawn) {
          rec.before.push(`${drawn ? 'the card, ' : ''}${marks.length ? marks.map((m) => m ?? 'unmarked').join(' | ') : 'no slot'}`)
          if (marks.some((m) => m !== null && m !== 'Trial +1:00')) rec.wrong.push(marks.join(' | '))
        }
        if (t0 === null || performance.now() - t0 < 5000) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }
    await page.evaluate(() => (window.__slTrial = []))
    await viewSwitch(ctx, ID, {
      cold: async () => {
        await freshTab(ctx, REF, { section: 'vargas' })
        await page.evaluate(() => (window.__slMode = 'cold'))
      },
      open: { sandhi: true },
      trialOffsetMs: MIN,
      busyHostB: async () => {
        await page.evaluate(() => (window.__slMode = 'busy'))
        return hostBLoad(ctx, REF)
      },
      press: async () => {
        await page.evaluate(watchTrial, CARD)
        await page.keyboard.press('1')
      },
      exceptions,
    })
    await page.locator(CARD).waitFor()
    await settled(ctx, ID)
    const trials = await page.evaluate(() => window.__slTrial)
    for (const w of [...new Set(trials.map((r) => r.w))])
      for (const mode of ['cold', 'busy']) {
        const rs = trials.filter((r) => r.w === w && r.mode === mode)
        const at = rs.map((r) => r.at).filter((x) => x !== null)
        const wrong = rs.flatMap((r) => r.wrong)
        const early = rs.filter((r) => r.before.length > 0)
        ctx.check(
          rs.length >= 20 && at.length === rs.length && p95(at) <= 150 && wrong.length === 0 && early.length === 0,
          `the cold switch off t₀ at ${w} (${mode === 'busy' ? 'busy host B' : 'cold'}): the card and every slot reading Trial +1:00 paint together by p95 ${at.length ? p95(at).toFixed(1) : '—'} ms of ${at.length} presses (≤ 150, R-R; the plan's 99 = 34 + 15 + 50; max ${at.length ? Math.max(...at).toFixed(1) : '—'} ms${at.length < rs.length ? `; ${rs.length - at.length} never` : ''}), no frame before it drawing the card or a slot${early.length ? ` (${early.length} runs did: ${early.slice(0, 2).map((r) => r.before.slice(0, 3).join(' / ')).join('; ')})` : ''}${wrong.length ? `; a slot marked for another offset: ${wrong.slice(0, 2).join(' / ')}` : ''}`,
        )
      }
    ctx.check((await probeSec(ctx)) === 60, `after the cold switches off t₀ the new tab shows the state at +1:00 (the probe at ${await probeSec(ctx)} s)`)
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    // the cold switch from the chart header's Time chip (R-R, IN-sandhi §2): the state closed, the Vargas view shown,
    // then the chip pressed, which shows the Overview in the Sandhi state; timed as the number key is. The chip is the
    // state's opener: closed, the state gives the focus back to it
    const CHIP = '.chart-header button.hchip.acc'
    ctx.check((await page.locator(CHIP).getAttribute('aria-label')) === 'Time ±15\u00a0min: birth-time sensitivity', `the header's Time chip is a button named “${await page.locator(CHIP).getAttribute('aria-label')}”`)
    await viewSwitch(ctx, ID, {
      cold: async () => {
        await ctx.openTab('Overview')
        await closeCard(ctx)
        await ctx.openTab('Vargas')
      },
      busyHostB: () => hostBLoad(ctx, REF),
      press: () => page.locator(CHIP).click(),
      exceptions,
    })
    const chipOpen = await page.evaluate((c) => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const a = document.activeElement
      return {
        overview: !!panel?.querySelector('.view-overview.ov-sandhi'),
        card: !!panel?.querySelector(c),
        slots: [...(panel?.querySelectorAll('.view-overview .slots figure.chart') ?? [])].map((f) => f.getAttribute('data-chart-id')),
        // the opener moves the focus to the pressed Window button (IN-sandhi §2), as Expand's does
        focus: a?.closest(`${c} .sl-win`) ? `${a.closest('label')?.textContent?.replace(/\s+/g, ' ') ?? ''}${a.checked ? ' (checked)' : ''}` : `${a?.tagName ?? ''} ${a?.getAttribute('aria-label') ?? ''}`,
      }
    }, CARD)
    await closeCard(ctx)
    const back = await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, CHIP)
    ctx.check(
      chipOpen.overview && chipOpen.card && chipOpen.slots.length === 3 && chipOpen.slots[0] === 'ov-D1' && chipOpen.slots[1] === 'ov-D9' && /^±30 min \(checked\)$/.test(chipOpen.focus) && back,
      `the Time chip opens the Overview in the Sandhi state (the card ${chipOpen.card ? 'shown' : 'not shown'}, slots ${chipOpen.slots.join(', ')}, the focus on ${chipOpen.focus}); closed, the state gives the focus back to the chip: ${back}`,
    )
    // the cold switch from the intake's Expand (SCOPE C60, C106, C129), timed as the number key: each press makes a
    // chart (a new name each run, its tab closed and the chart deleted before the next), alone and with host B busy.
    // The shell opens the chart's tab at the press and asks its computation and save through the kit's cache as the
    // view request `the chart`, its figure the chart's own first-paint budget (NORTH-STAR B6: open chart to first
    // chart paint, cold, 100 ms); the opening tab's Overview draws the state from the intake's preview, nothing of it
    // shown, the card's body one area held for `the chart` (IN-sandhi §2, the opening tab), so the state shows pending
    // within 150 ms and computed within that figure, one card element throughout. The switch's named exceptions are
    // the number key's, plus `the chart` (SCOPE C139, which amends C135 to C129's set): the card's body takes its box
    // from its own observer's first report (SandhiLadder `useBox`), a frame after the mount, and the kit reads the
    // paint a frame after it finds the registry entry, so where the chart lands first the paint is the landed card's,
    // with BT1 and BT5 just asked (runs G1-w7-r1 to G1-w7-f2-r1: two runs of each set, early in the set; IN-sandhi §8,
    // §11). Each is timed by its layer's published budget, and `the chart` is pending at the paint in at least one
    // cold run of every set, so its landing stays timed. A set in which the chart never lands first times BT1 and BT5
    // in the kit's held runs, which read the paint once their held series show pending (SCOPE C141, IK §16)
    const made = []
    let runs = 0
    const dropMade = async () => {
      while (made.length) {
        const name = made.pop()
        if (await chartTab(ctx, name).count()) {
          await chartTab(ctx, name).click()
          await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
          await ctx.palette('close chart tab', 'Close chart tab')
          await chartTab(ctx, name).waitFor({ state: 'detached' })
        }
        await page.evaluate(async (nm) => {
          const api = window.jyotish
          for (const c of (await api.listCharts()).value.filter((x) => x.name === nm)) await api.deleteChart(c.id)
        }, name)
      }
    }
    try {
      await viewSwitch(ctx, ID, {
        cold: async () => {
          // each run starts with no notification showing: a press closes the sheet, which held the last run's `Saved …`
          // toast unseen (AppShell `Toasts`), and that toast then stood in the stack the run's own `Saved …` toast
          // pushes up at the landing, a move of the notifications, not of the switch (run G1-w7-r1, busy runs 1 and 3);
          // the pointer is parked off the stack first, as a hover holds a toast
          await page.mouse.move(2, 2)
          await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 15_000 })
          await dropMade()
          runs += 1
          made.push(`E2E Sandhi Expand switch ${runs}`)
          await fillIntake(ctx, { name: made[0], date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata', acc: '±15 min' })
        },
        busyHostB: () => hostBLoad(ctx, REF),
        press: () => page.locator(EXPAND).click(),
        exceptions: { 'changes over the window': 215, 'clock readings': 365, 'the chart': CHART_FIRST_PAINT_MS },
      })
    } finally {
      await dropMade()
    }
    const left = await page.evaluate(async () => (await window.jyotish.listCharts()).value.filter((c) => c.name.startsWith('E2E Sandhi Expand switch')).length)
    ctx.check(left === 0, `the charts the Expand switch made are closed and deleted again (${left} left)`)
    await toChart(ctx, REF)
    await openSandhi(ctx)
    await devStrings(ctx, ID)
  })

  await ctx.step('Sandhi Ladder: the polar and unknown-time charts', async () => {
    await closeCard(ctx)
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo', acc: '±15 min' })
    await openSandhi(ctx)
    const words = (await page.locator(`${CARD} svg.inst-svg`).textContent()) ?? ''
    // the engine's own words (W4, W17): the message of its SENSITIVITY_LAGNA_POLAR warning
    const note = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: {} })
      return r.ok ? (r.value.warnings.find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR')?.message ?? null) : null
    }, POLAR)
    ctx.check(note !== null && words.includes(note), `polar: the one Lagna row says the engine's own words (“${note}”)`)
    // the Vāra lane on a day with no sunrise says the engine's clause, as the Pañcāṅga's Vāra row says it (W4, W17:
    // planetFacts `polarEventText`), its panchanga §7 note in the title (S12 review 1: a fixed renderer string, `no
    // sunrise this day at this place: no vāra`, beside the Pañcāṅga's `no sunrise at this place`)
    const sunriseNote = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: {} })
      return r.ok ? (r.value.warnings.find((w) => w.code === 'SUNRISE_POLAR' && w.source.startsWith('panchanga §7'))?.message ?? null) : null
    }, POLAR)
    const varaLane = await page.evaluate((card) => {
      const own = (t) => [...t.childNodes].filter((x) => x.nodeName !== 'title').map((x) => x.textContent).join('')
      const lane = [...document.querySelectorAll(`${card} svg.inst-svg text.sl-msg`)].find((t) => /sunrise|vāra/.test(own(t)))
      const ins = document.querySelector('aside.inspector [data-sec="panchanga"]')
      const dt = ins ? [...ins.querySelectorAll('dt')].find((d) => d.textContent.trim() === 'Vāra') : null
      const p = dt?.nextElementSibling?.querySelector('[data-polar]') ?? null
      return { text: lane ? own(lane) : null, title: lane?.querySelector('title')?.textContent ?? null, panchanga: p ? p.textContent : null }
    }, CARD)
    ctx.check(
      sunriseNote !== null && varaLane.text === 'no sunrise at this place' && varaLane.title === sunriseNote && (varaLane.panchanga === null || varaLane.panchanga === varaLane.text),
      `polar: the Vāra lane says “${varaLane.text}”, its title the engine's note (“${varaLane.title}”; the engine: “${sunriseNote}”)${varaLane.panchanga === null ? '' : `, as the inspector's Pañcāṅga Vāra row says “${varaLane.panchanga}”`}`,
    )
    // the message lanes (the LAGNA row, the Vāra with no vāra fact) are drawn as a stretch not listed is: the card's
    // surface, inside ±U the band's plain wash, the colour the band gives the gap beside each lane (the group gap above
    // the Moon rows for LAGNA, the one above the Vāra for it, so each pair is rastered together); never the recorded
    // step the Moon rows take there, since the engine lists no change for them (IN-sandhi §4, §7; S12 review 2). The
    // capture is a settled one (two consecutive captures agree). One composite, the band over the surface, rastered in
    // two places may round apart by 1 in a channel: runs S12-green-b2fix3-r1 and -r2 read the Vāra #efeee7 against the
    // gap's #f0efe8 (the card's shot after it #f0efe8 in both), run -r3 both #f0efe5; so a lane is its gap's colour to
    // within 1 in each channel, where the recorded step stands about 25 from it and a stretch's fill under the band 14
    // (in red)
    {
      const near = (a, b) => [0, 2, 4].every((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= 1)
      const svgSel = `${CARD} svg.inst-svg`
      // read once no notification shows, as ctx.shot does: in run S12-green-w3-r1 the new chart's save toast lay over
      // the Vāra point (`#fefefe` against the gap's `#ffffff`, the point's stack `div.toast.toast-success`)
      await page.mouse.move(2, 2)
      const toastGone = await page
        .waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
        .then(() => true)
        .catch(() => false)
      const shot = await settledShot(page.locator(svgSel))
      const png = shot.png.toString('base64')
      const px = await page.evaluate(
        async ([sel, b64]) => {
          const svg = document.querySelector(sel)
          const box = svg.getBoundingClientRect()
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
          const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
          const g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')
          g.drawImage(bmp, 0, 0)
          // the capture read once (each read of a pixel apart warns the console: `Multiple readback operations …`)
          const img = g.getImageData(0, 0, bmp.width, bmp.height)
          const k = bmp.width / box.width
          const at = (x, y) => {
            const i = (Math.round((y - box.top) * k) * img.width + Math.round((x - box.left) * k)) * 4
            return [...img.data.slice(i, i + 3)].map((v) => v.toString(16).padStart(2, '0')).join('')
          }
          // what stands at a point, topmost first, for a reading that differs
          const stack = (x, y) =>
            document
              .elementsFromPoint(x, y)
              .slice(0, 6)
              .map((e) => `${e.localName}${(e.getAttribute('class') ?? '').trim() ? `.${e.getAttribute('class').trim().split(/\s+/).join('.')}` : ''}`)
              .join(' > ')
          const own = (t) => [...t.childNodes].filter((n) => n.nodeName !== 'title').map((n) => n.textContent).join('')
          const mid = (t) => {
            const r = t.getBoundingClientRect()
            return (r.top + r.bottom) / 2
          }
          const msgs = [...svg.querySelectorAll('text.sl-msg')]
          const lagna = msgs.find((t) => /pole/.test(own(t)))
          const vara = msgs.find((t) => /sunrise|vāra/.test(own(t)))
          const moon = svg.querySelector('text.sl-v[data-row="moonSign"]')
          const pada = svg.querySelector('text.sl-v[data-row="moonPada"]')
          const band = svg.querySelector('rect.sl-band')?.getBoundingClientRect()
          if (!lagna || !vara || !moon || !pada || !band) return null
          // 8 px inside the band's right end: right of every word of these lanes and clear of t₀ and the probe
          const x = band.right - 8
          return {
            lagna: at(x, mid(lagna)),
            lagnaGap: at(x, (mid(lagna) + mid(moon)) / 2),
            vara: at(x, mid(vara)),
            varaGap: at(x, (mid(pada) + mid(vara)) / 2),
            moon: at(x, mid(moon)),
            surface: at(band.right + 8, mid(lagna)),
            varaOut: at(band.right + 8, mid(vara)),
            varaStack: stack(x, mid(vara)),
            lagnaStack: stack(x, mid(lagna)),
          }
        },
        [svgSel, png],
      )
      const washed = toastGone && shot.settled && px !== null && near(px.lagna, px.lagnaGap) && near(px.vara, px.varaGap) && !near(px.moon, px.lagnaGap) && !near(px.lagna, px.surface)
      const saved = washed ? [] : writeCaptures(ctx, ID, 'polar-message-lanes', [['svg', shot.png]])
      ctx.check(
        washed,
        `polar: the message lanes inside ±U are the band's plain wash over the surface, within 1 in a channel (LAGNA #${px?.lagna}, the gap below it #${px?.lagnaGap}; Vāra #${px?.vara}, the gap above it #${px?.varaGap}), not the Moon rows' recorded step (#${px?.moon}); outside ±U the surface (LAGNA #${px?.surface}, Vāra #${px?.varaOut})${shot.settled ? '' : '; no two consecutive captures agreed'}${toastGone ? '' : '; a notification still over the card after 12 s'}${washed ? '' : `; at the Vāra point ${px?.varaStack}; at the LAGNA point ${px?.lagnaStack}; capture ${saved.join(', ')}`}`,
      )
    }
    ctx.check((await page.locator(`${CARD} .sl-cellb`).count()) === 0 && (await page.locator(CARD).getByRole('button', { name: 'All 16' }).count()) === 0, 'polar: no Varga Lagnas bar and no All 16')
    // the Flip stepper (T1-06 Polar): a button with no flip to step to is aria-disabled and its title says why
    const flipButtons = await page.locator(`${CARD} .sl-step button`).evaluateAll((bs) => bs.map((b) => ({ name: b.getAttribute('aria-label'), off: b.getAttribute('aria-disabled') === 'true', title: b.getAttribute('title') ?? '' })))
    ctx.check(
      flipButtons.length === 2 && flipButtons.some((b) => b.off) && flipButtons.every((b) => (b.off ? /^No flip listed (before|after) the probe within ±/.test(b.title) && b.title.includes(note ?? '\u0000') : /\((\[|\])\)$/.test(b.title))),
      `polar: the Flip stepper's titles say why a step is not offered (${flipButtons.map((b) => `${b.name}${b.off ? ', disabled' : ''}: “${b.title}”`).join('; ')})`,
    )
    // the stepper's name dims with its buttons where both are disabled, and only then (IN-sandhi §5)
    const stepName = await page.evaluate((c) => {
      const st = document.querySelector(`${c} .sl-step`)
      const n = st?.querySelector('.sl-step-n')
      return { off: st?.classList.contains('sl-step-off') ?? null, opacity: n ? getComputedStyle(n).opacity : null }
    }, CARD)
    const bothOff = flipButtons.every((b) => b.off)
    ctx.check(stepName.off === bothOff && (stepName.opacity === '0.5') === bothOff, `polar: the Flip stepper's name ${bothOff ? 'dims with its two disabled buttons' : 'stays as its buttons, one enabled'} (opacity ${stepName.opacity})`)
    const ids = await page.evaluate(() => [...[...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0).querySelectorAll('.view-overview .slots figure.chart')].map((f) => f.getAttribute('data-chart-id')).join(' '))
    ctx.check(ids === 'ov-D1 ov-D9 ov-moon', `polar: slot 3 is the Candra lagna (${ids})`)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      const fit = await cardFit(ctx)
      const n = (await rowIds(ctx)).length
      ctx.check(n === 5 && !fit.scrolls && !fit.fold && fit.bracket === true, `polar at ${w} × 900: the card is ${fit.w.toFixed(1)} × ${fit.h.toFixed(1)}, its ${n} rows and the bracket shown whole, nothing folded (body ${fit.body} px${fit.scrolls ? ', scrolls' : ''})`)
      // the drawn bracket names its unit (IN-sandhi §5): its ends are hours from t₀, keyed h:mm:ss between them
      const bra = await page.evaluate((card) => {
        const own = (t) => [...t.childNodes].filter((n) => n.nodeName !== 'title').map((n) => n.textContent).join('')
        const texts = [...document.querySelectorAll(`${card} svg.inst-svg text`)].map((t) => ({ text: own(t), r: t.getBoundingClientRect() }))
        const lead = texts.find((t) => t.text === 'Moon rows hold as recorded')
        return lead ? texts.filter((t) => Math.abs(t.r.top - lead.r.top) < 1 && t !== lead).sort((a, b) => a.r.left - b.r.left).map((t) => t.text) : []
      }, CARD)
      ctx.check(bra.length === 3 && /^Nakṣatra −\d:\d\d:\d\d$/.test(bra[0]) && bra[1] === 'h:mm:ss' && /^\+\d:\d\d:\d\d Pāda$/.test(bra[2]), `polar at ${w} × 900: the bracket row reads “${bra.join('”, “')}”, its unit key between its ends`)
    }
    await ctx.setWindow(1440, 900)
    await ctx.shot('sandhi-polar-1440', page.locator(CARD))
    await closeCard(ctx)
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata', acc: 'unknown' })
    await openSandhi(ctx)
    // ⌘K (openSandhi's palette) leaves the focus on the first day row, not the card's Collapse (IN-sandhi §2)
    const dayFocus = await page.evaluate(() => document.activeElement?.getAttribute('data-hit') ?? `${document.activeElement?.tagName} ${document.activeElement?.getAttribute('aria-label')}`)
    ctx.check(dayFocus === 'row-lagna', `unknown time: ⌘K puts the focus on the first day row (${dayFocus})`)
    // every key of the day rows does its job (IN-sandhi §7): ↓ the next row, ↑ the one above, End the last, Home the first
    const dayAt = () => page.evaluate(() => document.activeElement?.getAttribute('data-hit'))
    await page.keyboard.press('ArrowDown')
    const dayNext = await dayAt()
    await page.keyboard.press('ArrowUp')
    const dayUp = await dayAt()
    await page.keyboard.press('End')
    const dayEnd = await dayAt()
    await page.keyboard.press('Home')
    const dayHome = await dayAt()
    ctx.check(
      dayNext === 'row-moonSign' && dayUp === 'row-lagna' && dayEnd === 'row-vara' && dayHome === 'row-lagna',
      `unknown time: ↓ moves to the next day row (${dayNext}), ↑ back to the one above (${dayUp}), End to the last (${dayEnd}), Home to the first (${dayHome})`,
    )
    // each day row's target is an image named by its spoken line, the line Copy as text gives (IN-sandhi §7)
    const dayNames = await page.evaluate((card) => {
      const spoken = [...document.querySelectorAll(`${card} ul.inst-spoken li`)].map((li) => li.textContent)
      const hits = [...document.querySelectorAll(`${card} svg.inst-svg [data-hit^="row-"]`)].map((h) => ({ role: h.getAttribute('role'), name: h.getAttribute('aria-label') }))
      return { hits, missing: hits.filter((h) => h.role !== 'img' || !spoken.includes(h.name)).map((h) => h.name) }
    }, CARD)
    // nine rows in four groups (IN-sandhi §7): Lagna; the Moon's rāśi, nakṣatra and pāda; the four daśā seeds; the vāra
    ctx.check(dayNames.hits.length === 9 && dayNames.missing.length === 0, `unknown time: the ${dayNames.hits.length} day rows are images named by their spoken lines${dayNames.missing.length ? ` (not: ${dayNames.missing.join('; ')})` : ''}`)
    const dayRule = await page.locator(`${CARD} .inst-rule .inst-rl-chk`).evaluateAll((cs) => cs.map((c) => `${c.textContent} ${c.getAttribute('title') ?? ''}`).join(' · '))
    ctx.check(dayRule.includes('stretches tile the civil day') && !/\bfails\b/.test(dayRule), `unknown time: the rule line carries its check, holding (“${dayRule}”)`)
    const u = (await page.locator(`${CARD} svg.inst-svg`).textContent()) ?? ''
    ctx.check(u.includes('undetermined: the birth time is unknown') && u.includes('not computed: its seed is the Lagna, undetermined'), 'unknown time: the day ladder says the Lagna is undetermined and the Cara seed not computed')
    ctx.check((await page.locator(PROBE).count()) === 0 && (await page.locator('.inst-status').count()) === 0, 'unknown time: no probe and no trial')
    // the layout (IN-sandhi §7): the Candra lagna keeps the first slot and the card the slots' other two columns, every
    // row shown; the Grahas table stays under the legend at the full width
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      const fit = await cardFit(ctx)
      const lay = await page.evaluate((card) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const fig = panel.querySelector('.view-overview .slots.ov-sl-day figure.chart[data-chart-id="ov-moon"]')?.closest('.slot')?.getBoundingClientRect() ?? null
        const c = document.querySelector(card).getBoundingClientRect()
        const t = panel.querySelector('.view-overview > .panel.lower')?.getBoundingClientRect() ?? null
        const mid = panel.querySelector('.view-overview .ov-mid').getBoundingClientRect()
        const figs = panel.querySelectorAll('.view-overview .slots figure.chart').length
        return { fig: fig && { left: fig.left, top: fig.top, right: fig.right }, card: { left: c.left, top: c.top, right: c.right, bottom: c.bottom }, table: t && { top: t.top, w: t.width }, mid: { w: mid.width, right: mid.right }, figs, inSlots: !!document.querySelector(card).closest('.slots.ov-sl-day') }
      }, CARD)
      const ok = lay.fig !== null && lay.figs === 1 && lay.inSlots && lay.card.left > lay.fig.right && Math.abs(lay.card.top - lay.fig.top) <= 1 && Math.abs(lay.card.right - lay.mid.right) <= 1 && lay.table !== null && lay.table.top >= lay.card.bottom && Math.abs(lay.table.w - lay.mid.w) <= 1
      ctx.check(ok && !fit.scrolls && !fit.fold, `unknown time at ${w} × 900: the Candra lagna in the first slot (${lay.figs} chart), the card beside it in the slots' row (${(lay.card.right - lay.card.left).toFixed(1)} px, top ${lay.fig ? (lay.card.top - lay.fig.top).toFixed(1) : '?'} px from the slot's), every row whole (body ${fit.body} px${fit.scrolls ? ', scrolls' : ''}${fit.fold ? ', rows folded' : ''}); the Grahas table under them ${lay.table ? `${lay.table.w.toFixed(1)} px wide (the canvas's ${lay.mid.w.toFixed(1)})` : 'absent'}`)
    }
    await ctx.setWindow(1440, 900)
    // T-STATE (unknown-time UT-5, UT-6): the day ladder's stretches are the engine's day ranges, each edge within 1 s
    // through the frame day; the Moon's rāśi stretches are the signs the Grahas table's day arc runs between
    const eng = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({ input: file.input, settings, opts: {} })
      const ut = r.ok ? r.value.unknownTime : null
      if (!ut) return null
      const edges = (xs) => xs.slice(1).map((a) => a.start)
      const bySys = (sys) => edges(ut.dashaCandidates.filter((c) => c.system === sys).map((c) => ({ start: c.utWindow.start })).sort((a, b) => a.start - b.start))
      return {
        edges: {
          moonSign: edges(ut.moonSigns),
          moonNakshatra: edges(ut.moonNakshatras),
          moonPada: edges(ut.moonPadas),
          'dasha-vimshottari': bySys('vimshottari'),
          'dasha-yogini': bySys('yogini'),
          'dasha-ashtottari': bySys('ashtottari'),
          vara: edges(ut.varas),
        },
        signs: ut.moonSigns.map((a) => a.value),
        arc: { from: Math.floor((((ut.arcs.Mo.startLon % 360) + 360) % 360) / 30), to: Math.floor((((ut.arcs.Mo.endLon % 360) + 360) % 360) / 30) },
      }
    }, UNKNOWN)
    const dayDef = (await registry(ctx, ID)).frameDefs.day
    const drawn = await page.evaluate((card) => {
      const out = {}
      for (const r of document.querySelectorAll(`${card} svg.inst-svg rect[data-row]:is(.inst-seg-a, .inst-seg-b)`)) (out[r.getAttribute('data-row')] ??= []).push(Number(r.getAttribute('x')))
      return out
    }, CARD)
    const dayBad = []
    let dayN = 0
    for (const [row, want] of Object.entries(eng?.edges ?? {})) {
      const xs = (drawn[row] ?? []).sort((a, b) => a - b)
      const got = xs.slice(1).map((x) => valueOf(dayDef, [x, 0]))
      if (got.length !== want.length) dayBad.push(`${row}: ${got.length} drawn edges, the engine ${want.length}`)
      else
        want.forEach((jd, i) => {
          dayN++
          const off = Math.abs(got[i] - jd) * 86_400
          if (!(off <= 1)) dayBad.push(`${row} edge ${i + 1}: ${off.toFixed(2)} s off`)
        })
    }
    const rowsRead = Object.entries(eng?.edges ?? {}).filter(([, want]) => want.length > 0).map(([row]) => row)
    ctx.check(
      eng !== null && dayN > 0 && dayBad.length === 0 && rowsRead.includes('moonPada') && rowsRead.includes('vara'),
      `unknown time T-STATE: ${dayN} edges of the day ladder's Moon, pāda, daśā and vāra rows (${rowsRead.join(', ')}), each the engine's day range edge within 1 s through the frame day${dayBad.length ? ` (${dayBad.slice(0, 4).join('; ')})` : ''}`,
    )
    const mo = await moonDayShown(ctx)
    const moBad = moonDayBad(mo, eng && { signs: eng.signs, from: eng.arc.from, to: eng.arc.to })
    ctx.check(
      moBad.length === 0,
      `unknown time T-STATE: the ${mo.signs.length} Moon rāśi stretches drawn, signs ${mo.signs.join(', ')} (the engine's ${eng ? eng.signs.join(', ') : '?'}), run from the sign the Grahas table's day arc starts in to the one it ends in (the table ${mo.table ? `${mo.table.from} → ${mo.table.to}` : 'not read'}, the engine's arc ${eng ? `${eng.arc.from} → ${eng.arc.to}` : '?'}; “${mo.title}”)${moBad.length ? `: ${moBad.join('; ')}` : ''}`,
    )
    // T-STATE by place (R-K): the kit's scan (state coverage) reads the card, the slots, the Grahas table and the
    // inspector whole; here each element's own words, title and accessible name, so a noon value is named where it stands
    await settled(ctx, ID)
    await markNoonScope(ctx)
    const scan = (await registry(ctx, ID)).noon
    const pieces = await page.evaluate((sels) => {
      const out = []
      for (const sel of sels)
        for (const root of document.querySelectorAll(sel))
          for (const el of [root, ...root.querySelectorAll('*')]) {
            const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')
            const text = `${own} ${el.getAttribute('title') ?? ''} ${el.getAttribute('aria-label') ?? ''}`
            if (/\d/.test(text)) out.push({ where: `${sel} ${el.tagName.toLowerCase()}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}${el.closest('[data-chart-id]') ? ` in ${el.closest('[data-chart-id]').getAttribute('data-chart-id')}` : ''}`, text })
          }
      return out
    }, [CARD, '[data-sl-noon]', 'aside.inspector'])
    // and the card's Copy as text, a place of its own: the page's own write (`pressCopy`), never the system pasteboard,
    // which another run may have written since (SCOPE C167)
    const copied = await pressCopy(ctx, ID)
    if (copied.text !== null) pieces.push({ where: 'the card’s Copy as text', text: copied.text })
    // every place that shows a noon value, once, with the values found there
    const byPlace = new Map()
    for (const p of pieces) for (const f of scanNoon(p.text, scan)) byPlace.set(p.where, new Set([...(byPlace.get(p.where) ?? []), `${f.graha} ${f.found}`]))
    // each place named with the package that draws it: the card is S12's own; the companions wait on the requests of
    // IN-sandhi §10 (U2 for the Candra lagna chart, S1/S17 for the Grahas table, S1/INT for the inspector), which gate
    // S12's exit (§11); the check is not weakened meanwhile. The scan leaves out the mean nodes' daily motion, which
    // holds all day and is printed as known (SCOPE C15, IN-sandhi §7)
    const owner = (where) =>
      where.startsWith(CARD) || where === 'the card’s Copy as text'
        ? 'S12, the card'
        : / in ov-/.test(where)
          ? 'U2 request, ChartView'
          : /span\.lon|td\.[\w.]*mot/.test(where)
            ? 'S1/S17 request, PlanetTable'
            : /aside\.inspector/.test(where)
              ? 'S1/INT request, Inspector'
              : 'no request names it'
    const at = [...byPlace].map(([where, found]) => `${where} [${owner(where)}]: ${[...found].join(', ')}`)
    ctx.check(
      !!scan && copied.text !== null && at.length === 0,
      `unknown time: no noon value of a moving graha in the card, its Copy as text, the slots, the Grahas table or the inspector, element by element${copied.text === null ? ` (Copy as text wrote nothing: ${copied.state})` : ''}${at.length ? ` (${at.length} places: ${at.join('; ')})` : ''}`,
    )
    // the day ladder's lane grammar: its junction columns and leaders stand between the lanes, never in a lane's box
    const dayLanes = await laneStrokes(ctx)
    ctx.check(dayLanes.lanes >= 5 && dayLanes.strokes > 0 && dayLanes.bad.length === 0, `unknown time: in the ${dayLanes.lanes} day lanes' boxes the ${dayLanes.strokes} solid vertical strokes are each the lane's own edge, the ${dayLanes.columns} column pieces stand between the lanes, and the ${dayLanes.leads} leader pieces that pass a lane are dashed${dayLanes.bad.length ? ` (${dayLanes.bad.slice(0, 4).join('; ')})` : ''}`)
    await ctx.shot('sandhi-unknown-1440', page.locator(CARD))
    // Esc in the day ladder closes it and hands the focus back (IN-sandhi §2)
    await page.locator(`${CARD} .inst-h button[aria-label$=" as text"]`).focus()
    await page.keyboard.press('Escape')
    await page.locator(CARD).waitFor({ state: 'detached' })
    const back = await focusAfterClose(ctx)
    ctx.check(back.ok, `unknown time: Esc in the day ladder closes it and hands the focus back (${back.at}), not to the body`)
  })

  await ctx.step('Sandhi Ladder: the other clocks of a Bombay birth before 1956 (IN-sandhi §4)', async () => {
    await closeCard(ctx)
    await newChart(ctx, { name: BOMBAY, date: '10 mar 1950', time: '10:30 am', place: 'Mumbai', tz: 'Asia/Kolkata', acc: '±15 min', keepZone: true })
    await openSandhi(ctx)
    // the engine's offsets: the same clock reading on clock a is offsetMinutes − a.offsetMinutes from t₀
    const eng = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: {} })
      return r.ok ? { off: r.value.time.offsetMinutes, alts: r.value.time.historicalAlternatives } : null
    }, BOMBAY)
    const clocks = (eng?.alts ?? []).map((a) => ({ label: a.label, ms: Math.round((eng.off - a.offsetMinutes) * MIN) })).filter((a) => a.ms !== 0)
    // only the clocks kept then and there (SCOPE C87, C123, astro-core §4.5): the city's mean time and Bombay time; no
    // Madras time (readings in 1870-1905 only), no war time (1942-09-01 to 1945-10-15) and no Calcutta time (kept
    // within 50 km of Calcutta)
    const names = clocks.map((c) => c.label)
    ctx.check(eng !== null && eng.off === 330 && clocks.length === 2 && !names.some((n) => /war|calcutta|madras/i.test(n)), `the Bombay chart of 1950 reads IST (UTC+05:30, ${eng?.off} min) and offers ${clocks.length} other clocks, none of Madras time, war time or Calcutta time (${clocks.map((c) => `${c.label} ${offsetSec(c.ms)}`).join(', ')})`)
    // the tags and edge chips each window draws at 1440 × 900 (model words; their offsets are the engine's, read back
    // below): at ±30 the LMT and Bombay time lie beyond the window, one chip at the right end; at ±60 their lines, 3.7 px
    // apart, share one tag
    const WANT = {
      30: { tags: [], edges: ['LMT +38:28 · Bombay time +39:00'], left: [] },
      60: { tags: ['LMT +38:28 · Bombay time +39:00'], edges: [], left: [] },
    }
    for (const W of [30, 60]) {
      await page.locator(CARD).getByRole('radio', { name: `±${W} min`, exact: true }).click()
      await settled(ctx, ID)
      const def = (await registry(ctx, ID)).frameDefs.sl
      const jd0 = (def.f.t0 + def.f.t1) / 2
      const got = await page.evaluate((card) => {
        const svg = document.querySelector(`${card} svg.inst-svg`)
        const xOf = (p) => Number(/M\s*(-?[\d.]+(?:e-?\d+)?)/.exec(p.getAttribute('d') ?? '')?.[1] ?? NaN)
        const yMax = (p) => Math.max(...[...(p.getAttribute('d') ?? '').matchAll(/[ML]\s*-?[\d.]+(?:e-?\d+)?[\s,]+(-?[\d.]+(?:e-?\d+)?)/g)].map((m) => Number(m[1])))
        const box = (t) => t.getBBox()
        // a text's own words, without its <title>
        const own = (t) => [...t.childNodes].filter((n) => n.nodeName !== 'title').map((n) => n.textContent).join('')
        const k = svg.querySelector('text.sl-alt-k')
        return {
          lines: [...svg.querySelectorAll('path.sl-alt')].map((p) => ({ clock: p.getAttribute('data-clock'), x: xOf(p), yMax: yMax(p) })),
          tags: [...svg.querySelectorAll('text.sl-alt-t')].map((t) => ({ text: own(t), x0: box(t).x, x1: box(t).x + box(t).width })),
          arrows: svg.querySelectorAll('path.sl-alt-arw').length,
          key: [...svg.querySelectorAll('text.sl-alt-k')].map(own),
          rowMid: k ? box(k).y + box(k).height / 2 : NaN,
        }
      }, CARD)
      const inside = clocks.filter((c) => Math.abs(c.ms) < W * MIN)
      const bad = []
      for (const c of inside) {
        const near = got.lines.map((l) => Math.abs((valueOf(def, [l.x, 0]) - jd0) * 86_400_000 - c.ms))
        if (!(Math.min(...near) <= 1000)) bad.push(`${c.label} at ${offsetSec(c.ms)}: the nearest line reads ${Math.min(...near).toFixed(0)} ms off`)
      }
      // each line runs whole into the clocks row; no tag or chip comes within 3 px of a line it does not name
      for (const l of got.lines) {
        if (!(l.yMax > got.rowMid)) bad.push(`the ${l.clock} line stops at y ${l.yMax.toFixed(1)}, above the clocks row's middle ${got.rowMid.toFixed(1)}`)
        for (const t of got.tags) if (!t.text.split(' · ').some((p) => p.startsWith(`${l.clock} `)) && Math.max(t.x0 - l.x, l.x - t.x1) < 3 - 0.5) bad.push(`“${t.text}” covers the ${l.clock} line`)
      }
      const words = got.tags.map((t) => t.text)
      const want = WANT[W]
      ctx.check(
        got.lines.length === inside.length && bad.length === 0 && got.key.join() === 'Other clocks' && want.tags.every((t) => words.includes(t)) && want.edges.every((t) => words.includes(t)) && words.length === want.tags.length + want.edges.length && got.arrows === want.edges.length,
        `other clocks at ±${W} min: ${got.lines.length} dashed lines inside the window, each at its clock's instant within 1 s through the frame sl and whole into the clocks row, none under a tag or chip that does not name it${bad.length ? ` (${bad.join('; ')})` : ''}; tags and edge chips “${words.join('”, “')}” with ${got.arrows} arrows; the row's key “${got.key.join()}”`,
      )
      // a chip or tag left out is never dropped silently (SCOPE C21, IN-sandhi §5): the drawing's name closes with its
      // words, the note gives them (or its count, its title the words), and Copy as text has them; none where all fit.
      // The words follow the drawing at rest (the kit's audit pass), a moment after it settles
      const leftWords = want.left.length ? `Not drawn for want of room: ${want.left.join('; ')}` : null
      await page
        .waitForFunction(([card, w]) => { const name = document.querySelector(`${card} svg.inst-svg`)?.getAttribute('aria-label') ?? ''; return w === null ? !name.includes('Not drawn') : name.endsWith(w) }, [CARD, leftWords], { timeout: 5000 })
        .catch(() => undefined)
      const named = await page.evaluate((card) => {
        const n = document.querySelector(`${card} .inst-h > .inst-note > span`)
        return { note: n?.textContent ?? '', title: n?.getAttribute('title') ?? '', name: document.querySelector(`${card} svg.inst-svg`)?.getAttribute('aria-label') ?? '' }
      }, CARD)
      // the page's own write (`pressCopy`, the button at rest first), never the system pasteboard (SCOPE C167)
      const copied = await pressCopy(ctx, ID)
      const copiedText = copied.text ?? ''
      const saysLeft = (x) => /not drawn/i.test(x)
      ctx.check(
        copied.text !== null &&
          (leftWords === null
            ? ![named.note, named.title, named.name, copiedText].some(saysLeft)
            : named.name.endsWith(`. ${leftWords}`) && copiedText.split('\n').includes(leftWords) && (named.note.endsWith(leftWords) || (named.title.endsWith(leftWords) && new RegExp(` · ${want.left.length} not drawn( for want of room)?$`).test(named.note)))),
        `other clocks at ±${W} min: ${leftWords === null ? 'nothing left out, and nothing named as left out' : `“${leftWords}”`} (the note “${named.note}”${named.title ? `, its title “${named.title}”` : ''}; the drawing's name “${named.name}”; Copy as text ${copied.text === null ? `wrote nothing (${copied.state})` : copiedText.split('\n').find(saysLeft) ? `“${copiedText.split('\n').find(saysLeft)}”` : 'names none'})`,
      )
      // the slots yield the card its whole stack, clocks row included (IN-sandhi §2), where that leaves them 216; else
      // the body scrolls, resting under a whole row at the top (its footer the foot band, 3 + 14 + 2 + 14 px, the slots
      // taking the rest above 216, or at the floor), the bracket and the clocks row pinned whole in the footer (SCOPE
      // C14), and scrolled to its end it shows them whole
      const fit = await cardFit(ctx)
      const foot = await page.evaluate((card) => {
        const f = document.querySelector(`${card} .sl-fold`)
        if (!f) return null
        const v = document.querySelector(`${card} .sl-scroll`).getBoundingClientRect()
        const clocks = [...f.querySelectorAll('.sl-foot-svg :is(text.sl-alt-k, text.sl-alt-t)')].map((t) => t.getBoundingClientRect())
        return { h: f.getBoundingClientRect().height, band: f.querySelector('.sl-foot-svg')?.getBoundingClientRect().height ?? null, clocks: clocks.length, whole: clocks.every((b) => b.top >= v.top - 0.5 && b.bottom <= v.bottom + 0.5) }
      }, CARD)
      const pinned = foot !== null && fit.bracket === true && foot.clocks === words.length + 1 && foot.whole
      // to the end of the scroll, and two frames for the top cover to follow it
      await page.locator(`${CARD} .sl-scroll`).evaluate((sc) => {
        sc.scrollTop = sc.scrollHeight
      })
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const lay = await page.evaluate((card) => {
        const canvas = [...document.querySelectorAll('.view-overview.ov-canvas')].find((c) => c.offsetParent !== null)
        const sc = document.querySelector(`${card} .sl-scroll`)
        const v = sc.getBoundingClientRect()
        const inView = (t) => { const r = t.getBoundingClientRect(); return r.height > 0 && r.top >= v.top - 0.5 && r.bottom <= v.bottom + 0.5 }
        const texts = [...document.querySelectorAll(`${card} svg.inst-svg text`)]
        // the clocks row's words and the bracket row's lead (`Shown rows hold as recorded`)
        const row = texts.filter((t) => t.matches('.sl-alt-k, .sl-alt-t') || /^(Shown|Moon) rows hold as recorded$/.test(t.textContent ?? ''))
        // no text runs under the scroll box's scrollbar: the drawing is narrower by its width (IN-sandhi §4)
        const right = v.left + sc.clientLeft + sc.clientWidth
        const under = texts.filter((t) => t.getBoundingClientRect().right > right + 0.5).map((t) => t.textContent)
        // at the end of the scroll the view's top edge shows no part of a text it cuts (IN-sandhi §6: the end is a snap
        // point, so no glyph above a baseline is cut; a text whose descent alone the top cuts, the key line's at the
        // axis row's snap point, is covered by the card's surface, `.sl-top-t`, over its width down to its foot: S12
        // review 1 saw those descenders 1.5 px into the view)
        const covers = [...document.querySelectorAll(`${card} .sl-top-t`)].map((e) => e.getBoundingClientRect())
        const cutTop = texts
          .filter((t) => {
            const r = t.getBoundingClientRect()
            if (!(r.height > 0 && r.top < v.top - 0.5 && r.bottom > v.top + 0.5)) return false
            return !covers.some((c) => c.left <= r.left + 0.5 && c.right >= r.right - 0.5 && c.top <= v.top + 0.5 && c.bottom >= r.bottom - 0.5)
          })
          .map((t) => t.textContent)
        const end = sc.scrollHeight - sc.clientHeight
        const atSnap = [...sc.querySelectorAll('.sl-snap')].some((e) => Math.abs(parseFloat(e.style.top) - end) < 0.75)
        return { s: Number(canvas?.querySelector(':scope > .slots figure.chart')?.dataset.s), end: row.length > 1 && row.every(inView), under, gutter: sc.offsetWidth - sc.clientWidth, cutTop, atSnap }
      }, CARD)
      if (fit.scrolls) ctx.check(lay.cutTop.length === 0 && lay.atSnap, `other clocks at ±${W} min: the end of the scroll is a snap point and its top edge shows no part of a text it cuts${lay.cutTop.length ? ` (cut: “${lay.cutTop.join('”, “')}”)` : ''}${lay.atSnap ? '' : ' (not a snap point)'}`)
      const rests = lay.s <= 216 || (foot !== null && foot.band === 33 && foot.h <= foot.band + 2)
      ctx.check(
        (fit.scrolls ? rests && pinned && lay.end : !fit.fold && fit.bracket === true) && lay.under.length === 0,
        `other clocks at ±${W} min: the slots at edge ${lay.s}, the card ${fit.w.toFixed(1)} × ${fit.h.toFixed(1)} (body ${fit.body} px${fit.scrolls ? ', scrolls' : ''}${fit.fold ? ', rows folded' : ''}): ${fit.scrolls ? `the body ${rests ? 'rests' : 'does not rest'} under a whole row at the top (the footer ${foot?.h.toFixed(1)} px over a ${foot?.band} px foot band${lay.s <= 216 ? ', the slots at their floor' : ', the slots taking the rest'}), the bracket ${fit.bracket ? 'whole' : 'not whole'} and ${foot?.clocks ?? 0} clocks-row words ${foot?.whole ? 'whole' : 'not whole'} in the footer, and at its end the bracket and the clocks row are ${lay.end ? 'whole' : 'not whole'}` : 'its rows, the bracket and the clocks row whole'}; the scrollbar takes ${lay.gutter} px and ${lay.under.length ? `“${lay.under.join('”, “')}” run under it` : 'no text runs under it'}`,
      )
      // the shot at the scroll's end, where the clocks row is; then back to the top
      await ctx.shot(`sandhi-other-clocks-${W}-1440`, page.locator(CARD))
      await page.evaluate((card) => (document.querySelector(`${card} .sl-scroll`).scrollTop = 0), CARD)
      if (W === 30) {
        await ctx.shot('sandhi-other-clocks-overview-1440', page.locator('.tab-panel:visible .view-overview.ov-canvas'))
        // every slot's caption whole at the slots' floor, never an ellipsis (IN-sandhi §10, the U2 caption request:
        // review 3 read `… · Moo…` on the D9 slot here). The words read are the drawn ones: the caption's rung puts the
        // Lagna's degree out of sight (ChartView `CaptionLine`, `.visually-hidden`), so a clone without those words is
        // read, with the rung it stands on (review 1, S12-W4 item 22: textContent named a degree no slot drew).
        const caps = await page.evaluate(() => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          return [...panel.querySelectorAll('.view-overview .slots .chart-h .r2 .cap')].map((c) => {
            const seen = c.cloneNode(true)
            for (const h of seen.querySelectorAll('.visually-hidden')) h.remove()
            // the drawn line, from its first letter to its last fact, against the caption's box, as CaptionLine measures it
            const last = [...c.children].filter((k) => !k.classList.contains('visually-hidden')).at(-1)
            const r = document.createRange()
            r.setStart(c, 0)
            r.setEndAfter(last)
            return { text: seen.textContent.replace(/\s+/g, ' ').trim(), fit: c.dataset.fit, cut: c.scrollWidth > c.clientWidth || r.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.01 }
          })
        })
        ctx.check(caps.length === 3 && caps.every((c) => !c.cut), `other clocks at 1440 × 900: the slots' captions whole, none cut to an ellipsis (${caps.map((c) => `“${c.text}” (rung ${c.fit})${c.cut ? ' cut' : ''}`).join(', ')})`)
      }
    }
    // the spoken list names every clock, nearest first: in the page's own write (SCOPE C167)
    const copied = await pressCopy(ctx, ID)
    const text = copied.text ?? ''
    const line = 'Other clocks, the recorded clock reading on each: Local Mean Time of birthplace +38:28; Bombay time +39:00'
    ctx.check(text.includes(line), `Copy as text names every other clock (${copied.text === null ? `the press wrote nothing: ${copied.state}` : `“${text.split('\n').find((l) => l.startsWith('Other clocks')) ?? 'no line'}”`})`)
    // T-EQ ±1 ms either side of a Moon edge (IN-sandhi §8): the Moon's pāda changes 1:24:30 before this birth
    const moon = await edgeTeq(ctx, BOMBAY)
    ctx.check(moon.bad.length === 0 && moon.probed.some((x) => x.startsWith('moonPada ')), `T-EQ either side of each MOON and DAY edge drawn at ±120 min on the Bombay chart (±1 ms; ${moon.probed.join(', ') || 'none'})${moon.bad.length ? `: ${moon.bad.join('; ')}` : ''}`)
    await page.locator(CARD).getByRole('radio', { name: '±30 min', exact: true }).click()
    await closeCard(ctx)
  })

  await ctx.step('Sandhi Ladder: Devanagari labels and numerals: every figure the card draws or says in Devanagari digits', async () => {
    await toChart(ctx, REF)
    await ctx.openTab('Overview')
    const group = page.getByRole('radiogroup', { name: 'Label language' })
    let was = null
    for (const n of LABEL_RADIOS) if (await group.getByRole('radio', { name: n, exact: true }).isChecked()) was = n
    await ctx.setMode('hi')
    await setNumerals(ctx, 'devanagari')
    await openSandhi(ctx)
    // a trial, a pin and the sixteen, so the trial note, a pin tag and every bar count are drawn
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('p')
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor()
    await settled(ctx, ID)
    const r = await page.evaluate((card) => {
      const root = document.querySelector(card)
      const latin = new Set()
      let deva = 0
      // the varga keys (`D9`) keep Latin digits across the app, as a source citation does (`astro-core section 1.4`)
      const look = (t) => {
        if (/[\u0966-\u096F]/.test(t)) deva += 1
        if (/[0-9]/.test(t.replace(/\bD\d{1,2}\b/g, '').replace(/\bastro-core section \d+(?:\.\d+)*/g, ''))) latin.add(t.trim().slice(0, 60))
      }
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent ?? '').trim()) look(n.textContent)
      for (const el of [root, ...root.querySelectorAll('*')]) for (const a of ['title', 'aria-label', 'aria-valuetext']) if (el.getAttribute(a)) look(el.getAttribute(a))
      return { deva, latin: [...latin] }
    }, CARD)
    const marks = await page.locator('.tab-panel:visible .view-overview .slots .ov-trial').allTextContents()
    ctx.check(r.deva > 0 && r.latin.length === 0 && marks.length === 3 && marks.every((m) => /[\u0966-\u096F]/.test(m) && !/[0-9]/.test(m)), `under Devanagari numerals the card's ${r.deva} texts with figures and the slots' trial marks (${marks.join(', ')}) carry no Latin digit but the varga keys${r.latin.length ? ` (${r.latin.length}: ${r.latin.slice(0, 6).join(' | ')})` : ''}`)
    // the trial note keeps its own words before a left-out count (S12 review 1 read `Trial +१:०० · १ not drawn`, all in
    // the trial's ink): its words in --caution at 500, then any count as the plain note, at 400 in the note's ink. The
    // rungs are IN-sandhi §5's (SCOPE C64, C86): the whole trial note with the left-out words, then with their count in
    // the kit's forms, then each trial rung with its compact count, `· +N` after a word and `· N not drawn` after the
    // bare offset, never `· +N` after a figure (S12 review 1 of wave 4 read `Trial +१:०० · +१`, the count an addend to
    // the offset); the words are in the title wherever the line leaves them out
    const tn = await page.evaluate((card) => {
      const outer = document.querySelector(`${card} .inst-h > .inst-note > span`)
      const own = outer?.querySelector('.sl-trial')
      const tail = outer ? [...outer.childNodes].filter((x) => x !== own).map((x) => x.textContent).join('') : ''
      const cs = (e) => (e ? { color: getComputedStyle(e).color, weight: getComputedStyle(e).fontWeight } : null)
      return { own: own?.textContent ?? null, tail, ownStyle: cs(own), tailStyle: cs(outer), title: outer?.getAttribute('title') ?? '' }
    }, CARD)
    const trialRungs = ['Trial +१:०० · not the recorded time', 'Trial +१:०० · not recorded', 'Trial +१:००']
    const counted = (tn.own === trialRungs[0] && /^ · [०-९]+ not drawn( for want of room)?$/.test(tn.tail)) || (tn.own === trialRungs[2] && /^ · [०-९]+ not drawn$/.test(tn.tail))
    const plus = tn.own !== trialRungs[2] && /^ · \+[०-९]+$/.test(tn.tail)
    ctx.check(
      tn.own !== null &&
        trialRungs.includes(tn.own) &&
        tn.ownStyle.weight === '500' &&
        tn.tailStyle.weight === '400' &&
        tn.ownStyle.color !== tn.tailStyle.color &&
        (tn.tail === '' || (tn.own === trialRungs[0] && tn.tail.startsWith(' · Not drawn for want of room: ')) || ((counted || plus) && tn.title.includes('Not drawn for want of room: '))),
      `the trial note under Devanagari numerals reads “${tn.own}” at ${tn.ownStyle?.weight} in ${tn.ownStyle?.color}${tn.tail ? `, then “${tn.tail}” at ${tn.tailStyle?.weight} in ${tn.tailStyle?.color}` : ' (nothing left out at this width)'}${tn.title ? `; its title “${tn.title}”` : ''}`,
    )
    // the kit's C86 guard over the card as drawn here (the page's audit, `plusAfterFigure`, in the registry's problems)
    await settled(ctx, ID)
    const plusProblems = ((await registry(ctx, ID))?.problems ?? []).filter((x) => x.startsWith('plus:'))
    ctx.check(plusProblems.length === 0, `SCOPE C86: no drawn \`+N\` follows a figure on its line in the card under Devanagari numerals in the trial${plusProblems.length ? ` (${plusProblems.slice(0, 2).join('; ')})` : ''}`)
    await ctx.shot('sandhi-devanagari-1440', page.locator(CARD))
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor({ state: 'detached' })
    await closeCard(ctx)
    await setNumerals(ctx, 'latin')
    await ctx.openTab('Overview')
    if (was) await group.getByRole('radio', { name: was, exact: true }).click()
  })

  await ctx.step('Sandhi Ladder: T-A11Y under Increase Contrast (I6): the High contrast themes and prefers-contrast: more, at 1440 and 1280', async () => {
    // Under Increase Contrast --text-3 takes --text-2's ink and every ink darkens (tokens.css): the drawing audited clean,
    // one Tab stop, a visible ring on the probe and on a row option; the bar's three textures (and the key's swatches)
    // told apart by form, not colour alone: solid, an outline, a wash with a dotted outline; every mark 3:1 on the
    // surface (WCAG 1.4.11: the band's caps, the probe, the junction columns, the selected row's outline, the Varies
    // mark's dotted rule) and every word 7:1 (the high-contrast tokens' own floor, tokens.css); the Varies mark on the
    // unknown-time chart's day ladder (S12 review 1 of wave 4, item 18)
    const card = page.locator(CARD)
    const settings = [
      ['the High contrast light theme', 'hc-light', null, 1440],
      ['the High contrast dark theme', 'hc-dark', null, 1280],
      ['Increase Contrast in the OS (prefers-contrast: more) under the light theme', 'parchment-light', 'more', 1280],
      ['Increase Contrast in the OS (prefers-contrast: more) under the dark theme', 'parchment-dark', 'more', 1440],
    ]
    const audited = (what, e) =>
      ctx.check(
        e !== null && e.overlaps === 0 && e.clipped === 0 && e.crossings === 0 && e.small === 0 && e.problems.length === 0,
        `${what}: ${e?.texts} texts, ${e?.strokes} strokes, 0 overlaps / clipped / crossings / small (${e?.overlaps}, ${e?.clipped}, ${e?.crossings}, ${e?.small})${e?.problems.length ? `; ${e.problems.slice(0, 3).join('; ')}` : ''}`,
      )
    const low = (xs, min) => xs.filter((x) => !(x.ratio >= min))
    // the least ratio of the words on each ground they stand on (`contrastMarks`)
    const byGround = (ts) =>
      [...new Set(ts.map((t) => t.ground))].map((gr) => `${gr} ${Math.min(...ts.filter((t) => t.ground === gr).map((t) => t.ratio)).toFixed(2)} (${ts.filter((t) => t.ground === gr).length})`).join('; ')
    try {
      for (const [what, theme, contrast, w] of settings) {
        const tag = `${w}-${theme}${contrast ? '-os-more' : ''}`
        await ctx.setTheme(theme)
        await page.emulateMedia({ contrast: contrast ?? 'no-preference' })
        await ctx.setWindow(w, 900)
        await toChart(ctx, REF)
        await openSandhi(ctx)
        await layersLanded(ctx)
        const where = `${what} at ${w}`
        audited(where, await registry(ctx, ID))
        const m = await page.evaluate(contrastMarks, CARD)
        // the textures: three swatches of three forms, each cell the form of its kind's swatch
        const forms = m.swatches.map((x) => `${x.filled ? 'filled' : 'open'}${x.dashed ? ' dotted' : ''}`)
        const kindOf = (cls) => cls.split(' ').find((c) => /^sl-cell-[sub]$/.test(c))
        const unlike = m.cells.filter((c) => {
          const sw = m.swatches.find((x) => kindOf(x.cls) === kindOf(c.cls))
          return !sw || sw.filled !== c.filled || sw.dashed !== c.dashed
        })
        const faint = [...m.swatches, ...m.cells].filter((x) => !((x.filled && !x.dashed ? x.fill : x.stroke) >= 3))
        ctx.check(
          forms.join(' | ') === 'filled | open | filled dotted' && unlike.length === 0 && faint.length === 0,
          `${where}: the bar's textures by form (the key's swatches ${forms.join(', ')}; ${m.cells.length} cells each its swatch's form${unlike.length ? `, not: ${unlike.map((c) => c.varga).join(', ')}` : ''}), each 3:1 on the surface (the least ${Math.min(...[...m.swatches, ...m.cells].map((x) => (x.filled && !x.dashed ? x.fill : x.stroke))).toFixed(2)}${faint.length ? `; under: ${faint.map((x) => x.varga ?? x.cls).join(', ')}` : ''})`,
        )
        const marks = { 'the band’s caps': m.caps, 'the probe': m.probe, 'the junction columns': m.junctions }
        const thin = Object.entries(marks).filter(([, xs]) => xs.length === 0 || low(xs, 3).length > 0)
        ctx.check(
          m.band > 0 && thin.length === 0,
          `${where}: the ±U band drawn (${m.band}) and its marks 3:1 on the surface (${Object.entries(marks).map(([k, xs]) => `${k} ${xs.length ? Math.min(...xs.map((x) => x.ratio)).toFixed(2) : 'none drawn'}`).join(', ')})`,
        )
        const dim = low(m.texts, 7)
        ctx.check(
          m.texts.length > 0 && dim.length === 0,
          `${where}: every word 7:1 on what it stands on (${m.texts.length} texts; the least by ground: ${byGround(m.texts)}${dim.length ? `; under: ${dim.slice(0, 6).map((t) => `“${t.text}” ${t.cls} ${t.ratio} on ${t.ground}`).join(', ')}` : ''})`,
        )
        // the probe's ring (C93) and the row option's, by keyboard
        await a11yTabStops(ctx, ID, where)
        await page.locator(PROBE).focus()
        await focusSweep(ctx, ID, ['ArrowRight', 'Home', 'ArrowLeft', 'Home'], where)
        await card.locator('.sl-row[data-row="lagna-D10"]').click()
        await card.locator('.sl-row').first().focus()
        await page.keyboard.press('ArrowDown')
        const sel = await page.evaluate(contrastMarks, CARD)
        const rr = sel.rowRing
        ctx.check(
          rr !== null && rr.outline === 'solid 2px' && rr.ratio >= 3 && sel.rowMark >= 3 && sel.selrow.length === 1 && low(sel.selrow, 3).length === 0,
          `${where}: the focused row option (${rr?.row ?? 'none focused'}) rings in a ${rr?.outline ?? '—'} outline ${rr?.ratio ?? 0}:1 on the surface; the selected row's 2 px rule ${sel.rowMark ?? 'not drawn'}:1 and its outline in the drawing ${sel.selrow.map((x) => x.ratio).join(', ') || 'not drawn'}:1`,
        )
        for (let i = 0; i < 3 && (await card.locator('.sl-row[aria-selected="true"]').count()); i++) await page.keyboard.press('Escape')
        await ctx.shot(`sandhi-contrast-${tag}`, card)
        // the unknown time's day ladder: the Varies mark's dotted rule and words
        await toChart(ctx, UNKNOWN)
        await openSandhi(ctx)
        audited(`${where}, the time unknown`, await registry(ctx, ID))
        const u = await page.evaluate(contrastMarks, CARD)
        const udim = low(u.texts, 7)
        ctx.check(
          u.vy.length > 0 && u.vy.every((x) => x.dashed) && low(u.vy, 3).length === 0 && udim.length === 0,
          `${where}, the time unknown: the Varies mark's ${u.vy.length} dotted rules ${u.vy.map((x) => x.ratio).join(', ')}:1 on the surface; every word 7:1 on what it stands on (${u.texts.length} texts; the least by ground: ${byGround(u.texts)}${udim.length ? `; under: ${udim.slice(0, 6).map((t) => `“${t.text}” ${t.cls} ${t.ratio} on ${t.ground}`).join(', ')}` : ''})`,
        )
        await a11yTabStops(ctx, ID, `${where}, the time unknown`)
        await page.locator(`${CARD} svg.inst-svg [tabindex="0"]`).focus()
        await focusSweep(ctx, ID, ['ArrowDown', 'ArrowUp'], `${where}, the time unknown`)
        await ctx.shot(`sandhi-contrast-unknown-${tag}`, card)
      }
    } finally {
      await page.emulateMedia({ contrast: 'no-preference' })
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    }
    await closeCard(ctx)
  })

  await ctx.step('Sandhi Ladder: state coverage (three and sixteen Lagnas on a second chart, under Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    await toChart(ctx, REF)
    let state = 'ref'
    const audit = {
      away: () => ctx.openTab('Vargas'),
      back: () => ctx.openTab('Overview'),
      get keys() {
        return state === 'unknown' ? ['ArrowDown', 'ArrowUp', 'End', 'Home'] : PROBE_SWEEP
      },
      get drag() {
        return state === 'unknown'
          ? undefined
          : async () => {
              await dragProbe(ctx, -30)
              await page.keyboard.press('Home')
            }
      },
      get noProbe() {
        return state === 'unknown' ? 'the birth time is unknown: the day ladder has no probe and no trial time (IN-sandhi §7)' : undefined
      },
    }
    const measure = {
      cold: () => coldMount(ctx),
      focus: async (p) => p.locator(PROBE).focus(),
      get scrubKey() {
        return state === 'unknown' ? undefined : 'Shift+ArrowRight'
      },
    }
    // a mode: the Sandhi state with the sixteen shown or not (no All 16 beyond the polar limit or with the time unknown)
    const sixteen = (on) => async () => {
      await openSandhi(ctx)
      const all = page.locator(CARD).getByRole('button', { name: 'All 16' })
      if ((await all.count()) && ((await all.getAttribute('aria-pressed')) === 'true') !== on) await all.click()
      await settled(ctx, ID)
      await markNoonScope(ctx)
    }
    const onChart = (name, key) => async () => {
      state = key
      await toChart(ctx, name)
      return async () => {
        state = 'ref'
        await toChart(ctx, REF)
      }
    }
    const NAME = { ref: REF, unknown: UNKNOWN, polar: POLAR, second: SECOND }
    await stateCoverage(ctx, ID, {
      modes: { 'three Lagnas': sixteen(false), 'all sixteen Lagnas': sixteen(true) },
      states: {
        'second chart': async () => {
          state = 'second'
          await secondChartTab(ctx)
          return async () => {
            state = 'ref'
            await toChart(ctx, REF)
          }
        },
        'labels=hi': async () => {
          await ctx.openTab('Overview')
          const group = page.getByRole('radiogroup', { name: 'Label language' })
          let was = null
          for (const n of LABEL_RADIOS) if (await group.getByRole('radio', { name: n, exact: true }).isChecked()) was = n
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            if (was) await group.getByRole('radio', { name: was, exact: true }).click()
          }
        },
        'unknown time': onChart(UNKNOWN, 'unknown'),
        'polar place': onChart(POLAR, 'polar'),
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit,
      perf: measure,
      noonScopes: [CARD, '[data-sl-noon]', 'aside.inspector'],
      // the traditional companion (INSTRUMENTS-PORT §6.4 Tradition): the showing Overview's slots, and its Grahas table
      // where it shows (the Candra lagna chart and the table with the time unknown), marked as each mode is entered
      // (`markNoonScope`), so no hidden tab's Overview is read
      companion: '[data-sl-noon]',
      eq: (mode, st) => stateTeq(ctx, NAME[state], `${mode} · ${st} on ${NAME[state]}`),
      // the inspector at a focus for the noon scan (INSTRUMENTS.md T-STATE: its rows are scanned, never its empty
      // panel; S12 review 2 of wave 4: none was given): the Moon, the graha the birth day moves furthest, selected in
      // the Grahas table under the day ladder, unless it is selected already (a press would let it go)
      focus: async () => {
        const mo = page.locator('.tab-panel:visible .view-overview .panel.lower button.row-btn[data-graha="Mo"]').first()
        if ((await mo.getAttribute('aria-pressed')) !== 'true') await mo.click()
        await settled(ctx, ID)
        const pressed = await mo.getAttribute('aria-pressed')
        ctx.check(pressed === 'true', `sandhi: the noon scan's inspector focus, the Moon selected in the Grahas table (aria-pressed ${pressed})`)
      },
    })
    await closeCard(ctx)
  })

  await ctx.step('Sandhi Ladder: the five charts it made are closed and the chart it began on shows again', async () => {
    for (const name of [SECOND, BOMBAY, UNKNOWN, POLAR, REF]) {
      if (!(await chartTab(ctx, name).count())) continue
      await toChart(ctx, name)
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, name).waitFor({ state: 'detached' })
    }
    await backOn(ctx, startedOn)
  })
}
