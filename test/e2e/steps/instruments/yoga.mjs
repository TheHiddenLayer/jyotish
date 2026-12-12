/**
 * T1-09 Yoga Figures, the rings phase (S13; docs/spec/redesign/IN-yoga.md; INSTRUMENTS-PORT §6.5): the figure card in
 * column 2 of the Yogas view under the `Yoga detail` segment, on charts made through the intake sheet (the reference
 * Chennai chart, the same date with the time unknown, the Tromsø chart). T-TRAD, its collapse clause included; every
 * yoga's first condition row; T-COUNT against the engine for every yoga of the list; the chart standing still across
 * yogas; the chart's verify() clean in North, South and East; T-LINK with the conditions card; the rule line (S13-A3);
 * the captions at 1390 and 1394 px (S13-A2); the card's foot (S13-A1); the unknown time in three styles; the selected
 * yoga kept per tab; then the audits, Copy as text, T-IDLE, T-PERF, the cold view switch and state coverage. The kit's `auditInstrument` and `stateCoverage` read `svg.inst-svg` and a focus outline on the focused
 * element; the figure's drawing is ChartView's `svg.chart-svg`, its focus ring the `.kring` polygon, so this step runs
 * the same passes with the figure's selectors (`auditFigure`, and the state-coverage step's own loop; IN-yoga §11, §12 IK).
 */
import {
  AUDIT_WIDTHS,
  COVERED_STATES,
  KIT_CHROME,
  REDUCED_HEIGHTS,
  THEMES,
  copyEqualsSpoken,
  devStrings,
  idle,
  noNoonValues,
  pageTextProblems,
  perf,
  registry,
  settled,
  traditionManifest,
  viewSwitch,
} from '../../lib/instruments.mjs'
import { newChart } from './karaka.mjs'

/** The label language in force, as the Overview view bar's control reads it (the setter's own names). */
async function modeNow(ctx) {
  await ctx.openTab('Overview')
  const g = ctx.page.getByRole('radiogroup', { name: 'Label language' })
  for (const [name, v] of [
    ['English', 'English'],
    ['IAST', 'IAST'],
    ['देवनागरी', 'hi'],
  ])
    if (await g.getByRole('radio', { name, exact: true }).isChecked()) return v
  return 'IAST'
}

const ID = 'yoga'
const CARD = `[data-inst="${ID}"]`
const VIEW = '.tab-panel:not([style*="none"]) .view-yogas'
const FIG = `${VIEW} ${CARD}`
const SVG = `${FIG} svg.chart-svg`
const COMPANION = `${VIEW} section.yo-card`
const LIST = `${VIEW} section.yo-list`
/** Column 2's segment (IN-yoga §1): the conditions card or the figure card (none while the figure is collapsed). */
const SEG = `${VIEW} .yo-seg`
export const REF = 'E2E Yoga Chennai 1987'
export const UNKNOWN = 'E2E Yoga Chennai, time unknown'
export const POLAR = 'E2E Yoga Tromso 1995'
/** The eight-graha conjunction (4 Feb 1962, 17:30 IST, New Delhi): the most crowded cell a natal chart holds (IN-yoga §2). */
const DELHI = 'E2E Yoga Delhi 1962'
/** The kit's noon scan's scopes: the figure's texts and the conditions card (the inspector: `inspectorNoon`, IN-yoga §6). */
const NOON_SCOPES = [`${FIG} .inst-h`, `${FIG} .yf-cap`, `${FIG} .inst-rule`, `${FIG} .inst-spoken`, COMPANION]

/** T-TRAD: the list and the conditions card as the pre-port build drew them (IN-yoga §8). */
const LIST_REGIONS = ['section: Yoga योग', 'listbox: Yoga योग', 'group: Present', ...Array(7).fill('option: '), 'group: Not present', ...Array(29).fill('option: ')]
const COND_HEADERS = ['Group', 'Condition', 'Value', 'Result']
const TRAD_LIST = {
  1280: {
    regions: LIST_REGIONS,
    headers: [],
    segment: null,
    w: 280,
    visible: true,
  },
  1440: {
    regions: LIST_REGIONS,
    headers: [],
    segment: null,
    w: 320,
    visible: true,
  },
}
const SUN = ['section: Sunaphā सुनफा', 'table: Conditions']
const GAJA = ['section: Gajakesarī गजकेसरी', 'button: Disputed readings of this rule', 'button: Change the Gajakesarī rule in Settings', 'region: Disputed readings of this rule', 'table: Conditions']
const trad = (regions) => ({
  1280: {
    regions,
    headers: COND_HEADERS,
    segment: null,
    w: 652,
    visible: true,
  },
  1440: {
    regions,
    headers: COND_HEADERS,
    segment: null,
    w: 772,
    visible: true,
  },
})

/** Column 2's segment set to `which` ('figure' or 'conditions'; IN-yoga §1), kept per tab. */
async function segTo(ctx, which) {
  const page = ctx.page
  const label = which === 'figure' ? 'Yoga Figures' : 'Conditions'
  await page.locator(`${VIEW} .yo-col2`).waitFor()
  const radio = page.locator(SEG).getByRole('radio', { name: label, exact: true })
  if (!(await radio.isChecked())) await radio.check()
  await page.locator(`${VIEW} .yo-col2 > ${which === 'figure' ? CARD : 'section.yo-card'}`).waitFor()
}

/** T-TRAD's instrument (I1): the segment that stands for it (or its card where both are shown). */
const FIG_OR_SEG = `${FIG}, ${SEG}`

/** IN-yoga §1's constants (model.ts): the floor and ceiling, the card's chrome, the segment's row, the caption column. */
const PLACE = { floor: 395, max: 599, gap: 8, chrome: 76, pad: 2, seg: 28, caption: 200, bodyGap: 16 }

/** IN-yoga §1's place and edge (model.ts `figurePlace`) from the row as measured: its height, the view's width, column 2's inner width. */
function placeOf(fill, rootW, inner) {
  const tier = rootW <= 860 ? 'stacked' : rootW > 999 ? 'wide' : 'compact'
  const byWidth = Math.floor(inner - PLACE.pad - PLACE.bodyGap - PLACE.caption)
  const edge = (byHeight) => Math.max(PLACE.floor, Math.min(PLACE.max, byHeight, byWidth))
  if (tier === 'stacked') return { place: 'stacked', s: edge(Infinity) }
  return { place: 'segment', s: edge(Math.floor(fill - PLACE.seg - PLACE.gap - PLACE.chrome - PLACE.pad)) }
}

/** In the page: the row's height and bottom, the view's width, column 2's inner width and its place (IN-yoga §1). */
function readRow() {
  const row = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas .yo-row')
  const col2 = row?.querySelector(':scope > .yo-col2')
  return {
    fill: row?.getBoundingClientRect().height ?? 0,
    bottom: row?.getBoundingClientRect().bottom ?? 0,
    rootW: row?.parentElement?.getBoundingClientRect().width ?? 0,
    inner: (col2?.getBoundingClientRect().width ?? 0) - 32,
    place: col2?.getAttribute('data-place') ?? null,
  }
}

