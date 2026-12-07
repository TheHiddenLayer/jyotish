/**
 * Electron end-to-end + visual QA run (GOALS.md "E2E" and "Observability").
 *
 * Run: `npm run e2e` (= `npm run build && node test/e2e/e2e.mjs`).
 *
 * Launches the BUILT app (out/main/index.js) through Playwright's `_electron` API with a throw-away userData directory,
 * records every renderer console message, every page error and the main process's stdout/stderr, and drives the golden
 * path: new chart -> place search "Chennai" -> pick -> 1980-03-15 06:45:00 -> compute -> every workspace tab (Vimśottarī
 * drilled to level 5) -> chart styles North/South/East -> label modes English/IAST/Devanagari -> light/dark themes ->
 * save + reload from the sidebar -> ambiguous DST wall time (New York 2021-11-07 01:30) shows the resolution prompt.
 *
 * Besides screenshots (docs/screenshots/<step>.png) it checks, independently of the renderer's geometry code, that every
 * chart label sits inside the cell the engine's sign puts it in (display §5.1 / §5.3 / §5.4 polygons copied from the
 * spec), that the North sign numbers follow §5.2, that the South lagna slash is in the lagna cell, that the planet table
 * shows the engine's sign for every body, and that every label is inside the 400×400 chart square.
 *
 * Exit code 0 only if every step passed and there were no console errors, page errors or main-process error logs.
 */
import { _electron as electron } from 'playwright'
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
// JYOTISH_APP=<path to Jyotish.app/Contents/MacOS/Jyotish> runs the same checks against a packaged build;
// its screenshots go to a scratch dir so the committed docs/screenshots stay from the source build.
const PACKAGED = process.env['JYOTISH_APP']
const SHOTS = PACKAGED ? realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-shots-'))) : join(ROOT, 'docs', 'screenshots')
const MAIN = join(ROOT, 'out', 'main', 'index.js')
if (!existsSync(MAIN)) {
  console.error(`E2E: ${MAIN} not found. Run "npm run build" first (or "npm run e2e").`)
  process.exit(1)
}
mkdirSync(SHOTS, { recursive: true })
for (const f of readdirSync(SHOTS)) if (f.endsWith('.png')) rmSync(join(SHOTS, f)) // stale shots of earlier runs

const userData = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-')))
const log = { console: [], pageErrors: [], mainOut: [], mainErr: [], failures: [], shots: [], checks: [] }

function fail(msg) {
  log.failures.push(msg)
  console.error(`  FAIL ${msg}`)
}
function pass(msg) {
  log.checks.push(msg)
  console.log(`  ok   ${msg}`)
}
function check(cond, msg) {
  if (cond) pass(msg)
  else fail(msg)
  return cond
}

// ------------------------------------------------------------------------------------------------ spec geometry
// display §5.1 house polygons (North, house-fixed), §5.3 cells (South, sign-fixed), §5.4 polygons (East, sign-fixed).
const NORTH = {
  1: [[200, 10], [295, 105], [200, 200], [105, 105]],
  2: [[10, 10], [200, 10], [105, 105]],
  3: [[10, 10], [105, 105], [10, 200]],
  4: [[10, 200], [105, 105], [200, 200], [105, 295]],
  5: [[10, 200], [105, 295], [10, 390]],
  6: [[10, 390], [105, 295], [200, 390]],
  7: [[200, 390], [105, 295], [200, 200], [295, 295]],
  8: [[200, 390], [295, 295], [390, 390]],
  9: [[390, 390], [295, 295], [390, 200]],
  10: [[390, 200], [295, 295], [200, 200], [295, 105]],
  11: [[390, 200], [295, 105], [390, 10]],
  12: [[390, 10], [295, 105], [200, 10]],
}
// display §5.1 `inner` sign-number anchors.
const NORTH_NUM = {
  1: [200, 185.333], 2: [105, 92.333], 3: [92.333, 105], 4: [185.333, 200], 5: [92.333, 295], 6: [105, 307.667],
  7: [200, 214.667], 8: [295, 307.667], 9: [307.667, 295], 10: [214.667, 200], 11: [307.667, 105], 12: [295, 92.333],
}
const rect = (x, y) => [[x, y], [x + 95, y], [x + 95, y + 95], [x, y + 95]]
const SOUTH_XY = { 12: [10, 10], 1: [105, 10], 2: [200, 10], 3: [295, 10], 4: [295, 105], 5: [295, 200], 6: [295, 295], 7: [200, 295], 8: [105, 295], 9: [10, 295], 10: [10, 200], 11: [10, 105] }
const SOUTH = Object.fromEntries(Object.entries(SOUTH_XY).map(([s, [x, y]]) => [s, rect(x, y)]))
const A = 10 + 380 / 3
const B = 10 + 760 / 3
const EAST = {
  1: [[A, 10], [B, 10], [B, A], [A, A]],
  2: [[10, 10], [A, 10], [A, A]],
  3: [[10, 10], [A, A], [10, A]],
  4: [[10, A], [A, A], [A, B], [10, B]],
  5: [[10, B], [A, B], [10, 390]],
  6: [[A, B], [A, 390], [10, 390]],
  7: [[A, B], [B, B], [B, 390], [A, 390]],
  8: [[B, B], [B, 390], [390, 390]],
  9: [[B, B], [390, B], [390, 390]],
  10: [[B, A], [390, A], [390, B], [B, B]],
  11: [[B, A], [390, A], [390, 10]],
  12: [[B, 10], [390, 10], [B, A]],
}

