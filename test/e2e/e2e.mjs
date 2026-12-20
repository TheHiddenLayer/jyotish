/**
 * Electron end-to-end + visual QA run (GOALS.md "E2E" and "Observability").
 *
 * Run: `npm run e2e` (= `npm run build && node test/e2e/e2e.mjs`).
 *
 * Launches the BUILT app (out/main/index.js) through Playwright's `_electron` API with a throw-away userData directory,
 * records every renderer console message, every page error and the main process's stdout/stderr, and drives the golden
 * path: new chart -> place search "Chennai" -> pick -> 1980-03-15 06:45:00 -> compute -> every workspace tab (Viṃśottarī
 * drilled to level 5) -> chart styles North/South/East -> label modes English/IAST/Devanagari -> light/dark themes ->
 * theme boot (no compositor frame in the wrong scheme on a reload or a cold start) -> save + reload from the library
 * (Home) -> Edit -> Clear -> a new person saves a second chart (the edited one is kept) -> ambiguous DST wall time (New
 * York 2021-11-07 01:30) shows the resolution prompt -> the shell (window chrome, status bar, warning banner, ⌘K, digit
 * sections, chart tabs, inspector and time bar, window fit and zoom, the changed-defaults notice in a second instance).
 *
 * The app is launched with JYOTISH_E2E=1, so the main process shows no native modal (plan D33), and with
 * --disable-gpu-rasterization (SCOPE C16) and --disable-partial-raster (C181), so two captures of one DOM are
 * byte-identical for the pixel checks;
 * E2E_GPU_RASTER=1 keeps GPU raster, for perf figures with the GPU on (the pixel checks are then not deterministic,
 * and the run says so). It is drawn in sRGB (--force-color-profile=srgb, IN-sandhi §10), so a shot stores the page's own
 * colours, with no colour profile embedded, whatever the display's profile. Every instance gets these switches
 * (lib/harness.mjs LAUNCH_SWITCHES): the harness's own and each one a step launches itself in a fresh profile (the
 * new-chart, shell and panchanga steps); a shot that embeds a profile fails. Screenshots go to
 * E2E_SHOTS_DIR when it is set, else to dist-e2e/shots (plan-final D30: a run never rewrites docs/screenshots).
 * E2E_SHOTS_DIR must name a new or empty folder, or one that holds only this harness's own files from an earlier run;
 * any other folder is refused, so a mistyped path never has its files overwritten. Before a run, only the harness's
 * own stale screenshots (`<NN>-<step>.png`) are deleted.
 *
 * Besides the golden path, every view is checked for developer strings (raw settings keys, "undefined", "NaN",
 * "[object", "TODO", in text, SVG tooltips, field values and attributes; the check is itself tested against seeded
 * defects), for tabular figures on every rendered digit (DESIGN.md I1), for weights and real italics (§2.2), for clipped
 * field values and ellipsised text, and for 24 px hit targets (§6). Glyph coverage by the bundled fonts (no tofu, no
 * system fallback, not even for ASCII) is checked over the whole document on: the first-run dialog over the sample
 * chart, the birth form, the Overview in English, IAST and Devanagari (plus the IAST set from the bundled Inter and
 * Source Serif 4 faces), Vargas and its enlarged D9 dialog, Daśās (Viṃśottarī at level 5, then Cara), every
 * viewTabStep tab (Pañcāṅga, Aṣṭakavarga, Strength, Jaimini, Transits, Settings calculation), the Settings display
 * section, the help dialog and both DST dialogs. Known misses are owner-tagged in lib/fonts.mjs FONT_TOLERANCES.
 * The High contrast themes are shot and their ink measured at the end.
 *
 * Layout (plan-final §2.7, §8): this file is the driver (launch, the step list in order, the report).
 * - lib/harness.mjs: launch, check / fail / shot / step, openTab, panel, toWorkspace, home, openSettings, palette,
 *   setStyle, setMode, setTheme, verifyNoOverflow,
 *   verifyNoDevStrings (+ selfTestDevStrings), verifyNoClipping (+ selfTestNoClipping), verifyHitTargets, viewTabStep,
 *   the owner-tagged tolerance lists and the report.
 * - lib/fonts.mjs: verifyFonts, verifyIast, verifyTabularNums, verifyTypeAudit (+ verifyTypeFloor, also run over the
 *   charts after every verifyCharts), verifyHyphens (and a woff2 cmap reader).
 * - lib/charts.mjs: the spec geometry and verifyCharts, verifyChartVaries, verifySavChart, verifyTable (independent of the renderer's own
 *   geometry code: every chart label inside the cell the engine's sign puts it in, display §5).
 * - steps/<name>.mjs: one module per area, each exporting `run(ctx)`; the owner of an area owns its step file.
 * - steps/instruments/<slug>.mjs and <slug>.motion.mjs (INSTRUMENTS-PORT §3.3, §4.7): one step per instrument package,
 *   loaded by name (no edit here when a package adds one), the first kind before `dashas-clock` and the motion kind
 *   (Playwright's fake clock) after it; their step names are `instruments/<slug>` and `instruments/<slug>.motion`.
 *   lib/instruments.mjs holds the kit's helpers they share (T-ANG, T-TIME, T-COUNT, T-EQ, T-AUDIT, T-MOTION, T-A11Y,
 *   T-PERF, T-TRAD, T-LINK, T-IDLE, T-STATE).
 *
 * Targeted runs: E2E_STEPS=<step file names, comma-separated> (e.g. `E2E_STEPS=panchanga,transits`) runs only those
 * steps, in golden-path order, after `boot` and `new-chart` (the sample chart and the golden-path chart every later step
 * reads); `shell` also brings `dst` (see NEEDS). A targeted run prints "E2E PASSED (partial: …)" and its
 * report says `partial`: it is the fast loop while fixing one area; only a full run passes a change. Unknown names are
 * refused. A targeted run loads only the instrument steps it names, so another package's step file that does not load
 * yet (one mid-edit in the shared tree) stops no other package's run; a full run loads them all. The window stays out of sight (src/main/window.ts "Quiet windows"); JYOTISH_E2E_VISIBLE=1 shows it.
 *
 * Exit code 0 only if every step passed and there were no console errors, page errors or main-process error logs.
 */
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { finish, launch } from './lib/harness.mjs'
import { verifyCharts, verifyChartVaries, verifySavChart, verifyTable } from './lib/charts.mjs'
import { verifyFonts, verifyHyphens, verifyIast, verifyTabularNums, verifyTypeAudit, verifyTypeFloor } from './lib/fonts.mjs'
import * as boot from './steps/boot.mjs'
import * as newChart from './steps/new-chart.mjs'
import * as overview from './steps/overview.mjs'
import * as theme from './steps/theme.mjs'
import * as themeBoot from './steps/theme-boot.mjs'
import * as vargas from './steps/vargas.mjs'
import * as dashas from './steps/dashas.mjs'
import * as panchanga from './steps/panchanga.mjs'
import * as ashtakavarga from './steps/ashtakavarga.mjs'
import * as strength from './steps/strength.mjs'
import * as jaimini from './steps/jaimini.mjs'
import * as yogas from './steps/yogas.mjs'
import * as transits from './steps/transits.mjs'
import * as settings from './steps/settings.mjs'
import * as help from './steps/help.mjs'
import * as shell from './steps/shell.mjs'
import * as library from './steps/library.mjs'
import * as compare from './steps/compare.mjs'
import * as dst from './steps/dst.mjs'
import * as dashasClock from './steps/dashas-clock.mjs'
import * as highContrast from './steps/high-contrast.mjs'
import * as security from './steps/security.mjs'
import * as savedChart from './steps/saved-chart.mjs'