/** In the page: column 2's place, the segment's choice, the cards it shows in order, the figure's edge and its card's bottom. */
function readCol2() {
  const col2 = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas .yo-col2')
  const fig = col2?.querySelector(':scope > [data-inst="yoga"]')
  return {
    place: col2?.getAttribute('data-place') ?? null,
    show: col2?.getAttribute('data-show') ?? null,
    collapsed: !!fig?.classList.contains('inst-collapsed'),
    figH: fig?.getBoundingClientRect().height ?? null,
    on: col2?.querySelector('.yo-seg label.on')?.textContent?.trim() ?? null,
    cards: [...(col2?.querySelectorAll(':scope > section') ?? [])].map((s) => (s.getAttribute('data-inst') === 'yoga' ? 'figure' : 'conditions')).join(' '),
    s: Number(fig?.querySelector('figure.chart')?.getAttribute('data-s') ?? 0),
    figBottom: fig?.getBoundingClientRect().bottom ?? null,
  }
}

/**
 * In the page: the conditions card's first condition row against the card's box and the window (I1, IN-yoga §1), and
 * the height the card needs to show it: through the row's bottom, then the card's own bottom padding and border.
 */
function readFirstRow() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas section.yo-card')
  const row = card?.querySelector('table tbody tr')
  if (!card || !row) return null
  const c = card.getBoundingClientRect()
  const r = row.getBoundingClientRect()
  const cs = getComputedStyle(card)
  return {
    need: r.bottom - c.top + parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth),
    inside: r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5 && c.bottom <= innerHeight + 0.5,
    card: c.height,
  }
}

/** The key of the yoga selected in the list (column 2 may show the figure alone, under its segment). */
async function selectedKey(ctx) {
  return ctx.page.locator(`${LIST} .yo-opt[aria-selected="true"]`).getAttribute('data-key')
}

/** Selects a yoga in the list and waits for the conditions card to show it (no figure to wait for: I1's check). */
async function pickCond(ctx, key) {
  await ctx.page.locator(`${LIST} .yo-opt[data-key="${key}"]`).click()
  await ctx.page.locator(`${COMPANION}[data-yoga="${key}"]`).waitFor()
}

/** Where column 2 shows one card under its segment and that card is the conditions card, the figure chosen instead. */
async function showFigure(ctx) {
  if ((await ctx.page.locator(SEG).count()) && !(await ctx.page.locator(FIG).count())) await segTo(ctx, 'figure')
}

/** In the page: the rule line's tags (text and title) and checks (label and spoken state), element by element (S13-A3). */
function readRule(f) {
  const r = document.querySelector(`${f} .inst-rule`)
  const sp = (t) => (t ?? '').replace(/\xa0/g, ' ').trim()
  return {
    tags: [...(r?.querySelectorAll('.inst-tag') ?? [])].map((t) => ({ text: sp(t.textContent), title: t.getAttribute('title') ?? '' })),
    checks: [...(r?.querySelectorAll('.inst-rl-chk') ?? [])].map((c) => {
      const state = sp(c.querySelector('.visually-hidden')?.textContent)
      return { label: sp(c.textContent).slice(0, -state.length).trim(), state }
    }),
  }
}

/** In the page: the centre of a token's abbreviation. The chart's <svg> takes the pointer there (its own listener hit-tests the point), so the token's group is never Playwright's actionable target. */
function tokenCentre(sel) {
  const b = document.querySelector(sel)?.querySelector('text.lbl-text')?.getBoundingClientRect()
  return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null
}

/** The working chart's words for a graha (labels.ts `pointEnglish`): how the chart's spoken house lines name it. */
const ENGLISH = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn', Ra: 'Rahu', Ke: 'Ketu' }

/**
 * The inspector scanned for the registry's noon values (IN-yoga §6), leaving out only the parts marked as working
 * values: a `.vy` part holding the varies words (W14; the Indu Lagna's row, the Lagna lord's), which the kit's scan
 * does not tell apart from a stray value (§12 IK).
 */
async function inspectorNoon(ctx, where) {
  const scan = (await registry(ctx, ID))?.noon
  const r = scan
    ? await ctx.page.evaluate(
        ({ values, ends }) => {
          const a = document.querySelector('aside.inspector')
          if (!a) return null
          const c = a.cloneNode(true)
          let marked = 0
          for (const v of c.querySelectorAll('.vy'))
            if ((v.textContent ?? '').includes('varies with birth time')) {
              v.remove()
              marked++
            }
          let rest = `${c.textContent ?? ''}`
          for (const e of ends) rest = rest.split(e).join(' ')
          const alone = (x) => {
            for (let i = rest.indexOf(x); i >= 0; i = rest.indexOf(x, i + 1)) {
              const before = rest[i - 1] ?? ''
              const after = rest[i + x.length] ?? ''
              if (!/[0-9०-९]/.test(before) && !(/\d$/.test(x) && /[0-9०-९]/.test(after))) return true
            }
            return false
          }
          return { marked, found: values.filter((v) => alone(v.text)).map((v) => `${v.graha} ${v.format} ${v.text}`) }
        },
        { values: scan.values, ends: scan.ends },
      )
    : null
  ctx.check(
    !!r && r.found.length === 0,
    `${ID} ${where}: no noon value of a moving graha in the inspector outside its marked working values (${r ? `${r.marked} marked parts left out${r.found.length ? `; found ${r.found.join('; ')}` : ''}` : 'no scan or no inspector'})`,
  )
}

/**
 * IN-yoga §6: the figure's chart says each moving graha's working degree in its spoken house lines with the varies
 * words, and the Ascendant's, each by name: a name never said, or a degree of one said bare, fails (a noon value would
 * stand as the birth's).
 */
async function workingDegrees(ctx, where) {
  const scan = (await registry(ctx, ID))?.noon
  const names = ['Ascendant', ...new Set((scan?.values ?? []).map((v) => ENGLISH[v.graha]).filter(Boolean))]
  const r = await ctx.page.evaluate(
    ({ f, names }) => {
      // marks folded: Rāhu's English name is his IAST (names.ts `pointEnglish`)
      const fold = (x) => x.normalize('NFD').replace(/\p{M}/gu, '')
      const lines = [...document.querySelectorAll(`${f} figure.chart ol li`)].map((li) => fold(li.textContent ?? '')).filter((t) => t.startsWith('House '))
      const tokens = lines.flatMap((l) => (l.includes('; ') ? l.slice(l.indexOf('; ') + 2).split(', ') : []))
      const per = names.map((n) => {
        const said = tokens.filter((t) => t.startsWith(`${n} `) && /[0-9०-९]+ degrees? [0-9०-९]+ minutes?/.test(t))
        return { n, said: said.length, bare: said.filter((t) => !t.includes('varies with birth time')).length }
      })
      return { lines: lines.length, per }
    },
    { f: FIG, names },
  )
  const missing = r.per.filter((x) => x.said === 0).map((x) => x.n)
  const bare = r.per.filter((x) => x.bare > 0).map((x) => x.n)
  ctx.check(
    r.lines === 12 && names.length > 1 && missing.length === 0 && bare.length === 0,
    `${ID} ${where}: the figure's chart says the working degree of each of ${names.length} (${names.join(', ')}) in its 12 spoken house lines (${r.lines}), each with the varies words${missing.length ? `; never said: ${missing.join(', ')}` : ''}${bare.length ? `; said bare: ${bare.join(', ')}` : ''}`,
  )
}