/** Point in convex polygon (boundary counts as inside, with a small tolerance). */
function inPoly(pt, poly, eps = 0.5) {
  let sign = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]
    const [x2, y2] = poly[(i + 1) % poly.length]
    const cross = (x2 - x1) * (pt[1] - y1) - (y2 - y1) * (pt[0] - x1)
    const len = Math.hypot(x2 - x1, y2 - y1)
    const d = cross / len
    if (Math.abs(d) <= eps) continue
    const s = Math.sign(d)
    if (sign === 0) sign = s
    else if (s !== sign) return false
  }
  return true
}

const houseOf = (sign1, lagna1) => ((sign1 - lagna1 + 12) % 12) + 1
const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
const POINTS = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

// ------------------------------------------------------------------------------------------------ app
const app = await electron.launch({
  // Source build: launch the app directory (package.json "main" = out/main/index.js) so app.getAppPath() is the project
  // root. Packaged build: launch the bundle's executable.
  ...(PACKAGED ? { executablePath: PACKAGED } : {}),
  args: PACKAGED ? [`--user-data-dir=${userData}`] : [ROOT, `--user-data-dir=${userData}`],
  cwd: ROOT,
  env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1', NODE_ENV: 'production' },
  timeout: 60_000,
})
const proc = app.process()
proc.stdout?.on('data', (d) => log.mainOut.push(...String(d).split('\n').filter(Boolean)))
proc.stderr?.on('data', (d) => log.mainErr.push(...String(d).split('\n').filter(Boolean)))

const page = await app.firstWindow()
page.on('console', (m) => log.console.push({ type: m.type(), text: m.text(), at: `${m.location().url}:${m.location().lineNumber}` }))
page.on('pageerror', (e) => log.pageErrors.push(String(e?.stack ?? e)))
page.setDefaultTimeout(20_000)

let shotNo = 0
async function shot(step, target) {
  shotNo += 1
  const file = join(SHOTS, `${String(shotNo).padStart(2, '0')}-${step}.png`)
  await page.waitForTimeout(250) // let layout / fonts settle
  if (target) await target.screenshot({ path: file })
  else await page.screenshot({ path: file })
  log.shots.push(file)
  console.log(`  shot ${file.slice(ROOT.length + 1)}`)
}

async function step(name, fn) {
  console.log(`- ${name}`)
  try {
    await fn()
  } catch (e) {
    fail(`${name}: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`)
    try {
      await shot(`FAILED-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`)
    } catch {
      // window gone
    }
  }
}

const tab = (label) => page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab', { name: label, exact: true })
async function openTab(label) {
  await tab(label).click()
  await page.waitForTimeout(150)
}
// The segmented controls are radio groups whose (transparent) radio input covers its label: click the radio itself.
async function setStyle(v) {
  await page.getByRole('radiogroup', { name: 'Chart style' }).getByRole('radio', { name: v, exact: true }).click()
  await page.waitForSelector(`figure.chart-${v.toLowerCase()}, .tab-panel:not(:has(figure.chart))`)
}
async function setMode(v) {
  const g = page.getByRole('radiogroup', { name: 'Label language' })
  await g.getByRole('radio', { name: v === 'hi' ? 'देवनागरी' : v, exact: true }).click()
}
async function setTheme(v) {
  await page.locator('.theme-pick select').selectOption(v)
}

/** Engine result for the chart currently open, recomputed through the bridge (same input + settings). */
let engine = null

