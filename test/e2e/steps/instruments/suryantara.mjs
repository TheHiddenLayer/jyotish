/**
 * T1-10 Sūryāntara Dial (S16; docs/spec/redesign/IN-suryantara.md; INSTRUMENTS-PORT §6.8): the Strength view's third
 * segment, Gati, on charts made through the intake sheet (the reference Chennai chart and the same date with the time
 * unknown). T-TRAD (Strength opens on Ṣaḍbala; the motion table beside the dial at 1440 and 1280, Motion / day dropped
 * at 1280); T-ANG against the engine (each dot at its e, each end tick at its SU1 event's e); T-COUNT (one dot, label and
 * chevron per dialled graha); T-EQ (From Sun and State: the dial's spoken names = the motion table; C and R = the
 * planet table's chips; under the default labels and under Devanagari); the reference chart's spoken line; T-LINK both
 * ways; the keys (↑/↓, Enter, ←/→ ±1 day in Transit and the time bar naming that instant, S16-A3 and I5; N now); the mode
 * kept per tab (R-Q); the unknown birth time (capsules, Motion / day `undetermined`, no noon value; S16-A6); a polar
 * place (Tromsø: Ṣaḍbala undefined, and under kālāṃśa every graha measured in longitude, IN-suryantara §9 delta 13);
 * T-AUDIT at 1440 and 1280 in light and dark and at the reduced heights; Copy as text; T-IDLE; T-PERF (S16-A5) and the
 * cold view switch (R-R) with its named exceptions; state coverage.
 */
import { readFileSync } from 'node:fs'
import { DIR_CASES, a11yTabStops, auditInstrument, axTree, checkFrames, copyEqualsSpoken, countMarks, eqCompanion, focusSweep, freshTab, hostBLoad, idle, linkBothWays, noNoonValues, perf, registry, setWheelDirection, settled, stateCoverage, viewSwitch } from '../../lib/instruments.mjs'
import { freezeAt, unfreeze } from './kakshya.mjs'
import { chartTab, newChart } from './strata.mjs'
import { startTab } from './sandhi.mjs'

export const ID = 'suryantara'
export const CARD = `[data-inst="${ID}"]`
// the showing tab's Strength view in Gati (a view switched away stays in the DOM, hidden by its Activity)
export const VIEW = '.tab-panel:not([style*="none"]) .view-strength.sy-root'
export const SVG = `${VIEW} ${CARD} svg.inst-svg`
const SIDE = `${VIEW} .sy-side`
const TABLE = `${SIDE} table.sy-table`
const INSPECTOR = 'aside.inspector'
export const REF = 'E2E Gati Chennai 1987'
export const UNKNOWN = 'E2E Gati Chennai, time unknown'
/** A polar place (the midnight sun at Tromsø, 69.65° N; strata.mjs's chart): no sunrise, so Ṣaḍbala is undefined. */
export const POLAR = 'E2E Gati Tromso 1995'
/** A birth whose SU1 cycles reach before the ephemeris for Śukra, Śani, Guru and Maṅgala (INSTRUMENTS T1-10 States). */
export const REFUSED = 'E2E Gati Chennai 1800'
/** The second chart T-STATE covers (test/fixtures/instrument-states.json `secondChart`: Delhi, 2000-01-01 17:30 IST). */
const SECOND = 'E2E Gati second chart'
/** No leader shorter (layout.ts `LEADER_MIN`, IN-suryantara §9 delta 91), in the drawing's units. */
const LEADER_MIN = 8
/** The Sun's and the Moon's Ceṣṭā cells' titles under the default bookkeeping (view.ts `cheshtaTitle`, §9 delta 96). */
const CESHTA_TITLE = {
  Su: 'The Sun’s Ceṣṭā bala is his Ayana bala (BPHS 27.18; Sun/Moon ceṣṭā: BPHS)',
  Mo: 'The Moon’s Ceṣṭā bala is her Pakṣa bala (BPHS 27.18; Sun/Moon ceṣṭā: BPHS)',
}
/** Why C is open for every graha over the birth day under kālāṃśa (view.ts `KALAMSHA_DAY_LIMIT`, §9 delta 105). */
const KALAMSHA_DAY_LIMIT = 'under kālāṃśa the engine does not follow the combustion flag through the birth day, so it is open for all six grahas, even one outside its orb all day (a known limit)'
/** The Overview planet table (the companion whose C / R chips T-EQ reads). */
const PTABLE = '.tab-panel:not([style*="none"]) .view-overview table.ptable.planets'
/** The Ceṣṭā cell's reason (§9 delta 76): for the birth or at the instant, then the engine's cause after its first colon. */
const NO_SHADBALA = { birth: 'Ṣaḍbala is not defined for this birth: ', transit: 'Ṣaḍbala is not defined at this instant: ' }
const DIALLED = ['Sa', 'Ju', 'Ma', 'Ve', 'Me', 'Mo']
/** Each dialled graha's series label (its `data-pending`), in the order its SU1 call is issued, with its named figure (ms). */
const BIRTH_EXCEPTIONS = { Budha: 200, Śukra: 350, Śani: 500, Guru: 650, Maṅgala: 800, Candra: 950 }
/**
 * Transit's named exceptions (INSTRUMENTS-PORT §6.8): the transit chart, GO4, then the k-th SU1 call at 15 + 150 + k ×
 * 150 + 50 ms. The motion table's cells that read the transit chart (`Transit chart`) land within §6.8's 34 + 15 + 50 =
 * 99 ms of the key press: 65 ms from the view's first request, as the kit times a figure (the shell's 34 ms is not in it).
 */
const TRANSIT_EXCEPTIONS = { 'Transit chart': 65, Budha: 365, Śukra: 515, Śani: 665, Guru: 815, Maṅgala: 965, Candra: 1115 }
/** A graha's English word, as the dial's spoken names begin. */
const WORD = { Sa: 'Saturn', Ju: 'Jupiter', Ma: 'Mars', Ve: 'Venus', Me: 'Mercury', Mo: 'Moon' }
/** A graha's IAST name, as the inspector heads it. */
const WORD_IAST = { Sa: 'Śani', Ju: 'Guru', Ma: 'Maṅgala', Ve: 'Śukra', Me: 'Budha', Mo: 'Candra' }
/** An almanac row inside the birth day: its title (view.ts IN_DAY_TITLE; R-K). */
const IN_DAY_TITLE = 'within the birth day: whether before or after the birth is unknown'
/**
 * A card shot's window: the tallest the hidden window keeps on this screen (it was held to 949 px). Where the card is
 * still taller than its pane (Tromsø's, under a taller header), the zoom that keeps the window's least width
 * (src/main/window.ts, minWidth 1280) at the CSS width asked gives 1440 × 1057 CSS px.
 */
const CARD_SHOT_H = 940
const MIN_WINDOW_W = 1280

/** Picks a segment of the showing Strength view's `Strength view` control (in the page). */
export function pickSegment(name) {
  const group = [...document.querySelectorAll('[role="radiogroup"][aria-label="Strength view"]')].find((g) => g.offsetParent !== null)
  const input = [...(group?.querySelectorAll('label') ?? [])].find((l) => l.textContent.trim() === name)?.querySelector('input')
  input?.click()
  return !!input
}

/**
 * Watches the active chart tab's panels from a press on (S16-A1, §9 deltas 72, 98): each change records the dialled
 * grahas the showing dial draws with a mark (a dot or a capsule), a label, a chevron and a superscript, as a new state
 * of `window.__syLand.runs`' last run (one run a press). The panels' host holds every view the tab has shown, so key 5
 * from the Overview, which mounts the Strength panel, is watched as the Gati pick inside it is; only a panel shown is
 * read (a view the tab keeps hidden draws its dial too). With `gati`, it then picks Gati in the showing Strength view, in
 * the same call so the press is not put off; the segment control stands on the view bar, outside the panels.
 */
function watchLanding(gati) {
  const land = (window.__syLand ??= { runs: [], obs: null })
  land.obs?.disconnect()
  const host = document.querySelector('.tab-host')
  const run = []
  land.runs.push(run)
  const of = (svg, sel) => [...new Set([...(svg?.querySelectorAll(sel) ?? [])].map((e) => e.getAttribute('data-graha')))].sort().join(',')
  const record = () => {
    const svg = [...(host?.querySelectorAll('.tab-panel .view-strength.sy-root [data-inst="suryantara"] svg.inst-svg') ?? [])].find((e) => e.getClientRects().length > 0) ?? null
    const x = { marks: of(svg, 'circle.sy-dot[data-graha], .sy-cap[data-graha]'), labels: of(svg, 'text[data-graha][data-part="abbr"]'), chevrons: of(svg, 'path.sy-chev[data-graha]'), sup: of(svg, 'text[data-graha][data-part="sup"]') }
    const last = run.at(-1)
    if (!last || Object.keys(x).some((k) => x[k] !== last[k])) run.push(x)
  }
  record()
  if (host) {
    land.obs = new MutationObserver(record)
    land.obs.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-graha', 'data-part', 'style'] })
  }
  if (!gati) return true
  const group = [...document.querySelectorAll('[role="radiogroup"][aria-label="Strength view"]')].find((g) => g.offsetParent !== null)
  const input = [...(group?.querySelectorAll('label') ?? [])].find((l) => l.textContent.trim() === 'Gati')?.querySelector('input')
  input?.click()
  return !!input
}

/** Settled, and every series landed: no `PendingSeries` in the card or the side panel (the motion table, the almanac). */
export async function settledFull(ctx) {
  await settled(ctx, ID)
  await ctx.page.waitForFunction((sels) => sels.every((c) => !document.querySelector(`${c} [data-pending]`)), [`${VIEW} ${CARD}`, SIDE], { timeout: 30_000 })
  await settled(ctx, ID)
}

/** The chart tab of a name (or the showing one), then its Strength view on Gati, settled. */
export async function toGati(ctx, name = null) {
  const page = ctx.page
  if (name) {
    await chartTab(ctx, name).click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  // the workspace tab itself (the harness's openTab('Strength') picks Ṣaḍbala, which would unmount the dial)
  await ctx.toWorkspace()
  await ctx.tab('Strength').click()
  const gati = page.getByRole('radiogroup', { name: 'Strength view' }).getByRole('radio', { name: 'Gati', exact: true })
  if (!(await gati.isChecked())) await page.evaluate(pickSegment, 'Gati')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settledFull(ctx)
}

/** The dial's mode by the card's `Dial instant` control (`Birth` or `Birth day`, `Transit`). */
async function toMode(ctx, label) {
  const group = ctx.page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"]`)
  const radio = group.getByRole('radio', { name: label, exact: true })
  if (!(await radio.isChecked())) await radio.check()
  await ctx.page.waitForTimeout(150)
  await settledFull(ctx)
}

/** Whether the dial shows Transit (its instant radiogroup). */
const inTransit = (ctx) => ctx.page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"]`).getByRole('radio', { name: 'Transit', exact: true }).isChecked()

/** Focus the dial's one Tab stop and press a key. */
async function key(ctx, k) {
  await ctx.page.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus()
  await ctx.page.keyboard.press(k)
  await settledFull(ctx)
}

/** The dial as drawn: each graha's spoken name, dot e, label parts, end ticks; the captions; counts. */
function dialFacts(s) {
  const svg = document.querySelector(s)
  if (!svg) return null
  const own = (t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
  const out = { hits: {}, roles: {}, dots: {}, labels: {}, sup: {}, words: {}, ticks: {}, caps: {}, capX: {}, capsules: {}, chevrons: {}, hub: [], focus: null }
  for (const h of svg.querySelectorAll('rect.inst-hit[data-hit]')) {
    // §9 delta 33: each target is a button, pressed where it is the focus graha
    out.roles[h.getAttribute('data-hit')] = `${h.getAttribute('role')} ${h.getAttribute('aria-pressed')}`
    out.hits[h.getAttribute('data-hit')] = h.getAttribute('aria-label')
    if (h.getAttribute('tabindex') === '0') out.focus = h.getAttribute('data-hit')
  }
  for (const d of svg.querySelectorAll('circle.sy-dot[data-graha]')) out.dots[d.getAttribute('data-graha')] = Number(d.getAttribute('data-e'))
  for (const t of svg.querySelectorAll('text[data-graha][data-part]')) {
    const p = t.getAttribute('data-graha')
    const part = t.getAttribute('data-part')
    if (part === 'abbr') out.labels[p] = own(t)
    else if (part === 'sup') out.sup[p] = own(t)
    else (out.words[p] ??= []).push(own(t))
  }
  for (const e of svg.querySelectorAll('path.sy-end[data-graha]')) (out.ticks[e.getAttribute('data-graha')] ??= []).push(Number(e.getAttribute('data-e')))
  for (const c of svg.querySelectorAll('.sy-cap[data-graha]')) out.capsules[c.getAttribute('data-graha')] = (out.capsules[c.getAttribute('data-graha')] ?? 0) + 1
  out.hub = [...svg.querySelectorAll('text.sy-hub')].map(own)
  for (const c of svg.querySelectorAll('path.sy-chev[data-graha]')) out.chevrons[c.getAttribute('data-graha')] = c.getAttribute('data-sense')
  for (const t of svg.querySelectorAll('text[data-cap]')) {
    out.caps[t.getAttribute('data-cap')] = own(t)
    out.capX[t.getAttribute('data-cap')] = Number(t.getAttribute('x'))
  }
  return out
}

/** The motion table and the side panel as drawn. */
function sideFacts([side, table]) {
  const root = document.querySelector(side)
  const tb = document.querySelector(table)
  if (!root || !tb) return null
  const box = (el) => {
    const b = el?.getBoundingClientRect()
    return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null
  }
  const shown = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none'
  const text = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, title')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  // the State cell's tags (§9 delta 49): over the day each tag with its words (`.sy-st`: `C until 18:24`), at a moment the
  // planet table's tags by their letters, joined ` · ` as the dial's superscripts are read
  const state = (td) => {
    if (!td) return ''
    const parts = [...td.querySelectorAll('.sy-st')]
    if (parts.length) return parts.map(text).join(' · ')
    const tags = [...td.querySelectorAll('.tag[data-tag] > [aria-hidden="true"]')]
    return tags.length ? tags.map((t) => t.textContent.trim()).join(' · ') : text(td)
  }
  const rows = {}
  for (const tr of tb.querySelectorAll('tbody tr[data-graha]')) {
    const cell = (k) => tr.querySelector(`td[data-col="${k}"]`)
    rows[tr.dataset.graha] = { fromSun: text(cell('fromSun')), motion: text(cell('motion')), state: state(cell('state')), orb: text(cell('orb')), cheshta: text(cell('cheshta')), motionShown: shown(cell('motion')) }
  }
  const head = [...tb.querySelectorAll('thead th')].filter(shown).map((th) => text(th))
  // a cell whose content runs past its box (into its neighbour: a fixed-layout cell never grows)
  const clipped = [...tb.querySelectorAll('th, td')].filter(shown).filter((c) => c.scrollWidth > c.clientWidth + 0.5).map((c) => `${text(c)} (${c.scrollWidth} > ${c.clientWidth})`)
  // an event's name set on more than one line (§9 delta 20): an inline box has a rect per line, and one per child box
  // on a line (the term's lang span), so a second line is a rect that starts below the first line's middle
  const lines2 = (e) => {
    const rs = [...e.getClientRects()]
    const top = Math.min(...rs.map((r) => r.top))
    return rs.some((r) => r.top > top + r.height / 2)
  }
  const wraps = [...root.querySelectorAll('.sy-alm-list .ph')].filter(lines2).map((e) => text(e))
  // a From Sun day range on more than one line (§9 delta 28): the middles of its shown boxes differ. The bounds are text
  // nodes, read by a range each; the arrow is centred on the text's line; the visually hidden ` to ` is skipped (its
  // words stand a line each in its 1 px box)
  const shownBoxes = (n, out = []) => {
    if (n.nodeType === Node.TEXT_NODE) {
      if (n.textContent.trim()) {
        const r = document.createRange()
        r.selectNodeContents(n)
        out.push(...r.getClientRects())
      }
    } else if (n.nodeType === Node.ELEMENT_NODE && !n.classList.contains('visually-hidden')) {
      if (n.localName === 'svg') out.push(n.getBoundingClientRect())
      else for (const c of n.childNodes) shownBoxes(c, out)
    }
    return out
  }
  const rngWraps = [...tb.querySelectorAll('td[data-col="fromSun"] .sy-rng')]
    .filter((e) => {
      const mids = [...e.childNodes].flatMap((c) => shownBoxes(c)).filter((q) => q.height > 4).map((q) => (q.top + q.bottom) / 2)
      return mids.length > 1 && Math.max(...mids) - Math.min(...mids) > 4
    })
    .map((e) => `${e.closest('tr')?.dataset.graha} ${text(e)}`)
  // a State flag (`C from 15:18`) on more than one line (§9 delta 59): the middles of its shown boxes differ
  const stWraps = [...tb.querySelectorAll('td[data-col="state"] .sy-st')]
    .filter((e) => {
      const mids = shownBoxes(e).filter((q) => q.height > 4).map((q) => (q.top + q.bottom) / 2)
      return mids.length > 1 && Math.max(...mids) - Math.min(...mids) > 4
    })
    .map((e) => `${e.closest('tr')?.dataset.graha} ${text(e)}`)
  // the almanac's words on the next line though they fit after the name (§9 delta 28)
  const tagsDown = [...root.querySelectorAll('.sy-alm-list li')]
    .filter((li) => {
      const ph = li.querySelector('.ph')
      const tags = li.querySelector('.sy-alm-tags')
      if (!ph || !tags) return false
      const room = li.querySelector('.what').getBoundingClientRect().width
      const fits = ph.getBoundingClientRect().width + 6 + tags.getBoundingClientRect().width <= room + 0.5
      return fits && Math.abs(tags.getBoundingClientRect().top - ph.getBoundingClientRect().top) > 2
    })
    .map((li) => text(li))
  const almRows = [...root.querySelectorAll('.sy-alm-list li')].map((li) => ({ kind: li.dataset.event, next: li.classList.contains('next'), inDay: li.classList.contains('in-day'), title: li.getAttribute('title') ?? '', text: text(li) }))
  const almHead = text(root.querySelector('.sy-h3'))
  // the headings' face, and the Graha buttons' colour against the ink and the accent (§9 delta 20)
  const probe = (v) => {
    const e = document.createElement('span')
    e.style.color = `var(${v})`
    root.appendChild(e)
    const c = getComputedStyle(e).color
    e.remove()
    return c
  }
  const ink = probe('--text-1')
  const accent = probe('--accent')
  const grahaInk = [...tb.querySelectorAll('tbody button.sy-g')].map((b) => ({ g: b.closest('tr')?.dataset.graha, ink: getComputedStyle(b).color === ink && getComputedStyle(b).color !== accent && getComputedStyle(b).textDecorationLine === 'none' }))
  const faces = [...root.querySelectorAll('.sy-h, .sy-h3')].map((h) => getComputedStyle(h).fontFamily.split(',')[0].replace(/["']/g, '').trim())
  return { rows, head, clipped, side: box(root), overflow: root.scrollWidth - root.clientWidth, almanac: [...root.querySelectorAll('.sy-alm-list li')].length, wraps, rngWraps, stWraps, tagsDown, almRows, almHead, grahaInk, faces }
}

/** The inspector's From Sun and Motion values as shown: the value's text and its Varies words (`.vy`). */
function inspectorFacts(sel) {
  const insp = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length > 0)
  const dd = (name) => [...(insp?.querySelectorAll('dt') ?? [])].find((d) => d.textContent.trim() === name)?.nextElementSibling ?? null
  const from = dd('From Sun')
  const motion = dd('Motion')
  return {
    name: insp?.querySelector('h2, .ins-name, header')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
    from: from?.querySelector('.num')?.textContent.trim() ?? null,
    fromVy: [...(from?.querySelectorAll('.vy') ?? [])].map((e) => e.textContent.replace(/, varies with birth time$/, '').trim()),
    computing: !!from?.querySelector('[data-day="computing"]'),
    motion: motion?.querySelector('.num')?.textContent.trim() ?? null,
    motionVy: [...(motion?.querySelectorAll('.vy') ?? [])].map((e) => e.textContent.replace(/, varies with birth time$/, '').trim()),
  }
}

/** The |e| range the inspector prints (low–high) from a table's two printed signed bounds: 0° where they lie on two sides of the Sun. */
function absOfPrinted(cell) {
  const b = (cell.match(/[+−]\d+°\d+′/g) ?? []).map((x) => {
    const m = /^([+−])(\d+)°(\d+)′$/.exec(x)
    return (m[1] === '−' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]))
  })
  if (b.length !== 2) return null
  const [m, n] = b.map(Math.abs).sort((p, q) => p - q)
  const across = Math.sign(b[0]) !== Math.sign(b[1])
  const [lo, hi] = !across ? [m, n] : m + n <= 180 * 60 ? [0, n] : [m, 180 * 60]
  const dm = (x) => `${Math.floor(x / 60)}°${String(x % 60).padStart(2, '0')}′`
  return `${dm(lo)}–${dm(hi)}`
}

/**
 * The Graha inspector's combustion hero (the dial's single-graha form, Inspector's SunDial) and its subline: whether the
 * hero is drawn, its name, and the distance and orb the subline prints (`2°46′ from the Sun · orb 14°`).
 */
function heroFacts(sel) {
  const insp = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length > 0)
  const sub = insp?.querySelector('.pos-sub[data-sub="sun"]')
  const t = sub?.textContent.replace(/\s+/g, ' ').trim() ?? ''
  const m = /^(\d+°\d+′) from the Sun · orb (\d+(?:\.\d+)?°)/.exec(t)
  return { hero: !!insp?.querySelector('.hero svg.orb[role="img"]'), label: insp?.querySelector('.hero svg.orb')?.getAttribute('aria-label') ?? '', sub: t, dist: m?.[1] ?? null, orb: m?.[2] ?? null }
}

/**
 * T-DIR (I2) for the dial: its turn on screen read from the drawn numerals about the dial's centre (never from the
 * direction the frame registers): `+30°` stands 30° clockwise of `0°` and `−30°` 30° anticlockwise where east runs
 * clockwise, the other way where it runs anticlockwise.
 */
async function dialTurn(ctx) {
  const f = (await registry(ctx, ID))?.frameDefs?.sun?.f ?? null
  const at = await ctx.page.evaluate((s) => {
    const svg = document.querySelector(s)
    const c = (v) => {
      const t = svg?.querySelector(`text.sy-num[data-e="${v}"]`)
      if (!t) return null
      const b = t.getBBox()
      return [b.x + b.width / 2, b.y + b.height / 2]
    }
    return { z: c(0), p: c(30), m: c(-30) }
  }, SVG)
  if (!f || !at.z || !at.p || !at.m) return { turn: null, why: 'the numerals or the centre unread', registered: f?.direction ?? null }
  const th = ([x, y]) => (Math.atan2(y - f.cy, x - f.cx) * 180) / Math.PI
  const w180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180
  const dp = w180(th(at.p) - th(at.z))
  const dm = w180(th(at.m) - th(at.z))
  const turn = Math.abs(dp - 30) < 1 && Math.abs(dm + 30) < 1 ? 'clockwise' : Math.abs(dp + 30) < 1 && Math.abs(dm - 30) < 1 ? 'anticlockwise' : null
  return { turn, why: `+30° at ${dp.toFixed(2)}°, −30° at ${dm.toFixed(2)}° from 0°`, registered: f.direction }
}

/** The card scrolled to the top of its pane: its box and its pane's (CSS px). */
function cardInPane(c) {
  c.scrollIntoView({ block: 'start' })
  let pane = c.parentElement
  while (pane && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY)) pane = pane.parentElement
  const r = c.getBoundingClientRect()
  const p = pane ? pane.getBoundingClientRect() : { top: 0, bottom: innerHeight }
  return { top: r.top, bottom: r.bottom, paneTop: p.top, paneBottom: p.bottom, h: innerHeight, whole: r.top >= p.top - 0.5 && r.bottom <= p.bottom + 0.5 }
}