/**
 * IN-yoga §6: under an unknown time the figure's chart draws no degree outside the shared varies mark: every text of
 * its svg holding a degree or minute figure (the South and East centre's `Lagna Cn 19°24′`, a noon value of the
 * registry's scan) is a `.vy` text or inside one.
 */
async function chartNoon(ctx, where) {
  const scan = (await registry(ctx, ID))?.noon
  const r = await ctx.page.evaluate(
    ({ svgSel, values }) => {
      const svg = document.querySelector(svgSel)
      if (!svg) return null
      const out = []
      let marked = 0
      for (const t of svg.querySelectorAll('text')) {
        const x = t.textContent ?? ''
        const deg = /[0-9०-९]+°|[0-9०-९]+′/.test(x) || values.some((v) => x.includes(v))
        if (!deg) continue
        if (t.closest('.vy') || t.classList.contains('vy')) marked++
        else out.push(x)
      }
      return { marked, out }
    },
    { svgSel: SVG, values: (scan?.values ?? []).map((v) => v.text) },
  )
  ctx.check(!!r && r.out.length === 0, `${ID} ${where}: no degree in the figure's chart outside the varies mark (${r ? `${r.marked} marked${r.out.length ? `; bare: ${r.out.slice(0, 3).join('; ')}` : ''}` : 'no chart'})`)
  return r?.marked ?? 0
}

/** The chart tab of a name, its header showing. */
async function toTab(ctx, name) {
  await ctx.page
    .getByRole('tablist', { name: 'Open charts' })
    .getByRole('tab', {
      name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    })
    .first()
    .click()
  await ctx.page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
}

/** The chart tab of a name (none: the one showing), then its Yogas view with the figure audited. */
export async function toYogas(ctx, name) {
  const page = ctx.page
  if (name) await toTab(ctx, name)
  await ctx.openTab('Yogas')
  await page.locator(`${VIEW} .yo-col2`).waitFor()
  // a short window shows one card under the segment: the figure (IN-yoga §1)
  await showFigure(ctx)
  await page.locator(FIG).waitFor()
  await settled(ctx, ID)
}

/** Selects a yoga in the list by its key and waits for the figure to draw it (under a segment, the figure chosen). */
async function pick(ctx, key) {
  const page = ctx.page
  await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).click()
  await page.locator(`${LIST} .yo-opt[data-key="${key}"][aria-selected="true"]`).waitFor()
  if (await page.locator(COMPANION).count()) await page.locator(`${COMPANION}[data-yoga="${key}"]`).waitFor()
  await showFigure(ctx)
  await settled(ctx, ID)
}

/** The engine's yogas for a saved chart under the settings in force. */
async function engineYogas(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({
      input: file.input,
      settings: (await api.getSettings()).value.calc,
    })
    return r.ok
      ? r.value.yogas.yogas.map((y) => ({
          key: y.key,
          participants: y.participants,
          present: y.present,
          participantsVary: y.participantsVary === true,
        }))
      : null
  }, name)
}

/** The figure as drawn (in the page): ringed and dimmed natal grahas, every chart text's anchor, the caption's lines. */
function readFigure() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const svg = card?.querySelector('svg.chart-svg')
  const natal = [...(svg?.querySelectorAll('g.lbl[data-kind="natal"]') ?? [])]
  return {
    ring: card?.querySelector('figure.chart')?.getAttribute('data-figure') ?? null,
    ringed: natal
      .filter((g) => g.classList.contains('sel'))
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    rings: natal
      .filter((g) => g.querySelector('rect.pill-sel.ring'))
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    shown: natal
      .filter((g) => {
        const r = g.querySelector('rect.pill-sel.ring')
        return !!r && getComputedStyle(r).opacity === '1'
      })
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    dimmed: natal
      .filter((g) => g.querySelector('text.tk.dim'))
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    texts: [...(svg?.querySelectorAll('text') ?? [])].map((t) => `${t.getAttribute('x')} ${t.getAttribute('y')} ${t.textContent}`),
    caption: [...(card?.querySelectorAll('.yf-cap p') ?? [])].map((p) => p.textContent.trim()),
    spoken: [...(card?.querySelectorAll('.inst-spoken li') ?? [])].map((li) => li.textContent.trim()),
  }
}

/** One audit reading of the figure (the kit's auditOnce: the registered entry and the kit's chrome). */
async function auditOnce(ctx, where) {
  await showFigure(ctx)
  await settled(ctx, ID)
  const e = await registry(ctx, ID)
  const chrome = await ctx.page.evaluate(pageTextProblems, KIT_CHROME)
  const ok = !!e && e.overlaps === 0 && e.clipped === 0 && e.crossings === 0 && e.small === 0 && e.problems.length === 0 && chrome.length === 0
  ctx.check(
    ok,
    `${ID} ${where}: ${e?.texts} texts, ${e?.strokes} strokes, 0 overlaps / clipped / crossings / small, the chart's verify() and the card's page audit clean, the kit's chrome clean${ok ? '' : ` (${[...(e?.problems ?? ['no entry']), ...chrome].slice(0, 4).join('; ')})`}`,
  )
}

