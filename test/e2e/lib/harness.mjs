/**
 * e2e harness (plan-final §2.7: owned by U1a in Wave 0, then INT): screenshot folder, app launch, the check / step /
 * shot primitives, the shared view helpers (tab, chart style, label mode, theme) and the report.
 *
 * Every step module receives the `ctx` that `launch()` returns (plus the chart and font helpers the driver binds onto
 * it, see e2e.mjs) and must only talk to the app through it.
 */
import { _electron as electron } from 'playwright'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cutWords, shownUnion, visibleBox } from './boxes.mjs'
import { killAtExit, removeAtExit, sweep } from './cleanup.mjs'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
/**
 * The app directory Electron launches: the project root (package.json "main" = out/main/index.js), or E2E_APP_DIR, a
 * snapshot of a finished build (package.json + out/, with node_modules and resources linked) so that several runs can
 * test their own build while another agent rebuilds out/. Source files and fixtures are always read from ROOT.
 */
export const APP_DIR = process.env['E2E_APP_DIR'] ? resolve(process.env['E2E_APP_DIR']) : ROOT

/** E2E_GPU_RASTER=1 keeps GPU raster, for perf figures only: the pixel checks are then not deterministic. */
const GPU_RASTER = process.env['E2E_GPU_RASTER'] === '1'
/**
 * The switches every instance of the app is launched with: the harness's own and each one a step launches itself (a
 * fresh profile in a second app; also `ctx.LAUNCH_SWITCHES`). The page is rastered on the CPU (SCOPE C16, IK.md §16):
 * two captures of a page that has not changed are then byte-identical, which the zero-tolerance pixel checks need (GPU
 * raster drew one row of a 1 px line with two different coverages between captures of one DOM). A tile is rastered
 * whole, never only its changed part (`--disable-partial-raster`, SCOPE C181): with partial raster the Orrery's frame
 * after a MORPH to Sun differed from its cold render by one level in 19 to 27 pixels along two ring arcs, its DOM the
 * cold render's, in every run of 2026-12-19; with whole tiles the two are byte-identical. The page is drawn in
 * sRGB whatever the display's colour profile (IN-sandhi §10, S12's request of wave 5): a shot's pixels are then the
 * page's own colours. Under the display's profile a shot stored that profile's values with the profile embedded
 * (`iCCP`; in run IK-w6-r1, "Display P3 Gamut with sRGB Transfer"), so the accent #0A64D8 (tokens.css) was stored as
 * #2c62d1, and a profile changed during a run would shift its later shots.
 */
export const LAUNCH_SWITCHES = [...(GPU_RASTER ? [] : ['--disable-gpu-rasterization', '--disable-partial-raster']), '--force-color-profile=srgb']

/**
 * The PNG chunk types before the first `IDAT` (each chunk: a 4-byte length, its type, its data and a 4-byte CRC, after
 * the 8-byte signature), so a shot that embeds a colour profile (`iCCP`) is told from one stored in sRGB.
 */
const headChunks = (png) => {
  const types = []
  for (let at = 8; at + 8 <= png.length; ) {
    const type = png.toString('latin1', at + 4, at + 8)
    if (type === 'IDAT') break
    types.push(type)
    at += 12 + png.readUInt32BE(at)
  }
  return types
}

/** The files this harness writes into the screenshot folder: `shot()` names (`<NN>-<step>.png`) and the report. */
const SHOT_FILE = /^\d{2,}-[A-Za-z0-9-]+\.png$/
const REPORT_FILE = 'e2e-report.json'

/** A path for the log: relative to the repository when inside it. */
export const shown = (f) => {
  const r = relative(ROOT, f)
  return r.startsWith('..') || isAbsolute(r) ? f : r
}

/**
 * The screenshot folder: E2E_SHOTS_DIR when set, else dist-e2e/shots (plan-final D30; a run never rewrites
 * docs/screenshots, which INT refreshes for the README). JYOTISH_APP=<path to Jyotish.app/Contents/MacOS/Jyotish> runs
 * the same checks against a packaged build; its screenshots default to a scratch dir so they never mix with a source
 * run's. E2E_SHOTS_DIR must name a new or empty folder, or one that holds only this harness's own files from an
 * earlier run; any other folder is refused, so a mistyped path never has its files overwritten.
 */
function prepareShots() {
  const PACKAGED = process.env['JYOTISH_APP']
  const SHOTS_DIR = process.env['E2E_SHOTS_DIR']
  // Set but empty (e.g. `E2E_SHOTS_DIR=$UNSET_VAR`) is a caller mistake, never a request for the default folder.
  if (SHOTS_DIR !== undefined && SHOTS_DIR.trim() === '') {
    console.error('E2E: E2E_SHOTS_DIR is set but empty. Name a folder, or unset it for the default dist-e2e/shots.')
    process.exit(1)
  }
  const SHOTS = SHOTS_DIR
    ? resolve(SHOTS_DIR)
    : PACKAGED
      ? realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-shots-')))
      : join(ROOT, 'dist-e2e', 'shots')
  if (SHOTS_DIR) {
    // A caller-named folder is used only when it is new, empty, or holds nothing but this harness's files (macOS
    // Finder's .DS_Store aside), so E2E_SHOTS_DIR=~/Desktop or a mistyped path is refused before anything is written.
    let entries = []
    try {
      entries = readdirSync(SHOTS)
    } catch (e) {
      if (e?.code !== 'ENOENT') {
        console.error(`E2E: E2E_SHOTS_DIR=${SHOTS} cannot be used: ${e?.message ?? String(e)}`)
        process.exit(1)
      }
    }
    const foreign = entries.filter((f) => !SHOT_FILE.test(f) && f !== REPORT_FILE && f !== '.DS_Store')
    if (foreign.length > 0) {
      const named = foreign.slice(0, 5).join(', ') + (foreign.length > 5 ? `, and ${foreign.length - 5} more` : '')
      console.error(`E2E: E2E_SHOTS_DIR=${SHOTS} holds files this harness did not write (${named}). Name a new or empty folder.`)
      process.exit(1)
    }
  }
  return { SHOTS, PACKAGED }
}

/**
 * Developer strings a view may still show, by owner (plan-redesign §3.1 "Remove dev strings" gives the fixes to the
 * view owners of plan-final §8). Each entry names its owner, who deletes it with the fix; `finish` lists entries that
 * matched nothing in a run. An entry lists exact texts, so a new developer string in the same view still fails. A hit
 * is `{ text, name, where }`: the visible text (whitespace collapsed), the pattern it matched (a settings key path, a raw value such as LAHIRI, or "§" / "undefined"
 * / ...), and where it sits (collectDevTexts: `dialog "<name>"`, the view of its `view-<v>` root, or `shell`; then
 * `/status-bar`, `/chart-header` or `/panchanga-dl` inside those parts; " @title", " @svg-title", " @value",
 * " @selected" etc. for a text that is not a text node, " @sr" for a visually hidden one).
 */
// Empty (INT-R): the I2 (BirthForm) and S8 (Settings copy) entries matched nothing in INTR-0 and earlier runs, as
// `finish` reported; their owners removed the strings, so any developer string now fails wherever it shows.
const DEV_STRING_TOLERANCES = []

/**
 * Hit targets under DESIGN.md §6's 24 × 24 px that the views still had when U1a landed (none of them U1a's). Each entry
 * names its owner, who deletes it with the fix; `finish` lists entries that matched nothing. A hit is
 * `{ el, classes, text, w, h, where }` (collectSmallTargets); an entry names exact classes, so a new small control in the
 * same view still fails.
 */
const HIT_TARGET_TOLERANCES = []

/**
 * Sanskrit names that the app writes in IAST, as `[ascii, iast]`: an ASCII transliteration of one is a third spelling
 * beside the IAST the rest of the window writes. QA cohesion item 1 (major): English mode wrote `Rahu` (labels.ts
 * POINT_NAMES.Ra.english, display §2.1, the IAST without its macron) in the Grahas table and the Vargas texts beside
 * `Rāhu kāla`, `Rāhu and Ketu` and the Daśā tree's `Rāhu`; model/names.ts `pointEnglish` writes a point with no English
 * name of its own in its IAST, in every label mode. `chakra` (INT-R Wave 2A close, W7 and ruling 14: cakra, never
 * chakra) reached the Compare screen as `Pītāmbarā chakra` (settingsMeta/matching.ts) with no audit to catch it; a
 * quotation keeps its source's spelling (asciiNameHits). The parts of a varga's sign follow: the engine names them in
 * Santhanam's ASCII (engine/vargas.ts, BPHS ch. 6) and every surface writes them through model/vargaNames.ts `partName`
 * (vargas §5); a surface that prints the engine's spelling raw (BT2's part name, S12-BT-b2fix1) is a third spelling.
 * After them, every other pair of the tables the app writes in IAST in every label mode (vargaNames.ts: the parts'
 * deities, D20's goddesses, the Viṃśopaka grades, the aṃśa groups, the D60 aṃśas; planetFacts.ts: the saṃvatsaras,
 * which every caller writes in `sanskritMode`, never the English mode's spelling) whose ASCII holds a letter run IAST
 * never writes (`sh`, `w`, `ee`, `oo`, `aa`, `chch`, `ng`, `nj`) and is no IAST of the tables: no other table
 * spelling is surely wrong, as `Maya`, `Kali` or `Bhadra` is itself IAST, and `th` (`Apampathi`) is IAST's थ. Each
 * pair is the app's own (`Pingala` is D20's Piṅgalā and the saṃvatsara Piṅgala: one ASCII, two IAST), and the list
 * holds every pair of that rule (e2eHelpers.test.ts reads both from the tables; review 2 of wave 3: the D60 and
 * saṃvatsara spellings were left out on a claim of English mode that no caller makes).
 */
