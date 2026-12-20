/**
 * Pañcāṅga (U5; plan-redesign §3.4, docs/spec/redesign/U5.md §6):
 * - the tab renders (the shared audits of viewTabStep), with no raw enum ("hinduGeometric"), "undefined" or "NaN";
 * - the day scroll and the choghaḍiyā / horā strips pass their own layout audit (`data-audit`: every segment of 24 px
 *   or more is labelled, every avoid block holds its initials, every cell holds its name);
 * - the five limbs, the kāla grid and the calendar are present;
 * - `.` steps a day, ⇧`.` a week, `n` returns to today, each pressed with the focus on the view bar's "Pañcāṅga" tab
 *   (where a click on it leaves it); the date survives a tab switch (Activity keep-alive);
 * - while the next day computes, the last one stays (never a blank view), and the view settles un-dimmed;
 * - 2026-11-21 at Chennai (a kṣaya tithi and a kṣaya nakṣatra): the day flag line names both; panel titles are the
 *   15/20 card title; the key–value rules run unbroken (dt meets dd) and no key overflows; the values of the limb list
 *   and of every key–value panel start at one x; a keyboard place pick keeps the focus in the place field; at Tromsø
 *   on 2026-12-20 (no sunrise) the warning shows inline and the sunrise-bound panels are absent; the reset hands the
 *   focus to the home-place slot;
 * - a karaṇa never carries Kṣaya (panchanga §15.13): not in the limb list, not in the Karaṇa lane's chips or titles;
 * - the kṣaya month (Chennai 1983-01-29, Pauṣa): the Amānta row's tag with its title, a word space from the name and
 *   on one line, in IAST and Devanagari at 1440 and 1280 (IN-orrery §13.5);
 * - the vāra line is never cut: at the Today column's 364 px, on a Tuesday and a Thursday at Thiruvananthapuram, it
 *   shows its whole value with the place and the sunrise time (the ladder drops the sunrise definition first);
 * - the Saṃvatsara row shows in every label mode;
 * - in every label mode (2026-11-21 at Chennai): the bar, the head and the foot start and end on the panels' text
 *   column; the limb and key–value rows are whole pixels high with key, value and end on one baseline; the head keeps
 *   one height; the flag line shows and the day scroll's audit is clean (Devanagari lane labels included); English
 *   values carry no IAST diacritic outside a `sa-Latn` Sanskrit word (terms and names are IAST in both Latin modes,
 *   model/names), each such word is spelt as the IAST mode spells it, the Vāra row names the vāra as the head does
 *   (IAST in English mode too) with the English weekday under it, Devanagari spans no
 *   Latin letter, and the Devanagari calendar rows read wholly in
 *   Devanagari (U5 QA #2–#5); at Tromsø the polar note is the engine's and one "Sunrise" row stands for three; on the
 *   partly polar 2025-11-22 the view draws only what the record computes (no scroll, the day half of the strips, the
 *   twelve day horās, Niśītha "not computed"), at 1440 × 900 and 1280 × 800, light and dark;
 * - the dawn window's key is "Brāhma muhūrta" (sa-Latn; SCOPE ruling 14);
 * - under Devanagari numerals no visible text of the view or of Home's Today panel holds a Latin digit (the date
 *   field's value aside), with screenshots light and dark;
 * - screenshots at 1440 × 900 and 1280 × 800, light and dark;
 * - a long nakṣatra breaks before its lord (U5 Separators; detail-QA round 1: `· lord Sa` could not wrap and ran under
 *   the end column): at Chennai at 03:09 IST on 2026-12-17 and 2026-12-18 (Pūrvabhādrapadā, Uttarabhādrapadā), in
 *   IAST, on the view at 1440 and 1280 and in Home's 404 px column, each limb's main line ends inside its value cell,
 *   10 px or more before the end column's ink;
 * - SCOPE C153: Home's Today closes its gaps to the 3 px floor only from 798 px: Uttarabhādrapadā before sunrise on
 *   2026-12-18 fits at 1280 × 800 and 798 and scrolls with its old 6 px gaps at 797; a day with no line broken (09:09
 *   IST on 2026-12-18) keeps its old 8 px gaps at 1280 × 760 and fits at 800 with the gaps it had under the old floor;
 * - Home "Today · Pañcāṅga" (U5's TodayPanel in the 404 px column): limbs, kāla grid, calendar lines, the now chip,
 *   clean day-scroll and choghaḍiyā audits, nothing clipped, every one-line text (the vāra line, the calendar lines)
 *   whole; screenshots at both sizes and themes;
 * - Home "Today" with no home place and no chart (a second, fresh app instance, so the golden path keeps its tabs and
 *   settings): the prompt and the picker stand centred in the panel, and a keyboard pick of the home place leaves the focus on the
 *   panel's title, never on <body>;
 * - every word chip after a word stands ≥ 3 px from the ink before it (2026-11-21 at Chennai: the second line's Kṣaya
 *   chips);
 * - a third, fresh instance under a fixed clock (the sample chart's New Delhi; Wednesday 9 December 2026 at 09:00 IST,
 *   then 00:40 IST before sunrise): in Devanagari Home's Today panel keeps its line grid (main lines 18 px, second
 *   lines 15, calendar lines 19, the choghaḍiyā head 15, the vāra line 18) with 0 px clipped at 1440 × 900 and
 *   1280 × 800, light and dark, after sunrise and before it, each Devanagari run's ink inside the box that clips it;
 *   the now line stands over the Wednesday note in the Favour lane and breaks round it and every lane text, on Home and
 *   in the view; the Vṛddhi chip stands ≥ 3 px from the ink before it in IAST and Devanagari;
 * - the same instance with Tromsø as the home place, each instant at 1440 × 900 and 1280 × 800, light and dark (U5 f3:
 *   the day holds now by its window, panchanga §15.0.3, and Today is the day whose window holds now): on the partly
 *   polar 2025-11-22 at 11:30 CET the Horā row, the choghaḍiyā line `now Cala until 11:36` and the ring on the Cala
 *   cell; on 2026-12-20 at 12:00 CET (no sunrise of its own) the limbs holding noon, Bharaṇī, Śiva and Viṣṭi with
 *   Bhadrā, each ending after 12:00; at 23:50 CET on the 19th the 20th's day (from local mean midnight, 23:44) with
 *   its note and the limbs holding 23:50 (Aśvinī, Parigha, Vaṇija); on 2027-01-19 at 09:00 CET, before the first
 *   sunrise after the polar night, the engine's record for the instant (panchanga §15.14's second branch; U5 f4): the
 *   19th's day from local mean midnight with the limbs holding 09:00 (Dvādaśī until 00:11 +1d, Rohiṇī until 14:24), no
 *   vāra, no kāla grid, no choghaḍiyā, the date's sunrise named as the start of its Vedic day and the engine's own
 *   SUNRISE_POLAR message inline under the head, no sentence of the renderer's (W4); at the last two instants the
 *   Pañcāṅga view, following the clock, shows the same day, with the engine's message inline; a panel mounted at 00:30
 *   CEST on 2026-07-22 (the 21st's day, until local mean midnight at 00:44:10) turns without a reload, when the clock
 *   reads 00:45, to the 22nd's record from local mean midnight, its limbs holding now, as the view does (U5 q3, f4);
 * - a day without its scroll packs Home's panel from the top: no gap between its sections exceeds 16 px (U5 f4: the
 *   spare height was shared out, so the limb list floated between voids of 220–270 px at Tromsø 2026-12-20), and says
 *   why where the scroll would stand: the engine's SUNRISE_POLAR in the caution callout, not again behind the chip.
 */
import { _electron as electron } from 'playwright'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { APP_DIR, LAUNCH_SWITCHES, viewTabStep } from '../lib/harness.mjs'
import { forceIpcError, fromChartTab, latinDigitTexts, setNumerals } from './transits.mjs'

const W0 = { w: 1440, h: 900 }

async function setWindow(ctx, w, h) {
  const { app, page } = ctx
  await app.evaluate(
    ({ BrowserWindow }, [cw, ch]) => {
      const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
      win.setContentSize(cw, ch)
    },
    [w, h],
  )
  await page.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, { ww: w, hh: h }, { timeout: 5_000 }).catch(() => undefined)
  await page.waitForTimeout(400)
}

/** The label language (the Overview view bar's radio group): read it, or set it. */
async function labelMode(ctx) {
  await ctx.openTab('Overview')
  const g = ctx.page.getByRole('radiogroup', { name: 'Label language' })
  for (const v of ['English', 'IAST', 'देवनागरी']) if (await g.getByRole('radio', { name: v, exact: true }).isChecked()) return v
  return 'English'
}
async function setLabelMode(ctx, v) {
  await ctx.openTab('Overview')
  await ctx.page.getByRole('radiogroup', { name: 'Label language' }).getByRole('radio', { name: v, exact: true }).click()
}

/**
 * In the page: the Pañcāṅga Orrery's words in the showing view (IN-orrery §3, §13.1): its scope, its readout's texts
 * (each text's own text) and their `<title>`s, the dial's name, the spoken list, the inspector's three Orrery sections and
 * the Year's month table's stand-in (`.orr-yt-b > p`, null where the table stands).
 */
function orreryWords() {
  const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
  const card = root?.querySelector('[data-inst="orrery"]')
  const own = (t) =>
    [...t.childNodes]
      .filter((c) => c.nodeType === 3)
      .map((c) => c.textContent)
      .join('')
  const ro = [...(card?.querySelectorAll('svg text.orr-ro') ?? [])]
  return {
    scope: card?.querySelector('[aria-label="Pañcāṅga Orrery scope"] label.on')?.textContent?.trim() ?? null,
    lines: ro.map(own),
    titles: ro.map((t) => t.querySelector('title')?.textContent ?? '').filter(Boolean),
    name: card?.querySelector('[data-hit="dial"]')?.getAttribute('aria-label') ?? '',
    spoken: [...(card?.querySelectorAll('.inst-spoken li') ?? [])].map((l) => l.textContent ?? ''),
    inspector: [...document.querySelectorAll('aside.inspector [data-sec^="orrery."] li')].map((li) => li.textContent ?? ''),
    table: root?.querySelector('.orr-yt-b > p')?.textContent ?? null,
  }
}

/**
 * In the page: the Orrery in the showing view stands in scope `sc` with its words landed: no readout line computing, and
 * in Day the inspector's `Kṣaya and vṛddhi` section written, in Year the month table's stand-in.
 */
function orreryWordsShown(sc) {
  const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
  const card = root?.querySelector('[data-inst="orrery"]')
  if (!card || card.querySelector('[aria-label="Pañcāṅga Orrery scope"] label.on')?.textContent?.trim() !== sc || card.querySelector('svg text.orr-ro[data-pending]')) return false
  return sc === 'Day' ? [...document.querySelectorAll('aside.inspector [data-sec="orrery.udaya"] li')].some((li) => /^Kṣaya and vṛddhi/.test(li.textContent ?? '')) : !!root.querySelector('.orr-yt-b > p')
}