/** T-A11Y on the figure: one Tab stop in the chart, then each key moves the chart's keyboard ring (`.kring`) inside the card. */
async function a11yFigure(ctx, keys, where) {
  const page = ctx.page
  const n = await page.locator(`${SVG} [tabindex="0"]`).count()
  ctx.check(n === 1, `${ID} ${where}: one Tab stop inside the drawing (${n})`)
  await page.locator(`${SVG} [tabindex="0"]`).first().focus()
  const bad = []
  for (const [i, key] of keys.entries()) {
    await page.keyboard.press(key)
    const r = await page.evaluate(
      (s) =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const svg = document.querySelector(s)
              const a = document.activeElement
              const ring = svg?.querySelector('polygon.kring')
              resolve({
                inside: !!a && !!svg?.contains(a),
                ring: !!ring && getComputedStyle(ring).display !== 'none',
                hit: a?.getAttribute('data-hit') ?? null,
              })
            }),
          ),
        ),
      SVG,
    )
    if (!r.inside || !r.ring) bad.push(`${i}:${key} ${r.hit} ${r.inside ? 'no ring' : 'focus left the chart'}`)
  }
  ctx.check(bad.length === 0, `${ID} ${where}: the chart's keyboard ring at each of ${keys.length} keys${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
  await page.keyboard.press('Escape')
}

const KEYS = ['ArrowRight', 'ArrowDown', 'End', 'Home']

/** T-AUDIT with the figure's selectors (the kit's `auditInstrument`): 1440 and 1280 in light and dark, a switch away and back, the reduced heights. */
async function auditFigure(ctx) {
  const was = (await ctx.page.evaluate(async () => (await window.jyotish.getSettings()).value?.display.theme)) ?? null
  for (const w of AUDIT_WIDTHS)
    for (const t of THEMES) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(t.id)
      await auditOnce(ctx, `at ${w} ${t.label}`)
    }
  if (was) await ctx.setTheme(was)
  await ctx.openTab('Overview')
  await toYogas(ctx, null)
  await auditOnce(ctx, 'after a switch away and back')
  ctx.pass(`${ID}: no probe to drag at the reduced heights (the figure has no probe: its houses are its targets, IN-yoga §5)`)
  for (const [w, h] of REDUCED_HEIGHTS) {
    await ctx.setWindow(w, h)
    await auditOnce(ctx, `at ${w} × ${h}`)
    await a11yFigure(ctx, KEYS, `at ${w} × ${h}`)
  }
  await ctx.setWindow(1440, 900)
}

/** The kit's `switchBack`: Overview by its key, then Yogas by its key, the figure audited. */
async function switchBack(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.keyboard.press('1')
  await page.locator('.tab-panel:not([style*="none"]) .view-overview').waitFor()
  await page.keyboard.press('6')
  await settled(ctx, ID)
  return page
}

/** The card's box, its body's, the key's and the chart's, and the grahas ringed, read at the current size (S13-A1). */
function readBoxes() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const box = (s) => card?.querySelector(s)?.getBoundingClientRect() ?? null
  const k = [...(card?.querySelectorAll('.yf-key li') ?? [])].map((li) => li.getBoundingClientRect().bottom)
  return {
    card: card?.getBoundingClientRect() ?? null,
    body: box('.yf-body'),
    chart: box('.yf-chart'),
    keyFoot: k.length ? Math.max(...k) : null,
    rule: box('.inst-rule'),
    s: Number(card?.querySelector('figure.chart')?.getAttribute('data-s') ?? 0),
    ring: card?.querySelector('figure.chart')?.getAttribute('data-figure') ?? '',
  }
}

/**
 * IN-yoga §2: the Devanagari runs' sidebearings the unit test packs the figure on (test/ui/instruments/yoga.test.ts
 * `DEVA_SIDEBEARINGS`, per em: lsb, rsb) are the app's, measured as ChartView measures a run's ink (canvas
 * `measureText` in the UI family at 600) at 10 to 16 px, to 0.002 em.
 */
const DEVA_SIDEBEARINGS = {
  सू: [0, -0.13], चं: [0, -0.014], मं: [0, -0.015], बु: [0, -0.014], गु: [0, -0.014], बृ: [0, -0.036], शु: [0.025, -0.014],
  श: [0.025, -0.014], रा: [0, -0.014], के: [0, -0.015], ल: [0, -0.015], व: [0, -0.014], अ: [0.027, -0.015], वअ: [0, -0.015],
}
async function devaSidebearings(ctx) {
  const off = await ctx.page.evaluate(async (table) => {
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim()
    await document.fonts.load(`600 16px ${family}`, Object.keys(table).join(''))
    const c = new OffscreenCanvas(1, 1).getContext('2d')
    const out = []
    for (const [text, [lsb, rsb]] of Object.entries(table))
      for (let size = 10; size <= 16; size++) {
        c.font = `600 ${size}px ${family}`
        const m = c.measureText(text)
        const got = [-m.actualBoundingBoxLeft / size, (m.width - m.actualBoundingBoxRight) / size]
        if (Math.abs(got[0] - lsb) > 0.002 || Math.abs(got[1] - rsb) > 0.002) out.push(`${text} ${size} px: ${got.map((v) => v.toFixed(4)).join(', ')} (${lsb}, ${rsb})`)
      }
    return out
  }, DEVA_SIDEBEARINGS)
  ctx.check(off.length === 0, `the Devanagari runs' sidebearings the unit test packs on are the app's ink (${Object.keys(DEVA_SIDEBEARINGS).length} runs at 10–16 px, to 0.002 em)${off.length ? `: ${off.slice(0, 4).join('; ')}` : ''}`)
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')

  await ctx.step('Yoga Figures: the Yoga detail segment on Conditions by default; T-TRAD; every yoga’s first condition row inside its card (I1) at 1440 × 900, 1280 × 800 and 1366, 1390, 1394 × 900; T-COUNT for every yoga, the chart standing still', async () => {
    await devaSidebearings(ctx)
    await newChart(ctx, {
      name: REF,
      date: '23 aug 1987',
      time: '4:52 am',
      place: 'Chennai',
      tz: 'Asia/Kolkata',
    })
    // the polar chart of the per-tab checks and state coverage, made here so that no later step depends on another
    await newChart(ctx, {
      name: POLAR,
      date: '21 jun 1995',
      time: '3:30 am',
      place: 'Tromsø',
      tz: 'Europe/Oslo',
    })
    await ctx.setWindow(1440, 900)
    await toTab(ctx, REF)
    await ctx.openTab('Yogas')
    await page.locator(COMPANION).waitFor()
    const first = await page.locator(COMPANION).getAttribute('data-yoga')
    const d0 = await page.evaluate(readCol2)
    ctx.check(
      first === 'sunapha' && d0.place === 'segment' && d0.on === 'Conditions' && d0.cards === 'conditions',
      `the view opens on the first present yoga, Sunaphā (${first}), column 2 the segment on Conditions and the conditions card alone (${d0.place}, ${d0.on}, ${d0.cards})`,
    )
    await traditionManifest(ctx, 'assert', { companion: LIST, instrument: FIG_OR_SEG }, TRAD_LIST)
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: FIG_OR_SEG }, trad(SUN))
    const eng = await engineYogas(ctx, REF)
    const keys = await page.locator(`${LIST} .yo-opt`).evaluateAll((os) => os.map((o) => o.getAttribute('data-key')))
    ctx.check(!!eng && keys.length === eng.length && new Set(keys).size === keys.length, `the list holds the engine's ${eng?.length} yogas, one option each (${keys.length})`)
    // I1: the conditions card keeps its first condition row for every yoga at every size: it has the whole column under
    // the segment. At 1366, 1390 and 1394 × 900 the rev2 review found the row hidden when the figure stood above the card.
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
      [1366, 900],
      [1390, 900],
      [1394, 900],
    ]) {
      await ctx.setWindow(w, h)
      const row = await page.evaluate(readRow)
      const out = []
      let need = 0
      let most = ''
      for (const key of keys) {
        await pickCond(ctx, key)
        const r = await page.evaluate(readFirstRow)
        if (!r?.inside) out.push(`${key}: ${r ? `the row ends ${r.need.toFixed(1)} px into a card of ${r.card.toFixed(1)}` : 'no row'}`)
        if ((r?.need ?? Infinity) > need) {
          need = r?.need ?? Infinity
          most = key
        }
      }
      ctx.check(
        row.place === 'segment' && out.length === 0,
        `I1 at ${w} × ${h} (${row.place}, the row ${row.fill.toFixed(2)} px): the conditions card's first condition row inside its card for each of ${keys.length} yogas; the most any needs is ${need.toFixed(2)} px (${most})${out.length ? ` (${out.slice(0, 4).join('; ')})` : ''}`,
      )
    }
    await ctx.setWindow(1440, 900)
    const bad = []
    let texts = null
    let moved = 0
    for (const key of keys) {
      await pick(ctx, key)
      const y = eng.find((x) => x.key === key)
      const f = await page.evaluate(readFigure)
      const want = y.participantsVary ? [] : [...y.participants].sort()
      const nine = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
      const dim = want.length ? nine.filter((p) => !want.includes(p)).sort() : []
      const e = await registry(ctx, ID)
      // every graha carries its ring (the cross-fade's outgoing rings), shown only on the participants
      if (f.ringed.join(' ') !== want.join(' ') || f.shown.join(' ') !== want.join(' ') || f.rings.join(' ') !== [...nine].sort().join(' ') || f.dimmed.join(' ') !== dim.join(' '))
        bad.push(`${key}: ringed ${f.ringed.join(' ')} shown ${f.shown.join(' ')} rings ${f.rings.length} dimmed ${f.dimmed.join(' ')} (engine ${want.join(' ')})`)
      if (e.counts.ringed !== want.length || e.counts.participants !== y.participants.length) bad.push(`${key}: registered ${JSON.stringify(e.counts)}`)
      if (e.problems.length) bad.push(`${key}: ${e.problems.slice(0, 2).join('; ')}`)
      texts ??= f.texts
      if (f.texts.join('|') !== texts.join('|')) moved++
    }
    ctx.check(
      bad.length === 0,
      `T-COUNT: for each of ${keys.length} yogas the figure shows exactly the engine's participants' rings (every graha's ring drawn, the rest at no opacity), dims every other graha, registers the same counts, and its verify() is clean${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
    )
    ctx.check(moved === 0, `the chart stands still across ${keys.length} yogas: every chart text at the same anchor (${moved} yogas moved one)`)
    await pick(ctx, 'sunapha')
    await ctx.shot('yoga-figure-1440', page.locator(`${VIEW} .yo-col2`))
  })

  await ctx.step('Yoga Figures: the Yoga detail segment (IN-yoga §1): Conditions by default, the figure alone at the edge its column gives (1440 × 900 and 1280 × 800), the choice kept across a view switch and per tab', async () => {
    await ctx.setWindow(1280, 800)
    // the polar tab, its Yogas view never opened: the default
    await toTab(ctx, POLAR)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const d = await page.evaluate(readCol2)
    ctx.check(d.place === 'segment' && d.on === 'Conditions' && d.cards === 'conditions', `a tab's first Yogas view at 1280 × 800: the segment on Conditions, the conditions card alone (${d.place}, ${d.on}, ${d.cards})`)
    // the reference tab: the figure alone, at the edge its column gives (§1: 402 at 1280 × 800, 522 at 1440 × 900),
    // filling the column under the segment but for what the caption column's width leaves
    await toTab(ctx, REF)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    await segTo(ctx, 'figure')
    for (const [w, h, edge] of [
      [1440, 900, 522],
      [1280, 800, 402],
    ]) {
      await ctx.setWindow(w, h)
      await settled(ctx, ID)
      const row = await page.evaluate(readRow)
      const want = placeOf(row.fill, row.rootW, row.inner)
      const f = await page.evaluate(readCol2)
      const blank = f.figBottom === null ? NaN : row.bottom - f.figBottom
      // the card fills the row under the segment where the height binds; where the caption column's width binds, the
      // edge is that width's (the blank under the card is what the column's width leaves)
      const byHeight = Math.floor(row.fill - PLACE.seg - PLACE.gap - PLACE.chrome - PLACE.pad)
      const fills = want.s === byHeight ? blank <= 1 : want.s === Math.floor(row.inner - PLACE.pad - PLACE.bodyGap - PLACE.caption)
      ctx.check(
        f.on === 'Yoga Figures' && f.cards === 'figure' && want.place === 'segment' && f.s === want.s && f.s === edge && blank >= -0.5 && fills,
        `Yoga Figures chosen at ${w} × ${h}: the figure card alone (${f.cards}), s ${f.s} (${want.s} from the row's ${row.fill.toFixed(2)} px and column 2's inner ${row.inner.toFixed(0)}; §1 gives ${edge}), ${blank.toFixed(2)} px of the row under its card (${want.s === byHeight ? 'the height binds: within 1 px' : 'the caption column’s width binds'})`,
      )
    }
    await auditOnce(ctx, 'alone under the segment at 1280 × 800')
    await ctx.shot('yoga-figure-segment-1280x800', page.locator(`${VIEW} .yo-col2`))
    await ctx.openTab('Overview')
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const back = await page.evaluate(readCol2)
    await toTab(ctx, POLAR)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const other = await page.evaluate(readCol2)
    await toTab(ctx, REF)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const again = await page.evaluate(readCol2)
    ctx.check(
      back.cards === 'figure' && other.cards === 'conditions' && again.cards === 'figure',
      `the choice is kept per tab: after a switch to Overview and back ${back.cards}; the polar tab still ${other.cards}; the reference tab again ${again.cards}`,
    )
    await segTo(ctx, 'conditions')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Yoga Figures: collapse (I1, T-TRAD’s collapse clause): the card its title row above the conditions card, which takes the column back as the pre-port build drew it; kept across a view and a tab switch; Expand shows the figure whole again', async () => {
    const collapse = page.locator(`${FIG} .inst-col`)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await toYogas(ctx, REF)
      await pick(ctx, 'sunapha')
      await collapse.click()
      await page.locator(`${FIG}.inst-collapsed`).waitFor()
      await page.locator(COMPANION).waitFor()
      const c = await page.evaluate(readCol2)
      const row = await page.evaluate(readRow)
      const r = await page.evaluate(readFirstRow)
      const cond = await page.locator(COMPANION).boundingBox()
      const condBottom = cond ? cond.y + cond.height : NaN
      ctx.check(
        c.show === 'both' && c.collapsed && c.cards === 'figure conditions' && c.on === null && Math.abs((c.figH ?? 0) - 28) <= 2 && r?.inside === true && Math.abs(condBottom - row.bottom) < 0.5,
        `collapsed at ${w} × ${h}: the figure card its ${c.figH?.toFixed(1)} px title row (28) above the conditions card (${c.cards}; no segment: ${c.on}), the conditions card to the row's bottom (${condBottom.toFixed(2)} / ${row.bottom.toFixed(2)}), its first condition row inside it`,
      )
      if (w === 1440) {
        // the companion as recorded, at both sizes, with the figure collapsed above it
        await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: FIG }, trad(SUN))
        await ctx.shot('yoga-figure-collapsed-1440', page.locator(`${VIEW} .yo-col2`))
      }
      // kept across a view switch and a tab switch (the kit keeps it per surface)
      await ctx.openTab('Overview')
      await ctx.openTab('Yogas')
      await page.locator(`${VIEW} .yo-col2`).waitFor()
      const afterView = await page.evaluate(readCol2)
      await toTab(ctx, POLAR)
      await ctx.openTab('Yogas')
      await page.locator(`${VIEW} .yo-col2`).waitFor()
      const otherTab = await page.evaluate(readCol2)
      await toTab(ctx, REF)
      await ctx.openTab('Yogas')
      await page.locator(`${VIEW} .yo-col2`).waitFor()
      ctx.check(
        afterView.collapsed && afterView.show === 'both' && otherTab.collapsed && otherTab.show === 'both',
        `collapsed at ${w} × ${h}: kept after a switch to Overview and back (${afterView.show}) and on the polar tab (${otherTab.show})`,
      )
      // Expand: the figure whole under its segment, its caption lines drawn again (the rev2 probe: all dropped)
      await collapse.click()
      await page.locator(`${FIG}:not(.inst-collapsed) .yf-cap`).waitFor()
      await settled(ctx, ID)
      const x = await page.evaluate(readCol2)
      const f = await page.evaluate(readFigure)
      const e = await registry(ctx, ID)
      ctx.check(
        !x.collapsed && x.show === 'figure' && x.on === 'Yoga Figures' && x.cards === 'figure' && f.caption.length === 3 && f.caption.every((t) => t.length > 0) && e?.problems.length === 0,
        `expanded at ${w} × ${h}: the figure under the segment (${x.show}, ${x.on}), its caption's ${f.caption.length} lines drawn (${f.caption.join(' / ')}), its audit clean${e?.problems.length ? ` (${e.problems.slice(0, 2).join('; ')})` : ''}`,
      )
    }
    await segTo(ctx, 'conditions')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Yoga Figures: verify() clean in North, South and East, 1440 and 1280, light and dark; S13-A1 (the edge from the measured row; no blank band under the key)', async () => {
    await toYogas(ctx, REF)
    const styleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    try {
      for (const style of ['North', 'South', 'East']) {
        await ctx.setStyle(style)
        await toYogas(ctx, null)
        for (const key of ['sunapha', 'gajakesari'])
          for (const w of AUDIT_WIDTHS)
            for (const t of THEMES) {
              const h = w === 1440 ? 900 : 800
              await ctx.setWindow(w, h)
              await ctx.setTheme(t.id)
              await pick(ctx, key)
              await auditOnce(ctx, `${style} ${key} at ${w} × ${h} ${t.label}`)
              const b = await page.evaluate(readBoxes)
              const row = await page.evaluate(readRow)
              // IN-yoga §1: alone under the segment at every size
              const place = 'segment'
              const want = placeOf(row.fill, row.rootW, row.inner)
              // the key: under a ring, its foot on the chart's last line; with nothing ringed (the time known) none (§2)
              const keyGap = b.chart && b.keyFoot !== null ? b.chart.bottom - b.keyFoot : NaN
              const keyOk = b.ring ? keyGap >= -0.5 && keyGap <= 1 : b.keyFoot === null
              const foot = b.card && b.body ? b.card.bottom - b.body.bottom : NaN
              ctx.check(
                row.place === place && want.place === place && b.s === want.s && Math.abs(b.body.height - (want.s + 2)) < 0.5 && keyOk && Math.abs(foot - 36) < 0.5,
                `S13-A1 ${style} ${key} at ${w} × ${h} ${t.label}: ${row.place} (${place}), s ${b.s} (${want.s} from the row's ${row.fill.toFixed(2)} px, the view's ${row.rootW.toFixed(0)}, column 2's inner ${row.inner.toFixed(0)}), the body ${b.body?.height.toFixed(2)} px (the chart's ${want.s + 2}), ${b.ring ? `ringed ${b.ring}: the key's foot ${keyGap.toFixed(2)} px above the chart's last line (0–1)` : `nothing ringed: ${b.keyFoot === null ? 'no key' : 'a key drawn'} (none)`}, the card's foot ${foot.toFixed(2)} px below the body (6 + 18 + 12)`,
              )
              if (key === 'gajakesari' && t.label === 'light') await ctx.shot(`yoga-figure-${style.toLowerCase()}-${w}`, page.locator(`${VIEW} .yo-col2`))
              if (key === 'gajakesari' && t.label === 'dark' && style === 'North') await ctx.shot(`yoga-figure-north-${w}-dark`, page.locator(`${VIEW} .yo-col2`))
            }
      }
    } finally {
      await ctx.setStyle(styleWas[0].toUpperCase() + styleWas.slice(1))
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Yoga Figures: the crowded cell (IN-yoga §2): Delhi 1962’s eight grahas in Capricorn, every ring clean in North, South and East at 1440 × 900 and 1280 × 800', async () => {
    await newChart(ctx, {
      name: DELHI,
      date: '4 feb 1962',
      time: '5:30 pm',
      place: 'New Delhi',
      tz: 'Asia/Kolkata',
    })
    const crowd = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
      if (!r.ok) return null
      const b = r.value.bodies
      const by = {}
      for (const g of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']) (by[b[g].sign] ??= []).push(g)
      return Object.values(by).sort((x, y) => y.length - x.length)[0]
    }, DELHI)
    const eng = await engineYogas(ctx, DELHI)
    // the yoga ringing the most grahas of the crowded cell, so the shots show neighbouring rings shown
    const inCell = (y) => y.participants.filter((p) => crowd?.includes(p)).length
    const key = eng?.filter((y) => !y.participantsVary).sort((x, y) => inCell(y) - inCell(x))[0]?.key
    const want = eng?.find((y) => y.key === key)?.participants.slice().sort() ?? []
    ctx.check(crowd?.length === 8 && !!key && want.filter((p) => crowd.includes(p)).length >= 2, `Delhi 1962: ${crowd?.length} grahas in one sign (${crowd?.join(' ')}); ${key} rings ${want.join(' ')}, two or more of them there`)
    const styleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    try {
      for (const style of ['North', 'South', 'East']) {
        await ctx.setStyle(style)
        await toYogas(ctx, DELHI)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          await pick(ctx, key)
          await auditOnce(ctx, `Delhi 1962 ${style} ${key} at ${w} × ${h}`)
          const f = await page.evaluate(readFigure)
          ctx.check(
            f.rings.length === 9 && f.shown.join(' ') === want.join(' '),
            `Delhi 1962 ${style} at ${w} × ${h}: every graha's ring drawn (${f.rings.length} of 9), ${key}'s shown (${f.shown.join(' ')}; ${want.join(' ')})`,
          )
          await ctx.shot(`yoga-figure-delhi-${style.toLowerCase()}-${w}`, page.locator(`${VIEW} .yo-col2`))
        }
      }
    } finally {
      await ctx.setStyle(styleWas[0].toUpperCase() + styleWas.slice(1))
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Yoga Figures: the rule line (S13-A3) and the captions at 1390 and 1394 px (S13-A2)', async () => {
    await toYogas(ctx, REF)
    await pick(ctx, 'gajakesari')
    await segTo(ctx, 'conditions')
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: FIG_OR_SEG }, trad(GAJA))
    await toYogas(ctx, null)
    let r = await page.evaluate(readRule, FIG)
    const said = (x) => `tags ${JSON.stringify(x.tags.map((t) => t.text))}, checks ${JSON.stringify(x.checks.map((c) => `${c.label} ${c.state}`))}`
    const disputed = r.tags.filter((t) => t.text === 'disputed')
    const named = r.checks.find((c) => c.label === 'disputes named')
    ctx.check(
      r.tags.length === 2 && r.tags[0].text.startsWith('rule ') && r.tags[0].title.startsWith('Rule in force: ') && disputed.length === 1 && disputed[0].title.startsWith('Disputed, yogas section 11 Q20 and Q5. In force: ') && named?.state === 'holds',
      `S13-A3 Gajakesarī: the rule-setting tag, then one disputed tag titled with its section 11 ids (“${disputed[0]?.title.slice(0, 64)}…”), and the check “disputes named” holding (${said(r)})`,
    )
    await pick(ctx, 'sunapha')
    r = await page.evaluate(readRule, FIG)
    ctx.check(
      r.tags.length === 0 && r.checks.length === 1 && r.checks[0].label === 'ringed = engine' && r.checks[0].state === 'holds',
      `S13-A3 Sunaphā: no tag, and only the check “ringed = engine”, holding (${said(r)})`,
    )
    // one name (IN-yoga §3, §4): the rule line writes the instance as the caption and the list do
    for (const key of ['sunapha', 'raja:Ma-Ve', 'gajakesari']) {
      if (!(await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).count())) continue
      await pick(ctx, key)
      const n = await page.evaluate(
        ({ f, l, k }) => {
          const seen = (el) => {
            const c = el?.cloneNode(true)
            for (const h of c?.querySelectorAll('.visually-hidden') ?? []) h.remove()
            return (c?.textContent ?? '').trim()
          }
          return {
            rule: (document.querySelector(`${f} .inst-rl-what .visually-hidden`)?.textContent ?? '').replace(/^Rule · /, '').replace(/ · [^·]*$/, ''),
            caption: seen(document.querySelector(`${f} .yf-name .yf-run`)),
            rung: document.querySelector(`${f} .yf-name`)?.getAttribute('data-rung') ?? null,
            list: seen(document.querySelector(`${l} .yo-opt[data-key="${k}"] .yo-nm`)),
          }
        },
        { f: FIG, l: LIST, k: key },
      )
      ctx.check(n.rule === n.caption && n.rung === '0' && n.list === n.rule, `one name for ${key}: the rule line “${n.rule}”, the caption “${n.caption}” (rung ${n.rung}), the list “${n.list}”`)
    }
    for (const w of [1390, 1394])
      for (const key of ['sunapha', 'gajakesari', 'kemadruma']) {
        await ctx.setWindow(w, 900)
        await pick(ctx, key)
        const cut = await page.evaluate(pageTextProblems, [`${FIG} .yf-cap`, `${FIG} .inst-rule`, `${FIG} .inst-h`])
        const e = await registry(ctx, ID)
        ctx.check(
          cut.length === 0 && e.clipped === 0 && e.problems.length === 0,
          `S13-A2 at ${w} px, ${key}: no caption, title or rule-line text cut or clipped${cut.length ? ` (${cut.slice(0, 3).join('; ')})` : ''}`,
        )
      }
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Yoga Figures: T-LINK with the conditions card (hover both ways and select both ways where both cards show, the stacked tier; select across the segment), the selected yoga kept per tab', async () => {
    // both cards on one screen: the stacked tier (IN-yoga §1, the view 860 px wide or less), 1280 × 800 at 150 %; under
    // the segment of the wider tiers one card shows at a time, and the selection is what links them (below)
    await ctx.setWindow(1280, 800, 1.5)
    await toYogas(ctx, REF)
    await pick(ctx, 'sunapha')
    const st = await page.evaluate(readCol2)
    ctx.check(st.place === 'stacked' && st.cards === 'figure conditions', `T-LINK at 1280 × 800, 150 %: the stacked tier, both cards on screen (${st.place}: ${st.cards})`)
    const tok = `${SVG} g.lbl[data-kind="natal"][data-point="Mo"]`
    const btn = `${COMPANION} .yo-g[data-graha="Mo"]`
    const pressed = () => page.locator(`${btn}[aria-pressed="true"]`).count()
    const figSel = () => page.locator(`${SVG} [data-hit][aria-label*="Moon selected"]`).count()
    // the pointer where a reader puts it: on the Moon's abbreviation (the chart's <svg> hit-tests the point); the chart
    // is taller than the zoomed window, so the token itself is scrolled into view
    await page.locator(tok).scrollIntoViewIfNeeded()
    const at = await page.evaluate(tokenCentre, tok)
    await page.mouse.move(at.x, at.y)
    await page
      .locator(`${btn}[data-linked]`)
      .waitFor({ timeout: 3000 })
      .catch(() => {})
    const toCompanion = await page.locator(`${btn}[data-linked]`).count()
    const sel1 = (await pressed()) + (await figSel())
    await page.locator(btn).hover()
    const toFigure = await page.locator(`${SVG}[data-hover-point="Mo"]`).count()
    const sel2 = (await pressed()) + (await figSel())
    await page.mouse.move(2, 2)
    ctx.check(
      toCompanion > 0 && toFigure > 0 && sel1 + sel2 === 0,
      `T-LINK: a hover links both ways and selects nothing (figure to card ${toCompanion}, card to figure ${toFigure}, selected while hovering ${sel1 + sel2})`,
    )
    const ways = [
      [
        'a click on the figure’s Moon',
        async () => {
          await page.locator(tok).scrollIntoViewIfNeeded()
          const c = await page.evaluate(tokenCentre, tok)
          await page.mouse.click(c.x, c.y)
        },
      ],
      [
        'Enter on the card’s Moon',
        () =>
          page
            .locator(btn)
            .focus()
            .then(() => page.keyboard.press('Enter')),
      ],
      ['a click on the card’s Moon', () => page.locator(btn).click()],
    ]
    // below 1280 CSS px the inspector is a drawer that a selection does not open (AppShell), so it is read at 1440 below
    for (const [what, act] of ways) {
      await page.keyboard.press('Escape')
      await page.mouse.move(2, 2)
      await act()
      const a = await figSel()
      const b = await pressed()
      ctx.check(a > 0 && b > 0, `T-LINK: ${what} selects the Moon in the figure (${a}) and the card (${b})`)
    }
    await page.keyboard.press('Escape')
    // across the segment (1440 × 900, the inspector docked): the figure's Moon, then Conditions shows it pressed; the
    // card's Moon, then Yoga Figures shows it selected; the inspector's focus a Graha, the Moon, each time (Escape between
    // clears it)
    const inspector = () =>
      page.evaluate(() => {
        const a = document.querySelector('aside.inspector')
        return `${a?.querySelector('.ins-h .v')?.textContent ?? 'closed'}: ${a?.querySelector('.ins-body')?.textContent ?? ''}`
      })
    const showsMoon = (t) => /^Graha: /.test(t) && t.includes('Moon')
    await ctx.setWindow(1440, 900)
    await toYogas(ctx, REF)
    await page.mouse.move(2, 2)
    const c = await page.evaluate(tokenCentre, tok)
    await page.mouse.click(c.x, c.y)
    const insp1 = await inspector()
    await segTo(ctx, 'conditions')
    const toCard = await pressed()
    await page.keyboard.press('Escape')
    await page.locator(btn).click()
    const insp2 = await inspector()
    await segTo(ctx, 'figure')
    await settled(ctx, ID)
    const toFig = await figSel()
    ctx.check(
      toCard > 0 && toFig > 0 && showsMoon(insp1) && showsMoon(insp2),
      `T-LINK across the segment: the figure's Moon selected, Conditions shows its Moon pressed (${toCard}); the card's Moon selected, Yoga Figures shows it selected (${toFig}); the inspector's focus after each: ${insp1.slice(0, 40)} / ${insp2.slice(0, 40)}`,
    )
    await page.keyboard.press('Escape')
    // per tab (R-Q): Gajakesarī here; the polar tab keeps its own yoga, and this tab keeps Gajakesarī
    await pick(ctx, 'gajakesari')
    await toYogas(ctx, POLAR)
    const other = await selectedKey(ctx)
    await toYogas(ctx, REF)
    const back = await selectedKey(ctx)
    const f = await page.evaluate(readFigure)
    ctx.check(other !== 'gajakesari' && back === 'gajakesari' && f.ring !== null, `R-Q: the polar tab shows ${other}; the reference tab keeps Gajakesarī (${back}), its figure ringing ${f.ring}`)
  })

  await ctx.step('Yoga Figures: an unknown birth time (R-K): rings only where the engine’s participants hold all day; no noon value in the card; the working degrees said with the varies words', async () => {
    await newChart(ctx, {
      name: UNKNOWN,
      date: '23 aug 1987',
      place: 'Chennai',
      tz: 'Asia/Kolkata',
    })
    await toYogas(ctx, null)
    const eng = await engineYogas(ctx, UNKNOWN)
    const bad = []
    let varied = 0
    for (const y of eng) {
      await pick(ctx, y.key)
      const f = await page.evaluate(readFigure)
      const e = await registry(ctx, ID)
      const want = y.participantsVary ? [] : [...y.participants].sort()
      if (y.participantsVary) varied++
      if (f.ringed.join(' ') !== want.join(' ')) bad.push(`${y.key}: ringed ${f.ringed.join(' ')} (${want.join(' ')})`)
      // IN-yoga §4/§5: the caption's ringed line a rung that names the cause, in the varies mark (its spoken words
      // after it); the spoken line the first rung whole
      if (y.participantsVary && !(f.caption.some((c) => /^No graha ringed: (its )?grahas vary.*, varies with birth time$/.test(c)) && f.spoken.includes('No graha ringed: its grahas vary with the birth time.')))
        bad.push(`${y.key}: caption ${f.caption.join(' / ')}; spoken ${f.spoken.join(' / ')}`)
      if (e.problems.length) bad.push(`${y.key}: ${e.problems.slice(0, 2).join('; ')}`)
    }
    ctx.check(
      bad.length === 0,
      `the unknown time: ${eng.length} yogas, ${varied} whose grahas vary ringed nothing and say so, the rest ringed as the engine gives them, verify() clean${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
    )
    await noNoonValues(ctx, ID, NOON_SCOPES)
    await inspectorNoon(ctx, 'the unknown time')
    await ctx.shot('yoga-figure-unknown', page.locator(`${VIEW} .yo-col2`))
    // the three styles: the chart's own degrees (South's and East's centre Lagna) in the varies mark, every working
    // degree said with the varies words, the card's chrome free of noon values
    const styleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    try {
      for (const style of ['North', 'South', 'East']) {
        await ctx.setStyle(style)
        await toYogas(ctx, null)
        await pick(ctx, eng[0].key)
        const marked = await chartNoon(ctx, `the unknown time, ${style}`)
        if (style !== 'North') ctx.check(marked > 0, `${ID} the unknown time, ${style}: the centre's Lagna degree drawn in the varies mark (${marked} marked texts)`)
        await workingDegrees(ctx, `the unknown time, ${style}`)
        await noNoonValues(ctx, ID, NOON_SCOPES)
        if (style !== 'North') await ctx.shot(`yoga-figure-unknown-${style.toLowerCase()}`, page.locator(`${VIEW} .yo-col2`))
      }
    } finally {
      await ctx.setStyle(styleWas[0].toUpperCase() + styleWas.slice(1))
    }
  })

  await ctx.step('Yoga Figures: T-AUDIT, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toYogas(ctx, REF)
    await pick(ctx, 'sunapha')
    await auditFigure(ctx)
    await toYogas(ctx, null)
    await copyEqualsSpoken(ctx, ID)
    await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', `${FIG} .inst-h button[aria-label$=" as text"]`, { timeout: 5000 })
    await idle(ctx, ID)
    await perf(ctx, ID, {
      cold: () => switchBack(ctx),
      morph: async (p) =>
        p
          .locator(`${LIST} .yo-opt[data-key="gajakesari"]`)
          .click()
          .then(() => p.locator(`${LIST} .yo-opt[data-key="sunapha"]`).click()),
    })
    await viewSwitch(ctx, ID, {
      cold: async () => {
        await ctx.openTab('Overview')
        await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      },
      busyHostB: async () => {
        await page.evaluate(async (n) => {
          const api = window.jyotish
          const s = (await api.listCharts()).value.find((c) => c.name === n)
          const file = (await api.loadChart(s.id)).value
          const settings = (await api.getSettings()).value.calc
          for (let i = 1; i <= 4; i++)
            void api.computeChart({
              input: file.input,
              settings,
              opts: { sensitivity: true, trialOffsetMs: i * 1000 },
              prefetch: true,
            })
        }, REF)
      },
      press: () => page.keyboard.press('6'),
      exceptions: {},
    })
    await toYogas(ctx, null)
  })

  await ctx.step('Yoga Figures: state coverage (Sunaphā and Gajakesarī under Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    await toYogas(ctx, REF)
    const modeWas = await modeNow(ctx)
    await toYogas(ctx, null)
    const states = {
      'labels=hi': async () => {
        await ctx.openTab('Overview')
        await ctx.setMode('hi')
        return async () => {
          await ctx.openTab('Overview')
          await ctx.setMode(modeWas)
        }
      },
      'unknown time': async () => {
        await toYogas(ctx, UNKNOWN)
        return async () => toYogas(ctx, REF)
      },
      'polar place': async () => {
        await toYogas(ctx, POLAR)
        return async () => toYogas(ctx, REF)
      },
      'reduced motion': async () => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
      },
    }
    ctx.check(
      COVERED_STATES.every((s) => typeof states[s] === 'function'),
      `${ID}: a setter for each of ${COVERED_STATES.join(', ')}`,
    )
    for (const key of ['sunapha', 'gajakesari'])
      for (const state of COVERED_STATES) {
        const before = ctx.log.failures.length
        const restore = await states[state]()
        let measured
        try {
          await toYogas(ctx, null)
          if (await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).count()) await pick(ctx, key)
          await auditFigure(ctx)
          measured = await perf(ctx, ID, { cold: () => switchBack(ctx) })
          if (state === 'unknown time') {
            await noNoonValues(ctx, ID, NOON_SCOPES)
            await inspectorNoon(ctx, `${key} · ${state}`)
            await workingDegrees(ctx, `${key} · ${state}`)
          }
        } finally {
          await restore()
        }
        const failed = ctx.log.failures.length - before
        ctx.check(failed === 0 && measured !== null, `${ID}: ${key} · ${state}: audited, measured${state === 'unknown time' ? ', scanned for noon values' : ''}, ${failed} failures`)
      }
    await toYogas(ctx, REF)
    await devStrings(ctx, ID)
    await tabs.getByRole('tab', { name: startedOn ?? '', exact: true }).click()
  })
}