const ASCII_NAMES = [
  ['Rahu', 'Rāhu'],
  ['chakra', 'cakra'],
  ['Chakra', 'Cakra'],
  ['Durvasa', 'Durvāsā'],
  ['Sanatana', 'Sanātana'],
  ['Manushya', 'Manuṣya'],
  ['Rakshasa', 'Rākṣasa'],
  ['Varuna', 'Varuṇa'],
  ['Vayu', 'Vāyu'],
  ['Isana', 'Īśāna'],
  ['Ganesa', 'Gaṇeśa'],
  ['Aswini Kumara', 'Aśvinīkumāra'],
  ['Vishnu', 'Viṣṇu'],
  ['Kshara', 'Kṣāra'],
  ['Ksheera', 'Kṣīra'],
  ['Ikshurasa', 'Ikṣurasa'],
  ['Shuddhajala', 'Śuddhajala'],
  ['Viswakarma', 'Viśvakarmā'],
  ['Vrishadhwaja', 'Vṛṣadhvaja'],
  ['Tvashta', 'Tvaṣṭā'],
  ['Pusha', 'Pūṣā'],
  ['Lakshmi', 'Lakṣmī'],
  ['Pratyangira', 'Pratyaṅgirā'],
  ['Chuchchuka', 'Cucchukā'],
  ['Dhoomavathi', 'Dhūmāvatī'],
  ['Matangi', 'Mātaṅgī'],
  ['Vaarahi', 'Vārāhī'],
  ['Vaishnavi', 'Vaiṣṇavī'],
  ['Mangala', 'Maṅgalā'],
  ['Atipoorna', 'Atipūrṇa'],
  ['Poorna', 'Pūrṇa'],
  ['Swalpa', 'Svalpa'],
  ['Atiswalpa', 'Atisvalpa'],
  ['Heena', 'Hīna'],
  ['Atiheena', 'Atihīna'],
  ['Vyanjana', 'Vyañjana'],
  ['Nagapushpa', 'Nāgapuṣpa'],
  ['Kalpavriksha', 'Kalpavṛkṣa'],
  ['Uchchaisrava', 'Uccaiḥśravas'],
  ['Yaksha', 'Yakṣa'],
  ['Pingala', 'Piṅgalā'],
  ['Poornachandra', 'Pūrṇacandra'],
  ['Bhrashta', 'Bhraṣṭa'],
  ['Purishaka', 'Purīṣaka'],
  ['Marutwan', 'Marutvān'],
  ['Kaala', 'Kāla'],
  ['Maheswara', 'Maheśvara'],
  ['Kshiteesa', 'Kṣitīśa'],
  ['Vishadagdha', 'Viṣadagdha'],
  ['Vamsakshaya', 'Vaṃśakṣaya'],
  ['Seetala', 'Śītala'],
  ['Karaladamshtra', 'Karāladaṃṣṭra'],
  ['Praveena', 'Pravīṇa'],
  ['Kroora', 'Krūra'],
  ['Atiseetala', 'Atiśītala'],
  ['Shukla', 'Śukla'],
  ['Angirasa', 'Āṅgirasa'],
  ['Shrimukha', 'Śrīmukha'],
  ['Ishvara', 'Īśvara'],
  ['Vrisha', 'Vṛṣa'],
  ['Sharvari', 'Śārvarī'],
  ['Shubhakrit', 'Śubhakṛt'],
  ['Shobhakrit', 'Śobhakṛt'],
  ['Vishvavasu', 'Viśvāvasu'],
  ['Plavanga', 'Plavaṅga'],
  ['Raktakshi', 'Raktākṣī'],
  ['Akshaya', 'Akṣaya'],
]
/**
 * ASCII names a view still writes, by owner, as DEV_STRING_TOLERANCES: each entry names its owner and the request
 * filed for it, matches exact texts in one place, and is deleted with the fix; `finish` lists entries that matched
 * nothing. A hit is `{ text, name, where }` (asciiNameHits).
 */
const ASCII_NAME_TOLERANCES = [
  // (the U3/S1 entry, components/planetFacts.ts grahaCellName in the Grahas table and the enlarged varga dialogs, was
  // dropped in INT-R w2a: it wrote POINT_NAMES english, and that is `Rāhu` now, display §2.1; so was U8a's, Vargas.tsx
  // and VargaMatrix.tsx POINT_WORD `Ra: Rahu`, once no renderer source wrote ASCII `Rahu`)
]

/**
 * The label languages `ctx.setMode` takes, by the view bar's option name, with the display settings each stores (the
 * renderer's model/names.ts `labelModePatch`, which e2eHelpers.test.ts holds these equal to).
 */
export const LABEL_LANGUAGES = {
  English: { script: 'en', nameStyle: 'simple' },
  IAST: { script: 'en', nameStyle: 'iast' },
  hi: { script: 'hi', nameStyle: 'devanagari' },
}

/**
 * How far apart two reads of the stored settings must agree before a step takes them as saved (ms), and how many reads
 * after the first it makes at most (about 3 s): a display change is saved only once the display has been idle for
 * state.tsx's 300 ms `DISPLAY_SAVE_IDLE_MS` (the shell's request, wave 3: a change made in the last 300 ms of a step was
 * read unsaved as the next step began, and a recovery put back a value the app had already left).
 */
export const SETTINGS_SETTLE_MS = 350
export const SETTINGS_SETTLE_TRIES = 8

/** Reads `read()` until two reads `SETTINGS_SETTLE_MS` apart (`wait(ms)` between) agree, at most `SETTINGS_SETTLE_TRIES` more; the last read otherwise. */
export async function settledRead(read, wait) {
  let was = await read()
  for (let i = 0; i < SETTINGS_SETTLE_TRIES; i++) {
    await wait(SETTINGS_SETTLE_MS)
    const now = await read()
    if (JSON.stringify(now) === JSON.stringify(was)) return now
    was = now
  }
  return was
}

/**
 * The settings as saved when a step begins: where the app flushes its pending display save on asking (`flush()` true:
 * `window.__verify.flushDisplay()`, resolved once the save is stored), one read after it; else `settledRead`, whose
 * two equal reads 350 ms apart a save later than that under load still reads unsaved (review 1: the app saves 300 ms
 * after the last change, a margin of 50 ms). `{ settings, flushed }`.
 */
export async function savedSettings(flush, read, wait) {
  if (await flush()) return { settings: await read(), flushed: true }
  return { settings: await settledRead(read, wait), flushed: false }
}

/**
 * In the page: flushes the app's pending display save (`window.__verify.flushDisplay()`, IK.md §16) and says whether
 * the save is stored: false where the app gives no hook, and where the hook resolves to false (it stored nothing), so
 * the step's settings are then read as two reads that agree, never taken as saved.
 */
export async function flushDisplayHook() {
  const f = window.__verify?.flushDisplay
  if (typeof f !== 'function') return false
  return (await f()) !== false
}

/** Whether stored settings (`getSettings`' value, or null) hold the label language `v` (`LABEL_LANGUAGES`). */
export function labelsStored(settings, v) {
  const want = LABEL_LANGUAGES[v]
  return !!want && settings?.display.labels.script === want.script && settings?.display.nakshatra.nameStyle === want.nameStyle
}

/** Owner-tagged tolerance lists: `finish` names every entry that matched nothing in the run (it should be removed). */
const TOLERANCE_LISTS = [
  ['dev-string', DEV_STRING_TOLERANCES],
  ['hit-target', HIT_TARGET_TOLERANCES],
  ['ascii-name', ASCII_NAME_TOLERANCES],
]
/** Another check's tolerance list (lib/fonts.mjs: FONT_TOLERANCES), reported by `finish` like the ones above. */
export function registerTolerances(kind, list) {
  TOLERANCE_LISTS.push([kind, list])
}

/**
 * In the page: the settings keys and raw values to look for, and every text a user can read, as [text, where] pairs.
 * `where` is `dialog "<name>"`, the view of the nearest ancestor whose class list holds `view-<v>` (an exact class, so a
 * `preview-pane` or `review-…` class is never taken for a view root), or `shell`; then `/status-bar`, `/chart-header` or
 * `/panchanga-dl` inside those parts; then ` @title`, ` @svg-title`, ` @value`, ` @selected` etc. for a text that is
 * not a text node, and ` @sr` for a text node inside `.visually-hidden` (read aloud, never drawn: INT-R f4, so a
 * tolerance can tell a screen-reader word from the drawn cell beside it; the Vargas matrix's row name `Rahu` was
 * credited to the Grahas cell's entry).
 */
async function collectDevTexts() {
  const keys = new Set()
  const values = new Set()
  const s = await window.jyotish.getSettings()
  const walk = (o, path) => {
    for (const [k, v] of Object.entries(o)) {
      const p = [...path, k]
      for (let i = 0; i + 2 <= p.length; i++) keys.add(p.slice(i).join('.')) // every dotted suffix of 2+ segments
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, p)
      else if (typeof v === 'string' && (/^[A-Z][A-Z0-9_]{2,}$/.test(v) || /^[a-z][a-z0-9]*[A-Z][A-Za-z0-9]*$/.test(v))) values.add(v) // LAHIRI, trueOfDate, d9ThenD12
    }
  }
  if (s.ok) walk(s.value, [])
  // The engine's varga method ids (VargaChart.method), which are not all settings values: a view names a method in
  // words (model/vargaNames), never by its id.
  for (const id of ['parashara', 'parivritti', 'pvrEvenReverse', 'kashinatha', 'suprajarama', 'jagannatha', 'somanatha', 'fromAries', 'pvr', 'navaNavamsa', 'd9ThenD12', 'd12ThenD9', 'd12ThenD12', 'ownSignForward']) values.add(id)
  // Engine enum ids that are not settings values either (U8a fix round 1): the Viṃśopaka grade keys (vargas §7.2 bphs4)
  // and the compound-relation dignity keys (jaimini-misc §2.4). Any other camelCase token is caught by devStringHits.
  for (const id of ['notAuspicious', 'someGood', 'whollyFavourable', 'greatFriend', 'greatEnemy']) values.add(id)
  const texts = []
  const shown = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
  const viewOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = [...e.classList].find((x) => /^view-[a-z]+$/.test(x))
      if (c) return c.slice(5)
    }
    return null
  }
  const where = (el) => {
    const dlg = el.closest('[role="dialog"]')
    const view = viewOf(el)
    const base = dlg ? `dialog "${dlg.getAttribute('aria-label') ?? dlg.querySelector('h2')?.textContent ?? ''}"` : (view ?? 'shell')
    const part = ['status-bar', 'chart-header', 'panchanga-dl'].find((c) => el.closest(`.${c}`))
    return part ? `${base}/${part}` : base
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const t = walker.currentNode.textContent ?? ''
    const el = walker.currentNode.parentElement
    if (!t.trim() || !el) continue
    if (el.closest('svg') && (el.closest('title') || el.closest('desc'))) {
      // An SVG tooltip or description: readable when the graphic it belongs to is rendered.
      const owner = (el.closest('title') ?? el.closest('desc')).parentElement
      if (shown(owner)) texts.push([t, `${where(owner)} @svg-${el.closest('title') ? 'title' : 'desc'}`])
    } else if (shown(el) && !el.closest('option, textarea')) texts.push([t, `${where(el)}${el.closest('.visually-hidden') ? ' @sr' : ''}`])
  }
  for (const el of document.body.querySelectorAll('input, textarea')) {
    if (!shown(el) || ['checkbox', 'radio', 'hidden', 'range', 'color', 'file', 'button', 'submit'].includes(el.type)) continue
    if (el.value.trim()) texts.push([el.value, `${where(el)} @value`])
  }
  for (const el of document.body.querySelectorAll('select')) {
    if (shown(el) && el.selectedOptions[0]) texts.push([el.selectedOptions[0].textContent ?? '', `${where(el)} @selected`])
  }
  for (const el of document.body.querySelectorAll('[title], [aria-label], [placeholder], [alt]')) {
    if (!shown(el)) continue
    for (const a of ['title', 'aria-label', 'placeholder', 'alt']) {
      const v = el.getAttribute(a)
      if (v) texts.push([v, `${where(el)} @${a}`])
    }
  }
  return { keys: [...keys], values: [...values], texts, settingsOk: s.ok }
}

/**
 * In-page: the visible fields and one-line texts that cut off their content (see ctx.verifyNoClipping). Returns
 * `{ n, out }`: how many were measured, and one description per clipped element.
 */