/** Add `n` days to a YYYY-MM-DD civil date (proleptic Gregorian, UTC arithmetic). */
function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${String(t.getUTCFullYear()).padStart(4, '0')}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`
}

/** In the page: the showing Pañcāṅga view's facts. */
function viewFacts() {
  const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
  // Beside the Orrery the view's body is two parts: the companion's (the day scroll and the panels) and the full-width
  // row under the dial and the companion (`.pv-wide`: the strips and the foot). The facts read both.
  const bodies = root ? [...root.querySelectorAll('.pv-body')] : []
  const body = bodies.length ? { querySelectorAll: (sel) => bodies.flatMap((b) => [...b.querySelectorAll(sel)]) } : null
  const audits = body ? [...body.querySelectorAll('svg.ds[data-audit]')].map((s) => JSON.parse(s.getAttribute('data-audit'))) : []
  const text = root ? root.innerText : ''
  return {
    date: root?.querySelector('#pv-date')?.value ?? null,
    // "Today" is pressed while the day follows the clock (U5 QA #23).
    today: root?.querySelector('.pv-today')?.getAttribute('aria-pressed') ?? null,
    title: root?.querySelector('.pv-head h2.date')?.textContent ?? null,
    vara: root?.querySelector('.pv-head .vara')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    limbs: body ? [...body.querySelectorAll('.limbs .limb .k')].map((k) => k.textContent.trim()) : [],
    kalas: body ? body.querySelectorAll('.kalams .kal').length : 0,
    lanes: body ? body.querySelectorAll('.dayscroll svg.ds text.lane-n').length : 0,
    strips: body ? body.querySelectorAll('.chog-s svg.ds').length : 0,
    // U5 w2r #10: the choghaḍiyā cells' tones (the rect's class) with their titles (`name · span · word`).
    chog: body
      ? [...([...body.querySelectorAll('.chog-s svg.ds')].find((s) => /^Choghaḍiyā/.test(s.getAttribute('aria-label') ?? ''))?.querySelectorAll('rect.kal, rect.fav, rect.seg') ?? [])].map((r) => ({
          tone: r.classList.contains('kal') ? 'avoid' : r.classList.contains('fav') ? 'favour' : 'neutral',
          title: r.querySelector('title')?.textContent ?? '',
        }))
      : [],
    chogLabel: body ? ([...body.querySelectorAll('.chog-s svg.ds')].find((s) => /^Choghaḍiyā/.test(s.getAttribute('aria-label') ?? ''))?.getAttribute('aria-label') ?? '') : '',
    audits: audits.flat(),
    svgs: audits.length,
    body: !!root?.querySelector('.pv-body'),
    stale: !!root?.querySelector('.pv-body.stale'),
    raw: /hinduGeometric|discCentreRefracted|upperLimbRefracted|\bundefined\b|\bNaN\b|\[object/.test(text),
    // The view region's own horizontal overflow (the workspace never scrolls sideways).
    over: root ? root.scrollWidth - root.clientWidth : null,
  }
}

/**
 * In the page: every hatched avoid block and cell under `el` (the day scroll's Avoid lane, an avoid choghaḍiyā cell) and
 * how its text is knocked out of the hatch (U5 cf2 #6, #10). On a plate: the hatch left visible round it inside the
 * outline (the outline's 1 px stroke is centred on the rect's edge), which must be 3 px or more left and right and 1.5 px
 * or more above and below, and whether the plate holds the text's advance and its ink (canvas actualBoundingBox in the
 * drawn face). Else a halo: the text's own 3 px stroke in the ground, painted under its fill, so the hatch shows round
 * and between the glyphs.
 * U5 cohesion f3 (SCOPE I4: the initials at the 10 px floor): an avoid block too narrow even for its one-letter rung with
 * 2 px either side is drawn unlabelled (`layoutDayScroll`), named by its `<title>`: `bare`, held to be named and to be
 * narrower than that letter (its title's first, in the lane's face) and 4 px.
 */
function knockFacts(el) {
  const c2 = document.createElement('canvas').getContext('2d')
  const resolve = (v) => {
    const s = document.createElement('span')
    s.style.color = v
    document.body.appendChild(s)
    const c = getComputedStyle(s).color
    s.remove()
    return c
  }
  const surface = resolve('var(--bg-surface)')
  const n = (e, a) => parseFloat(e.getAttribute(a))
  const r1 = (x) => Math.round(x * 10) / 10
  return [...el.querySelectorAll('svg.ds rect.kal')]
    .filter((r) => r.getClientRects().length > 0)
    .map((r) => {
      const g = r.parentElement
      const t = g.querySelector('text.k-t')
      const p = g.querySelector('rect.k-plate')
      const box = { x: n(r, 'x'), y: n(r, 'y'), w: n(r, 'width'), h: n(r, 'height') }
      if (!t) {
        const title = r.querySelector('title')?.textContent ?? ''
        const face = el.querySelector('svg.ds text.k-t')
        const fs = face ? getComputedStyle(face) : null
        c2.font = fs ? `${fs.fontWeight} ${fs.fontSize} ${fs.fontFamily}` : '600 10px Inter, sans-serif'
        const need = r1(c2.measureText([...title.normalize('NFC')][0] ?? '').width + 4)
        return { text: '', mode: 'bare', title, w: box.w, need, holds: !!title && !p && need > box.w }
      }
      const cs = getComputedStyle(t)
      const text = t.textContent
      if (p) {
        const pl = { x: n(p, 'x'), y: n(p, 'y'), w: n(p, 'width'), h: n(p, 'height') }
        c2.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const m = c2.measureText(text)
        const bb = t.getBBox()
        const base = n(t, 'y')
        const ink = base - m.actualBoundingBoxAscent >= pl.y - 0.05 && base + m.actualBoundingBoxDescent <= pl.y + pl.h + 0.05
        const adv = bb.x >= pl.x - 0.05 && bb.x + bb.width <= pl.x + pl.w + 0.05
        return {
          text,
          mode: 'plate',
          left: r1(pl.x - (box.x + 0.5)),
          right: r1(box.x + box.w - 0.5 - (pl.x + pl.w)),
          top: r1(pl.y - (box.y + 0.5)),
          bottom: r1(box.y + box.h - 0.5 - (pl.y + pl.h)),
          holds: ink && adv,
        }
      }
      const ground = r.classList.contains('ch') ? surface : getComputedStyle(g.parentElement.querySelector('rect.bgl')).fill
      const halo = t.classList.contains('halo') && /^stroke/.test(cs.paintOrder) && cs.strokeWidth === '3px' && cs.stroke === ground
      return { text, mode: halo ? 'halo' : 'none', stroke: `${cs.paintOrder} ${cs.strokeWidth} ${cs.stroke} on ${ground}` }
    })
}

/** The knock-out facts' verdict: every block on a plate with hatch showing round it, or on halos; and a summary. */
function knockVerdict(k) {
  const bad = k.filter((b) => (b.mode === 'plate' ? !(b.left >= 3 && b.right >= 3 && b.top >= 1.5 && b.bottom >= 1.5 && b.holds) : b.mode === 'bare' ? !b.holds : b.mode !== 'halo'))
  const plates = k.filter((b) => b.mode === 'plate')
  const min = (key) => (plates.length ? Math.min(...plates.map((b) => b[key])) : '–')
  const summary = `${k.length} blocks: ${plates.length} on plates (hatch ≥ ${min('left')}/${min('right')} px left/right, ≥ ${min('top')}/${min('bottom')} px above/below), ${k.filter((b) => b.mode === 'halo').length} on halos${k.some((b) => b.mode === 'bare') ? `, ${k.filter((b) => b.mode === 'bare').length} unlabelled (too narrow for a letter: ${k.filter((b) => b.mode === 'bare').map((b) => `${b.w} < ${b.need} px`).join(', ')})` : ''}${bad.length ? `; bad: ${bad.map((b) => JSON.stringify(b)).join(', ')}` : ''}`
  return { ok: k.length > 0 && bad.length === 0, summary }
}

/**
 * In the page: IAST that writes an anusvāra as ṅ (U5 cf2 #13; SCOPE: the anusvāra is always ṃ). A row or item whose
 * Latin text has ṅ before k or g while its Devanagari pair writes the anusvāra before a velar (`ंक`, `ंग`: संक्रान्ति,
 * मंगलवार) transliterates one word two ways; and `saṅkrānti` (संक्रान्ति) anywhere under `root`.
 */
function nasalFacts(root) {
  const bad = []
  for (const row of root.querySelectorAll('.vara .vi, .kv .kv-r, .limbs .limb, .calline > div')) {
    // U5 w2r #9: the Devanagari glosses are tagged sa-Deva (the selector updated with them, so the check still sees them).
    const deva = [...row.querySelectorAll('[lang="sa-Deva"], [lang="sa"], [lang="hi"]')].map((x) => x.textContent).join(' ')
    const latin = row.textContent.replace(/[\u0900-\u097F]+/g, ' ')
    const words = latin.match(/\S*ṅ[kg]\S*/g) ?? []
    if (words.length && /\u0902[\u0915-\u0918]/.test(deva)) bad.push(`${words.join(' ')} beside ${deva.replace(/\s+/g, ' ').trim()}`)
  }
  const text = root.innerText
  if (/saṅkrānti/i.test(text)) bad.push(`saṅkrānti (${(text.match(/[^\n]{0,24}saṅkrānti[^\n]{0,8}/i) ?? [''])[0]})`)
  return bad
}

/**
 * In the page (U5 w2r #6, #9; cohesion #5): under `root`, every element tagged `hi` or bare `sa`, every Devanagari text
 * run of the visible text whose nearest `lang` is not sa-Deva, and every Hindi connective word, in the visible text or a
 * tooltip (the Devanagari mode once wrote `फिर`, `07:04 से`, `रेवती में`, `सूर्योदय`). The label mode changes the script
 * of Sanskrit names and terms only. A tooltip (an SVG `<title>`, e.g. "शनि horā · 06:13–07:10") is plain text: one
 * `lang` for the whole, so its Devanagari name beside English words and times cannot be tagged apart (the check first
 * counted these; updated to the visible text, the tooltips still held to English connectives).
 */
function devaFacts(root) {
  const devaUntagged = []
  const tips = []
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!/[\u0900-\u097F]/.test(n.nodeValue)) continue
    if (n.parentElement?.closest('title')) {
      tips.push(n.nodeValue)
      continue
    }
    const l = n.parentElement?.closest('[lang]')?.getAttribute('lang')
    if (l !== 'sa-Deva') devaUntagged.push(`${n.nodeValue.trim().slice(0, 24)} (${l ?? 'none'})`)
  }
  const hindi = /स्वामी|समाप्त|सूर्योदय|हिन्दू|ज्यामितीय|दक्षिणी|उत्तरी|(^|[\s(])(तक|से|में|फिर|को|पर|नहीं|अब|आगे)(?=[\s),.]|$)/gm
  return {
    badLang: [...root.querySelectorAll('[lang="hi"], [lang="sa"]')].map((x) => `${x.getAttribute('lang')}: ${x.textContent.trim().slice(0, 30)}`),
    devaUntagged,
    hindiWords: [...(root.innerText.match(hindi) ?? []), ...tips.flatMap((t) => t.match(hindi) ?? [])].map((s) => s.trim()),
    tips: tips.length,
  }
}

/**
 * In the page: the showing Pañcāṅga view's content line (U5 QA #3: the bar's first and last text, the date heading,
 * the vāra line, the zone line and the foot against the panels' text column), its rows (U5 QA #4: limb and key–value
 * row heights, and the baselines of a row's key, value and end), and the label mode's script (U5 QA #2).
 */
function rowFacts() {
  const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
  const text = (el) => {
    const rg = document.createRange()
    rg.selectNodeContents(el)
    const rs = [...rg.getClientRects()].filter((q) => q.width > 0)
    return { l: Math.min(...rs.map((q) => q.left)), r: Math.max(...rs.map((q) => q.right)) }
  }
  const base = (el) => {
    const mk = document.createElement('span')
    mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    el.insertBefore(mk, el.firstChild)
    const y = mk.getBoundingClientRect().top
    mk.remove()
    return y
  }
  const r3 = (x) => Math.round(x * 1000) / 1000
  const column = (sel) =>
    [...root.querySelectorAll(sel)].map((p) => {
      const r = p.getBoundingClientRect()
      const cs = getComputedStyle(p)
      return [r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth)]
    })
  // Beside the Orrery the bar, the head and the companion's panels share one column, and the strips and the foot run
  // in the full-width row under the dial and the companion (`.pv-wide`): each is held to its own column's panels.
  const panels = column('.pv-body:not(.pv-wide) .panel')
  const wide = column('.pv-wide .panel')
  const items = [...root.querySelectorAll('.pv-place > *')].filter((x) => x.getClientRects().length > 0 && x.textContent.trim())
  const foot = root.querySelector('.pv-foot')
  const IAST = /[āīūṛṝḷḹṅñṭḍṇśṣṃḥĀĪŪṚṜḶṄÑṬḌṆŚṢṂḤ]/
  const values = [...root.querySelectorAll('.pv-body .kv dd, .pv-body .limbs .limb .v, .pv-flag')]
  // U5 w2r #8: the era is `Vikrama` on every screen (the calendar line wrote `VS`, this row `Vikrama saṃvat`).
  // U5 converge-2: in Devanagari mode the era rows' keys are Devanagari (`विक्रम`, as `शक` and `कलि`), tagged sa-Deva.
  const CAL = ['Amānta', 'Pūrṇimānta', 'Pakṣa', 'Ṛtu', 'Ayana', 'Vikrama', 'विक्रम', 'Saṃvatsara']
  const dcs = getComputedStyle(root.querySelector('#pv-date'))
  return {
    head: root.querySelector('.pv-head').getBoundingClientRect().height,
    // U5 QA #9: the date field reads as the place field beside it.
    dateFont: `${dcs.fontWeight} ${dcs.fontSize}/${dcs.lineHeight} ${dcs.fontVariantNumeric}`,
    edges: {
      text: [Math.min(...panels.map((p) => p[0])), Math.max(...panels.map((p) => p[1]))],
      // the Place label too: on its own row in the companion it stood 8 px left of the Day label (S15 review)
      left: [text(root.querySelector('.pv-bar .lbl')).l, text(root.querySelector('.pv-place label')).l, text(root.querySelector('.pv-head .date')).l, text(root.querySelector('.pv-head .vara .vi')).l],
      right: [text(items[items.length - 1]).r, text(root.querySelector('.pv-head .zone')).r],
      foot: foot && wide.length ? { l: text(foot).l, at: Math.min(...wide.map((p) => p[0])) } : null,
    },
    limbs: [...root.querySelectorAll('.pv-body .limbs .limb')].map((l) => {
      const top = l.getBoundingClientRect().top
      return { name: l.querySelector('.k').textContent.trim(), h: r3(l.getBoundingClientRect().height), k: r3(base(l.querySelector('.k')) - top), main: r3(base(l.querySelector('.v .main')) - top), end: r3(base(l.querySelector('.end')) - top) }
    }),
    kv: [...root.querySelectorAll('.pv-body .kv .kv-r')].map((r) => {
      const dt = r.querySelector('dt')
      const top = dt.getBoundingClientRect().top
      // U5 f2 #4: the key's and the value's boxes' tops too (Devanagari era keys stood 1.5 px off their values').
      const dd = r.querySelector('dd')
      return { name: dt.textContent.trim(), h: r3(dd.getBoundingClientRect().height), dt: r3(base(dt) - top), dd: r3(base(dd) - top), tops: r3(dd.getBoundingClientRect().top - top) }
    }),
    flag: root.querySelector('.pv-flag')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
    audits: [...root.querySelectorAll('svg.ds[data-audit]')].flatMap((s) => JSON.parse(s.getAttribute('data-audit'))),
    // The Favour lane: Abhijit's whole name to the right of its box, as Home's (cohesion review 3; DESIGN §5 Today:
    // "Abhijit as an outline, labelled to the right").
    // The day scroll's own (U5 w2r #10: the choghaḍiyā strip's favour cells are rect.fav too, now the engine gives them).
    fav: [...root.querySelectorAll('.dayscroll svg.ds rect.fav')].map((r) => {
      const t = r.parentElement.querySelector('text.k-t')
      const a = r.getBoundingClientRect()
      const b = t?.getBoundingClientRect()
      return { t: t?.textContent ?? '', in: !!b && b.left >= a.left - 0.5 && b.right <= a.right + 0.5, right: !!b && b.left >= a.right - 0.5 }
    }),
    favNote: root.querySelector('.dayscroll svg.ds .fav-note')?.textContent ?? null,
    // U5 w2r #6: the note's term carries the lang; the English words none. U5 cohesion #3: the term is the kāla grid's
    // key, `Abhijit` sa-Latn in every label mode.
    favNoteLang: root.querySelector('.dayscroll svg.ds .fav-note tspan')?.getAttribute('lang') ?? null,
    // Cohesion review 2 (the requirement updated: English mode wrote terms in ASCII, `nakshatra` beside the chrome's
    // `Nakṣatra`): a Sanskrit term is IAST in both Latin modes, tagged `sa-Latn` (DESIGN §2.2). Updated again with
    // model/names (one transliteration of a Sanskrit word in the app): a Sanskrit proper name is IAST in English too, so
    // `Caturthī`, never `Chaturthi` beside the Overview's IAST. So in English no IAST diacritic outside a `sa-Latn` run,
    // and every such run is one the IAST mode writes (`saRuns`, compared across the two modes).
    iastInEn: values
      .map((v) => {
        const c = v.cloneNode(true)
        for (const x of c.querySelectorAll('[lang="sa-Latn"]')) x.remove()
        return c.textContent.replace(/\s+/g, ' ').trim()
      })
      .filter((t) => IAST.test(t)),
    saRuns: [...new Set(values.flatMap((v) => [...v.querySelectorAll('[lang="sa-Latn"]')].map((x) => x.textContent.replace(/\s+/g, ' ').trim())))],
    // U5 cf2 #15: the head's vāra line too (the Devanagari pair, the `sa-Latn` vāra name and the place name aside).
    headIast: [...root.querySelectorAll('.pv-head .vara .vi:not(.place)')]
      .map((v) => {
        const c = v.cloneNode(true)
        for (const x of c.querySelectorAll('[lang="sa-Latn"]')) x.remove()
        return c.textContent.replace(/[\u0900-\u097F]+/g, ' ').replace(/\s+/g, ' ').trim()
      })
      .filter((t) => IAST.test(t)),
    headSa: [...root.querySelectorAll('.pv-head .vara .vi:not(.place) [lang="sa-Latn"]')].map((x) => x.textContent.trim()),
    varaValue: [...root.querySelectorAll('.pv-body .limbs .limb')].find((r) => /^Vāra$/.test(r.querySelector('.k')?.textContent.trim() ?? ''))?.querySelector('.v .main')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
    // The Vāra row's sa-Latn name and its sub-line, and the head's vāra name (U5 q1: one name for the weekday).
    varaSa: [...root.querySelectorAll('.pv-body .limbs .limb')].find((r) => /^Vāra$/.test(r.querySelector('.k')?.textContent.trim() ?? ''))?.querySelector('.v .main [lang="sa-Latn"]')?.textContent.trim() ?? null,
    varaNext: [...root.querySelectorAll('.pv-body .limbs .limb')].find((r) => /^Vāra$/.test(r.querySelector('.k')?.textContent.trim() ?? ''))?.querySelector('.v .next')?.textContent.replace(/[\s\u200b]+/g, ' ').trim() ?? null,
    headVara: root.querySelector('.pv-head .vara .vn')?.textContent.trim() ?? null,
    latinInHi: [...root.querySelectorAll('.pv-body :is([lang="hi"], [lang="sa-Deva"]), .pv-flag :is([lang="hi"], [lang="sa-Deva"])')].map((s) => s.textContent.trim()).filter((t) => /[A-Za-z]/.test(t)),
    // U5 w2r #6: each calendar value with its sa-Deva runs taken out: what is left is English words and numerals only.
    // U5 converge-2: the era rows' keys and their language (Devanagari in Devanagari mode; `Kali` had no tag).
    eraKeys: [...root.querySelectorAll('.pv-body .kv .kv-r dt')]
      .map((dt) => ({ t: dt.textContent.trim(), lang: dt.querySelector('[lang]')?.getAttribute('lang') ?? null }))
      .filter((x) => /^(Śaka|Vikrama|Kali|शक|विक्रम|कलि)$/.test(x.t)),
    calHi: [...root.querySelectorAll('.pv-body .kv .kv-r')]
      .filter((r) => CAL.includes(r.querySelector('dt').textContent.trim()))
      .map((r) => {
        const dd = r.querySelector('dd')
        const c = dd.cloneNode(true)
        for (const x of c.querySelectorAll('[lang="sa-Deva"]')) x.remove()
        return { k: r.querySelector('dt').textContent.trim(), v: dd.textContent.replace(/\s+/g, ' ').trim(), rest: c.textContent.replace(/[\s\u200b]+/g, ' ').trim(), deva: dd.querySelectorAll('[lang="sa-Deva"]').length }
      }),

  }
}

/**
 * In the page: each showing day scroll's now line against its lane texts (U5 q1: the line ran through "observed" of
 * the Wednesday note while it broke round `Yg` one lane above; DESIGN §4.7 rule 1). A piece crosses a text when it
 * passes within 2 px of the text's box sideways and overlaps it by more than 0.5 px down the lane (the boxes are the
 * em boxes, `getBBox`, which the layout's text boxes hold with 0.2–0.3 px to spare). `overNote`: the line stands over
 * the Favour lane's note, so the case is the one under test.
 */
function nowCrossFacts() {
  return [...document.querySelectorAll('.dayscroll svg.ds')]
    .filter((s) => s.getClientRects().length > 0)
    .map((s) => {
      const lines = [...s.querySelectorAll('line.now')]
      const x = lines.length ? Number(lines[0].getAttribute('x1')) : null
      const box = (t) => {
        const b = t.getBBox()
        return { t: t.textContent.trim(), x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }
      }
      const texts = [...s.querySelectorAll('text')].filter((t) => t.textContent.trim() && !t.matches('.now-t, .tick-t')).map(box)
      const noteEl = s.querySelector('text.fav-note')
      const note = noteEl ? box(noteEl) : null
      const crossed = []
      for (const l of lines) {
        const y1 = Number(l.getAttribute('y1'))
        const y2 = Number(l.getAttribute('y2'))
        for (const b of texts) if (x > b.x0 - 2 && x < b.x1 + 2 && y1 < b.y1 - 0.5 && y2 > b.y0 + 0.5) crossed.push(`"${b.t}" (${b.x0.toFixed(1)}–${b.x1.toFixed(1)} × ${b.y0.toFixed(1)}–${b.y1.toFixed(1)}) by ${y1}–${y2}`)
      }
      return { where: s.closest('aside.today') ? 'Home' : 'view', x, pieces: lines.length, note: note?.t ?? null, overNote: !!note && x !== null && x > note.x0 && x < note.x1, crossed }
    })
}

/**
 * In the page: each showing word chip (`.ltag`) of Home's Today panel and the Pañcāṅga view, with its gap to the ink
 * before it on its line (U5 q1: the Vṛddhi chip, written without a word space, touched the Devanagari gloss at 0 px).
 * The ink before it is the advance box of the last non-space text before the chip in its line (`.main`, `.next`, a
 * calendar line, a `dd`, a flag item), on the chip's line; a chip that leads its line has none (`gap` null). Given a
 * key (`row`), only the chips in the key–value row of that key (its `dd`): in Devanagari the limb's and the flag line's
 * `क्षय` and the kṣaya month's tag are one word, so a lookup by the chip's text alone can measure another chip.
 */
function chipGapFacts(row = null) {
  const roots = [...document.querySelectorAll('aside.today, .view-panchanga.pv-root')].filter((r) => r.getClientRects().length > 0)
  const out = []
  for (const root of roots) {
    for (const chip of root.querySelectorAll('.ltag')) {
      if (!chip.getClientRects().length) continue
      if (row !== null && chip.closest('.kv-r')?.querySelector('dt')?.textContent.trim() !== row) continue
      const line = chip.parentElement.closest('.main, .next, .calline > div, dd, .fl, .pv-flag') ?? chip.parentElement
      const c = chip.getBoundingClientRect()
      const w = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
      let right = null
      let before = ''
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (chip.contains(n) || !(n.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING)) break
        const k = n.data.trimEnd().length
        if (!k || !n.parentElement.getClientRects().length) continue
        const rg = document.createRange()
        rg.setStart(n, 0)
        rg.setEnd(n, k)
        const rs = [...rg.getClientRects()].filter((q) => q.width > 0 && q.bottom > c.top && q.top < c.bottom)
        if (rs.length) {
          right = Math.max(...rs.map((q) => q.right))
          before = n.data.trim().slice(-14)
        } else right = null
      }
      out.push({ where: root.matches('aside.today') ? 'Home' : 'view', chip: chip.textContent.trim(), before, gap: right === null ? null : Math.round((c.left - right) * 100) / 100 })
    }
  }
  return out
}

/**
 * In the page: Home's Today panel in its line grid (U5 q1: in Devanagari mode each `hi` name, a flex item with
 * base.css's 1.5 × 1.1 em line, made the limb's main line 21.45 px and its second 18.15, so the panel scrolled 26 px
 * at 1280 × 800 and 3 px at 1440 × 900 before sunrise): what it clips, the height of each kind of line, and each
 * Devanagari run's ink (its face's glyph box, canvas-measured on its own baseline) against the box that clips it.
 */
function todayGridFacts() {
  const el = document.querySelector('aside.today')
  const h = (e) => Math.round(e.getBoundingClientRect().height * 100) / 100
  const ctx2 = document.createElement('canvas').getContext('2d')
  const ink = []
  for (const sp of el.querySelectorAll('[lang="hi"], [lang="sa-Deva"], .deva-gloss')) {
    if (!sp.textContent.trim() || sp.closest('svg') || !sp.getClientRects().length) continue
    const cs = getComputedStyle(sp)
    ctx2.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    const m = ctx2.measureText(sp.textContent)
    const mk = document.createElement('span')
    mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    sp.appendChild(mk)
    const base = mk.getBoundingClientRect().top
    mk.remove()
    let clip = sp.parentElement
    while (clip !== el && getComputedStyle(clip).overflowX === 'visible' && getComputedStyle(clip).overflowY === 'visible') clip = clip.parentElement
    const cb = clip.getBoundingClientRect()
    ink.push({ t: sp.textContent.trim().slice(0, 16), clip: clip === el ? 'panel' : `.${[...clip.classList].join('.')}`, top: Math.round((base - m.actualBoundingBoxAscent - cb.top) * 100) / 100, bottom: Math.round((cb.bottom - base - m.actualBoundingBoxDescent) * 100) / 100 })
  }
  return {
    clipped: el.scrollHeight - el.clientHeight,
    beforeSr: el.classList.contains('before-sr'),
    hday: el.querySelector('.hday')?.textContent ?? null,
    deva: el.querySelectorAll('.limbs [lang="sa-Deva"]').length,
    main: [...el.querySelectorAll('.limb .v .main')].map(h),
    next: [...el.querySelectorAll('.limb .v .next')].map(h),
    limbs: [...el.querySelectorAll('.limbs .limb')].map(h),
    cal: [...el.querySelectorAll('.calline > div')].map(h),
    chog: [...el.querySelectorAll('.chog-h')].map(h),
    vara: [...el.querySelectorAll('.today-h .vara')].map(h),
    ink,
  }
}

/**
 * In the page: each limb row of the showing root `sel` (the view's `.pv-root`, Home's `aside.today`), its main line's
 * ink against its value cell and the end column's ink (U5 Separators; detail-QA round 1: the Nakṣatra's `· lord Sa`
 * could not wrap, and at 1280 Uttarabhādrapadā's line ran under `16:10 +1d`). Ink is the text nodes' glyph boxes
 * (ranges), never an element's box: `.main` is a block as wide as its cell, its overflow visible. `endL` is the
 * leftmost ink of the end column's lines; `lines`, how many line boxes the main line takes.
 */
function limbFitFacts(sel) {
  const root = [...document.querySelectorAll(sel)].find((r) => r.getClientRects().length > 0)
  if (!root) return null
  const ink = (el) => {
    const out = []
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.data.replace(/[\s\u200b]/g, '') || !n.parentElement.getClientRects().length) continue
      const rg = document.createRange()
      rg.selectNodeContents(n)
      for (const q of rg.getClientRects()) if (q.width > 0) out.push(q)
    }
    return out
  }
  const r2 = (x) => Math.round(x * 100) / 100
  return [...root.querySelectorAll('.limbs .limb')]
    .filter((l) => l.getClientRects().length > 0)
    .map((l) => {
      const main = l.querySelector('.v .main')
      const end = l.querySelector('.end')
      const m = main ? ink(main) : []
      const e = end ? ink(end) : []
      return {
        k: l.querySelector('.k')?.textContent.trim() ?? '',
        main: main?.textContent.replace(/[\s\u200b]+/g, ' ').trim() ?? '',
        inkR: m.length ? r2(Math.max(...m.map((q) => q.right))) : null,
        cellR: r2(l.querySelector('.v')?.getBoundingClientRect().right ?? NaN),
        endL: e.length ? r2(Math.min(...e.map((q) => q.left))) : null,
        lines: main ? Math.round(main.getBoundingClientRect().height / 18) : 0,
      }
    })
}

export async function run(ctx) {
  const { page } = ctx
  const facts = () => page.evaluate(viewFacts)
  const top = () => page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
  const bottom = async () => {
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await page.waitForTimeout(200)
  }
  /**
   * Press `key` with the focus on the view bar's "Pañcāṅga" tab, where clicking the tab leaves it: the tab list owns
   * only its arrow keys, so the view's `,` `.` `n` must work there (the most common path).
   */
  const press = async (key) => {
    await ctx.tab('Pañcāṅga').focus()
    const on = await page.evaluate(() => document.activeElement?.getAttribute('role'))
    if (on !== 'tab') ctx.fail(`the "Pañcāṅga" view tab did not take the focus before "${key}" (${on})`)
    await page.keyboard.press(key)
  }
  const settle = async () => {
    await page.waitForFunction(() => {
      const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
      return !!root && !root.querySelector('[aria-busy="true"]') && !!root.querySelector('.pv-body')
    }, undefined, { timeout: 15_000 })
    await page.waitForTimeout(200)
  }

  /**
   * Wait out the toasts (U5 QA2 #18): an earlier step's ("Deleted …", "… its daśās ended …") would cover the view's
   * foot in a shot. They have no close button and pause under the pointer, so park the pointer first.
   */
  const quiet = async () => {
    await page.mouse.move(2, 2)
    await page.waitForFunction(() => document.querySelectorAll('.toasts .toast').length === 0, undefined, { timeout: 15_000 })
  }

  await fromChartTab(ctx, 'Pañcāṅga')
  await quiet()
  await viewTabStep(ctx, 'Pañcāṅga', 'panchanga', async () => {
    await settle()
    const f = await facts()
    ctx.check(/^\d{4}-\d\d-\d\d$/.test(f.date ?? ''), `the date field holds a civil date (${f.date})`)
    ctx.check(!f.raw, 'no raw enum, "undefined" or "NaN" in the view')
    ctx.check(f.limbs.join(' ') === 'Tithi Vāra Nakṣatra Yoga Karaṇa', `the five limbs (${f.limbs.join(', ')})`)
    // U5 q1 #4 (SCOPE ruling 14): the dawn window is Brāhma muhūrta (long ā: of Brahmā), a sa-Latn term.
    const bm = await page.evaluate(() => {
      const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
      return [...(root?.querySelectorAll('dl.periods dt') ?? [])].map((dt) => ({ t: dt.textContent.trim(), lang: dt.querySelector('[lang]')?.getAttribute('lang') ?? null })).filter((x) => /muh[uū]rta$/i.test(x.t))
    })
    ctx.check(
      bm.some((x) => x.t === 'Brāhma muhūrta' && x.lang === 'sa-Latn') && !bm.some((x) => /^Brahma\b/.test(x.t)),
      `the dawn window's key reads "Brāhma muhūrta" in sa-Latn (${bm.map((x) => `"${x.t}" ${x.lang}`).join(', ') || 'no row'})`,
    )
    ctx.check(f.kalas === 4, `the kāla grid: Rāhu kāla, Yamagaṇḍa, Gulika kāla, Abhijit (${f.kalas})`)
    ctx.check(f.lanes === 8, `day scroll lanes: Day, Tithi, Nakṣatra, Yoga, Karaṇa, Horā, Avoid, Favour (${f.lanes} lane names)`)
    ctx.check(f.strips === 2, `the choghaḍiyā and horā strips (${f.strips})`)
    // U5 w2r #10: the engine's quality (panchanga §15.5) drawn as each cell's tone, never by colour alone: Amṛta,
    // Śubha, Lābha outlined (favour); Cala plain (neutral); Roga, Kāla, Udvega hatched (avoid); each title says it.
    const want = (name) => {
      const n = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      return /^(amr|sub|shu|lab)/.test(n) ? 'favour' : /^(cal|cha)/.test(n) ? 'neutral' : /^(rog|kal|kaa|udv)/.test(n) ? 'avoid' : `? ${name}`
    }
    const badTone = f.chog.filter((c) => c.tone !== want(c.title.split(' · ')[0]) || !c.title.endsWith(` · ${c.tone}`))
    ctx.check(
      f.chog.length === 16 && badTone.length === 0 && /hatched avoid, outlined favour/.test(f.chogLabel),
      `the choghaḍiyā strip draws the engine's quality: ${f.chog.length} cells (${f.chog.map((c) => `${c.title.split(' · ')[0]} ${c.tone}`).join(', ')}; ${badTone.map((c) => c.title).join('; ') || 'each tone its name\'s'})`,
    )
    ctx.check(f.svgs === 3 && f.audits.length === 0, `day scroll and strips: layout audit clean (${f.audits.join('; ') || 'clean'})`)
    ctx.check(/·/.test(f.vara ?? '') && /sunrise/.test(f.vara ?? ''), `the vāra line: ${f.vara}`)
    ctx.check(f.today === 'true', `"Today" is pressed while the day follows the clock (${f.today})`)
  })

  await ctx.step('Pañcāṅga: day keys, keep-alive across tabs, stale-while-revalidate', async () => {
    await top()
    const d0 = (await facts()).date
    await press('Period')
    // While the next day computes the last one stays: the body never leaves the DOM.
    const during = await facts()
    ctx.check(during.body, 'while the next day computes, the last day stays (no blank view)')
    await settle()
    const d1 = await facts()
    ctx.check(d1.date === addDays(d0, 1), `"." steps a day (${d0} → ${d1.date})`)
    ctx.check(d1.today === 'false', `off today, "Today" is no longer pressed (${d1.today})`)
    ctx.check(!d1.stale, 'the view settles un-dimmed once the day has come')
    ctx.check(d1.audits.length === 0, `next day: layout audit clean (${d1.audits.join('; ') || 'clean'})`)
    await ctx.openTab('Overview')
    await ctx.openTab('Pañcāṅga')
    await settle()
    const back = await facts()
    ctx.check(back.date === d1.date, `the date survives a tab switch (${back.date})`)
    await press('Shift+Period')
    await settle()
    const w = await facts()
    ctx.check(w.date === addDays(d1.date, 7), `⇧"." steps a week (${d1.date} → ${w.date})`)
    await press('Comma')
    await settle()
    ctx.check((await facts()).date === addDays(d1.date, 6), '"," steps back a day')
    await press('KeyN')
    await settle()
    const t = await facts()
    ctx.check(t.date === d0 && t.today === 'true', `"n" returns to today, and "Today" is pressed while the day follows the clock (${t.date}; pressed ${t.today})`)
    ctx.check(!t.raw, 'no raw enum, "undefined" or "NaN" after stepping')
    await ctx.verifyIast('panchanga')
  })

  await ctx.step('Pañcāṅga: kṣaya day, titles, key column, place focus, polar day', async () => {
    await top()
    const dateIn = ctx.panel().locator('#pv-date')
    const setDate = async (d) => {
      await dateIn.fill(d)
      await dateIn.press('Enter')
      await settle()
    }
    // the limb list names the elements at the view's instant, the clock's time of day on that date: fixed at 12:00 IST,
    // inside both kṣaya elements (Dvādaśī 06:32 to 04:57 +1d, Revatī 06:50 to 05:55 +1d); a run at 05:17 IST saw
    // Trayodaśī, and one chip (S15 Year e2e r6)
    await page.evaluate((ms) => {
      window.__e2eDateNow ??= Date.now
      Date.now = () => ms
      document.dispatchEvent(new Event('visibilitychange'))
    }, Date.parse('2026-11-21T06:30:00Z'))
    let k
    try {
      await setDate('2026-11-21')
      k = await page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
        const flag = root.querySelector('.pv-flag')
        const rel = (el) => el.getBoundingClientRect().left - el.closest('.panel').getBoundingClientRect().left
        return {
          flag: flag ? flag.innerText.replace(/\s+/g, ' ').trim() : null,
          chips: [...root.querySelectorAll('.limbs .ltag')].map((t) => t.textContent.trim()),
          heads: [...root.querySelectorAll('.panel-h h3')].map((h) => {
            const cs = getComputedStyle(h)
            return { t: h.textContent.replace(/\s+/g, ' ').trim(), px: cs.fontSize, lh: cs.lineHeight, w: cs.fontWeight }
          }),
          kv: [...root.querySelectorAll('.kv .kv-r')].map((r) => {
            const dt = r.querySelector('dt')
            const dd = r.querySelector('dd')
            return { k: dt.textContent.trim(), gap: dd.getBoundingClientRect().left - dt.getBoundingClientRect().right, over: dt.scrollWidth - dt.clientWidth, x: rel(dd) }
          }),
          limbX: [...root.querySelectorAll('.limbs .limb .v')].map(rel),
          warn: root.querySelector('.pv-warn')?.innerText ?? null,
          // The Karaṇa row of the limb list and the Karaṇa lane of the day scroll (its chips and its segment titles).
          karanaRow: (() => {
            const row = [...root.querySelectorAll('.limbs .limb')].find((l) => l.querySelector('.k')?.textContent.trim() === 'Karaṇa')
            return row ? { chips: [...row.querySelectorAll('.ltag')].map((t) => t.textContent.trim()), text: row.textContent.replace(/\s+/g, ' ').trim() } : null
          })(),
          karanaLane: (() => {
            const g = [...root.querySelectorAll('.dayscroll svg.ds g')].find((x) => x.querySelector(':scope > text.lane-n')?.textContent.trim() === 'Karaṇa')
            return g ? { segs: g.querySelectorAll('rect.seg').length, tags: [...g.querySelectorAll('text.tag-t')].map((t) => t.textContent.trim()), titles: [...g.querySelectorAll('title')].map((t) => t.textContent) } : null
          })(),
        }
      })
      ctx.check(!!k.flag && /K(ṣ|sh)aya/.test(k.flag) && /tithi/.test(k.flag) && /nak(ṣ|sh)atra/.test(k.flag), `2026-11-21 Chennai: the day flag line names the kṣaya tithi and nakṣatra (${k.flag})`)
      ctx.check(k.chips.filter((c) => /K(ṣ|sh)aya/.test(c)).length >= 2, `the limbs carry their Kṣaya chips (${k.chips.join(', ')})`)
      // U5 q1: every chip after a word stands ≥ 3 px from its ink (a word space alone is 2.75 px on the 11 px second line,
      // where the next tithi's and nakṣatra's Kṣaya chips stand); the flag line's chips lead their items.
      {
        const c = await page.evaluate(chipGapFacts)
        const near = c.filter((q) => q.gap !== null && q.gap < 3)
        ctx.check(c.filter((q) => q.gap !== null).length >= 2 && near.length === 0, `2026-11-21 Chennai: every word chip stands ≥ 3 px from the ink before it (${c.map((q) => `"${q.before}" → ${q.chip} ${q.gap === null ? 'leads' : `${q.gap} px`}`).join('; ')})`)
      }
    } finally {
      await page.evaluate(() => {
        if (window.__e2eDateNow) Date.now = window.__e2eDateNow
        document.dispatchEvent(new Event('visibilitychange'))
      })
    }
    ctx.check(k.heads.length >= 6 && k.heads.every((h) => h.px === '15px' && h.lh === '20px' && h.w === '500'), `panel titles are 500 15/20 (${k.heads.map((h) => `${h.t} ${h.w} ${h.px}/${h.lh}`).join('; ')})`)
    const badGap = k.kv.filter((r) => Math.abs(r.gap) > 0.5 || r.over > 0)
    ctx.check(k.kv.length >= 15 && badGap.length === 0, `${k.kv.length} key–value rows: dt meets dd (rule unbroken) and no key overflows (${badGap.map((r) => `${r.k} gap ${r.gap.toFixed(1)} over ${r.over}`).join(', ') || 'all clean'})`)
    const xs = [...k.limbX, ...k.kv.map((r) => r.x)]
    ctx.check(xs.length > 0 && Math.max(...xs) - Math.min(...xs) < 1, `limb values and key–value values start at one x in their panels (${Math.min(...xs).toFixed(1)}–${Math.max(...xs).toFixed(1)} px)`)
    ctx.check(k.warn === null, `an ordinary day shows no warning callout (${k.warn ?? 'none'})`)
    // panchanga §15.13 (decision 5): a karaṇa is never kṣaya, whatever its record carries; Bhadrā is its only chip.
    const KSHAYA = /K(ṣ|sh)aya|क्षय/
    ctx.check(!!k.karanaRow && !KSHAYA.test(k.karanaRow.text) && k.karanaRow.chips.every((c) => /^(Bhadrā|Bhadra|भद्रा)$/.test(c)), `the Karaṇa limb carries no Kṣaya (${k.karanaRow?.text ?? 'missing'})`)
    ctx.check(
      !!k.karanaLane && k.karanaLane.segs > 0 && !k.karanaLane.tags.some((t) => KSHAYA.test(t)) && !k.karanaLane.titles.some((t) => KSHAYA.test(t)),
      `the Karaṇa lane: ${k.karanaLane?.segs ?? 0} segments, chips [${k.karanaLane?.tags.join(', ') ?? ''}], no Kṣaya in a chip or a title`,
    )
    await quiet()
    await ctx.shot('panchanga-kshaya')

    // U5 f4: a span wholly on the next date and a span across midnight read differently: each end carries its own day
    // offset. Chennai 2026-12-09 (the engine: Varjyam 2026-12-10 05:59:58 → 07:47:49 IST; Niśītha 2026-12-09 23:35:50 →
    // 2026-12-10 00:26:51 IST) wrote both as `a – b +1d`, so the Varjyam read as a 26-hour span from 05:59 today.
    await setDate('2026-12-09')
    {
      const rows = await page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
        const dd = (k) => [...root.querySelectorAll('.kv.periods .kv-r')].find((r) => r.querySelector('dt')?.textContent.trim() === k)?.querySelector('dd')
        const spans = (k) => [...(dd(k)?.querySelectorAll('.atspan') ?? [])].map((x) => x.textContent.replace(/[\s\u200b]+/g, ' ').trim())
        return { varjyam: spans('Varjyam'), nishita: spans('Niśītha') }
      })
      ctx.check(
        rows.varjyam.includes('05:59 +1d – 07:47 +1d') && rows.nishita.join() === '23:35 – 00:26 +1d',
        `2026-12-09 Chennai: a span on the next date carries +1d on each end, one across midnight on its end alone (Varjyam ${rows.varjyam.join(', ')}; Niśītha ${rows.nishita.join(', ')})`,
      )
      await quiet()
      await ctx.shot('panchanga-spans-next-date', ctx.panel().locator('.pv-grid .panel').filter({ has: page.locator('.kv.periods') }))
    }

    // The kṣaya month on the calendar lines (IN-orrery §13.5; review 3 of the Year: no step rendered it): Chennai
    // 1983-01-29, inside the 1982 amānta year's kṣaya lunation, Pauṣa (Māgha omitted; IR-PA3 §4.3). Its Amānta row
    // carries the tag with its title, a word space from the name and on one line, in IAST and Devanagari, at 1440 and
    // 1280. The tag is the one term `kṣaya`, never `kṣaya follows`, its title naming the dropped month (ruling C35;
    // U5.md, Flags are words). The clock is fixed at 12:00 IST on that date, so the limb list beside the row is one
    // day's at every run (the view's instant is the clock's time of day on the chosen date; a run at 05:10 IST and one
    // at 02:18 IST listed other limbs), and the gap is the Amānta row's own tag's: in Devanagari the limbs' and the flag
    // line's `क्षय` chips are the same word (review 2: the first such chip in the view was measured, one that leads its
    // flag line, so the gap read null).
    {
      const KS_TITLE = 'Two saṃkrāntis fall in this lunar month, so it is the kṣaya māsa; the name Māgha is dropped from the year (almanacs differ in which name they drop).'
      const modeWas = await labelMode(ctx)
      await page.evaluate((ms) => {
        window.__e2eDateNow ??= Date.now
        Date.now = () => ms
        document.dispatchEvent(new Event('visibilitychange'))
      }, Date.parse('1983-01-29T06:30:00Z'))
      try {
        for (const [m, name, term, lang] of [
          ['IAST', 'Pauṣa', 'kṣaya', 'sa-Latn'],
          ['देवनागरी', 'पौष', 'क्षय', 'sa-Deva'],
        ]) {
          await setLabelMode(ctx, m)
          await ctx.openTab('Pañcāṅga')
          await setDate('1983-01-29')
          for (const [w, h] of [
            [1440, 900],
            [1280, 800],
          ]) {
            await setWindow(ctx, w, h)
            await top()
            await quiet()
            const f = await page.evaluate(() => {
              const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
              const dd = [...root.querySelectorAll('.kv .kv-r')].find((r) => r.querySelector('dt')?.textContent.trim() === 'Amānta')?.querySelector('dd') ?? null
              return {
                row: dd ? dd.textContent.replace(/\s+/g, ' ').trim() : null,
                over: dd ? dd.scrollWidth - dd.clientWidth : null,
                tags: [...(dd?.querySelectorAll('.ltag') ?? [])].map((t) => {
                  const term = t.querySelector('[lang]')
                  // the term is the tag's whole text: no word outside its language span
                  const whole = !!term && term.textContent.trim() === t.textContent.replace(/\s+/g, ' ').trim()
                  return { text: t.textContent.replace(/\s+/g, ' ').trim(), title: t.getAttribute('title'), lang: term?.getAttribute('lang') ?? null, lines: t.getClientRects().length, whole }
                }),
              }
            })
            const chips = (await page.evaluate(chipGapFacts, 'Amānta')).filter((q) => q.where === 'view')
            const gap = chips.length === 1 && chips[0].chip === term ? chips[0].gap : null
            const t0 = f.tags[0]
            ctx.check(
              !!f.row?.startsWith(name) && f.tags.length === 1 && t0.text === term && t0.whole && t0.title === KS_TITLE && t0.lang === lang && t0.lines === 1 && gap !== null && gap >= 3 && f.over !== null && f.over <= 0,
              `Chennai 1983-01-29 12:00 IST, ${m}, ${w}: the Amānta row “${f.row}” tags its kṣaya month with the one term ${term} (${f.tags.map((t) => `“${t.text}” ${t.lang}, the term ${t.whole ? 'its whole text' : 'not its whole text'}, ${t.lines} line, titled “${t.title}”`).join('; ') || 'no tag'}), ${gap} px from the name (the row's ${chips.length} chip(s): ${chips.map((q) => `“${q.before}” → ${q.chip} ${q.gap === null ? 'leads its line' : `${q.gap} px`}`).join('; ') || 'none'}), ${f.over} px over its cell`,
            )
            await ctx.shot(`panchanga-kshaya-month-${lang === 'sa-Latn' ? 'iast' : 'deva'}-${w}`, ctx.panel().locator('.pv-grid .panel').filter({ has: page.locator('.kv .kv-r dt', { hasText: /^Amānta$/ }) }))
          }
        }
      } finally {
        await page.evaluate(() => {
          if (window.__e2eDateNow) Date.now = window.__e2eDateNow
          document.dispatchEvent(new Event('visibilitychange'))
        })
      }
      await setLabelMode(ctx, modeWas)
      await ctx.openTab('Pañcāṅga')
      await setWindow(ctx, W0.w, W0.h)
      await settle()
    }

    // A keyboard pick keeps the focus in the field (the field is not remounted by its own pick), admin1 kept.
    const input = ctx.panel().locator('.pv-place input[role="combobox"]')
    await input.click()
    await input.fill('Tromsø')
    await ctx.panel().locator('.pv-place [role="option"]').first().waitFor({ timeout: 10_000 })
    await page.keyboard.press('Enter')
    await settle()
    const fo = await page.evaluate(() => {
      const a = document.activeElement
      return { role: a?.getAttribute('role') ?? null, inPlace: !!a?.closest('.pv-place'), value: a?.value ?? null }
    })
    ctx.check(fo.role === 'combobox' && fo.inPlace && /^Tromsø, \S/.test(fo.value ?? ''), `after a keyboard pick the place field keeps the focus ("${fo.value}")`)
    await setDate('2026-12-20')
    const polar = await page.evaluate(() => {
      const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
      return {
        warn: root.querySelector('.pv-warn')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
        role: root.querySelector('.pv-warn')?.getAttribute('role') ?? null,
        scroll: !!root.querySelector('.pv-scroll'),
        kalas: !!root.querySelector('.kalams'),
        moon: [...root.querySelectorAll('.kv dt')].some((d) => d.textContent.trim() === 'Moon sign'),
        // U5 QA #27: one muted row in place of three "none" rows.
        sun: [...root.querySelectorAll('.kv .kv-r')].map((r) => [r.querySelector('dt').textContent.trim(), r.querySelector('dd').textContent.replace(/\s+/g, ' ').trim()]).filter(([k]) => /^(Sun|Sunrise|Sunset|Next sunrise)$/.test(k)),
        vara: root.querySelector('.pv-head .vara')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
        raw: /\bundefined\b|\bNaN\b|\[object/.test(root.innerText),
      }
    })
    // U5 f1 item 1 (W4): the note is the engine's SUNRISE_POLAR message (panchanga §15.0.2), never the renderer's fixed
    // copy ("The Sun neither rises nor sets …"), which was false on a partly polar day and hid a §15.0.5 date's reason.
    ctx.check(/^No sunrise at this place for 2026-12-20: the vāra, Rāhu kāla, .* are not computed\.$/.test(polar.warn ?? '') && !/neither rises nor sets/.test(polar.warn ?? '') && polar.role === 'status', `Tromsø 2026-12-20: the polar warning is the engine's note, inline (${polar.warn})`)
    // The row says what the record says: no sunrise of the date's own (whether the Sun stays up or down is not in it).
    ctx.check(polar.sun.length === 1 && polar.sun[0][0] === 'Sunrise' && polar.sun[0][1] === 'none for this date', `no sunrise: one "Sunrise" row in place of sunrise, sunset and next sunrise (${polar.sun.map((r) => r.join(': ')).join('; ')})`)
    ctx.check(!polar.scroll && !polar.kalas && polar.moon && !polar.raw, `no sunrise: the day scroll and kāla grid are absent, the Moon sign stays (scroll ${polar.scroll}, kālas ${polar.kalas}, Moon sign ${polar.moon}, raw ${polar.raw}; ${polar.vara})`)
    await quiet()
    await ctx.shot('panchanga-polar')

    // U5 f1 item 2: a partly polar day, Tromsø 2025-11-22 (the last sunrise before the polar night; panchanga §15.0.2:
    // the record keeps its vāra, kālas, Abhijit, 8 day choghaḍiyā and 12 day horās, and computes no night half). The
    // view draws what the record computes and says so from its counts: no empty scroll panel, no moon row keying no
    // cells, the Horā strip's twelve, Niśītha "not computed" (never "none this day"), the engine's note inline.
    await setDate('2025-11-22')
    const partFacts = () =>
      page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
        const panel = (t) => [...root.querySelectorAll('section.panel')].find((s) => s.querySelector('.panel-h h3 [lang="sa-Latn"]')?.textContent.trim() === t) ?? null
        const strip = (sec) => {
          const svg = sec?.querySelector('.chog-s svg.ds') ?? null
          return svg ? { rows: [...svg.querySelectorAll('g.chog-i title')].map((t) => t.textContent), cells: svg.querySelectorAll('rect.kal, rect.fav, rect.seg').length, label: svg.getAttribute('aria-label'), audit: JSON.parse(svg.getAttribute('data-audit') ?? '[]') } : null
        }
        const chog = panel('Choghaḍiyā')
        const hora = panel('Horā')
        const kv = Object.fromEntries([...root.querySelectorAll('.kv .kv-r')].map((r) => [r.querySelector('dt').textContent.trim(), r.querySelector('dd').textContent.replace(/\s+/g, ' ').trim()]))
        return {
          warn: root.querySelector('.pv-warn')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
          // every data run of the callout on one line (U5 f1 item 3)
          runs: [...root.querySelectorAll('.pv-warn .nowrap')].map((n) => ({ t: n.textContent, lines: n.getClientRects().length })),
          scroll: !!root.querySelector('.pv-scroll'),
          emptyScroll: [...root.querySelectorAll('.dayscroll')].filter((d) => !d.querySelector('svg')).length,
          vara: root.querySelector('.pv-head .vara')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
          kalas: [...root.querySelectorAll('.kalams .kal')].map((k) => k.innerText.replace(/\s+/g, ' ').trim()),
          chogNote: chog?.querySelector('.panel-h .h-note')?.textContent.trim() ?? null,
          chog: strip(chog),
          horaNote: hora?.querySelector('.panel-h .h-note')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
          hora: strip(hora),
          nishita: kv['Niśītha'] ?? null,
          next: kv['Next sunrise'] ?? null,
          sunset: kv['Sunset'] ?? null,
          dayNight: kv['Day · night']?.replace(/\u200b/g, '') ?? null,
          // U5 f2 item 1: every limb's end column, as [time line, word under it]
          ends: [...root.querySelectorAll('.limbs .limb')].map((l) => {
            const e = l.querySelector('.end')
            const word = e?.querySelector(':scope > span:not(.end-none)')?.textContent.trim() ?? ''
            return { k: l.querySelector('.k')?.textContent.trim() ?? '', all: e?.textContent.replace(/\s+/g, ' ').trim() ?? '', word }
          }),
          // U5 f2 item 3: the foot's sunrise item names where the setting lives, in the one › path grammar
          footTitle: root.querySelector('.pv-foot > span')?.getAttribute('title') ?? null,
          raw: /\bundefined\b|\bNaN\b|\[object/.test(root.innerText),
          over: root.scrollWidth - root.clientWidth,
        }
      })
    const part = await partFacts()
    ctx.check(/^No next sunrise at this place for 2025-11-22: the night muhūrtas, .* are not computed\.$/.test(part.warn ?? '') && !/the vāra|Rāhu kāla|Abhijit|the day horās/.test(part.warn ?? ''), `Tromsø 2025-11-22: the engine's note names only the night's items (${part.warn})`)
    ctx.check(!part.scroll && part.emptyScroll === 0, `no next sunrise: no day-scroll panel, and no empty scroll (panel ${part.scroll}, empty ${part.emptyScroll})`)
    ctx.check(/^Śanivāra/.test(part.vara ?? '') && /sunrise \d\d:\d\d/.test(part.vara ?? ''), `the vāra and the sunrise stay (${part.vara})`)
    ctx.check(part.kalas.length === 4 && part.kalas.every((k) => /\d\d:\d\d/.test(k)), `the kāla grid: four spans (${part.kalas.join('; ')})`)
    ctx.check(part.chogNote === 'eight of the day' && !!part.chog && part.chog.rows.join(',') === 'Day' && part.chog.cells === 8 && /^Choghaḍiyā: eight day periods/.test(part.chog.label ?? '') && part.chog.audit.length === 0, `the choghaḍiyā: "${part.chogNote}", rows [${part.chog?.rows.join(', ')}], ${part.chog?.cells} cells, "${part.chog?.label}"`)
    ctx.check(/^twelve of the day; the first is the vāra lord’s$/.test(part.horaNote ?? '') && !!part.hora && part.hora.rows.join(',') === 'Day' && part.hora.cells === 12 && part.hora.audit.length === 0, `the horā strip: "${part.horaNote}", rows [${part.hora?.rows.join(', ')}], ${part.hora?.cells} cells`)
    ctx.check(part.nishita === 'not computed' && part.next === 'none', `Niśītha "${part.nishita}" (not computed: it needs the night); Next sunrise "${part.next}"`)
    // U5 f2 item 1: the Vāra limb's end says why it has no time, in the Sun panel's words (`Next sunrise none`), with no
    // `ends` under it; no limb's end column is a bare glyph (it held a lone "–").
    {
      const vara = part.ends.find((e) => e.k === 'Vāra')
      const bare = part.ends.filter((e) => !/\d|[a-z]{2}/.test(e.all))
      ctx.check(!!vara && vara.all === 'no next sunrise' && vara.word === '' && bare.length === 0, `Tromsø 2025-11-22: the Vāra end reads "${vara?.all}" (word "${vara?.word}"); every end column holds a time or words (${part.ends.map((e) => `${e.k} "${e.all}"`).join('; ')})`)
    }
    // U5 f2 item 2: the record's sunrise and sunset stand, so the day length is drawn (sunset − sunrise, truncated to the
    // minute) and the night half says it is not computed; the row is never dropped whole.
    ctx.check(/^\d\d:\d\d$/.test(part.sunset ?? '') && /^(\d+h )?\d+m\s*·\s*not computed$/.test(part.dayNight ?? ''), `Tromsø 2025-11-22: Sunset "${part.sunset}", Day · night "${part.dayNight}"`)
    // U5 f2 item 3: never the retired `Settings: <option>` form
    ctx.check(/^Sunrise definition: Hindu \(disc centre, no refraction\)\. Settings › .+ › Sunrise definition\.$/.test(part.footTitle ?? '') && !/Settings:/.test(part.footTitle ?? ''), `the foot's sunrise title names the setting and where it lives ("${part.footTitle}")`)
    ctx.check(part.runs.some((r) => r.t === '2025-11-22') && part.runs.every((r) => r.lines === 1), `the note's data runs keep one line (${part.runs.map((r) => `"${r.t}" ${r.lines}`).join(', ')})`)
    ctx.check(!part.raw && part.over <= 0, `no raw value, no sideways overflow (${part.over} px)`)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(400)
        await top()
        const f = await partFacts()
        ctx.check(f.over <= 0 && f.runs.every((r) => r.lines === 1) && (f.chog?.audit.length ?? 1) === 0 && (f.hora?.audit.length ?? 1) === 0, `Tromsø 2025-11-22 ${w}×${h} ${theme}: strips clean, runs whole, no overflow`)
        await quiet()
        await ctx.shot(`panchanga-partial-polar-${w}-${theme.replace('parchment-', '')}`)
        await bottom()
        await ctx.shot(`panchanga-partial-polar-${w}-${theme.replace('parchment-', '')}-bottom`)
        await top()
      }
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, W0.w, W0.h)
    await ctx.panel().locator('.pv-place .linkbtn', { hasText: /^Use / }).click()
    await settle()
    const back = await page.evaluate(() => {
      const a = document.activeElement
      return { inPlace: !!a?.closest('.pv-place'), text: a?.textContent?.trim() ?? '', value: document.querySelector('.view-panchanga .pv-place input')?.value ?? '' }
    })
    ctx.check(back.inPlace && /^(Set as home|Home place)$/.test(back.text), `the reset hands the focus to the home-place slot ("${back.text}"; field "${back.value}")`)
    await press('KeyN')
    await settle()
  })

  await ctx.step('Pañcāṅga: the vāra line keeps its whole value; the Saṃvatsara row in every label mode', async () => {
    await top()
    const dateIn = ctx.panel().locator('#pv-date')
    const input = ctx.panel().locator('.pv-place input[role="combobox"]')
    await input.click()
    await input.fill('Thiruvananthapuram')
    await ctx.panel().locator('.pv-place [role="option"]').first().waitFor({ timeout: 10_000 })
    await page.keyboard.press('Enter')
    await settle()
    /**
     * The header's day column held at `w` px (the Today column's content box is 364 px; null restores it), then the
     * vāra line: its rung, its text, its overflow, and every item's own text box (the separator aside) against the
     * line's box. The line's box clips (overflow: hidden), so an item outside it would be cut without an overflow.
     */
    const varaAt = (w) =>
      page.evaluate(async (nw) => {
        const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
        root.querySelector('.pv-head .pv-day').style.cssText = nw ? `flex: none; width: ${nw}px` : ''
        const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        await frames()
        await new Promise((r) => setTimeout(r, 120))
        await frames()
        const el = root.querySelector('.pv-head .vara')
        const box = el.getBoundingClientRect()
        const items = [...el.querySelectorAll('.vi')].map((it) => {
          const rg = document.createRange()
          rg.selectNodeContents(it)
          const sep = it.querySelector(':scope > .vsep')
          if (sep) rg.setStartAfter(sep)
          const rs = [...rg.getClientRects()].filter((r) => r.width > 0)
          const l = Math.min(...rs.map((r) => r.left))
          const rr = Math.max(...rs.map((r) => r.right))
          const b = Math.max(...rs.map((r) => r.bottom))
          return { t: it.textContent.replace(/\s+/g, ' ').trim(), out: l < box.left - 0.5 || rr > box.right + 0.5 || b > box.bottom + 0.5 }
        })
        return {
          w: Math.round(box.width),
          rung: el.getAttribute('data-rung'),
          text: el.textContent.replace(/\s+/g, ' ').trim(),
          over: el.scrollWidth - el.clientWidth,
          // Lines: an item starts one when it begins left of where the item before it ended (the vāra item's 20 px
          // Devanagari line box sits a pixel or two above the others on the shared baseline, so tops do not count).
          lines: [...el.querySelectorAll('.vi')].reduce((n, it, k, all) => n + (k > 0 && it.getBoundingClientRect().left < all[k - 1].getBoundingClientRect().right - 1 ? 1 : 0), 1),
          out: items.filter((i) => i.out).map((i) => i.t),
        }
      }, w)
    const WORDS = /Hindu geometric|disc centre, refracted|upper limb, refracted/
    for (const [date, day] of [
      ['2026-12-08', 'Tuesday'],
      ['2026-12-10', 'Thursday'],
    ]) {
      await dateIn.fill(date)
      await dateIn.press('Enter')
      await settle()
      const n = await varaAt(364)
      ctx.check(
        n.w === 364 && n.over <= 0 && n.out.length === 0 && /Thiruvananthapuram/.test(n.text) && /sunrise \d{1,2}:\d\d/.test(n.text),
        `${date} (${day}) at Thiruvananthapuram, 364 px: the whole vāra line, rung ${n.rung}, ${n.lines} line(s), overflow ${n.over} px${n.out.length ? `, cut: ${n.out.join(' | ')}` : ''} ("${n.text}")`,
      )
      // U5 cf2 #13: Tuesday's vāra pair writes its nasal one way (मंगलवार with Maṃgalavāra, or मङ्गलवार with Maṅgalavāra).
      const ns = await page.evaluate(`(${nasalFacts.toString()})([...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0).querySelector('.pv-head'))`)
      ctx.check(ns.length === 0, `${date} (${day}): the vāra line's IAST and Devanagari write the nasal alike (${ns.join(' | ') || n.text})`)
      await ctx.shot(`panchanga-vara-364-${day.toLowerCase()}`, ctx.panel().locator('.pv-head'))
      // Narrower than the line without its definition: the last rung wraps at item boundaries, nothing cut.
      const x = await varaAt(240)
      ctx.check(
        x.rung === '2' && x.lines >= 2 && x.over <= 0 && x.out.length === 0 && /Thiruvananthapuram/.test(x.text) && /sunrise \d{1,2}:\d\d/.test(x.text) && WORDS.test(x.text),
        `${date} (${day}) at 240 px: rung ${x.rung}, wrapped to ${x.lines} lines, overflow ${x.over} px, the sunrise definition ${WORDS.test(x.text) ? 'back' : 'dropped'}${x.out.length ? `, cut: ${x.out.join(' | ')}` : ''}`,
      )
      if (day === 'Thursday') await ctx.shot('panchanga-vara-240-thursday', ctx.panel().locator('.pv-head'))
      const f = await varaAt(null)
      ctx.check(
        f.rung === '0' && f.over <= 0 && f.out.length === 0 && WORDS.test(f.text) && f.lines === 1,
        `${date} (${day}) at the view's own width (${f.w} px): rung ${f.rung}, ${f.lines} line(s), overflow ${f.over} px, the sunrise definition ${WORDS.test(f.text) ? 'shown' : 'dropped'}${f.out.length ? `, cut: ${f.out.join(' | ')}` : ''} ("${f.text}")`,
      )
    }
    await ctx.panel().locator('.pv-place .linkbtn', { hasText: /^Use / }).click()
    await settle()
    await press('KeyN')
    await settle()

    // The Saṃvatsara row (panchanga §13.2–13.4) in each label mode, the southern name first, as the birth pañcāṅga's.
    const was = await labelMode(ctx)
    for (const m of ['English', 'IAST', 'देवनागरी']) {
      await setLabelMode(ctx, m)
      await ctx.openTab('Pañcāṅga')
      await settle()
      const row = await page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
        const r = [...root.querySelectorAll('.kv .kv-r')].find((x) => x.querySelector('dt')?.textContent.trim() === 'Saṃvatsara')
        const dd = r?.querySelector('dd')
        return dd ? { text: dd.textContent.replace(/\s+/g, ' ').trim(), items: dd.querySelectorAll('.it').length, over: dd.scrollWidth - dd.clientWidth } : null
      })
      // Cohesion review 11 (the requirement updated: one order and one set of names on every screen): the southern name,
      // then the northern, always both, as the birth pañcāṅga writes them; the Kārttikādi name, where shown, last.
      // U5 w2r #6 (the requirement updated: the Devanagari mode wrote `दक्षिणी`, `उत्तरी`): the reckonings are English
      // words in every label mode, the names alone change script.
      ctx.check(
        !!row && row.items >= 2 && /^\S+ south\s*·\s*\S+ north(?![\p{L}\p{M}])/u.test(row.text) && (row.items === 2 || /(Kartikadi|Kārttikādi|कार्त्तिकादि)$/.test(row.text)) && !/undefined|NaN|\d/.test(row.text) && row.over <= 0,
        `${m} labels: the Saṃvatsara row, south then north, Kārttikādi last (${row ? `${row.items} name(s): ${row.text}` : 'missing'})`,
      )
    }
    await setLabelMode(ctx, was)
    await ctx.openTab('Pañcāṅga')
    await settle()
  })

  await ctx.step('Pañcāṅga: one content line; integer rows and one baseline per row in every label mode; each mode in its own script', async () => {
    // 2026-11-21 at Chennai: a kṣaya tithi and a kṣaya nakṣatra, so the day flag line shows too (U5 QA #2, #3, #4, #5).
    // The clock is fixed at 09:00 IST, the view's instant on that date: the day scroll's now line stands hours before
    // Abhijit, so where its name goes is the shipped rule's at every run (the right of its outline; QA2 #11 sets it to
    // the left only where the now line would graze it, which a run in the hour or two after Abhijit met).
    await page.evaluate((ms) => {
      window.__e2eDateNow ??= Date.now
      Date.now = () => ms
      document.dispatchEvent(new Event('visibilitychange'))
    }, Date.parse('2026-11-21T03:30:00Z'))
    const dateIn = ctx.panel().locator('#pv-date')
    const heads = []
    const runs = {}
    let was
    try {
      // the date first, in the view (the label mode is read on the Overview)
      await dateIn.fill('2026-11-21')
      await dateIn.press('Enter')
      await settle()
      was = await labelMode(ctx)
      for (const m of ['English', 'IAST', 'देवनागरी']) {
        await setLabelMode(ctx, m)
        await ctx.openTab('Pañcāṅga')
        await settle()
        await top()
        const g = await page.evaluate(rowFacts)
        heads.push(g.head)
        const e = g.edges
        ctx.check(
          e.left.every((x) => Math.abs(x - e.text[0]) < 0.5) && e.right.every((x) => Math.abs(x - e.text[1]) < 0.5) && !!e.foot && Math.abs(e.foot.l - e.foot.at) < 0.5,
          `${m}: the bar and head sit on the companion panels' text column (left ${e.left.map((x) => x.toFixed(1)).join('/')} against ${e.text[0].toFixed(1)}; right ${e.right.map((x) => x.toFixed(1)).join('/')} against ${e.text[1].toFixed(1)}), the foot on the strips' (${e.foot ? `${e.foot.l.toFixed(1)} against ${e.foot.at.toFixed(1)}` : 'no foot or no strip'})`,
        )
        const badLimb = g.limbs.filter((l) => Math.abs(l.h - Math.round(l.h)) > 0.01 || Math.max(l.k, l.main, l.end) - Math.min(l.k, l.main, l.end) > 0.5)
        ctx.check(g.limbs.length === 5 && badLimb.length === 0, `${m}: the five limb rows are whole pixels high, key, value and end on one baseline (${g.limbs.map((l) => `${l.name} ${l.h}`).join(', ')}${badLimb.length ? `; off: ${badLimb.map((l) => `${l.name} ${l.k}/${l.main}/${l.end}`).join(', ')}` : ''})`)
        const badKv = g.kv.filter((r) => Math.abs(r.h - Math.round(r.h)) > 0.01 || Math.abs(r.dt - r.dd) > 0.5 || Math.abs(r.tops) > 0.5)
        ctx.check(g.kv.length >= 15 && badKv.length === 0 && new Set(g.kv.map((r) => r.h)).size === 1, `${m}: ${g.kv.length} key–value rows, all ${[...new Set(g.kv.map((r) => r.h))].join('/')} px, key and value on one baseline, their tops within 0.5 px (${badKv.map((r) => `${r.name} ${r.h} px, baselines ${r.dt}/${r.dd}, tops ${r.tops} apart`).join(', ') || `all level; tops at most ${Math.max(...g.kv.map((r) => Math.abs(r.tops)))} px apart`})`)
        ctx.check(!!g.flag && g.audits.length === 0, `${m}: the day flag line shows ("${g.flag}"); day scroll and strips: layout audit clean (${g.audits.join('; ') || 'clean'})`)
        // The requirement updated (cohesion review 3: `Abh` inside here, `Abhijit` beside it on Home): one label, beside.
        // Updated again (U5 cohesion #3: the lanes said अभिजित् in Devanagari mode where the kāla grid's key said
        // Abhijit): the kāla periods' names are the grid's IAST keys in every label mode.
        ctx.check(g.fav.length === 1 && g.fav[0].right && g.fav[0].t === 'Abhijit', `${m}: Abhijit labelled by its whole name to the right of its box (${g.fav.map((b) => `"${b.t}" ${b.in ? 'inside' : b.right ? 'right' : 'outside'}`).join(', ') || 'no block'})`)
        if (m === 'English') ctx.check(g.dateFont === '400 13px/18px tabular-nums', `the date field is 400 13/18 with tabular numerals, as the place field (${g.dateFont})`)
        runs[m] = g.saRuns
        if (m === 'English') ctx.check(g.iastInEn.length === 0, `English: no IAST diacritic in a value, the flag line or a qualifier outside a sa-Latn Sanskrit word (${g.iastInEn.join(' | ') || 'none'})`)
        if (m === 'English') ctx.check(g.headIast.length === 0 && g.headSa.length === 1, `English: the head's vāra line writes its diacritics only in its sa-Latn vāra name (${g.headSa.join(', ') || 'no name'}; untagged: ${g.headIast.join(' | ') || 'none'})`)
        // The requirement updated (U5 q1: English mode wrote `Saturday` in the Vāra row under the head's `Śanivāra शनिवार`,
        // the weekday named two ways on one screen, while the other four limbs keep their IAST names): the row names the
        // vāra as the head's line does, its IAST name tagged sa-Latn, with the English weekday in its sub-line, as IAST mode.
        if (m === 'English' || m === 'IAST')
          ctx.check(
            !!g.varaSa && g.varaSa === g.headVara && g.varaValue?.startsWith(g.varaSa) === true && /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday) ?· ?lord \S+$/.test(g.varaNext ?? ''),
            `${m}: the Vāra row names the vāra as the head does ("${g.varaSa}" against "${g.headVara}"; row "${g.varaValue}"), the weekday in its sub-line ("${g.varaNext}")`,
          )
        if (m === 'IAST') {
          // One transliteration (model/names): every Sanskrit word English mode writes, the IAST mode writes alike.
          const iastRuns = new Set(runs.IAST)
          const odd = (runs.English ?? []).filter((t) => !iastRuns.has(t))
          ctx.check((runs.English ?? []).length > 10 && odd.length === 0, `English: every sa-Latn word (${(runs.English ?? []).length}) is spelt as in IAST mode (${odd.length ? `not in IAST: ${odd.join(', ')}` : 'all alike'})`)
        }
        if (m === 'IAST') {
          const ns = await page.evaluate(`(${nasalFacts.toString()})([...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0))`)
          ctx.check(ns.length === 0, `IAST: every anusvāra written ṃ, never ṅ beside a Devanagari ं (${ns.join(' | ') || 'none'})`)
        }
        {
          // The requirement updated (U5 f2 #4: in Devanagari mode शक, विक्रम and कलि were the only Devanagari keys of a
          // list keyed in IAST, a step of 1.5 px off their values): the keys are IAST, sa-Latn, in every label mode.
          const want = ['Śaka sa-Latn', 'Vikrama sa-Latn', 'Kali sa-Latn']
          const got = g.eraKeys.map((x) => `${x.t} ${x.lang}`)
          ctx.check(got.join('|') === want.join('|'), `${m}: the eras' keys in IAST as every key of the list, each tagged (${got.join(', ')})`)
        }
        if (m === 'देवनागरी') {
          ctx.check(g.latinInHi.length === 0, `देवनागरी: no Latin letter inside a Devanagari span (${g.latinInHi.join(' | ') || 'none'})`)
          // U5 w2r #6 (the requirement updated: U5 QA #2 had every calendar value wholly Devanagari, qualifiers translated
          // into Hindi; cohesion #5 makes the Devanagari mode change the script of Sanskrit terms only): each row's
          // Sanskrit names and terms are sa-Deva runs, and what is left is English words and numerals, never IAST or
          // Devanagari outside a sa-Deva run.
          const calOk = (c) => /^[A-Za-z0-9 ·,()–-]*$/.test(c.rest) && (c.deva > 0 || /^(Vikrama|Śaka|Kali|विक्रम|शक|कलि)$/.test(c.k))
          ctx.check(g.calHi.length === 7 && g.calHi.every(calOk), `देवनागरी: the calendar rows write their Sanskrit words in sa-Deva, the rest English (${g.calHi.map((c) => `${c.k}: ${c.v} [${c.deva} sa-Deva; rest "${c.rest}"]`).join('; ')})`)
          const dv = await page.evaluate(`(${devaFacts.toString()})([...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0))`)
          ctx.check(
            dv.badLang.length === 0 && dv.devaUntagged.length === 0 && dv.hindiWords.length === 0,
            `देवनागरी Pañcāṅga: no lang="hi" or bare "sa" (${dv.badLang.join(' | ') || 'none'}), no visible Devanagari outside sa-Deva (${dv.devaUntagged.join(' | ') || 'none'}), no Hindi connective in the text or its ${dv.tips} tooltips (${dv.hindiWords.join(' ') || 'none'})`,
          )
          // Home's "Today · Pañcāṅga" panel and its choghaḍiyā, the same rule.
          const chartName = await page.getByRole('tablist', { name: 'Open charts' }).locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
          await ctx.home()
          await page.waitForFunction(() => !!document.querySelector('aside.today .limbs') && !document.querySelector('aside.today[aria-busy="true"]'), undefined, { timeout: 15_000 })
          const dh = await page.evaluate(`(${devaFacts.toString()})(document.querySelector('aside.today'))`)
          ctx.check(
            dh.badLang.length === 0 && dh.devaUntagged.length === 0 && dh.hindiWords.length === 0,
            `देवनागरी Home Today: no lang="hi" or bare "sa" (${dh.badLang.join(' | ') || 'none'}), no visible Devanagari outside sa-Deva (${dh.devaUntagged.join(' | ') || 'none'}), no Hindi connective in the text or its ${dh.tips} tooltips (${dh.hindiWords.join(' ') || 'none'})`,
          )
          await ctx.shot('panchanga-deva-home', page.locator('aside.today'))
          await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: chartName, exact: true }).click()
          await page.locator('.viewbar').waitFor()
          await ctx.openTab('Pañcāṅga')
          await settle()
          await ctx.shot('panchanga-deva-kshaya')
          // U5 w2r #6 (the requirement updated: U5 cf1 #21 asked for the Hindi postposition, `रेवती में`): a window's
          // nakṣatra takes the English `in` before its Devanagari name in every label mode.
          const win = await page.evaluate(() =>
            [...document.querySelectorAll('.view-panchanga dl.periods .kv-r')]
              .filter((r) => /Varjyam|Amṛta/.test(r.querySelector('dt')?.textContent ?? ''))
              .map((r) => (r.querySelector('dd')?.textContent ?? '').replace(/\s+/g, ' ').trim()),
          )
          ctx.check(
            win.length === 2 && win.every((t) => /^none this day$/.test(t) || (/\bin [\u0900-\u097F]/.test(t) && !/में/.test(t))),
            `देवनागरी: Varjyam and Amṛta kāla name their nakṣatra with "in", never में (${win.join(' | ')})`,
          )
          // U5 QA3 #17, #21: the foot in Devanagari (the strips' names, the calendar's connectives).
          await bottom()
          await ctx.shot('panchanga-deva-bottom')
          await top()
        }
      }
    } finally {
      await page.evaluate(() => {
        if (window.__e2eDateNow) Date.now = window.__e2eDateNow
        document.dispatchEvent(new Event('visibilitychange'))
      })
    }
    ctx.check(new Set(heads).size === 1, `the head is one height in every label mode (${heads.join(' / ')} px)`)
    // A Wednesday: no Abhijit, and the Favour lane says why (U5 QA #25).
    await dateIn.fill('2026-12-16')
    await dateIn.press('Enter')
    await settle()
    // U5 cf2 #21 (the check updated: it ran after the label-mode loop, so in Devanagari). Updated again (U5 w2r #6: the
    // note was a Hindi sentence tagged `hi`): the term tagged, then English words. And again (U5 cohesion #3: one script
    // per label mode for the period names, the kāla grid's keys): the term is `Abhijit`, sa-Latn, in Devanagari mode too.
    const wedHi = await page.evaluate(rowFacts)
    ctx.check(
      wedHi.fav.length === 0 && wedHi.favNote === 'Abhijit not observed on Wednesday' && wedHi.favNoteLang === 'sa-Latn' && wedHi.audits.length === 0,
      `2026-12-16 (a Wednesday), देवनागरी: the Favour lane reads "${wedHi.favNote}" (lang ${wedHi.favNoteLang}; ${wedHi.fav.length} blocks; audit ${wedHi.audits.join('; ') || 'clean'})`,
    )
    await ctx.shot('panchanga-wednesday', ctx.panel().locator('.pv-scroll'))
    await setLabelMode(ctx, 'English')
    await ctx.openTab('Pañcāṅga')
    await settle()
    const wed = await page.evaluate(rowFacts)
    ctx.check(wed.fav.length === 0 && wed.favNote === 'Abhijit not observed on Wednesday' && wed.favNoteLang === 'sa-Latn' && wed.audits.length === 0, `2026-12-16 (a Wednesday), English: the Favour lane reads "${wed.favNote}" (term lang ${wed.favNoteLang}; ${wed.fav.length} blocks; audit ${wed.audits.join('; ') || 'clean'})`)
    await setLabelMode(ctx, was)
    await ctx.openTab('Pañcāṅga')
    await settle()
    await press('KeyN')
    await settle()
  })

  await ctx.step('Pañcāṅga and Home Today: 1440 / 1280, light and dark (IAST labels)', async () => {
    const was = await labelMode(ctx)
    await setLabelMode(ctx, 'IAST')
    await ctx.openTab('Pañcāṅga')
    await settle()
    const iast = await facts()
    ctx.check(!iast.raw && iast.audits.length === 0, `IAST labels: layout audit clean (${iast.audits.join('; ') || 'clean'})`)
    await ctx.verifyIast('panchanga iast')
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(400)
        await top()
        const f = await facts()
        ctx.check(f.audits.length === 0 && f.over !== null && f.over <= 0, `${w}×${h} ${theme}: layout audit clean, no sideways overflow (${f.audits.join('; ') || 'clean'}; ${f.over} px)`)
        // U5 cf2 #6, #10: the avoid blocks' initials knocked out with the hatch still showing round them.
        const kv = knockVerdict(await page.evaluate(`(${knockFacts.toString()})([...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0).querySelector('.pv-body .dayscroll'))`))
        ctx.check(kv.ok, `${w}×${h} ${theme}: the Avoid lane's initials knocked out, hatch visible round them (${kv.summary})`)
        await ctx.shot(`panchanga-${w}-${theme.replace('parchment-', '')}`)
        // U5 QA3 #17: the foot of the view (the choghaḍiyā and horā strips, the kāla grid) at each size and theme.
        await bottom()
        await ctx.shot(`panchanga-${w}-${theme.replace('parchment-', '')}-bottom`)
        await top()
      }
      await ctx.verifyNoOverflow(`panchanga ${w}`)
      await ctx.verifyNoClipping(`panchanga ${w}`)
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, W0.w, W0.h)
    // Home "Today · Pañcāṅga" (DESIGN §5 Today, reference 01-home): the Vedic day holding now, in the 404 px column.
    const chartTab = page.getByRole('tablist', { name: 'Open charts' }).locator('[role="tab"][aria-selected="true"]')
    const chartName = await chartTab.getAttribute('aria-label')
    await ctx.home()
    const today = page.locator('aside.today')
    await today.locator('.limbs').waitFor({ timeout: 15_000 })
    await page.waitForFunction(() => !document.querySelector('aside.today[aria-busy="true"]'), undefined, { timeout: 15_000 })
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(400)
        const t = await today.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const audits = [...el.querySelectorAll('svg.ds[data-audit]')].map((s) => JSON.parse(s.getAttribute('data-audit')))
          return {
            w: Math.round(r.width),
            clipped: el.scrollHeight - el.clientHeight,
            now: el.querySelector('.today-h .now')?.textContent?.trim() ?? '',
            date: el.querySelector('.today-h .date')?.textContent ?? '',
            limbs: [...el.querySelectorAll('.limbs .limb .k')].map((k) => k.textContent.trim()).join(' '),
            kalas: el.querySelectorAll('.kalams .kal').length,
            svgs: audits.length,
            audits: audits.flat(),
            cal: el.querySelectorAll('.calline > div').length,
            raw: /hinduGeometric|\bundefined\b|\bNaN\b|\[object/.test(el.innerText),
            vara: el.querySelector('.vara')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
            rung: el.querySelector('.vara')?.getAttribute('data-rung') ?? null,
            // U5 cohesion #1: before sunrise the panel says which Vedic day it shows.
            hday: el.querySelector('.hday')?.textContent ?? null,
            beforeSr: el.classList.contains('before-sr'),
            // Whole values: every HTML box that clips its text (an ellipsis, or overflow hidden or clip) holds it all.
            cut: [el, ...el.querySelectorAll('*')]
              .filter((e) => !(e instanceof SVGElement) && e.getClientRects().length > 0 && !e.closest('.visually-hidden'))
              .filter((e) => {
                const cs = getComputedStyle(e)
                return cs.textOverflow === 'ellipsis' || /hidden|clip/.test(cs.overflowX)
              })
              .filter((e) => e.scrollWidth > e.clientWidth)
              .map((e) => `.${[...e.classList].join('.')} "${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 48)}" ${e.scrollWidth} > ${e.clientWidth}`),
            ones: [...el.querySelectorAll('.vara, .calline > div, .chog-now')].length,
            // U5 w2r #5: the day scroll's axis: its now line, its now label, and every label's box.
            nowLine: el.querySelectorAll('.dayscroll svg.ds line.now').length,
            nowText: el.querySelector('.dayscroll svg.ds text.now-t')?.textContent ?? null,
            axis: [...el.querySelectorAll('.dayscroll svg.ds text.now-t, .dayscroll svg.ds text.tick-t')].map((t) => {
              const b = t.getBBox()
              return { t: t.textContent, x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }
            }),
          }
        })
        const tag = `Today ${w}×${h} ${theme}`
        // U5 w2r #5 (the now label was dropped within ~40 min of sunrise or sunset at this width): wherever the now line
        // is drawn its label stands on the axis, and no two axis labels touch (the sun labels give way instead).
        const touch = t.axis.flatMap((a, i) => t.axis.slice(i + 1).filter((b) => a.x0 < b.x1 + 2 && b.x0 < a.x1 + 2 && a.y0 < b.y1 && b.y0 < a.y1).map((b) => `${a.t} × ${b.t}`))
        ctx.check(t.nowLine === 0 || (t.nowText !== null && touch.length === 0), `${tag}: the day scroll's now label stands with its line (${t.nowText ?? 'no now on this day'}), axis labels 2 px apart (${touch.join('; ') || t.axis.map((a) => a.t).join(' ')})`)
        ctx.check(t.w === 404 && t.clipped <= 0, `${tag}: the 404 px column holds the whole panel (${t.w} px wide, ${t.clipped} px clipped)`)
        ctx.check(/^\d\d:\d\d \S+/.test(t.now) && /\d{4}$/.test(t.date), `${tag}: now chip "${t.now}", date "${t.date}"`)
        ctx.check(/^Horā Tithi Nakṣatra Yoga Karaṇa$/.test(t.limbs) && t.kalas === 4 && t.cal === 4, `${tag}: limbs (${t.limbs}), kāla grid (${t.kalas}), calendar lines (${t.cal})`)
        ctx.check(t.svgs === 2 && t.audits.length === 0 && !t.raw, `${tag}: day scroll and choghaḍiyā audits clean, no raw values (${t.audits.join('; ') || 'clean'})`)
        ctx.check(t.ones >= 6 && t.cut.length === 0, `${tag}: every one-line text is whole (${t.ones} checked: the vāra line, the calendar lines, the now line; ${t.cut.join('; ') || 'none cut'})`)
        ctx.check(/sunrise \d{1,2}:\d\d/.test(t.vara) && t.rung !== null, `${tag}: the vāra line at rung ${t.rung}: "${t.vara}"`)
        // U5 cohesion #1: between midnight and sunrise the panel shows the Vedic day begun at the last sunrise (the
        // civil day before), and says so: "Before sunrise on 9 December: the Vedic day of 8 December", that day the
        // heading's; else no such line. The run's own clock decides which (the now chip against the vāra line's
        // sunrise; within 3 minutes of it either may stand, the next sunrise being a minute off this one).
        {
          const mins = (x) => {
            const m = /(\d{1,2}):(\d\d)/.exec(x ?? '')
            return m ? Number(m[1]) * 60 + Number(m[2]) : null
          }
          const nowM = mins(t.now)
          const srM = mins(/sunrise (\d{1,2}:\d\d)/.exec(t.vara)?.[1])
          const known = nowM !== null && srM !== null
          const m = /^Before sunrise on (\d{1,2} [A-Z][a-z]+)(?: \d{4})?: the Vedic day of (\d{1,2} [A-Z][a-z]+)(?: \d{4})?$/.exec(t.hday ?? '')
          const ok = t.hday === null ? !t.beforeSr && !(known && nowM < srM - 3) : !!m && t.beforeSr && t.date.includes(` ${m[2]} `) && m[1] !== m[2] && !(known && nowM >= srM + 3)
          ctx.check(known && ok, `${tag}: ${t.hday === null ? 'no before-sunrise line' : `"${t.hday}"`} at ${t.now} with sunrise at ${srM === null ? '?' : `${Math.floor(srM / 60)}:${String(srM % 60).padStart(2, '0')}`}, heading "${t.date}"`)
        }
        // U5 cf2 #13: the vāra loop above runs in English (ASCII "Mangalavara"), so the nasal pair is checked here, in
        // IAST on the run's own day (a Tuesday tests the vāra pair: मंगलवार with Maṃgalavāra, or मङ्गलवार with
        // Maṅgalavāra; any day tests the rows' saṃkrānti).
        if (w === 1440 && theme === 'parchment-light') {
          const ns = await today.evaluate(nasalFacts)
          ctx.check(ns.length === 0, `${tag}, IAST: the vāra pair and every row write the anusvāra one way (${ns.join(' | ') || t.vara})`)
        }
        // U5 cf2 #6, #10: at the 404 px column a plate would fill the kāla blocks; the hatch must still show round the
        // initials (a plate with 3 px either side, else per-glyph halos).
        const kv = knockVerdict(await today.evaluate(knockFacts))
        ctx.check(kv.ok, `${tag}: the Avoid lane's initials knocked out, hatch visible round them (${kv.summary})`)
        await ctx.shot(`panchanga-today-${w}-${theme.replace('parchment-', '')}`, today)
      }
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, W0.w, W0.h)
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: chartName, exact: true }).click()
    await page.locator('.viewbar').waitFor()
    await ctx.openTab('Overview')
    await setLabelMode(ctx, was)
    await ctx.openTab('Pañcāṅga')
  })

  // U5 Separators (detail-QA round 1): the Nakṣatra's main line breaks after its separator, `lord Sa` whole on a second
  // line, so a long name's line never runs under the end column (at 1280 Uttarabhādrapadā's `lord S` lay under `16:10
  // +1d`; on Home the line ran 6.6 px past its cell). The page's clock is fixed at 03:09 IST on 2026-12-17 and
  // 2026-12-18, when Pūrvabhādrapadā and Uttarabhādrapadā hold at Chennai (they end 15:30 and 16:10 IST that day), and
  // at 20:00 IST on 2026-12-17, after sunrise, when Uttarabhādrapadā (from 15:30) ends `16:10 +1d`; in IAST, whose
  // Devanagari gloss makes the line its longest; the view at 1440 and 1280, and Home's 404 px column at both. The broken
  // line makes Home's Nakṣatra row 18 px taller and the panel's gaps close up for it (U5 §4): its first verify found the
  // panel scrolling at 1280 × 800, 12 px at 03:09 on 2026-12-18 and 10 px at 20:00 on 2026-12-17, which the Today
  // step's check on the run's own clock catches only when the run falls at such an hour.
  await ctx.step('Pañcāṅga and Home Today: a long nakṣatra breaks before its lord; every limb’s main line inside its cell, 10 px clear of the end column; Home’s column holds the whole panel (IAST; 1440 / 1280)', async () => {
    const was = await labelMode(ctx)
    await setLabelMode(ctx, 'IAST')
    const chartName = await page.getByRole('tablist', { name: 'Open charts' }).locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    const fit = (where, rows, name) => {
      const nak = rows?.find((r) => r.k === 'Nakṣatra')
      const bad = (rows ?? []).filter((r) => r.inkR === null || r.endL === null || !Number.isFinite(r.cellR) || r.inkR > r.cellR + 0.5 || r.endL - r.inkR < 9.5)
      ctx.check(
        !!nak && nak.main.startsWith(name) && bad.length === 0,
        `${where}: ${name} holds now (“${nak?.main}”, ${nak?.lines} line(s)); each limb's main line ends inside its value cell, 10 px or more before the end column's ink (${(rows ?? []).map((r) => `${r.k} ink to ${r.inkR}, cell to ${r.cellR}, end ink from ${r.endL}`).join('; ')}${bad.length ? `; not so: ${bad.map((r) => r.k).join(', ')}` : ''})`,
      )
    }
    try {
      for (const [at, date, clock, name] of [
        ['2026-12-16T21:39:00Z', '2026-12-17', '03:09', 'Pūrvabhādrapadā'],
        ['2026-12-17T21:39:00Z', '2026-12-18', '03:09', 'Uttarabhādrapadā'],
        ['2026-12-17T14:30:00Z', '2026-12-17', '20:00', 'Uttarabhādrapadā'],
      ]) {
        await page.evaluate((ms) => {
          window.__e2eDateNow ??= Date.now
          Date.now = () => ms
          document.dispatchEvent(new Event('visibilitychange'))
        }, Date.parse(at))
        await ctx.openTab('Pañcāṅga')
        await press('KeyN')
        await settle()
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          await top()
          fit(`the view at ${w}, ${date} ${clock} IST`, await page.evaluate(limbFitFacts, '.view-panchanga.pv-root'), name)
          if (w === 1280) await ctx.shot(`panchanga-limbs-lord-${date}-${clock.replace(':', '')}-1280`, ctx.panel().locator('.pv-limbs'))
        }
        await ctx.home()
        const today = page.locator('aside.today')
        await today.locator('.limbs').waitFor({ timeout: 15_000 })
        await page.waitForFunction(() => !document.querySelector('aside.today[aria-busy="true"]'), undefined, { timeout: 15_000 })
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          fit(`Home's Today at ${w}, ${date} ${clock} IST`, await page.evaluate(limbFitFacts, 'aside.today'), name)
          const pane = await today.evaluate((el) => ({
            clipped: el.scrollHeight - el.clientHeight,
            beforeSr: el.classList.contains('before-sr'),
            gaps: [...el.children].slice(1).map((x, i) => Math.round((x.getBoundingClientRect().top - el.children[i].getBoundingClientRect().bottom) * 10) / 10),
          }))
          ctx.check(
            pane.clipped <= 0,
            `Home's Today at ${w} × ${h}, ${date} ${clock} IST (${pane.beforeSr ? 'before sunrise' : 'after sunrise'}): the 404 px column holds the whole panel, no scroll bar (${pane.clipped} px clipped; the gaps between its sections ${pane.gaps.join(', ')} px)`,
          )
          if (w === 1280) await ctx.shot(`panchanga-today-lord-${date}-${clock.replace(':', '')}-1280`, today)
        }
        await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: chartName, exact: true }).click()
        await page.locator('.viewbar').waitFor()
      }
    } finally {
      await page.evaluate(() => {
        if (window.__e2eDateNow) Date.now = window.__e2eDateNow
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await setWindow(ctx, W0.w, W0.h)
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: chartName, exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await setLabelMode(ctx, was)
      await ctx.openTab('Pañcāṅga')
      await press('KeyN')
      await settle()
    }
  })

  await ctx.step('Home Today: SCOPE C153, the 3 px floor only where it lets the day fit (from 798 px): a wrap day fits at 1280 × 800 and 798 and scrolls with its old air at 797; a day with no line broken keeps its old air at 1280 × 760 (IAST)', async () => {
    // Detail-QA round 1's fix closed Home's gaps to 3 px at every height under 900, so at 1280 × 760 a day that does not
    // wrap lost its 8 px gaps too (32 px scroll became 7). The floor now holds from 798 px, the least height at which
    // the longest day measured with a single line broken fits at it (U5 §4, C157: a day with two lines broken scrolls
    // at 3 px up to 811 px); below it the old air (8 px, 6 px before sunrise) stands.
    const was = await labelMode(ctx)
    await setLabelMode(ctx, 'IAST')
    const chartName = await page.getByRole('tablist', { name: 'Open charts' }).locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    const today = page.locator('aside.today')
    const read = () =>
      today.evaluate((el) => ({
        clipped: el.scrollHeight - el.clientHeight,
        beforeSr: el.classList.contains('before-sr'),
        gap: getComputedStyle(el).rowGap,
        gaps: [...el.children].slice(1).map((x, i) => Math.round((x.getBoundingClientRect().top - el.children[i].getBoundingClientRect().bottom) * 10) / 10),
        nakLines: Math.round(([...el.querySelectorAll('.limbs .limb')].find((l) => l.querySelector('.k')?.textContent.trim() === 'Nakṣatra')?.querySelector('.v .main')?.getBoundingClientRect().height ?? 0) / 18),
      }))
    try {
      for (const [at, day, clock, what, lines, rows] of [
        ['2026-12-17T21:39:00Z', '2026-12-18', '03:09', 'Uttarabhādrapadā before sunrise on 2026-12-18, its line broken before its lord', 2, [[800, 'fits'], [798, 'fits'], [797, 'old']]],
        ['2026-12-18T03:39:00Z', '2026-12-18', '09:09', '09:09 IST on 2026-12-18, no line broken', 1, [[800, 'fits'], [760, 'old']]],
      ]) {
        await page.evaluate((ms) => {
          window.__e2eDateNow ??= Date.now
          Date.now = () => ms
          document.dispatchEvent(new Event('visibilitychange'))
        }, Date.parse(at))
        await ctx.home()
        await today.locator('.limbs').waitFor({ timeout: 15_000 })
        await page.waitForFunction((c) => !document.querySelector('aside.today[aria-busy="true"]') && (document.querySelector('aside.today .today-h')?.textContent ?? '').includes(`${c} IST`), clock, { timeout: 15_000 })
        for (const [h, want] of rows) {
          await setWindow(ctx, 1280, h)
          const r = await read()
          const old = r.beforeSr ? 6 : 8
          const ok =
            r.nakLines === lines &&
            (want === 'fits'
              ? r.clipped <= 0 && r.gap === '3px' && r.gaps.every((g) => g >= 3 && Math.abs(g - r.gaps[0]) <= 0.1) && (lines === 2 || r.gaps[0] >= old)
              : r.clipped > 0 && r.gap === `${old}px` && r.gaps.every((g) => g === old))
          ctx.check(
            ok,
            `Home's Today at 1280 × ${h}, ${what} (${r.nakLines} Nakṣatra line(s)): ${want === 'fits' ? `the whole day fits at the 3 px floor, its gaps the spare shared out${lines === 1 ? ', as under the old floor' : ''}` : `under 798 px the old air stands (${old} px${r.beforeSr ? ', before sunrise' : ''}) and the panel scrolls`} (floor ${r.gap}; gaps ${r.gaps.join(', ')} px; ${r.clipped} px clipped)`,
          )
          await ctx.shot(`panchanga-today-c153-${day}-${clock.replace(':', '')}-ist-1280x${h}`, today)
        }
        await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: chartName, exact: true }).click()
        await page.locator('.viewbar').waitFor()
      }
    } finally {
      await page.evaluate(() => {
        if (window.__e2eDateNow) Date.now = window.__e2eDateNow
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await setWindow(ctx, W0.w, W0.h)
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: chartName, exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await setLabelMode(ctx, was)
      await ctx.openTab('Pañcāṅga')
      await press('KeyN')
      await settle()
    }
  })

  // U5 q1 #2: under Devanagari numerals every figure the Pañcāṅga view and Home's Today panel write is in Devanagari
  // digits: the head's date and offset, the notes count, the horā count, pāda, the Śaka, Vikrama and Kali years, the
  // times, the day scroll's hours. The date field keeps its ISO date (an input's value, not text).
  await ctx.step('Pañcāṅga and Home Today: Devanagari numerals, no Latin digit in the visible text', async () => {
    await setNumerals(ctx, 'devanagari')
    try {
      await ctx.openTab('Pañcāṅga')
      await settle()
      await top()
      const v = await page.evaluate(latinDigitTexts, '.view-panchanga.pv-root')
      ctx.check(v.deva > 40 && v.latin.length === 0, `Pañcāṅga with Devanagari numerals: ${v.deva} texts in Devanagari digits, none in Latin (${v.latin.slice(0, 10).join(' | ') || 'none'})`)
      // The rows are `display: contents` (dt and dd are the panel grid's items): the showing view is found by its root.
      const years = await page.evaluate(() =>
        [...([...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)?.querySelectorAll('.pv-body dl.kv .kv-r') ?? [])]
          .filter((r) => /^(Śaka|Vikrama|Kali)$/.test(r.querySelector('dt')?.textContent.trim() ?? ''))
          .map((r) => `${r.querySelector('dt').textContent.trim()} ${[...r.querySelectorAll('dd b.num')].map((b) => b.textContent.trim()).join('/')}`),
      )
      ctx.check(years.length === 3 && years.every((y) => /^\S+ [\u0966-\u096F]{4}(\/[\u0966-\u096F]{4})?$/.test(y)), `the Śaka, Vikrama and Kali years in Devanagari digits (${years.join(', ')})`)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(400)
        await top()
        await ctx.shot(`panchanga-devanagari-numerals-${theme.replace('parchment-', '')}`)
        await bottom()
        await ctx.shot(`panchanga-devanagari-numerals-${theme.replace('parchment-', '')}-bottom`)
        await top()
      }
      await ctx.setTheme('parchment-light')
      // SCOPE C163 (detail-QA round 2, r2-17): on the range's first day the Orrery's out-of-range words stand in the view,
      // and every figure in them takes the display's digits: in Day PA2's (line 3 and its title, the inspector, the
      // spoken list), in Year PA3's too (the card's line 1 and its title, the dial's name, the spoken list, the inspector,
      // the month table's stand-in). The check above reads the clock's date, where none of these words stand; the
      // review's build kept `70 days` and `1800 to 2398` in Latin digits beside `१ February १८००`. The spoken list is
      // read whole, as C163 has it follow INSTRUMENTS §1.10: the fix pass's first run found line 2's spoken angles
      // (`Elongation 88 degrees 52 minutes`, the kit's `angleSpoken`) in Latin digits there too.
      const dateIn = ctx.panel().locator('#pv-date')
      const scopeTo = async (sc) => {
        await ctx.panel().locator('[data-inst="orrery"] [role="radiogroup"][aria-label="Pañcāṅga Orrery scope"] label', { hasText: new RegExp(`^${sc}$`) }).click()
        await page.waitForFunction(orreryWordsShown, sc, { timeout: 15_000 }).catch(() => undefined)
        await settle()
      }
      try {
        await dateIn.fill('1800-02-01')
        await dateIn.press('Enter')
        await settle()
        for (const sc of ['Day', 'Year']) {
          await scopeTo(sc)
          const o = await page.evaluate(orreryWords)
          const v = await page.evaluate(latinDigitTexts, '.view-panchanga.pv-root')
          const said = [...o.lines, ...o.titles, o.name, ...o.spoken, ...o.inspector, ...(o.table === null ? [] : [o.table])]
          const latin = said.filter((x) => /[0-9]/.test(x))
          // the view's visible text, a citation set aside (C23: the rule line's source, `panchanga section 12.2`, keeps
          // its Latin digits)
          const viewLatin = v.latin.filter((x) => /[0-9]/.test(x.replace(/\bsection \d+(?:\.\d+)*/g, '')))
          const words = sc === 'Day' ? /^Kṣaya and vṛddhi are computed from [\u0966-\u096F]{4}-/ : /The amānta year is not computed: the instant lies outside the calendar years [\u0966-\u096F]{4} to [\u0966-\u096F]{4}$/
          ctx.check(
            o.scope === sc && o.inspector.some((x) => words.test(x)) && o.spoken.some((x) => words.test(x)) && (sc === 'Day' || (words.test(o.table ?? '') && o.name.includes(o.table ?? '?'))) && latin.length === 0 && viewLatin.length === 0,
            `Pañcāṅga with Devanagari numerals on 1800-02-01, the Orrery's ${sc}: its out-of-range words in the inspector, the spoken list${sc === 'Day' ? '' : ', the dial’s name and the month table'}, no Latin digit in them or in the view (${o.inspector.find((x) => words.test(x)) ?? `no out-of-range words in the inspector: ${JSON.stringify(o.inspector)}`}; Latin: ${[...latin, ...viewLatin].slice(0, 6).join(' | ') || 'none'})`,
          )
          await ctx.shot(`panchanga-devanagari-numerals-1800-02-01-${sc.toLowerCase()}`)
        }
      } finally {
        await scopeTo('Day')
        await press('KeyN')
        await settle()
      }
      const chartName = await page.getByRole('tablist', { name: 'Open charts' }).locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
      await ctx.home()
      await page.waitForFunction(() => !!document.querySelector('aside.today .limbs') && !document.querySelector('aside.today[aria-busy="true"]'), undefined, { timeout: 15_000 })
      const h = await page.evaluate(latinDigitTexts, 'aside.today')
      ctx.check(h.deva > 20 && h.latin.length === 0, `Home Today with Devanagari numerals: ${h.deva} texts in Devanagari digits, none in Latin (${h.latin.slice(0, 10).join(' | ') || 'none'})`)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(400)
        await ctx.shot(`panchanga-today-devanagari-numerals-${theme.replace('parchment-', '')}`, page.locator('aside.today'))
      }
      await ctx.setTheme('parchment-light')
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: chartName, exact: true }).click()
      await page.locator('.viewbar').waitFor()
    } finally {
      await ctx.setTheme('parchment-light')
      await setNumerals(ctx, 'latin')
      await ctx.openTab('Pañcāṅga')
      await settle()
    }
  })

  // U5 f2 #13: a calendar ayanāṃśa other than the chart's (panchanga §2.5.7) is named after the chart's in the foot,
  // "(calendar: …)", by its name, never the setting's raw value (`RAMAN`); the same as the chart's, the foot names one.
  await ctx.step('Pañcāṅga: a calendar ayanāṃśa other than the chart’s, named in the foot', async () => {
    const setCal = async (v) => {
      await ctx.openSettings()
      const find = page.getByRole('searchbox', { name: 'Find a setting' })
      await find.fill('calendar')
      const row = page.locator('.view-settings .st-row[data-key$="panchanga.calendarAyanamsa"]').filter({ visible: true }).first()
      await row.waitFor({ timeout: 10_000 })
      const was = await row.locator('select').inputValue()
      await row.locator('select').selectOption(v)
      await page.waitForTimeout(200)
      await find.fill('')
      await ctx.toWorkspace()
      await ctx.openTab('Pañcāṅga')
      await settle()
      return was
    }
    const foot = () =>
      page.evaluate(() => {
        const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
        const f = root?.querySelector('.pv-foot')
        return f ? { t: f.textContent.replace(/\s+/g, ' ').trim(), chart: f.querySelector('[lang="sa-Latn"]')?.parentElement?.textContent.replace(/\s+/g, ' ').trim() ?? '' } : null
      })
    const was = await setCal('RAMAN')
    try {
      await bottom()
      // The setting reaches the view after the workspace is back: the foot is given 5 s to recompute, as on the way back.
      await page
        .waitForFunction(() => {
          const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
          const f = root?.querySelector('.pv-foot')
          return !!f && /\(calendar: Raman\)/.test(f.textContent) && !root.querySelector('[aria-busy="true"]')
        }, undefined, { timeout: 5_000 })
        .catch(() => {})
      const f = await foot()
      ctx.check(
        // A raw value: an enum identifier (`RAMAN`, `KP_SENTHIL`, `LAHIRI_1940`), never a coordinate's `E13`.
        !!f && /^Ayanāṃśa: [^()·]+ \(calendar: Raman\)/.test(f.chart) && !/\b[A-Z][A-Z_]{2,}(?:_?\d+)?\b/.test(f.t),
        `with the calendar's ayanāṃśa Raman, the foot names the chart's then the calendar's ("${f?.chart}"), no raw value ("${f?.t}")`,
      )
      await ctx.shot('panchanga-calendar-ayanamsa', ctx.panel().locator('.pv-foot'))
    } finally {
      await setCal(was)
    }
    // The setting reaches the view after the workspace is back: the foot is given 5 s to recompute.
    await page
      .waitForFunction(() => {
        const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
        const f = root?.querySelector('.pv-foot')
        return !!f && !/calendar:/.test(f.textContent) && !root.querySelector('[aria-busy="true"]')
      }, undefined, { timeout: 5_000 })
      .catch(() => {})
    const g = await foot()
    ctx.check(!!g && !/calendar:/.test(g.t), `the setting back (${was}): the foot names one ayanāṃśa ("${g?.chart}")`)
    await top()
  })

  await ctx.step('Pañcāṅga: a failed day shows its error well alone, with Try again (forced IPC failure)', async () => {
    await ctx.openTab('Pañcāṅga')
    await settle()
    await top()
    const f = await forceIpcError(ctx.app, 'jyotish:dayPanchanga')
    let seen = null
    try {
      ctx.check(f.ok, 'the day channel can be made to fail for this capture')
      if (f.ok) {
        await press('Period')
        await page.locator('.view-panchanga.pv-root .err-well').filter({ visible: true }).waitFor({ timeout: 15_000 })
        seen = await page.evaluate(() => {
          const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
          const w = root.querySelector('.err-well')
          return { text: w?.textContent.replace(/\s+/g, ' ').trim() ?? '', retry: !!w?.querySelector('button'), alert: w?.getAttribute('role') ?? null, body: !!root.querySelector('.pv-body') }
        })
        // the Orrery beside the well says the day record failed once, on line 1 after the instant, once its own
        // requests have answered, never `computing` (IK.md §11; IN-orrery §3; review 1 of S15 wave 4: it read `Day
        // record: computing` beside the well; review 2: lines 1, 2 and 5 each said it, and no line named the instant)
        const card = '.view-panchanga.pv-root [data-inst="orrery"]'
        await page
          .waitForFunction((c) => {
            const el = [...document.querySelectorAll(c)].find((x) => x.getClientRects().length > 0)
            return !!el && ![...el.querySelectorAll('svg.inst-svg text.orr-ro')].some((t) => /computing/.test(t.textContent ?? ''))
          }, card, { timeout: 15_000 })
          .catch(() => null)
        seen.orr = await page.evaluate((c) => {
          const el = [...document.querySelectorAll(c)].find((x) => x.getClientRects().length > 0)
          if (!el) return null
          const own = (t) => [...t.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join('')
          const lines = {}
          for (const t of el.querySelectorAll('svg.inst-svg text.orr-ro')) {
            const l = t.getAttribute('data-line')
            lines[l] = `${lines[l] ? `${lines[l]} ` : ''}${own(t)}`
          }
          return {
            lines,
            pending: [...el.querySelectorAll('[data-pending]')].map((x) => x.getAttribute('data-pending')),
            label: el.querySelector('[data-hit="dial"]')?.getAttribute('aria-label') ?? null,
            spoken: [...el.querySelectorAll('.inst-spoken li')].map((li) => li.textContent ?? ''),
            cells: [...document.querySelectorAll('aside.inspector [data-sec="orrery.cells"] li')].map((li) => li.textContent ?? ''),
          }
        }, card)
        // the well and the Orrery's failed record at both widths, in either theme (detail-QA round 1: one shot, 1440
        // light; the channel fails until the restore below, so the well stands through each)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWindow(ctx, w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.waitForTimeout(400)
            await ctx.shot(`panchanga-error-${w}-${theme.replace('parchment-', '')}`)
          }
        }
        await ctx.setTheme('parchment-light')
        await setWindow(ctx, W0.w, W0.h)
      }
    } finally {
      if (f.ok) await f.restore()
    }
    if (seen) {
      ctx.check(/could not be computed/.test(seen.text) && seen.retry && seen.alert === 'alert', `the error well names the day and offers Try again ("${seen.text}")`)
      ctx.check(!seen.body, 'the failed day shows its error alone: the previous day\'s values never stand under the new date')
      const o = seen.orr
      const FAILED = 'Day record: could not be computed'
      // line 1: the instant (`2026-12-16 19:42 IST · instant`), then the failure; lines 2 and 5 drawn empty
      const head = /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2} \S+) · (now|instant) · (.+)$/.exec(o?.lines['1'] ?? '')
      const once = (xs) => xs.filter((x) => x.includes(FAILED)).length
      ctx.check(
        !!o && !!head && head[3] === FAILED && o.lines['2'] === undefined && o.lines['5'] === undefined && once(Object.values(o.lines)) === 1 && o.pending.length === 0 && !!o.label?.endsWith(`: ${FAILED}`) && o.label.includes(head[1]) && once(o.spoken) === 1 && !o.spoken.some((x) => /computing/.test(x)) && JSON.stringify(o.cells) === JSON.stringify([FAILED]),
        `the Orrery beside it says the day record failed once: line 1 its instant and the words (“${o?.lines['1']}”), lines 2 and 5 empty (${o ? ['2', '5'].map((l) => (o.lines[l] === undefined ? 'empty' : `“${o.lines[l]}”`)).join(', ') : 'no card'}), nothing marked pending (${o?.pending.join(', ') || 'none'}), the dial's name at the same instant (“${o?.label}”), the spoken list saying it ${o ? once(o.spoken) : 0} times and never \`computing\`, the inspector's cells (${JSON.stringify(o?.cells)})`,
      )
      await page.locator('.view-panchanga.pv-root .err-well button').filter({ visible: true }).click()
      await settle()
      ctx.check((await page.locator('.view-panchanga.pv-root .err-well').filter({ visible: true }).count()) === 0, 'Try again computes the day and clears the well')
    }
    await press('KeyN')
    await settle()
  })

  await ctx.step('Home Today with no home place and no chart: the prompt centred in the panel, a keyboard pick focuses the title', async () => {
    // A second, fresh instance (its own throw-away userData), so the golden path keeps its tabs and its settings.
    const ud = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-u5-')))
    const PACKAGED = process.env['JYOTISH_APP']
    const errors = []
    let a = null
    try {
      a = await electron.launch({
        ...(PACKAGED ? { executablePath: PACKAGED } : {}),
        args: PACKAGED ? [`--user-data-dir=${ud}`, ...LAUNCH_SWITCHES] : [APP_DIR, `--user-data-dir=${ud}`, ...LAUNCH_SWITCHES],
        cwd: APP_DIR,
        env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1' },
        timeout: 60_000,
      })
      const p = await a.firstWindow()
      p.on('pageerror', (e) => errors.push(String(e)))
      p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      p.setDefaultTimeout(20_000)
      await p.waitForSelector('.app', { timeout: 60_000 })
      const style = p.getByRole('dialog', { name: 'Choose your chart style' })
      if (await style.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
        await style.getByRole('button', { name: /^South Indian/ }).click()
        await style.waitFor({ state: 'detached' })
      }
      // The boot opens the sample chart: close every chart tab, so Home has no chart to borrow a place from.
      await p.waitForSelector('figure.chart svg', { timeout: 30_000 }).catch(() => undefined)
      const tabs = p.getByRole('tablist', { name: 'Open charts' })
      for (let i = 0; i < 12 && (await tabs.locator('.tab-x').count()); i++) {
        await tabs.locator('.tab-x').first().click()
        await p.waitForTimeout(150)
      }
      if (!(await p.locator('.view-library').count())) await tabs.getByRole('tab', { name: 'Home', exact: true }).click()
      await p.locator('.view-library').waitFor()
      const today = p.locator('aside.today')
      await today.waitFor()
      const np = await today.evaluate((el) => {
        const h = el.querySelector('.today-h')?.getBoundingClientRect()
        const set = el.querySelector('.today-set')?.getBoundingClientRect()
        return {
          noplace: el.classList.contains('noplace'),
          prompt: el.querySelector('.today-set p')?.textContent?.trim() ?? null,
          field: !!el.querySelector('.today-set input[role="combobox"]'),
          gap: h && set ? Math.round(set.top - h.bottom) : null,
          below: set ? Math.round(el.getBoundingClientRect().bottom - set.bottom) : null,
          // The free height above and below the block (its auto margins).
          m: (() => {
            const s = el.querySelector('.today-set')
            const cs = s ? getComputedStyle(s) : null
            return cs ? [parseFloat(cs.marginTop), parseFloat(cs.marginBottom)] : null
          })(),
        }
      })
      // U5 QA #28: centred in the column's spare height (the 48 px under the picker lift it to the optical centre).
      ctx.check(
        np.noplace && !!np.prompt && np.field && !!np.m && np.m[0] >= 48 && Math.abs(np.m[0] - np.m[1]) <= 0.5,
        `no home place, no chart: the prompt and the picker stand centred in the panel's spare height (${np.m?.join(' / ')} px free above / below; ${np.gap} px under the header, ${np.below} px over the panel's foot): "${np.prompt}"`,
      )
      await ctx.shot('panchanga-today-noplace', today)
      const field = today.locator('input[role="combobox"]')
      // U5 QA3 #17 (review #17): the field's placeholder ends on the ellipsis character (U+2026), never three periods;
      // Inter draws U+2026 as three periods' advance (1770 = 3 × 590 units), so the shot alone cannot tell them apart.
      const ph = (await field.getAttribute('placeholder')) ?? ''
      ctx.check(/\u2026$/.test(ph) && !/\.\.\.$/.test(ph), `the home-place field's placeholder ends on "…" (U+2026): "${ph}"`)
      await field.click()
      await field.fill('Pune')
      await today.locator('[role="option"]').first().waitFor({ timeout: 10_000 })
      await p.keyboard.press('Enter')
      await today.locator('.limbs').waitFor({ timeout: 15_000 })
      await p.waitForFunction(() => !document.querySelector('aside.today[aria-busy="true"]'), undefined, { timeout: 15_000 })
      // The live region speaks 250 ms after the pick (debounced, then set on the next frame).
      await p
        .waitForFunction(() => [...document.querySelectorAll('.visually-hidden[aria-live="polite"]')].some((r) => /is now the home place/.test(r.textContent ?? '')), undefined, { timeout: 3_000 })
        .catch(() => undefined)
      const fo = await p.evaluate(async () => {
        const el = document.activeElement
        const t = document.querySelector('aside.today')
        return {
          body: el === null || el === document.body,
          title: !!el?.matches('aside.today .today-title'),
          ring: !!el?.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none',
          what: el ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent ?? '').trim().slice(0, 32)}"` : 'null',
          noplace: !!t?.classList.contains('noplace'),
          vara: t?.querySelector('.vara')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
          said: [...document.querySelectorAll('.visually-hidden[aria-live="polite"]')].map((r) => r.textContent).join(' '),
          raf: await Promise.race([new Promise((r) => requestAnimationFrame(() => r(true))), new Promise((r) => setTimeout(() => r(false), 500))]),
          hidden: document.visibilityState,
        }
      })
      ctx.check(!fo.body && fo.title, `after a keyboard pick of the home place the focus is on the panel's title, not <body> (${fo.what}; ring ${fo.ring})`)
      ctx.check(!fo.noplace && /\bPune\b/.test(fo.vara) && /Pune.* is now the home place/.test(fo.said), `the panel shows the day at the new home place ("${fo.vara}"; announced "${fo.said}"; page ${fo.hidden}, frames ${fo.raf ? 'running' : 'paused'})`)
      await ctx.shot('panchanga-today-picked', today)
      ctx.check(errors.length === 0, `the fresh instance logged no page error (${errors.slice(0, 3).join(' | ') || 'none'})`)
      // U5 QA3 #17: Home's error state. The day channel fails and the page reloads, so the panel has no earlier day to
      // keep: the well stands alone, with Try again.
      const fe = await forceIpcError(a, 'jyotish:dayPanchanga')
      ctx.check(fe.ok, 'the day channel can be made to fail for the Home capture')
      if (fe.ok) {
        try {
          await p.reload()
          await p.waitForSelector('.app', { timeout: 60_000 })
          // the boot opens a chart (the last one, else the sample) in a tab it shows once computed: Home is pressed once
          // that tab is open, so the boot never takes the view back from Home after the press (run S15-w4-fix1-r1: Home
          // showed at the reload, the sample's tab opened over it, and the well was never seen; the shell's request, §11)
          await p
            .waitForFunction(() => document.querySelectorAll('[role="tablist"][aria-label="Open charts"] [role="tab"]').length >= 2, null, { timeout: 30_000 })
            .catch(() => null)
          if (!(await p.locator('.view-library').count())) await p.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'Home', exact: true }).click()
          const well = p.locator('aside.today .err-well')
          const shown = await well.waitFor({ timeout: 20_000 }).then(
            () => true,
            () => false,
          )
          const t = shown ? ((await well.textContent()) ?? '').replace(/\s+/g, ' ').trim() : ''
          ctx.check(shown && /could not be computed/.test(t) && (await well.locator('button').count()) === 1 && (await p.locator('aside.today .limbs').count()) === 0, `Home: a failed day shows the error well alone, with Try again ("${t}")`)
          // review 1 of S15 wave 3 (the capture failed with no trace): where the well never showed, the fresh instance's
          // page as it stands, so the cause is read from the run and not guessed
          if (!shown) {
            const d = await p.evaluate(() => ({
              url: location.href,
              today: !!document.querySelector('aside.today'),
              library: !!document.querySelector('.view-library'),
              tab: document.querySelector('[role="tablist"][aria-label="Open charts"] [role="tab"][aria-selected="true"]')?.textContent?.trim() ?? null,
              dialogs: [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].map((x) => x.getAttribute('aria-label') ?? x.textContent?.trim().slice(0, 60)),
              view: [...(document.querySelector('.app')?.querySelectorAll('[class*="view-"]') ?? [])].map((x) => [...x.classList].find((c) => c.startsWith('view-'))).slice(0, 4),
              panel: document.querySelector('aside.today')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 240) ?? null,
              busy: document.querySelector('aside.today')?.getAttribute('aria-busy') ?? null,
              body: document.body.textContent?.replace(/\s+/g, ' ').trim().slice(0, 240) ?? '',
            }))
            console.log(`  note Home failed-day capture: ${JSON.stringify(d)}; page errors: ${errors.slice(0, 3).join(' | ') || 'none'}`)
            await ctx.shot('panchanga-today-error-diag', undefined, { page: p, toasts: true })
          }
          // U5 cf2 #16: the well stands right under the panel's head (the panel's own gap), as in the Pañcāṅga view,
          // never at the foot of the stretched column.
          if (shown) {
            const g = await p.locator('aside.today').evaluate((el) => {
              const head = el.querySelector('.today-h').getBoundingClientRect()
              const w = el.querySelector('.err-well').getBoundingClientRect()
              return { gap: Math.round((w.top - head.bottom) * 10) / 10, rowGap: parseFloat(getComputedStyle(el).rowGap), below: Math.round(el.getBoundingClientRect().bottom - w.bottom) }
            })
            ctx.check(Math.abs(g.gap - g.rowGap) <= 0.5, `Home: the error well stands under the head, ${g.gap} px below it (the panel gap ${g.rowGap} px; ${g.below} px of panel below the well)`)
          }
          await ctx.shot('panchanga-today-error', p.locator('aside.today'))
        } finally {
          await fe.restore()
        }
      }
    } finally {
      if (a) await a.close().catch(() => undefined)
      rmSync(ud, { recursive: true, force: true })
    }
  })

  await ctx.step('Home Today and the view under a fixed clock (a fresh instance): the Devanagari line grid after and before sunrise, the now line round the Wednesday note, chip gaps', async () => {
    // A fresh instance (its own throw-away userData): the fixed clock and the label mode stay out of the golden path.
    const ud = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-u5c-')))
    const PACKAGED = process.env['JYOTISH_APP']
    const errors = []
    let a = null
    try {
      a = await electron.launch({
        ...(PACKAGED ? { executablePath: PACKAGED } : {}),
        args: PACKAGED ? [`--user-data-dir=${ud}`, ...LAUNCH_SWITCHES] : [APP_DIR, `--user-data-dir=${ud}`, ...LAUNCH_SWITCHES],
        cwd: APP_DIR,
        env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1' },
        timeout: 60_000,
      })
      const p = await a.firstWindow()
      p.on('pageerror', (e) => errors.push(String(e)))
      p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      p.setDefaultTimeout(20_000)
      const charts = p.getByRole('tablist', { name: 'Open charts' })
      /** Reload under a fixed clock; the boot opens the sample chart (New Delhi). */
      const boot = async (iso) => {
        await p.clock.setFixedTime(new Date(iso))
        await p.reload()
        await p.waitForSelector('.app', { timeout: 60_000 })
        const style = p.getByRole('dialog', { name: 'Choose your chart style' })
        if (await style.waitFor({ timeout: 8_000 }).then(() => true, () => false)) {
          await style.getByRole('button', { name: /^South Indian/ }).click()
          await style.waitFor({ state: 'detached' })
        }
        await p.waitForSelector('figure.chart svg', { timeout: 30_000 })
        await p.evaluate(() => document.fonts.ready)
      }
      const setWin = async (w, h) => {
        await a.evaluate(({ BrowserWindow }, [cw, ch]) => BrowserWindow.getAllWindows()[0].setContentSize(cw, ch), [w, h])
        await p.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, { ww: w, hh: h }, { timeout: 5_000 }).catch(() => undefined)
        await p.waitForTimeout(400)
      }
      const setTheme = async (theme) => {
        const name = theme === 'parchment-dark' ? 'Dark' : 'Light'
        await p.getByRole('button', { name: 'Command palette' }).click()
        const dlg = p.getByRole('dialog', { name: 'Command palette' })
        await dlg.waitFor()
        await dlg.getByRole('combobox').fill(`theme ${name}`)
        await dlg.getByRole('option', { name: new RegExp(`^Theme: ${name}\\s*(,|$)`) }).click()
        await dlg.waitFor({ state: 'detached' })
        // theme.ts writes `data-theme="light" | "dark"` on the root.
        const want = theme === 'parchment-dark' ? 'dark' : 'light'
        await p.waitForFunction((t) => document.documentElement.dataset.theme === t, want, { timeout: 3_000 })
        await p.waitForTimeout(400)
      }
      // The chart's tab (the Home tab is an icon with no text).
      const chartTab = () => charts.getByRole('tab').filter({ hasText: /\S/ }).first()
      const setLabel = async (v) => {
        await chartTab().click()
        await p.getByRole('tablist', { name: 'Workspace' }).getByRole('tab', { name: 'Overview', exact: true }).click()
        await p.getByRole('radiogroup', { name: 'Label language' }).getByRole('radio', { name: v, exact: true }).click()
      }
      const home = async () => {
        await charts.getByRole('tab', { name: 'Home', exact: true }).click()
        await p.locator('aside.today .limbs').waitFor({ timeout: 15_000 })
        await p.waitForFunction(() => !document.querySelector('aside.today[aria-busy="true"]'), undefined, { timeout: 15_000 })
      }
      const view = async () => {
        await chartTab().click()
        await p.getByRole('tablist', { name: 'Workspace' }).getByRole('tab', { name: 'Pañcāṅga', exact: true }).click()
        await p.waitForFunction(() => {
          const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
          return !!root && !root.querySelector('[aria-busy="true"]') && !!root.querySelector('.pv-body .limbs')
        }, undefined, { timeout: 15_000 })
        await p.waitForTimeout(300)
      }
      const nowCase = (tag, n) => {
        // U5 q1 (item 3): the line stands over the note (else the case tests nothing), and crosses no lane text.
        ctx.check(n.length > 0 && n.every((s) => s.pieces > 0 && s.overNote && s.crossed.length === 0), `${tag}: the now line stands over the Favour note and breaks round it and every lane text (${n.map((s) => `${s.where} x ${s.x} over "${s.note}" ${s.overNote}, ${s.pieces} pieces; ${s.crossed.join('; ') || 'none crossed'}`).join(' | ')})`)
      }
      const chipCase = (tag, c, want) => {
        const near = c.filter((q) => q.gap !== null && q.gap < 3)
        const seen = c.filter((q) => q.gap !== null)
        ctx.check(seen.length >= want && near.length === 0, `${tag}: every word chip stands ≥ 3 px from the ink before it (${c.map((q) => `${q.where} "${q.before}" → ${q.chip} ${q.gap === null ? 'leads' : `${q.gap} px`}`).join('; ') || 'no chips'})`)
      }
      const gridCase = (tag, t) => {
        const badInk = t.ink.filter((q) => q.top < 0 || q.bottom < 0)
        ctx.check(t.clipped <= 0, `${tag}: 0 px clipped (${t.clipped} px; ${t.beforeSr ? `before sunrise: "${t.hday}"` : 'after sunrise'})`)
        ctx.check(
          t.deva >= 5 &&
          t.main.every((x) => x > 0 && x % 18 === 0) && t.next.every((x) => x > 0 && x % 15 === 0) && t.limbs.every((x) => Number.isInteger(x)) && t.cal.every((x) => x === 19) && t.chog.every((x) => x === 15) && t.vara.every((x) => x === 18),
          `${tag}: the line grid holds in Devanagari (main ${[...new Set(t.main)].join('/')}, second ${[...new Set(t.next)].join('/')}, rows ${[...new Set(t.limbs)].join('/')}, calendar ${[...new Set(t.cal)].join('/')}, choghaḍiyā head ${t.chog.join('/')}, vāra ${t.vara.join('/')} px; ${t.deva} Devanagari runs in the limbs)`,
        )
        ctx.check(t.ink.length > 0 && badInk.length === 0, `${tag}: every Devanagari run's ink inside the box that clips it (${t.ink.length} runs; least room above ${Math.min(...t.ink.map((q) => q.top))} px, below ${Math.min(...t.ink.map((q) => q.bottom))} px; ${badInk.map((q) => `${q.t} in ${q.clip} ${q.top}/${q.bottom}`).join('; ') || 'none cut'})`)
      }

      // New Delhi, Wednesday 9 December 2026 at 09:00 IST: a Wednesday (no Abhijit: the Favour lane's note), its tithi
      // holding this sunrise and the next (the Vṛddhi chip), two hours after sunrise (the now line over the note).
      await boot('2026-12-09T03:30:00Z')
      await setLabel('IAST')
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWin(w, h)
        await home()
        nowCase(`Home ${w}×${h} Wednesday 09:00`, await p.evaluate(nowCrossFacts))
        chipCase(`Home ${w}×${h} IAST`, await p.evaluate(chipGapFacts), 1)
        await view()
        nowCase(`Pañcāṅga ${w}×${h} Wednesday 09:00`, await p.evaluate(nowCrossFacts))
        chipCase(`Pañcāṅga ${w}×${h} IAST`, await p.evaluate(chipGapFacts), 1)
        await ctx.shot(`panchanga-wed-morning-${w}`, p.locator('.view-panchanga.pv-root .pv-scroll').filter({ visible: true }))
      }
      await setLabel('देवनागरी')
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWin(w, h)
        await view()
        chipCase(`Pañcāṅga ${w}×${h} देवनागरी`, await p.evaluate(chipGapFacts), 1)
        await home()
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await setTheme(theme)
          const tag = `Home ${w}×${h} देवनागरी ${theme}`
          gridCase(tag, await p.evaluate(todayGridFacts))
          chipCase(tag, await p.evaluate(chipGapFacts), 1)
          nowCase(`${tag} Wednesday 09:00`, await p.evaluate(nowCrossFacts))
          await ctx.shot(`panchanga-today-deva-${w}-${theme.replace('parchment-', '')}`, p.locator('aside.today'))
        }
        await setTheme('parchment-light')
      }

      // Before sunrise (00:40 IST on 9 December): the panel shows the Vedic day of 8 December and says so on one more
      // line, the tightest case (U5 q1: 3 px clipped at 1440 × 900 in Devanagari).
      await boot('2026-12-08T19:10:00Z')
      await setLabel('देवनागरी')
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWin(w, h)
        await home()
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await setTheme(theme)
          const tag = `Home ${w}×${h} देवनागरी ${theme} 00:40`
          const t = await p.evaluate(todayGridFacts)
          ctx.check(t.beforeSr && /^Before sunrise on 9 December: the Vedic day of 8 December$/.test(t.hday ?? ''), `${tag}: the before-sunrise line stands ("${t.hday}")`)
          gridCase(tag, t)
          await ctx.shot(`panchanga-today-deva-presunrise-${w}-${theme.replace('parchment-', '')}`, p.locator('aside.today'))
        }
        await setTheme('parchment-light')
      }
      // U5 f2 #13: the view itself before sunrise, at both sizes, light and dark: its head names the Vedic day (8
      // December) and says so on the before-sunrise line, which describes the Day field holding that date; the line
      // whole inside the head (no text cut, nothing past the view's width).
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWin(w, h)
        await view()
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await setTheme(theme)
          const tag = `Pañcāṅga ${w}×${h} देवनागरी ${theme} 00:40`
          const v = await p.evaluate(() => {
            const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
            const head = root?.querySelector('.pv-head')
            const note = head?.querySelector('.hday')
            const date = root?.querySelector('#pv-date')
            if (!root || !head || !note || !date) return null
            const hb = head.getBoundingClientRect()
            const nb = note.getBoundingClientRect()
            return {
              note: note.textContent.trim(),
              described: (date.getAttribute('aria-describedby') ?? '').split(' ').includes(note.id),
              value: date.value,
              h2: head.querySelector('h2.date')?.textContent.trim() ?? '',
              inside: nb.left >= hb.left - 0.5 && nb.right <= hb.right + 0.5 && nb.top >= hb.top - 0.5 && nb.bottom <= hb.bottom + 0.5,
              cut: Math.max(note.scrollWidth - note.clientWidth, note.scrollHeight - note.clientHeight, head.scrollHeight - head.clientHeight),
              over: root.scrollWidth - root.clientWidth,
            }
          })
          ctx.check(
            !!v && /^Before sunrise on 9 December: the Vedic day of 8 December$/.test(v.note) && v.described && v.value === '2026-12-08' && /\b8 December\b/.test(v.h2) && v.inside && v.cut <= 0 && v.over <= 0,
            `${tag}: the view's head names the Vedic day ("${v?.h2}", Day field ${v?.value}) and says so ("${v?.note}", describing the field ${v?.described}), the line inside the head, ${v?.cut} px cut, ${v?.over} px over`,
          )
          await ctx.shot(`panchanga-view-deva-presunrise-${w}-${theme.replace('parchment-', '')}`, p.locator('.view-panchanga.pv-root .pv-head').filter({ visible: true }))
        }
        await setTheme('parchment-light')
      }

      // U5 f2 item 2: Home's Today panel at a polar home place, Tromsø. On the partly polar 2025-11-22 (11:30 CET, between
      // the record's sunrise and sunset) the calendar line keeps the sunset and the day length and says the night is not
      // computed (the whole line was dropped, so Home showed no sunset at all); on 2026-12-20 (no sunrise of its own)
      // the vāra line says so and no sunset line stands, as the Pañcāṅga Sun panel's one Sunrise row. Both sizes, light
      // and dark: the 404 px column holds the whole panel and no value is cut.
      // U5 f3 (blocker): the panel took now only between a record's sunrise and next sunrise, so at 12:00 on 2026-12-20
      // it named Aśvinī, Parigha and Vaṇija (ended 10:25, 03:40, 04:48) as the current limbs under its own 12:00 chip,
      // and at 11:30 on 2025-11-22 it dropped the Horā row, the choghaḍiyā's now line and its ring. The day now holds
      // now by its window (local mean midnight to midnight on a date without a sunrise; from the sunrise for a day
      // without a next one), and Today is the engine's record for now (U5 f4, panchanga §15.14): at 23:50 on the 19th
      // the 20th's day; before the first sunrise after the polar night (2027-01-19 09:00) the 19th's record from local
      // mean midnight, whose limbs hold now, with the engine's message.
      await boot('2025-11-22T10:30:00Z')
      await setLabel('IAST')
      await view()
      {
        const slot = p.locator('.view-panchanga.pv-root .pv-place').filter({ visible: true })
        const input = slot.locator('input[role="combobox"]')
        await input.click()
        await input.fill('Tromsø')
        await slot.locator('[role="option"]').first().waitFor({ timeout: 10_000 })
        await p.keyboard.press('Enter')
        await slot.locator('.linkbtn', { hasText: /^Set as home$/ }).click()
        await slot.locator('.place-src', { hasText: /^Home place$/ }).waitFor({ timeout: 10_000 })
      }
      const tromsoFacts = () =>
        p.evaluate(() => {
          const el = document.querySelector('aside.today')
          const lines = [...el.querySelectorAll('.calline > div')].map((d) => ({ items: [...d.children].map((s) => s.textContent.replace(/\u200b/g, '').replace(/\s+/g, ' ').trim()), cut: d.scrollWidth - d.clientWidth }))
          return {
            w: Math.round(el.getBoundingClientRect().width),
            clipped: el.scrollHeight - el.clientHeight,
            date: el.querySelector('.today-h .date')?.textContent ?? '',
            vara: el.querySelector('.today-h .vara')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
            sunset: lines.find((l) => /^Sunset\b/.test(l.items[0] ?? ''))?.items ?? null,
            lines,
            kalas: el.querySelector('.kalams') ? el.querySelectorAll('.kalams .kal').length : null,
            kalaStates: [...el.querySelectorAll('.kalams .kal .state')].map((x) => x.textContent.trim()),
            raw: /hinduGeometric|\bundefined\b|\bNaN\b|\[object/.test(el.innerText),
            nowChip: el.querySelector('.today-h .now')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
            note: el.querySelector('.today-h .hday')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
            // the notes chip: its label and its title (the engine's messages, one per line)
            chip: el.querySelector('.today-note')?.getAttribute('aria-label') ?? null,
            chipTitle: el.querySelector('.today-note')?.getAttribute('title') ?? null,
            // a day without its scroll says why inline, where the scroll would stand (U5 f4): the engine's SUNRISE_POLAR
            warn: el.querySelector(':scope > .pv-warn')?.textContent.replace(/\u200b/g, '').replace(/\s+/g, ' ').trim() ?? null,
            warnAfterHead: el.querySelector(':scope > .today-h + .pv-warn') !== null,
            // a day without its scroll packs from the top (U5 f4): the class and the gaps between the panel's sections
            nosun: el.classList.contains('nosun'),
            gaps: [...el.children].slice(1).map((x, i) => Math.round(x.getBoundingClientRect().top - el.children[i].getBoundingClientRect().bottom)),
            // the limb's key, its IAST name (the first sa-Latn run of the main line), the main line's text and its end
            // column as `08:39 +1d ends` (the time and the word are sibling elements, with no space in the DOM)
            limbs: [...el.querySelectorAll('.limbs .limb')].map((l) => ({
              k: l.querySelector('.k')?.textContent.trim() ?? '',
              name: l.querySelector('.v .main [lang="sa-Latn"]')?.textContent.trim() ?? '',
              main: l.querySelector('.v .main')?.textContent.replace(/[\s\u200b]+/g, ' ').trim() ?? '',
              end: [...(l.querySelector('.end')?.children ?? [])].map((x) => x.textContent.replace(/[\s\u200b]+/g, ' ').trim()).join(' '),
            })),
            chogNow: el.querySelector('.chog-now')?.textContent.replace(/[\s\u200b]+/g, ' ').trim() ?? null,
            chogCur: [...el.querySelectorAll('.chog-s text.k-t.now')].map((x) => x.textContent.trim()),
            chogRings: el.querySelectorAll('.chog-s rect.cur-o').length,
            // a limb's second-line item broken across lines (`then` / `Mṛgaśirā` at 404 px, U5 f3)
            split: [...el.querySelectorAll('.limbs .next .nowrap')].filter((x) => new Set([...x.getClientRects()].map((r) => Math.round(r.top))).size > 1).map((x) => x.textContent),
          }
        })
      /** A limb's end is after `hhmm` on the day's clock: a later time, or a later date (`+1d`). */
      const endsAfter = (end, hhmm) => {
        const m = /^(\d\d):(\d\d)( \+\d+d)? ends$/.exec(end)
        return !!m && (!!m[3] || `${m[1]}:${m[2]}` > hhmm)
      }
      const limbOf = (t, k) => t.limbs.find((l) => l.k === k) ?? { k, name: '', main: '', end: '' }
      for (const [date, iso] of [
        ['2025-11-22', '2025-11-22T10:30:00Z'],
        ['2026-12-20', '2026-12-20T11:00:00Z'],
        ['2026-12-19-2350', '2026-12-19T22:50:00Z'],
        ['2027-01-19-0900', '2027-01-19T08:00:00Z'],
      ]) {
        if (date !== '2025-11-22') await boot(iso)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWin(w, h)
          await home()
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await setTheme(theme)
            const tag = `Home Today Tromsø ${date} ${w}×${h} ${theme}`
            const t = await tromsoFacts()
            const cut = t.lines.filter((l) => l.cut > 0)
            ctx.check(
              /Tromsø/.test(t.vara) && t.w === 404 && t.clipped <= 0 && cut.length === 0 && !t.raw && t.split.length === 0,
              `${tag}: the home place is Tromsø ("${t.vara}"), the 404 px column holds the panel (${t.w} px, ${t.clipped} px clipped), no line cut (${cut.map((l) => l.items.join(' · ')).join('; ') || 'none'}), no limb item split (${t.split.join('; ') || 'none'}), raw ${t.raw}`,
            )
            // U5 f4: each of these days has no scroll (no sunrise, or no next sunrise), so the panel packs from the top: no
            // gap between its sections over 16 px (the spare height was shared out, voids of 70–270 px)
            ctx.check(t.nosun && t.gaps.length > 1 && Math.max(...t.gaps) <= 16 && Math.min(...t.gaps) >= 0, `${tag}: a day without its scroll packs from the top (nosun ${t.nosun}; gaps ${t.gaps.join(', ')} px, none over 16)`)
            // ...and says why inline, under the head where the scroll would stand: the engine's SUNRISE_POLAR, word for
            // word (W4), not again behind the chip
            const polarHead = {
              '2025-11-22': /^No next sunrise at this place for 2025-11-22: .* are not computed\.$/,
              '2026-12-20': /^No sunrise at this place for 2026-12-20: .* are not computed\.$/,
              '2026-12-19-2350': /^No sunrise at this place for 2026-12-20: .* are not computed\.$/,
              '2027-01-19-0900': /^At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2027-01-19: .* are not computed\.$/,
            }[date]
            ctx.check(
              polarHead.test(t.warn ?? '') && t.warnAfterHead && !/sunrise at this place|no Vedic day is running/.test(t.chipTitle ?? ''),
              `${tag}: the engine's SUNRISE_POLAR inline under the head ("${(t.warn ?? '').slice(0, 90)}…"), not behind the chip ("${t.chip ?? 'no chip'}": "${(t.chipTitle ?? '').slice(0, 60)}")`,
            )
            const limbText = t.limbs.map((l) => `${l.k} "${l.main}" ${l.end}`).join('; ')
            if (date === '2025-11-22') {
              ctx.check(
                /(^|, )22 November 2025$/.test(t.date) && !!t.sunset && t.sunset.length === 3 && /^Sunset \d\d:\d\d$/.test(t.sunset[0]) && /^day (\d+h )?\d+m$/.test(t.sunset[1]) && t.sunset[2] === 'night not computed' && t.kalas === 4,
                `${tag}: the sunset and the day length stand, the night not computed (${t.date}; ${t.sunset?.join(' · ') ?? 'no sunset line'}); ${t.kalas} kālas`,
              )
              // U5 f3: 11:30 lies in the record's window (from the 11:03 sunrise), so what the record computes for it shows
              const hora = limbOf(t, 'Horā')
              ctx.check(
                /^11:30 CET$/.test(t.nowChip) && t.limbs[0]?.k === 'Horā' && /\b\d+ of 12$/.test(hora.main) && endsAfter(hora.end, '11:30') && t.note === null,
                `${tag}: the Horā row leads the limbs ("${hora.main}", ${hora.end}) under the ${t.nowChip} chip; no note (${t.note ?? 'none'})`,
              )
              ctx.check(
                /^now Cala until 11:36\b/.test(t.chogNow ?? '') && t.chogCur.join() === 'Cala' && t.chogRings === 1 && t.kalaStates.length === 4,
                `${tag}: the choghaḍiyā names now ("${t.chogNow}"), its ring on ${t.chogCur.join(', ') || 'no cell'} (${t.chogRings} ring); the kālas carry their state (${t.kalaStates.join(', ')})`,
              )
            } else {
              const day20 = date !== '2027-01-19-0900'
              ctx.check(
                day20
                  ? /(^|, )20 December 2026$/.test(t.date) && t.sunset === null && t.kalas === null && /no sunrise at this place for this date/.test(t.vara)
                  : /(^|, )19 January 2027$/.test(t.date) && /\bVedic day from sunrise 11:44\b/.test(t.vara) && !/no sunrise/.test(t.vara) && t.sunset === null && t.kalas === null,
                `${tag}: the day shown (${t.date}; "${t.vara}"); sunset line ${t.sunset?.join(' · ') ?? 'none'}; kāla grid ${t.kalas ?? 'none'}`,
              )
              if (date === '2026-12-20') {
                // 12:00 CET: Bharaṇī (from 10:25), Śiva (from 03:40), Viṣṭi (Bhadrā, from 04:48), each ending after noon
                const [n, y, k] = ['Nakṣatra', 'Yoga', 'Karaṇa'].map((x) => limbOf(t, x))
                ctx.check(
                  /^12:00 CET$/.test(t.nowChip) && n.name === 'Bharaṇī' && y.name === 'Śiva' && k.name === 'Viṣṭi' && /\sBhadrā$/.test(k.main) && [n, y, k].every((l) => endsAfter(l.end, '12:00')) && t.note === null,
                  `${tag}: the limbs holding ${t.nowChip} (${limbText}); no note (${t.note ?? 'none'})`,
                )
              } else if (date === '2026-12-19-2350') {
                // 23:50 CET on the 19th: past local mean midnight (23:44:10), the 20th's day; the limbs holding 23:50, each
                // ending on the 20th (the day's own date: no day offset)
                const [n, y, k] = ['Nakṣatra', 'Yoga', 'Karaṇa'].map((x) => limbOf(t, x))
                ctx.check(
                  /^23:50 CET$/.test(t.nowChip) && t.note === 'After local mean midnight on 19 December: the day of 20 December' && n.name === 'Aśvinī' && y.name === 'Parigha' && k.name === 'Vaṇija' && [n, y, k].every((l) => /^\d\d:\d\d ends$/.test(l.end)),
                  `${tag}: the 20th's day at ${t.nowChip}, said ("${t.note}"); the limbs holding it (${limbText})`,
                )
              } else {
                // 09:00 CET on 2027-01-19: after local mean midnight, before the 11:44 sunrise, no Vedic day is running
                // (panchanga §15.14's second branch). The requirement updated (U5 f4; §15.14 changed 2026-12-09; W4): the
                // panel showed the date's ordinary record (sunrise 11:44, Maṅgalavāra, the coming day's kāla grid and
                // choghaḍiyā) under a sentence of its own, "Before the sunrise of 19 January: no Vedic day holds now". It
                // now shows the engine's record for the instant, its window from local mean midnight holding now: the
                // limbs holding 09:00, no vāra, no horā, kāla grid or choghaḍiyā, and the engine's SUNRISE_POLAR inline
                // under the head, as its message reads (checked above with the other polar days).
                const [ti, na] = ['Tithi', 'Nakṣatra'].map((x) => limbOf(t, x))
                ctx.check(
                  /^09:00 CET$/.test(t.nowChip) &&
                    t.note === null &&
                    /^Śukla Dvādaśī/.test(ti.main) &&
                    ti.end === '00:11 +1d ends' &&
                    na.name === 'Rohiṇī' &&
                    na.end === '14:24 ends' &&
                    !t.limbs.some((l) => l.k === 'Horā' || l.k === 'Vāra') &&
                    t.chogNow === null &&
                    t.chogRings === 0,
                  `${tag}: ${t.nowChip}, the instant's record (no note: "${t.note ?? ''}"); the limbs holding it (${limbText}); no horā, choghaḍiyā "${t.chogNow ?? ''}"`,
                )
              }
            }
            await ctx.shot(`panchanga-today-tromso-${date}-${w}-${theme.replace('parchment-', '')}`, p.locator('aside.today'))
          }
          await setTheme('parchment-light')
          // The Pañcāṅga view following the clock shows the same record (the same request: the day holding the instant) and
          // says the same; at 09:00 on 2027-01-19 the engine's SUNRISE_POLAR stands inline and the Sunrise row names the
          // date's sunrise as the start of its Vedic day.
          if (date === '2026-12-19-2350' || date === '2027-01-19-0900') {
            await view()
            const want =
              date === '2026-12-19-2350'
                ? { value: '2026-12-20', h2: /(^|, )20 December 2026$/, note: 'After local mean midnight on 19 December: the day of 20 December', warn: /^No sunrise at this place for 2026-12-20: /, sunrise: /^none for this date$/ }
                : { value: '2027-01-19', h2: /(^|, )19 January 2027$/, note: null, warn: /^At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2027-01-19: /, sunrise: /^11:44 starts this date’s Vedic day$/ }
            // the view asks for the day holding the instant: wait until it settles
            await p
              .waitForFunction(
                (val) => {
                  const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
                  return !!root && root.querySelector('#pv-date')?.value === val && !!root.querySelector('.pv-head .vara') && !root.querySelector('[aria-busy="true"]')
                },
                want.value,
                { timeout: 15_000 },
              )
              .catch(() => undefined)
            for (const theme of ['parchment-light', 'parchment-dark']) {
              await setTheme(theme)
              const v = await p.evaluate(() => {
                const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
                const head = root?.querySelector('.pv-head')
                const note = head?.querySelector('.hday')
                const field = root?.querySelector('#pv-date')
                const sun = [...(root?.querySelectorAll('.kv .kv-r') ?? [])].find((x) => x.querySelector('dt')?.textContent.trim() === 'Sunrise')
                return {
                  note: note?.textContent.trim() ?? null,
                  described: !!note && (field?.getAttribute('aria-describedby') ?? '').split(' ').includes(note.id),
                  value: field?.value ?? '',
                  today: root?.querySelector('.pv-today')?.getAttribute('aria-pressed') ?? '',
                  h2: head?.querySelector('h2.date')?.textContent.trim() ?? '',
                  cut: note ? Math.max(note.scrollWidth - note.clientWidth, head.scrollHeight - head.clientHeight) : 0,
                  warn: root?.querySelector('.pv-warn')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
                  sunrise: sun?.querySelector('dd')?.textContent.replace(/[\s\u200b]+/g, ' ').trim() ?? '',
                }
              })
              ctx.check(
                v.today === 'true' && v.value === want.value && want.h2.test(v.h2) && v.note === want.note && (want.note === null || v.described) && v.cut <= 0 && want.warn.test(v.warn) && want.sunrise.test(v.sunrise),
                `Pañcāṅga Tromsø ${date} ${w}×${h} ${theme}: following the clock (${v.today}) the view shows ${v.value} ("${v.h2}") and says "${v.note ?? ''}" (describing the Day field ${v.described}), ${v.cut} px cut; the Sunrise row "${v.sunrise}"; inline "${v.warn.slice(0, 100)}…"`,
              )
              await ctx.shot(`panchanga-view-tromso-${date}-${w}-${theme.replace('parchment-', '')}`, p.locator('.view-panchanga.pv-root .pv-head').filter({ visible: true }))
            }
            await setTheme('parchment-light')
          }
        }
      }
      // U5 q3: a mounted Home panel turns its day when now leaves the day shown. At Tromsø on 22 July 2026 the 21st's day
      // (no sunrise of its own: local mean midnight to local mean midnight) ends at 00:44:10 CEST, and the 22nd's Vedic day
      // begins at its 01:04 sunrise, the first after the midnight sun: between the two no Vedic day is running, and the
      // instant's record is the 22nd's from local mean midnight (panchanga §15.14's second branch). The requirement updated
      // (U5 f4; §15.14 changed 2026-12-09; W4): the panel showed the 22nd's ordinary record with nothing now under a
      // sentence of its own; it now shows the engine's record for the instant, whose limbs hold now, and the engine's
      // message. Booted at 00:30, then the clock moved to 00:45 without a reload (the clock's own minute tick reads it;
      // `visibilitychange` asks for it at once), the panel and the view both show it; at 1440 × 900 and 1280 × 800, light
      // and dark.
      {
        await boot('2026-07-21T22:30:00Z')
        await setWin(1440, 900)
        await home()
        const t0 = await tromsoFacts()
        ctx.check(
          /^00:30 CEST$/.test(t0.nowChip) && /(^|, )21 July 2026$/.test(t0.date) && t0.note === 'Before local mean midnight on 22 July: the day of 21 July',
          `Home Today Tromsø 2026-07-22 00:30 CEST: the 21st's day (${t0.date}), said ("${t0.note}"), under the ${t0.nowChip} chip`,
        )
        await p.clock.setFixedTime(new Date('2026-07-21T22:45:00Z'))
        const hidden = await p.evaluate(() => {
          document.dispatchEvent(new Event('visibilitychange'))
          return document.hidden
        })
        const turned = await p
          .waitForFunction(
            () => {
              const el = document.querySelector('aside.today')
              return !!el && /^00:45 CEST$/.test(el.querySelector('.today-h .now')?.textContent.replace(/\s+/g, ' ').trim() ?? '') && /22 July 2026$/.test(el.querySelector('.today-h .date')?.textContent ?? '') && el.getAttribute('aria-busy') !== 'true'
            },
            undefined,
            { timeout: 15_000 },
          )
          .then(
            () => true,
            () => false,
          )
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await setWin(w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await setTheme(theme)
            const tag = `Home Today Tromsø 2026-07-22 00:45 CEST ${w}×${h} ${theme}, mounted since 00:30`
            const t = await tromsoFacts()
            const cut = t.lines.filter((l) => l.cut > 0)
            ctx.check(
              turned &&
                /^00:45 CEST$/.test(t.nowChip) &&
                /(^|, )22 July 2026$/.test(t.date) &&
                t.note === null &&
                /\bVedic day from sunrise 01:04\b/.test(t.vara) &&
                t.limbs.length === 4 &&
                t.limbs.every((l) => endsAfter(l.end, '00:45')) &&
                !t.limbs.some((l) => l.k === 'Horā') &&
                t.chogNow === null &&
                t.chogRings === 0 &&
                t.kalas === null &&
                t.nosun &&
                t.warnAfterHead &&
                /^At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2026-07-22: .* are not computed\.$/.test(t.warn ?? '') &&
                !/no Vedic day is running/.test(t.chipTitle ?? ''),
              `${tag}: the panel turned to the 22nd (${t.date}; "${t.vara}") without a reload (document.hidden ${hidden}), no note ("${t.note ?? ''}"); the limbs holding 00:45 (${t.limbs.map((l) => `${l.k} "${l.name}" ${l.end}`).join('; ')}); no horā, choghaḍiyā or kāla grid; the engine's message inline ("${(t.warn ?? '').slice(0, 110)}…"), not behind the chip ("${(t.chipTitle ?? '').slice(0, 60)}")`,
            )
            ctx.check(t.w === 404 && t.clipped <= 0 && cut.length === 0 && !t.raw && t.split.length === 0, `${tag}: the 404 px column holds the panel (${t.w} px, ${t.clipped} px clipped), no line cut (${cut.map((l) => l.items.join(' · ')).join('; ') || 'none'}), no limb item split (${t.split.join('; ') || 'none'}), raw ${t.raw}`)
            await ctx.shot(`panchanga-today-tromso-2026-07-22-0045-${w}-${theme.replace('parchment-', '')}`, p.locator('aside.today'))
          }
          await setTheme('parchment-light')
        }
        // The Pañcāṅga view following the clock says the same day and the same note.
        await view()
        const v = await p.evaluate(() => {
          const root = [...document.querySelectorAll('.view-panchanga.pv-root')].find((r) => r.getClientRects().length > 0)
          const head = root?.querySelector('.pv-head')
          return {
            value: root?.querySelector('#pv-date')?.value ?? '',
            today: root?.querySelector('.pv-today')?.getAttribute('aria-pressed') ?? '',
            note: head?.querySelector('.hday')?.textContent.trim() ?? null,
            warn: root?.querySelector('.pv-warn')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
          }
        })
        ctx.check(
          v.today === 'true' && v.value === '2026-07-22' && v.note === null && /^At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2026-07-22: /.test(v.warn),
          `Pañcāṅga Tromsø 2026-07-22 00:45 CEST: following the clock (${v.today}) the view shows ${v.value}, no note ("${v.note ?? ''}"), the engine's message inline ("${v.warn.slice(0, 100)}…"), as Home does`,
        )
        await setWin(1440, 900)
      }
      ctx.check(errors.length === 0, `the fixed-clock instance logged no page error (${errors.slice(0, 3).join(' | ') || 'none'})`)
    } finally {
      if (a) await a.close().catch(() => undefined)
      rmSync(ud, { recursive: true, force: true })
    }
  })
}