/**
 * A card shot on a window as tall as this screen keeps (CARD_SHOT_H), the card at the top of its pane and checked whole
 * in it (its rule line and legend corner in the shot); then the window back. Where only a zoom below 100 % holds the
 * card, the shot is the window's: the element's clip does not follow the page's zoom.
 */
async function cardShot(ctx, name, w, h = 900) {
  const card = ctx.page.locator(`${VIEW} ${CARD}`)
  await ctx.setWindow(w, CARD_SHOT_H)
  await settledFull(ctx)
  let zoom = 1
  let fit = await card.evaluate(cardInPane)
  // a chart's warning banner (Tromsø's polar notes) is dismissed first, so the card is shot at 100 % where the banner
  // alone kept it from its pane (review green 2)
  const banner = ctx.page.locator('.wbanner')
  if (!fit.whole && (await banner.count())) {
    await banner.getByRole('button', { name: 'Dismiss', exact: true }).click()
    await banner.waitFor({ state: 'detached' })
    await settledFull(ctx)
    fit = await card.evaluate(cardInPane)
  }
  if (!fit.whole && w > MIN_WINDOW_W) {
    zoom = MIN_WINDOW_W / w
    await ctx.setWindow(MIN_WINDOW_W, CARD_SHOT_H, zoom)
    await settledFull(ctx)
    fit = await card.evaluate(cardInPane)
  }
  ctx.check(fit.whole, `${name}: the whole card is in its pane for the shot (card ${fit.top.toFixed(0)}–${fit.bottom.toFixed(0)}, pane ${fit.paneTop.toFixed(0)}–${fit.paneBottom.toFixed(0)}, page ${w} × ${fit.h} CSS px at ${Math.round(zoom * 100)} %)`)
  await ctx.shot(name, zoom === 1 ? card : 'window')
  await ctx.setWindow(w, h)
  await settledFull(ctx)
}

/**
 * The almanac's head row against its rows (§9 delta 48): its words, and each head's edge off its column's in a row (the
 * zone's and Event's left edges, From Sun's right edge), in CSS px.
 */
function almanacColumns(side) {
  const root = document.querySelector(side)
  const heads = [...(root?.querySelectorAll('.sy-alm-cols > span') ?? [])]
  const rows = [...(root?.querySelectorAll('.sy-alm-list li') ?? [])]
  const off = []
  for (const li of rows) {
    const cells = [li.querySelector('.when'), li.querySelector('.what'), li.querySelector('.e')]
    cells.forEach((c, i) => {
      const h = heads[i]?.getBoundingClientRect()
      const b = c?.getBoundingClientRect()
      if (!h || !b) return off.push(`${li.dataset.event} column ${i + 1} unread`)
      const d = i === 2 ? h.right - b.right : h.left - b.left
      if (Math.abs(d) > 0.5) off.push(`${li.dataset.event} column ${i + 1} ${d.toFixed(1)} px`)
    })
  }
  return { head: heads.map((h) => h.textContent.trim()).join(' · '), rows: rows.length, off }
}

/**
 * The baselines (viewport y) of the card's title and the side column's `Gati` heading: a zero-height inline box set last
 * in each. Not first: the card's title takes its host's strut through its first span's `::before` (instruments.css,
 * SCOPE C58), which a span set first would take instead, its baseline then the strut's line inside the probe.
 */
function headBaselines([card, side]) {
  return [`${card} .inst-t`, `${side} .sy-h`].map((sel) => {
    const el = document.querySelector(sel)
    if (!el) return NaN
    const probe = document.createElement('span')
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    el.append(probe)
    const y = probe.getBoundingClientRect().bottom
    probe.remove()
    return y
  })
}

const dial = (ctx) => ctx.page.evaluate(dialFacts, SVG)
const side = (ctx) => ctx.page.evaluate(sideFacts, [SIDE, TABLE])
const inspector = (ctx) => ctx.page.evaluate(inspectorFacts, INSPECTOR)

/** Focus a dialled graha by the dial's keys (Home, ↓ to it, Enter): the tab's focus, shown in the inspector, its From Sun landed. */
async function focusGraha(ctx, p) {
  await key(ctx, 'Home')
  for (let i = 0; i < DIALLED.indexOf(p); i++) await key(ctx, 'ArrowDown')
  await key(ctx, 'Enter')
  await ctx.page.waitForFunction(
    ([sel, word]) => {
      const insp = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length > 0)
      return !!insp && insp.textContent.includes(word) && !insp.querySelector('[data-day="computing"]')
    },
    [INSPECTOR, WORD_IAST[p]],
    { timeout: 15_000 },
  )
}

/** The engine's facts for a saved chart under the settings in force: each dialled graha's e, flags and SU1 cycle at birth. */
async function engine(ctx, name) {
  return ctx.page.evaluate(
    async ([n, ps]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({ input: file.input, settings })
      if (!r.ok) return null
      const c = r.value
      const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180
      const out = { e: {}, combust: {}, retro: {}, ticks: {}, window: c.unknownTime?.window ?? null }
      for (const p of ps) {
        out.e[p] = wrap180(c.bodies[p].lon - c.bodies.Su.lon)
        out.combust[p] = c.dignity.combustion[p].combust
        out.retro[p] = c.bodies[p].retrograde
        const cy = await api.synodicCycle({ input: c.input, settings: c.settings, body: p, jdUt: c.time.jdUt })
        if (!cy.ok) return null
        const ends = []
        for (const a of cy.value.arcs) {
          if (!a.clipStart) ends.push(a.e0)
          if (!a.clipEnd) ends.push(a.e1)
        }
        out.ticks[p] = ends
      }
      return out
    },
    [name, DIALLED],
  )
}

/**
 * Birth day's named exceptions (INSTRUMENTS-PORT §6.8): GO4 over the window (`From Sun`, the motion table's cells, the
 * companion the view switch reads) is issued first, at 150 + 50 ms, and each graha lands with the last of its SU1 calls,
 * the n-th at (n + 1) × 150 + 50 ms. The calls are issued at the window's start in R-R's order (Me, Ve, Sa, Ju, Ma,
 * Mo), then at its end, in the same order, for each graha whose cycle at the start ends inside the window (the engine's
 * cycles read here).
 */
async function dayExceptions(ctx, name) {
  const order = ['Me', 'Ve', 'Sa', 'Ju', 'Ma', 'Mo']
  const endsIn = await ctx.page.evaluate(
    async ([n, ps]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
      const w = r.ok ? r.value.unknownTime?.window : null
      if (!w) return null
      const out = {}
      for (const p of ps) {
        const cy = await api.synodicCycle({ input: r.value.input, settings: r.value.settings, body: p, jdUt: w.start })
        if (!cy.ok) return null
        out[p] = cy.value.end < w.end
      }
      return out
    },
    [name, order],
  )
  if (!endsIn) return null
  const out = { 'From Sun': 200 }
  let n = order.length
  order.forEach((p, i) => {
    const last = endsIn[p] ? ++n : i + 1
    out[WORD_IAST[p]] = (last + 1) * 150 + 50
  })
  return out
}

/**
 * The engine's e of each dialled graha at the birth day's two ends (SCOPE C162; IN-suryantara §9 delta 106): the saved
 * chart's window, then the chart computed at each end's instant as a UTC clock reading at the place (as the shipped
 * `transitInput` builds one), its instant held to the window's within 1 s.
 */
async function dayEndsOf(ctx, name) {
  return ctx.page.evaluate(
    async ([n, ps]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({ input: file.input, settings })
      const w = r.ok ? r.value.unknownTime?.window : null
      if (!w) return null
      const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180
      const at = async (jd) => {
        const d = new Date(Math.round((jd - 2440587.5) * 86400) * 1000)
        const dateTime = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() }
        const c = await api.computeChart({ input: { name: 'E2E window end', dateTime, place: file.input.place, timeMode: 'fixedOffset', fixedOffsetMinutes: 0, offsetChoice: null }, settings, opts: { sensitivity: false } })
        if (!c.ok || Math.abs(c.value.time.jdUt - jd) * 86400 > 1) return null
        return Object.fromEntries(ps.map((p) => [p, wrap180(c.value.bodies[p].lon - c.value.bodies.Su.lon)]))
      }
      const e0 = await at(w.start)
      const e1 = await at(w.end)
      return e0 && e1 ? { e0, e1 } : null
    },
    [name, DIALLED],
  )
}

/** A signed e as the motion table prints it, truncated to the minute (`+105°24′`, `−0°00′`; planetFacts `angleText`). */
function printedE(e) {
  const a = Math.abs(e)
  const deg = Math.trunc(a)
  const min = Math.trunc((a - deg) * 60)
  return `${e < 0 ? '−' : '+'}${deg}°${String(min).padStart(2, '0')}′`
}

/** A set of e values against another within 1e-6° (each one in the other), as a message or ''. */
function sameSet(got, want) {
  const near = (a, b) => Math.abs(((((a - b + 180) % 360) + 360) % 360) - 180) <= 1e-6
  const lost = want.filter((w) => !got.some((g) => near(g, w)))
  const extra = got.filter((g) => !want.some((w) => near(g, w)))
  return lost.length || extra.length ? `missing ${lost.map((x) => x.toFixed(4)).join(' ') || 'none'}, extra ${extra.map((x) => x.toFixed(4)).join(' ') || 'none'}` : ''
}

/**
 * The dial's From Sun and State facts as its spoken names and its labels state them, keyed `<P> from` and `<P> state`.
 * Over the birth day From Sun is the day's range as the table prints it (view.ts `rangeWords` and `rangeText`, §9 delta
 * 14): a path `<a> → <b>` in time order (`from … to …`), a span `<low>–<high>` (`between … and …`, which names the
 * bounds on the west side high first).
 */