function collectClipped() {
  const out = []
  let n = 0
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
  const name = (el) => `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}>`
  for (const el of document.querySelectorAll('input, textarea')) {
    if (!shown(el) || ['checkbox', 'radio', 'hidden', 'range', 'color', 'file'].includes(el.type)) continue
    n += 1
    if (el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} "${el.value}" ${el.scrollWidth}>${el.clientWidth}`)
  }
  for (const el of document.querySelectorAll('select')) {
    if (!shown(el)) continue
    const opt = el.selectedOptions[0]
    if (!opt) continue
    n += 1
    const cs = getComputedStyle(el)
    const span = document.createElement('span')
    span.textContent = opt.textContent
    for (const p of ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing']) span.style[p] = cs[p]
    span.style.position = 'absolute'
    span.style.visibility = 'hidden'
    span.style.whiteSpace = 'pre'
    document.body.appendChild(span)
    const w = span.getBoundingClientRect().width
    span.remove()
    // A native select draws its arrow (about 16 px) inside its padding box; the app's own select (controls.css,
    // `appearance: none`) draws its chevron in its 24 px right padding. Updated (INT-R): 16 px were taken off both,
    // twice over for the app's select.
    const arrow = cs.appearance === 'none' ? 0 : 16
    const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - arrow
    if (w > avail + 1) out.push(`${name(el)} "${opt.textContent}" ${w.toFixed(0)}>${avail.toFixed(0)}`)
  }
  // A chart tab's name in the toolbar is the one designed ellipsis: a user-entered name, cut only when the open tabs do
  // not fit the strip (four or more at 1280), its whole text in the tab's title and accessible name (DESIGN §8:
  // "Ellipsis is a fallback for user-entered names only"; §5 Toolbar). Only that element, and only while its tab says
  // the whole name; any other ellipsis, or a tab name its tab does not carry whole, is still reported.
  const wholeTabName = (el) => {
    if (!el.matches('.app-toolbar [role="tab"] .tab-name')) return false
    const tab = el.closest('[role="tab"]')
    const text = (el.textContent ?? '').trim()
    return text !== '' && (tab.getAttribute('title') ?? '').startsWith(text) && (tab.getAttribute('aria-label') ?? '').startsWith(text)
  }
  for (const el of document.body.querySelectorAll('*')) {
    if (getComputedStyle(el).textOverflow !== 'ellipsis' || !shown(el)) continue
    n += 1
    if (el.scrollWidth > el.clientWidth + 1 && !wholeTabName(el)) out.push(`${name(el)} cut to an ellipsis: "${(el.textContent ?? '').trim().slice(0, 60)}"`)
  }
  return { n, out }
}

/**
 * In-page: every rendered HTML control a pointer aims at (button, role button / tab / radio / checkbox / switch /
 * menuitem / option, a segmented option's label, select) that measures under 24 CSS px on either axis. Exempt: links
 * (`<a>`, inline in running text, WCAG 2.5.8 "Inline"), a native radio or checkbox inside a label (the label is the
 * target), and marks inside an SVG chart or wheel: a chart's hit targets are its cell shapes (DESIGN.md §6, one Tab stop
 * over the 12 cells), and a planet mark's action is also its planet-table row (WCAG 2.5.8 "Equivalent"); U2 and U5 own
 * those graphics. Returns `{ n, small }`: how many were measured, and `{ el, classes, text, w, h, where }` per small one.
 */
function collectSmallTargets() {
  const MIN = 24
  const viewOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = [...e.classList].find((x) => /^view-[a-z]+$/.test(x))
      if (c) return c.slice(5)
    }
    return null
  }
  const where = (el) => {
    const dlg = el.closest('[role="dialog"]')
    return dlg ? `dialog "${dlg.getAttribute('aria-label') ?? dlg.querySelector('h2')?.textContent ?? ''}"` : (viewOf(el) ?? 'shell')
  }
  const sel = 'button, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="option"], .segmented label, select'
  const small = []
  let n = 0
  for (const el of document.querySelectorAll(sel)) {
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden' || el.closest('.visually-hidden')) continue
    if ((el.matches('input') && el.closest('label')) || el.closest('svg')) continue
    n += 1
    const r = el.getBoundingClientRect()
    // A hundredth of a pixel of layout rounding is not a smaller target.
    if (r.width + 0.01 >= MIN && r.height + 0.01 >= MIN) continue
    small.push({
      el: `<${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}>`,
      classes: typeof el.className === 'string' ? el.className.trim().split(/\s+/) : [],
      text: (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24),
      w: Math.round(r.width * 10) / 10,
      h: Math.round(r.height * 10) / 10,
      where: where(el),
    })
  }
  return { n, small }
}

/** The developer-string hits in collectDevTexts' result: `{ text, name, where }`, once per distinct text and place. */
/**
 * Words with a capital inside that are real words, not identifiers: a camelCase token in user-facing text is otherwise a
 * developer string (an engine id such as `notAuspicious` or `someFutureMethod` that a view forgot to put in words).
 * `hPa` is the SI symbol of the hectopascal, spelled so by the SI (Settings › Sky "Air pressure (hPa)", astro-core §6.1;
 * added in the INT-R Wave 2A close, when the Settings step first rendered that row).
 */
const CAMEL_WORDS = new Set(['macOS', 'iOS', 'iPadOS', 'iCloud', 'iPhone', 'iPad', 'eBook', 'hPa'])
/** A transit graha's chart label is its code prefixed "t" ("tSa", display §9.4): notation, not an identifier. */
const TRANSIT_LABEL = /^t(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)$/
const CAMEL = /(?<![\w./-])[a-z][a-z0-9]*[A-Z][A-Za-z0-9]*(?![\w./-])/g

function devStringHits(r) {
  const esc = (k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = [
    // A key path ends at the end of the text, at a non-word character other than ".", or at a "." that ends a sentence.
    ...r.keys.map((k) => [k, new RegExp(`(^|[^\\w.])${esc(k)}(?=$|[^\\w.]|\\.(?!\\w))`)]),
    ...r.values.map((v) => [v, new RegExp(`\\b${esc(v)}\\b`)]),
    ['§', /§/],
    ['undefined', /\bundefined\b/],
    ['NaN', /\bNaN\b/],
    ['[object', /\[object\b/],
    ['TODO', /\bTODO\b/],
    ['FIXME', /\bFIXME\b/],
  ]
  const hits = []
  const seen = new Set()
  for (const [t, at] of r.texts) {
    const text = t.replace(/\s+/g, ' ').trim()
    for (const [name, re] of patterns) {
      if (!re.test(text) || seen.has(`${name}|${text}|${at}`)) continue
      seen.add(`${name}|${text}|${at}`)
      hits.push({ text, name, where: at })
    }
    // Any other camelCase token (not inside a path, a URL or a dotted key, which the key patterns judge): named by itself.
    for (const m of text.matchAll(CAMEL)) {
      const name = m[0]
      if (CAMEL_WORDS.has(name) || TRANSIT_LABEL.test(name) || seen.has(`${name}|${text}|${at}`)) continue
      seen.add(`${name}|${text}|${at}`)
      hits.push({ text, name, where: at })
    }
  }
  return hits
}

/**
 * The ASCII spellings of ASCII_NAMES in collectDevTexts' result: `{ text, name, where }`, once per distinct text and
 * place. A name is a whole word (no letter or combining mark either side, so `Rāhu` and `Rahuḥ` are not `Rahu`). Text
 * inside typographic double quotes (“…”) is a quotation of a source and keeps the source's spelling (Settings cites
 * PVR's “antardasas in Jupiter dasa go as: Rahu, Venus, …”).
 */
function asciiNameHits(r) {
  const patterns = ASCII_NAMES.map(([ascii, iast]) => [ascii, iast, new RegExp(`(?<![\\p{L}\\p{M}])${ascii}(?![\\p{L}\\p{M}])`, 'u')])
  const hits = []
  const seen = new Set()
  for (const [t, at] of r.texts) {
    const text = t.replace(/\s+/g, ' ').trim()
    const own = text.replace(/“[^”]*”/g, '“”')
    for (const [name, iast, re] of patterns) {
      if (!re.test(own) || seen.has(`${name}|${text}|${at}`)) continue
      seen.add(`${name}|${text}|${at}`)
      hits.push({ text, name, iast, where: at })
    }
  }
  return hits
}

/** Launch the built app and return the context every step runs against. */
export async function launch() {
  const { SHOTS, PACKAGED } = prepareShots()
  const MAIN = join(APP_DIR, 'out', 'main', 'index.js')
  if (!existsSync(MAIN)) {
    console.error(`E2E: ${MAIN} not found. Run "npm run build" first (or "npm run e2e").`)
    process.exit(1)
  }
  mkdirSync(SHOTS, { recursive: true })
  for (const f of readdirSync(SHOTS)) if (SHOT_FILE.test(f)) rmSync(join(SHOTS, f)) // this harness's stale shots of earlier runs

  const userData = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-')))
  removeAtExit(userData) // on every way out, a launch that fails included (cleanup.mjs)
  const log = { console: [], pageErrors: [], mainOut: [], mainErr: [], failures: [], shots: [], checks: [] }

  const app = await electron.launch({
    // Source build: launch the app directory (package.json "main" = out/main/index.js) so app.getAppPath() is the
    // project root. Packaged build: launch the bundle's executable.
    ...(PACKAGED ? { executablePath: PACKAGED } : {}),
    args: PACKAGED ? [`--user-data-dir=${userData}`, ...LAUNCH_SWITCHES] : [APP_DIR, `--user-data-dir=${userData}`, ...LAUNCH_SWITCHES],
    cwd: APP_DIR,
    env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1', NODE_ENV: 'production', JYOTISH_E2E: '1' },
    timeout: 60_000,
  })
  const proc = app.process()
  killAtExit(proc)
  proc.stdout?.on('data', (d) => log.mainOut.push(...String(d).split('\n').filter(Boolean)))
  proc.stderr?.on('data', (d) => log.mainErr.push(...String(d).split('\n').filter(Boolean)))

  const page = await app.firstWindow()
  page.on('console', (m) => log.console.push({ type: m.type(), text: m.text(), at: `${m.location().url}:${m.location().lineNumber}` }))
  page.on('pageerror', (e) => log.pageErrors.push(String(e?.stack ?? e)))
  page.setDefaultTimeout(20_000)

  const ctx = { app, page, userData, log, SHOTS, ROOT, APP_DIR, LAUNCH_SWITCHES, engine: null }

  ctx.fail = (msg) => {
    log.failures.push(msg)
    console.error(`  FAIL ${msg}`)
  }
  ctx.pass = (msg) => {
    log.checks.push(msg)
    console.log(`  ok   ${msg}`)
  }
  ctx.check = (cond, msg) => {
    if (cond) ctx.pass(msg)
    else ctx.fail(msg)
    return cond
  }

  // Whether the raster flag holds: Electron's feature status, read once its GPU information is in.
  const rasterization = await app.evaluate(async ({ app: a }) => {
    await a.getGPUInfo('basic').catch(() => undefined)
    return a.getGPUFeatureStatus().rasterization ?? null
  })
  if (GPU_RASTER) console.log(`  note E2E_GPU_RASTER=1: rasterization ${rasterization ?? 'not known'}; the pixel checks are not deterministic in this run`)
  else {
    ctx.check(typeof rasterization === 'string' && !rasterization.startsWith('enabled'), `the page is rastered on the CPU (--disable-gpu-rasterization; Electron's rasterization status: ${rasterization ?? 'not known'})`)
    // Whether the whole-tile switch reached the app (SCOPE C181), read as the sRGB switch is below.
    const whole = await app.evaluate(({ app: a }) => a.commandLine.hasSwitch('disable-partial-raster'))
    ctx.check(whole, `each tile is rastered whole (--disable-partial-raster; the app's command line: ${whole ? 'disable-partial-raster' : 'no such switch'})`)
  }
  // Whether the sRGB switch reached the app: its own command line holds it, on the source and the packaged branch alike.
  const profile = await app.evaluate(({ app: a }) => a.commandLine.getSwitchValue('force-color-profile'))
  ctx.check(profile === 'srgb', `the page is drawn in sRGB (--force-color-profile=srgb; the app's command line: ${profile ? `force-color-profile=${profile}` : 'no such switch'})`)

  let shotNo = 0
  /**
   * `target`: a locator (its box), an array of locators (the box that holds what the window shows of them all, 8 px
   * round it, inside the region they show in: a figure and the popover it opened, which reaches past the figure),
   * nothing (the viewport), or 'window':
   * the window as macOS shows it, captured by Electron (webContents.capturePage). Use 'window' under a zoom factor,
   * where Playwright's capture clips to the CSS viewport measured in device pixels and so shows only part of the
   * zoomed page.
   *
   * A shot is evidence of the resting state, so by default the pointer is parked off the content first (a click leaves
   * it on the control it clicked, whose hover wash then showed in the capture: U8a-16, the matrix's Ke × D1 cell, the
   * Settings tabs) and the notifications are let go (a toast covers whatever lies under it, and hovering one pauses
   * it). `opts.hover` keeps the pointer where the step put it (a shot of a hover state); `opts.toasts` keeps the
   * notifications (a shot of a toast).
   *
   * `opts.cdp`: the CDP session that holds a device-metrics override (a DPR 1 check, `Emulation.setDeviceMetricsOverride`
   * with `deviceScaleFactor: 1`). The capture then goes through that session, so it is the page as the override draws
   * it: one PNG pixel per CSS pixel, 1 px lines, glyph hinting (INT-R w2a f2: Playwright's own capture restores its
   * session's metrics for the capture, so the "DPR 1" shots were the 2x raster, 2280 px wide for a 1140 px sheet, and
   * the override was gone after it). A locator target is clipped to its box; no target is the viewport.
   *
   * `opts.page`: the page an array target (or no target) is captured from, when a step drives an instance of its own
   * (a fresh profile in a second Electron app: the reference chart's ⓘ popover reaches past the header that holds it).
   *
   * Returns the PNG's size in pixels ({ width, height }), so a step can check the raster it asked for.
   */
  ctx.shot = async (step, target, opts = {}) => {
    const page = opts.page ?? ctx.page
    shotNo += 1
    const name = `${String(shotNo).padStart(2, '0')}-${step}.png`
    // Only names the stale-shot cleanup and the E2E_SHOTS_DIR check recognise as this harness's own.
    if (!SHOT_FILE.test(name)) throw new Error(`E2E: screenshot name "${name}" does not match ${SHOT_FILE}`)
    const file = join(SHOTS, name)
    if (!opts.hover) await page.mouse.move(2, 2).catch(() => undefined)
    if (!opts.toasts) {
      const gone = await page
        .waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 12_000 })
        .then(() => true)
        .catch(() => false)
      if (!gone) console.log(`  note ${name}: a notification was still showing after 12 s`)
    }
    await page.waitForTimeout(250) // let layout / fonts settle
    if (opts.cdp) {
      if (target === 'window' || Array.isArray(target)) throw new Error(`E2E: shot ${name}: opts.cdp takes a locator or the viewport`)
      const vp = await page.evaluate(() => ({ x: scrollX, y: scrollY, w: document.documentElement.clientWidth, h: document.documentElement.clientHeight }))
      const box = target ? await target.boundingBox() : { x: 0, y: 0, width: vp.w, height: vp.h }
      if (!box) throw new Error(`E2E: shot ${name}: its target is not on screen`)
      const clip = { x: box.x + vp.x, y: box.y + vp.y, width: box.width, height: box.height, scale: 1 }
      const { data } = await opts.cdp.send('Page.captureScreenshot', { format: 'png', clip })
      writeFileSync(file, Buffer.from(data, 'base64'))
    } else if (target === 'window') {
      const png = await ctx.app.evaluate(async ({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows().find((w) => w.isVisible() && !w.isDestroyed())
        return win ? (await win.webContents.capturePage()).toPNG().toString('base64') : null
      })
      if (!png) throw new Error('E2E: no visible window to capture')
      writeFileSync(file, Buffer.from(png, 'base64'))
    } else if (Array.isArray(target)) {
      // what the window shows of each target, as for one (below), and the region they show in: the box that holds the
      // shown parts, 8 px round it, cut to that region, so the chrome over a part they hide (the time bar and status
      // under a card that runs past the main area's foot) is never in the shot (review 2: the karaka shots held it)
      const u = shownUnion(await Promise.all(target.map((t) => t.evaluate(visibleBox))))
      if (!u) throw new Error(`E2E: shot ${name}: none of its targets is in view`)
      if (u.cut.length) console.log(`  note ${name}: the shot is the part of its targets the window shows (${u.cut.join(', ')} not in it)`)
      await page.screenshot({ path: file, clip: u.clip })
    } else if (target) {
      // what the window shows of the target: its box clipped by the viewport and by every ancestor that clips (the main
      // area's foot above the time bar and status), never the chrome painted over the part it hides (review 1: a tall
      // card's shot ended in the time bar and the status strip, read as the card's last rows)
      await target.scrollIntoViewIfNeeded()
      const { box, v } = await target.evaluate(visibleBox)
      if (v.right - v.left < 1 || v.bottom - v.top < 1) throw new Error(`E2E: shot ${name}: its target is not in view`)
      const hidden = cutWords(box, v)
      if (hidden.length) console.log(`  note ${name}: the shot is the part of its target the window shows (${hidden.join(', ')} not in it)`)
      await target.page().screenshot({ path: file, clip: { x: v.left, y: v.top, width: v.right - v.left, height: v.bottom - v.top } })
    } else await page.screenshot({ path: file })
    log.shots.push(file)
    console.log(`  shot ${shown(file)}`)
    const png = readFileSync(file)
    // Stored in sRGB, with no colour profile embedded: its instance was launched with LAUNCH_SWITCHES (IK.md §16; a
    // second app a step launched without them stored the display's Display P3 values, run IKe-w6-v1-r1)
    if (headChunks(png).includes('iCCP')) ctx.fail(`shot ${name} embeds a colour profile (iCCP), so its pixels are not the page's sRGB colours: launch its app with LAUNCH_SWITCHES (--force-color-profile=srgb)`)
    // The PNG's IHDR: width and height, big-endian, at bytes 16 and 20.
    return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
  }

  /**
   * One step. Every step ends at zoom 100 %, failed or not (Playwright's clicks and captures do not follow Electron's
   * zoom factor, so a step left at 200 % makes the next one miss its clicks). A step that threw may have left a modal
   * open (the intake sheet, a dialog, the palette) or the Settings route showing; the next step then starts from a
   * known state (`recover`) instead of failing on a click under a scrim. A step that passed is never touched.
   */
  let lastThrew = false
  /** The chart tab (or Home) showing when the step that threw began: recovery shows it again. */
  let startedOn = null
  /**
   * The settings (calc and display) stored when the step began, once saved (`settledRead`): a step that throws may
   * leave one it changed (q1: the transits step threw with Rāhu and Ketu's gocara set to asSaturn, and every later step
   * ran on "Custom calculation" with a saved-chart chip, five checks failing by cascade), so recovery puts them back.
   */
  let settingsBefore = null
  /** Whether the run has said once that the app gives no flush of its display save. */
  let saidNoFlush = false
  ctx.step = async (name, fn) => {
    console.log(`- ${name}`)
    if (lastThrew) await recover(startedOn, settingsBefore).catch((e) => console.log(`  note: recovery after the failed step: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`))
    lastThrew = false
    startedOn = await selectedTab()
    const saved = await savedSettings(flushDisplay, readSettings, (ms) => page.waitForTimeout(ms))
    settingsBefore = saved.settings
    if (!saved.flushed && !saidNoFlush) {
      saidNoFlush = true
      console.log(`  note: the app's display save was not flushed (no window.__verify.flushDisplay, or the hook said it stored nothing), so the step reads the settings it begins on as two equal reads ${SETTINGS_SETTLE_MS} ms apart (a display save later than that is read unsaved)`)
    }
    try {
      await fn()
    } catch (e) {
      lastThrew = true
      ctx.fail(`${name}: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`)
      // Playwright's call log says why an action timed out (nothing matched, covered, not stable): its last lines.
      const ansi = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g') // the terminal colours Playwright puts in it
      const lines = e instanceof Error ? e.message.replace(ansi, '').split('\n') : []
      const at = lines.findIndex((l) => /Call log:/.test(l))
      if (at >= 0) console.log(`  note: call log: ${lines.slice(at + 1).map((l) => l.trim()).filter(Boolean).slice(-4).join(' | ')}`)
      try {
        await ctx.shot(`FAILED-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, undefined, { hover: true, toasts: true })
      } catch {
        // window gone
      }
    } finally {
      await resetZoom().catch(() => undefined)
    }
  }
  /**
   * Zoom 100 % on the visible window of the app under test, unconditionally: the zoom level (⌘+ / ⌘−, kept per origin)
   * and the zoom factor are set apart, and a factor that reads 1 does not prove the level is 0 (U7b request 4).
   */
  async function resetZoom() {
    await ctx.app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find((w) => w.isVisible() && !w.isDestroyed())
      if (!win) return
      win.webContents.setZoomLevel(0)
      win.webContents.setZoomFactor(1)
    })
  }
  /** The accessible name of the toolbar's selected tab (`Home` or a chart's name), or null when there is none. */
  async function selectedTab() {
    const sel = page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { selected: true })
    if ((await sel.count().catch(() => 0)) === 0) return null
    return sel
      .first()
      .getAttribute('aria-label', { timeout: 2000 })
      .catch(() => null)
  }
  /** Flushes the app's pending display save and waits for it to be stored (`flushDisplayHook`); whether it was. */
  async function flushDisplay() {
    return page.evaluate(flushDisplayHook).catch(() => false)
  }
  /** The stored settings ({ calc, display }), or null when they cannot be read (no window). */
  async function readSettings() {
    return page
      .evaluate(async () => {
        const r = await window.jyotish.getSettings()
        return r.ok ? r.value : null
      })
      .catch(() => null)
  }
  /** Every leaf where `now` differs from `was`, as [`calc.a.b` path, the value in `was`] (arrays compare whole). */
  function settingDiffs(was, now, path = []) {
    const out = []
    for (const k of new Set([...Object.keys(was ?? {}), ...Object.keys(now ?? {})])) {
      const a = was?.[k]
      const b = now?.[k]
      if (a && typeof a === 'object' && !Array.isArray(a) && b && typeof b === 'object' && !Array.isArray(b)) out.push(...settingDiffs(a, b, [...path, k]))
      else if (JSON.stringify(a) !== JSON.stringify(b)) out.push([[...path, k].join('.'), a])
    }
    return out
  }
  /**
   * Puts back, through the Settings route as a user would (so the app's own state and its charts follow), every
   * setting the failed step left changed: each row is found by its `data-key` in the sections in turn, and its select,
   * switch, number field or box list is set to the value the step began with. Returns the keys put back and the ones
   * that could not be (no Settings row, or a control of another kind), for the log.
   */
  async function restoreSettings(was) {
    const now = await readSettings()
    if (!was || !now) return { put: [], left: [] }
    const diffs = settingDiffs(was, now)
    if (!diffs.length) return { put: [], left: [] }
    await ctx.openSettings()
    const tabs = page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab')
    const put = []
    const left = []
    for (const [key, value] of diffs) {
      if (value === undefined || value === null || typeof value === 'object') {
        left.push(key) // a key the step added, or a value no single control holds
        continue
      }
      const row = page.locator(`.view-settings .st-row[data-key="${key}"]`)
      for (let i = 0, n = await tabs.count(); i < n && !(await row.count()); i += 1) await tabs.nth(i).click()
      if (!(await row.count())) {
        left.push(key)
        continue
      }
      const select = row.locator('select')
      const sw = row.locator('.st-switch input[type="checkbox"]')
      const num = row.locator('input[type="number"]')
      if (await select.count()) await select.selectOption(String(value))
      else if (await sw.count()) await sw.setChecked(value === true)
      else if (await num.count()) {
        await num.fill(String(value))
        await num.press('Enter')
      } else {
        left.push(key) // a box list (an array, above) or a fixed value
        continue
      }
      await page.waitForTimeout(150)
      put.push(key)
    }
    await page.locator('.settings-route .route-h .back').click()
    await page.locator('.settings-route').waitFor({ state: 'detached' })
    // the charts recompute under the restored settings
    if (await page.locator('.viewbar').count()) await page.locator('.chart-header .chart-name').waitFor()
    await page.waitForTimeout(400)
    const after = await readSettings()
    const still = after ? settingDiffs(was, after).map(([k]) => k) : []
    return { put: put.filter((k) => !still.includes(k)), left: [...new Set([...left, ...still])] }
  }
  /**
   * After a step threw: close what it left open, topmost first (Esc; an edited intake's "Discard changes to …?" is
   * answered Discard), put back the settings it left changed (`was`: as the step began), leave the Settings route, and
   * show again the tab the failed step began on (`started`), so the next step finds what the failed one would have
   * left: Home for the Home steps, the chart for the others. A chart tab is shown when that tab is gone and no chart
   * shows.
   */
  async function recover(started, was) {
    for (let i = 0; i < 6; i += 1) {
      const ask = page.getByRole('dialog', { name: /^Discard changes/ })
      if (await ask.count()) {
        await ask.getByRole('button', { name: 'Discard', exact: true }).click()
      } else if (await page.locator('[role="dialog"]:visible').count()) {
        if (!(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')))) await page.locator('[role="dialog"]:visible').last().focus().catch(() => undefined)
        await page.keyboard.press('Escape')
      } else break
      await page.waitForTimeout(200)
    }
    if (await page.locator('.settings-route').count()) {
      await page.locator('.settings-route .route-h .back').click()
      await page.locator('.settings-route').waitFor({ state: 'detached' })
    }
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = started === null ? null : tabs.getByRole('tab', { name: started, exact: true })
    if (back && (await back.count()) === 1) {
      if ((await selectedTab()) !== started) await back.click()
    } else if (!(await page.locator('.viewbar').count())) {
      const chart = tabs.getByRole('tab').nth(1)
      if (await chart.count()) await chart.click()
    }
    const restored = await restoreSettings(was).catch((e) => ({ put: [], left: [`(${e instanceof Error ? e.message.split('\n')[0] : String(e)})`] }))
    const said = [
      restored.put.length ? `settings put back: ${restored.put.join(', ')}` : '',
      restored.left.length ? `settings still changed: ${restored.left.join(', ')}` : '',
    ].filter(Boolean)
    console.log(`  note: the previous step threw; modals closed${said.length ? `, ${said.join('; ')}` : ''} and ${started ?? 'a chart tab'} shown before this one`)
  }

  /**
   * The view bar (U1b, DESIGN §5 reconciliation table) names its sections Daśā and Transit, and Aṣṭakavarga is the
   * second sub-view of Strength; Settings is a route (⌘,), not a section. Steps keep the names they were written with.
   */
  // Strength's sub-views are a segmented control (a radio group, "Strength view") on the view bar's right side.
  const SECTION_OF = { 'Daśās': ['Daśā', null], Transits: ['Transit', null], 'Aṣṭakavarga': ['Strength', 'Aṣṭakavarga'], Strength: ['Strength', 'Ṣaḍbala'] }
  ctx.tab = (label) => page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab', { name: SECTION_OF[label]?.[0] ?? label, exact: true })
  /** The content showing in the workspace: the visible section panel of the active chart tab, or the Settings route. */
  ctx.panel = () => page.locator('.tab-panel:visible, .settings-route')
  /** Back to the active chart tab's canvas from the Settings route or the intake; fails on Home (no chart showing). */
  ctx.toWorkspace = async () => {
    if (await page.locator('.settings-route').count()) {
      await page.locator('.settings-route .route-h .back').click()
      await page.locator('.settings-route').waitFor({ state: 'detached' })
    }
    if (!(await page.locator('.viewbar').count())) throw new Error('no chart tab is showing (Home or the intake)')
  }
  /** Home (the chart library), from the toolbar's Home tab. */
  ctx.home = async () => {
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'Home', exact: true }).click()
    await page.locator('.view-library').waitFor()
  }
  /** The Settings route, by its shortcut (⌘,). */
  ctx.openSettings = async () => {
    if (!(await page.locator('.settings-route').count())) await page.keyboard.press('Meta+Comma')
    await page.locator('.settings-route').waitFor()
  }
  ctx.openTab = async (label) => {
    if (label === 'Settings') {
      await ctx.openSettings()
      return
    }
    await ctx.toWorkspace()
    await ctx.tab(label).click()
    const sub = SECTION_OF[label]?.[1]
    if (sub) {
      const radio = page.getByRole('radiogroup', { name: 'Strength view' }).getByRole('radio', { name: sub, exact: true })
      if (!(await radio.isChecked())) await radio.check()
    }
    await page.waitForTimeout(150)
  }
  /** Run a palette command (⌘K): open the palette from the toolbar, filter by `query`, pick the option `title`. */
  ctx.palette = async (query, title) => {
    await page.getByRole('button', { name: 'Command palette' }).click()
    const dlg = page.getByRole('dialog', { name: 'Command palette' })
    await dlg.waitFor()
    await dlg.getByRole('combobox').fill(query)
    const esc = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // The option's name is its title, then ", <detail>" when it has one (Chromium may put a space before the comma).
    await dlg.getByRole('option', { name: new RegExp(`^${esc}\\s*(,|$)`) }).click()
    await dlg.waitFor({ state: 'detached' })
  }
  /**
   * The chart style (one display setting for every chart). The view bar carries the segmented control on Overview and
   * Vargas only (DESIGN §5 view bar table); from any other section the helper runs the palette's "Chart style: …
   * Indian" command, as a user would, and the section stays. The segmented controls are radio groups whose
   * (transparent) radio input covers its label: click the radio itself. Kept-alive panels of other sections and tabs
   * stay in the DOM, hidden, so the wait looks at the showing panel only.
   */
  ctx.setStyle = async (v) => {
    const group = page.getByRole('radiogroup', { name: 'Chart style' })
    if (await group.isVisible()) await group.getByRole('radio', { name: v, exact: true }).click()
    else await ctx.palette(`chart style ${v}`, `Chart style: ${v} Indian`)
    await page.locator(`.tab-panel:visible:is(:has(figure.chart-${v.toLowerCase()}), :not(:has(figure.chart)))`).first().waitFor()
  }
  /**
   * The label language by its option's name (`English`, `IAST`, `hi`; `LABEL_LANGUAGES`). The view bar carries its
   * segmented control on Overview only (DESIGN §5 view bar table: Vargas has the chart style, Grid / Matrix and Scheme);
   * from any other section the helper runs the palette's "Labels: …" command, as a user would, and the section stays.
   * Waited for in the stored settings (up to 3 s; a check fails, naming what is stored, when they never say it), as
   * `setNumerals` is (review 2: T-STATE's `labels=hi` was audited with nothing to show the switch took).
   */
  ctx.setMode = async (v) => {
    const want = LABEL_LANGUAGES[v]
    if (!want) throw new Error(`setMode: unknown label language ${v} (${Object.keys(LABEL_LANGUAGES).join(', ')})`)
    const g = page.getByRole('radiogroup', { name: 'Label language' })
    if (await g.isVisible()) await g.getByRole('radio', { name: v === 'hi' ? 'देवनागरी' : v, exact: true }).click()
    else {
      const name = v === 'hi' ? 'Devanagari' : v
      await ctx.palette(`labels ${name}`, `Labels: ${name}`)
    }
    let got = await readSettings()
    for (let t = 0; t < 30 && !labelsStored(got, v); t += 1) {
      await page.waitForTimeout(100)
      got = await readSettings()
    }
    if (!labelsStored(got, v)) ctx.check(false, `the label language set to ${v} is stored (labels ${got?.display.labels.script ?? 'unreadable'}, names ${got?.display.nakshatra.nameStyle ?? 'unreadable'} after 3 s)`)
  }
  /**
   * The display's numerals by the option's value (`latin` | `devanagari`), through Settings → Numerals
   * (`display.format.numerals`) as a user sets it, waited for in the stored settings (up to 3 s; a check fails, naming
   * what is stored, when they never say it), then back to the chart tab, where the view shown before stays shown.
   */
  ctx.setNumerals = async (v) => {
    await ctx.openSettings()
    const find = page.getByRole('searchbox', { name: 'Find a setting' })
    await find.fill('Numerals')
    const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
    await row.waitFor()
    await row.locator('select').selectOption(v)
    let got = (await readSettings())?.display.format.numerals
    for (let t = 0; t < 30 && got !== v; t += 1) {
      await page.waitForTimeout(100)
      got = (await readSettings())?.display.format.numerals
    }
    if (got !== v) ctx.check(false, `the numerals set to ${v} through Settings are stored (${got ?? 'unreadable'} after 3 s)`)
    await find.fill('')
    await ctx.toWorkspace()
  }
  /** The theme by its stored id, through the palette's "Theme: …" commands (U1b: the shell has no theme picker). */
  const THEME_NAME = { system: 'Follow system', 'parchment-light': 'Light', 'parchment-dark': 'Dark', 'hc-light': 'High contrast light', 'hc-dark': 'High contrast dark' }
  ctx.setTheme = async (v) => {
    if (!THEME_NAME[v]) throw new Error(`setTheme: unknown theme ${v}`)
    await ctx.palette(`theme ${THEME_NAME[v]}`, `Theme: ${THEME_NAME[v]}`)
    // The display settings are saved on an idle debounce and the main process then repaints the window for the theme:
    // a caller that zooms or resizes next does so after that, not under it (INT-R f3: a zoom set within that time was
    // lost before the step's next click).
    for (let t = 0; t < 30; t += 1) {
      if ((await readSettings())?.display.theme === v) break
      await page.waitForTimeout(100)
    }
    await page.waitForTimeout(300)
  }

  /**
   * The window's content size and zoom factor, kept: the CSS viewport is read again after a pause and, when it is not
   * `w / zoom` × `h / zoom`, the size and zoom are set again (up to three times; the log says each time). A theme switch
   * has been seen to bring back an earlier zoom some time after it: the Home step's 1440 dark shot laid out at 960 CSS
   * px (U4), and in INT-R f3 the saved-chart step's dark pass lost its 200 % between its shot and its next click.
   */
  ctx.setWindow = async (w, h, zoom = 1) => {
    const want = { ww: w / zoom, hh: h / zoom }
    for (let i = 0; i < 3; i += 1) {
      await ctx.app.evaluate(
        ({ BrowserWindow }, [cw, ch, z]) => {
          const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
          win.setContentSize(cw, ch)
          win.webContents.setZoomLevel(Math.log(z) / Math.log(1.2))
          win.webContents.setZoomFactor(z)
        },
        [w, h, zoom],
      )
      await page.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, want, { timeout: 5_000 }).catch(() => undefined)
      await page.waitForTimeout(600) // the identity row, the banner and the views re-measure on resize
      const vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
      if (Math.abs(vp.w - want.ww) < 1.5 && Math.abs(vp.h - want.hh) < 1.5) return
      console.log(`  note: the page was ${vp.w} × ${vp.h} CSS px, not ${Math.round(want.ww)} × ${Math.round(want.hh)} (${w} × ${h} at ${Math.round(zoom * 100)} %); set again`)
    }
    throw new Error(`setWindow: the page did not keep ${w} × ${h} at ${Math.round(zoom * 100)} %`)
  }

  /** No horizontal overflow of the page and of panels. */
  ctx.verifyNoOverflow = async (context) => {
    const o = await page.evaluate(() => {
      const out = []
      const de = document.documentElement
      if (de.scrollWidth > de.clientWidth + 1) out.push(`document ${de.scrollWidth}>${de.clientWidth}`)
      // The shell is a 100vh grid: only its panes scroll, never the window itself.
      if (de.scrollHeight > de.clientHeight + 1) out.push(`document height ${de.scrollHeight}>${de.clientHeight}`)
      // The shell rows (U1b: toolbar, identity row, view bar, time bar and its strips, status bar) and the views' panels.
      for (const el of document.querySelectorAll('.panel, .chart, .app-toolbar, .ctabs, .idrow, .viewbar, .timebar, .chain, .tb-ribbon, .tb-events, .status-bar, .sidebar, .tabs')) {
        if (el.closest('.table-wrap')) continue
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'visible') {
          out.push(`${el.className.split(' ').slice(0, 2).join('.')} ${el.scrollWidth}>${el.clientWidth}`)
        }
      }
      return out
    })
    ctx.check(o.length === 0, `${context}: no overflow${o.length ? ` (${o.slice(0, 5).join('; ')})` : ''}`)
    // Added (INT-R q2): the ⌘K field's placeholder column narrowed to under 1 px (two chart tabs at 200 %) and Chromium,
    // unable to fit the ellipsis, clipped the text to a sliver of its `C`. The placeholder is hidden or has room for its
    // first word and the ellipsis.
    const ph = await ctx.cmdkPlaceholder()
    if (ph) ctx.check(ph.ok, `${context}: the ⌘K placeholder is ${ph.say}`)
  }

  /**
   * The ⌘K field's placeholder (`.cmdk-t`): whether its words are drawn (`visibility`), the width of its column, and
   * the width its first word and an ellipsis take in its own font (`Charts…`). `ok`: the column holds that while the
   * words show; while they are hidden, the column draws nothing at all. Updated (INT-R q3): this read only the words'
   * visibility, so a column of 10–58 px passed as "hidden" while the column's own `text-overflow: ellipsis` still drew a
   * lone `…` or `‥` between the search icon and ⌘K (two chart tabs at 167 % and 175 % of 1280 × 800, and at 200 % of
   * 1460–1560 px). Now, with the words hidden, no box from the words up to the column may paint an ellipsis of its own
   * (`stray`), and the field's pixels between the search icon and the ⌘K keycaps (the column and its two gaps: an
   * ellipsis wider than a narrow column is drawn past its edges), captured from Electron (Playwright's capture clips a
   * zoomed page), are one colour (`pixels`: the largest channel difference from the first pixel, at most 2). `say`
   * describes the state for a check's message. Null when the toolbar has no ⌘K field.
   */
  ctx.cmdkPlaceholder = async () => {
    const s = await page.evaluate(() => {
      const col = document.querySelector('.app-toolbar .cmdk .cmdk-t')
      const words = col?.firstElementChild
      if (!col || !words) return null
      const probe = document.createElement('span')
      probe.textContent = `${words.textContent.split(/[\s,]/)[0]}\u2026`
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
      words.append(probe)
      const need = Math.round(probe.getBoundingClientRect().width * 100) / 100
      probe.remove()
      const r = col.getBoundingClientRect()
      const w = Math.round(r.width * 100) / 100
      const shown = getComputedStyle(words).visibility !== 'hidden' && words.getClientRects().length > 0
      // the boxes that would draw an ellipsis of their own while the words are hidden
      const stray = []
      if (!shown)
        for (let el = words; el && el !== col.parentElement; el = el.parentElement) {
          const cs = getComputedStyle(el)
          if (cs.textOverflow === 'ellipsis' && cs.visibility !== 'hidden') stray.push(el === col ? '.cmdk-t' : `.cmdk-t > ${el.tagName.toLowerCase()}`)
        }
      // between the search icon and the keycaps, inside the field's 1 px inset ring
      const field = col.parentElement.getBoundingClientRect()
      const icon = col.parentElement.querySelector(':scope > .ico')?.getBoundingClientRect()
      const keys = col.parentElement.querySelector(':scope > .kbds')?.getBoundingClientRect()
      const rect = { left: icon ? icon.right : r.left, top: field.top + 2, right: keys ? keys.left : r.right, bottom: field.bottom - 2 }
      return { shown, w, need, stray, rect }
    })
    if (!s) return null
    let pixels = null
    if (!s.shown) {
      pixels = await ctx.app.evaluate(async ({ BrowserWindow }, r) => {
        const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
        if (!win) return null
        // CSS px to the window's DIPs, rounded inward, so the icon and the keycaps are never in the capture
        const z = win.webContents.getZoomFactor()
        const x = Math.ceil(r.left * z)
        const y = Math.ceil(r.top * z)
        const width = Math.floor(r.right * z) - x
        const height = Math.floor(r.bottom * z) - y
        if (width < 1 || height < 1) return { n: 0, diff: 0 }
        const buf = (await win.webContents.capturePage({ x, y, width, height })).toBitmap()
        let diff = 0
        for (let i = 4; i < buf.length; i += 4) for (let c = 0; c < 4; c++) diff = Math.max(diff, Math.abs(buf[i + c] - buf[c]))
        return { n: buf.length / 4, diff }
      }, s.rect)
    }
    const clean = s.stray.length === 0 && (pixels === null || pixels.diff <= 2)
    const ok = s.shown ? s.w >= s.need - 0.5 : clean
    const say = s.shown
      ? `shown in a ${s.w} px column (“Charts…” needs ${s.need} px)`
      : `hidden (its column ${s.w} px${s.stray.length ? `; ${s.stray.join(', ')} still draws its own ellipsis` : ''}${pixels ? `; ${pixels.n} pixels, ${pixels.diff ? `channels differ by up to ${pixels.diff}` : 'one colour'}` : ''})`
    return { shown: s.shown, w: s.w, need: s.need, stray: s.stray, pixels, ok, say }
  }

  /**
   * The status bar's give-way state against what the chart header says on the screen (shell/statusOrder.ts, re-stated
   * here as the requirement): the header restates the ayanāṃśa while its chip is wholly on the screen, and the profile
   * while the calculation chip shows its name (in full, or its one word in a `brief` row) and is wholly on the screen.
   * What it restates gives way first, then the single settings (nodes, houses, daśā year), the vault state and the
   * versions, and last what the header does not say of the ayanāṃśa and the profile (in that order). `profile` says
   * where the profile's name is drawn and `ayanamsa` where the ayanāṃśa's value is drawn: in the header's chip, in the
   * status bar, or neither. Updated (INT-R q3): the header counted as saying the ayanāṃśa whenever it existed and
   * the profile whenever its chip's name was drawn, but in a short window (under 600 CSS px high) the header scrolls
   * with the content, out of the content region; a chip counts only while it is wholly inside the window and, in the
   * content region, inside the region's visible box. And the vault state now gives way before the profile (U1: the
   * profile is always on the screen; the sample chart's long save state left it no room at 200 %). Updated (INT-R q1):
   * the ayanāṃśa gave way after the single settings, before the vault state, and the profile before the versions; in a
   * `bare` row at 200 % (its chip the name `Raman`, no value) and with the header scrolled away the bar kept the vault
   * state and the versions and the ayanāṃśa's value was on no part of the screen. The ayanāṃśa's value is always on
   * the screen too now, and when only the bar says them it and the profile outlast the versions (the three do not fit a
   * 640 CSS px bar together).
   */
  ctx.statusGiveWay = () =>
    page.evaluate(() => {
      const chip = document.querySelector('.idrow .hchip.profile')
      const name = chip?.querySelector('b')
      const ay = document.querySelector('.idrow .hchip.ayan')
      const vw = document.documentElement.clientWidth
      const vh = document.documentElement.clientHeight
      const ws = document.querySelector('.workspace')
      const wr = ws?.getBoundingClientRect()
      const wsTop = wr ? wr.top + ws.clientTop : 0
      const wsBottom = wr ? wsTop + ws.clientHeight : vh
      const whole = (el) => {
        if (!el || el.getClientRects().length === 0) return false
        const r = el.getBoundingClientRect()
        const inWs = !!ws && ws.contains(el)
        return r.left >= -0.5 && r.right <= vw + 0.5 && r.top >= (inWs ? wsTop : 0) - 0.5 && r.bottom <= (inWs ? wsBottom : vh) + 0.5
      }
      const drawn = (el) => !!el && !el.closest('.visually-hidden') && el.getClientRects().length > 0
      // Updated (INT-R cohesion): the ayanāṃśa chip of a `bare` identity row keeps its name and gives its value to its
      // tooltip (the value is visually hidden), and the status bar then keeps the ayanāṃśa: the header says it again only
      // while the chip draws its value.
      const ayValue = ay?.querySelector('.num') ?? null
      const restated = { profile: drawn(name) && whole(chip), ayanamsa: whole(ay) && drawn(ayValue) }
      const own = ['nodes', 'houses', 'dasha', 'store', 'versions']
      const kept = ['ayanamsa', 'profile']
      const expected = [...['profile', 'ayanamsa'].filter((k) => restated[k]), ...own, ...kept.filter((k) => !restated[k])]
      const out = [...document.querySelectorAll('.status-bar .st.st-out')].map((el) => el.dataset.st)
      // Only the items the bar has can give way: the order without the absent ones.
      const present = new Set([...document.querySelectorAll('.status-bar .st[data-st]')].map((el) => el.dataset.st))
      const order = expected.filter((k) => present.has(k))
      const st = document.querySelector('.status-bar .st[data-st="profile"]:not(.st-out)')
      // The status bar's ayanāṃśa while it is drawn and wholly inside the window, with the value it states (°′″).
      // The text as drawn: a value's words for assistive technology (`22 degrees 7 minutes …`) are visually hidden.
      const drawnText = (el) => {
        const parts = []
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let t = w.nextNode(); t; t = w.nextNode()) if (!t.parentElement?.closest('.visually-hidden')) parts.push(t.textContent)
        return parts.join('').replace(/\s+/g, ' ').trim()
      }
      const stAy = document.querySelector('.status-bar .st[data-st="ayanamsa"]:not(.st-out)')
      const stAyText = stAy && whole(stAy) ? drawnText(stAy) : null
      // `out` is in the bar's left-to-right order; what gave way must be the first `out.length` items of `order`, in
      // any order. Updated (INT-R q3): this compared `out` with `order` item by item, which held only while the
      // restated items (profile, ayanāṃśa), first in `order`, were also first in the bar; with the header scrolled away
      // the ayanāṃśa gives way after nodes, houses and the daśā year but stands before them in the bar.
      const head = new Set(order.slice(0, out.length))
      return {
        restated,
        order,
        out,
        prefix: new Set(out).size === out.length && out.every((k) => head.has(k)),
        profile: { header: restated.profile ? name.textContent.trim() : null, status: st ? drawnText(st) : null, tooltip: chip?.getAttribute('title') ?? null },
        // Where the ayanāṃśa's value is drawn: the chip's text while it draws its value, the bar's item while it shows a
        // value; `said` names the place, or why neither (the chip's tooltip, the `+n` list).
        ayanamsa: (() => {
          const header = restated.ayanamsa ? drawnText(ay) : null
          const status = stAyText !== null && /°.+′.+″/.test(stAyText) ? stAyText : null
          const said =
            header !== null
              ? `chip “${header}”`
              : status !== null
                ? `status bar “${status}”`
                : `nowhere: the chip “${ay ? drawnText(ay) : ''}” (tooltip “${ay?.getAttribute('title') ?? ''}”), the bar's item ${present.has('ayanamsa') ? (out.includes('ayanamsa') ? 'in the +n list' : `“${stAyText}”`) : 'absent'}`
          return { header, status, said }
        })(),
        headerIn: ws?.contains(document.querySelector('.chead')) ?? false,
        // The bar's first drawn item, and whether a rule is drawn at its start (a rule belongs only between two drawn
        // items; added INT-R q1: a dropped item ahead of it had left one at the bar's left edge).
        lead: (() => {
          const el = document.querySelector('.status-bar .st:not(.st-out)')
          return el ? { key: el.dataset.st, rule: getComputedStyle(el).boxShadow !== 'none' } : null
        })(),
      }
    })

  /**
   * No developer strings in the user-facing text (plan-final W0-U1a, plan-redesign §3.1 "Remove dev strings"): no raw
   * settings key path (every dotted suffix of two or more segments of every getSettings() path, so `calc.core.nodes.type`,
   * `core.nodes.type` and `nodes.type`, also at the end of a sentence), no raw SCREAMING_CASE or camelCase settings value
   * (`LAHIRI`, `trueOfDate`), no engine method, grade or dignity id, no other camelCase token (`someFutureMethod`; real
   * words such as macOS, CAMEL_WORDS, and the transit labels such as tSa, display §9.4, excepted), no "§", "undefined", "NaN", "[object", "TODO" or "FIXME". The text is everything a user
   * can read (collectDevTexts): every rendered text node (SVG chart text included), the `<title>` / `<desc>` tooltips of
   * rendered SVG graphics, the values of visible inputs and textareas, the selected option of visible selects, and the
   * title / aria-label / placeholder / alt attributes of rendered elements. A hit is tolerated only by an entry of
   * DEV_STRING_TOLERANCES (or the call's own `allow`), and every tolerated hit is named, with its owner, in the message.
   * A second check reads the same texts for a Sanskrit name in an ASCII spelling (ASCII_NAMES: `Rahu` for `Rāhu`),
   * tolerated only by ASCII_NAME_TOLERANCES.
   */
  const devStringsLogged = new Set()
  ctx.verifyNoDevStrings = async (context, { allow = [] } = {}) => {
    const r = await page.evaluate(collectDevTexts)
    const hits = devStringHits(r)
    const rules = [...DEV_STRING_TOLERANCES, ...allow]
    const said = (h) => `${h.name} in "${h.text.length > 70 ? `${h.text.slice(0, 67)}...` : h.text}"`
    const tolerated = []
    const bad = []
    for (const h of hits) {
      const rule = rules.find((t) => t.test(h))
      if (rule) {
        rule.used = true
        tolerated.push(`${said(h)} (${rule.owner})`)
      } else {
        bad.push(said(h))
        const key = `${h.where}|${h.name}|${h.text}`
        if (!devStringsLogged.has(key)) {
          devStringsLogged.add(key)
          console.log(`    dev string [${h.where}] ${h.name}: "${h.text}"`)
        }
      }
    }
    ctx.check(
      r.settingsOk && bad.length === 0,
      `${context}: no developer strings in ${r.texts.length} visible texts (${r.keys.length} settings keys, ${r.values.length} raw values checked)` +
        `${bad.length ? ` (found: ${bad.slice(0, 8).join('; ')}${bad.length > 8 ? `; and ${bad.length - 8} more` : ''})` : ''}` +
        `${tolerated.length ? ` [tolerated: ${tolerated.slice(0, 4).join('; ')}${tolerated.length > 4 ? `; and ${tolerated.length - 4} more` : ''}]` : ''}` +
        `${r.settingsOk ? '' : ' (getSettings failed)'}`,
    )
    // The same texts, for a Sanskrit name in an ASCII spelling (ASCII_NAMES), in whatever label mode is on.
    const nameTolerated = []
    const nameBad = []
    for (const h of asciiNameHits(r)) {
      const rule = ASCII_NAME_TOLERANCES.find((t) => t.test(h))
      if (rule) {
        rule.used = true
        nameTolerated.push(`${said(h)} [${h.where}] (${rule.owner.split(':')[0]})`)
      } else {
        nameBad.push(`${said(h)} [${h.where}]`)
        const key = `ascii|${h.where}|${h.name}|${h.text}`
        if (!devStringsLogged.has(key)) {
          devStringsLogged.add(key)
          console.log(`    ascii name [${h.where}] ${h.name}: "${h.text}"`)
        }
      }
    }
    ctx.check(
      nameBad.length === 0,
      `${context}: no Sanskrit name in an ASCII spelling (${ASCII_NAMES.map(([a, i]) => `${i}, never ${a}`).join('; ')}) in ${r.texts.length} visible texts, tooltips and accessible names` +
        `${nameBad.length ? ` (found: ${nameBad.slice(0, 6).join('; ')}${nameBad.length > 6 ? `; and ${nameBad.length - 6} more` : ''})` : ''}` +
        `${nameTolerated.length ? ` [tolerated: ${nameTolerated.slice(0, 4).join('; ')}${nameTolerated.length > 4 ? `; and ${nameTolerated.length - 4} more` : ''}]` : ''}`,
    )
  }

  /**
   * verifyNoDevStrings catches what it claims to (a self-test against seeded defects): a raw key before a full stop, a
   * key in a tooltip attribute, NaN in a rendered SVG <title>, "undefined" as an input value, NaN as the selected option
   * of a select, TODO in a textarea, "[object" in an aria-label, inside a view root whose class list also holds a
   * look-alike class (`preview-pane`), which must not change where the hit is reported. The seeds are removed after.
   */
  ctx.selfTestDevStrings = async (context) => {
    const seeded = await page.evaluate(async () => {
      const s = await window.jyotish.getSettings()
      let key = null
      const find = (o, path) => {
        for (const [k, v] of Object.entries(o)) {
          if (key) return
          if (v && typeof v === 'object' && !Array.isArray(v)) find(v, [...path, k])
          else if (path.length >= 1) key = [...path, k].slice(-2).join('.')
        }
      }
      if (s.ok) find(s.value, [])
      const host = document.createElement('div')
      host.id = 'e2e-devstring-seeds'
      host.className = 'view-selftest'
      host.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:1;background:var(--bg-surface);padding:4px'
      host.innerHTML =
        `<div class="preview-pane"><span class="seed-key">Set ${key}. Then save</span></div>` +
        '<span class="seed-attr" title="Shown per ' + key + '">i</span>' +
        '<svg width="40" height="20"><rect width="40" height="20"><title>Su: NaN virūpa</title></rect></svg>' +
        '<input class="seed-input" value="undefined">' +
        '<select class="seed-select"><option>NaN</option></select>' +
        '<textarea class="seed-textarea">TODO</textarea>' +
        '<button class="seed-aria" aria-label="[object Object]">x</button>' +
        '<span class="seed-grade">Grade: notAuspicious</span>' +
        '<span class="seed-camel">Method someFutureMethod</span>' +
        '<span class="seed-words">tSa on macOS</span>' +
        '<span class="seed-ascii">Ra Rahu</span>' +
        '<span class="seed-ascii-attr" title="Rahu selected">i</span>' +
        '<span class="visually-hidden">Rahu row</span>' +
        '<span class="seed-iast">Rāhu kāla; PVR: “Rahu, Venus, Sun”</span>'
      document.body.appendChild(host)
      return key
    })
    try {
      const r = await page.evaluate(collectDevTexts)
      const hits = devStringHits(r).filter((h) => h.where.startsWith('selftest'))
      const want = [
        [`key before a full stop`, (h) => h.name === seeded && h.text === `Set ${seeded}. Then save` && h.where === 'selftest'],
        [`key in a title`, (h) => h.name === seeded && h.where === 'selftest @title'],
        ['NaN in an SVG <title>', (h) => h.name === 'NaN' && h.text === 'Su: NaN virūpa' && h.where === 'selftest @svg-title'],
        ['undefined as an input value', (h) => h.name === 'undefined' && h.where === 'selftest @value'],
        ['NaN as the selected option', (h) => h.name === 'NaN' && h.where === 'selftest @selected'],
        ['TODO in a textarea', (h) => h.name === 'TODO' && h.where === 'selftest @value'],
        ['[object in an aria-label', (h) => h.name === '[object' && h.where === 'selftest @aria-label'],
        ['an engine grade key', (h) => h.name === 'notAuspicious' && h.text === 'Grade: notAuspicious' && h.where === 'selftest'],
        ['any other camelCase id', (h) => h.name === 'someFutureMethod' && h.text === 'Method someFutureMethod' && h.where === 'selftest'],
      ]
      const missed = want.filter(([, t]) => !hits.some(t)).map(([n]) => n)
      // and passes the words that only look like ids: a transit label (display §9.4) and a CAMEL_WORDS word
      const wrong = hits.filter((h) => h.text === 'tSa on macOS').map((h) => h.name)
      ctx.check(
        seeded !== null && missed.length === 0 && wrong.length === 0,
        `${context}: verifyNoDevStrings catches every seeded defect (${want.length - missed.length}/${want.length}${missed.length ? `; missed: ${missed.join(', ')}` : ''}) and passes "tSa on macOS"${wrong.length ? ` (flagged: ${wrong.join(', ')})` : ''}`,
      )
      // Added (INT-R cohesion f3): its ASCII-name check flags `Rahu` in a text and in a tooltip, and passes the IAST
      // `Rāhu` and a quotation of a source (“Rahu, Venus, Sun”). INT-R f4: and in a visually hidden text, as ` @sr`.
      const names = asciiNameHits(r).filter((h) => h.where.startsWith('selftest'))
      const got = names.map((h) => `${h.where}: ${h.text}`).sort()
      const wantNames = ['selftest @sr: Rahu row', 'selftest @title: Rahu selected', 'selftest: Ra Rahu']
      ctx.check(
        JSON.stringify(got) === JSON.stringify(wantNames),
        `${context}: the ASCII-name check flags "Ra Rahu", a "Rahu selected" tooltip and a visually hidden "Rahu row" (as @sr), and passes "Rāhu kāla" and a quoted source's spelling (flagged: ${got.join(' | ') || 'none'})`,
      )
    } finally {
      await page.evaluate(() => document.getElementById('e2e-devstring-seeds')?.remove())
    }
  }

  /**
   * Nothing a user typed or chose is cut off: every visible text input, textarea and select shows its whole value
   * (scrollWidth within clientWidth; for a select, the selected option's text within the box less its padding and the
   * 16 px arrow), and no element cuts its text with an ellipsis (`text-overflow: ellipsis` and overflowing). A font change
   * that widens figures fails here instead of hiding a digit of a precision value.
   */
  ctx.verifyNoClipping = async (context) => {
    const r = await page.evaluate(collectClipped)
    ctx.check(r.out.length === 0 && r.n > 0, `${context}: ${r.n} fields and one-line texts show their whole value${r.out.length ? ` (clipped: ${r.out.slice(0, 6).join('; ')})` : ''}`)
  }

  /**
   * DESIGN.md §6 "Hit targets are ≥ 24 px" (tabs 30, buttons 26–28): every rendered button, tab, segmented option and
   * select measures at least 24 × 24 CSS px (collectSmallTargets). A smaller one fails unless HIT_TARGET_TOLERANCES
   * names it with its owner; tolerated ones are listed in the message.
   */
  ctx.verifyHitTargets = async (context) => {
    const r = await page.evaluate(collectSmallTargets)
    const said = (h) => `${h.el} "${h.text}" ${h.w}×${h.h} in ${h.where}`
    const tolerated = new Map()
    const bad = []
    for (const h of r.small) {
      const rule = HIT_TARGET_TOLERANCES.find((t) => t.test(h))
      if (rule) {
        rule.used = true
        tolerated.set(rule.owner.split(':')[0], (tolerated.get(rule.owner.split(':')[0]) ?? 0) + 1)
      } else bad.push(said(h))
    }
    ctx.check(
      r.n > 0 && bad.length === 0,
      `${context}: ${r.n} buttons, tabs, segmented options and selects are at least 24 × 24 px` +
        `${bad.length ? ` (smaller: ${bad.slice(0, 8).join('; ')}${bad.length > 8 ? `; and ${bad.length - 8} more` : ''})` : ''}` +
        `${tolerated.size ? ` [tolerated: ${[...tolerated].map(([o, k]) => `${k} of ${o}'s`).join(', ')}]` : ''}`,
    )
  }

  /**
   * verifyHitTargets catches what it claims to: with the round-2 regression put back on the open view (`.segmented.small`
   * options at 20 px, as before controls.css restored 24), every small segmented option, the header's Chart style and
   * Label language ones included, must be reported. The override is removed after.
   */
  ctx.selfTestHitTargets = async (context) => {
    const seeded = await page.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'e2e-hit-probe-style'
      style.textContent = '.segmented.small label { min-height: 20px !important; padding: 1px 7px !important; }'
      document.head.appendChild(style)
      return [...document.querySelectorAll('.segmented.small label')].filter((el) => el.getClientRects().length).map((el) => el.textContent.trim())
    })
    try {
      const r = await page.evaluate(collectSmallTargets)
      const caught = r.small.filter((h) => h.el.startsWith('<label') && seeded.includes(h.text)).map((h) => h.text)
      const header = ['North', 'South', 'East', 'English', 'IAST', 'देवनागरी']
      ctx.check(
        seeded.length > 0 && caught.length === seeded.length && header.every((t) => caught.includes(t)),
        `${context}: with .segmented.small back at 20 px, all ${caught.length} of ${seeded.length} small segmented options are caught (${caught.join(' ')})`,
      )
    } finally {
      await page.evaluate(() => document.getElementById('e2e-hit-probe-style')?.remove())
    }
  }

  /**
   * verifyNoClipping catches what it claims to, and controls.css's `field-sizing: content` is what keeps the number
   * inputs whole: with Chromium's own sizing put back (`field-sizing: fixed`) on the open view, every number input whose
   * value is wider than that box must be reported, and so must a seeded one-line text cut by an ellipsis. The override
   * and the seed are removed after.
   */
  ctx.selfTestNoClipping = async (context) => {
    const seeded = await page.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'e2e-clip-probe-style'
      style.textContent = "input[type='number'] { field-sizing: fixed !important; min-inline-size: 0 !important; }"
      document.head.appendChild(style)
      const seed = document.createElement('div')
      seed.id = 'e2e-clip-probe-seed'
      seed.style.cssText = 'position:fixed;left:8px;bottom:8px;width:60px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'
      seed.textContent = 'A saved chart name far wider than its box'
      document.body.appendChild(seed)
      return [...document.querySelectorAll("input[type='number']")].filter((el) => el.getClientRects().length).length
    })
    try {
      const r = await page.evaluate(collectClipped)
      const numbers = r.out.filter((o) => o.startsWith('<input'))
      const ellipsis = r.out.some((o) => o.includes('A saved chart name'))
      ctx.check(
        seeded > 0 && numbers.length > 0 && ellipsis,
        `${context}: without field-sizing, ${numbers.length} of ${seeded} number inputs clip and are caught (${numbers.slice(0, 3).join('; ')}); a seeded ellipsis is caught: ${ellipsis}`,
      )
    } finally {
      await page.evaluate(() => {
        document.getElementById('e2e-clip-probe-style')?.remove()
        document.getElementById('e2e-clip-probe-seed')?.remove()
      })
    }
  }

  return ctx
}