/** Verify every chart on screen against the engine: cell membership, sign numbers, lagna marker, bounds. */
async function verifyCharts(context) {
  const style = await page.evaluate(() => (document.querySelector('figure.chart')?.className.match(/chart-(north|south|east)/) ?? [])[1] ?? null)
  const figs = await page.evaluate(() =>
    [...document.querySelectorAll('figure.chart[data-varga]')].filter((f) => !f.querySelector('g.av-numbers')).map((f) => ({
      varga: f.getAttribute('data-varga'),
      id: f.getAttribute('data-chart-id'),
      labels: [...f.querySelectorAll('g.lbl[data-kind="natal"]')].map((g) => {
        const t = g.querySelector('text.lbl-text')
        const hit = g.querySelector('rect.hit')
        const x = Number(t.getAttribute('x'))
        const cy = Number(t.getAttribute('y'))
        const w = Number(hit.getAttribute('width')) - 4
        const bb = g.getBBox()
        return { point: g.getAttribute('data-point'), cx: x + w / 2, cy, x, w, bb: { x: bb.x, y: bb.y, w: bb.width, h: bb.height } }
      }),
      badges: f.querySelectorAll('g.badge-btn').length,
      nums: [...f.querySelectorAll('text.sign-num')].map((t) => ({ x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')), text: t.textContent })),
      slash: (() => {
        const l = f.querySelector('line.lagna-mark')
        return l ? ['x1', 'y1', 'x2', 'y2'].map((k) => Number(l.getAttribute(k))) : null
      })(),
    })),
  )
  if (!engine) {
    fail(`${context}: no engine result to compare with`)
    return
  }
  let n = 0
  let bad = 0
  const deva = '०१२३४५६७८९'
  const toLatin = (s) => s.replace(/[०-९]/g, (c) => String(deva.indexOf(c)))
  for (const f of figs) {
    if (!f.varga) continue
    const vc = f.varga === 'D1' ? null : engine.vargas.charts[f.varga]
    if (f.varga !== 'D1' && !vc) continue
    const lagna1 = (f.varga === 'D1' ? engine.lagna.sign : vc.lagnaSign) + 1
    const signOf = (p) => {
      if (f.varga === 'D1') return (p === 'As' ? engine.lagna.sign : engine.bodies[p].sign) + 1
      const pos = vc.positions[p]
      return pos ? pos.sign + 1 : null
    }
    const seen = new Set()
    for (const l of f.labels) {
      if (!POINTS.includes(l.point)) continue
      seen.add(l.point)
      const s = signOf(l.point)
      const poly = style === 'north' ? NORTH[houseOf(s, lagna1)] : style === 'south' ? SOUTH[s] : EAST[s]
      n += 1
      if (!inPoly([l.cx, l.cy], poly)) {
        bad += 1
        fail(`${context} ${f.id}: ${l.point} (sign ${s}) drawn at (${l.cx.toFixed(1)},${l.cy.toFixed(1)}) outside its ${style} cell`)
      }
      const b = l.bb
      if (b.x < 10 || b.y < 10 || b.x + b.w > 390 || b.y + b.h > 390) {
        bad += 1
        fail(`${context} ${f.id}: ${l.point} label box ${JSON.stringify(b)} leaves the chart frame`)
      }
    }
    const expected = POINTS.filter((p) => signOf(p) !== null)
    const missing = expected.filter((p) => !seen.has(p))
    if (missing.length && f.badges === 0) {
      bad += 1
      fail(`${context} ${f.id}: labels missing without an overflow badge: ${missing.join(' ')}`)
    }
    if (style === 'north') {
      if (f.nums.length !== 12) fail(`${context} ${f.id}: ${f.nums.length} sign numbers, expected 12`)
      for (const t of f.nums) {
        const h = Object.entries(NORTH_NUM).find(([, [x, y]]) => Math.abs(x - t.x) < 0.6 && Math.abs(y - t.y) < 0.6)?.[0]
        const want = ((lagna1 - 1 + Number(h) - 1) % 12) + 1
        if (!h || Number(toLatin(t.text)) !== want) {
          bad += 1
          fail(`${context} ${f.id}: sign number "${t.text}" at (${t.x},${t.y}) house ${h}, expected ${want} (display §5.2)`)
        }
      }
    }
    if (style === 'south') {
      const [x, y] = SOUTH_XY[lagna1]
      const want = [x, y + 22, x + 22, y]
      if (!f.slash || f.slash.some((v, i) => Math.abs(v - want[i]) > 1e-6)) {
        bad += 1
        fail(`${context} ${f.id}: lagna slash ${JSON.stringify(f.slash)}, expected ${JSON.stringify(want)} (display §5.3)`)
      }
    }
  }
  check(bad === 0 && n > 0, `${context}: ${n} chart labels across ${figs.length} charts placed in the engine's ${style} cells`)
}

/** Sarvāṣṭakavarga chart form: the number drawn in each cell is the engine's SAV for that cell's sign. */
async function verifySavChart(context) {
  const style = await page.evaluate(() => (document.querySelector('figure.chart')?.className.match(/chart-(north|south|east)/) ?? [])[1] ?? null)
  const r = await page.evaluate(() => {
    const f = [...document.querySelectorAll('figure.chart')].find((x) => x.querySelector('g.av-numbers'))
    if (!f) return null
    return {
      title: f.querySelector('svg > title')?.textContent ?? '',
      nums: [...f.querySelectorAll('text.av-num')].map((t) => ({ x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')), v: Number(t.textContent) })),
    }
  })
  if (!r) return fail(`${context}: no aṣṭakavarga chart form`)
  if (!r.title.startsWith('SAV')) return fail(`${context}: chart form shows "${r.title}", expected SAV by default`)
  const lagna1 = engine.lagna.sign + 1
  let bad = 0
  for (const n of r.nums) {
    let s = null
    for (let k = 1; k <= 12; k++) {
      if (style === 'north' ? inPoly([n.x, n.y], NORTH[k], 0) : inPoly([n.x, n.y], (style === 'south' ? SOUTH : EAST)[k], 0)) s = style === 'north' ? ((lagna1 - 1 + k - 1) % 12) + 1 : k
    }
    if (s === null || engine.sav[s - 1] !== n.v) {
      bad += 1
      fail(`${context}: SAV ${n.v} drawn at (${n.x},${n.y}) = sign ${s}, engine ${s ? engine.sav[s - 1] : '?'}`)
    }
  }
  const total = r.nums.reduce((a, n) => a + n.v, 0)
  check(bad === 0 && r.nums.length === 12 && total === 337, `${context}: 12 SAV numbers in the engine's ${style} cells (total ${total})`)
}

/** Planet table shows the engine's rāśi for every row (English label mode). */
async function verifyTable(context) {
  await setMode('English')
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('table.planets tbody tr')].map((tr) => ({
      p: tr.querySelector('[data-graha]')?.getAttribute('data-graha'),
      sign: tr.querySelectorAll('td')[0]?.textContent ?? '',
    })),
  )
  let bad = 0
  for (const r of rows) {
    const s = r.p === 'As' ? engine.lagna.sign : engine.bodies[r.p]?.sign
    if (s === undefined || !r.sign.includes(SIGN_EN[s])) {
      bad += 1
      fail(`${context}: table row ${r.p} shows "${r.sign}", engine sign ${SIGN_EN[s]}`)
    }
  }
  check(bad === 0 && rows.length === 10, `${context}: planet table rāśi matches the engine for ${rows.length} rows`)
}

/** No horizontal overflow of the page and of panels. */
async function verifyNoOverflow(context) {
  const o = await page.evaluate(() => {
    const out = []
    const de = document.documentElement
    if (de.scrollWidth > de.clientWidth + 1) out.push(`document ${de.scrollWidth}>${de.clientWidth}`)
    // The shell is a 100vh grid: only its panes scroll, never the window itself.
    if (de.scrollHeight > de.clientHeight + 1) out.push(`document height ${de.scrollHeight}>${de.clientHeight}`)
    for (const el of document.querySelectorAll('.panel, .chart, .app-header, .sidebar, .status-bar, .tabs')) {
      if (el.closest('.table-wrap')) continue
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'visible') {
        out.push(`${el.className.split(' ').slice(0, 2).join('.')} ${el.scrollWidth}>${el.clientWidth}`)
      }
    }
    return out
  })
  check(o.length === 0, `${context}: no overflow${o.length ? ` (${o.slice(0, 5).join('; ')})` : ''}`)
}

/**
 * No tofu: every non-ASCII character on screen must be covered by the unicode-range of a bundled Noto face that loads,
 * and must not be one of the code points display §11.5 found missing from the bundled cmaps.
 */
const NOT_IN_CMAP = new Set([...'↑↓→←≥≤│℞◆★□○●△▲▼'])
async function verifyFonts(context) {
  const r = await page.evaluate(async () => {
    await document.fonts.ready
    const seen = new Set()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement
      if (!el || el.closest('.visually-hidden, option') || !el.getClientRects().length) continue
      for (const ch of walker.currentNode.textContent ?? '') if (ch.codePointAt(0) > 0x7e) seen.add(ch)
    }
    const ranges = (ur) =>
      ur.split(',').map((part) => {
        const m = part.trim().replace(/^U\+/i, '').split('-')
        if (m[0].includes('?')) return [parseInt(m[0].replace(/\?/g, '0'), 16), parseInt(m[0].replace(/\?/g, 'F'), 16)]
        const a = parseInt(m[0], 16)
        return [a, m[1] ? parseInt(m[1], 16) : a]
      })
    const faces = [...document.fonts].filter((f) => /^"?Noto /.test(f.family))
    const uncovered = []
    for (const ch of seen) {
      const cp = ch.codePointAt(0)
      const face = faces.find((f) => ranges(f.unicodeRange).some(([a, b]) => cp >= a && cp <= b))
      if (!face) uncovered.push(`U+${cp.toString(16).toUpperCase().padStart(4, '0')} ${ch}`)
      else if (face.status !== 'loaded') await face.load().catch(() => uncovered.push(`U+${cp.toString(16)} (face failed to load)`))
    }
    return { chars: [...seen].join(''), uncovered }
  })
  const banned = [...r.chars].filter((c) => NOT_IN_CMAP.has(c))
  const bad = [...r.uncovered, ...banned.map((c) => `${c} (not in bundled cmap, display §11.5)`)]
  check(bad.length === 0, `${context}: ${r.chars.length} distinct non-ASCII characters covered by bundled fonts${bad.length ? ` (missing: ${bad.join(', ')})` : ''}`)
}

// ------------------------------------------------------------------------------------------------ steps
await step('boot', async () => {
  await page.waitForSelector('.app-header')
  const ud = await app.evaluate(({ app: a }) => a.getPath('userData'))
  check(ud === userData, `userData is the temporary directory (${ud})`)
  await page.waitForSelector('figure.chart svg', { timeout: 30_000 })
  check((await page.locator('.badge-mock').count()) === 0, 'real engine bridge (no MOCK ENGINE badge)')
  await page.evaluate(() => document.fonts.ready)
  // display §3: a first-run dialog MUST ask for the chart style (fresh userData = first run).
  const dlg = page.getByRole('dialog', { name: 'Choose your chart style' })
  await dlg.waitFor()
  check((await dlg.locator('.choice-list button').count()) === 3, 'first-run dialog offers North / South / East')
  await shot('first-run-chart-style')
  await dlg.getByRole('button', { name: /^South Indian/ }).click()
  await dlg.waitFor({ state: 'detached' })
  await shot('boot-sample-chart')
})

const INPUT = { name: 'E2E Chennai 1980', date: '1980-03-15', time: '06:45:00' }

await step('new chart: place search Chennai', async () => {
  await page.getByRole('button', { name: 'New chart' }).click()
  await page.locator('#bf-name').fill(INPUT.name)
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially('Chennai', { delay: 40 })
  const opt = page.getByRole('option').filter({ hasText: 'Chennai' }).first()
  await opt.waitFor()
  await shot('place-search-chennai')
  const text = await opt.textContent()
  check(/Chennai/.test(text ?? '') && /Asia\/Kolkata/.test(text ?? ''), `first Chennai result: ${text?.trim()}`)
  await opt.click()
  check((await page.locator('#bf-tz').inputValue()) === 'Asia/Kolkata', 'time zone filled from the place (Asia/Kolkata)')
  const lat = Number(await page.locator('#bf-lat').inputValue())
  const lon = Number(await page.locator('#bf-lon').inputValue())
  check(Math.abs(lat - 13.08) < 0.1 && Math.abs(lon - 80.27) < 0.1, `coordinates filled (${lat}, ${lon})`)
  await page.locator('#bf-date').fill(INPUT.date)
  await page.locator('#bf-time').fill(INPUT.time)
  await shot('birth-form-filled')
})

await step('compute', async () => {
  await page.getByRole('button', { name: 'Compute chart' }).click()
  // Indian historical-time prompt (astro-core §4.5) only applies before 1956; keep the zone offset if it shows.
  const keep = page.getByRole('button', { name: /^Keep / })
  await Promise.race([page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor(), keep.waitFor().then(() => keep.click())])
  await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
  await page.waitForSelector('figure.chart[data-varga="D1"] svg')
  const meta = await page.locator('.chart-meta').textContent()
  check(/1980-03-15/.test(meta ?? '') && /06:45:00/.test(meta ?? ''), `chart header shows the birth time: ${meta?.slice(0, 80)}`)
  engine = await page.evaluate(async () => {
    const api = window.jyotish
    const s = await api.getSettings()
    const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
    const place = places.value.find((p) => p.name === 'Chennai')
    const r = await api.computeChart({
      input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' },
      settings: s.value.calc,
    })
    if (!r.ok) throw new Error(r.error.message)
    return { lagna: r.value.lagna, bodies: r.value.bodies, vargas: { charts: r.value.vargas.charts }, time: r.value.time, sav: r.value.ashtakavarga.sav }
  })
  check(engine.time.offsetMinutes === 330, `engine resolved Asia/Kolkata to +05:30 (${engine.time.offsetMinutes} min)`)
  console.log(`    engine: lagna ${SIGN_EN[engine.lagna.sign]} ${engine.lagna.degInSign.toFixed(4)}°; ` + POINTS.slice(1).map((p) => `${p} ${SIGN_EN[engine.bodies[p].sign].slice(0, 3)} ${engine.bodies[p].degInSign.toFixed(2)}`).join(', '))
})

await step('Overview (North, English, light)', async () => {
  await setTheme('parchment-light')
  await setStyle('North')
  await setMode('English')
  await openTab('Overview')
  await page.evaluate(() => document.fonts.ready)
  await shot('overview-north-en-light')
  await shot('overview-north-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
  await verifyCharts('overview north')
  await verifyTable('overview table')
  await verifyNoOverflow('overview')
  await verifyFonts('overview english')
})

for (const [style, label] of [
  ['south', 'South'],
  ['east', 'East'],
]) {
  await step(`Overview ${label}`, async () => {
    await setStyle(label)
    await page.waitForSelector(`figure.chart-${style}`)
    await shot(`overview-${style}-en-light`)
    await shot(`overview-${style}-D1-closeup`, page.locator('figure.chart[data-varga="D1"]').first())
    await verifyCharts(`overview ${style}`)
  })
}

await step('label mode IAST', async () => {
  await setStyle('North')
  await setMode('IAST')
  await shot('overview-north-iast')
  await verifyCharts('overview north iast')
  await verifyFonts('overview iast')
})

await step('label mode Devanagari', async () => {
  await setMode('hi')
  await page.evaluate(() => document.fonts.ready)
  await shot('overview-north-devanagari')
  await shot('overview-north-devanagari-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
  await verifyCharts('overview north devanagari')
  await verifyFonts('overview devanagari')
  await setStyle('South')
  await shot('overview-south-devanagari-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
  await verifyCharts('overview south devanagari')
  await setStyle('East')
  await shot('overview-east-devanagari-D1-closeup', page.locator('figure.chart[data-varga="D1"]').first())
  await verifyCharts('overview east devanagari')
})

await step('dark theme', async () => {
  await setMode('English')
  await setStyle('North')
  await setTheme('parchment-dark')
  await shot('overview-north-dark')
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  check(bg !== 'rgb(246, 239, 223)', `dark theme applied (body background ${bg})`)
  await setTheme('parchment-light')
})

await step('Vargas', async () => {
  await openTab('Vargas')
  await page.waitForSelector('.varga-grid figure.chart')
  // vargas §4, §12: the seven secondary-source-only extras carry the UNVERIFIED badge, and only they do
  const unverifiedTiles = await page.locator('.varga-tile:has(.badge-unverified) figure.chart').evaluateAll((fs) => fs.map((f) => f.getAttribute('data-varga')))
  check(unverifiedTiles.join(',') === 'D5,D6,D8,D11,D81,D108,D144', `UNVERIFIED badge on D5 D6 D8 D11 D81 D108 D144 (got ${unverifiedTiles.join(' ')})`)
  await shot('vargas-north')
  await verifyCharts('vargas north')
  await setStyle('South')
  await shot('vargas-south')
  await verifyCharts('vargas south')
  await setStyle('East')
  await shot('vargas-east')
  await verifyCharts('vargas east')
  await setStyle('North')
  await page.getByRole('button', { name: /Enlarge D9/ }).click()
  await page.getByRole('dialog').waitFor()
  await shot('vargas-enlarged-D9')
  await page.keyboard.press('Escape')
  await page.locator('.varga-grid').scrollIntoViewIfNeeded()
  await page.getByText('Viṃśopaka bala').first().scrollIntoViewIfNeeded()
  await shot('vargas-vimshopaka')
  await verifyNoOverflow('vargas')
})

await step('Dashas: Vimśottarī to level 5', async () => {
  await openTab('Daśās')
  const grid = page.getByRole('treegrid')
  await grid.waitFor()
  await shot('dashas-vimshottari')
  // Drill the first mahādaśā down to level 5 through the twisties (not the auto-expanded current path).
  for (let level = 1; level <= 4; level++) {
    const row = grid.locator(`tr[aria-level="${level}"][aria-expanded]`).first()
    if ((await row.getAttribute('aria-expanded')) !== 'true') await row.locator('button.twisty').click()
    await grid.locator(`tr[aria-level="${level + 1}"]`).first().waitFor()
  }
  const l5 = await grid.locator('tr[aria-level="5"]').count()
  check(l5 >= 9, `level-5 (prāṇa) rows visible: ${l5}`)
  check((await grid.locator('tr[aria-level="5"][aria-expanded]').count()) === 0, 'level 5 is the last level (not expandable)')
  await grid.locator('tr[aria-level="5"]').first().scrollIntoViewIfNeeded()
  await shot('dashas-vimshottari-level5')
  for (const sys of ['Yoginī', 'Aṣṭottarī', 'Cara (Jaimini)']) {
    await page.getByRole('tablist', { name: 'Daśā system' }).getByRole('tab', { name: sys }).click()
    await page.getByRole('treegrid').waitFor()
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    await shot(`dashas-${sys.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}`)
  }
  await verifyNoOverflow('dashas')
})

for (const [label, slug, sel] of [
  ['Pañcāṅga', 'panchanga', '.tab-panel'],
  ['Aṣṭakavarga', 'ashtakavarga', '.tab-panel'],
  ['Strength', 'strength', '.tab-panel'],
  ['Jaimini', 'jaimini', '.tab-panel'],
  ['Transits', 'transits', '.tab-panel'],
  ['Settings', 'settings', '.tab-panel'],
]) {
  await step(label, async () => {
    await openTab(label)
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    await page.waitForSelector(`${sel} > *`)
    await page.waitForTimeout(600) // async panels (day pañcāṅga, transit chart)
    await shot(slug)
    const empty = await page.locator('.tab-panel .empty').count()
    check(empty === 0, `${label}: tab rendered content`)
    await verifyNoOverflow(label)
    if (slug === 'transits' || slug === 'jaimini') await verifyCharts(label)
    if (slug === 'ashtakavarga') {
      for (const st of ['North', 'South', 'East']) {
        await setStyle(st)
        await verifySavChart(`${label} ${st}`)
      }
      await setStyle('North')
    }
    // Scroll to the end of long tabs for a second view.
    const tall = await page.locator('.workspace').evaluate((el) => el.scrollHeight > el.clientHeight + 200)
    if (tall) {
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
      await shot(`${slug}-bottom`)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    }
  })
}

await step('Settings: Display section', async () => {
  await page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { name: 'Display' }).click()
  await shot('settings-display')
})

await step('help dialog credits (GeoNames CC BY 4.0, Swiss Ephemeris)', async () => {
  await page.getByRole('button', { name: /^Help/ }).click()
  const dlg = page.getByRole('dialog', { name: 'Help' })
  await dlg.waitFor()
  const links = await dlg.locator('a').evaluateAll((as) => as.map((a) => ({ text: a.textContent, href: a.getAttribute('href'), target: a.getAttribute('target') })))
  const geo = links.find((l) => l.text === 'GeoNames')
  check(geo?.href === 'https://www.geonames.org/', 'help dialog credits GeoNames with an https link')
  check(/CC BY 4\.0/.test((await dlg.textContent()) ?? ''), 'help dialog names the CC BY 4.0 licence')
  check(links.some((l) => l.text === 'Swiss Ephemeris'), 'help dialog credits the Swiss Ephemeris')
  check(links.every((l) => l.href?.startsWith('https://') && l.target === '_blank'), 'credit links are https and open in a new window (main process opens externally)')
  await page.keyboard.press('Escape')
  await dlg.waitFor({ state: 'detached' })
})

await step('save + reload from sidebar', async () => {
  await openTab('Overview')
  const item = page.locator('.chart-list .chart-item', { hasText: INPUT.name })
  check((await item.count()) === 1, 'computed chart was saved to the library')
  // Encryption at rest (src/main/storage.ts): the file on disk is a Keychain-encrypted envelope, no clear-text data.
  const chartDir = join(userData, 'charts')
  const files = existsSync(chartDir) ? readdirSync(chartDir).filter((f) => f.endsWith('.json')) : []
  const texts = files.map((f) => readFileSync(join(chartDir, f), 'utf8'))
  check(texts.length > 0 && texts.every((t) => JSON.parse(t).jyotishEncrypted === 1), `saved chart files are encrypted envelopes (${texts.length} file(s))`)
  check(texts.every((t) => !t.includes(INPUT.name) && !t.includes('Chennai')), 'saved chart files contain no clear-text name or place')
  // Open the sample chart first (new chart, unsaved), then reopen the saved one from the sidebar.
  await page.getByRole('button', { name: 'New chart' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.reload()
  await page.waitForSelector('.chart-list .chart-item')
  await page.locator('.chart-list .chart-item', { hasText: INPUT.name }).click()
  await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
  await page.waitForSelector('figure.chart[data-varga="D1"] svg')
  await shot('reloaded-from-sidebar')
  check((await page.locator('.chart-list li.active .ci-name').textContent()) === INPUT.name, 'sidebar marks the reloaded chart active')
  await verifyCharts('reloaded chart')
  await verifyTable('reloaded table')
})

await step('ambiguous DST time (New York 2021-11-07 01:30)', async () => {
  await page.getByRole('button', { name: 'New chart' }).click()
  await page.locator('#bf-name').fill('E2E DST ambiguity')
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially('New York', { delay: 30 })
  const opt = page.getByRole('option').filter({ hasText: 'America/New_York' }).first()
  await opt.waitFor()
  await opt.click()
  await page.locator('#bf-date').fill('2021-11-07')
  await page.locator('#bf-time').fill('01:30:00')
  await page.getByRole('button', { name: 'Compute chart' }).click()
  const dlg = page.getByRole('dialog', { name: 'This local time occurred twice' })
  await dlg.waitFor()
  const choices = await dlg.locator('.choice-list button').allTextContents()
  check(choices.length === 2 && /−04:00|-04:00/.test(choices[0]) && /−05:00|-05:00/.test(choices[1]), `two offsets offered: ${choices.map((c) => c.replace(/\s+/g, ' ').trim()).join(' | ')}`)
  await shot('dst-ambiguous-prompt')
  await dlg.locator('.choice-list button').nth(1).click()
  await page.locator('.chart-header .chart-name', { hasText: 'E2E DST ambiguity' }).waitFor()
  const meta = await page.locator('.chart-meta').textContent()
  check(/01:30:00/.test(meta ?? '') && /05:00/.test(meta ?? ''), `later instant chosen, header shows ${meta?.slice(0, 70)}`)
  await shot('dst-resolved-chart')
})

await step('nonexistent DST time (New York 2021-03-14 02:30)', async () => {
  await page.getByRole('button', { name: 'Edit birth data' }).click()
  await page.locator('#bf-date').fill('2021-03-14')
  await page.locator('#bf-time').fill('02:30:00')
  await page.getByRole('button', { name: 'Compute chart' }).click()
  const dlg = page.getByRole('dialog', { name: 'This local time did not exist' })
  await dlg.waitFor()
  // Spring forward in New York: the clock went from EST (UTC−05:00, the old offset) to EDT (UTC−04:00, the new one).
  // 02:30 read on the old offset is 07:30Z, on the new offset 06:30Z.
  const choices = (await dlg.locator('button.choice').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
  const oldChoice = choices.find((t) => t.startsWith('UTC−05:00'))
  const newChoice = choices.find((t) => t.startsWith('UTC−04:00'))
  check(
    choices.length === 2 && /07:30:00Z/.test(oldChoice ?? '') && /old offset/.test(oldChoice ?? '') && /06:30:00Z/.test(newChoice ?? '') && /new offset/.test(newChoice ?? ''),
    `gap offsets labelled correctly: ${choices.join(' | ')}`,
  )
  const gapText = (await dlg.innerText()).replace(/\s+/g, ' ')
  check(/from 2021-03-14 02:00:00 to 2021-03-14 03:00:00/.test(gapText), 'gap dialog names the clock jump 02:00:00 to 03:00:00')
  await shot('dst-gap-prompt')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Cancel' }).click()
})

// ------------------------------------------------------------------------------------------------ teardown
await app.close().catch(() => undefined)
await new Promise((r) => setTimeout(r, 300))
rmSync(userData, { recursive: true, force: true })

const consoleErrors = log.console.filter((m) => m.type === 'error')
const consoleWarnings = log.console.filter((m) => m.type === 'warning')
// Main-process error logs: our own "[main]"/"[storage]" lines on stderr, uncaught errors, and Chromium ERROR/FATAL lines.
const mainErrors = log.mainErr.filter((l) => /\[main\]|\[storage\]|Uncaught|Error:|:ERROR:|:FATAL:/.test(l))
for (const m of consoleErrors) fail(`renderer console error: ${m.text} (${m.at})`)
for (const e of log.pageErrors) fail(`page error: ${e}`)
for (const l of mainErrors) fail(`main error log: ${l}`)

const summary = {
  ok: log.failures.length === 0,
  checks: log.checks.length,
  failures: log.failures,
  screenshots: log.shots.map((f) => f.slice(ROOT.length + 1)),
  console: { total: log.console.length, errors: consoleErrors.length, warnings: consoleWarnings.map((m) => m.text) },
  pageErrors: log.pageErrors.length,
  main: { stdout: log.mainOut, stderr: log.mainErr },
}
writeFileSync(join(SHOTS, 'e2e-report.json'), `${JSON.stringify(summary, null, 2)}\n`)
console.log(`\n${summary.ok ? 'E2E PASSED' : 'E2E FAILED'}: ${log.checks.length} checks, ${log.failures.length} failures, ${log.shots.length} screenshots`)
console.log(`console: ${log.console.length} messages (${consoleErrors.length} errors, ${consoleWarnings.length} warnings); page errors: ${log.pageErrors.length}; main stderr lines: ${log.mainErr.length}`)
process.exit(summary.ok ? 0 : 1)