function dialEq(s) {
  const svg = document.querySelector(s)
  const out = {}
  const own = (t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
  const A = '[0-9०-९]+°[0-9०-९]+′'
  const sign = (side) => (side === 'west' ? '−' : '+')
  for (const h of svg?.querySelectorAll('rect.inst-hit[data-hit]') ?? []) {
    const p = h.getAttribute('data-hit')
    const name = h.getAttribute('aria-label') ?? ''
    const m = new RegExp(`^\\S+ (${A}) (east|west) of the Sun`).exec(name)
    const day = new RegExp(`^\\S+ (from|between) (${A})(?: (east|west))? (?:to|and) (${A}) (east|west) of the Sun over the birth day`).exec(name)
    if (m) out[`${p} from`] = `${sign(m[2])}${m[1]}`
    else if (day) {
      const a = `${sign(day[3] ?? day[5])}${day[2]}`
      const b = `${sign(day[5])}${day[4]}`
      const westFirst = day[1] === 'between' && day[3] === undefined && day[5] === 'west'
      out[`${p} from`] = day[1] === 'from' ? `${a} → ${b}` : westFirst ? `${b}–${a}` : `${a}–${b}`
    } else out[`${p} from`] = 'unread'
    // a flag held at the moment (or all day) is a superscript; one that changes within the birth day is a words line
    // led by its letter (`C until 18:24`, `R: undetermined`; view.ts partDayWords), C before R as the table sets them
    const sup = [...svg.querySelectorAll(`text[data-graha="${p}"][data-part="sup"]`)].map(own).join('').split('')
    const part = [...svg.querySelectorAll(`text[data-graha="${p}"][data-part="words"]`)].map((t) => /^([CRअव])[: ]/.exec(own(t))?.[1]).filter(Boolean)
    const flags = [...sup, ...part].sort((a, b) => Number('Rव'.includes(a)) - Number('Rव'.includes(b)))
    out[`${p} state`] = flags.length ? flags.join(' · ') : '—'
  }
  return out
}

/** The planet table's C and R chips of the dialled grahas (their letters as drawn, C before R), keyed `<P> state` as the dial's. */
function ptableEq(t) {
  const out = {}
  const table = [...document.querySelectorAll(t)].find((e) => e.getClientRects().length > 0)
  for (const b of table?.querySelectorAll('tbody button.row-btn[data-graha]') ?? []) {
    const p = b.dataset.graha
    if (!['Sa', 'Ju', 'Ma', 'Ve', 'Me', 'Mo'].includes(p)) continue
    const tr = b.closest('tr')
    const code = (k) => tr.querySelector(`span.tag[data-tag="${k}"] > span[aria-hidden="true"]`)?.textContent.trim() ?? ''
    out[`${p} state`] = [code('C'), code('R')].filter(Boolean).join(' · ') || '—'
  }
  return out
}

/** The planet table's Motion / day of each row as shown (its words, never the hidden ones), keyed by graha. */
function ptableMotion(t) {
  const out = {}
  const table = [...document.querySelectorAll(t)].find((e) => e.getClientRects().length > 0)
  for (const b of table?.querySelectorAll('tbody button.row-btn[data-graha]') ?? []) {
    const c = b.closest('tr')?.querySelector('td.mot')
    if (!c) continue
    const clone = c.cloneNode(true)
    for (const h of clone.querySelectorAll('.visually-hidden')) h.remove()
    out[b.dataset.graha] = clone.textContent.replace(/\s+/g, ' ').trim()
  }
  return out
}

/**
 * T-EQ: the dial's From Sun and State = the motion table's, and its C and R = the Overview planet table's chips (read
 * on Overview, then back to Gati).
 */
async function threeWayEq(ctx, label) {
  const instr = `(${dialEq.toString()})(${JSON.stringify(SVG)})`
  await eqCompanion(ctx, `${label}: the dial = the motion table (From Sun, State)`, instr, `(${tableEq.toString()})(${JSON.stringify(TABLE)})`)
  const d = await ctx.page.evaluate(instr)
  await ctx.openTab('Overview')
  await ctx.page.locator(`${PTABLE} tbody tr`).first().waitFor()
  const pt = await ctx.page.evaluate(`(${ptableEq.toString()})(${JSON.stringify(PTABLE)})`)
  await toGati(ctx)
  const dState = Object.fromEntries(Object.entries(d).filter(([k]) => k.endsWith(' state')))
  await eqCompanion(ctx, `${label}: the dial's C and R = the planet table's chips`, `(${JSON.stringify(dState)})`, `(${JSON.stringify(pt)})`)
}

/**
 * T-EQ in state coverage (IK.md §16): the dial's From Sun and State = the motion table's in each mode and state; at a
 * known birth, the dial's C and R = the planet table's chips too (threeWayEq). In Transit and over the birth day the
 * planet table shows the birth chart's moment, which the dial does not, so it is not compared there.
 */
async function stateEq(ctx, mode, state) {
  const label = `T-EQ in ${mode} · ${state}`
  if (mode === 'Birth' && state !== 'unknown time') return threeWayEq(ctx, label)
  await eqCompanion(ctx, `${label}: the dial = the motion table (From Sun, State)`, `(${dialEq.toString()})(${JSON.stringify(SVG)})`, `(${tableEq.toString()})(${JSON.stringify(TABLE)})`)
}

/** Each leader drawn (`.inst-leader`), its length in the drawing's units (§9 delta 91). */
function leaderFacts(s) {
  return [...(document.querySelector(s)?.querySelectorAll('.inst-leader') ?? [])].map((e) => e.getTotalLength())
}

/** §9 delta 91: no leader on the page shorter than `LEADER_MIN`. */
async function leadersLong(ctx, where) {
  const ls = await ctx.page.evaluate(leaderFacts, SVG)
  const short = ls.filter((l) => l < LEADER_MIN - 1e-3)
  ctx.check(short.length === 0, `§9 delta 91, ${where}: no leader shorter than ${LEADER_MIN} px (${ls.length ? ls.map((l) => l.toFixed(1)).join(', ') : 'none drawn'})`)
}

/** §9 delta 92: the side panel ends where the card ends, and its own content stays inside it (a long almanac scrolls within). */
async function sideMeetsCard(ctx, where) {
  const s = await ctx.page.evaluate(
    ([c, sd]) => {
      const card = document.querySelector(c)?.getBoundingClientRect()
      const side = document.querySelector(sd)
      const r = side?.getBoundingClientRect()
      const rows = side?.querySelector('.sy-alm-scroll')
      return card && r ? { card: card.bottom, side: r.bottom, h: r.height, over: side.scrollHeight - side.clientHeight, alm: rows ? rows.scrollHeight - rows.clientHeight : null } : null
    },
    [`${VIEW} ${CARD}`, SIDE],
  )
  ctx.check(
    !!s && Math.abs(s.side - s.card) <= 0.5 && s.over <= 0,
    `§9 delta 92, ${where}: the side panel (${s?.h} px tall) ends at ${s?.side} px, the card at ${s?.card}; ${s?.over} px of the panel past its box; the almanac ${s?.alm > 0 ? `scrolls ${s.alm} px under its head row` : 'holds its rows'}`,
  )
}

/**
 * §9 delta 103: the almanac where its rows overflow. No chart the step loads overflows it, so the side panel is given a
 * shorter card height (`--sy-card-h` on the panel alone, the dial untouched): the almanac's rows 100 px tall. Read
 * before and after the rows scroll to their end: the app's 6 px gutter; nothing sideways (overflow-x hidden, the box
 * never scrolled sideways, what it hides sideways no wider than the bar over the right bleed, and every cell's right
 * edge inside the box's client area); the head row where it stood; `From Sun`'s right edge (its head and every row's e)
 * on the motion table's Ceṣṭā column's (its content box).
 */
async function almanacScrolls(ctx, where) {
  const page = ctx.page
  const read = () =>
    page.evaluate(([sd, t]) => {
      const side = document.querySelector(sd)
      const box = side?.querySelector('.sy-alm-scroll')
      const head = side?.querySelector('.sy-alm-cols')
      const th = document.querySelector(`${t} thead th:nth-child(6)`)
      if (!box || !head || !th) return null
      const thr = th.getBoundingClientRect().right - parseFloat(getComputedStyle(th).paddingRight)
      const es = [...side.querySelectorAll('.sy-alm-cols .e, .sy-alm-list li .e')].map((e) => e.getBoundingClientRect().right)
      const cells = [...side.querySelectorAll('.sy-alm-cols > *, .sy-alm-list li > *')].map((e) => e.getBoundingClientRect().right)
      const r = box.getBoundingClientRect()
      return {
        over: box.scrollHeight - box.clientHeight,
        gutter: box.offsetWidth - box.clientWidth,
        sideways: box.scrollWidth - box.clientWidth,
        left: box.scrollLeft,
        inside: r.left + box.clientLeft + box.clientWidth - Math.max(...cells),
        overflowX: getComputedStyle(box).overflowX,
        top: box.scrollTop,
        headTop: head.getBoundingClientRect().top - box.getBoundingClientRect().top,
        eOff: Math.max(...es.map((x) => Math.abs(x - thr))),
        es: es.length,
      }
    }, [SIDE, TABLE])
  const gridTop = await page.evaluate((sd) => {
    const side = document.querySelector(sd)
    const box = side?.querySelector('.sy-alm-scroll')
    return side && box ? box.getBoundingClientRect().top - side.getBoundingClientRect().top : null
  }, SIDE)
  const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const plain = await read()
  await page.evaluate(([sd, h]) => document.querySelector(sd)?.style.setProperty('--sy-card-h', `${h}px`), [SIDE, Math.round((gridTop ?? 0) + 100 + 12)])
  await frames()
  const at0 = await read()
  await page.evaluate((sd) => {
    const box = document.querySelector(`${sd} .sy-alm-scroll`)
    if (box) box.scrollTop = box.scrollHeight
  }, SIDE)
  await frames()
  const at1 = await read()
  await page.evaluate((sd) => document.querySelector(sd)?.style.removeProperty('--sy-card-h'), SIDE)
  await frames()
  const back = await read()
  const ok = (x) => !!x && x.eOff <= 0.5 && x.overflowX === 'hidden' && x.left === 0 && x.sideways <= x.gutter && x.inside >= 0
  const hid = (x) => `${x?.sideways} px hidden, scrolled ${x?.left} px, the cells ${x?.inside.toFixed(2)} px inside`
  ctx.check(
    ok(plain) && ok(at0) && ok(at1) && ok(back) && at0.over > 0 && at0.gutter === 6 && at1.top > 0 && Math.abs(at1.headTop - at0.headTop) <= 0.5 && plain.over <= 0 && back.over <= 0,
    `§9 delta 103, ${where}: the almanac's rows 100 px tall overflow by ${at0?.over} px in a ${at0?.gutter} px gutter (6); sideways (overflow-x ${at0?.overflowX}; at most the bar's width, none, inside) ${hid(plain)} as drawn, ${hid(at0)} and ${hid(at1)} under the bar, ${hid(back)} once the panel is back; scrolled ${at1?.top} px, the head row stands ${at0?.headTop} then ${at1?.headTop} px down the box; From Sun's right edge (${at0?.es} cells) off the Ceṣṭā column's by ${plain?.eOff.toFixed(2)} px as drawn, ${at0?.eOff.toFixed(2)} and ${at1?.eOff.toFixed(2)} px under the bar, ${back?.eOff.toFixed(2)} px once the panel is back (${back?.over} px over)`,
  )
}

/** The motion table's seven Ceṣṭā cells as shown and their titles, keyed by graha (§9 delta 96). */
function cheshtaCells(t) {
  const cells = {}
  const titles = {}
  for (const tr of document.querySelector(t)?.querySelectorAll('tbody tr[data-graha]') ?? []) {
    const p = tr.dataset.graha
    if (!['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].includes(p)) continue
    const td = tr.querySelector('td[data-col="cheshta"]')
    const c = td.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden')) h.remove()
    cells[p] = c.textContent.replace(/\s+/g, ' ').trim()
    titles[p] = td.querySelector('[title]')?.getAttribute('title') ?? null
  }
  return { cells, titles }
}

/** The Ṣaḍbala Components table's `Ceṣṭā bala` row, keyed by graha in its columns' order (Su Mo Ma Me Ju Ve Sa). */
function componentsCheshta() {
  const t = [...document.querySelectorAll('table.st-ct')].find((e) => e.getClientRects().length > 0)
  const tr = [...(t?.querySelectorAll('tbody tr') ?? [])].find((r) => r.querySelector('th')?.textContent.trim() === 'Ceṣṭā bala')
  const ids = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
  return Object.fromEntries([...(tr?.querySelectorAll('td') ?? [])].map((td, i) => [ids[i], td.textContent.replace(/\s+/g, ' ').trim()]))
}

/**
 * §9 delta 96: the Gati table's seven Ceṣṭā cells = the Ṣaḍbala Components' `Ceṣṭā bala` row (T-EQ; both the engine's
 * shadbala, two decimals cut), and the Sun's and the Moon's cells alone titled with the bookkeeping in force.
 */
async function cheshtaEq(ctx, where) {
  const gati = await ctx.page.evaluate(cheshtaCells, TABLE)
  await ctx.page.evaluate(pickSegment, 'Ṣaḍbala')
  await ctx.page.locator('.tab-panel:not([style*="none"]) .view-strength table.st-ct tbody tr').first().waitFor()
  const comp = await ctx.page.evaluate(componentsCheshta)
  await toGati(ctx)
  const seven = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
  const off = seven.filter((p) => !comp[p] || gati.cells[p] !== comp[p])
  ctx.check(off.length === 0, `§9 delta 96, T-EQ ${where}: the Gati table's seven Ceṣṭā cells = the Ṣaḍbala Components' Ceṣṭā bala row (${off.map((p) => `${p} ${gati.cells[p]} ≠ ${comp[p]}`).join('; ') || seven.map((p) => `${p} ${comp[p]}`).join(', ')})`)
  const titled = seven.filter((p) => gati.titles[p] !== null)
  ctx.check(
    gati.titles.Su === CESHTA_TITLE.Su && gati.titles.Mo === CESHTA_TITLE.Mo && titled.join() === 'Su,Mo',
    `§9 delta 96 ${where}: the Sun's Ceṣṭā cell titled “${gati.titles.Su}”, the Moon's “${gati.titles.Mo}”; the titled cells ${titled.join(', ') || 'none'} (the Sun's and the Moon's alone)`,
  )
}

/** A table's C and R State tags, `<graha> <tag>: <title>` (§9 delta 87). */
function tagTitles(t) {
  const table = [...document.querySelectorAll(t)].find((e) => e.getClientRects().length > 0)
  return [...(table?.querySelectorAll('tbody tr') ?? [])].flatMap((tr) => {
    const p = tr.dataset.graha ?? tr.querySelector('button.row-btn[data-graha]')?.dataset.graha ?? '?'
    return [...tr.querySelectorAll('span.tag[data-tag="C"], span.tag[data-tag="R"]')].map((x) => `${p} ${x.dataset.tag}: ${x.getAttribute('title') ?? ''}`)
  })
}

/**
 * §9 delta 104 (SCOPE C46): no spec id in a visible string. No text, title or accessible name in the card or the side
 * panel carries `§`.
 */
async function noSpecId(ctx, where) {
  const found = await ctx.page.evaluate((sels) => {
    const out = []
    for (const sel of sels)
      for (const root of document.querySelectorAll(sel))
        for (const e of [root, ...root.querySelectorAll('*')]) {
          for (const a of ['title', 'aria-label', 'aria-description', 'aria-roledescription']) if (e.getAttribute(a)?.includes('§')) out.push(`${a} “${e.getAttribute(a)}”`)
          for (const n of e.childNodes) if (n.nodeType === Node.TEXT_NODE && n.textContent.includes('§')) out.push(`text “${n.textContent.trim()}”`)
        }
    return out
  }, [`${VIEW} ${CARD}`, SIDE])
  ctx.check(found.length === 0, `§9 delta 104 (SCOPE C46) ${where}: no text, title or accessible name in the card or the side panel carries a spec id (${found.join('; ') || 'none'})`)
}

/**
 * §9 delta 104: the rule line's source, in words. The whole rule as a screen reader hears it (the `what` box's hidden
 * text, `ruleSaid`), and as drawn, or, where the fit ladder leaves words out, the `what` box's title, which then begins
 * with the whole rule.
 */
async function ruleSource(ctx, where, source) {
  const r = await ctx.page.evaluate((card) => {
    const what = document.querySelector(`${card} .inst-rule .inst-rl-what`)
    const words = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
    return { heard: words(what?.querySelector(':scope > .sr-text')), drawn: words(what?.querySelector(':scope > [aria-hidden="true"]')), title: (what?.getAttribute('title') ?? '').replace(/\s+/g, ' ') }
  }, `${VIEW} ${CARD}`)
  const rule = `Rule · Elongation from the Sun · ${source}`
  const shown = r.drawn === rule || r.title === rule || r.title.startsWith(`${rule}; tags: `)
  ctx.check(r.heard === rule && shown, `§9 delta 104 ${where}: the rule is heard “${r.heard}” and ${r.drawn === rule ? 'drawn whole' : `drawn “${r.drawn}”, titled “${r.title}”`} (“${rule}”)`)
}

/** §9 delta 104: the Orb and Ceṣṭā column heads' titles, in words (view.ts `ORB_HEAD`, `CESHTA_HEAD`). */
async function headTitles(ctx, where) {
  const t = await ctx.page.evaluate(
    (table) => Object.fromEntries([...(document.querySelector(table)?.querySelectorAll('thead th') ?? [])].map((th) => [th.textContent.trim(), th.getAttribute('title')])),
    TABLE,
  )
  const ORB = 'The combustion orb in force, from the settings. The defaults are the Sūrya Siddhānta’s (9.6–9.8, 10.1) and R. Santhanam’s notes to BPHS 7.28–29.'
  const CESHTA = 'Ceṣṭā bala, virūpas (BPHS 27.18, 21–25)'
  ctx.check(t.Orb === ORB && t['Ceṣṭā'] === CESHTA, `§9 delta 104 ${where}: the Orb head is titled “${t.Orb}”, the Ceṣṭā head “${t['Ceṣṭā']}”`)
}

/** The State column head's title (§9 deltas 100 and 105). */
const stateHead = (ctx) => ctx.page.evaluate((t) => [...(document.querySelector(t)?.querySelectorAll('thead th') ?? [])].find((th) => th.textContent.trim() === 'State')?.getAttribute('title') ?? null, TABLE)

/**
 * The second chart T-STATE covers (IK.md §16, ruling I7): test/fixtures/instrument-states.json `secondChart`'s input,
 * saved under a name of its own and opened afresh on the Overview through the app's open hook (the palette's list does
 * not hold a chart saved through the API), so the active tab's chart is at the fixture's instant and place. A tab
 * already open is shown again.
 */
async function secondChartTab(ctx) {
  if (await chartTab(ctx, SECOND).count()) {
    await chartTab(ctx, SECOND).click()
    await ctx.page.locator('.chart-header .chart-name', { hasText: SECOND }).waitFor()
    return
  }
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
  ctx.check(err === null, `the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  await freshTab(ctx, SECOND, { section: 'overview' })
}

/** The label language in force, by the Overview view bar's control ('hi' for देवनागरी), to put back after. */
async function labelMode(ctx) {
  await ctx.openTab('Overview')
  const t = await ctx.page.getByRole('radiogroup', { name: 'Label language' }).locator('label.on').textContent()
  return t.trim() === 'देवनागरी' ? 'hi' : t.trim()
}

/** Settings → Combustion measure (calc.core.combustion.measure), then back to the workspace. */
async function setMeasure(ctx, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('Combustion measure')
  const row = page.locator('.view-settings .st-results .st-row[data-key="calc.core.combustion.measure"]')
  await row.waitFor()
  await row.locator('select').selectOption(value)
  // the stored setting, not a fixed wait: the dial reads the settings the store holds (the write raced a 200 ms wait)
  await page.waitForFunction(async (v) => (await window.jyotish.getSettings()).value?.calc?.core?.combustion?.measure === v, value, { timeout: 5000 })
  await find.fill('')
  await ctx.toWorkspace()
}

/**
 * The card's rule line reads the measure in force (`orb kālāṃśa`, `orb longitude`): the dial has re-read the settings.
 * The stored setting alone does not say the view has re-rendered under it (review 1 of wave 3: a read raced it). The tag
 * is a chip on the line, or, where the kit's fit ladder moves the tags (Tromsø's `kālāṃśa fell back` makes the line too
 * long), one of the moved tags in the rule's title: `…; tags: <words> (<its title>); …` (kit/rule movedTagsText).
 */
async function measureShown(ctx, word) {
  await ctx.page.waitForFunction(
    ([card, w]) => {
      const c = document.querySelector(card)
      const tag = `orb ${w}`
      const words = (e) => e.textContent.replace(/\s+/g, ' ').trim()
      if ([...(c?.querySelectorAll('.inst-rule .inst-tag') ?? [])].some((e) => words(e) === tag)) return true
      const whole = (c?.querySelector('.inst-rule .inst-rl-what')?.getAttribute('title') ?? '').replace(/\s+/g, ' ')
      const at = whole.indexOf('; tags: ')
      if (at < 0) return false
      const moved = `; ${whole.slice(at + '; tags: '.length)}`
      return [`; ${tag} (`, `; ${tag};`].some((s) => moved.includes(s)) || moved.endsWith(`; ${tag}`)
    },
    [`${VIEW} ${CARD}`, word],
    { timeout: 15_000 },
  )
}

/** The grahas whose combustion the engine holds open over a chart's birth day (`indeterminate`'s `dignity.combustion.<P>`). */
async function openCombust(ctx, name) {
  return ctx.page.evaluate(
    async ([n, ps]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
      return r.ok ? ps.filter((p) => (r.value.indeterminate ?? []).includes(`dignity.combustion.${p}`)) : null
    },
    [name, DIALLED],
  )
}

/** The side column's width (CSS px) and whether the workspace scrolls (§9 delta 78). */
const sideWidth = (ctx) =>
  ctx.page.evaluate((sd) => {
    const ws = [...document.querySelectorAll('.workspace')].find((e) => e.getClientRects().length > 0)
    return { w: document.querySelector(sd)?.getBoundingClientRect().width ?? 0, scrolls: !!ws && ws.scrollHeight > ws.clientHeight }
  }, SIDE)
const SIDE_W = { 1440: 445, 1280: 365 }

/** The time bar's text and whether it carries the view instant's chip (I5: `at … · Now`). */
const timeBar = (ctx) =>
  ctx.page.evaluate(() => {
    const bar = [...document.querySelectorAll('section.timebar')].find((e) => e.getClientRects().length > 0)
    return { text: bar?.textContent.replace(/\s+/g, ' ').trim() ?? '', chip: !!bar?.querySelector('.inst-instant') }
  })

/** The motion table's empty cells of a column: the seen dash, the heard word and the reason in the title. */
function emptyCells([t, col]) {
  const out = {}
  for (const tr of document.querySelector(t)?.querySelectorAll('tbody tr[data-graha]') ?? []) {
    const c = tr.querySelector(`td[data-col="${col}"]`)
    const seen = c?.querySelector('[aria-hidden="true"]')?.textContent ?? ''
    out[tr.dataset.graha] = { seen, heard: c?.querySelector('.visually-hidden')?.textContent ?? '', why: c?.querySelector('[title]')?.getAttribute('title') ?? '' }
  }
  return out
}

/** The motion table's From Sun and State of the dialled grahas, keyed alike. */
function tableEq(t) {
  const out = {}
  const text = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, title')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  // the State cell's tags by their letters, joined as the dial's superscripts are read (§9 delta 49), or its `—`
  const state = (td) => {
    const tags = [...td.querySelectorAll('.tag[data-tag] > [aria-hidden="true"]')]
    return tags.length ? tags.map((x) => x.textContent.trim()).join(' · ') : text(td)
  }
  for (const tr of document.querySelector(t)?.querySelectorAll('tbody tr[data-graha]') ?? []) {
    const p = tr.dataset.graha
    if (!['Sa', 'Ju', 'Ma', 'Ve', 'Me', 'Mo'].includes(p)) continue
    const td = tr.querySelector('td[data-col="fromSun"]')
    const rng = td.querySelector('.sy-rng')
    const from = text(td)
    // over the birth day the day's range (§9 delta 14): a path in time order, a span low to high
    const xs = rng ? (from.match(/[+−][0-9०-९]+°[0-9०-९]+′/g) ?? []) : []
    out[`${p} from`] = !rng ? (/^[+−]/.test(from) ? from : `+${from}`) : xs.length !== 2 ? `unread ${from}` : rng.dataset.range === 'path' ? `${xs[0]} → ${xs[1]}` : `${xs[0]}–${xs[1]}`
    out[`${p} state`] = state(tr.querySelector('td[data-col="state"]'))
  }
  return out
}

export async function run(ctx) {
  const page = ctx.page
  const startedOn = await startTab(ctx)
  // The step reads IAST names (the app's default, which a full run's shell step leaves); a partial run's overview step
  // leaves English, so the step sets its own precondition (detail-QA r3, IQF4 K3).
  await ctx.setMode('IAST')

  await ctx.step('Sūryāntara Dial: T-TRAD (Strength opens on Ṣaḍbala, Gati the third segment), the motion table beside the dial, shots', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    // a new chart tab's Strength view opens on Ṣaḍbala (the workspace tab clicked, no segment picked)
    await ctx.toWorkspace()
    await ctx.tab('Strength').click()
    const seg = page.getByRole('radiogroup', { name: 'Strength view' })
    await seg.waitFor()
    const names = await seg.getByRole('radio').evaluateAll((rs) => rs.map((r) => r.closest('label')?.textContent?.trim() ?? ''))
    const on = await seg.getByRole('radio', { name: 'Ṣaḍbala', exact: true }).isChecked()
    ctx.check(names.join(' · ') === 'Ṣaḍbala · Aṣṭakavarga · Gati' && on, `T-TRAD: Strength opens on Ṣaḍbala (${on}); its segments ${names.join(' · ')}`)
    await toGati(ctx)
    const birth = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"]`).getByRole('radio', { name: 'Birth', exact: true }).isChecked()
    ctx.check(birth, 'the dial opens on Birth')
    let motion1440 = {}
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toGati(ctx)
      const card = await page.locator(`${VIEW} ${CARD}`).boundingBox()
      const s = await side(ctx)
      console.log(`S16 layout ${w}: ${JSON.stringify({ card, side: s?.side, head: s?.head, overflow: s?.overflow })}`)
      const wantCard = w === 1440 ? 634 : 554
      ctx.check(!!card && Math.abs(card.width - wantCard) <= 1 && !!s && s.side.x >= card.x + card.width && s.overflow <= 0, `${w}: the dial's card ${card?.width} px (${wantCard}) beside the motion table (${s?.side?.w} px at x ${s?.side?.x}), no overflow (${s?.overflow})`)
      const wantHead = w === 1440 ? 'Graha From Sun Motion / day State Orb Ceṣṭā' : 'Graha From Sun State Orb Ceṣṭā'
      ctx.check(s?.head.join(' ') === wantHead && Object.keys(s.rows).length === 9 && s.almanac > 0, `${w}: the motion table's columns ${s?.head.join(' · ')} (Motion / day dropped at 1280), 9 rows (${Object.keys(s?.rows ?? {}).length}), the cycle almanac (${s?.almanac} events)`)
      ctx.check(!!s && s.clipped.length === 0, `${w}: every motion table cell holds its content (${s?.clipped.join('; ') || 'none past its box'})`)
      ctx.check(!!s && s.wraps.length === 0, `${w}: no event's name in the almanac wraps (${s?.wraps.join('; ') || 'each on one line'})`)
      ctx.check(!!s && s.tagsDown.length === 0, `${w}: the almanac's words follow the event's name where they fit (${s?.tagsDown.join('; ') || 'none pushed down'})`)
      ctx.check(!!s && s.faces.length === 2 && s.faces.every((x) => x === 'Inter') && s.grahaInk.length === 9 && s.grahaInk.every((x) => x.ink), `${w}: the headings in the UI face (${s?.faces.join(', ')}); the Graha cells in ink, not the accent and not underlined (${s?.grahaInk.filter((x) => !x.ink).map((x) => x.g).join(' ') || 'all nine'})`)
      // §9 delta 48: the Gati heading's baseline is the card title's
      const [titleY, headY] = await page.evaluate(headBaselines, [`${VIEW} ${CARD}`, SIDE])
      ctx.check(Math.abs(titleY - headY) <= 1, `${w}: the Gati heading stands on the card title's baseline (${headY.toFixed(1)} against ${titleY.toFixed(1)}, within 1 px)`)
      if (w === 1440) motion1440 = s?.rows ?? {}
      else {
        // Motion / day is dropped at 1280 and stated in the inspector: the focused graha's Motion = the 1440 table's
        const off = []
        for (const p of ['Me', 'Ju']) {
          await focusGraha(ctx, p)
          if (p === 'Me') {
            // §9 delta 77: the focus graha's connectors take its lanes' accent; another's keep the line ink
            const fi = await page.evaluate((sv) => {
              const svg = document.querySelector(sv)
              const st = (sel) => {
                const e = svg?.querySelector(sel)
                return e ? getComputedStyle(e).stroke : null
              }
              return { conn: st('.sy-conn.sy-focus-conn[data-graha="Me"]'), trk: st('.sy-trk.sy-focus-trk[data-track="Me"]'), other: st('.sy-conn[data-graha="Ve"]') }
            }, SVG)
            ctx.check(!!fi.conn && fi.conn === fi.trk && !!fi.other && fi.other !== fi.conn, `1280, Budha focused: its connectors take its lanes' accent (${fi.conn}; lanes ${fi.trk}), Śukra's keep the line ink (${fi.other})`)
            await cardShot(ctx, 'suryantara-1280-focus-me-card', 1280)
          }
          const i = await inspector(ctx)
          if (i.motion !== motion1440[p]?.motion) off.push(`${p} ${i.motion} ≠ ${motion1440[p]?.motion}`)
        }
        ctx.check(off.length === 0 && !!motion1440.Me?.motion, `1280: the inspector states each focused graha's Motion as the 1440 table's Motion / day (${off.join('; ') || `Me ${motion1440.Me?.motion}, Ju ${motion1440.Ju?.motion}`})`)
        await page.keyboard.press('Escape')
      }
      for (const t of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(t)
        await settled(ctx, ID)
        await ctx.shot(`suryantara-${w}-${t.replace('parchment-', '')}`)
        await cardShot(ctx, `suryantara-${w}-${t.replace('parchment-', '')}-card`, w)
      }
      await ctx.setTheme('parchment-light')
    }
    await ctx.setWindow(1440, 900)
    await toGati(ctx)
  })

  await ctx.step('Sūryāntara Dial: T-ANG and T-COUNT against the engine, T-EQ with the motion table, the spoken line', async () => {
    const eng = await engine(ctx, REF)
    ctx.check(!!eng, 'the engine’s chart and its six SU1 cycles for the reference chart')
    if (!eng) return
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toGati(ctx)
      await checkFrames(ctx, ID, { sun: { values: Object.fromEntries(DIALLED.map((p) => [`dot-${p}`, ((eng.e[p] % 360) + 360) % 360])), tol: 0.01 } })
      const d = await dial(ctx)
      const off = DIALLED.map((p) => {
        const m = sameSet(d.ticks[p] ?? [], [...new Set(eng.ticks[p])])
        return m ? `${p}: ${m}` : ''
      }).filter(Boolean)
      ctx.check(off.length === 0, `${w}: each graha's end ticks stand at its SU1 arcs' event ends, none at a clipped end (${off.join('; ') || DIALLED.map((p) => `${p} ${(d.ticks[p] ?? []).length}`).join(', ')})`)
      const dots = await countMarks(ctx, ID, 'dots', 'circle.sy-dot')
      const labels = await countMarks(ctx, ID, 'labels', 'text[data-part="abbr"]')
      const chev = await countMarks(ctx, ID, 'chevrons', 'path.sy-chev')
      // §9 delta 10: the birth as entered (04:52:00 IST), not its UT1 JD (0.2 s earlier, read as 04:51)
      const headMode = (await page.locator(`${SIDE} .sy-h-mode`).textContent())?.trim()
      ctx.check(d.caps['cap-mode'] === 'Birth · 1987-08-23 04:52' && headMode === d.caps['cap-mode'], `${w}: the mode line names the birth as entered (“${d.caps['cap-mode']}”), and the Gati heading states it (“${headMode}”, §9 delta 48)`)
      // §9 delta 41: the zone in its own caption above the mode line, and in the almanac's head
      const almZone = await page.locator(`${SIDE} .sy-alm-zone`).textContent()
      ctx.check(d.caps['cap-zone'] === 'Times IST' && almZone?.trim() === 'Times IST', `${w}: the dial and the almanac name the zone of their times (“${d.caps['cap-zone']}”, “${almZone?.trim()}”)`)
      // §9 delta 48: the almanac's head row stands on the rows' columns (the zone over the dates, Event, From Sun at the right)
      const ac = await page.evaluate(almanacColumns, SIDE)
      ctx.check(ac.head === 'Times IST · Event · From Sun' && ac.rows > 0 && ac.off.length === 0, `${w}: the almanac's head row reads “${ac.head}” over its ${ac.rows} rows' columns (${ac.off.join('; ') || 'each head at its column’s edge within 0.5 px'})`)
      ctx.check(DIALLED.every((p) => d.roles[p] === 'button false'), `${w}: every hit target is an unpressed button with no graha focused (${DIALLED.map((p) => `${p} ${d.roles[p]}`).join(', ')})`)
      const [name, role] = [await page.locator(SVG).getAttribute('aria-label'), await page.locator(SVG).getAttribute('aria-roledescription')]
      ctx.check(role === 'elongation dial' && name === 'Sūryāntara dial: each graha at its elongation from the Sun, at birth', `${w}: the drawing's accessible name “${name}” and role description “${role}” (T1-10 Accessibility)`)
      ctx.check([dots, labels, chev].every((c) => c.registered === 6 && c.drawn === 6), `${w}: T-COUNT one dot, label and chevron per dialled graha (dots ${dots.registered}/${dots.drawn}, labels ${labels.registered}/${labels.drawn}, chevrons ${chev.registered}/${chev.drawn})`)
      // §9 delta 21: the legend's keys are one block (asta and vakra start at one x)
      ctx.check(d.caps['cap-leg-0'] === 'asta (C)' && d.caps['cap-leg-1'] === 'vakra (R)' && Math.abs(d.capX['cap-leg-0'] - d.capX['cap-leg-1']) < 0.01, `${w}: the legend's keys start at one x (asta ${d.capX['cap-leg-0']?.toFixed(1)}, vakra ${d.capX['cap-leg-1']?.toFixed(1)})`)
      const sup = DIALLED.filter((p) => (d.sup[p] ?? '') !== `${eng.combust[p] ? 'C' : ''}${eng.retro[p] ? 'R' : ''}`)
      ctx.check(sup.length === 0, `${w}: each label's C / R superscripts are the engine's flags (${DIALLED.map((p) => `${p} ${d.sup[p] ?? '—'}`).join(', ')})`)
      const e = await registry(ctx, ID)
      ctx.check(e.nodes > 0 && e.nodes <= 600, `${ID}: the drawing at ${w} has ${e.nodes} nodes (≤ 600, INSTRUMENTS-PORT §6.8)`)
      // S16-A1 (ruling C22): at the reference birth no label on another track and no leader along its own, as the
      // mounted scene counts them (§9 delta 72: the six laid out once, whatever order their calls landed in)
      const c = e.counts ?? {}
      ctx.check(c.labels === 6 && (c.labelsOnTracks ?? 0) === 0 && (c.leadersAlongOwn ?? 0) === 0, `S16-A1 at ${w}: the reference birth's scene counts ${c.labels} labels, ${c.labelsOnTracks ?? 0} on another track, ${c.leadersAlongOwn ?? 0} leaders along their own (none of the last tiers)`)
      await leadersLong(ctx, `the reference birth at ${w}`)
      await sideMeetsCard(ctx, `the reference birth at ${w}`)
      await almanacScrolls(ctx, `the reference birth at ${w}`)
      const sw = await sideWidth(ctx)
      ctx.check(Math.abs(sw.w - SIDE_W[w]) < 0.01, `§9 delta 78 at ${w}: the side column is ${sw.w} px (${SIDE_W[w]}), the workspace ${sw.scrolls ? 'scrolling' : 'not scrolling'}`)
    }
    await ctx.setWindow(1440, 900)
    await toGati(ctx)
    await threeWayEq(ctx, 'T-EQ')
    await cheshtaEq(ctx, 'at the reference birth')
    await noSpecId(ctx, 'at the reference birth')
    await ruleSource(ctx, 'at the reference birth under longitude, the default orbs', 'Sūrya Siddhānta 9.6–9.8, 10.1; BPHS 7.28–29 (Santhanam)')
    await headTitles(ctx, 'at the reference birth')
    // §9 delta 100: the mean nodes' State cells state the hidden R, never `neither combust nor retrograde`
    const nodeTitles = await page.evaluate((t) => Object.fromEntries(['Ra', 'Ke'].map((p) => [p, document.querySelector(`${t} tbody tr[data-graha="${p}"] td[data-col="state"] [title]`)?.getAttribute('title') ?? null])), TABLE)
    const NODE_TITLE = 'the nodes are never combust; the mean nodes are always retrograde, so the marker is not shown (setting: Retrograde marker for the nodes)'
    ctx.check(nodeTitles.Ra === NODE_TITLE && nodeTitles.Ke === NODE_TITLE, `§9 delta 100: under mean nodes with the nodes' retrograde marker off, Rāhu's State cell is titled “${nodeTitles.Ra}”, Ketu's “${nodeTitles.Ke}”`)
    // under Devanagari labels the C and R letters are the chart's (अ, व) on the dial, in the motion table and the chips
    const modeWas = await labelMode(ctx)
    // §9 delta 86: the almanac's heading keeps its 16 px line under Devanagari labels, so the almanac stands where it
    // stood (review 2 of wave 3: the heading grew to 1200 device px of side panel from 1192)
    // (the label mode is read on the Overview: back to Gati first)
    await toGati(ctx)
    const almanacAt = () =>
      page.evaluate((sd) => {
        const side = document.querySelector(sd)?.getBoundingClientRect()
        const h = document.querySelector(`${sd} .sy-h3`)?.getBoundingClientRect()
        const grid = document.querySelector(`${sd} .sy-alm-grid`)?.getBoundingClientRect()
        return side && h && grid ? { h3: h.height, gridTop: grid.top - side.top, side: side.height } : null
      }, SIDE)
    const almEn = await almanacAt()
    await ctx.setMode('hi')
    try {
      await toGati(ctx)
      const almHi = await almanacAt()
      ctx.check(
        !!almEn && !!almHi && almEn.h3 === 16 && almHi.h3 === 16 && almHi.gridTop === almEn.gridTop && almHi.side === almEn.side,
        `§9 delta 86: the almanac's heading is ${almEn?.h3} px tall, ${almHi?.h3} px under Devanagari labels (16), its grid ${almEn?.gridTop} then ${almHi?.gridTop} px down the side panel, the panel ${almEn?.side} then ${almHi?.side} px tall`,
      )
      await threeWayEq(ctx, 'T-EQ under labels=hi')
      // §9 delta 87: the State tags' titles name the flags in the label script, in the motion table and in the planet
      // table alike (both the planet table's StateTags at a moment)
      const gatiTitles = (await page.evaluate(tagTitles, TABLE)).sort()
      await ctx.openTab('Overview')
      await page.locator(`${PTABLE} tbody tr`).first().waitFor()
      const ptTitles = (await page.evaluate(tagTitles, PTABLE)).sort()
      await toGati(ctx)
      const titleOff = [...gatiTitles, ...ptTitles].filter((t) => !/^\S+ (C: Combust \(अस्त\): \S+ from the Sun, orb \S+°|R: Retrograde \(वक्री\))$/.test(t))
      ctx.check(
        gatiTitles.some((t) => / C: /.test(t)) && gatiTitles.join(' | ') === ptTitles.join(' | ') && titleOff.length === 0,
        `labels=hi, §9 delta 87: the motion table's State titles “${gatiTitles.join(' | ')}” = the planet table's${gatiTitles.join(' | ') === ptTitles.join(' | ') ? '' : ` (“${ptTitles.join(' | ')}”)`}, each Combust (अस्त) or Retrograde (वक्री)${titleOff.length ? ` (off: ${titleOff.join(' | ')})` : ''}`,
      )
      const sup = (await dial(ctx)).sup
      ctx.check(Object.values(sup).length > 0 && Object.values(sup).every((x) => /^[अव]+$/.test(x)), `labels=hi: the superscripts are अ / व (${Object.entries(sup).map(([p, x]) => `${p} ${x}`).join(', ')})`)
      // Budha's almanac: asta, udaya, vakrī and mārgī in the label mode's script (ruling C65; IN-suryantara §9 delta 70)
      const terms = await page.evaluate((sd) => [...document.querySelectorAll(`${sd} .sy-alm-list .ph > span[lang]`)].map((e) => `${e.textContent} ${e.getAttribute('lang')}`), SIDE)
      const want = ['अस्त', 'उदय', 'वक्री', 'मार्गी'].map((t) => `${t} sa-Deva`)
      ctx.check(want.every((t) => terms.includes(t)) && terms.every((t) => want.includes(t)), `labels=hi: Budha's almanac writes its terms अस्त, उदय, वक्री, मार्गी, each lang sa-Deva (${[...new Set(terms)].join(', ') || 'none'})`)
      // §9 delta 74: the legend's keys in the label mode too, each lang sa-Deva
      const keys = await page.evaluate((sv) => ['cap-leg-0', 'cap-leg-1'].map((k) => document.querySelector(`${sv} text[data-cap="${k}"]`)).map((t) => `${t?.textContent ?? ''} ${t?.getAttribute('lang') ?? 'no lang'}`), SVG)
      ctx.check(keys.join(' | ') === 'अस्त (अ) sa-Deva | वक्र (व) sa-Deva', `labels=hi: the legend's keys read “${keys.join(' | ')}” (अस्त (अ), वक्र (व), each lang sa-Deva)`)
      await settled(ctx, ID)
      await cardShot(ctx, 'suryantara-hi-card', 1440)
      await ctx.shot('suryantara-hi-side', page.locator(SIDE))
    } finally {
      await ctx.setMode(modeWas)
      await toGati(ctx)
    }
    const d = await dial(ctx)
    ctx.check((d.hits.Me ?? '').startsWith('Mercury 2°46′ east of the Sun, far side, direct, combust'), `the reference chart's Mercury: “${d.hits.Me}”`)
    ctx.check(Object.keys(d.hits).length === 6 && DIALLED.every((p) => (d.hits[p] ?? '').startsWith(WORD[p])), `each dialled graha is a hit target named by its spoken line (${Object.keys(d.hits).join(' ')})`)
  })

  await ctx.step('Sūryāntara Dial: T-DIR (I2): east anticlockwise under the North and East Indian styles and the anticlockwise override, clockwise otherwise', async () => {
    await ctx.setWindow(1440, 900)
    const stored = () => page.evaluate(async () => (await window.jyotish.getSettings()).value?.display ?? null)
    const until = async (ok) => {
      for (let i = 0; i < 30; i++) {
        const d = await stored()
        if (d && ok(d)) return true
        await page.waitForTimeout(100)
      }
      return false
    }
    const was = await stored()
    for (const c of DIR_CASES) {
      await ctx.setStyle(c.style)
      await setWheelDirection(ctx, c.direction)
      const ok = await until((d) => d.chartStyle === c.style.toLowerCase() && d.wheel.direction === c.direction)
      await toGati(ctx, REF)
      // the drawing of the case (the frame registers its direction), then read on screen from the numerals
      for (let i = 0; i < 25 && (await registry(ctx, ID))?.frameDefs?.sun?.f?.direction !== c.turn; i++) await page.waitForTimeout(200)
      const r = await dialTurn(ctx)
      ctx.check(ok && r.turn === c.turn, `T-DIR, chart style ${c.style} Indian, wheel direction ${c.direction}: the dial turns ${r.turn ?? 'unread'} on screen (${r.why}; the frame registers ${r.registered}), ${c.turn} expected${ok ? '' : ' (the stored settings never read the case)'}`)
      if (c.style === 'North' && c.direction === 'auto') await cardShot(ctx, 'suryantara-north-anticlockwise-card', 1440)
    }
    if (was) {
      await ctx.setStyle(was.chartStyle[0].toUpperCase() + was.chartStyle.slice(1))
      await setWheelDirection(ctx, was.wheel.direction)
      await until((d) => d.chartStyle === was.chartStyle && d.wheel.direction === was.wheel.direction)
    }
    await toGati(ctx, REF)
  })

  await ctx.step('Sūryāntara Dial: T-LINK both ways, the keys, Birth ⇄ Transit and the mode kept per tab (R-Q)', async () => {
    await toGati(ctx)
    await linkBothWays(ctx, 'T-LINK', {
      instr: `${SVG} rect.inst-hit[data-hit="Me"]`,
      companion: `${TABLE} tbody tr[data-graha="Me"] button.sy-g`,
      linked: ':is([data-linked], tr.linked *)',
      selected: ':is([data-selected], [aria-pressed="true"])',
      inspector: INSPECTOR,
      key: 'Budha',
    })
    // ↑ / ↓ move the cursor outer to inner, Enter sets the focus (shared with the tab: the table's row is pressed)
    await page.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus()
    await page.keyboard.press('Home')
    const top = (await dial(ctx)).focus
    await key(ctx, 'ArrowDown')
    const next = (await dial(ctx)).focus
    await key(ctx, 'End')
    const last = (await dial(ctx)).focus
    ctx.check(top === 'Sa' && next === 'Ju' && last === 'Mo', `↑/↓ outer to inner: Home ${top}, ↓ ${next}, End ${last}`)
    await key(ctx, 'Enter')
    const pressed = await page.locator(`${TABLE} tbody tr[data-graha="Mo"] button.sy-g[aria-pressed="true"]`).count()
    const insp = (await page.locator(INSPECTOR).first().textContent().catch(() => '')) ?? ''
    ctx.check(pressed === 1 && insp.includes('Candra'), `Enter sets the focus: the Moon's row pressed (${pressed}), the inspector shows Candra (${insp.includes('Candra')})`)
    // Space selects as Enter does (keymap `suryantara.select`: enter space), and the target says it is pressed (§9 delta 33)
    await key(ctx, 'ArrowUp')
    await key(ctx, ' ')
    const dS = await dial(ctx)
    const pressedS = await page.locator(`${TABLE} tbody tr[data-graha="Me"] button.sy-g[aria-pressed="true"]`).count()
    ctx.check(dS.focus === 'Me' && pressedS === 1 && dS.roles.Me === 'button true' && DIALLED.filter((p) => p !== 'Me').every((p) => dS.roles[p] === 'button false'), `Space sets the focus: ↑ then Space presses Budha's target and row (${dS.roles.Me}, row ${pressedS})`)
    // the focus state for review: Budha's target focused and pressed (its ring, the readout), its row pressed, its almanac
    for (const w of [1440, 1280]) {
      await cardShot(ctx, `suryantara-focus-${w}-light-card`, w)
      await page.locator(`${SVG} rect.inst-hit[data-hit="Me"]`).focus()
      await ctx.shot(`suryantara-focus-${w}-light-side`, page.locator(SIDE))
    }
    await ctx.setWindow(1440, 900)
    await settledFull(ctx)
    await page.keyboard.press('Escape')
    // Enter's focus is the tab's: for each graha with a combustion orb, the Graha inspector's combustion hero (the dial's
    // single-graha form) is drawn, its distance is the motion table's |From Sun|, its orb the Orb cell, and the State's C
    // and the label's C are distance < orb (INSTRUMENTS-PORT §6.8 e2e)
    const t0 = (await side(ctx)).rows
    const d0 = await dial(ctx)
    const heroOff = []
    const heroSeen = []
    for (const p of ['Sa', 'Ju', 'Ma', 'Ve', 'Me']) {
      await focusGraha(ctx, p)
      const h = await page.evaluate(heroFacts, INSPECTOR)
      const row = t0[p] ?? {}
      const dm = (x) => {
        const m = /(\d+)°(\d+)′/.exec(x ?? '')
        return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
      }
      const combust = dm(h.dist) < Number.parseFloat(h.orb ?? 'NaN') * 60
      heroSeen.push(`${p} ${h.dist} · orb ${h.orb}`)
      if (!h.hero || !h.label.startsWith(WORD[p])) heroOff.push(`${p}: no combustion hero (${h.label || 'none'})`)
      if (h.dist !== (row.fromSun ?? '').replace(/^[+−]/, '')) heroOff.push(`${p}: distance ${h.dist} ≠ |From Sun| ${row.fromSun}`)
      if (h.orb !== row.orb) heroOff.push(`${p}: orb ${h.orb} ≠ the Orb cell ${row.orb}`)
      if (combust !== /\bC\b/.test(row.state ?? '') || combust !== (d0.sup[p] ?? '').includes('C')) heroOff.push(`${p}: C (${combust}) ≠ the State “${row.state}” or the label's “${d0.sup[p] ?? ''}”`)
      if (p === 'Ju') {
        // the readout and the almanac name Guru without its alias (§9 delta 29)
        const hub = (await dial(ctx)).hub
        const head = (await side(ctx)).almHead
        if (hub[0] !== 'Guru' || head !== 'Cycle · Guru') heroOff.push(`Ju: the readout names “${hub[0]}”, the almanac “${head}”`)
      }
      if (p === 'Ma' || p === 'Ve') {
        // its almanac ends with the conjunction that closes its cycle, the next event (§9 delta 23)
        const kind = p === 'Ma' ? 'conj' : 'conjSup'
        await page.waitForFunction(([s, k]) => document.querySelector(`${s} .sy-alm-list li:last-child`)?.dataset.event === k, [SIDE, kind], { timeout: 10_000 }).catch(() => undefined)
        const rows = (await side(ctx)).almRows
        const last = rows[rows.length - 1]
        if (!(last?.kind === kind && last.next && rows.filter((r) => r.next).length === 1)) heroOff.push(`${p}: the almanac ends ${last?.kind} (next ${last?.next}), not its ${kind} marked next`)
      }
    }
    ctx.check(heroOff.length === 0, `Enter's focus, shared with the Graha inspector: its combustion hero reads the dial's |e|, orb and C (${heroOff.join('; ') || heroSeen.join(', ')}); Guru named without its alias; Maṅgala's and Śukra's almanacs end with their conjunction, next`)
    await page.keyboard.press('Escape')
    // §9 deltas 32, 53: in Birth ← and → change nothing, and N is the time bar's (it returns the tab to now): the dial's
    // moment, its cursor and the time bar stay as they were
    const birth0 = await dial(ctx)
    const barB0 = await timeBar(ctx)
    await key(ctx, 'ArrowRight')
    await key(ctx, 'ArrowLeft')
    await key(ctx, 'ArrowRight')
    const birth1 = await dial(ctx)
    const barB1 = await timeBar(ctx)
    await key(ctx, 'n')
    const birth2 = await dial(ctx)
    const barB2 = await timeBar(ctx)
    ctx.check(
      [birth1, birth2].every((x) => x.caps['cap-mode'] === birth0.caps['cap-mode'] && x.focus === birth0.focus && JSON.stringify(x.dots) === JSON.stringify(birth0.dots)) && !barB0.chip && !barB1.chip && !barB2.chip,
      `Birth: → ← → and N leave the dial at “${birth2.caps['cap-mode']}” (cursor ${birth0.focus} → ${birth1.focus} → ${birth2.focus}, the dots unmoved) and the time bar on Now (chip ${barB0.chip}, ${barB1.chip}, ${barB2.chip})`,
    )
    // Transit: the time bar's instant; → and ← move it a day, N back to now
    await toMode(ctx, 'Transit')
    const m0 = (await dial(ctx)).caps['cap-mode']
    const headT = (await page.locator(`${SIDE} .sy-h-mode`).textContent())?.trim()
    ctx.check(/^Transit · \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(m0 ?? '') && headT === m0, `Transit: the Gati heading states the dial's moment (“${headT}”, the mode line “${m0}”; §9 delta 48)`)
    await key(ctx, 'ArrowRight')
    const m1 = (await dial(ctx)).caps['cap-mode']
    // S16-A3, I5: the time bar names the instant the dial shows (`at <date time> · Now`), never `Now` alone
    const bar1 = await timeBar(ctx)
    const inst1 = (m1 ?? '').replace(/^Transit · /, '')
    ctx.check(bar1.chip && bar1.text.includes(`at ${inst1}`) && /Now/.test(bar1.text), `S16-A3: after → the time bar names the dial's instant “at ${inst1}” (chip ${bar1.chip}; “${bar1.text.slice(0, 120)}”)`)
    // §9 delta 31: → says the new instant with its zone in the live region, and focus stays on the dial's target
    const said = await page
      .waitForFunction((want) => document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() === want, `${m1} IST`, { timeout: 3000 })
      .then(() => `${m1} IST`)
      .catch(() => page.evaluate(() => document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() ?? ''))
    const kept = await page.evaluate((s) => Boolean(document.activeElement?.matches(`${s} rect.inst-hit`)), SVG)
    ctx.check(said === `${m1} IST` && kept, `Transit: → announces “${said}” (the mode line and its zone) and focus stays on the dial (${kept})`)
    await key(ctx, 'ArrowLeft')
    const m2 = (await dial(ctx)).caps['cap-mode']
    const day = (s) => /(\d{4}-\d{2}-\d{2})/.exec(s ?? '')?.[1] ?? null
    const plus1 = (s) => {
      const d0 = day(s)
      if (!d0) return null
      const t = new Date(`${d0}T00:00:00Z`)
      t.setUTCDate(t.getUTCDate() + 1)
      return t.toISOString().slice(0, 10)
    }
    ctx.check(/^Transit · /.test(m0 ?? '') && day(m1) === plus1(m0) && m2 === m0, `Transit: → moves the instant a day (“${m0}” → “${m1}”), ← back (“${m2}”)`)
    await key(ctx, 'ArrowRight')
    await key(ctx, 'n')
    const m3 = (await dial(ctx)).caps['cap-mode']
    const bar3 = await timeBar(ctx)
    // the time bar held an instant before N (bar1.chip), so N's return is seen, not assumed (§9 delta 32: N is Transit's)
    ctx.check(bar1.chip && day(m3) === day(m0) && !bar3.chip, `N returns the dial to now (“${m3}”) and the time bar from an instant (chip ${bar1.chip}) to Now (chip ${bar3.chip})`)
    // R-Q: the mode is the tab's: another chart tab shows Birth, this one keeps Transit
    await toGati(ctx, startedOn)
    const otherBirth = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"] label.on`).textContent()
    await toGati(ctx, REF)
    const backTransit = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"] label.on`).textContent()
    ctx.check(otherBirth?.trim() !== 'Transit' && backTransit?.trim() === 'Transit', `R-Q: the dial's mode is kept per tab (${startedOn}: ${otherBirth?.trim()}; ${REF}: ${backTransit?.trim()})`)
    // R-Q / T-STATE: the mode survives a view switch and a segment switch too, with the instant (the day it names)
    const modeOn = () => page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"] label.on`).textContent()
    const lineQ = (await dial(ctx)).caps['cap-mode']
    await ctx.openTab('Overview')
    await toGati(ctx)
    const viewQ = [(await modeOn())?.trim(), day((await dial(ctx)).caps['cap-mode'])]
    await page.evaluate(pickSegment, 'Ṣaḍbala')
    await page.waitForFunction((k) => !window.__verify?.instruments?.[k], ID)
    await toGati(ctx)
    const segQ = [(await modeOn())?.trim(), day((await dial(ctx)).caps['cap-mode'])]
    ctx.check(viewQ[0] === 'Transit' && segQ[0] === 'Transit' && viewQ[1] === day(lineQ) && segQ[1] === day(lineQ), `R-Q: Transit and its day are kept over a view switch (${viewQ.join(' ')}) and a segment switch (${segQ.join(' ')}) from “${lineQ}”`)
    // T-STATE (R-Q): the cursor, the mode and the Gati segment are the tab's, read after each round trip before any pick
    // of the segment (toGati would pick Gati and hide a lost segment); the other tab keeps its own (Birth, the outermost)
    const gatiOn = () =>
      page.evaluate(() => {
        const group = [...document.querySelectorAll('[role="radiogroup"][aria-label="Strength view"]')].find((g) => g.offsetParent !== null)
        return [...(group?.querySelectorAll('label') ?? [])].find((l) => l.textContent.trim() === 'Gati')?.querySelector('input')?.checked ?? null
      })
    const held = async () => {
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      await settledFull(ctx)
      return `${(await gatiOn()) ? 'Gati' : 'not Gati'} ${(await modeOn())?.trim()} ${(await dial(ctx))?.focus}`
    }
    await key(ctx, 'End')
    await key(ctx, 'ArrowUp')
    const want = `Gati Transit ${(await dial(ctx)).focus}`
    await ctx.openTab('Overview')
    await ctx.tab('Strength').click()
    const afterView = await held()
    await page.evaluate(pickSegment, 'Ṣaḍbala')
    await page.waitForFunction((k) => !window.__verify?.instruments?.[k], ID)
    await page.evaluate(pickSegment, 'Gati')
    const afterSeg = await held()
    await chartTab(ctx, startedOn).click()
    await page.locator('.chart-header .chart-name', { hasText: startedOn }).waitFor()
    const other = await held()
    await chartTab(ctx, REF).click()
    await page.locator('.chart-header .chart-name', { hasText: REF }).waitFor()
    const afterTab = await held()
    ctx.check(
      want === 'Gati Transit Me' && afterView === want && afterSeg === want && afterTab === want && other === 'Gati Birth Sa',
      `T-STATE: the cursor, the mode and the segment are kept per tab: ${want} after a view switch (${afterView}), a segment switch (${afterSeg}) and a chart tab switch (${afterTab}); ${startedOn} keeps its own (${other})`,
    )
    for (const t of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(t)
      await settled(ctx, ID)
      await cardShot(ctx, `suryantara-transit-${t.replace('parchment-', '')}-card`, 1440)
    }
    await ctx.setTheme('parchment-light')
    await cardShot(ctx, 'suryantara-transit-1280-light-card', 1280)
    await ctx.shot('suryantara-transit-1280-light-side', page.locator(SIDE))
    await ctx.setWindow(1440, 900)
    // §9 delta 95: in Transit the C/R and Sun checks read the transit chart, computing until it lands, never the birth
    // chart's: with the transit chart held (the kit's hold; the prefetcher held and the cache emptied of what no mounted
    // series reads, so the next day's chart is asked afresh), → to the next day shows both computing; let go, both hold
    await toMode(ctx, 'Transit')
    const ruleChecks = () => page.evaluate((c) => [...document.querySelectorAll(`${c} .inst-rl-chk`)].map((e) => e.getAttribute('title') ?? '').join('; '), `${VIEW} ${CARD}`)
    let heldRule
    await page.evaluate(() => {
      window.__verify?.cache?.pausePrefetch(true)
      window.__verify?.cache?.clear()
      window.__verify?.cache?.hold('Transit chart')
    })
    try {
      await page.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus()
      await page.keyboard.press('ArrowRight')
      await page.waitForFunction((c) => !!document.querySelector(`${c} [data-pending]`), `${VIEW} ${CARD}`, { timeout: 10_000 }).catch(() => undefined)
      heldRule = await ruleChecks()
    } finally {
      await page.evaluate(() => {
        window.__verify?.cache?.hold(null)
        window.__verify?.cache?.pausePrefetch(false)
      })
    }
    await settledFull(ctx)
    const landedRule = await ruleChecks()
    ctx.check(
      /C\/R = engine: computing/.test(heldRule) && /Sun at top: computing/.test(heldRule) && !/computing/.test(landedRule),
      `§9 delta 95: in Transit with its transit chart held the rule line's checks read “${heldRule}”; landed, “${landedRule}”`,
    )
    await key(ctx, 'n')
    await toMode(ctx, 'Birth')
  })

  await ctx.step('Sūryāntara Dial: an unknown birth time (Birth day): capsules, Motion / day undetermined, no noon value (S16-A6)', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toGati(ctx)
    const label = await page.locator(`${VIEW} ${CARD} [role="radiogroup"][aria-label="Dial instant"] label.on`).textContent()
    const d = await dial(ctx)
    const s = await side(ctx)
    // §9 delta 10: the entered date, not the window's start U0 (00:00 IST as UT1, read as the 22nd)
    const headDay = (await page.locator(`${SIDE} .sy-h-mode`).textContent())?.trim()
    ctx.check(d.caps['cap-mode'] === 'Birth day · 1987-08-23' && d.caps['cap-zone'] === 'Times IST' && headDay === d.caps['cap-mode'], `Birth day: the mode line names the entered date (“${d.caps['cap-mode']}”), the caption above it the zone of its part-day times (“${d.caps['cap-zone']}”), and the Gati heading the same moment (“${headDay}”)`)
    ctx.check(label?.trim() === 'Birth day' && Object.keys(d.dots).length === 0 && DIALLED.every((p) => (d.capsules[p] ?? 0) >= 1), `Birth day: no dot at a noon instant (${Object.keys(d.dots).length}); each graha a capsule (${DIALLED.map((p) => `${p} ${d.capsules[p] ?? 0}`).join(', ')})`)
    // S16-A1 (ruling C22): over the reference birth day no label on another track and no leader along its own, at the
    // 1440 and 1280 cards, as the mounted scene counts them (§9 delta 72)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settledFull(ctx)
      const c = (await registry(ctx, ID))?.counts ?? {}
      ctx.check(c.labels === 6 && (c.labelsOnTracks ?? 0) === 0 && (c.leadersAlongOwn ?? 0) === 0, `S16-A1 at ${w}: the reference birth day's scene counts ${c.labels} labels, ${c.labelsOnTracks ?? 0} on another track, ${c.leadersAlongOwn ?? 0} leaders along their own (none of the last tiers)`)
      await leadersLong(ctx, `the reference birth day at ${w}`)
      await sideMeetsCard(ctx, `the reference birth day at ${w}`)
    }
    await ctx.setWindow(1440, 900)
    await settledFull(ctx)
    const mot = DIALLED.map((p) => s?.rows[p]?.motion)
    ctx.check(mot.every((m) => m === 'undetermined'), `S16-A6: the motion table's Motion / day reads undetermined (${mot.join(', ')})`)
    // ruling C15 (§9 delta 42): all nine rows' Motion / day are the planet table's, so the mean nodes print their motion
    await ctx.openTab('Overview')
    await page.locator(`${PTABLE} tbody tr`).first().waitFor()
    const ptMot = await page.evaluate(ptableMotion, PTABLE)
    await toGati(ctx)
    const nine = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    const motOff = nine.filter((p) => !s?.rows[p] || s.rows[p].motion !== ptMot[p])
    ctx.check(
      motOff.length === 0 && ['Ra', 'Ke'].every((p) => /^[+−]?\d+°\d{2}′\d{2}″$/.test(s?.rows[p]?.motion ?? '')),
      `S16-A6 / C15: each of the nine rows' Motion / day is the planet table's (${motOff.map((p) => `${p} ${s?.rows[p]?.motion} ≠ ${ptMot[p]}`).join('; ') || nine.map((p) => `${p} ${s?.rows[p]?.motion}`).join(', ')}); the mean nodes print their motion`,
    )
    // SCOPE C162 (§9 delta 106): each printed bound is a value e takes, read against the engine's e at the window's two
    // ends: a path prints e at the start then e at the end, each as printed. A span is a greatest elongation (e turns
    // inside the day): east (e > 0) the turn is the greatest e, so the low bound is the lesser end's e; west, the turn is
    // the least, so the high bound is the greater end's e; that bound as printed, and the span holds both ends
    const ends = await dayEndsOf(ctx, UNKNOWN)
    const kinds = await page.evaluate((tb) => Object.fromEntries([...document.querySelectorAll(`${tb} tbody tr[data-graha]`)].map((tr) => [tr.dataset.graha, tr.querySelector('td[data-col="fromSun"] .sy-rng')?.dataset.range ?? null])), TABLE)
    const minutes = (x) => {
      const m = /^([+−])(\d+)°(\d+)′$/.exec(x)
      return (m[1] === '−' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]))
    }
    const fromOff = []
    const fromSeen = []
    for (const p of DIALLED) {
      const cell = s?.rows[p]?.fromSun ?? ''
      const b = cell.match(/[+−]\d+°\d+′/g) ?? []
      const want = ends ? [printedE(ends.e0[p]), printedE(ends.e1[p])] : []
      const atEnd = ends ? [printedE(Math.min(ends.e0[p], ends.e1[p])), printedE(Math.max(ends.e0[p], ends.e1[p]))] : []
      fromSeen.push(`${p} ${kinds[p]} ${b.join(' ')} (engine ${want.join(' ')})`)
      if (!ends || b.length !== 2) fromOff.push(`${p}: ${cell || 'no range'}`)
      else if (kinds[p] === 'path' && (b[0] !== want[0] || b[1] !== want[1])) fromOff.push(`${p}: ${b.join(' → ')} ≠ the engine's ${want.join(' → ')}`)
      else if (kinds[p] === 'span' && !((ends.e0[p] > 0 ? b[0] === atEnd[0] : b[1] === atEnd[1]) && minutes(b[0]) <= Math.min(...want.map(minutes)) && minutes(b[1]) >= Math.max(...want.map(minutes)))) fromOff.push(`${p}: ${b.join('–')} does not end at the engine's ${ends.e0[p] > 0 ? atEnd[0] : atEnd[1]}, or does not hold ${want.join(', ')}`)
      else if (kinds[p] !== 'path' && kinds[p] !== 'span') fromOff.push(`${p}: no path or span (${kinds[p]})`)
    }
    ctx.check(!!ends && fromOff.length === 0, `C162: the motion table's From Sun bounds are the engine's e at the birth day's two ends, as printed (${fromOff.join('; ') || fromSeen.join(' | ')})`)
    const spoken = Object.values(d.hits)
    ctx.check(spoken.length === 6 && spoken.every((l) => /over the birth day/.test(l) && /motion \/ day: undetermined$/.test(l)), `the spoken names state the day's range and Motion / day undetermined (${spoken[0]})`)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toGati(ctx)
      // the almanac's closing conjunction lands with its own SU1 call (§9 delta 23)
      await page.waitForFunction((sd) => !!document.querySelector(`${sd} .sy-alm-list li.next`), SIDE, { timeout: 10_000 }).catch(() => undefined)
      const sw = await side(ctx)
      const card = await page.locator(`${VIEW} ${CARD}`).boundingBox()
      const wantHead = w === 1440 ? 'Graha From Sun Motion / day State Orb Ceṣṭā' : 'Graha From Sun State Orb Ceṣṭā'
      ctx.check(!!sw && !!card && Math.abs(card.width - (w === 1440 ? 634 : 554)) <= 1 && sw.head.join(' ') === wantHead && sw.clipped.length === 0 && sw.overflow <= 0, `Birth day at ${w}: the card ${card?.width} px, the table's columns ${sw?.head.join(' · ')}, every cell holds its content (${sw?.clipped.join('; ') || 'none past its box'}), no overflow (${sw?.overflow})`)
      ctx.check(!!sw && sw.wraps.length === 0, `Birth day at ${w}: no event's name in the almanac wraps (${sw?.wraps.join('; ') || 'each on one line'})`)
      // §9 delta 28: each day range on one line; the almanac's words after the name where they fit
      ctx.check(!!sw && sw.rngWraps.length === 0 && Object.values(sw.rows).filter((r) => /°.*°/.test(r.fromSun)).length === 6, `Birth day at ${w}: each From Sun day range stands on one line (${sw?.rngWraps.join('; ') || DIALLED.map((p) => sw?.rows[p]?.fromSun).join(' | ')})`)
      ctx.check(!!sw && sw.tagsDown.length === 0, `Birth day at ${w}: the almanac's words follow the event's name where they fit (${sw?.tagsDown.join('; ') || 'none pushed down'})`)
      // §9 delta 59: each State flag with its time on one line (`C from 15:18`)
      const flags = DIALLED.map((p) => sw?.rows[p]?.state).filter((x) => /\d:\d/.test(x ?? ''))
      ctx.check(!!sw && sw.stWraps.length === 0 && flags.length > 0, `Birth day at ${w}: each State flag stands on one line with its time (${sw?.stWraps.join('; ') || flags.join(' | ')})`)
      // §9 delta 62: each caution stub is drawn in round dots (a zero dash, round caps), colour not its only mark, and
      // the legend keys it with a dotted swatch
      const stub = await page.evaluate((sv) => {
        const svg = document.querySelector(sv)
        const own = (t) => [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
        const dotted = (e) => /^0(px)?[ ,]/.test(getComputedStyle(e).strokeDasharray) && getComputedStyle(e).strokeLinecap === 'round'
        const marks = [...(svg?.querySelectorAll('.sy-stub[data-graha]') ?? [])]
        const swatch = svg?.querySelector('line.sy-stub')
        return { n: marks.length, dotted: marks.filter(dotted).length, dash: marks[0] ? getComputedStyle(marks[0]).strokeDasharray : '', key: [...(svg?.querySelectorAll('text[data-cap]') ?? [])].map(own).includes('end varies'), swatch: !!swatch && dotted(swatch) }
      }, SVG)
      ctx.check(stub.n > 0 && stub.dotted === stub.n && stub.key && stub.swatch, `Birth day at ${w}: ${stub.dotted} of ${stub.n} caution stubs dotted (${stub.dash}); the legend keys them “end varies” (${stub.key}) with a dotted swatch (${stub.swatch})`)
      // R-K (§9 delta 23): no event inside the day is next; each is titled as unknown before or after the birth; next is
      // the first event after the day
      const alm = sw?.almRows ?? []
      const nextAt = alm.findIndex((r) => r.next)
      const lastInDay = alm.map((r) => r.inDay).lastIndexOf(true)
      ctx.check(alm.length > 0 && alm.filter((r) => r.next).length === 1 && !alm.some((r) => r.next && r.inDay) && alm.filter((r) => r.inDay).every((r) => r.title === IN_DAY_TITLE) && nextAt > lastInDay, `Birth day at ${w}: the almanac (${sw?.almHead}) marks no event inside the day next, titles each “${IN_DAY_TITLE}”, and marks the first after the day next (${alm.map((r) => `${r.kind}${r.next ? ' NEXT' : ''}${r.inDay ? ' DAY' : ''}`).join(', ')})`)
      for (const t of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(t)
        await toGati(ctx)
        await cardShot(ctx, `suryantara-unknown-${w}-${t.replace('parchment-', '')}-card`, w)
        await ctx.shot(`suryantara-unknown-${w}-${t.replace('parchment-', '')}-side`, page.locator(SIDE))
      }
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
    await toGati(ctx)
    // §9 delta 14: From Sun is a path in time order where e runs one way (the Sun outpaces Śani, Guru and Maṅgala: their
    // e falls, the first bound the greater), the spoken line in the same order
    const s1 = await side(ctx)
    const d1 = await dial(ctx)
    const first = (cell) => /^([+−]\d+°\d+′)/.exec(cell ?? '')?.[1] ?? null
    const signed = (x) => {
      const m = /^([+−])(\d+)°(\d+)′$/.exec(x)
      return (m[1] === '−' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]))
    }
    const falls = ['Sa', 'Ju', 'Ma'].filter((p) => {
      const b = (s1.rows[p]?.fromSun.match(/[+−]\d+°\d+′/g) ?? []).map(signed)
      return b.length === 2 && b[0] > b[1]
    })
    ctx.check(falls.length === 3 && /^Saturn from \S+ to \S+ east of the Sun over the birth day, .*drawing toward the Sun/.test(d1.hits.Sa ?? ''), `Birth day: Śani's, Guru's and Maṅgala's From Sun runs in time order, the greater e first (${['Sa', 'Ju', 'Ma'].map((p) => `${p} ${s1.rows[p]?.fromSun}`).join(' | ')}); Śani spoken “${(d1.hits.Sa ?? '').slice(0, 90)}” (first ${first(s1.rows.Sa?.fromSun)})`)
    // S16-A6: the inspector's day forms, each dialled graha focused by the dial's keys: the distance from the Sun is the
    // |e| range of the table's From Sun, and Motion is `undetermined` in the Varies mark
    const off = []
    const seen = []
    for (const p of DIALLED) {
      await focusGraha(ctx, p)
      const i = await inspector(ctx)
      const want = absOfPrinted(s1.rows[p]?.fromSun ?? '')
      seen.push(`${p} ${i.from}`)
      if (i.from !== want) off.push(`${p}: From Sun ${i.from} ≠ ${want} (table ${s1.rows[p]?.fromSun})`)
      if (i.motion !== null || i.motionVy.join() !== 'undetermined') off.push(`${p}: Motion ${i.motion ?? ''} [${i.motionVy.join()}]`)
      // S16-A6 with the graha focused: the readout, its Graha inspector (λ, nakṣatra, speed, the combustion hero) and the
      // spoken list hold no noon value
      await noNoonValues(ctx, ID, [CARD, SIDE, INSPECTOR])
    }
    ctx.check(off.length === 0, `S16-A6: the inspector's From Sun is the |e| range of the motion table's From Sun, and its Motion undetermined in the Varies mark (${off.join('; ') || seen.join(', ')})`)
    await page.keyboard.press('Escape')
    await noNoonValues(ctx, ID, [CARD, SIDE, INSPECTOR])
    await copyEqualsSpoken(ctx, ID)
    // §9 delta 105: under longitude the State head states no kālāṃśa limit (the engine follows the flag through the day)
    const headLon = await stateHead(ctx)
    ctx.check(!!headLon && !headLon.includes(KALAMSHA_DAY_LIMIT) && !headLon.includes('kālāṃśa'), `§9 delta 105, Birth day under longitude: the State head's title states no kālāṃśa limit (“${headLon}”)`)
    // under kālāṃśa: the inspector's From Sun is undetermined (no series gives a kālāṃśa range); C is open on the dial and
    // in the State cell, and Guru's R, which holds all day, keeps its ink (§9 deltas 15, 16, 22)
    await setMeasure(ctx, 'kalamsha')
    try {
      await toGati(ctx, UNKNOWN)
      await measureShown(ctx, 'kālāṃśa')
      await settledFull(ctx)
      // the grahas whose C the engine holds open over this birth day under kālāṃśa (read, not assumed: §9 delta 15)
      const open = await openCombust(ctx, UNKNOWN)
      await focusGraha(ctx, 'Ju')
      const i = await inspector(ctx)
      // each State tag (§9 delta 49): its letter and words, whether the tag is greyed (`.tag.vy`), the words' Varies mark
      const states = await page.evaluate((t) => {
        const out = {}
        const text = (e) => {
          const clone = e.cloneNode(true)
          for (const h of clone.querySelectorAll('.visually-hidden')) h.remove()
          return clone.textContent.replace(/\s+/g, ' ').trim()
        }
        for (const tr of document.querySelector(t)?.querySelectorAll('tbody tr[data-graha]') ?? []) {
          const parts = [...tr.querySelectorAll('td[data-col="state"] .sy-st')]
          out[tr.dataset.graha] = {
            text: parts.map(text).join(' · '),
            tags: parts.map((st) => `${st.querySelector('.tag')?.dataset.tag}${st.querySelector('.tag.vy') ? ' grey' : ''}`),
            vy: parts.flatMap((st) => [...st.querySelectorAll('.vy:not(.tag)')].map(text)),
            heard: parts.map((st) => st.querySelector('.tag .visually-hidden')?.textContent ?? ''),
          }
        }
        return out
      }, TABLE)
      const words = (await dial(ctx)).words
      ctx.check(i.from === null && i.fromVy.includes('undetermined'), `Birth day under kālāṃśa: the inspector's From Sun reads undetermined in the Varies mark (${i.from ?? ''} [${i.fromVy.join(', ')}])`)
      const juOpen = !!open && open.includes('Ju')
      const ju = juOpen ? { text: 'C · R', tags: 'C grey,R', heard: 'combust, undetermined|retrograde' } : { text: 'R', tags: 'R', heard: 'retrograde' }
      const cWords = DIALLED.filter((p) => (words[p] ?? []).includes('C: undetermined'))
      ctx.check(
        !!open && states.Ju?.text === ju.text && states.Ju.tags.join() === ju.tags && states.Ju.vy.length === 0 && states.Ju.heard.join('|') === ju.heard && cWords.join() === open.join(),
        `Birth day under kālāṃśa: Guru's State “${states.Ju?.text}” (C ${juOpen ? 'open' : 'not open'} in the engine) greys only an open C tag, the planet table's open flag, with no words after it (${states.Ju?.tags.join(', ')}; words ${states.Ju?.vy.join('|') || 'none'}; heard ${states.Ju?.heard.join(' | ')}); the labels reading C: undetermined (${cWords.join(', ') || 'none'}) are the grahas whose combustion the engine holds open (${open?.join(', ') || 'none'}; ${DIALLED.map((p) => `${p} ${(words[p] ?? []).join('/')}`).join(', ')})`,
      )
      // §9 delta 105 (SCOPE C105): the State column states the known limit, in its head's title and in each open C's
      const head = await stateHead(ctx)
      const juC = await page.evaluate((t) => document.querySelector(`${t} tbody tr[data-graha="Ju"] td[data-col="state"] span.tag[data-tag="C"]`)?.getAttribute('title') ?? null, TABLE)
      const JU_C = `Combust (asta): undetermined. The birth time is unknown, and ${KALAMSHA_DAY_LIMIT}.`
      ctx.check(
        !!head && head.endsWith(`. C: ${KALAMSHA_DAY_LIMIT}`) && (!juOpen || juC === JU_C),
        `§9 delta 105, Birth day under kālāṃśa: the State head's title states the known limit (“${head}”), and Guru's open C (${juOpen ? 'open' : 'not open'}) is titled “${juC}”`,
      )
      // the note under the table states the limit too, the head's words drawn under the State column (§9 delta 105)
      const rawNote = await page.evaluate((sd) => document.querySelector(`${sd} .sy-tnote[data-note="orb"]`)?.textContent ?? null, SIDE)
      const note = rawNote?.replace(/\s+/g, ' ').trim() ?? null
      const NOTE = `Orb in kālāṃśa; From Sun in longitude. C: ${KALAMSHA_DAY_LIMIT}.`
      // its closing parenthesis in no-break spaces, so it never breaks across lines (review 2 of the close-out wave: a line ended `(a`)
      const bound = !!rawNote && rawNote.trimEnd().endsWith('(a\u00a0known\u00a0limit).')
      ctx.check(note === NOTE && bound, `§9 delta 105, Birth day under kālāṃśa: the note under the table reads “${note}”, its “(a known limit)” ${bound ? 'in no-break spaces' : 'breakable'}`)
      await noSpecId(ctx, 'over the birth day under kālāṃśa')
      await ruleSource(ctx, 'over the birth day under kālāṃśa, the default orbs', 'Sūrya Siddhānta 9.6–9.8, 10.1')
      const k = await page.evaluate((card) => {
        const c = document.querySelector(card)
        // each tag's words (§9 delta 56: a chip, no brackets)
        const tags = [...(c?.querySelectorAll('.inst-rule .inst-tag') ?? [])].map((e) => e.textContent.replace(/\s+/g, ' ').trim())
        return { tags, tag: tags.find((t) => /^kālāṃśa (fell back|may fall back)$/.test(t)) ?? null }
      }, `${VIEW} ${CARD}`)
      ctx.check(k.tags.includes('orb kālāṃśa') && k.tag === null, `Birth day under kālāṃśa at Chennai: the rule line's tags read orb kālāṃśa and name no fallback (${k.tags.join(' | ')})`)
      await page.keyboard.press('Escape')
      // State's `C: undetermined` (§9 delta 28): every cell holds its content, each range on one line, at 1440 and 1280
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await settled(ctx, ID)
        const sw = await side(ctx)
        ctx.check(sw.clipped.length === 0 && sw.rngWraps.length === 0 && sw.stWraps.length === 0, `Birth day under kālāṃśa at ${w}: every motion table cell holds its content (${sw.clipped.join('; ') || 'none past its box'}), each From Sun range on one line (${sw.rngWraps.join('; ') || 'all six'}), each State flag on one line (${sw.stWraps.join('; ') || 'all'})`)
        await ctx.shot(`suryantara-unknown-kalamsha-${w}-side`, page.locator(SIDE))
        // the note under the table (§9 delta 105) on the dark surface too (review 2 of the close-out wave, item 10)
        if (w === 1440) {
          await ctx.setTheme('parchment-dark')
          await settled(ctx, ID)
          await ctx.shot('suryantara-unknown-kalamsha-1440-dark-side', page.locator(SIDE))
          await ctx.setTheme('parchment-light')
        }
      }
      await ctx.setWindow(1440, 900)
    } catch (e) {
      // the page as it failed, before the measure is set back
      await ctx.shot('suryantara-unknown-kalamsha-failed', page.locator(VIEW)).catch(() => undefined)
      throw e
    } finally {
      await setMeasure(ctx, 'longitude')
    }
    await toGati(ctx, UNKNOWN)
  })

  await ctx.step('Sūryāntara Dial: a polar place (Tromsø): Ṣaḍbala undefined; under kālāṃśa every graha measured in longitude (§9 delta 13)', async () => {
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo' })
    await ctx.setWindow(1440, 900)
    await toGati(ctx)
    const d = await dial(ctx)
    ctx.check(Object.keys(d.dots).length === 6 && Object.keys(d.labels).length === 6, `Tromsø: the dial is drawn (${Object.keys(d.dots).length} dots, ${Object.keys(d.labels).length} labels)`)
    // review 1 of wave 4: the side panel ended 151 px above the card here
    await sideMeetsCard(ctx, 'Tromsø at 1440')
    const ces = await page.evaluate(emptyCells, [TABLE, 'cheshta'])
    const seven = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
    // the engine's own cause: the SUNRISE_POLAR warning of strength §B3.0 the chart carries, after its first colon
    const cause = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
      const w = r.ok ? r.value.warnings.find((x) => x.code === 'SUNRISE_POLAR' && x.source === 'strength §B3.0') : null
      return w ? w.message.slice(w.message.indexOf(': ') + 2) : null
    }, POLAR)
    const why = `${NO_SHADBALA.birth}${cause}`
    const bad = seven.filter((p) => !(ces[p]?.seen === '—' && ces[p].heard === 'none' && ces[p].why === why))
    ctx.check(!!cause && bad.length === 0, `Tromsø: every Ceṣṭā cell is the empty value, heard “none”, with its reason “${why}” (${bad.map((p) => `${p} ${JSON.stringify(ces[p])}`).join('; ') || 'all seven'})`)
    // §9 delta 43: Śani's cycle runs from March 1995 (CET) through the summer (CEST): the almanac's head names both zones
    // and its title each offset, while the dial's corner names the birth's (CEST)
    await focusGraha(ctx, 'Sa')
    const zt = await page.evaluate((sd) => {
      const e = document.querySelector(`${sd} .sy-alm-zone`)
      return { text: e?.textContent.trim() ?? '', title: e?.getAttribute('title') ?? '' }
    }, SIDE)
    const corner = (await dial(ctx)).caps['cap-zone']
    ctx.check(
      zt.text === 'Times CET, CEST' && zt.title === 'Europe/Oslo: each time is shown in the zone’s offset at that time (CET UTC+01:00, CEST UTC+02:00)' && corner === 'Times CEST',
      `Tromsø: Śani's almanac reads “${zt.text}”, titled “${zt.title}”; the dial's corner “${corner}”`,
    )
    await ctx.shot('suryantara-polar-dst-side', page.locator(SIDE))
    await page.keyboard.press('Escape')
    // §9 delta 43 in Transit, now frozen at 2026-12-13 12:00 UT (the run's now would decide the zone, so only the unit
    // test held it): the corner names the zone at the instant, CET, not the birth's CEST
    await toMode(ctx, 'Transit')
    try {
      await freezeAt(ctx, '2026-12-13T12:00:00Z')
      await page.waitForFunction(([sv, dd]) => (document.querySelector(`${sv} text[data-cap="cap-mode"]`)?.textContent ?? '').includes(dd), [SVG, '2026-12-13'], { timeout: 20_000 })
      await settledFull(ctx)
      const corner = (await dial(ctx)).caps['cap-zone']
      ctx.check(corner === 'Times CET', `Tromsø in Transit at 2026-12-13 12:00 UT: the dial's corner reads “${corner}” (the instant's zone, CET; the birth's is CEST)`)
      // §9 delta 76: in Transit the Ceṣṭā reason is the instant's (the polar night), never the birth's
      const tc = await page.evaluate(emptyCells, [TABLE, 'cheshta'])
      const tBad = seven.filter((p) => !(tc[p]?.seen === '—' && tc[p].why.startsWith(`${NO_SHADBALA.transit}this Vedic day has no `)))
      ctx.check(tBad.length === 0, `Tromsø in Transit at 2026-12-13 12:00 UT (the polar night): every Ceṣṭā cell's reason names the instant and the engine's cause (“${tc.Ju?.why}”${tBad.length ? `; off: ${tBad.map((p) => `${p} ${tc[p]?.why}`).join('; ')}` : ''})`)
    } finally {
      await unfreeze(ctx)
    }
    await toMode(ctx, 'Birth')
    for (const t of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(t)
      await settled(ctx, ID)
      await cardShot(ctx, `suryantara-polar-${t.replace('parchment-', '')}-card`, 1440)
      await ctx.shot(`suryantara-polar-${t.replace('parchment-', '')}-side`, page.locator(SIDE))
    }
    // §9 delta 78: the polar banner dismissed for the shots, the side column keeps the width it has beside a scroll bar
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settledFull(ctx)
      const sw = await sideWidth(ctx)
      ctx.check(Math.abs(sw.w - SIDE_W[w]) < 0.01, `§9 delta 78, Tromsø at ${w} with its banner dismissed: the side column is ${sw.w} px (${SIDE_W[w]}), the workspace ${sw.scrolls ? 'scrolling' : 'not scrolling'}`)
    }
    await ctx.setWindow(1440, 900)
    await settledFull(ctx)
    await ctx.setTheme('parchment-light')
    // kālāṃśa: undefined at 69.65° N for every graha, so each is measured in longitude; SU1 (under the setting) has no asta arc
    await setMeasure(ctx, 'kalamsha')
    try {
      await toGati(ctx, POLAR)
      await measureShown(ctx, 'kālāṃśa')
      await settledFull(ctx)
      const eng = await page.evaluate(async (n) => {
        const api = window.jyotish
        const s = (await api.listCharts()).value.find((c) => c.name === n)
        const file = (await api.loadChart(s.id)).value
        const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
        return r.ok ? ['Sa', 'Ju', 'Ma', 'Ve', 'Me', 'Mo'].filter((p) => r.value.dignity.combustion[p].fellBackToLongitude) : null
      }, POLAR)
      const read = () =>
        page.evaluate(
          ([card, svg, side]) => {
            const c = document.querySelector(card)
            const g = document.querySelector(svg)
            // each tag's words (§9 delta 56: a chip, no brackets); where the line has no room for the tags, the kit's
            // fit ladder moves them to the rule's title, `…; tags: <words> (<its title>); …` (SCOPE C72; kit/rule
            // movedTagsText), and they are read there
            const chips = [...(c?.querySelectorAll('.inst-rule .inst-tag') ?? [])]
            const words = (e) => e.textContent.replace(/\s+/g, ' ').trim()
            const tag = chips.find((e) => words(e) === 'kālāṃśa fell back')
            const whole = (c?.querySelector('.inst-rule .inst-rl-what')?.getAttribute('title') ?? '').replace(/\s+/g, ' ')
            const movedAt = whole.indexOf('; tags: ')
            const moved = movedAt < 0 ? '' : whole.slice(movedAt + '; tags: '.length)
            const KNOWN = ['orb kālāṃśa', 'orb longitude', 'geocentric', 'topocentric', 'kālāṃśa fell back', 'kālāṃśa may fall back']
            const movedTags = KNOWN.filter((w) => moved === w || moved.startsWith(`${w};`) || moved.startsWith(`${w} (`) || moved.includes(`; ${w}`))
            return {
              tags: [...chips.map(words), ...movedTags],
              tagsMoved: movedTags.length > 0,
              fellTitle: tag?.closest('[title]')?.getAttribute('title') ?? /kālāṃśa fell back \((.*)\)$/.exec(moved)?.[1] ?? null,
              orbMarks: g?.querySelectorAll('path.sy-orb').length ?? -1,
              astaArcs: g?.querySelectorAll('path.sy-asta[data-graha]').length ?? -1,
              legend: [...(g?.querySelectorAll('text[data-cap^="cap-leg"]') ?? [])].map((t) => t.textContent),
              tnote: document.querySelector(`${side} .sy-tnote`)?.textContent.replace(/\s+/g, ' ').trim() ?? '',
              orbTitles: Object.fromEntries([...document.querySelectorAll(`${side} tbody tr[data-graha]`)].map((tr) => [tr.dataset.graha, tr.querySelector('td[data-col="orb"] [title]')?.getAttribute('title') ?? ''])),
            }
          },
          [`${VIEW} ${CARD}`, SVG, SIDE],
        )
      const k = await read()
      const names = { Sa: 'Śani', Ju: 'Guru', Ma: 'Maṅgala', Ve: 'Śukra', Me: 'Budha', Mo: 'Candra' }
      ctx.check(!!eng && eng.length === 6, `Tromsø under kālāṃśa: the engine fell back to longitude for ${eng?.join(', ')}`)
      ctx.check(k.tags.includes('orb kālāṃśa') && k.tags.includes('kālāṃśa fell back') && k.legend.join(' | ') === 'vakra (R) | lanes: outer far, inner near | kālāṃśa undefined: no asta arc', `the rule line's tags name the setting's measure in its display word and the fallback (${k.tags.join(' | ')}${k.tagsMoved ? ', moved to the rule\'s title' : ''}) and the legend says kālāṃśa is undefined here (“${k.legend.join(' | ')}”)`)
      ctx.check(k.orbMarks === 0 && k.astaArcs === 0 && !k.legend.some((x) => x.startsWith('asta')), `no orb mark (${k.orbMarks}), no asta arc (${k.astaArcs}) and no asta legend (${k.legend.join(' | ')}) under kālāṃśa`)
      ctx.check(!!eng && !!k.fellTitle && eng.every((p) => k.fellTitle.includes(names[p])) && k.fellTitle.includes('the graha or the Sun does not rise and set here') && !k.fellTitle.includes('tan') && k.tnote === 'Kālāṃśa is undefined here for every graha: each orb is in longitude, as From Sun.', `the tag kālāṃśa fell back names the grahas and the engine's reason (“${k.fellTitle}”), and the note under the table says every orb is in longitude (“${k.tnote}”)`)
      await noSpecId(ctx, 'at Tromsø under kālāṃśa')
      // every orb is applied in longitude here, so the source cites the longitude rule too (§9 delta 104)
      await ruleSource(ctx, 'at Tromsø under kālāṃśa, every graha fallen back to longitude', 'Sūrya Siddhānta 9.6–9.8, 10.1; BPHS 7.28–29 (Santhanam)')
      // the card shot on a page tall enough for Tromsø's card, its legend corner and rule line in
      await cardShot(ctx, 'suryantara-polar-kalamsha-card', 1440)
      await ctx.shot('suryantara-polar-kalamsha-side', page.locator(SIDE))
      // Transit: the tag reads the chart at the instant, as the motion table's Orb cells do
      await toMode(ctx, 'Transit')
      const tk = await read()
      const tableFell = Object.entries(tk.orbTitles)
        .filter(([, t]) => t.includes('kālāṃśa is undefined here'))
        .map(([p]) => p)
      const tagFell = tk.fellTitle ? Object.entries(names).filter(([, n]) => tk.fellTitle.includes(n)).map(([p]) => p) : []
      ctx.check(tableFell.sort().join() === tagFell.sort().join(), `Transit under kālāṃśa: the tag kālāṃśa fell back names what the motion table's Orb cells read at the instant (tag ${tagFell.join(',') || 'none'}; table ${tableFell.join(',') || 'none'})`)
      await noSpecId(ctx, 'in Transit at Tromsø under kālāṃśa')
      await cardShot(ctx, 'suryantara-polar-kalamsha-transit-card', 1440)
      // §9 delta 51: under kālāṃśa every graha waits on the chart at the instant; three → past the prefetched neighbours
      // leave no target while the chart is in flight, and focus rests on the dial's host, never on <body>, then returns to
      // the cursor's target when it lands
      await page.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus()
      const curK = (await dial(ctx)).focus
      const dayK0 = /(\d{4}-\d{2}-\d{2})/.exec((await dial(ctx)).caps['cap-mode'] ?? '')?.[1]
      await page.evaluate((host) => {
        const w = { body: 0, host: 0, frames: 0, on: true }
        window.__syFocusWatch = w
        const tick = () => {
          const a = document.activeElement
          w.frames++
          if (!a || a === document.body) w.body++
          else if (a.matches(host)) w.host++
          if (w.on) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }, `${VIEW} .sy-host`)
      for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
      await settledFull(ctx)
      const fw = await page.evaluate(() => {
        const w = window.__syFocusWatch
        w.on = false
        delete window.__syFocusWatch
        return { body: w.body, host: w.host, frames: w.frames }
      })
      const dK = await dial(ctx)
      const onHit = await page.evaluate((s) => document.activeElement?.matches(`${s} rect.inst-hit`) ? document.activeElement.getAttribute('data-hit') : null, SVG)
      const dayK3 = /(\d{4}-\d{2}-\d{2})/.exec(dK.caps['cap-mode'] ?? '')?.[1]
      const plus3 = dayK0 ? new Date(Date.parse(`${dayK0}T00:00:00Z`) + 3 * 86_400_000).toISOString().slice(0, 10) : null
      ctx.check(
        fw.body === 0 && fw.host > 0 && onHit === curK && dK.focus === curK && Object.keys(dK.dots).length === 6 && dayK3 === plus3,
        `Transit under kālāṃśa: → ×3 (${dayK0} to ${dayK3}) never drops focus to <body> (${fw.body} of ${fw.frames} frames; ${fw.host} on the host while no target stood), and focus is back on the cursor's target (${onHit}, cursor ${curK}) with all six drawn (${Object.keys(dK.dots).length})`,
      )
      // §9 delta 67: a blur in flight (here from the host, where focus rests while the next day's chart is asked) stays
      // a blur when the chart lands; the dial takes focus back only when its own commit took the focused element
      await page.keyboard.press('ArrowRight')
      const inFlight = await page.evaluate((s) => {
        const a = document.activeElement
        const was = a?.matches(`${s} .sy-host`) ? 'host' : a?.matches(`${s} rect.inst-hit`) ? `target ${a.getAttribute('data-hit')}` : (a?.localName ?? 'none')
        if (a instanceof HTMLElement || a instanceof SVGElement) a.blur()
        return was
      }, VIEW)
      await settledFull(ctx)
      const after = await page.evaluate((c) => ({ body: document.activeElement === document.body, inCard: !!document.activeElement?.closest(c), dots: document.querySelectorAll(`${c} circle.sy-dot`).length }), `${VIEW} ${CARD}`)
      ctx.check(
        after.body && !after.inCard && after.dots === 6,
        `Transit under kālāṃśa: → then a blur in flight (focus was on the ${inFlight}) leaves focus off the dial once the chart lands (on <body>: ${after.body}; in the card: ${after.inCard}; ${after.dots} dots drawn)`,
      )
      // Copy as text = the spoken list in Transit under kālāṃśa (review green 2; the no-target state lasts only until the
      // transit chart lands, so the list is read once it has)
      await copyEqualsSpoken(ctx, ID)
      await key(ctx, 'n')
      await toMode(ctx, 'Birth')
    } catch (e) {
      await ctx.shot('suryantara-polar-kalamsha-failed', page.locator(VIEW)).catch(() => undefined)
      throw e
    } finally {
      await setMeasure(ctx, 'longitude')
    }
    await toGati(ctx, REF)
  })

  const away = () => ctx.openTab('Overview')
  const back = () => toGati(ctx)
  const audit = { away, back, keys: ['ArrowDown', 'ArrowUp', 'End', 'Home'], noProbe: 'the dial has no probe: its grahas are its targets (↑/↓, Enter, Space; IN-suryantara §5)' }
  const segmentAway = async () => {
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.evaluate(pickSegment, 'Ṣaḍbala')
    await page.waitForFunction((k) => !window.__verify?.instruments?.[k], ID)
  }
  // T-PERF's scrub is Transit's → over days (the time bar's instant, a new scene each press). Birth has none: ↑ / ↓ move
  // the keyboard cursor and change no scene. The mode is read at each cold mount, so one set of options serves both
  // modes in T-PERF and in the state coverage.
  let transit = false
  const measure = {
    cold: async () => {
      await segmentAway()
      await page.evaluate(pickSegment, 'Gati')
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      await settledFull(ctx)
      transit = await inTransit(ctx)
      return page
    },
    focus: async (p) => p.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus(),
    // §6.8's node budget in every mode and state (review green 2: only Birth's reference was held to it)
    nodes: 600,
    get scrubKey() {
      return transit ? 'ArrowRight' : null
    },
  }

  await ctx.step('Sūryāntara Dial: a refused cycle (1800-06-01): drawn in its refused state, never left pending (§9 delta 50)', async () => {
    // before 1956 the intake asks which clock an Indian birth time was read from: the zone's rules are kept
    const made = newChart(ctx, { name: REFUSED, date: '1 jun 1800', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    const keep = page.getByRole('button', { name: /^Keep UTC/ })
    await Promise.race([made, keep.waitFor({ timeout: 25_000 }).then(() => keep.click())])
    await made
    await ctx.setWindow(1440, 900)
    // toGati waits until no series is pending in the card or the side column: a refused graha lands
    await toGati(ctx)
    const d = await dial(ctx)
    const refused = ['Sa', 'Ju', 'Ma', 'Ve']
    const served = ['Me', 'Mo']
    const note = await page.locator(`${VIEW} ${CARD}`).evaluate((c) => c.textContent.includes('could not be computed'))
    ctx.check(
      DIALLED.every((p) => d.dots[p] !== undefined && !!d.labels[p] && !!d.chevrons[p]) && !note,
      `1800-06-01: all six drawn, each with its label and chevron (${DIALLED.map((p) => `${p} ${d.chevrons[p] ?? 'no chevron'}`).join(', ')}); no failure note (${note})`,
    )
    // review 1 of wave 4: Śukra's 5 px stub here (shot 144)
    await leadersLong(ctx, '1800-06-01 at 1440')
    await sideMeetsCard(ctx, '1800-06-01 at 1440')
    ctx.check(
      refused.every((p) => (d.hits[p] ?? '').endsWith(', beyond ephemeris') && !(d.ticks[p] ?? []).length) && served.every((p) => !(d.hits[p] ?? '').includes('beyond ephemeris') && (d.ticks[p] ?? []).length > 0),
      `1800-06-01: Śani, Guru, Maṅgala and Śukra read beyond ephemeris on plain tracks (no end tick: ${refused.map((p) => `${p} ${(d.ticks[p] ?? []).length}`).join(', ')}); Budha and Candra keep their cycles (${served.map((p) => `${p} ${(d.ticks[p] ?? []).length} ticks`).join(', ')}); “${d.hits.Ve}”`,
    )
    // §9 delta 63: with no graha focused the hub names the refused grahas, its last line `beyond ephemeris`; §9 delta 58:
    // Śukra's lanes are arcs over its reach (paths, not whole circles), open, so the one connector path is Budha's two
    // (each graha's connectors a path of their own, delta 68)
    const lanes = await page.evaluate((s) => {
      const svg = document.querySelector(s)
      const conn = [...(svg?.querySelectorAll('path.sy-conn') ?? [])]
      return { ve: [...(svg?.querySelectorAll('[data-track="Ve"]') ?? [])].map((e) => e.tagName), connOf: conn.map((c) => c.getAttribute('data-graha')).join(), conn: (conn[0]?.getAttribute('d') ?? '').split('M').length - 1 }
    }, SVG)
    const hubNames = d.hub.slice(0, -1).join(' ').split(', ')
    ctx.check(
      d.hub.at(-1) === 'beyond ephemeris' && hubNames.length === 4 && lanes.ve.join() === 'path,path' && lanes.connOf === 'Me' && lanes.conn === 2,
      `1800-06-01: the hub reads “${d.hub.join(' / ')}” (four refused grahas, then beyond ephemeris); Śukra's lanes ${lanes.ve.join(', ')}, connector paths ${lanes.connOf || 'none'} (Budha's alone) with ${lanes.conn} pieces`,
    )
    await focusGraha(ctx, 'Ve')
    const alm = await page.evaluate((sd) => ({ none: document.querySelector(`${sd} .sy-alm-none`)?.textContent.trim() ?? null, rows: document.querySelectorAll(`${sd} .sy-alm-list li`).length }), SIDE)
    const hubVe = (await dial(ctx)).hub
    ctx.check(alm.none === 'beyond ephemeris' && alm.rows === 0 && hubVe.at(-1) === 'beyond ephemeris', `1800-06-01: Śukra's almanac reads “${alm.none}” in place of its rows (${alm.rows}); focused, its readout ends “${hubVe.at(-1)}” (${hubVe.join(' / ')})`)
    // §9 delta 66: the almanac's date column is as wide as its widest date; the zone head (a birthplace clock's
    // `Times UTC+…`) adds no width and wraps within the column, none of it past its box
    await focusGraha(ctx, 'Me')
    const zc = await page.evaluate((sd) => {
      const z = document.querySelector(`${sd} .sy-alm-zone`)
      const whens = [...document.querySelectorAll(`${sd} .sy-alm-list .when`)]
      const textW = (e) => {
        const r = document.createRange()
        r.selectNodeContents(e)
        return r.getBoundingClientRect().width
      }
      const pad = (e) => parseFloat(getComputedStyle(e).paddingLeft) + parseFloat(getComputedStyle(e).paddingRight)
      return {
        text: z?.textContent.trim() ?? '',
        col: whens[0]?.getBoundingClientRect().width ?? 0,
        widest: Math.max(0, ...whens.map((e) => textW(e) + pad(e))),
        zoneW: z?.getBoundingClientRect().width ?? 0,
        past: z ? z.scrollWidth - z.clientWidth : null,
      }
    }, SIDE)
    ctx.check(zc.col > 0 && zc.col <= zc.widest + 0.5 && Math.abs(zc.zoneW - zc.col) <= 0.5 && zc.past !== null && zc.past <= 0.5, `1800-06-01: Budha's almanac's date column ${zc.col.toFixed(1)} px is its widest date's (${zc.widest.toFixed(1)}); the zone head “${zc.text}” stands in it (${zc.zoneW.toFixed(1)} px, ${zc.past} px past its box)`)
    // §9 delta 97: the head row's cells stand on its last baseline, so `Event` and `From Sun` end where the zone head's
    // last line ends (review 1 of wave 4, shot 157: they stood on its first line, over an empty one)
    const heads = await page.evaluate((sd) => [...document.querySelectorAll(`${sd} .sy-alm-cols > span`)].map((e) => ({ text: e.textContent.trim(), bottom: e.getBoundingClientRect().bottom, h: e.getBoundingClientRect().height })), SIDE)
    const lowest = Math.max(...heads.map((x) => x.bottom))
    ctx.check(
      heads.length === 3 && heads.every((x) => Math.abs(x.bottom - lowest) <= 0.5),
      `§9 delta 97, 1800-06-01: the almanac's head cells end on one line (${heads.map((x) => `${x.text} ${x.h} px tall, ${(lowest - x.bottom).toFixed(1)} px above the lowest`).join('; ')})`,
    )
    await ctx.shot('suryantara-refused-1800-zone-side', page.locator(SIDE))
    await page.keyboard.press('Escape')
    await copyEqualsSpoken(ctx, ID)
    await cardShot(ctx, 'suryantara-refused-1800-card', 1440)
    await ctx.shot('suryantara-refused-1800-side', page.locator(SIDE))
    await toGati(ctx, REF)
  })

  await ctx.step('Sūryāntara Dial: the host takes no Enter or Space and is named (§9 delta 65); Transit within 60 days of the ephemeris’s ends draws every graha (§9 delta 57)', async () => {
    await toGati(ctx, REF)
    await toMode(ctx, 'Birth')
    await page.keyboard.press('Escape')
    // a click on the card's blank part (the drawing's left edge, clear of the bezel) focuses the host: a group named for
    // the dial; Space and Enter there select no graha (§5: they act on the focused graha only)
    const box = await page.locator(SVG).boundingBox()
    await page.mouse.click(box.x + 3, box.y + box.height / 2)
    const pressed = () => page.evaluate((sv) => [...document.querySelectorAll(`${sv} rect.inst-hit[data-hit]`)].filter((h) => h.getAttribute('aria-pressed') === 'true').map((h) => h.dataset.hit), SVG)
    const host = await page.evaluate((h) => {
      const a = document.activeElement
      return { on: !!a?.matches(h), role: a?.getAttribute('role') ?? null, name: a?.getAttribute('aria-label') ?? null }
    }, `${VIEW} .sy-host`)
    const before = await pressed()
    await page.keyboard.press(' ')
    await page.keyboard.press('Enter')
    await settledFull(ctx)
    const after = await pressed()
    // §9 delta 79: the host is named by the dial's instant, its mode line, not the region's title again
    const modeCap = (await dial(ctx)).caps['cap-mode']
    ctx.check(host.on && host.role === 'group' && host.name === modeCap && host.name.startsWith('Birth · ') && before.length === 0 && after.length === 0, `a click on the card's blank part focuses the host (${host.on}: role ${host.role}, named “${host.name}”, the mode line “${modeCap}”); Space and Enter there press no graha (before ${before.join(',') || 'none'}, after ${after.join(',') || 'none'})`)
    // IQ's VoiceOver pass: the card's accessibility tree with the host focused, at Birth
    console.log(`S16 axTree Birth, the host focused:\n${await axTree(ctx, ID)}`)
    await toMode(ctx, 'Transit')
    await key(ctx, 'n')
    console.log(`S16 axTree Transit:\n${await axTree(ctx, ID)}`)
    await page.keyboard.press('Escape')
    // each instant within 60 days of an end (Transit at now, now frozen there): the windows are clamped and served, so
    // every graha stands, the refused ones on their tracks with SU2's sense, and no series fails
    const cases = [
      { at: '2399-11-20T12:00:00Z', day: '2399-11-20', refused: ['Ju', 'Ma', 'Ve', 'Me'], lanes: { Ve: 'far side', Me: 'near side' }, sense: { Ve: 'east', Me: 'west' } },
      { at: '1800-02-15T12:00:00Z', day: '1800-02-15', refused: ['Sa', 'Ju', 'Ma', 'Ve', 'Me'], lanes: { Ve: 'far side', Me: 'far side' }, sense: { Ve: 'east', Me: 'east' } },
    ]
    try {
      for (const c of cases) {
        await freezeAt(ctx, c.at)
        await page.waitForFunction(([sv, dd]) => (document.querySelector(`${sv} text[data-cap="cap-mode"]`)?.textContent ?? '').includes(dd), [SVG, c.day], { timeout: 20_000 })
        await settledFull(ctx)
        const d = await dial(ctx)
        const note = await page.locator(`${VIEW} ${CARD}`).evaluate((e) => e.textContent.includes('could not be computed'))
        const refusedNow = DIALLED.filter((p) => (d.hits[p] ?? '').endsWith(', beyond ephemeris'))
        const laneOff = Object.entries(c.lanes).filter(([p, l]) => !(d.hits[p] ?? '').includes(`, ${l},`) || d.chevrons[p] !== c.sense[p])
        ctx.check(
          DIALLED.every((p) => d.dots[p] !== undefined && !!d.labels[p] && !!d.chevrons[p]) && !note && refusedNow.join() === c.refused.join() && laneOff.length === 0 && d.hub.at(-1) === 'beyond ephemeris',
          `S16-A4 (ruling C65: an instant outside coverage reached through the bus is refused and stated): Transit at ${c.at}: all six drawn with their labels and chevrons (${DIALLED.map((p) => `${p} ${d.chevrons[p] ?? 'none'}`).join(', ')}); refused ${refusedNow.join(', ')} (want ${c.refused.join(', ')}); Budha and Śukra ${Object.entries(c.lanes).map(([p, l]) => `${p} ${l} ${c.sense[p]}`).join(', ')}${laneOff.length ? ` (off: ${laneOff.map(([p]) => d.hits[p]).join(' | ')})` : ''}; the hub ends “${d.hub.at(-1)}”; no failure note (${note})`,
        )
        await copyEqualsSpoken(ctx, ID)
        await cardShot(ctx, `suryantara-edge-${c.day}-card`, 1440)
      }
      // §9 delta 88 (SCOPE C90): the tab's instant is held to [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT, so a step
      // out of it is refused: the dial stays where it was and the app says DATE_RANGE_MESSAGE, never the dial's own
      // `Transit · …` for an instant it does not show. §9 delta 75 (S16-A4, ruling C65): an instant the bus holds whose
      // chart the engine refuses (now, with the clock outside the range) is stated: no request, no graha drawn, nothing
      // pending; the hub lists the six beyond ephemeris, the note under the table and the cells give the range, the host is
      // named for it; ← brings the dial back inside the range (review 1 of wave 3: 2399-12-15 and 2400-01-10 stayed
      // pending for good)
      const RANGE_SAID = 'Dates from 1 February 1800 to 30 November 2399 are supported.'
      const LIVE = '.visually-hidden[aria-live="polite"][role="status"]'
      // every text the live region takes from here on, once it has stood still for the shell's debounce (250 ms) and two
      // frames: a step before (the accepted ← / →, N, Copy as text) announces 250 ms after it, then clears the region
      // and sets it on the next frame (state.tsx `announce`), and those words would otherwise be heard as the next
      // press's (review 2 of wave 4: the accepted → to 2399-11-30 fell inside the refused press's window)
      const hearFrom = () =>
        page.evaluate(
          (sel) =>
            new Promise((done) => {
              const el = document.querySelector(sel)
              const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
              let last = performance.now()
              const quiet = new MutationObserver(() => (last = performance.now()))
              if (el) quiet.observe(el, { childList: true, characterData: true, subtree: true })
              const until = performance.now() + 5000
              const tick = async () => {
                const from = performance.now()
                await frames()
                if (from - last < 260 && performance.now() < until) return void setTimeout(tick, 50)
                quiet.disconnect()
                window.__syLiveObs?.disconnect()
                window.__syLive = []
                window.__syLiveObs = new MutationObserver(() => window.__syLive.push((el?.textContent ?? '').trim()))
                if (el) window.__syLiveObs.observe(el, { childList: true, characterData: true, subtree: true })
                done(null)
              }
              void tick()
            }),
          LIVE,
        )
      // what was heard: every word the region took after the press, once it took some and the debounce (250 ms) and a
      // frame have passed with no other
      const heardSince = async () => {
        await page.waitForFunction(() => (window.__syLive ?? []).some((t) => t !== ''), null, { timeout: 5000 }).catch(() => null)
        await page.waitForTimeout(600)
        return page.evaluate(() => {
          window.__syLiveObs?.disconnect()
          return [...new Set((window.__syLive ?? []).filter((t) => t !== ''))]
        })
      }
      const capMode = (dd) => page.waitForFunction(([sv, x]) => (document.querySelector(`${sv} text[data-cap="cap-mode"]`)?.textContent ?? '').includes(x), [SVG, dd], { timeout: 20_000 })
      // §9 delta 81: the range as the instants it is, in the dial's zone (Chennai, Asia/Kolkata: in 1800 the tzdb's
      // +05:53:28, Kolkata's local mean time; IST in 2399)
      const BEYOND_NOTE = 'Beyond the ephemeris: charts are computed from 1800-02-01 05:53:28 UTC+05:53:28 until 2399-12-01 05:30 IST.'
      const onHost = async (k, n = 1) => {
        for (let i = 0; i < n; i++) await page.keyboard.press(k)
      }
      const beyondFacts = () =>
        page.evaluate(
          ([card, side, host, table]) => {
            const c = document.querySelector(card)
            const sd = document.querySelector(side)
            const h = document.querySelector(host)
            const why = {}
            for (const tr of document.querySelector(table)?.querySelectorAll('tbody tr[data-graha]') ?? [])
              why[tr.dataset.graha] = [...tr.querySelectorAll('td[data-col]')].map((td) => td.querySelector('[title]')?.getAttribute('title') ?? `${td.dataset.col}: ${td.textContent.trim()}`)
            return {
              pending: [c, sd].reduce((n, e) => n + (e?.querySelectorAll('[data-pending]').length ?? 0), 0),
              orbs: c?.querySelectorAll('svg.inst-svg .sy-orb').length ?? -1,
              note: sd?.querySelector('.sy-tnote[data-note="beyond"]')?.textContent.trim() ?? null,
              failed: (c?.textContent ?? '').includes('could not be computed'),
              hostName: h?.getAttribute('aria-label') ?? '',
              hostFocused: document.activeElement === h,
              legend: c?.querySelectorAll('svg.inst-svg text[data-cap^="cap-leg"]').length ?? -1,
              checks: c?.querySelectorAll('.inst-rl-chk').length ?? -1,
              why,
            }
          },
          [`${VIEW} ${CARD}`, SIDE, `${VIEW} .sy-host`, TABLE],
        )
      // `focused`: the dial's own key took its target away, so the focus rests on the host (§9 delta 51); a clock that
      // moved leaves it where it was
      const checkBeyond = async (day, focused = true) => {
        await capMode(day)
        await settledFull(ctx)
        const d = await dial(ctx)
        const b = await beyondFacts()
        const names = d.hub.slice(0, -1).join(' ').split(', ')
        const cellsOff = DIALLED.filter((p) => !(b.why[p] ?? []).every((t) => t === BEYOND_NOTE))
        ctx.check(
          Object.keys(d.dots).length === 0 && Object.keys(d.hits).length === 0 && b.orbs === 0 && b.pending === 0 && !b.failed && d.hub.at(-1) === 'beyond ephemeris' && names.length === 6 && b.note === BEYOND_NOTE && cellsOff.length === 0 && b.hostName.endsWith(': beyond ephemeris') && b.hostName.startsWith('Transit · ') && (b.hostFocused || !focused),
          `S16-A4, §9 deltas 75, 81, 82: Transit at ${day} is beyond the charts: ${Object.keys(d.dots).length} dots, ${Object.keys(d.hits).length} targets, ${b.orbs} orb marks, ${b.pending} pending areas, failure note ${b.failed}; the hub reads “${d.hub.join(' / ')}”; the note “${b.note}”; every dialled graha's cells carry the range${cellsOff.length ? ` (off: ${cellsOff.map((p) => `${p} ${(b.why[p] ?? []).join(' | ')}`).join('; ')})` : ''}; the host, focused (${b.hostFocused}${focused ? '' : ', not asked'}), is named “${b.hostName}”`,
        )
        // §9 delta 95: no legend row keys what is not drawn, and the rule line carries no check
        ctx.check(b.legend === 0 && b.checks === 0, `§9 delta 95: Transit at ${day}, beyond the charts, draws ${b.legend} legend rows and its rule line carries ${b.checks} checks`)
        await copyEqualsSpoken(ctx, ID)
        await page.locator(`${VIEW} .sy-host`).focus()
      }
      const checkDrawn = async (day, how) => {
        await capMode(day)
        await settledFull(ctx)
        const d = await dial(ctx)
        const b = await beyondFacts()
        ctx.check(DIALLED.every((p) => d.dots[p] !== undefined && !!d.labels[p]) && b.note === null && !b.failed, `S16-A4, §9 delta 75: ${how} Transit at ${day} is inside the charts: all six drawn (${Object.keys(d.dots).join(', ')}), no beyond note (${b.note}), no failure note (${b.failed})`)
      }
      // a refused step (§9 delta 88): the instant stays, the six stay drawn, the focus stays on its target, and the live
      // region says the range alone, never the `Transit · …` of the instant refused
      const checkRefused = async (day, how) => {
        const heard = await heardSince()
        await settledFull(ctx)
        const d = await dial(ctx)
        const mode = d.caps['cap-mode'] ?? ''
        const onTarget = await page.evaluate((sv) => document.activeElement?.matches(`${sv} rect.inst-hit`) ?? false, SVG)
        ctx.check(
          heard.length === 1 && heard[0] === RANGE_SAID && mode.includes(day) && DIALLED.every((p) => d.dots[p] !== undefined && !!d.labels[p]) && onTarget,
          `SCOPE C90, §9 delta 88: ${how} is refused: the dial stays at “${mode}” with all six drawn (${Object.keys(d.dots).join(', ')}), the focus on its target (${onTarget}), and the live region says only “${heard.join(' | ')}”`,
        )
      }
      const pressOn = async (k) => {
        await page.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus()
        await hearFrom()
        await page.keyboard.press(k)
      }
      await freezeAt(ctx, '2399-11-29T12:00:00Z')
      await checkDrawn('2399-11-29', 'now at')
      await key(ctx, 'ArrowRight')
      await checkDrawn('2399-11-30', '→ to')
      await pressOn('ArrowRight')
      await checkRefused('2399-11-30', '→ from 2399-11-30 12:00 UT to 2399-12-01 12:00 UT')
      // a step that ends inside the range by a minute is taken (IR-SU Request 23, §9 delta 88): from now at 2399-11-29
      // 23:59:00 UT (2399-11-30 05:29 IST), → to 2399-11-30 23:59:00 UT (2399-12-01 05:29 IST)
      await freezeAt(ctx, '2399-11-29T23:59:00Z')
      await key(ctx, 'n')
      await checkDrawn('2399-11-30 05:29', 'now at')
      await key(ctx, 'ArrowRight')
      await checkDrawn('2399-12-01 05:29', '→ from 2399-11-29 23:59:00 UT to 2399-11-30 23:59:00 UT, taken:')
      // the clock outside the range: now is 2399-12-01 00:00:00 UT, the first instant the engine charts no more, and N
      // returns the dial to it; the dial's key took its target away, so the host holds the focus
      await freezeAt(ctx, '2399-12-01T00:00:00Z')
      await key(ctx, 'n')
      await checkBeyond('2399-12-01 05:30')
      await cardShot(ctx, 'suryantara-beyond-2399-12-01-card', 1440)
      await ctx.shot('suryantara-beyond-2399-12-01-side', page.locator(SIDE))
      // §9 delta 84: with no target standing, the host is the dial's one Tab stop: Tab from the last stop before it
      // reaches it, and ← from there brings the dial back inside the range
      const tabIn = await page.evaluate((h) => {
        const host = document.querySelector(h)
        // the page's Tab stops in order: a radio group is one stop, its checked radio
        const stops = [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].filter(
          (e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length > 0 && !(e.type === 'radio' && !e.checked) && !e.closest('[inert], [aria-hidden="true"]'),
        )
        const i = host ? stops.indexOf(host) : -1
        const before = i > 0 ? stops[i - 1] : null
        before?.focus()
        return { hostStop: host?.getAttribute('tabindex') ?? null, targets: host ? host.querySelectorAll('svg [tabindex="0"]').length : -1, at: i, before: before ? `${before.localName}${before.getAttribute('aria-label') ? ` “${before.getAttribute('aria-label')}”` : ''}` : null }
      }, `${VIEW} .sy-host`)
      if (tabIn.before) await page.keyboard.press('Tab')
      const reached = await page.evaluate((h) => document.activeElement === document.querySelector(h), `${VIEW} .sy-host`)
      ctx.check(
        tabIn.hostStop === '0' && tabIn.targets === 0 && tabIn.at > 0 && reached,
        `S16-A4, §9 delta 84: beyond the charts the host is the dial's one Tab stop (tabindex ${tabIn.hostStop}, ${tabIn.targets} targets with tabindex 0), and Tab from the stop before it (${tabIn.before}) reaches it (${reached})`,
      )
      if (!reached) await page.locator(`${VIEW} .sy-host`).focus()
      await onHost('ArrowLeft')
      await checkDrawn('2399-11-30', '← from the host, reached by Tab, to')
      const backOn = await page.evaluate((h) => ({ host: document.querySelector(h)?.getAttribute('tabindex') ?? null, targets: document.querySelectorAll(`${h} svg [tabindex="0"]`).length }), `${VIEW} .sy-host`)
      ctx.check(backOn.host === '-1' && backOn.targets === 1, `§9 delta 84: back inside the range the cursor's target is the one Tab stop again (host tabindex ${backOn.host}, ${backOn.targets} target)`)
      // C90's bound itself: → from the last day's midnight asks for 2399-12-01 00:00:00 UT, the first instant refused
      await pressOn('ArrowRight')
      await checkRefused('2399-11-30', '→ from 2399-11-30 00:00:00 UT to 2399-12-01 00:00:00 UT')
      // N back to now, beyond the range; → there is refused too and leaves the dial as it stood
      await key(ctx, 'n')
      await checkBeyond('2399-12-01')
      await hearFrom()
      await onHost('ArrowRight')
      const heardBeyond = await heardSince()
      await checkBeyond('2399-12-01')
      ctx.check(heardBeyond.length === 1 && heardBeyond[0] === RANGE_SAID, `SCOPE C90, §9 delta 88: → from the host beyond the range is refused and says only “${heardBeyond.join(' | ')}”`)
      // past the ephemeris's own end (JD 2597641.493), where the IPC validator refuses every request: the dial asks none
      // (the instant is now, so the clock moves it)
      await freezeAt(ctx, '2400-01-10T12:00:00Z')
      await checkBeyond('2400-01-10', false)
      await cardShot(ctx, 'suryantara-beyond-2400-01-10-card', 1440)
      // the other end: the first instant charted, ← from it refused (the instant stays now)
      await freezeAt(ctx, '1800-02-01T00:00:00Z')
      await checkDrawn('1800-02-01', 'now at')
      await pressOn('ArrowLeft')
      await checkRefused('1800-02-01', '← from 1800-02-01 00:00:00 UT to 1800-01-31 00:00:00 UT')
      // a step that ends outside the range by a minute is refused, and one that ends on its first instant is taken
      // (IR-SU Request 23, §9 delta 88), each from now: ← from 1800-02-01 23:59:00 UT (1800-02-02 05:52:28 in the
      // zone's +05:53:28) to 1800-01-31 23:59:00 UT, refused; ← from 1800-02-02 00:00:00 UT to 1800-02-01 00:00:00 UT
      // (1800-02-01 05:53:28), taken
      await freezeAt(ctx, '1800-02-01T23:59:00Z')
      await checkDrawn('1800-02-02 05:52', 'now at')
      await pressOn('ArrowLeft')
      await checkRefused('1800-02-02 05:52', '← from 1800-02-01 23:59:00 UT to 1800-01-31 23:59:00 UT')
      await freezeAt(ctx, '1800-02-02T00:00:00Z')
      await checkDrawn('1800-02-02 05:53', 'now at')
      await key(ctx, 'ArrowLeft')
      await checkDrawn('1800-02-01 05:53', '← from 1800-02-02 00:00:00 UT to 1800-02-01 00:00:00 UT, taken:')
      await key(ctx, 'n')
      // the clock 30 s before the range: 1800-01-31 23:59:30 UT, 1800-02-01 05:52:58 in the zone's +05:53:28, a local date
      // the note says is computed from 05:53:28 (§9 delta 81); → from the host brings the dial inside
      await freezeAt(ctx, '1800-01-31T23:59:30Z')
      await checkBeyond('1800-02-01 05:52', false)
      await onHost('ArrowRight')
      await checkDrawn('1800-02-02', '→ from the host, a minute before the range, to')
    } finally {
      await unfreeze(ctx)
    }
    await toGati(ctx)
    await key(ctx, 'n')
    await toMode(ctx, 'Birth')
  })

  await ctx.step('Sūryāntara Dial: T-A11Y under Increase Contrast (I6) and the collapsed card (T-TRAD)', async () => {
    // the High contrast themes and the OS's prefers-contrast: more: the drawing audited clean (no overlap, clip, crossing
    // or small type), one Tab stop, a visible ring on each key's target
    const contrast = async (what, set, reset, w, shot) => {
      await set()
      await ctx.setWindow(w, 900)
      await toGati(ctx, REF)
      const e = await registry(ctx, ID)
      ctx.check(
        e.overlaps === 0 && e.clipped === 0 && e.crossings === 0 && e.small === 0 && e.problems.length === 0,
        `${what} at ${w}: ${e.texts} texts, ${e.strokes} strokes, 0 overlaps / clipped / crossings / small (${e.overlaps}, ${e.clipped}, ${e.crossings}, ${e.small})${e.problems.length ? `; ${e.problems.slice(0, 3).join('; ')}` : ''}`,
      )
      // §9 delta 61: a vakra arc's dashes stand apart from its track: the two inks differ (here the arc's is --text-1, the
      // track's --line), and so in the legend's key
      const ink = await page.evaluate((sv) => {
        const svg = document.querySelector(sv)
        const st = (sel) => {
          const e = svg?.querySelector(sel)
          return e ? getComputedStyle(e).stroke : null
        }
        return { trk: st('.sy-trk:not(.sy-focus-trk)'), vak: st('.sy-vak[data-graha]'), key: st('line.sy-vak'), conn: st('.sy-conn:not(.sy-focus-conn)') }
      }, SVG)
      ctx.check(!!ink.trk && !!ink.vak && ink.trk !== ink.vak && ink.key === ink.vak, `${what} at ${w}: a vakra arc's ink (${ink.vak}) and its key's (${ink.key}) stand apart from the tracks' (${ink.trk})`)
      // §9 delta 77: Budha's and Śukra's connectors take their lanes' ink
      ctx.check(!!ink.conn && ink.conn === ink.trk, `${what} at ${w}: the lanes' connectors (${ink.conn}) take the tracks' ink (${ink.trk})`)
      await a11yTabStops(ctx, ID, `${what} at ${w}`)
      await page.locator(`${SVG} rect.inst-hit[tabindex="0"]`).focus()
      await focusSweep(ctx, ID, audit.keys, `${what} at ${w}`)
      await cardShot(ctx, shot, w)
      await reset()
      await ctx.setWindow(1440, 900)
      await toGati(ctx, REF)
    }
    await contrast('the High contrast light theme', () => ctx.setTheme('hc-light'), () => ctx.setTheme('parchment-light'), 1440, 'suryantara-contrast-1440-hc-light-card')
    await contrast('the High contrast dark theme', () => ctx.setTheme('hc-dark'), () => ctx.setTheme('parchment-light'), 1280, 'suryantara-contrast-1280-hc-dark-card')
    await contrast(
      'Increase Contrast in the OS (prefers-contrast: more) under the light theme',
      () => page.emulateMedia({ contrast: 'more' }),
      () => page.emulateMedia({ contrast: 'no-preference' }),
      1440,
      'suryantara-contrast-1440-os-light-card',
    )
    // collapsing the card is kept for this view (the surface: every chart tab's Gati) over a view switch and a tab
    // switch, and the side column (the motion table, the almanac) stands as it stood, in its place: each box from the
    // grid's corner, so the workspace's scroll, which a tab switch puts back, does not count as a move
    const sideNow = () =>
      page.evaluate(
        ([card, side, grid]) => {
          const o = document.querySelector(grid)?.getBoundingClientRect() ?? { x: 0, y: 0 }
          const box = (e) => {
            const b = e?.getBoundingClientRect()
            return b ? `${Math.round(b.x - o.x)},${Math.round(b.y - o.y)} ${Math.round(b.width)}×${Math.round(b.height)}` : 'none'
          }
          const text = (e) => e?.textContent.replace(/\s+/g, ' ').trim() ?? ''
          const sd = document.querySelector(side)
          return {
            side: box(sd),
            table: `${box(sd?.querySelector('table.sy-table'))} ${text(sd?.querySelector('table.sy-table'))}`,
            almanac: `${box(sd?.querySelector('.sy-alm'))} ${text(sd?.querySelector('.sy-alm'))}`,
            card: box(document.querySelector(card)),
            overflow: sd ? sd.scrollWidth - sd.clientWidth : null,
          }
        },
        [`${VIEW} ${CARD}`, SIDE, `${VIEW} .sy-grid`],
      )
    const col = page.locator(`${VIEW} ${CARD} .inst-col`)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toGati(ctx, REF)
      const open = await sideNow()
      await col.click()
      await page.locator(`${VIEW} ${CARD} .inst-col[aria-expanded="false"]`).waitFor()
      const shut = await sideNow()
      // where two readings differ: the first differing place, with its context in each
      const differs = (a, b) => {
        if (a === b) return ''
        let i = 0
        while (i < a.length && a[i] === b[i]) i++
        return `“…${a.slice(Math.max(0, i - 30), i + 30)}…” ≠ “…${b.slice(Math.max(0, i - 30), i + 30)}…”`
      }
      // I1: collapsed, the card is a 48 px rail at the card's height with its title, and the companion stands as it
      // stood (§9 delta 54: a shorter rail stopped the view's scroll, and its gutter went to the side column)
      const [railW, railH] = shut.card.split(' ')[1].split('×').map(Number)
      const openH = Number(open.card.split('×')[1])
      const off = [differs(open.side, shut.side), differs(open.table, shut.table), differs(open.almanac, shut.almanac)].filter(Boolean)
      ctx.check(railW === 48 && railH === openH && off.length === 0 && shut.overflow <= 0, `${w}: collapsed, the card is a ${railW} × ${railH} px rail (open ${open.card}) and the side column, the motion table and the almanac stand as they stood (${off.join('; ') || shut.side}; overflow ${shut.overflow})`)
      await ctx.shot(`suryantara-collapsed-${w}`, page.locator(VIEW))
      await ctx.openTab('Overview')
      await ctx.tab('Strength').click()
      const afterView = await page.locator(`${VIEW} ${CARD} .inst-col`).getAttribute('aria-expanded')
      await chartTab(ctx, startedOn).click()
      await page.locator('.chart-header .chart-name', { hasText: startedOn }).waitFor()
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      const otherTab = await page.locator(`${VIEW} ${CARD} .inst-col`).getAttribute('aria-expanded')
      await chartTab(ctx, REF).click()
      await page.locator('.chart-header .chart-name', { hasText: REF }).waitFor()
      const backTab = await page.locator(`${VIEW} ${CARD} .inst-col`).getAttribute('aria-expanded')
      ctx.check(afterView === 'false' && otherTab === 'false' && backTab === 'false', `${w}: the collapse is kept for the Gati surface: over a view switch (expanded ${afterView}), on ${startedOn}'s Gati (${otherTab}) and back (${backTab})`)
      await page.locator(`${VIEW} ${CARD} .inst-col`).click()
      await settledFull(ctx)
      const again = await sideNow()
      ctx.check(again.table === open.table && again.side === open.side && again.card === open.card, `${w}: expanded again, the card and the side column are as before (${again.card}; ${again.side})`)
    }
    await ctx.setWindow(1440, 900)
    await toGati(ctx, REF)
  })

  await ctx.step('Sūryāntara Dial: T-AUDIT, Copy as text, T-IDLE, T-PERF (S16-A5), the cold view switch (R-R)', async () => {
    await toGati(ctx, REF)
    await auditInstrument(ctx, ID, audit)
    await toGati(ctx)
    await copyEqualsSpoken(ctx, ID)
    await idle(ctx, ID)
    // T-IDLE across a minute boundary (§9 delta 64): the app's clock moves a minute (now frozen at :30 s, then a minute
    // on; each freeze is read at once) and outside Transit at now the card commits nothing; in Transit at now the dial
    // moves (I5), so the watch sees what it is there to see
    const minute = async () => {
      await page.evaluate((c) => {
        window.__syMut = []
        window.__syMo = new MutationObserver((l) => window.__syMut.push(...l.map((m) => `${m.target.nodeName}.${m.target.getAttribute?.('class') ?? ''} ${m.type} ${m.attributeName ?? ''}`)))
        window.__syMo.observe(document.querySelector(c), { subtree: true, childList: true, attributes: true, characterData: true })
      }, `${VIEW} ${CARD}`)
      const t = Date.parse('2031-03-01T10:00:30Z')
      await freezeAt(ctx, new Date(t).toISOString())
      await page.waitForTimeout(300)
      await freezeAt(ctx, new Date(t + 60_000).toISOString())
      await page.waitForTimeout(600)
      const muts = await page.evaluate(() => {
        window.__syMo.disconnect()
        const m = window.__syMut
        delete window.__syMo
        delete window.__syMut
        return m
      })
      await unfreeze(ctx)
      await settledFull(ctx)
      return muts
    }
    const mb = await minute()
    ctx.check(mb.length === 0, `T-IDLE in Birth: the clock's minute changes nothing in the card (${mb.length} mutations${mb.length ? `: ${[...new Set(mb)].slice(0, 4).join('; ')}` : ''})`)
    // Copy as text = the spoken list under Devanagari labels (review green 2)
    const labelGroup = page.getByRole('radiogroup', { name: 'Label language' })
    let labelsWere = null
    await ctx.openTab('Overview')
    for (const n of ['English', 'IAST', 'देवनागरी']) if (await labelGroup.getByRole('radio', { name: n, exact: true }).isChecked()) labelsWere = n
    await ctx.setMode('hi')
    await toGati(ctx)
    await copyEqualsSpoken(ctx, ID)
    await ctx.openTab('Overview')
    if (labelsWere) await labelGroup.getByRole('radio', { name: labelsWere, exact: true }).click()
    await toGati(ctx)
    const pb = await perf(ctx, ID, measure)
    for (const [w, r] of Object.entries(pb ?? {})) console.log(`S16 perf Birth ${w}: ${JSON.stringify(r)}`)
    await toGati(ctx)
    await toMode(ctx, 'Transit')
    await copyEqualsSpoken(ctx, ID)
    const mt = await minute()
    ctx.check(mt.length > 0, `T-IDLE's minute watch in Transit at now sees the dial move (${mt.length} mutations)`)
    const pt = await perf(ctx, ID, measure)
    for (const [w, r] of Object.entries(pt ?? {})) console.log(`S16 perf Transit ${w}: ${JSON.stringify(r)}`)
    await toGati(ctx)
    await key(ctx, 'n')
    // the view switch in each mode, with its own named exceptions (INSTRUMENTS-PORT §6.8): Transit's, Birth's and, on the
    // unknown-time chart, Birth day's (its motion table's From Sun among them, read in the companion). Every run is a
    // first mount of the dial (SCOPE C59): the Ṣaḍbala segment unmounts it (the Strength view renders one segment) and
    // the press picks Gati, the dial's only first mount in the app (§9 delta 89: the view's key 5 into a Strength on Gati
    // shows the mount an <Activity> keeps). The kit's freshTab opens a tab afresh on Strength · Gati (its sub option,
    // C59's hook), on which delta 85's case runs.
    await freshTab(ctx, REF, { section: 'strength', sub: 'gati' })
    const segOn = await page.evaluate(() => {
      const group = [...document.querySelectorAll('[role="radiogroup"][aria-label="Strength view"]')].find((g) => g.offsetParent !== null)
      return [...(group?.querySelectorAll('label') ?? [])].find((l) => l.querySelector('input')?.checked)?.textContent.trim() ?? null
    })
    ctx.check(segOn === 'Gati', `C59's hook (§9 delta 89): a tab opened afresh on Strength · Gati (the kit's freshTab with its sub option) shows the segment “${segOn}”`)
    await toGati(ctx, REF)
    // §9 delta 85: focus makes a target the cursor, and the keys act from it: a target focused by a script (as by a
    // pointer or the accessibility tree, not by the arrows) is chosen by Enter, and is the one Tab stop
    {
      const was = await dial(ctx)
      const p = DIALLED.find((x) => x !== was.focus && was.hits[x] !== undefined)
      await page.locator(`${SVG} rect.inst-hit[data-hit="${p}"]`).focus()
      await page.keyboard.press('Enter')
      await page.waitForFunction(([sv, g]) => document.querySelector(`${sv} rect.inst-hit[data-hit="${g}"]`)?.getAttribute('aria-pressed') === 'true', [SVG, p], { timeout: 5000 }).catch(() => null)
      const now = await dial(ctx)
      const pressed = Object.keys(now.roles).filter((x) => now.roles[x] === 'button true')
      const focused = await page.evaluate((sv) => document.activeElement?.closest(sv) ? document.activeElement.getAttribute('data-hit') : null, SVG)
      ctx.check(
        p !== undefined && pressed.join() === p && now.focus === p && focused === p,
        `§9 delta 85: ${p} focused by a script (the cursor was ${was.focus}) and Enter: ${pressed.join(', ') || 'none'} pressed, the Tab stop ${now.focus}, the focus ${focused}`,
      )
      await page.keyboard.press('Escape')
      await page.waitForFunction((sv) => !document.querySelector(`${sv} [data-selected]`), SVG)
    }
    // the tab opened afresh keeps no dial state: back to Transit at now for Transit's switch
    await toMode(ctx, 'Transit')
    await key(ctx, 'n')
    // The kit holds the prefetcher and empties the cache of what no mounted series reads after each run's `cold` (IK.md
    // §16). Transit's runs also move now
    // 1,000 days past the run before's (Transit at now; wrapped inside the charts' range, below), so its transit chart is
    // never one another view keeps, and the
    // step holds that each run asked its transit chart after the press and had a series pending at its first paint.
    // the showing card's pending series at the first frame the dial is mounted again
    const watchPending = () =>
      page.evaluate(([k, card]) => {
        window.__syPend = null
        const tick = () => {
          if (window.__verify?.instruments?.[k]) window.__syPend = document.querySelector(card)?.querySelectorAll('[data-pending]').length ?? 0
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }, [ID, `${VIEW} ${CARD}`])
    // the companion: the motion table and the almanac beside the card, whose pending cells are the same series' (the
    // grahas' SU1 calls, and Birth day's From Sun); in Transit the cells that read the transit chart too, timed to §6.8's
    // figure for it (TRANSIT_EXCEPTIONS)
    const switchOpts = (exceptions, cold = segmentAway) => ({
      cold,
      // the load on engine host B: the kit sends the requests it is given and holds host B busy at the press
      busyHostB: () => hostBLoad(ctx, REF),
      press: () => page.evaluate(watchLanding, true),
      exceptions,
      companion: SIDE,
    })
    // S16-A1 (§9 delta 72): in every run the six came in one commit: each state of the drawing from the press held none
    // of them or all six, each with its mark, its label and its chevron (a superscript only on a label)
    const SIX = [...DIALLED].sort().join(',')
    const landedTogether = async (mode) => {
      const runs = await page.evaluate(() => {
        const l = window.__syLand
        l?.obs?.disconnect()
        window.__syLand = null
        return l?.runs ?? []
      })
      const none = (x) => x.marks === '' && x.labels === '' && x.chevrons === '' && x.sup === ''
      const all = (x) => x.marks === SIX && x.labels === SIX && x.chevrons === SIX && x.sup.split(',').every((g) => g === '' || DIALLED.includes(g))
      const bad = runs.flatMap((run, i) => run.filter((x) => !none(x) && !all(x)).map((x) => `run ${i + 1}: marks ${x.marks || '-'}, labels ${x.labels || '-'}, chevrons ${x.chevrons || '-'}, superscripts ${x.sup || '-'}`))
      const landed = runs.filter((run) => run.some(all)).length
      ctx.check(
        runs.length > 0 && landed === runs.length && bad.length === 0,
        `S16-A1, §9 delta 72: the view switch ${mode}: in ${landed} of ${runs.length} runs the six landed, and each of the runs' ${runs.reduce((n, r) => n + r.length, 0)} drawn states held none or all six with mark, label and chevron${bad.length ? ` (${[...new Set(bad)].slice(0, 4).join('; ')})` : ''}`,
      )
    }
    const said = (sw) => JSON.stringify(Object.fromEntries(Object.entries(sw).map(([w, m]) => [w, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { p95: v.p95, load1: v.load1 }]))])))
    // each run's start (page time, before its press), and what it saw: whether it asked its transit chart after its
    // start, and its pending series at its first paint
    const starts = []
    const seen = []
    const lastRun = () => page.evaluate(([t, l]) => ({ asked: (window.__verify?.viewRequests ?? []).some((r) => r.at >= t && r.label === l), pending: window.__syPend }), [starts.at(-1), 'Transit chart'])
    // the runs' instants wrap within 2030-01-01 12:00 UT to 2399-11-30 12:00 UT, the last noon the charts cover (SCOPE
    // C90): the kit makes some 170 runs, and from run 136 an unwrapped now was beyond the range, where the dial asks
    // nothing; run 135 (2399-08-15) lands Guru and Śukra refused (§9 delta 90)
    const RUNS_FROM = Date.parse('2030-01-01T12:00:00Z')
    const RUNS_SPAN = Date.parse('2399-11-30T12:00:00Z') - RUNS_FROM
    const coldRun = async () => {
      if (starts.length) seen.push(await lastRun())
      await segmentAway()
      await freezeAt(ctx, new Date(RUNS_FROM + (((starts.length + 1) * 1000 * 86_400_000) % RUNS_SPAN)).toISOString())
      await watchPending()
      starts.push(await page.evaluate(() => performance.now()))
    }
    try {
      const swT = await viewSwitch(ctx, ID, switchOpts(TRANSIT_EXCEPTIONS, coldRun))
      console.log(`S16 view switch Transit: ${said(swT)}`)
      if (starts.length) seen.push(await lastRun())
      await landedTogether('in Transit')
    } finally {
      await unfreeze(ctx)
    }
    ctx.check(
      starts.length > 0 && seen.length === starts.length && seen.every((r) => r.asked && r.pending > 0),
      `the view switch into Transit is cold: ${seen.filter((r) => r.asked).length} of ${starts.length} runs asked the transit chart after the press, ${seen.filter((r) => r.pending > 0).length} had a series pending at the first paint (${[...new Set(seen.map((r) => r.pending))].join(', ')} pending)`,
    )
    await toGati(ctx)
    await key(ctx, 'n')
    await toMode(ctx, 'Birth')
    const sw = await viewSwitch(ctx, ID, switchOpts(BIRTH_EXCEPTIONS))
    console.log(`S16 view switch: ${said(sw)}`)
    await landedTogether('in Birth')
    await toGati(ctx, UNKNOWN)
    // no graha selected: the inspector keeps no series of the dial's on the Overview (its From Sun asks GO4 over the
    // window for a selected dialled graha), so the switch is cold there too
    await page.keyboard.press('Escape')
    await page.waitForFunction((s) => !document.querySelector(`${s} [data-selected]`), SVG)
    const dayEx = await dayExceptions(ctx, UNKNOWN)
    ctx.check(!!dayEx, `Birth day's named exceptions from the engine's SU1 cycles at the window's start (${JSON.stringify(dayEx)})`)
    const swD = await viewSwitch(ctx, ID, switchOpts(dayEx ?? {}))
    console.log(`S16 view switch Birth day: ${said(swD)}`)
    await landedTogether('in Birth day')
    await toGati(ctx)
    const md = await minute()
    ctx.check(md.length === 0, `T-IDLE in Birth day: the clock's minute changes nothing in the card (${md.length} mutations${md.length ? `: ${[...new Set(md)].slice(0, 4).join('; ')}` : ''})`)
    // §9 delta 98: key 5 from the Overview into Strength on Gati, the press INSTRUMENTS-PORT §6.8 names. Each run is a
    // tab opened afresh on the Overview with Strength's segment preset to Gati (freshTab's `subs`), in Transit the dial's
    // mode preset (`prepare`) and now 1,000 days past the run before's, 500 days off the Gati pick's runs. Until the
    // app's open hook takes the presets, freshTab throws its reason before it closes a tab, and the check fails with it
    // each run watched for delta 72's landing from its fresh tab on (the Overview shows no dial, so the watch's first
    // state holds none of the six), as the Gati pick's runs are (S16-A1's cold-switch clause on the press §6.8 names)
    const keyFive = async (mode, name, exceptions, prepare = null) => {
      let k = 0
      const cold = async () => {
        k += 1
        if (prepare) await freezeAt(ctx, new Date(RUNS_FROM + ((k * 1000 + 500) * 86_400_000) % RUNS_SPAN).toISOString())
        await freshTab(ctx, name, { section: 'overview', subs: { strength: 'gati' } })
        await page.evaluate(watchLanding, false)
      }
      // a watch left by a switch that threw is not this one's
      await page.evaluate(() => {
        window.__syLand?.obs?.disconnect()
        window.__syLand = null
      })
      try {
        const sw5 = await viewSwitch(ctx, ID, { cold, busyHostB: () => hostBLoad(ctx, REF), press: () => page.keyboard.press('5'), exceptions, companion: SIDE, ...(prepare ? { prepare } : {}) })
        console.log(`S16 view switch by key 5 in ${mode}: ${said(sw5)}`)
        await landedTogether(`by key 5 in ${mode}`)
      } catch (e) {
        ctx.check(false, `§9 delta 98: the view switch by key 5 from the Overview into Strength on Gati in ${mode}: ${e instanceof Error ? e.message : String(e)}`)
      } finally {
        if (prepare) await unfreeze(ctx)
      }
    }
    await keyFive('Birth day', UNKNOWN, dayEx ?? {})
    await keyFive('Birth', REF, BIRTH_EXCEPTIONS)
    await keyFive('Transit', REF, TRANSIT_EXCEPTIONS, { mode: 'transit' })
    await toGati(ctx, REF)
  })

  await ctx.step('Sūryāntara Dial: state coverage (Birth and Transit under a second chart, Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    let labelsWere = null
    await stateCoverage(ctx, ID, {
      modes: {
        Birth: async () => {
          await toGati(ctx)
          await toMode(ctx, (await chartTab(ctx, UNKNOWN).getAttribute('aria-selected')) === 'true' ? 'Birth day' : 'Birth')
        },
        Transit: async () => {
          await toGati(ctx)
          await toMode(ctx, 'Transit')
        },
      },
      states: {
        'second chart': async () => {
          await secondChartTab(ctx)
          return async () => {
            await chartTab(ctx, REF).click()
          }
        },
        'labels=hi': async () => {
          await ctx.openTab('Overview')
          const group = page.getByRole('radiogroup', { name: 'Label language' })
          for (const n of ['English', 'IAST', 'देवनागरी']) if (await group.getByRole('radio', { name: n, exact: true }).isChecked()) labelsWere = n
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            if (labelsWere) await group.getByRole('radio', { name: labelsWere, exact: true }).click()
          }
        },
        'unknown time': async () => {
          await chartTab(ctx, UNKNOWN).click()
          return async () => {
            await chartTab(ctx, REF).click()
          }
        },
        'polar place': async () => {
          // Tromsø at the midnight sun; Transit's chart is at the birthplace (the dial reads no place beyond the chart's)
          await chartTab(ctx, POLAR).click()
          await page.locator('.chart-header .chart-name', { hasText: POLAR }).waitFor()
          return async () => {
            await chartTab(ctx, REF).click()
          }
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit,
      perf: measure,
      noonScopes: [CARD, SIDE, INSPECTOR],
      // the motion table and the almanac beside the dial, scanned for noon values under the unknown time
      companion: SIDE,
      eq: (mode, state) => stateEq(ctx, mode, state),
      // the inspector at Budha, focused by the dial's keys (a focus left from the mode before cleared first)
      focus: async () => {
        if (await page.locator(`${SVG} [data-selected]`).count()) await key(ctx, 'Escape')
        await focusGraha(ctx, 'Me')
      },
    })
    await toGati(ctx, REF)
    await toMode(ctx, 'Birth')
  })

  await ctx.step('Sūryāntara Dial: the charts it made are closed and the chart it began on shows again', async () => {
    for (const n of [SECOND, REFUSED, POLAR, UNKNOWN, REF])
      if (await chartTab(ctx, n).count()) {
        await chartTab(ctx, n).click()
        await ctx.palette('close chart tab', 'Close chart tab')
        await chartTab(ctx, n).waitFor({ state: 'detached' })
      }
    // a chart tab activates in a transition (AppShell's activate): read the selection once its chart heads the view
    await chartTab(ctx, startedOn).click()
    await page.locator('.chart-header .chart-name', { hasText: startedOn }).waitFor()
    ctx.check((await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { selected: true }).getAttribute('aria-label')) === startedOn, `back on ${startedOn}`)
  })
}