/**
 * A workspace section that only needs to render (Pañcāṅga, Aṣṭakavarga, Strength, Jaimini, Transits, Settings): open it at
 * the top, screenshot it, require content, no overflow, no developer strings, tabular figures, allowed weights and real
 * italics, no clipped field or ellipsised text, glyph coverage by the bundled fonts, 24 px hit targets, run the view's
 * own checks (`extra`), then screenshot the bottom of a long tab. `ctx.verifyTabularNums`, `ctx.verifyTypeAudit` and
 * `ctx.verifyFonts` are bound by the driver.
 */
export async function viewTabStep(ctx, label, slug, extra) {
  const { page } = ctx
  await ctx.step(label, async () => {
    await ctx.openTab(label)
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    await ctx.panel().locator(':scope > *').first().waitFor()
    await page.waitForTimeout(600) // async panels (day pañcāṅga, transit chart)
    await ctx.shot(slug)
    const empty = await ctx.panel().locator('.empty').count()
    ctx.check(empty === 0, `${label}: tab rendered content`)
    await ctx.verifyNoOverflow(label)
    await ctx.verifyNoDevStrings(label)
    await ctx.verifyTabularNums(label)
    await ctx.verifyTypeAudit(label)
    await ctx.verifyNoClipping(label)
    await ctx.verifyFonts(label)
    await ctx.verifyHitTargets(label)
    if (extra) await extra()
    // Scroll to the end of a tab taller than the workspace for a second view: any content below the fold, not only
    // more than 200 px of it (the Aṣṭakavarga tab's foot, U6-17, hid under that margin). The capture waits out the
    // overlay scrollbar, which the scroll shows and which fades about a second later (it sat over the content's edge).
    const tall = await page.locator('.workspace').evaluate((el) => el.scrollHeight > el.clientHeight + 1)
    if (tall) {
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
      await page.waitForTimeout(1_400)
      await ctx.shot(`${slug}-bottom`)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    }
  })
}