// The instrument steps (steps/instruments/*.mjs, none before the first instrument package lands), loaded before the
// app is launched (a step that fails to load stops the run before a window opens); a targeted run loads only those it
// names (`mod` null for the rest, which it does not run). They run after the host views'
// steps and `savedChart`, before `dashasClock`; their motion steps (*.motion.mjs) install Playwright's fake clock
// themselves and run after `dashasClock`, before `highContrast`. Each kind runs in file-name order.
const INSTRUMENT_STEPS = join(dirname(fileURLToPath(import.meta.url)), 'steps', 'instruments')
const wanted = (process.env.E2E_STEPS ?? '').split(',').map((x) => x.trim()).filter(Boolean)
async function instrumentSteps(motion) {
  let files = []
  try {
    files = readdirSync(INSTRUMENT_STEPS)
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  const mine = files.filter((f) => f.endsWith('.mjs') && f.endsWith('.motion.mjs') === motion).sort()
  return Promise.all(
    mine.map(async (f) => {
      const name = `instruments/${f.replace(/\.mjs$/, '')}`
      if (wanted.length && !wanted.includes(name)) return { name, mod: null }
      const mod = await import(pathToFileURL(join(INSTRUMENT_STEPS, f)).href)
      if (typeof mod.run !== 'function') throw new Error(`steps/instruments/${f} exports no run(ctx)`)
      return { name, mod }
    }),
  )
}
const instruments = await instrumentSteps(false)
const instrumentsMotion = await instrumentSteps(true)

const ctx = await launch()
// Every chart verifyCharts reads is also held to the type floor (SCOPE I4), in whatever style and label language the
// step drew it: the views' own audits see only their default North chart (INT-R f4, QA coh-q3 item 5).
ctx.verifyCharts = async (context) => {
  await verifyCharts(ctx, context)
  await verifyTypeFloor(ctx, `${context} charts and legends`, { within: 'figure.chart, .chart-legend' })
}
// An unknown birth time's open marks (ruling W8: open sign, open R / C and arrow, dashed lagna marks, spoken houses) on
// every chart on screen, against the engine's `indeterminate` keys for the chart (`keys`). Wired (U2 request, Wave 2A
// close): it was exported and never called, so no step held the W8 open-mark rule on screen.
ctx.verifyChartVaries = (context, keys) => verifyChartVaries(ctx, context, keys)
ctx.verifySavChart = (context) => verifySavChart(ctx, context)
ctx.verifyTable = (context) => verifyTable(ctx, context)
ctx.verifyFonts = (context) => verifyFonts(ctx, context)
ctx.verifyIast = (context) => verifyIast(ctx, context)
ctx.verifyTabularNums = (context) => verifyTabularNums(ctx, context)
ctx.verifyTypeAudit = (context, opts) => verifyTypeAudit(ctx, context, opts)
ctx.verifyHyphens = (context) => verifyHyphens(ctx, context)

// The order is the golden path; `dashasClock` installs a fake clock for the rest of the run, so only steps that do not
// read the time may follow it (`highContrast` only switches themes and is appended there so that every earlier
// screenshot keeps its number). `shell` follows `dst`: it needs the DST chart's tab and warning. Its tab checks close
// every chart tab but the golden path's chart and the DST chart (whatever the steps before left open, the boot step's
// sample included) and then always open a third chart tab of their own, so a targeted `shell` run needs `dst` alone.
// `security` (E2) follows `boot`: it reads the menu, the page and the keys on the first chart, and takes a screenshot
// only in a packaged run. `savedChart` (E17) needs the golden path's saved chart and reloads the window on it, so it
// runs after the steps that need their tabs, and before `dashasClock` (which reloads under the fake clock anyway).
const STEPS = [boot, security, newChart, overview, theme, themeBoot, vargas, dashas, panchanga, ashtakavarga, strength, jaimini, yogas, transits, settings, help, library, compare, dst, shell, savedChart, ...instruments.map((s) => s.mod), dashasClock, ...instrumentsMotion.map((s) => s.mod), highContrast]
const NAMES = ['boot', 'security', 'new-chart', 'overview', 'theme', 'theme-boot', 'vargas', 'dashas', 'panchanga', 'ashtakavarga', 'strength', 'jaimini', 'yogas', 'transits', 'settings', 'help', 'library', 'compare', 'dst', 'shell', 'saved-chart', ...instruments.map((s) => s.name), 'dashas-clock', ...instrumentsMotion.map((s) => s.name), 'high-contrast']
console.log(`instrument steps: ${instruments.length} (${instruments.map((s) => s.name).join(', ') || 'none'}), motion steps: ${instrumentsMotion.length} (${instrumentsMotion.map((s) => s.name).join(', ') || 'none'})`)
const ALWAYS = ['boot', 'new-chart']
const NEEDS = { shell: ['dst'] }
const unknown = wanted.filter((n) => !NAMES.includes(n))
if (unknown.length) {
  console.error(`E2E_STEPS: unknown step ${unknown.join(', ')}; the steps are ${NAMES.join(', ')}`)
  process.exit(2)
}
const chosen = new Set(wanted.length ? [...ALWAYS, ...wanted, ...wanted.flatMap((n) => NEEDS[n] ?? [])] : NAMES)
ctx.partial = wanted.length ? NAMES.filter((n) => chosen.has(n)) : null
if (ctx.partial) console.log(`E2E_STEPS: running ${ctx.partial.join(', ')} (partial run)`)
// A step that throws fails the run there and stops it; `finish` still closes the app, removes its profile dir and
// writes the report (the process's exit and signals remove what a throw outside a step leaves: lib/cleanup.mjs).
let running = null
try {
  for (const [i, s] of STEPS.entries())
    if (chosen.has(NAMES[i])) {
      running = NAMES[i]
      await s.run(ctx)
    }
} catch (e) {
  const left = NAMES.filter((n, i) => chosen.has(n) && i > NAMES.indexOf(running))
  ctx.fail(`step ${running} threw, so the run stopped there${left.length ? ` (not run: ${left.join(', ')})` : ''}: ${e?.stack ?? e}`)
}

await finish(ctx)