/**
 * Close the app, remove its profile dir (cleanup.mjs, as every other way out of the run does), fold console / page /
 * main-process errors into the failures, write the report, exit.
 */
export async function finish(ctx) {
  const { app, log, SHOTS } = ctx
  await app.close().catch(() => undefined)
  await new Promise((r) => setTimeout(r, 300))
  sweep()

  if (!ctx.partial) for (const [kind, list] of TOLERANCE_LISTS) for (const t of list) if (!t.used) console.log(`note: ${kind} tolerance "${t.owner}" matched nothing in this run (remove it)`)
  const consoleErrors = log.console.filter((m) => m.type === 'error')
  const consoleWarnings = log.console.filter((m) => m.type === 'warning')
  // Main-process error logs: our own "[main]"/"[storage]" lines on stderr, an engine host's crash, restart or stuck
  // host ("[engine-host]", E18; never its "[engine-host:metrics]" diagnostics), uncaught errors, and Chromium
  // ERROR/FATAL lines.
  const mainErrors = log.mainErr.filter((l) => /\[main\]|\[storage\]|\[engine-host\]|Uncaught|Error:|:ERROR:|:FATAL:/.test(l))
  for (const m of consoleErrors) ctx.fail(`renderer console error: ${m.text} (${m.at})`)
  for (const e of log.pageErrors) ctx.fail(`page error: ${e}`)
  for (const l of mainErrors) ctx.fail(`main error log: ${l}`)

  const summary = {
    ok: log.failures.length === 0,
    partial: ctx.partial ?? null,
    checks: log.checks.length,
    failures: log.failures,
    screenshots: log.shots.map(shown),
    console: { total: log.console.length, errors: consoleErrors.length, warnings: consoleWarnings.map((m) => m.text) },
    pageErrors: log.pageErrors.length,
    main: { stdout: log.mainOut, stderr: log.mainErr },
  }
  writeFileSync(join(SHOTS, REPORT_FILE), `${JSON.stringify(summary, null, 2)}\n`)
  const scope = ctx.partial ? ` (partial: ${ctx.partial.join(', ')})` : ''
  console.log(`\n${summary.ok ? 'E2E PASSED' : 'E2E FAILED'}${scope}: ${log.checks.length} checks, ${log.failures.length} failures, ${log.shots.length} screenshots`)
  console.log(`console: ${log.console.length} messages (${consoleErrors.length} errors, ${consoleWarnings.length} warnings); page errors: ${log.pageErrors.length}; main stderr lines: ${log.mainErr.length}`)
  process.exit(summary.ok ? 0 : 1)
}
