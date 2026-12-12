/**
 * Compare (S3; plan-final §6 S3, docs/spec/redesign/S3.md §10.2): Aṣṭakūṭa matching of the tab's chart with a saved
 * chart, opened from ⌘K "Compare with…".
 * - entry: the route over the tab (no inspector, no time bar), Back focused, nothing computed before a role and a
 *   partner are chosen; the select lists the library less the tab's own chart; Esc returns to the same tab and section;
 * - the pair of TIWARI case study 24 (E11-TOTAL-02: Bhagalpur 1957 as the bride, Chaibasa 1952 as the groom): eight
 *   rows in MC 6.21 order, guṇas 1, 1, 1½, 3, ½, 1, 0, 0 and Total 8 of 36 (the printed score, independent of this
 *   code), every figure and state the engine's own `computeMatch` for the same inputs, the Partial badge, the threshold
 *   named as a convention, the doṣas apart with every enabled exception, and each partner's natal Kuja reference by
 *   reference (the bride's half deep-equal to her chart's own `kuja`);
 * - swapping the roles changes only Varṇa, Vaśya and Gaṇa (1 → 0 each; Total 5) and swaps every Bride and Groom cell;
 * - an unknown birth time (E11-KUJA-DAY-01 with Delhi 1990, E11-VARIES-01): the engine's banner, the card's "birth
 *   time unknown", each fact the day changes marked where it stands (the engine's `MoonProfile.open`) and only those,
 *   a guṇa, the total and a doṣa state in the shared varies mark, and the threshold "at the working moment", only where
 *   the engine says the day changes it (rulings W8, W14, W16: no "varies" word tag), Mars in's words of the day's
 *   houses never marked, a cancellation that never holds "does not apply", a reference not assessed, an undetermined
 *   fact never shown as "no", "absent" or "—", and every "undetermined" in the shared varies mark with the title of an
 *   undetermined fact (ruling W16), its dotted rule read from device pixels; in the Devanagari label mode the open
 *   names' rule at the shared depth (W18), clear of the matras; an open count marked whole and said once, its box
 *   base.css's marked frame (`.tag.vy`) beside its words' own mark, never inside a mark (`countMarks`), the figure on
 *   the frame's baseline (never lifted) and dotted inside the frame, clear of the slash of "10/4" and "2/9" and of the
 *   ring, every box one frame on its row's baseline (`boxRules`);
 * - 1440 and 1280, light and dark, IAST and Devanagari labels and numerals: the shared audits, and the shots; the
 *   layout rules again at DPR 1 (a 1x render), and the notes' figures in the display's numerals;
 * - the keyboard: Back, the role group, the select, the first chip; ← / → swaps the roles and the total is announced;
 * - a partner with no Kuja doṣa from any reference (Mumbai 1988 with Delhi 1990): her half of the Kuja doṣa Basis is the
 *   shared empty value, "—" spoken "none" (W15), never the word "none";
 * - the five seeded charts are deleted again whatever failed, and the label mode, numerals, theme and size restored.
 */

import { readRule, readTagRule, ruleFaults, ruleSaid, tagRuleFaults, tagRuleSaid, varyMarks } from '../lib/varies.mjs'

const SEED = {
  bhagalpur: 'Bhagalpur 1957',
  chaibasa: 'Chaibasa 1952',
  unknown: 'Delhi 1992, time unknown',
  delhi: 'Delhi 1990',
  // No Kuja doṣa from the Lagna (10th), the Moon (6th) or Venus (11th): the engine's Kuja basis half is `-`.
  clear: 'Mumbai 1988',
}
const NAMES = Object.values(SEED)
const KOOTA_ORDER = ['Varṇa', 'Vaśya', 'Tārā', 'Yoni', 'Grahamaitrī', 'Gaṇa', 'Bhakūṭa', 'Nāḍī']
const KOOTA_KEYS = ['varna', 'vashya', 'tara', 'yoni', 'grahaMaitri', 'gana', 'bhakoot', 'nadi']
/** The panel titles in every label mode: the IAST name, then its Devanagari gloss (the title grammar of every view). */
const TITLES = ['Aṣṭakūṭa अष्टकूट', 'Doṣa दोष', 'Kuja doṣa कुज दोष']
const titleLangs = (x) => x.langs.length === 2 && x.langs[0].endsWith(':sa-Latn') && x.langs[1].endsWith(':sa-Deva:gloss')
/** The condition every Bhakūṭa exception shares (S3 §3.7; compatibility §3.2: each row is `nadiShuddhi and …`). */
const BHAKOOT_NOTE = 'Each exception counts only when the nāḍīs differ (Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.32).'

/** In the page: save the five charts, Chaibasa with a snapshot whose Gaṇa table is the Daivajña-manohara's. */
async function seedCharts(SEED) {
  const api = window.jyotish
  const s = (await api.getSettings()).value
  const d = (await api.getDefaultSettings()).value
  const place = (name, lat, lon) => ({ name, lat, lon, elevation: 0, tz: 'Asia/Kolkata', countryCode: 'IN' })
  const mk = (name, p, y, mo, da, h, mi, extra = {}) => ({ name, dateTime: { year: y, month: mo, day: da, hour: h, minute: mi, second: 0 }, place: p, timeMode: 'zone', offsetChoice: null, ...extra })
  const delhi = place('Delhi', 28.61, 77.21)
  const dm = structuredClone(s.calc)
  dm.matching.ashtakoota.ganaTable = 'daivajnaManohara'
  const jobs = [
    [mk(SEED.bhagalpur, place('Bhagalpur', 25.2445, 86.9718), 1957, 10, 16, 4, 38), s.calc],
    [mk(SEED.chaibasa, place('Chaibasa', 22.552, 85.807), 1952, 12, 17, 3, 36), dm],
    [mk(SEED.unknown, delhi, 1992, 1, 8, 12, 0, { timeKnown: false }), s.calc],
    [mk(SEED.delhi, delhi, 1990, 3, 15, 14, 30), s.calc],
    [mk(SEED.clear, place('Mumbai', 19.076, 72.8777), 1988, 1, 4, 10, 0), s.calc],
  ]
  const out = []
  for (const [input, settings] of jobs) {
    const r = await api.computeChart({ input, settings: s.calc })
    if (!r.ok) {
      out.push(`${input.name}: ${r.error.message}`)
      continue
    }
    const t = r.value.time
    const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
    const sv = await api.saveChart({ input, resolved, settings })
    if (!sv.ok) out.push(`${input.name}: ${sv.error.message}`)
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  return { errors: out, defaults: same(s.calc.matching, d.calc.matching) && same(s.calc.core?.ayanamsa, d.calc.core?.ayanamsa) }
}

/** In the page: the engine's own match and charts for two saved charts, by name, under the current settings. */
async function engineMatch([brideName, groomName]) {
  const api = window.jyotish
  const list = (await api.listCharts()).value
  const s = (await api.getSettings()).value.calc
  const load = async (n) => (await api.loadChart(list.find((c) => c.name === n).id)).value.input
  const bi = await load(brideName)
  const gi = await load(groomName)
  const m = await api.computeMatch({ bride: bi, groom: gi, settings: s })
  const cb = await api.computeChart({ input: bi, settings: s })
  const cg = await api.computeChart({ input: gi, settings: s })
  const warn = (c) => (c.ok ? c.value.warnings.filter((w) => w.severity !== 'info').map((w) => ({ code: w.code, message: w.message })) : [])
  return {
    err: m.ok ? null : m.error.message,
    match: m.ok ? m.value : null,
    brideKujaSame: m.ok && cb.ok && JSON.stringify(m.value.kuja.bride) === JSON.stringify(cb.value.kuja),
    groomKujaSame: m.ok && cg.ok && JSON.stringify(m.value.kuja.groom) === JSON.stringify(cg.value.kuja),
    brideWarnings: warn(cb),
    groomWarnings: warn(cg),
    // The bride's unknown-time record (UT-5, UT-7): the open keys and the day's Moon signs, for her card's Moon line.
    brideDay: cb.ok && cb.value.unknownTime ? { keys: cb.value.indeterminate ?? [], moonSigns: cb.value.unknownTime.moonSigns.map((x) => x.value) } : null,
  }
}

/** In the page: everything the view shows, as text. */
function readCompare() {
  const v = document.querySelector('.view-compare')
  if (!v) return null
  const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  /** An element's drawn text: its screen-reader-only words left out. */
  const seen = (el) => {
    const x = el.cloneNode(true)
    for (const h of x.querySelectorAll('.visually-hidden')) h.remove()
    return t(x)
  }
  /**
   * A cell's drawn text without its tags (a mark's words for a screen reader, ", varies with birth time", left out: the
   * check is of what the reader sees), the tags (none is left in the tables: rulings W14, W16), and its varies marks
   * (`.vy`): each one's drawn text, title and spoken words. An open count's box (`.cmp-nm.tag.vy`, Compare.tsx
   * `CountBox`) is base.css's marked frame: data, not a tag, and read with its count (`countMarks`).
   */
  const cell = (td) => {
    const c = td.cloneNode(true)
    const tags = [...c.querySelectorAll('.tag:not(.cmp-nm)')].map((x) => {
      const s = t(x)
      x.remove()
      return s
    })
    const marks = [...c.querySelectorAll('.vy:not(.cmp-nm)')].map((x) => ({ text: seen(x), title: x.getAttribute('title') ?? '', spoken: t(x.querySelector(':scope > .sr-text')) }))
    return { text: seen(c), tags, marks }
  }
  /**
   * The open count of a Between cell or the Bhakūṭa doṣa Basis (`.cmp-bt`; ruling W8), as one fact: its drawn text;
   * `whole`: every part of it in a mark; `box`: its box base.css's marked frame (`.cmp-nm.tag.vy`); `apart`: each mark
   * holds only what it marks (no box or mark inside a mark: base.css rules an inline mark as a background of its own
   * box, which ran under a box inside it and across the 6 px beside it, QA finS3-f2-pre 58); each mark's title; the
   * spoken words for a screen reader and whether they close the count (`last`: the last mark's last child). Empty when
   * the count is certain.
   */
  const countMarks = (td) => {
    const bt = td?.querySelector('.cmp-bt')
    const marks = bt ? [...bt.children].filter((x) => x.matches('.vy')) : []
    if (!marks.length) return []
    return [
      {
        text: seen(bt),
        whole: [...bt.children].every((x) => x.matches('.vy')),
        box: !!bt.querySelector(':scope > .cmp-nm.tag.vy'),
        apart: marks.every((x) => !x.querySelector('.vy, .cmp-nm')),
        titles: marks.map((x) => x.getAttribute('title') ?? ''),
        spoken: [...bt.querySelectorAll('.sr-text')].map(t),
        last: !!marks.at(-1)?.lastElementChild?.matches('.sr-text'),
      },
    ]
  }
  const kt = v.querySelector('.cmp-kt table')
  const rows = [...(kt?.querySelectorAll('tbody tr') ?? [])].map((tr) => {
    const c = [...tr.children]
    const g = cell(c[4])
    return {
      name: t(c[0]),
      bride: seen(c[1]),
      groom: seen(c[2]),
      // The parts of the Bride and Groom cells marked open by an unknown birth time (`.vy`, the cards' grammar).
      brideOpen: [...c[1].querySelectorAll('.vy')].map(seen),
      groomOpen: [...c[2].querySelectorAll('.vy')].map(seen),
      // the marks of the cells that state a Moon fact (Bride, Groom); a count's are `betweenOpen`, a guṇa figure's `gunasMarks`
      openTitles: c.slice(1, 3).flatMap((x) => [...x.querySelectorAll('.vy')]).map((x) => x.getAttribute('title') ?? ''),
      openSpoken: c.slice(1, 3).flatMap((x) => [...x.querySelectorAll('.vy > .sr-text')]).map(t),
      // The Between cell's open count: one open fact, its box the marked frame and its words a mark beside it (`countMarks`).
      betweenOpen: countMarks(c[3]),
      // the box's drawn figure (an open box speaks it from a visually hidden copy)
      box: c[3]?.querySelector('.cmp-nm') ? seen(c[3].querySelector('.cmp-nm')) : '',
      // Drawn text: a marked count's words for a screen reader (", varies with birth time") are left out.
      between: seen(c[3]),
      gunas: g.text,
      gunasTags: g.tags,
      gunasMarks: g.marks,
      max: t(c[5]),
      rule: t(c[6]),
      langs: [...tr.querySelectorAll('[lang]')].map((x) => `${t(x)}:${x.getAttribute('lang')}`),
    }
  })
  const groups = []
  for (const tr of v.querySelectorAll('.cmp-ds tbody tr')) {
    const cells = [...tr.children].map(cell)
    // The Basis names marked open by an unknown birth time (`.vy`, the Aṣṭakūṭa cells' grammar for the same classes), and
    // Bhakūṭa's open count as one fact, as its Between cell is read (`countMarks`).
    const bs = tr.children[1]
    const basisOpen = bs?.querySelector('.cmp-bt') ? countMarks(bs).map((x) => x.text) : [...(bs?.querySelectorAll('.vy') ?? [])].map(seen)
    if (tr.classList.contains('dosha')) groups.push({ name: cells[0].text, basis: cells[1].text, basisOpen, basisCount: countMarks(bs), state: cells[2].text, stateTags: cells[2].tags, stateMarks: cells[2].marks, rule: cells[3].text, exc: [], note: null, off: null })
    else if (tr.classList.contains('exc')) groups.at(-1)?.exc.push({ label: cells[0].text, state: cells[1].text, tags: cells[1].tags, marks: cells[1].marks, rule: cells[2].text })
    // the condition every listed exception shares (S3 §3.7: Bhakūṭa's "the nāḍīs differ"), a muted row under them
    else if (tr.classList.contains('note') && groups.length) groups[groups.length - 1].note = cells[0].text
    else if (tr.classList.contains('off') && groups.length) groups[groups.length - 1].off = cells[0].text
  }
  const halves = [...v.querySelectorAll('.cmp-kh')].map((h) => ({
    title: t(h.querySelector('h3')),
    rows: [...h.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map(cell)),
    // the drawn text (a marked "undetermined" is spoken ", varies with birth time" after it, which is not drawn)
    lines: [...h.querySelectorAll('.cmp-rules li')].map(seen),
  }))
  const cards = [...v.querySelectorAll('.cmp-card')].map((c) => ({
    role: t(c.querySelector('h2')),
    name: t(c.querySelector('.cmp-name')),
    own: !!c.querySelector('.cmp-head .tag'),
    birth: t(c.querySelector('.cmp-head .h-note')),
    facts: cell(c.querySelector('.factline') ?? document.createElement('p')),
    // The Moon line's facts, each with the parts marked open by an unknown birth time (`.vy`), their titles and spoken words.
    items: [...c.querySelectorAll('.factline > .f')].map((f) => ({
      text: seen(f),
      open: [...f.querySelectorAll('.vy')].map(seen),
      titles: [...f.querySelectorAll('.vy')].map((x) => x.getAttribute('title') ?? ''),
      spoken: [...f.querySelectorAll('.vy > .sr-text')].map(t),
    })),
    warn: [...c.querySelectorAll('.pv-warn li')].map(t),
  }))
  // The panel titles: the visible words, and each run's language.
  const titles = [...v.querySelectorAll('.cmp-kt .cmp-head h2, .cmp-ds .cmp-head h2, .cmp-kj .cmp-head h2')].map((h) => ({
    text: seen(h),
    spoken: t(h),
    langs: [...h.querySelectorAll('[lang]')].map((x) => `${t(x)}:${x.getAttribute('lang')}${x.classList.contains('deva-gloss') ? ':gloss' : ''}`),
  }))
  const select = v.querySelector('#cmp-partner')
  const tot = kt?.querySelector('tfoot .tot')
  return {
    rows,
    total: tot ? cell(tot).text : '',
    totalTags: tot ? cell(tot).tags : [],
    totalMarks: tot ? cell(tot).marks : [],
    doshaNote: t(v.querySelector('.cmp-ds .cmp-head .h-note')),
    totalMax: t(kt?.querySelector('tfoot td.t3')),
    partial: t(kt?.querySelector('tfoot .badge')),
    threshold: t(kt?.querySelector('tfoot .cmp-th')),
    footNote: t(v.querySelector('.cmp-foot')),
    groups,
    halves,
    cards,
    titles,
    banner: [...v.querySelectorAll('.cmp-results > .pv-warn li')].map(t),
    chips: [...v.querySelectorAll('.cmp-conv .cv')].map(t),
    well: t(v.querySelector('.empty-well')),
    err: t(v.querySelector('.err-well')),
    stale: !!v.querySelector('.cmp-results.stale'),
    busy: v.querySelector('.cmp-results')?.getAttribute('aria-busy') === 'true',
    options: [...(select?.options ?? [])].filter((o) => o.value !== '').map((o) => o.textContent.trim()),
    chosen: select?.selectedOptions[0]?.textContent.trim() ?? '',
  }
}

/**
 * In the page: the Compare layout rules no shared audit covers, over every row and callout on screen (a property of the
 * whole view in each state, not of chosen cells):
 * - fit: every table cell's content inside its padding box (a nowrap cell would otherwise run into its neighbour);
 * - baseline: the 12 px text of a row (a table row, a card's fact line) on one baseline: text of one size and face has
 *   one content box, so equal box bottoms are equal baselines (a badge or an icon-led word box lifted the text 1 px);
 *   a cell that breaks onto more lines is compared by its first line. Every text is read where it is painted, an open
 *   count's figure included: base.css's marked frame (`.tag.vy`, W18) lifts a Latin word code 1 px (`top: -1px`, the g
 *   of `Vg`), never a figure (`.num`, which keeps its row's baseline: QA finS3-q1, "2/9" painted 1 px over "Sampat"),
 *   so a lifted figure is a baseline fault here as in `boxRules`;
 * - widow: no note, rule line or foot ends with one word alone on its last line (a word: what lies between two places
 *   the line may break, so "p. 103)" in its no-break span is one word);
 * - split: no data run of a note, rule line or foot drawn on two lines (S3 §3.3, §11 U5): a duration with its units and
 *   direction ("D10 4 min 19 s before", "±5 min"), an ISO date, a clock time with its zone, read from the drawn text
 *   with a figure joined to its unit by either space, U+0020 or the engine's U+00A0 (`spanText`), since the check is
 *   of what the reader sees, not of how the renderer found the run (Wave 2C: "D10" / "4 min 19 s before" at 1280);
 * - basis: a doṣa's Basis names in the ink of the Aṣṭakūṭa's Bride and Groom cells (the same data), and only the term
 *   after Bhakūṭa's boxed count, and a Kuja half's empty value ("—", W15), in text-3 (the Between grammar; a "no").
 */
/**
 * In the page: the boxed count matched by `sel` (`.cmp-nm`, the Between cell's and the Bhakūṭa Basis's), read as
 * lib/varies.mjs `tagMarks` reads a tag, for `readTagRule`: its frame (the border box), its code (an open box's
 * `aria-hidden` figure, else the box) with its drawn text's box and baseline (a zero-size inline block's top inside it,
 * which moves with the code's paint offset), the code's ink and decoration, the frame's fill and decoration, and whether
 * the code is in the third text ink; and where the frame lays out: its own baseline (a zero-size inline block before
 * the code, in the frame's line), the row's (one in the row's first cell, the Kūṭa or doṣa name) and the frame's
 * margin box against that row's 16 px line.
 */
function readBox(sel) {
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const box = document.querySelector(sel)
  if (!box) return null
  const code = box.querySelector(':scope > [aria-hidden="true"]') ?? box
  const rg = document.createRange()
  rg.selectNodeContents(code)
  const b = { left: Infinity, right: -Infinity }
  for (const q of rg.getClientRects()) if (q.width > 0) [b.left, b.right] = [Math.min(b.left, q.left), Math.max(b.right, q.right)]
  const probe = (parent, before) => {
    const z = document.createElement('i')
    Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
    parent.insertBefore(z, before)
    const y = z.getBoundingClientRect().top
    z.remove()
    return y
  }
  const base = probe(code, null)
  const frameBase = probe(box, box.firstChild)
  const first = box.closest('tr')?.children[0]
  const rowBase = first ? probe(first, first.firstChild) : null
  const grey = document.createElement('span')
  grey.style.color = 'var(--text-3)'
  box.appendChild(grey)
  const text3 = rgb(getComputedStyle(grey).color)
  grey.remove()
  const f = box.getBoundingClientRect()
  const fs = getComputedStyle(box)
  const cs = getComputedStyle(code)
  const ink = rgb(cs.color)
  const shown = code.cloneNode(true)
  for (const h of shown.querySelectorAll('.visually-hidden')) h.remove()
  return {
    open: box.matches('.tag.vy'),
    deva: code.matches(".deva, [lang='hi'], [lang='sa'], [lang='sa-Deva']"),
    text: (shown.textContent ?? '').replace(/\s+/g, ' ').trim(),
    l: b.left,
    r: b.right,
    base,
    top: f.top,
    bottom: f.bottom,
    height: Math.round(f.height * 100) / 100,
    frameBase,
    rowBase,
    marginTop: f.top - parseFloat(fs.marginTop),
    marginBottom: f.bottom + parseFloat(fs.marginBottom),
    ink,
    surf: rgb(fs.backgroundColor),
    grey: ink.join() === text3.join(),
    line: cs.textDecorationLine,
    style: cs.textDecorationStyle,
    skip: cs.textDecorationSkipInk,
    offset: cs.textUnderlineOffset,
    tagLine: code === box ? 'none' : fs.textDecorationLine,
    boxLine: fs.textDecorationLine,
  }
}

function layoutAudit() {
  const v = document.querySelector('.view-compare')
  const out = { fit: [], baseline: [], widow: [], split: [], basis: [], n: { cells: 0, rows: 0, notes: 0, runs: 0, basis: 0 } }
  if (!v) return out
  const t = (el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()
  const textNodes = (root) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const a = []
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim()) a.push(n)
    return a
  }
  const rangeOf = (n) => {
    const r = document.createRange()
    r.selectNodeContents(n)
    return r
  }
  /**
   * What a cell draws: the boxes of its own children (a badge, a boxed count, an icon) and of every text it shows, as
   * `Range.getBoundingClientRect` over the cell counts them, less the words for a screen reader only (`SrText`, e.g.
   * an open cell's ", varies with birth time"): those are laid out at full width inside a clipped 1 px box and never
   * drawn, so they are no part of the content a cell must hold (the baseline check below skips them for that reason).
   */
  const drawn = (cell) => {
    const rects = []
    for (const ch of cell.children) if (!ch.closest('.visually-hidden')) rects.push(...ch.getClientRects())
    for (const n of textNodes(cell)) if (!n.parentElement.closest('.visually-hidden')) rects.push(...rangeOf(n).getClientRects())
    const seen = rects.filter((rc) => rc.width > 0 || rc.height > 0)
    return seen.length ? { left: Math.min(...seen.map((rc) => rc.left)), right: Math.max(...seen.map((rc) => rc.right)) } : null
  }
  for (const cell of v.querySelectorAll('.ptable th, .ptable td')) {
    if (!cell.textContent.trim() || !cell.getClientRects().length) continue
    out.n.cells += 1
    const cs = getComputedStyle(cell)
    const r = cell.getBoundingClientRect()
    const c = drawn(cell)
    if (!c) continue
    const left = r.left + parseFloat(cs.paddingLeft)
    const right = r.right - parseFloat(cs.paddingRight)
    if (c.left < left - 0.5 || c.right > right + 0.5) out.fit.push(`"${t(cell).slice(0, 40)}" ${c.left.toFixed(1)}–${c.right.toFixed(1)} outside ${left.toFixed(1)}–${right.toFixed(1)}`)
  }
  for (const row of v.querySelectorAll('.ptable tr, .factline')) {
    const faces = new Map()
    for (const part of row.matches('tr') ? [...row.children] : [row]) {
      const here = new Map()
      for (const n of textNodes(part)) {
        // Words for a screen reader only (`SrText`: an open fact's ", varies with birth time") are not drawn.
        if (n.parentElement.closest('.visually-hidden')) continue
        const cs = getComputedStyle(n.parentElement)
        if (cs.fontSize !== '12px') continue
        const face = cs.fontFamily.split(',')[0].trim()
        for (const rc of rangeOf(n).getClientRects()) {
          if (rc.width === 0) continue
          if (!here.has(face)) here.set(face, [])
          here.get(face).push({ b: rc.bottom, s: n.textContent.trim().slice(0, 16) })
        }
      }
      // The cell's first line: its boxes within 4 px of its highest bottom (lines are 16 px or more apart).
      for (const [face, list] of here) {
        const top = Math.min(...list.map((x) => x.b))
        if (!faces.has(face)) faces.set(face, [])
        faces.get(face).push(...list.filter((x) => x.b < top + 4))
      }
    }
    for (const list of faces.values()) {
      if (list.length < 2) continue
      out.n.rows += 1
      const lo = Math.min(...list.map((x) => x.b))
      const hi = Math.max(...list.map((x) => x.b))
      if (hi - lo > 0.5) out.baseline.push(`"${t(row).slice(0, 48)}": ${list.map((x) => `${x.s}@${x.b.toFixed(2)}`).join(', ')}`)
    }
  }
  for (const li of v.querySelectorAll('.pv-warn li, .cmp-rules li, .cmp-foot, .cmp-conv-detail p, .cmp-conv-detail li')) {
    if (!li.getClientRects().length) continue
    out.n.notes += 1
    // Words: runs between breakable spaces (an ordinary space outside a no-break span), each placed by its first letter.
    const words = []
    let cur = null
    for (const n of textNodes(li)) {
      const keep = !!n.parentElement.closest('.nowrap') || getComputedStyle(n.parentElement).whiteSpace === 'nowrap'
      for (let i = 0; i < n.textContent.length; i++) {
        const ch = n.textContent[i]
        if (/[ \t\n]/.test(ch) && !keep) {
          cur = null
          continue
        }
        if (!cur) {
          const r = document.createRange()
          r.setStart(n, i)
          r.setEnd(n, i + 1)
          const rc = r.getClientRects()[0]
          cur = { w: '', top: rc ? Math.round(rc.top) : null }
          words.push(cur)
        }
        cur.w += ch
      }
    }
    const placed = words.filter((w) => w.top !== null)
    const tops = [...new Set(placed.map((w) => w.top))].sort((a, b) => a - b)
    const last = placed.filter((w) => w.top === tops.at(-1))
    if (tops.length > 1 && last.length === 1) out.widow.push(`"${last[0].w}" alone on the last line of "${t(li).slice(0, 60)}…"`)
    // Split: the drawn text with each letter's line (white space has none), and every data run's letters on one line.
    let text = ''
    const line = []
    for (const n of textNodes(li)) {
      if (n.parentElement.closest('.visually-hidden')) continue
      for (let i = 0; i < n.textContent.length; i++) {
        const ch = n.textContent[i]
        text += ch
        if (/\s/.test(ch)) {
          line.push(null)
          continue
        }
        const r = document.createRange()
        r.setStart(n, i)
        r.setEnd(n, i + 1)
        const rc = r.getClientRects()[0]
        line.push(rc ? Math.round(rc.top) : null)
      }
    }
    const DIG = '[0-9०-९]'
    const SP = '[  ]'
    const RUN = new RegExp(
      String.raw`(?:D${DIG}+ )?±?${DIG}+${SP}(?:h|min|s)\b(?:${SP}${DIG}+${SP}(?:min|s)\b)*(?: (?:after|before)\b)?|${DIG}{4}-${DIG}{2}-${DIG}{2}|${DIG}{1,2}:${DIG}{2}(?::${DIG}{2})?(?: \(UTC[+−-]${DIG}{2}:${DIG}{2}(?::${DIG}{2})?\))?`,
      'g',
    )
    for (const m of text.matchAll(RUN)) {
      out.n.runs += 1
      const lines = new Set(line.slice(m.index, m.index + m[0].length).filter((x) => x !== null))
      if (lines.size > 1) out.split.push(`"${m[0].replace(/\s/g, ' ')}" on ${lines.size} lines in "${t(li).slice(0, 60)}…"`)
    }
  }
  const ink = (n) => getComputedStyle(n.parentElement).color
  // The Bride and Groom cells' ink: a plain name's, and an open one's (`.vy`: an unknown birth day changes it), each
  // the ink the doṣa Basis writes the same kind of name in.
  const cellInk = (open) => {
    for (const td of v.querySelectorAll('.cmp-kt tbody td:nth-child(2), .cmp-kt tbody td:nth-child(3)'))
      for (const n of textNodes(td)) if (!!n.parentElement.closest('.vy') === open) return ink(n)
    return null
  }
  const text2 = cellInk(false)
  const openInk = cellInk(true)
  const maxCell = v.querySelector('.cmp-kt tbody tr td.t3')
  const text3 = maxCell && textNodes(maxCell)[0] ? ink(textNodes(maxCell)[0]) : null
  // The empty value (W15, the shared None of components/ui.tsx: "—" in text-3, the ink of a "no", and its spoken "none")
  // of a Kuja Basis half with no reference in the set is no name: text-3, as every view draws it.
  const isNone = (n) => n.parentElement.closest('span.t3')?.querySelector(':scope > [aria-hidden="true"]')?.textContent === '—'
  for (const tr of v.querySelectorAll('.cmp-ds tbody tr.dosha')) {
    const td = tr.children[1]
    const box = td?.querySelector('.cmp-nm')
    for (const n of td ? textNodes(td) : []) {
      if (box?.contains(n)) continue
      out.n.basis += 1
      const want = box || isNone(n) ? text3 : n.parentElement.closest('.vy') ? openInk : text2
      if (ink(n) !== want) out.basis.push(`${t(tr.children[0])} "${n.textContent.trim()}" in ${ink(n)}, not ${want}`)
    }
  }
  return out
}

/**
 * In the page: every "undetermined" the tables and the Kuja cancellation lines draw (ruling W16), in document order,
 * each with the mark around it (its closest `.vy`, or none): where it stands (a doṣa Basis, a doṣa or exception State,
 * a Kuja half's table, a cancellation line), the mark's drawn text, title and spoken words, and its ink, rule and
 * weight; the same of an open Bride or Groom cell (the cards' grammar for an open fact, the inspector's for the same
 * word); and how many of the old state boxes (`.st-un`, plain text-2 at 500 with a title of their own) are left.
 */
function readUndetermined() {
  const v = document.querySelector('.view-compare')
  const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const seen = (el) => {
    const x = el.cloneNode(true)
    for (const h of x.querySelectorAll('.visually-hidden')) h.remove()
    return t(x)
  }
  const look = (el) => {
    const cs = getComputedStyle(el)
    return { ink: cs.color, weight: cs.fontWeight, rule: `${cs.textDecorationLine} ${cs.textDecorationStyle} ${cs.textDecorationThickness} ${cs.textUnderlineOffset}` }
  }
  const list = []
  const w = document.createTreeWalker(v, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement
    if (!/\bundetermined\b/.test(n.textContent) || el.closest('.visually-hidden') || !el.closest('.ptable, .cmp-rules')) continue
    const m = el.closest('.vy')
    list.push({
      where: el.closest('.cmp-rules') ? 'rule' : el.closest('.cmp-kh') ? 'kuja' : el.closest('td.basis') ? 'basis' : 'state',
      word: m ? seen(m) : n.textContent.trim(),
      mark: !!m,
      title: (m ?? el.closest('[title]'))?.getAttribute('title') ?? '',
      spoken: t(m?.querySelector(':scope > .sr-text')),
      ...look(m ?? el),
    })
  }
  const open = v.querySelector('.cmp-kt tbody td .vy')
  return { list, old: v.querySelectorAll('.st-un').length, open: open ? { title: open.getAttribute('title') ?? '', ...look(open) } : null }
}

/**
 * The "undetermined" words the engine's nulls give the view, in document order (S3 §4.3, §4.4): the Kuja doṣa Basis
 * after each reference the engine marks `?` and has not left out as unavailable, each doṣa and exception State that is
 * null, and per Kuja half and reference an In the set (not for an unavailable reference, whose cell says "not
 * assessed") and a Cancelled (whenever it is in or may be in the set) that is null; then that half's cancellation lines
 * whose rule holds for part of the day (`holds` 'sometimes', not applying, with some reference ever in the set).
 */
function undeterminedOf(m) {
  const out = []
  for (const d of m.doshas) {
    if (d.ruleId === 'DOSHA-KUJA')
      d.basis.split('/').forEach((h, i) => {
        for (const tok of h.split(',')) if (tok.endsWith('?') && !m.kuja[i === 0 ? 'bride' : 'groom'].unavailable.includes(tok.slice(0, -1))) out.push('basis undetermined')
      })
    if (d.present === null) out.push('state undetermined')
    for (const x of d.exceptions) if (x.applies === null) out.push('state undetermined')
  }
  for (const r of ['bride', 'groom']) {
    const k = m.kuja[r]
    for (const ref of k.references) {
      const x = k.byReference[ref]
      if (!k.unavailable.includes(ref) && x.inSet === null) out.push('kuja undetermined')
      if (x.inSet !== false && x.cancelled === null) out.push('kuja cancellation undetermined')
    }
    const noneInSet = k.references.every((ref) => k.byReference[ref].inSet === false)
    for (const c of k.cancellations) if (!c.applies && !noneInSet && c.holds === 'sometimes') out.push('rule undetermined')
  }
  return out
}

/** A message as text to compare: typographic quotes made plain, and every white space run (the engine's no-break spaces
 *  in "3 min 30 s" among them, which `readCompare` collapses) one space. */
const curlyFree = (s) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()
const ORD = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const houses = (hs) => (hs.length <= 1 ? ORD(hs[0]) : `${hs.slice(0, -1).map(ORD).join(', ')} or ${ORD(hs.at(-1))}`)
const points = (x) => `${Math.floor(x) === 0 && x % 1 ? '' : Math.floor(x)}${x % 1 ? '½' : ''}`
const tri = (v, yes, no, unknown) => (v === true ? yes : v === false ? no : unknown)

/**
 * The Kuja half the engine's `KujaResult` should read as, row by row (S3 §4.4), English labels. Mars in is the day's
 * houses in words with nothing after them (it carried a "varies" tag; the words already say what the day gives, and no
 * moment of it changes them: ruling W14), and a reference out of the set has the empty value "—".
 */
function kujaRowsOf(k) {
  const FROM = { As: 'Lagna', Mo: 'Moon', Ve: 'Venus' }
  return k.references.map((ref) => {
    const r = k.byReference[ref]
    const unavailable = k.unavailable.includes(ref)
    const cancelled = r.inSet === false ? '—' : r.cancelled === true ? (unavailable ? 'yes, whatever the house' : 'yes') : r.cancelled === false ? 'no' : 'cancellation undetermined'
    const inSet = tri(r.inSet, 'yes', 'no', 'undetermined')
    return unavailable ? [FROM[ref], 'not assessed (birth time unknown)', cancelled].join(' | ') : [FROM[ref], houses(r.houses), inSet, cancelled].join(' | ')
  })
}
const shownKujaRows = (h) => h.rows.map((cells) => cells.map((c) => `${c.text}${c.tags.length ? ` [${c.tags.join(' ')}]` : ''}`).join(' | '))

/**
 * In the page: each muted row that states the condition a doṣa's listed exceptions share (`tr.note`, S3 §3.7), with
 * where it stands (the doṣa row above its run of exception rows, how many, and the row after it), how many lines its
 * text takes (its inline boxes clustered by their vertical middles, 6 px apart or more being another line), its type
 * and ink, the columns it spans, and its width against the table's; and the ink of text-3 (the Max cells') to compare.
 */
function noteRows() {
  const v = document.querySelector('.view-compare')
  const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const maxCell = v?.querySelector('.cmp-kt tbody tr td.t3')
  const rows = [...(v?.querySelectorAll('.cmp-ds tbody tr.note') ?? [])].map((tr) => {
    const td = tr.firstElementChild
    const r = document.createRange()
    r.selectNodeContents(td)
    const mids = [...r.getClientRects()]
      .filter((q) => q.width > 0 && q.height > 0)
      .map((q) => (q.top + q.bottom) / 2)
      .sort((a, b) => a - b)
    const lines = mids.length ? 1 + mids.slice(1).filter((y, i) => y - mids[i] >= 6).length : 0
    let above = tr.previousElementSibling
    let excs = 0
    while (above?.classList.contains('exc')) {
      excs++
      above = above.previousElementSibling
    }
    const next = tr.nextElementSibling
    const cs = getComputedStyle(td)
    return {
      text: t(td),
      cells: tr.children.length,
      span: td.colSpan,
      lines,
      above: above?.classList.contains('dosha') ? t(above.firstElementChild) : null,
      excs,
      next: next ? `${next.className} ${t(next.firstElementChild)}` : null,
      font: `${cs.fontSize}/${cs.lineHeight}`,
      ink: cs.color,
      width: Math.round(td.getBoundingClientRect().width),
      table: Math.round(tr.closest('table').getBoundingClientRect().width),
    }
  })
  return { rows, text3: maxCell ? getComputedStyle(maxCell).color : null }
}

/**
 * In the page: the figure-bearing text that is data, not a citation (U6 §1 Numerals: only verse and page numbers keep
 * Latin digits), each with where it stands: the strip's chips, the Rule labels (the source after " · " left out), the
 * exception labels (their Rule cell is all source), the Kuja head, each Mars in cell and each cancellation label.
 * Under Devanagari numerals none may hold a Latin digit, nor a Latin ordinal suffix after a Devanagari digit ("११th").
 */
function readFigures() {
  const v = document.querySelector('.view-compare')
  const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const without = (el, sel) => {
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll(sel)) x.remove()
    return t(c)
  }
  const out = []
  for (const c of v.querySelectorAll('.cmp-conv .cv')) out.push({ where: 'chip', text: t(c) })
  for (const tr of v.querySelectorAll('.cmp-kt tbody tr')) out.push({ where: 'kūṭa rule', text: without(tr.lastElementChild, '.t3') })
  for (const tr of v.querySelectorAll('.cmp-ds tbody tr.dosha')) out.push({ where: 'doṣa rule', text: without(tr.lastElementChild, '.t3') })
  for (const tr of v.querySelectorAll('.cmp-ds tbody tr.exc')) out.push({ where: 'exception', text: t(tr.firstElementChild) })
  out.push({ where: 'Kuja head', text: t(v.querySelector('.cmp-kj .cmp-head .h-note')) })
  for (const tr of v.querySelectorAll('.cmp-kh tbody tr')) if (tr.children.length === 4) out.push({ where: 'Mars in', text: t(tr.children[1]) })
  for (const x of v.querySelectorAll('.cmp-kh .cmp-rules li > .t1')) out.push({ where: 'cancellation', text: t(x) })
  return out
}

export async function run(ctx) {
  const { page } = ctx
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const view = page.locator('.view-compare')
  const settingsNow = () => page.evaluate(async () => (await window.jyotish.getSettings()).value.display)
  const before = await settingsNow()
  const modeWord = (d) => (d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'iast' ? 'IAST' : 'English')
  const was = { mode: modeWord(before), numerals: before.format.numerals, theme: before.theme, size: await page.evaluate(() => ({ w: innerWidth, h: innerHeight })) }
  const golden = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')

  /** Wait for the result of the current choice: eight rows, nothing pending, no stale dimming. */
  const settled = async (total) => {
    await page.waitForFunction(
      (want) => {
        const v = document.querySelector('.view-compare')
        const r = v?.querySelector('.cmp-results')
        const tot = v?.querySelector('.cmp-kt tfoot .tot')?.textContent.trim()
        return r && r.getAttribute('aria-busy') === 'false' && !r.classList.contains('stale') && v.querySelectorAll('.cmp-kt tbody tr').length === 8 && (want === null || tot === want)
      },
      total,
      { timeout: 20_000 },
    )
    await page.waitForTimeout(200)
  }
  const sectionNow = async () => ((await page.getByRole('tablist', { name: 'Workspace' }).locator('[role="tab"][aria-selected="true"]').first().textContent()) ?? '').trim()
  const role = (r) => view.locator('.cmp-setup').getByRole('radio', { name: r, exact: true })
  const openCompare = async () => {
    await ctx.palette('Compare with', 'Compare with…')
    await view.waitFor()
  }
  const setNumerals = async (value) => {
    await ctx.openSettings()
    const find = page.getByRole('searchbox', { name: 'Find a setting' })
    await find.fill('Numerals')
    const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
    await row.waitFor()
    await row.locator('select').selectOption(value)
    await page.waitForTimeout(200)
    await find.fill('')
    await page.locator('.settings-route .route-h .back').click()
    await page.locator('.settings-route').waitFor({ state: 'detached' })
  }
  const audits = async (context) => {
    await ctx.verifyNoDevStrings(context)
    await ctx.verifyNoOverflow(context)
    await ctx.verifyNoClipping(context)
    await ctx.verifyHitTargets(context)
    await ctx.verifyTabularNums(context)
    await ctx.verifyTypeAudit(context)
    await ctx.verifyFonts(context)
    await ctx.verifyIast(context)
    const l = await page.evaluate(layoutAudit)
    ctx.check(l.n.cells > 0 && l.fit.length === 0, `${context}: every table cell holds its content (${l.n.cells} cells${l.fit.length ? `: ${l.fit.slice(0, 4).join('; ')}` : ''})`)
    ctx.check(l.n.rows > 0 && l.baseline.length === 0, `${context}: each row's text on one baseline (${l.n.rows} rows${l.baseline.length ? `: ${l.baseline.slice(0, 3).join(' | ')}` : ''})`)
    ctx.check(l.widow.length === 0, `${context}: no note, rule line or foot ends with one word alone (${l.n.notes} paragraphs${l.widow.length ? `: ${l.widow.join('; ')}` : ''})`)
    ctx.check(l.split.length === 0, `${context}: no data run of a note drawn on two lines (${l.n.runs} runs${l.split.length ? `: ${l.split.join('; ')}` : ''})`)
    ctx.check(l.n.basis > 0 && l.basis.length === 0, `${context}: the doṣa Basis names in the Bride and Groom cells’ ink, Bhakūṭa’s term in text-3 (${l.n.basis} runs${l.basis.length ? `: ${l.basis.join('; ')}` : ''})`)
  }

  /**
   * The view at DPR 1 (U5 f1 item 3: at 1x the callouts broke `1992-01-` / `08` and `D10 3 min` / `50 s after`; there
   * the glyph advances are hinted to whole pixels, so a line can wrap at another word than at 2x): the window at w × 900
   * under a device-metrics override held by a CDP session, Compare's own layout rules over the view (fit, widow, split),
   * and a 1x shot through that session (one PNG pixel per CSS pixel); the override cleared whatever failed.
   */
  const dpr1Audit = async (w, context, shot) => {
    const cdp = await page.context().newCDPSession(page)
    try {
      await ctx.setWindow(w, 900)
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false })
      await page.waitForFunction(() => window.devicePixelRatio === 1, null, { timeout: 10_000 })
      await page.waitForTimeout(250)
      const tag = `${context}, DPR 1`
      const l = await page.evaluate(layoutAudit)
      ctx.check(l.n.cells > 0 && l.fit.length === 0, `${tag}: every table cell holds its content (${l.n.cells} cells${l.fit.length ? `: ${l.fit.slice(0, 4).join('; ')}` : ''})`)
      ctx.check(l.n.notes > 0 && l.widow.length === 0, `${tag}: no note, rule line or foot ends with one word alone (${l.n.notes} paragraphs${l.widow.length ? `: ${l.widow.join('; ')}` : ''})`)
      ctx.check(l.n.runs > 0 && l.split.length === 0, `${tag}: no data run of a note drawn on two lines (${l.n.runs} runs${l.split.length ? `: ${l.split.join('; ')}` : ''})`)
      const png = await ctx.shot(shot, undefined, { cdp })
      ctx.check(png.width === w && png.height === 900, `${tag}: the shot is a 1x render, ${png.width} × ${png.height} px for the ${w} × 900 CSS px window`)
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined)
      await cdp.detach().catch(() => undefined)
      await page.waitForTimeout(250)
    }
  }

  /**
   * The Guṇas column's one right edge (S3 §3.6): every figure's half slot, the total's, and the head's last letter end
   * together (±0.5 px), in every state, with nothing after a figure: the table has no tag, no tag slot and no `wm`
   * widening (rulings W14, W16: a figure the day changes is in the shared varies mark, which adds no width; the "varies"
   * word tag that followed it, and the hidden slot that kept its room after an untagged figure and the head, are gone).
   * `marked`: how many of the nine figures are in a mark.
   */
  const oneEdge = async (where, marked) => {
    const e = await page.evaluate(() => {
      const kt = document.querySelector('.view-compare .cmp-kt table')
      const round = (x) => Math.round(x * 10) / 10
      const head = kt?.tHead?.rows[0]?.cells[4] ?? null
      const text = []
      const walk = head ? document.createTreeWalker(head, NodeFilter.SHOW_TEXT) : null
      for (let n = walk?.nextNode(); n; n = walk.nextNode()) {
        if (!n.textContent.trim()) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        text.push(...r.getClientRects())
      }
      const figs = [...(kt?.querySelectorAll('td.g, td.tot') ?? [])]
      return {
        wm: kt?.classList.contains('wm') ?? false,
        fracs: [...(kt?.querySelectorAll('td.g .frac, td.tot .frac') ?? [])].map((x) => round(x.getBoundingClientRect().right)),
        head: text.length ? round(Math.max(...text.map((x) => x.right))) : null,
        headText: (head?.textContent ?? '').trim(),
        extra: kt?.querySelectorAll('.tag:not(.cmp-nm), .tag-slot').length ?? -1,
        // a marked figure: its whole figure, half slot included, inside the one mark, and nothing else in the cell
        marked: figs.filter((td) => td.querySelector(':scope > .vy > .num > .frac')).length,
        loose: figs.filter((td) => td.querySelector('.vy') && !td.querySelector(':scope > .vy > .num > .frac')).length,
      }
    })
    const lo = Math.min(...e.fracs)
    const hi = Math.max(...e.fracs)
    ctx.check(
      e.fracs.length === 9 && hi - lo <= 0.5 && e.extra === 0 && !e.wm && e.marked === marked && e.loose === 0,
      `Compare${where}: every guṇa and the total share one right edge, ${marked} of them in a varies mark and none followed by a tag or a slot (edges ${[...new Set(e.fracs)].join(', ')}; marked ${e.marked}; tags and slots ${e.extra}; wm ${e.wm})`,
    )
    ctx.check(
      e.head !== null && Math.abs(e.head - lo) <= 0.5 && Math.abs(e.head - hi) <= 0.5 && e.headText === 'Guṇas',
      `Compare${where}: the Guṇas head ends on its figures' right edge (head ${e.head}, figures ${lo}–${hi})`,
    )
  }

  /**
   * The dotted rule under the varies marks on screen (rulings W16, W18), read from device pixels (lib/varies.mjs): whole
   * under its text, clear of the matras under Devanagari, and inside its cell (a table's `td` or `th`), the card's
   * Moon line or a cancellation line. `pick`: 'undetermined' (the marks whose drawn text says so), 'deva' (the marks that
   * hold Devanagari) or 'figure' (a guṇa figure or the total the day changes, its "½" slot included: the slot is an
   * inline block, which draws its own rule, compare.css `.vy .frac`).
   * A mark drawn on two lines is left out (`skipped`); an open count's box is base.css's marked frame, which draws the
   * figure's rule inside the frame, and is read by `boxRules` (S3 §3.6); its words are a mark of their own, read here.
   * Each mark is read where it shows, scrolled into view;
   * the view is put back at its top.
   */
  const rulesUnder = async (pick) => {
    const { n, skipped } = await page.evaluate((pick) => {
      const deva = ':is(.deva, [lang="hi"], [lang="sa"], [lang="sa-Deva"])'
      let k = 0
      const skipped = []
      for (const el of document.querySelectorAll('.view-compare [data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
      for (const el of document.querySelectorAll('.view-compare :is(.ptable, .factline, .cmp-rules) .vy:not(.cmp-nm)')) {
        const x = el.cloneNode(true)
        for (const h of x.querySelectorAll('.visually-hidden')) h.remove()
        if (pick === 'undetermined' ? !/\bundetermined\b/.test(x.textContent) : pick === 'figure' ? !el.closest('td.g, td.tot') : !el.matches(deva) && !el.querySelector(deva)) continue
        // its drawn text's lines: the spoken words (a clipped 1 px box whose text is laid out at full width elsewhere)
        // left out, as `varyMarks` reads the mark; boxes that overlap in height share a line (a Devanagari name at its
        // 1.1em on a line-height of 1 and the Latin figures beside it have different tops on one line)
        const hidden = el.querySelector(':scope > .visually-hidden')
        const rg = document.createRange()
        rg.setStart(el, 0)
        if (hidden) rg.setEndBefore(hidden)
        else rg.setEnd(el, el.childNodes.length)
        const boxes = [...rg.getClientRects()].filter((q) => q.width > 1 && q.height > 1).sort((a, b) => a.top - b.top)
        let lines = 0
        let bottom = -Infinity
        for (const q of boxes) {
          if (q.top >= bottom - 1) lines++
          bottom = Math.max(bottom, q.bottom)
        }
        if (lines !== 1) {
          skipped.push(x.textContent.replace(/\s+/g, ' ').trim())
          continue
        }
        el.setAttribute('data-e2e-mark', String(k++))
      }
      return { n: k, skipped }
    }, pick)
    const said = []
    const bad = []
    try {
      for (let i = 0; i < n; i++) {
        await page.locator(`.view-compare [data-e2e-mark="${i}"]`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await page.waitForTimeout(50)
        const [b] = await page.evaluate(varyMarks, { marks: `.view-compare [data-e2e-mark="${i}"]`, line: 'td, th, .factline, .cmp-rules li' })
        if (!b) continue
        const r = await readRule(page, b)
        said.push(ruleSaid(b, r))
        const f = ruleFaults(b, r, { inLine: true })
        if (f.length) bad.push(`“${b.text}”: ${f.join(', ')}`)
      }
    } finally {
      await page.evaluate(() => {
        for (const el of document.querySelectorAll('.view-compare [data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
        document.querySelector('.workspace')?.scrollTo(0, 0)
      })
    }
    return { n, said, bad, skipped }
  }

  /**
   * The boxed counts on screen (the Between cells and the Bhakūṭa Basis; S3 §3.6, rulings W8, W16, W18), each read
   * where it shows, scrolled into view (`readBox`), the view put back at its top. An open box is base.css's marked frame
   * (`.tag.vy`, Compare.tsx `CountBox`), read from device pixels (lib/varies.mjs `readTagRule`, `tagRuleFaults`): its
   * figure in the third text ink, dotted 1 px with skip-ink off, the frame itself undecorated; the rule whole under the
   * figure, half a CSS px or more clear of its lowest ink (the foot of the slash of "10/4" and "2/9", which the view's
   * own rule 1 px under the baseline ran through: final-crops 1060), one device row or more clear of the bottom ring, the
   * figure clear of the top ring. Every box, open or not: no decoration on the frame of a box that is not marked, one
   * frame height, the frame on its row's baseline, its figure painted on the frame's baseline (an open figure lifted 1 px
   * stood over the words beside it and top-heavy in its frame, unlike a certain one: QA finS3-q1 61, 58, 35), its margin
   * box the row's 16 px line (it never grows the line).
   */
  const boxRules = async () => {
    const n = await page.evaluate(() => {
      for (const el of document.querySelectorAll('.view-compare [data-e2e-box]')) el.removeAttribute('data-e2e-box')
      const boxes = [...document.querySelectorAll('.view-compare .ptable .cmp-nm')].filter((x) => x.getClientRects().length > 0)
      boxes.forEach((x, i) => x.setAttribute('data-e2e-box', String(i)))
      return boxes.length
    })
    const said = []
    const bad = []
    const heights = new Set()
    let open = 0
    try {
      for (let i = 0; i < n; i++) {
        const sel = `.view-compare [data-e2e-box="${i}"]`
        await page.locator(sel).evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await page.waitForTimeout(50)
        const b = await page.evaluate(readBox, sel)
        if (!b) continue
        heights.add(b.height)
        const r2 = (x) => Math.round(x * 100) / 100
        const lay = `frame ${b.height} px, its baseline ${r2(b.frameBase - b.rowBase)} px from the row's, margin box ${r2(b.marginBottom - b.marginTop)} px`
        const f = []
        if (b.rowBase === null || Math.abs(b.frameBase - b.rowBase) > 0.05) f.push(`its frame off the row's baseline by ${b.rowBase === null ? '—' : r2(b.frameBase - b.rowBase)} px`)
        if (Math.abs(b.base - b.frameBase) > 0.05) f.push(`its figure painted ${r2(b.base - b.frameBase)} px off the frame's baseline`)
        if (Math.abs(b.marginBottom - b.marginTop - 16) > 0.05) f.push(`its margin box ${r2(b.marginBottom - b.marginTop)} px, not the row's 16 px line`)
        if (!b.open) {
          if (b.boxLine !== 'none') f.push(`a box not marked is decorated (${b.boxLine})`)
          said.push(`“${b.text}” ${lay}; figure ${r2(b.base - b.frameBase)} px from the frame's baseline`)
        } else {
          open += 1
          const r = await readTagRule(page, b)
          said.push(`${tagRuleSaid(b, r)}; ${lay}; figure ${r2(b.base - b.frameBase)} px from the frame's baseline, offset ${b.offset}`)
          f.push(...tagRuleFaults(b, r))
        }
        if (f.length) bad.push(`“${b.text}”: ${f.join(', ')}`)
      }
    } finally {
      await page.evaluate(() => {
        for (const el of document.querySelectorAll('.view-compare [data-e2e-box]')) el.removeAttribute('data-e2e-box')
        document.querySelector('.workspace')?.scrollTo(0, 0)
      })
    }
    return { n, open, said, bad, heights: [...heights] }
  }

  try {
    await ctx.step('Compare: seed the five charts (E11-TOTAL-02, E11-KUJA-DAY-01, a partner with no Kuja doṣa)', async () => {
      const r = await page.evaluate(seedCharts, SEED)
      ctx.check(r.errors.length === 0, `Compare: the five charts are saved (${r.errors.join('; ') || 'ok'})`)
      // E11-TOTAL-02 is printed for Lahiri and the Pītāmbarā table: the expected scores need the default matching settings.
      if (!ctx.check(r.defaults, 'Compare: the matching settings and the ayanāṃśa are the defaults (E11-TOTAL-02’s conditions)')) throw new Error('the settings are not the defaults')
    })

    await ctx.step('Compare: entry and the empty choice', async () => {
      const section = await sectionNow()
      const lib = await page.evaluate(async () => (await window.jyotish.listCharts()).value.map((x) => x.name))
      const want = lib.filter((n) => n !== golden).sort()
      await openCompare()
      // Compare reads the library on entry (S3 §2); until that answer is in, the select may still list the palette's
      // earlier library and the well is "Loading the library…" (the cohesion run's waiting for `options > 1` passed on
      // that stale list, before the not-chosen well was drawn, and read "" and "E2E Chennai 1980"). Wait for this
      // library's partners and the well's sentence; a timeout falls through to the checks below, which name what is shown.
      await page
        .waitForFunction(
          (want) => {
            const opts = [...document.querySelectorAll('#cmp-partner option')].filter((o) => o.value !== '').map((o) => o.textContent.trim())
            const well = document.querySelector('.view-compare .empty-well')?.textContent.trim() ?? ''
            return JSON.stringify(opts.sort()) === JSON.stringify(want) && well !== '' && well !== 'Loading the library…'
          },
          want,
          { timeout: 20_000 },
        )
        .catch(() => null)
      const f = await page.evaluate(() => ({
        route: document.querySelector('.app')?.classList.contains('app-route') ?? false,
        inspector: document.querySelectorAll('.inspector').length,
        timebar: document.querySelectorAll('.timebar').length,
        backFocused: !!document.activeElement?.matches('.view-compare .cmp-h .back'),
        title: document.querySelector('.view-compare h1')?.textContent.trim(),
      }))
      ctx.check(f.route && f.inspector === 0 && f.timebar === 0 && f.title === 'Compare', `Compare: a route (app-route ${f.route}, ${f.inspector} inspector, ${f.timebar} time bar, title "${f.title}")`)
      ctx.check(f.backFocused, 'Compare: Back has the focus on entry')
      const c = await page.evaluate(readCompare)
      ctx.check(
        c.well === `Choose whether ${golden} is the bride or the groom. Choose a partner chart.` && c.rows.length === 0,
        `Compare: nothing is computed before the choice; the well reads both sentences ("${c.well}")`,
      )
      ctx.check(JSON.stringify([...c.options].sort()) === JSON.stringify(want) && NAMES.every((n) => c.options.includes(n)) && !c.options.includes(golden), `Compare: the partner list is the library less the tab’s own chart (${c.options.join(' | ')})`)
      await ctx.shot('compare-empty-choice', view)
      await page.keyboard.press('Escape')
      await view.waitFor({ state: 'detached' })
      await page.locator('.viewbar').waitFor()
      const after = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
      const section2 = await sectionNow()
      ctx.check(after === golden && section2 === section, `Compare: Esc returns to the same tab and section (${after} · ${section2})`)
    })

    await ctx.step('Compare: Bhagalpur 1957 (bride) with Chaibasa 1952 (groom), TIWARI case study 24', async () => {
      // The library Compare read is the palette's: the seeded chart is listed now.
      await ctx.palette(SEED.bhagalpur, SEED.bhagalpur)
      await page.locator('.chart-header .chart-name', { hasText: SEED.bhagalpur }).waitFor({ timeout: 30_000 })
      await ctx.setMode('English')
      await openCompare()
      await role('Bride').click()
      await view.locator('#cmp-partner').selectOption({ label: SEED.chaibasa })
      await settled(null)
      const c = await page.evaluate(readCompare)
      const e = await page.evaluate(engineMatch, [SEED.bhagalpur, SEED.chaibasa])
      if (!ctx.check(e.match !== null, `Compare: the engine computes the pair (${e.err ?? 'ok'})`)) return
      const m = e.match
      ctx.check(c.rows.length === 8 && c.rows.map((r) => r.name).join(' ') === KOOTA_ORDER.join(' '), `Compare: eight rows in MC 6.21 order (${c.rows.map((r) => r.name).join(', ')})`)
      ctx.check(
        c.rows.map((r) => r.gunas).join(' ') === '1 1 1½ 3 ½ 1 0 0' && c.total === '8' && c.totalMax === '36',
        `Compare: guṇas ${c.rows.map((r) => r.gunas).join(', ')} and Total ${c.total} of ${c.totalMax} (TIWARI p. 165–167: 1, 1, 1½, 3, ½, 1, 0, 0; 8 of 36)`,
      )
      ctx.check(
        KOOTA_KEYS.every((k, i) => c.rows[i]?.gunas === points(m.kootas[k].points) && c.rows[i]?.max === String(m.kootas[k].max)) && c.total === points(m.total) && c.totalMax === String(m.max),
        'Compare: every row’s guṇas and maximum, and the total, are the engine’s computeMatch for the same inputs',
      )
      const box = (k) => (/^\d+\/\d+$/.test(m.kootas[k].basis) ? m.kootas[k].basis : '')
      ctx.check(KOOTA_KEYS.every((k, i) => c.rows[i]?.box === box(k)), `Compare: the Between counts are the engine’s bases (${KOOTA_KEYS.map((k) => m.kootas[k].basis).join(', ')})`)
      const cells = c.rows.map((r) => `${r.bride} / ${r.groom}`)
      ctx.check(
        cells[0] === 'Śūdra / Brāhmaṇa' && cells[1] === 'Mānava / Kīṭa' && cells[3] === 'Cat / Deer' && cells[4] === 'Mercury / Mars' && cells[5] === 'Deva / Rākṣasa' && cells[7] === 'Ādi / Ādi',
        `Compare: the class and lord cells (${cells.join(' · ')})`,
      )
      const tara = c.rows[2]?.between
      const maitri = c.rows[4]?.between
      const bhakoot = c.rows[6]?.between
      ctx.check(tara === '3/8Vipat / Mitra' || tara === '3/8 Vipat / Mitra', `Compare: Tārā Between "3/8 Vipat / Mitra" (${tara})`)
      // The lords' relation in the dignity names every view writes it with (DIGNITY_NAMES; the Grahas table's Dignity
      // column reads "Neutral"); the cohesion round found lowercase "neutral / enemy" in every label mode.
      ctx.check(maitri === 'Neutral / Enemy', `Compare: Grahamaitrī Between "Neutral / Enemy" (${maitri})`)
      ctx.check(
        JSON.stringify(c.titles.map((x) => x.spoken)) === JSON.stringify(TITLES) && c.titles.every(titleLangs),
        `Compare: the panel titles are the IAST name with its Devanagari gloss (${c.titles.map((x) => `${x.spoken} [${x.langs.join(' ')}]`).join(' | ')})`,
      )
      ctx.check(/^6\/8 ?ṣaṣṭhāṣṭaka$/.test(bhakoot ?? ''), `Compare: Bhakūṭa Between "6/8 ṣaṣṭhāṣṭaka" (${bhakoot})`)
      ctx.check(c.rows[0]?.rule === 'Groom equal or higher 1 · Muhūrta Cintāmaṇi 6.22', `Compare: Varṇa rule · source (${c.rows[0]?.rule})`)
      ctx.check(m.partial === true && c.partial === 'Partial' && c.footNote.startsWith('Partial: '), `Compare: the Partial badge and its sentence (badge "${c.partial}")`)
      ctx.check(c.threshold === `Threshold 18 (a convention): ${m.threshold.meets ? 'met' : 'not met'}` && c.threshold.endsWith('not met'), `Compare: "${c.threshold}"`)
      ctx.check(
        c.rows.every((r) => r.gunasTags.length === 0 && r.gunasMarks.length === 0) &&
          c.totalTags.length === 0 &&
          c.totalMarks.length === 0 &&
          c.groups.every((g) => g.stateTags.length === 0 && g.stateMarks.length === 0 && g.exc.every((x) => x.tags.length === 0 && x.marks.length === 0)),
        'Compare: both birth times known, so no guṇa, total or doṣa state is marked as varying',
      )
      ctx.check(
        c.rows.every((r) => r.brideOpen.length === 0 && r.groomOpen.length === 0) && c.groups.every((g) => g.basisOpen.length === 0),
        'Compare: both birth times known, so no Bride or Groom cell, and no doṣa basis, is marked open',
      )
      // Doṣas: every state and exception the engine's.
      const STATE = (v) => tri(v, 'present', 'absent', 'undetermined')
      const APPLIES = (v) => tri(v, 'applies', 'does not apply', 'undetermined')
      ctx.check(
        c.groups.length === m.doshas.length && m.doshas.every((d, i) => c.groups[i]?.state === STATE(d.present) && c.groups[i]?.exc.length === d.exceptions.length && d.exceptions.every((x, j) => c.groups[i]?.exc[j]?.state === APPLIES(x.applies))),
        `Compare: every doṣa and exception state is the engine’s (${m.doshas.map((d) => `${d.ruleId} ${d.present}`).join(', ')})`,
      )
      ctx.check(
        c.groups.length === 4 && c.groups.every((g) => g.state === 'present') && c.groups.map((g) => g.exc.length).join('+') === '3+8+3+2' && c.groups.slice(0, 3).every((g) => g.exc.every((x) => x.state === 'does not apply')),
        `Compare: Nāḍī, Bhakūṭa, Gaṇa and Kuja present, ${c.groups.map((g) => g.exc.length).join(' + ')} exception rows, none of the first three applying`,
      )
      const kuja = c.groups[3]
      ctx.check(kuja?.basis === 'Lagna, Moon / Lagna, Venus' && kuja?.exc.every((x) => x.state === 'applies'), `Compare: Kuja doṣa basis "${kuja?.basis}", both exceptions apply (${kuja?.exc.map((x) => x.state).join(', ')})`)
      ctx.check(c.groups.every((g) => g.off === null), 'Compare: no doṣa says an exception is off (the defaults turn every one on)')
      // The condition every Bhakūṭa exception shares, said under them (S3 §3.7; compatibility §3.2): on this pair both
      // nāḍīs are Ādi, so "Navāṃśa lords the same or mutual friends" does not apply, though the cards' navāṃśa lords,
      // Mars (Aries) and Jupiter (Pisces), are mutual friends (Wave 2A residue: unsaid, it read as the app's error).
      const amsha = c.groups[1]?.exc.find((x) => x.label === 'Navāṃśa lords the same or mutual friends')
      ctx.check(
        m.profiles.bride.nadi === 'Adi' && m.profiles.groom.nadi === 'Adi' && m.profiles.bride.navamsaLord === 'Ma' && m.profiles.groom.navamsaLord === 'Ju' && amsha?.state === 'does not apply',
        `Compare: one nāḍī (${m.profiles.bride.nadi}, ${m.profiles.groom.nadi}) and friendly navāṃśa lords (${m.profiles.bride.navamsaLord}, ${m.profiles.groom.navamsaLord}): “${amsha?.label}” ${amsha?.state}`,
      )
      ctx.check(
        JSON.stringify(c.groups.map((g) => g.note)) === JSON.stringify([null, BHAKOOT_NOTE, null, null]),
        `Compare: under the Bhakūṭa exceptions, and only there, “${BHAKOOT_NOTE}” (${c.groups.map((g) => `${g.name}: ${g.note ?? '—'}`).join(' | ')})`,
      )
      // Kuja halves: the engine's, and the bride's half her chart's own.
      const [hb, hg] = c.halves
      ctx.check(e.brideKujaSame && e.groomKujaSame, 'Compare: match.kuja.bride and .groom deep-equal each chart’s own computeChart(…).kuja')
      ctx.check(
        JSON.stringify(shownKujaRows(hb)) === JSON.stringify(kujaRowsOf(m.kuja.bride)) && JSON.stringify(shownKujaRows(hg)) === JSON.stringify(kujaRowsOf(m.kuja.groom)),
        `Compare: the Kuja rows are the engine’s (bride ${shownKujaRows(hb).join(' ; ')} — groom ${shownKujaRows(hg).join(' ; ')})`,
      )
      // The facts of the S3 review's throwaway pyswisseph computation (Lahiri, whole signs): a disagreement fails loudly.
      ctx.check(
        JSON.stringify(shownKujaRows(hb)) === JSON.stringify(['Lagna | 1st | yes | yes', 'Moon | 4th | yes | yes', 'Venus | 11th | no | —']) &&
          JSON.stringify(shownKujaRows(hg)) === JSON.stringify(['Lagna | 4th | yes | yes', 'Moon | 3rd | no | —', 'Venus | 1st | yes | yes']),
        'Compare: the Kuja rows equal the independent computation (bride Lagna 1st, Moon 4th, Venus 11th; groom Lagna 4th, Moon 3rd, Venus 1st)',
      )
      // W15: a reference out of the set has the one empty value of every view: "—" (aria-hidden) in text-3, the ink of
      // the "no" in its row, spoken "none", why in its title; never a text-4 dash named by an `aria-label` on a generic
      // span, which ARIA does not let it carry (QA: rgb(170,176,189) beside a "no" in rgb(92,100,118)).
      const empty = await page.evaluate(() =>
        [...document.querySelectorAll('.view-compare .cmp-kh tbody tr')].flatMap((tr) => {
          const td = tr.lastElementChild
          const dash = td?.querySelector('[aria-hidden="true"]')
          if (!td || dash?.textContent !== '—') return []
          const no = [...tr.querySelectorAll('td .t3')].find((x) => x.textContent === 'no')
          return [{ spoken: td.querySelector('.sr-text')?.textContent ?? '', ink: getComputedStyle(dash).color, noInk: no ? getComputedStyle(no).color : null, labelled: td.querySelectorAll('[aria-label]').length, title: dash.parentElement?.getAttribute('title') ?? '' }]
        }),
      )
      ctx.check(
        empty.length === 2 && empty.every((x) => x.spoken === 'none' && x.labelled === 0 && x.ink === x.noInk && /^Not in the set\b/.test(x.title)),
        `Compare: a Cancelled cell out of the set is the empty value, "—" spoken "none" in the ink of its row's "no" (${empty.map((x) => `${x.ink} vs ${x.noInk}, “${x.spoken}”, “${x.title}”, ${x.labelled} labels`).join('; ')})`,
      )
      ctx.check(
        hb.lines.some((l) => /^Mars with Jupiter or the Moon — cancels it from the Lagna and the Moon · /.test(l)) && hg.lines.some((l) => /own or exaltation sign — cancels it from the Lagna and Venus · /.test(l)),
        `Compare: the cancellation lines (bride: ${hb.lines.find((l) => l.includes('cancels'))}; groom: ${hg.lines.find((l) => l.includes('cancels'))})`,
      )
      ctx.check(hb.lines.at(-1) === '3 more cancellations are turned off in Settings' && hg.lines.at(-1) === '3 more cancellations are turned off in Settings', 'Compare: each half ends "3 more cancellations are turned off in Settings"')
      // The cards: the tab's own on the left as the bride; each card's notes the chart's own (and the saved-settings one).
      const [cb, cg] = c.cards
      ctx.check(cb.role === 'Bride' && cb.name === SEED.bhagalpur && cb.own && cg.role === 'Groom' && cg.name === SEED.chaibasa && !cg.own, `Compare: cards ${cb.role} ${cb.name} (this chart: ${cb.own}), ${cg.role} ${cg.name}`)
      ctx.check(c.cards.every((x) => x.items.length === 4 && x.items.every((i) => i.open.length === 0) && x.facts.tags.length === 0), 'Compare: both birth times known, so no Moon fact is marked open')
      ctx.check(/^1957-10-16 04:38 \S+ · Bhagalpur/.test(cb.birth), `Compare: the bride’s birth line "${cb.birth}"`)
      const india = e.groomWarnings.find((w) => w.code === 'TIME_INDIA_HISTORICAL')
      ctx.check(
        !!india && cg.warn.some((w) => curlyFree(w) === curlyFree(india.message)) && cg.warn.some((w) => /saved with other calculation settings/.test(w)),
        `Compare: Chaibasa’s card shows its TIME_INDIA_HISTORICAL and SAVED_SETTINGS_DIFFER notes (${cg.warn.join(' | ')})`,
      )
      ctx.check(
        JSON.stringify(cb.warn.map(curlyFree)) === JSON.stringify(e.brideWarnings.map((w) => curlyFree(w.message))),
        `Compare: Bhagalpur’s card shows its chart’s own notes, and only those (${cb.warn.join(' | ') || 'none'}; engine ${e.brideWarnings.map((w) => `${w.code}: ${w.message}`).join(' | ') || 'none'})`,
      )
      ctx.check(JSON.stringify(c.banner.map(curlyFree)) === JSON.stringify(m.warnings.filter((w) => w.severity !== 'info').map((w) => curlyFree(w.message))), `Compare: the banner is the match’s own warnings (${c.banner.join(' | ') || 'none'})`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await ctx.setWindow(w, h)
        const foot = await page.evaluate(() => {
          const ws = document.querySelector('.workspace')
          const tf = document.querySelector('.view-compare .cmp-kt tfoot')
          return ws && tf ? { foot: Math.round(tf.getBoundingClientRect().bottom), edge: Math.round(ws.getBoundingClientRect().bottom), top: ws.scrollTop } : null
        })
        ctx.check(!!foot && foot.top === 0 && foot.foot <= foot.edge, `Compare at ${w} × ${h}: the Aṣṭakūṭa total is in view without scrolling (foot ${foot?.foot} ≤ workspace ${foot?.edge})`)
      }
    })

    await ctx.step('Compare: 1440 / 1280, light and dark', async () => {
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        for (const th of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(th)
          await settled('8')
          const tone = th.endsWith('dark') ? 'dark' : 'light'
          await audits(`Compare ${w} ${tone}`)
          await oneEdge(` ${w} ${tone}`, 0)
          // A known pair: every box certain, undecorated, one frame on its row's baseline (the open boxes' frame size).
          const bx = await boxRules()
          ctx.check(
            bx.n === 3 && bx.open === 0 && bx.bad.length === 0 && bx.heights.length === 1,
            `Compare ${w} ${tone}: every boxed count is one undecorated frame on its row's baseline (${bx.n} boxes, ${bx.open} open; heights ${bx.heights.join(', ')}${bx.bad.length ? `; wrong: ${bx.bad.join('; ')}` : ''}): ${bx.said.join('; ')}`,
          )
          // The Bhakūṭa condition row (S3 §3.7): directly under the Bhakūṭa doṣa and its eight exception rows, before the
          // Gaṇa doṣa, one line across the whole table, in the muted grammar of "N more exceptions are turned off".
          const nr = await page.evaluate(noteRows)
          const [nt] = nr.rows
          ctx.check(
            nr.rows.length === 1 && nt.text === BHAKOOT_NOTE && nt.above === 'Bhakūṭa doṣa' && nt.excs === 8 && nt.next === 'dosha Gaṇa doṣa' && nt.lines === 1 && nt.cells === 1 && nt.span === 4 && nt.width === nt.table && nt.font === '11px/14px' && nt.ink === nr.text3,
            `Compare ${w} ${tone}: the Bhakūṭa condition row directly under its group, on one line (${nr.rows.map((x) => `under ${x.above} + ${x.excs} exceptions, before “${x.next}”, ${x.lines} line(s), ${x.cells} cell spanning ${x.span}, ${x.width} of ${x.table} px, ${x.font}, ${x.ink} vs text-3 ${nr.text3}: “${x.text}”`).join('; ') || 'no row'})`,
          )
          if (w === 1440 && tone === 'light') {
            // The baseline audit catches what it claims to: with the two defects it was written for put back (the
            // shared badge's middle alignment in the total row, and an icon-led word box whose baseline is the icon's),
            // it reports the Total row and the "applies" rows; then the view's own rules again.
            await page.evaluate(() => {
              const st = document.createElement('style')
              st.id = 'cmp-selftest'
              st.textContent =
                '.view-compare .ptable tfoot .badge{vertical-align:middle!important;margin:0 8px 0 0!important}.view-compare .st-on{align-items:center!important}.view-compare .st-on>svg{align-self:auto!important}'
              document.head.append(st)
            })
            const self = (await page.evaluate(layoutAudit)).baseline
            await page.evaluate(() => document.getElementById('cmp-selftest')?.remove())
            ctx.check(self.some((x) => x.startsWith('"Total')) && self.some((x) => x.includes('applies')), `Compare: the baseline audit reports a lifted total and a lifted "applies" (self-test: ${self.length} rows: ${self.map((x) => x.slice(0, 40)).join(' | ')})`)
          }
          await ctx.shot(`compare-${w}-${tone}`)
          // The Doṣa and Kuja panels, below the fold: scrolled to, shot, and the workspace back at its top.
          await view.locator('.cmp-kj').scrollIntoViewIfNeeded()
          await page.waitForTimeout(150)
          await ctx.shot(`compare-${w}-${tone}-lower`)
          await page.evaluate(() => document.querySelector('.workspace')?.scrollTo(0, 0))
          if (tone === 'light') await dpr1Audit(w, `Compare ${w} ${tone}`, `compare-${w}-${tone}-dpr1`)
        }
      }
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    })

    await ctx.step('Compare: swap the roles (Bhagalpur as the groom)', async () => {
      const a = await page.evaluate(readCompare)
      await role('Groom').click()
      await settled('5')
      const b = await page.evaluate(readCompare)
      const e = await page.evaluate(engineMatch, [SEED.chaibasa, SEED.bhagalpur])
      ctx.check(b.rows.length === 8 && b.total === '5' && e.match?.total === 5, `Compare swapped: eight rows, Total ${b.total} (engine ${e.match?.total})`)
      const changed = a.rows.map((r, i) => (r.gunas !== b.rows[i]?.gunas ? `${r.name} ${r.gunas}→${b.rows[i]?.gunas}` : null)).filter(Boolean)
      ctx.check(changed.join(', ') === 'Varṇa 1→0, Vaśya 1→0, Gaṇa 1→0', `Compare swapped: only Varṇa, Vaśya and Gaṇa change (${changed.join(', ')})`)
      ctx.check(
        a.rows.every((r, i) => b.rows[i]?.bride === r.groom && b.rows[i]?.groom === r.bride),
        'Compare swapped: every row’s Bride and Groom cells are the previous Groom and Bride cells',
      )
      ctx.check(b.rows[2]?.box === '8/3' && b.rows[6]?.box === '8/6', `Compare swapped: Tārā ${b.rows[2]?.box}, Bhakūṭa ${b.rows[6]?.box}`)
      ctx.check(
        a.groups.every((g, i) => b.groups[i]?.state === g.state && g.exc.every((x, j) => b.groups[i]?.exc[j]?.state === x.state)) && b.groups[3]?.basis === 'Lagna, Venus / Lagna, Moon',
        `Compare swapped: every doṣa and exception state unchanged, the Kuja basis halves swapped (${b.groups[3]?.basis})`,
      )
      ctx.check(!b.cards[0]?.own && b.cards[1]?.own && b.cards[1]?.name === SEED.bhagalpur, 'Compare swapped: the tab’s card moved to the right')
      await ctx.shot('compare-swapped-1440-light')
    })

    await ctx.step('Compare: label modes and numerals', async () => {
      await role('Bride').click()
      await settled('8')
      await ctx.setMode('IAST')
      await settled('8')
      const i = await page.evaluate(readCompare)
      ctx.check(i.rows[3]?.bride === 'Mārjāra' && i.rows[3]?.langs.includes('Mārjāra:sa-Latn'), `Compare in IAST: the yoni reads ${i.rows[3]?.bride} (${i.rows[3]?.langs.join(' ')})`)
      ctx.check(
        i.rows[4]?.between === 'Sama / Śatru' && i.rows[4]?.langs.includes('Sama:sa-Latn') && i.rows[4]?.langs.includes('Śatru:sa-Latn'),
        `Compare in IAST: Grahamaitrī Between in the dignity names, "Sama / Śatru" (${i.rows[4]?.between}; ${i.rows[4]?.langs.join(' ')})`,
      )
      ctx.check(JSON.stringify(i.titles.map((x) => x.spoken)) === JSON.stringify(TITLES) && i.titles.every(titleLangs), `Compare in IAST: the panel titles unchanged (${i.titles.map((x) => x.spoken).join(' | ')})`)
      await audits('Compare IAST')
      await ctx.shot('compare-1440-iast')
      await ctx.setMode('hi')
      await settled('8')
      const h = await page.evaluate(readCompare)
      ctx.check(
        h.rows[3]?.bride === 'मार्जार' && h.rows[3]?.langs.includes('मार्जार:sa-Deva') && h.rows.every((r) => /[ऀ-ॿ]/u.test(r.name)),
        `Compare in Devanagari: kūṭa, class and graha names switch (${h.rows.map((r) => `${r.name} ${r.bride}`).join(', ')})`,
      )
      ctx.check(h.chips.some((x) => x.includes('लग्न, चन्द्र, शुक्र')), `Compare in Devanagari: the "Kuja from" chip names the references (${h.chips.join(' | ')})`)
      ctx.check(
        h.rows[4]?.between === 'सम / शत्रु' && h.rows[4]?.langs.includes('सम:sa-Deva') && h.rows[4]?.langs.includes('शत्रु:sa-Deva'),
        `Compare in Devanagari: Grahamaitrī Between in the dignity names, "सम / शत्रु" (${h.rows[4]?.between}; ${h.rows[4]?.langs.join(' ')})`,
      )
      // The title grammar of every view in Devanagari mode ("Ṣaḍbala षड्बल", "Cara kāraka चरकारक"): the IAST name with
      // its quiet gloss, never the Devanagari alone (cohesion round: "अष्टकूट", "दोष", "कुज दोष" alone here only).
      ctx.check(JSON.stringify(h.titles.map((x) => x.spoken)) === JSON.stringify(TITLES) && h.titles.every(titleLangs), `Compare in Devanagari: the panel titles keep the IAST name and its gloss (${h.titles.map((x) => `${x.spoken} [${x.langs.join(' ')}]`).join(' | ')})`)
      await audits('Compare Devanagari')
      await ctx.shot('compare-1440-deva')
      // The Doṣa and Kuja panels in Devanagari (the class names, the references and the glosses), then back to the top.
      await view.locator('.cmp-kj').scrollIntoViewIfNeeded()
      await page.waitForTimeout(150)
      await ctx.shot('compare-1440-deva-lower')
      await page.evaluate(() => document.querySelector('.workspace')?.scrollTo(0, 0))
      await ctx.setMode('English')
      await setNumerals('devanagari')
      await openCompare()
      await settled('८')
      const n = await page.evaluate(readCompare)
      ctx.check(n.total === '८' && n.rows[2]?.gunas === '१½' && n.rows[4]?.gunas === '½', `Compare with Devanagari numerals: Total ${n.total}, Tārā ${n.rows[2]?.gunas}, Grahamaitrī ${n.rows[4]?.gunas}`)
      // The card notes and the match banner in the display's numerals (display §4.4, S3 §3.3 and §3.4, as the Pañcāṅga
      // and Today notes): no Latin figure but an identifier's (`D10`, a dotted version, a tzdata release, as
      // `messageNumerals` keeps them), and each data run still on one line at 1440 and 1280, at 2x and at 1x.
      const notes = await page.evaluate(() => [...document.querySelectorAll('.view-compare .pv-warn li')].map((li) => li.textContent.replace(/\s+/g, ' ').trim()))
      const latinLeft = (t) => t.replace(/(?<=\p{L}\d*)\d/gu, '').replace(/(?<![\p{L}\p{N}])(?:\d+\.\d+\.\d+|\d{4}\p{Ll})(?![\p{L}\p{N}])/gu, '')
      ctx.check(
        notes.length > 0 && notes.some((t) => /[०-९]/.test(t)) && notes.every((t) => !/\d/.test(latinLeft(t))),
        `Compare with Devanagari numerals: the notes’ figures are Devanagari, an identifier’s kept (${notes.join(' | ')})`,
      )
      // Every figure that is data, not a citation, in Devanagari (U6 §1 Numerals, S3 §5; Wave 2A QA: the chips' "1 point"
      // and "1, 4, 7, 8, 12", the Rule labels' "Groom equal or higher 1" and "2/12, 5/9, 6/8 give 0", the exception
      // labels' "Friendly 6/8 pairs" stayed Latin beside the Between box's "६/८"; and the Kuja panel's "Mars in" read
      // "१st", "११th", where the Yogas view writes the word).
      const figs = await page.evaluate(readFigures)
      const latinFig = figs.filter((x) => /[0-9]/.test(x.text) || /[०-९](?:st|nd|rd|th)\b/.test(x.text))
      const count = (where) => figs.filter((x) => x.where === where).length
      ctx.check(
        latinFig.length === 0 && count('chip') === 6 && count('kūṭa rule') === 8 && count('doṣa rule') === 4 && count('exception') === 16 && count('Mars in') === 6 && count('cancellation') === 10,
        `Compare with Devanagari numerals: the chips, the Rule and exception labels, the Kuja head, Mars in and the cancellation labels hold no Latin figure (${figs.length} texts${latinFig.length ? `: ${latinFig.map((x) => `${x.where} "${x.text}"`).join('; ')}` : ''})`,
      )
      const rulesOf = (where) => figs.filter((x) => x.where === where).map((x) => x.text)
      ctx.check(
        rulesOf('kūṭa rule')[0] === 'Groom equal or higher १' && rulesOf('kūṭa rule')[6] === '२/१२, ५/९, ६/८ give ०' && rulesOf('doṣa rule')[1] === 'Signs २/१२, ५/९ or ६/८' && rulesOf('exception').includes('Friendly ६/८ pairs') && rulesOf('exception').includes('Auspicious २/१२ pairs'),
        `Compare with Devanagari numerals: the Rule labels and the exception labels in Devanagari figures (${rulesOf('kūṭa rule')[0]} | ${rulesOf('kūṭa rule')[6]} | ${rulesOf('doṣa rule')[1]} | ${rulesOf('exception').filter((x) => /[०-९]/.test(x)).join(' | ')})`,
      )
      // The sources beside them keep their Latin verse and page numbers (citations, U6 §1).
      const nd = await page.evaluate(readCompare)
      ctx.check(nd.rows[0]?.rule === 'Groom equal or higher १ · Muhūrta Cintāmaṇi 6.22', `Compare with Devanagari numerals: the Varṇa Rule · source "${nd.rows[0]?.rule}"`)
      // Mars in: the ordinals as words, as the Yogas view writes them under Devanagari numerals (U6 §1, S2 §6).
      const [nb, ng] = nd.halves
      ctx.check(
        JSON.stringify(shownKujaRows(nb)) === JSON.stringify(['Lagna | first | yes | yes', 'Moon | fourth | yes | yes', 'Venus | eleventh | no | —']) &&
          JSON.stringify(shownKujaRows(ng)) === JSON.stringify(['Lagna | fourth | yes | yes', 'Moon | third | no | —', 'Venus | first | yes | yes']),
        `Compare with Devanagari numerals: Mars in as words (bride ${shownKujaRows(nb).join(' ; ')} — groom ${shownKujaRows(ng).join(' ; ')})`,
      )
      // The open chips: each region's first line in the numerals, a note that cites its source (`.cmp-cite`, Tārā's
      // "Muhūrta Cintāmaṇi 6.24") and the "Sources disagree:" list keeping their Latin digits.
      const firstLines = []
      for (const chip of await view.locator('.cmp-conv .cv').all()) {
        await chip.click()
        const region = view.locator('.cmp-conv-detail')
        await region.waitFor({ state: 'visible' })
        firstLines.push(
          await region.locator('p').first().evaluate((p) => {
            const c = p.cloneNode(true)
            const cite = [...c.querySelectorAll('.cmp-cite')].map((x) => x.textContent.trim())
            for (const x of c.querySelectorAll('.cmp-cite')) x.remove()
            return { text: c.textContent.replace(/\s+/g, ' ').trim(), cite }
          }),
        )
        await chip.click()
        await region.waitFor({ state: 'hidden' })
      }
      ctx.check(
        firstLines.length === 6 && firstLines.every((x) => !/[0-9]/.test(x.text)) && firstLines[0]?.text === 'Equal varṇas: १ point.' && firstLines[3]?.text === 'Kuja houses: १, ४, ७, ८, १२ ().' && firstLines[3]?.cite.join() === 'the “lagne vyaye…” verse' && firstLines[1]?.cite.join() === 'Muhūrta Cintāmaṇi 6.24' && firstLines[2]?.text.includes('(१ point for'),
        `Compare with Devanagari numerals: each open chip's first line in the numerals, its cited note apart (${firstLines.map((x) => `${x.text}${x.cite.length ? ` [cites ${x.cite.join(', ')}]` : ''}`).join(' | ')})`,
      )
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await settled('८')
        await audits(`Compare Devanagari numerals ${w}`)
        await ctx.shot(`compare-${w}-deva-numerals`)
        // The Doṣa and Kuja panels (the exception labels, the Kuja head, Mars in and the cancellation labels), in both
        // themes, then back to the top.
        await view.locator('.cmp-kj').scrollIntoViewIfNeeded()
        await page.waitForTimeout(150)
        await audits(`Compare Devanagari numerals ${w}, the Doṣa and Kuja panels`)
        await ctx.shot(`compare-${w}-deva-numerals-lower`)
        await ctx.setTheme('parchment-dark')
        await page.waitForTimeout(150)
        await ctx.shot(`compare-${w}-deva-numerals-dark-lower`)
        await ctx.setTheme('parchment-light')
        await page.evaluate(() => document.querySelector('.workspace')?.scrollTo(0, 0))
        await dpr1Audit(w, `Compare Devanagari numerals ${w}`, `compare-${w}-deva-numerals-dpr1`)
      }
      await ctx.setWindow(1440, 900)
      await setNumerals(was.numerals)
      await openCompare()
      await settled('8')
    })

    await ctx.step('Compare: the keyboard', async () => {
      await page.keyboard.press('Escape')
      await view.waitFor({ state: 'detached' })
      await openCompare()
      await settled('8')
      const at = () => page.evaluate(() => {
        const a = document.activeElement
        return a?.matches('.view-compare .cmp-h .back') ? 'back' : a?.closest('.view-compare .cmp-setup [role="radiogroup"]') ? 'role' : a?.id === 'cmp-partner' ? 'select' : a?.matches('.view-compare .cmp-conv li:first-child .cv') ? 'chip' : (a?.className ?? a?.tagName ?? 'none')
      })
      const order = [await at()]
      for (let k = 0; k < 3; k++) {
        await page.keyboard.press('Tab')
        order.push(await at())
      }
      ctx.check(order.join(' → ') === 'back → role → select → chip', `Compare: Tab goes Back → role → select → first chip (${order.join(' → ')})`)
      await view.locator('.cmp-setup [role="radiogroup"] input:checked').focus()
      await page.keyboard.press('ArrowRight')
      await settled('5')
      await page.waitForTimeout(400)
      const said = await page.evaluate(() => document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent.trim() ?? '')
      ctx.check(said === 'Aṣṭakūṭa: 5 of 36 guṇas, partial.', `Compare: → swaps the roles and the new total is announced ("${said}")`)
      await page.keyboard.press('ArrowLeft')
      await settled('8')
      const disputed = view.locator('.cmp-conv .cv', { has: page.locator('.badge') }).first()
      await disputed.focus()
      await page.keyboard.press('Enter')
      const region = view.locator('.cmp-conv-detail')
      await region.waitFor({ state: 'visible' })
      const txt = (await region.textContent()) ?? ''
      ctx.check(txt.includes('Sources disagree:') && (await disputed.getAttribute('aria-expanded')) === 'true', `Compare: Enter on a disputed chip opens its region (${txt.slice(0, 90)}…)`)
      // The region's first line is the chip's own key and value, one colon (the catalogue label carries its own).
      const first = ((await region.locator('p').first().textContent()) ?? '').replace(/\s+/g, ' ').trim()
      ctx.check(first === 'Equal varṇas: 1 point.', `Compare: the open chip's region begins "${first}"`)
      await audits('Compare chip open')
      await ctx.shot('compare-conv-open-1440-light')
      await page.keyboard.press('Enter')
      await region.waitFor({ state: 'hidden' })
      // S3 §7: Esc returns to the chart from the partner select too (a closed select has no Esc of its own; the e2e no
      // longer lets go of the focus first).
      await view.locator('#cmp-partner').focus()
      const onSelect = await page.evaluate(() => document.activeElement?.id === 'cmp-partner')
      await page.keyboard.press('Escape')
      const closed = await view.waitFor({ state: 'detached', timeout: 3000 }).then(
        () => true,
        () => false,
      )
      ctx.check(onSelect && closed, `Compare: Esc with the focus on the partner select returns to the chart (focused ${onSelect}, closed ${closed})`)
    })

    await ctx.step('Compare: an unknown birth time (Delhi 1990 as the groom, Delhi 1992 as the bride)', async () => {
      // Bhagalpur's tab is done with; closed, the 1280 audits below see the tab strip the other Compare audits see
      // (three chart tabs: with four, the shell gives way by ellipsizing the names, as designed, shell e2e).
      await tabs.getByRole('tab', { name: SEED.bhagalpur, exact: true }).locator('.tab-x').click()
      await ctx.palette(SEED.delhi, SEED.delhi)
      await page.locator('.chart-header .chart-name', { hasText: SEED.delhi }).waitFor({ timeout: 30_000 })
      await openCompare()
      await role('Groom').click()
      await view.locator('#cmp-partner').selectOption({ label: SEED.unknown })
      await settled(null)
      const c = await page.evaluate(readCompare)
      const e = await page.evaluate(engineMatch, [SEED.unknown, SEED.delhi])
      if (!ctx.check(e.match !== null, `Compare: the engine computes the unknown-time pair (${e.err ?? 'ok'})`)) return
      const m = e.match
      const unknownMsg = m.warnings.find((w) => w.code === 'MATCH_TIME_UNKNOWN')?.message ?? ''
      ctx.check(!!unknownMsg && c.banner.some((b) => curlyFree(b) === curlyFree(unknownMsg)), `Compare: the banner carries the engine’s MATCH_TIME_UNKNOWN ("${c.banner.join(' | ')}")`)
      const [cb, cg] = c.cards
      ctx.check(cb.name === SEED.unknown && cb.birth.includes('birth time unknown'), `Compare: the bride’s card reads "${cb.birth}"`)
      // Her Moon line: every fact the day changes is marked where it stands (greyed, dotted, titled, spoken), and only
      // those; one tag on the Moon beside a nakṣatra, navāṃśa and lords stated as certain was the cohesion defect. The
      // open facts are the engine's `MoonProfile.open` (compatibility §5.2.1), which agrees with her chart's own record
      // (the indeterminate keys and the lords of the day's Moon signs) that the other screens mark the same facts by.
      const day = e.brideDay
      const o = m.profiles.bride.open
      const LORD = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju']
      const has = (k) => day?.keys.includes(k) === true
      ctx.check(
        !!o && m.profiles.groom.open === undefined && o.sign === has('bodies.Mo.sign') && o.nakshatra === has('bodies.Mo.nakshatra') && o.navamsaSign === has('vargas.D9.Mo') && o.signLord === (has('bodies.Mo.sign') && new Set(day?.moonSigns.map((x) => LORD[x])).size > 1),
        `Compare: the engine’s open Moon facts agree with her chart’s own record (${JSON.stringify(o)}; keys ${day?.keys.filter((k) => /Mo\b/.test(k)).join(' ')})`,
      )
      const value = (i, word) => (cb.items[i]?.text ?? '').replace(new RegExp(`^${word} `), '')
      const [signLordText, amshaLordText] = value(3, 'Lords').split(', ')
      const sign = value(0, 'Moon')
      const want = [
        o?.sign ? [sign] : [sign.replace(/^\S+ /, '')],
        // The nakṣatra and its pāda are one mark when the nakṣatra is open; the pāda alone when only it is.
        o?.nakshatra ? [cb.items[1]?.text] : o?.pada ? [(cb.items[1]?.text ?? '').split(' ').at(-1)] : [],
        o?.navamsaSign ? [value(2, 'Navāṃśa')] : [],
        [...(o?.signLord ? [signLordText] : []), ...(o?.navamsaLord ? [amshaLordText] : [])],
      ]
      const got = cb.items.map((x) => x.open)
      ctx.check(!!o && cb.items.length === 4 && JSON.stringify(got) === JSON.stringify(want), `Compare: the bride’s open Moon facts are marked, and only those (${JSON.stringify(got)}; want ${JSON.stringify(want)})`)
      // E11-KUJA-DAY-01's printed day: the Moon passes from Capricorn into Aquarius, both Saturn's, so the sign lord stays
      // certain; the nakṣatra (Śravaṇa → Dhaniṣṭhā) and the navāṃśa move.
      ctx.check(signLordText === 'Saturn' && !got[3]?.includes('Saturn') && got[1]?.length === 1 && got[2]?.length === 1 && got[3]?.length === 1, `Compare: Saturn, the lord of both of the day’s signs, is certain; the nakṣatra, navāṃśa and navāṃśa lord are open (${cb.items.map((x) => x.text).join(' | ')})`)
      const marks = cb.items.flatMap((x) => x.titles.map((title, j) => ({ title, spoken: x.spoken[j] })))
      ctx.check(marks.length > 0 && marks.every((x) => /working chart’s value/.test(x.title) && x.spoken === ', varies with birth time') && cb.facts.tags.length === 0, `Compare: each open fact says why and is spoken so, with no tag left on the line (${marks.length} marks; tags ${cb.facts.tags.join(' ') || 'none'})`)
      ctx.check(cg.items.length === 4 && cg.items.every((x) => x.open.length === 0), 'Compare: the groom’s Moon line (a known time) marks nothing')
      // Every Bride cell that states a fact the day changes is marked as her card marks an open fact (ruling W8): the
      // class cells by the engine's open classes, Tārā's nakṣatra, Bhakūṭa's sign and Grahamaitrī's sign lord as on her
      // card. The groom's cells (a known time) are never marked.
      const rowOf = (k) => c.rows[KOOTA_KEYS.indexOf(k)]
      const nakText = (cb.items[1]?.text ?? '').replace(/ \S+$/, '')
      const signText = sign.replace(/ \S+$/, '')
      const CELL_FACT = { varna: 'varna', vashya: 'vashya', tara: 'nakshatra', yoni: 'yoni', grahaMaitri: 'signLord', gana: 'gana', bhakoot: 'sign', nadi: 'nadi' }
      const wantCells = Object.fromEntries(KOOTA_KEYS.map((k) => [k, o?.[CELL_FACT[k]] ? [rowOf(k)?.bride ?? ''] : []]))
      const gotCells = Object.fromEntries(KOOTA_KEYS.map((k) => [k, rowOf(k)?.brideOpen ?? null]))
      ctx.check(
        JSON.stringify(gotCells) === JSON.stringify(wantCells) && rowOf('tara')?.bride === nakText && rowOf('bhakoot')?.bride === signText && rowOf('grahaMaitri')?.bride === signLordText,
        `Compare: the bride’s cells are marked exactly where the day changes the fact they state (${JSON.stringify(gotCells)}; want ${JSON.stringify(wantCells)})`,
      )
      // E11-VARIES-01 (compatibility §5.2.1): every class and the nakṣatra and sign change over the day (Vaiśya → Śūdra,
      // Jalacara → Mānava, Lion → Monkey, Rākṣasa → Deva, Madhya → Antya); Saturn, both signs' lord, does not.
      const openCells = KOOTA_KEYS.filter((k) => wantCells[k].length === 1)
      ctx.check(openCells.join() === 'varna,vashya,tara,yoni,gana,bhakoot,nadi', `Compare: on E11-KUJA-DAY-01's day every bride cell but Grahamaitrī's Saturn is open (${openCells.join(', ')})`)
      // The Between counts (ruling W8; the QA finding: "2/9 Sampat / Parama-mitra" and "10/4" unmarked beside tagged
      // guṇas): Tārā's count reads only the two nakṣatras and Bhakūṭa's only the two signs, so the day changes a count
      // exactly when it changes either partner's fact (the engine's `MoonProfile.open`); each such count is marked whole,
      // box and words, as one open fact (the box the marked frame, the words their own mark beside it: `countMarks`). The
      // lords' relation is never marked (the engine gives no determinacy of it).
      const go = m.profiles.groom.open
      const countOpen = { tara: !!(o?.nakshatra || go?.nakshatra), bhakoot: !!(o?.sign || go?.sign) }
      // the boxes so marked: Tārā's count, and Bhakūṭa's in its Between cell and its doṣa Basis (`boxRules`)
      const boxesOpen = (countOpen.tara ? 1 : 0) + (countOpen.bhakoot ? 2 : 0)
      const betweenWant = Object.fromEntries(KOOTA_KEYS.map((k) => [k, countOpen[k] ? [rowOf(k)?.between ?? ''] : []]))
      const betweenGot = Object.fromEntries(KOOTA_KEYS.map((k) => [k, rowOf(k)?.betweenOpen.map((x) => x.text) ?? null]))
      ctx.check(JSON.stringify(betweenGot) === JSON.stringify(betweenWant), `Compare: a Between count is marked, box and words together, exactly where the day changes it (${JSON.stringify(betweenGot)}; want ${JSON.stringify(betweenWant)})`)
      const countsOpen = [...c.rows.flatMap((r) => r.betweenOpen), ...c.groups.flatMap((g) => g.basisCount)]
      ctx.check(
        countsOpen.length === boxesOpen && countsOpen.every((x) => x.whole && x.box && x.apart),
        `Compare: each open count is marked whole, its box the marked frame and each mark holding only what it marks, no box inside a mark (${countsOpen.map((x) => `${x.text}: whole ${x.whole}, box ${x.box}, apart ${x.apart}`).join('; ')}; want ${boxesOpen})`,
      )
      // E11-VARIES-01 (the vector's cells): Tārā 3/8 in Śravaṇa and 2/9 in Dhaniṣṭhā, Bhakūṭa 10/4 in Capricorn and 9/5 in
      // Aquarius, both counts marked; the working moment (Dhaniṣṭhā, Capricorn) shows 2/9 and 10/4.
      ctx.check(
        rowOf('tara')?.box === '2/9' && rowOf('bhakoot')?.box === '10/4' && ['tara', 'bhakoot'].every((k) => rowOf(k)?.betweenOpen.length === 1 && rowOf(k)?.betweenOpen[0]?.box) && rowOf('grahaMaitri')?.betweenOpen.length === 0,
        `Compare: E11-VARIES-01: the Tārā "${rowOf('tara')?.between}" and Bhakūṭa "${rowOf('bhakoot')?.between}" counts are marked with their boxes; Grahamaitrī’s "${rowOf('grahaMaitri')?.between}" is not`,
      )
      // Each mark of a count titled as the cells' marks, and the count said ", varies with birth time" once, at its end.
      ctx.check(
        countsOpen.every((x) => x.titles.length > 0 && x.titles.every((y) => /working chart’s value/.test(y)) && x.spoken.join('|') === ', varies with birth time' && x.last),
        `Compare: each marked count says why and is spoken so, once, after its last part (${countsOpen.map((x) => `${x.text}: ${x.titles.length} titled mark(s), "${x.spoken.join('|')}"${x.last ? '' : ', not at its end'}`).join('; ')})`,
      )
      const cellMarks = c.rows.flatMap((r) => r.openTitles.map((title, j) => ({ title, spoken: r.openSpoken[j] })))
      ctx.check(
        cellMarks.length === openCells.length && cellMarks.every((x) => /working chart’s value/.test(x.title) && x.spoken === ', varies with birth time'),
        `Compare: each open Bride cell says why and is spoken so (${cellMarks.length} marks, ${openCells.length} open cells)`,
      )
      ctx.check(c.rows.every((r) => r.groomOpen.length === 0), 'Compare: the groom’s cells (a known time) carry no open mark')
      // The Nāḍī and Gaṇa doṣa bases name the same classes, marked alike (her class, not his); the Bhakūṭa basis states
      // the Aṣṭakūṭa's Bhakūṭa count, marked as its Between cell is; the Kuja basis marks each reference's "undetermined"
      // (ruling W16; never the reference's name, which no moment of the day changes).
      const kujaBasisWant = undeterminedOf(m)
        .filter((x) => x.startsWith('basis '))
        .map((x) => x.replace(/^basis /, ''))
      const basisWant = [o?.nadi ? [rowOf('nadi')?.bride] : [], countOpen.bhakoot ? [rowOf('bhakoot')?.between] : [], o?.gana ? [rowOf('gana')?.bride] : [], kujaBasisWant]
      ctx.check(
        JSON.stringify(c.groups.map((g) => g.basisOpen)) === JSON.stringify(basisWant),
        `Compare: the doṣa Basis marks the classes the Aṣṭakūṭa cells mark, and the Bhakūṭa count its Between cell marks (${JSON.stringify(c.groups.map((g) => g.basisOpen))}; want ${JSON.stringify(basisWant)})`,
      )
      const [hb] = c.halves
      const rows = shownKujaRows(hb)
      ctx.check(JSON.stringify(rows) === JSON.stringify(kujaRowsOf(m.kuja.bride)), `Compare: the bride’s Kuja rows are the engine’s (${rows.join(' ; ')})`)
      ctx.check(
        rows[0] === 'Lagna | not assessed (birth time unknown) | yes, whatever the house' && rows[1] === 'Moon | 11th or 12th | undetermined | yes',
        'Compare: Lagna not assessed and cancelled whatever the house; the Moon 11th or 12th, undetermined, cancelled',
      )
      ctx.check(hb.lines.some((l) => l.includes('— cancels it from the Lagna (whatever the house) and the Moon · ')), `Compare: the Jupiter or Mercury line (${hb.lines.find((l) => l.includes('cancels'))})`)
      // Each cancellation line says how much of the day the rule holds, as the engine says (`holds`, compatibility
      // §4.5): a rule that never holds "does not apply", with the time unknown too (cohesion: "Mars in Leo or Aquarius —
      // not shown to hold all day" while Mars stays in Sagittarius all day); one that holds for some of the day
      // "undetermined" in the shared varies mark, the table's word for the same day-dependence ("cancellation
      // undetermined"; rulings W16, W17: it was a plain text-3 "not shown to hold all day").
      const OUTCOME = { always: '— cancels it from', never: '— does not apply ·', sometimes: '— undetermined ·' }
      const cs = m.kuja.bride.cancellations
      ctx.check(
        cs.length === hb.lines.length - 1 && cs.every((x, i) => hb.lines[i]?.includes(OUTCOME[x.holds] ?? '?')),
        `Compare: each cancellation line follows the engine’s holds (${cs.map((x, i) => `${x.holds}: ${hb.lines[i]?.split(' · ')[0]}`).join(' | ')})`,
      )
      ctx.check(
        cs.map((x) => x.holds).join() === 'sometimes,never,never,never,always' && hb.lines[1]?.startsWith('Mars in Leo or Aquarius — does not apply ·'),
        `Compare: E11-KUJA-DAY-01: the house exemption may hold for part of the day; Leo or Aquarius, own or exaltation and with Jupiter or the Moon never; Jupiter or Mercury always ("${hb.lines[1]}")`,
      )
      const kuja = c.groups[3]
      ctx.check(
        kuja?.state === 'present' && kuja?.basis === 'Lagna not assessed, Moon undetermined / Lagna, Moon, Venus' && kuja?.exc[0]?.state === 'undetermined' && kuja?.exc[1]?.state === 'applies',
        `Compare: Kuja doṣa ${kuja?.state}, basis "${kuja?.basis}", sāmya ${kuja?.exc[0]?.state}, natal-cancelled ${kuja?.exc[1]?.state}`,
      )
      // W16: every "undetermined" the view writes (a doṣa Basis reference's, a doṣa or exception State, a Kuja In the
      // set or Cancelled, a cancellation line's) is the shared varies mark, as the inspector draws the same word: the
      // spoken ", varies with birth time", the open facts' text-3 ink over the dotted rule, and the title of an
      // undetermined fact. It was plain text-2 at 500 with a title of its own (`.st-un`, final2 polish #42). Where they
      // stand is the engine's nulls.
      const u = await page.evaluate(readUndetermined)
      const uGot = u.list.map((x) => `${x.where} ${x.word}`)
      const uWant = undeterminedOf(m)
      ctx.check(
        u.old === 0 && u.list.length > 0 && u.list.every((x) => x.mark) && JSON.stringify(uGot) === JSON.stringify(uWant),
        `Compare: every “undetermined” of the tables stands where the engine’s nulls put it, each in a varies mark (${uGot.join(' | ')}; want ${uWant.join(' | ')}; unmarked ${u.list.filter((x) => !x.mark).length}; .st-un ${u.old})`,
      )
      // Its title says what the moments of the day do (model/compare `UNDETERMINED_TITLE`), never the open facts'
      // "this is the working chart’s value" (QA: no undetermined fact is a working chart's value; at the working moment
      // her Mars is 12th from her Moon, in the set).
      const UNDETERMINED = 'The birth time is unknown: this holds at some times of that day and not at others.'
      ctx.check(
        !!u.open && /working chart’s value/.test(u.open.title) && u.list.every((x) => x.title === UNDETERMINED && x.spoken === ', varies with birth time'),
        `Compare: each “undetermined” says what the moments of the day do and is spoken so (${u.list.map((x) => `${x.word}: “${x.title}” “${x.spoken}”`).join('; ')})`,
      )
      ctx.check(
        !!u.open && /\bdotted\b/.test(u.open.rule) && u.list.every((x) => x.ink === u.open?.ink && x.weight === u.open?.weight && x.rule === u.open?.rule),
        `Compare: each “undetermined” in the open facts’ ink, weight and rule (${u.open?.ink} ${u.open?.weight} “${u.open?.rule}”; got ${[...new Set(u.list.map((x) => `${x.ink} ${x.weight} “${x.rule}”`))].join(', ')})`,
      )
      // E11-KUJA-DAY-01: her Kuja basis "Moon undetermined", the sāmya exception's state, her Moon's In the set.
      // and the house-and-sign exemption, which holds for part of her day (`holds` 'sometimes').
      ctx.check(uGot.join() === 'basis undetermined,state undetermined,kuja undetermined,rule undetermined', `Compare: E11-KUJA-DAY-01: four “undetermined”, all marked (${uGot.join(', ')})`)
      // No undetermined fact reads as a no: the bride's As and Mo rows (both inSet null).
      const nulls = hb.rows.slice(0, 2).flatMap((cells) => cells.slice(1).map((x) => x.text))
      ctx.check(nulls.every((t) => !/^(no|absent|—)$/.test(t)), `Compare: no undetermined cell reads "no", "absent" or "—" (${nulls.join(' | ')})`)
      // What the day changes is marked, and only that (rulings W8, W14; compatibility §5.2.1): a guṇa where the engine
      // says the day changes the kūṭa's points, the total where it changes the total, the threshold "at the working
      // moment" only where it changes whether 18 is met, and the Nāḍī, Bhakūṭa and Gaṇa states and exceptions where it
      // changes them; Kuja is the engine's over the whole day (its nulls are "undetermined"). Each in the shared varies
      // mark, the grammar of the dotted names and counts in the same row (W16: it was a "varies" word tag after the value,
      // so the Tārā row read a dotted Dhaniṣṭhā, a dotted 2/9 and a tagged 3).
      ctx.check(
        KOOTA_KEYS.every((k, i) => c.rows[i]?.gunas === points(m.kootas[k].points)) && c.total === points(m.total),
        `Compare: the unknown-time guṇas and total are the engine’s (${c.rows.map((r) => r.gunas).join(', ')}; ${c.total})`,
      )
      const marked = (v, text) => JSON.stringify(v ? [text] : [])
      const texts = (marks) => JSON.stringify((marks ?? []).map((x) => x.text))
      ctx.check(
        c.rows.length === 8 && KOOTA_KEYS.every((k, i) => texts(c.rows[i]?.gunasMarks) === marked(m.kootas[k].varies, points(m.kootas[k].points))) && texts(c.totalMarks) === marked(m.totalVaries, points(m.total)),
        `Compare: a guṇa and the total are in the varies mark where the engine says the day changes them (${c.rows.map((r) => (r.gunasMarks.length ? `[${r.gunas}]` : r.gunas)).join(', ')}; total ${c.totalMarks.length ? `[${c.total}]` : c.total}; engine ${KOOTA_KEYS.map((k) => m.kootas[k].varies).join(' ')}; total ${m.totalVaries})`,
      )
      const tagsLeft = [...c.rows.flatMap((r) => r.gunasTags), ...c.totalTags, ...c.groups.flatMap((g) => [...g.stateTags, ...g.exc.flatMap((x) => x.tags)]), ...c.halves.flatMap((h) => h.rows.flatMap((cells) => cells.flatMap((x) => x.tags)))]
      ctx.check(tagsLeft.length === 0, `Compare: no "varies" word tag is left in the tables; every value the day changes is marked where it stands (rulings W14, W16; tags ${tagsLeft.join(' ') || 'none'})`)
      // E11-VARIES-01: Grahamaitrī holds all day (Saturn, Venus); the other seven change, and the total (22, 24½, 20).
      ctx.check(
        KOOTA_KEYS.filter((k, i) => c.rows[i]?.gunasMarks.length === 0).join() === 'grahaMaitri' && c.totalMarks.length === 1,
        `Compare: on E11-KUJA-DAY-01's day only Grahamaitrī's guṇas are unmarked (${KOOTA_KEYS.filter((k, i) => c.rows[i]?.gunasMarks.length === 0).join(', ')})`,
      )
      ctx.check(c.threshold === `Threshold 18 (a convention): ${m.threshold.meets ? 'met' : 'not met'}${m.threshold.meetsVaries ? ' at the working moment' : ''}`, `Compare: "${c.threshold}"`)
      ctx.check(m.threshold.meetsVaries === false && c.threshold === 'Threshold 18 (a convention): met', `Compare: every total of the day meets 18, so the threshold is "met", all day ("${c.threshold}")`)
      const moon = c.groups.slice(0, 3)
      ctx.check(
        moon.every((g, i) => texts(g.stateMarks) === marked(m.doshas[i].varies, g.state) && g.exc.every((x, j) => texts(x.marks) === marked(m.doshas[i].exceptions[j].varies, x.state))),
        `Compare: the Nāḍī, Bhakūṭa and Gaṇa states and their exceptions are in the varies mark where the engine says the day changes them (${moon.map((g) => `${g.stateMarks.length ? `[${g.state}]` : g.state}; ${g.exc.map((x) => (x.marks.length ? `[${x.state}]` : x.state)).join(', ')}`).join(' | ')})`,
      )
      ctx.check(
        moon.every((g) => g.stateMarks.length === 1) && moon[2]?.exc.map((x) => (x.marks.length ? 'marked' : '—')).join() === 'marked,marked,—',
        'Compare: E11-VARIES-01: the three Moon-read doṣas change over the day; of the gaṇa exceptions, the lords’ friendship and Garga’s change and the same sign never holds',
      )
      ctx.check(
        kuja?.stateMarks.length === 0 && texts(kuja?.exc[0]?.marks) === JSON.stringify(['undetermined']) && kuja?.exc[1]?.marks.length === 0,
        `Compare: the Kuja doṣa and its exceptions carry no working-moment mark (the engine assesses them over the day); only the sāmya's “undetermined” is marked (${kuja?.state}; ${kuja?.exc.map((x) => `${x.state} ${x.marks.length}`).join(', ')})`,
      )
      // Mars in states the day's houses in words ("11th or 12th"), which no moment of the day changes, so it is never
      // marked (W14), and its "varies" tag is gone (W16).
      const marsIn = c.halves.flatMap((h) => h.rows.filter((cells) => cells.length === 4).map((cells) => cells[1]))
      ctx.check(
        marsIn.some((x) => / or /.test(x.text)) && marsIn.every((x) => x.marks.length === 0 && x.tags.length === 0),
        `Compare: Mars in writes the day's houses in words, never marked or tagged (${marsIn.map((x) => x.text).join(' | ')})`,
      )
      // Nothing after a figure: one right edge for the nine, the head's too (the slot that kept a tag's room is gone).
      const markedFigs = KOOTA_KEYS.filter((k) => m.kootas[k].varies).length + (m.totalVaries ? 1 : 0)
      await oneEdge('', markedFigs)
      // One grammar in one row: the guṇa, total and state marks have the title and spoken words of the open names and
      // counts beside them (planetFacts VARIES_TITLE: the engine says the day changes the value, so "changes", not "may").
      const openTitle = c.rows.flatMap((r) => r.openTitles)[0] ?? ''
      const wmMarks = [...c.rows.flatMap((r) => r.gunasMarks), ...c.totalMarks, ...moon.flatMap((g) => [...g.stateMarks, ...g.exc.flatMap((x) => x.marks)])]
      ctx.check(
        wmMarks.length > 9 && /working chart’s value, and it changes with the birth time/.test(openTitle) && wmMarks.every((x) => x.title === openTitle && x.spoken === ', varies with birth time'),
        `Compare: each value the day changes has the open names’ title and is spoken so (${wmMarks.length} marks; "${wmMarks.find((x) => x.title !== openTitle)?.title ?? openTitle}")`,
      )
      ctx.check(!/^No doṣa is present\. /.test(c.doshaNote), `Compare: the Doṣa note never says "No doṣa is present." outright for a working-moment reading ("${c.doshaNote}")`)
      for (const [w, th] of [
        [1440, 'parchment-light'],
        [1440, 'parchment-dark'],
        [1280, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await ctx.setWindow(w, 900)
        await ctx.setTheme(th)
        await settled(null)
        const tone = th.endsWith('dark') ? 'dark' : 'light'
        await audits(`Compare unknown time ${w} ${tone}`)
        await oneEdge(` unknown time ${w} ${tone}`, markedFigs)
        await ctx.shot(`compare-unknown-${w}-${tone}`)
        await view.locator('.cmp-kj').scrollIntoViewIfNeeded()
        await page.waitForTimeout(150)
        await ctx.shot(`compare-unknown-${w}-${tone}-lower`)
        await page.evaluate(() => document.querySelector('.workspace')?.scrollTo(0, 0))
        // W16: under each "undetermined" the dotted rule runs whole, inside its cell (Latin: 3 px under the baseline).
        const ru = await rulesUnder('undetermined')
        ctx.check(
          ru.n === uWant.length && ru.skipped.length === 0 && ru.said.length === ru.n && ru.bad.length === 0,
          `Compare unknown time ${w} ${tone}: under each “undetermined” the dotted rule runs whole and inside its cell (${ru.n} marks${ru.bad.length ? `; wrong: ${ru.bad.join('; ')}` : ''}): ${ru.said.join('; ')}`,
        )
        // W16: under each guṇa figure and the total the day changes, the same rule, whole under the figure and its "½"
        // (Vaśya's ½ alone, a half slot that draws its own rule) and inside its cell.
        const rf = await rulesUnder('figure')
        ctx.check(
          rf.n === markedFigs && rf.skipped.length === 0 && rf.said.length === rf.n && rf.bad.length === 0 && rf.said.some((x) => x.startsWith('“½”')),
          `Compare unknown time ${w} ${tone}: under each marked guṇa and the total the dotted rule runs whole and inside its cell (${rf.n} of ${markedFigs} marks${rf.bad.length ? `; wrong: ${rf.bad.join('; ')}` : ''}): ${rf.said.join('; ')}`,
        )
        // W16, W18: an open count's box is base.css's marked frame, its figure dotted inside it, clear of the slash's foot
        // and of the ring (the view's own rule, 1 px under the baseline, crossed the slash: final-crops 1060).
        const bx = await boxRules()
        ctx.check(
          bx.n === 3 && bx.open === boxesOpen && boxesOpen === 3 && bx.bad.length === 0 && bx.heights.length === 1,
          `W18, Compare unknown time ${w} ${tone}: each open count's box draws the shared marked-frame rule whole, clear of its figure and inside its frame, and every box is one frame on its row's baseline (${bx.open} of ${bx.n} boxes open, want ${boxesOpen}; heights ${bx.heights.join(', ')}${bx.bad.length ? `; wrong: ${bx.bad.join('; ')}` : ''}): ${bx.said.join('; ')}`,
        )
        if (w === 1440 && tone === 'light') {
          // The check catches what it claims to: with the view's own rule put back (the figure on its baseline, dotted
          // 1 px under it), it reports the open boxes' figures touching their rule (the slash's foot through it).
          await page.evaluate(() => {
            const st = document.createElement('style')
            st.id = 'cmp-box-selftest'
            st.textContent = ".view-compare .ptable .cmp-nm.vy > [aria-hidden='true']{top:0!important;text-underline-offset:1px!important}"
            document.head.append(st)
          })
          const self = await boxRules().finally(() => page.evaluate(() => document.getElementById('cmp-box-selftest')?.remove()))
          ctx.check(
            self.open === 3 && self.bad.length === 3 && self.bad.every((x) => /touches it/.test(x)),
            `Compare: the box check reports the old rule through the slash (self-test: ${self.bad.join('; ') || 'nothing reported'})`,
          )
          // And the lift (QA finS3-q1: base.css's 1 px lift for a Latin word code put on the figures): with it put back,
          // the box check reports each open figure 1 px off its frame's baseline and the row audit each row it stands in
          // (Tārā's and Bhakūṭa's Between cells, the Bhakūṭa doṣa's Basis), each figure over the words of its row.
          await page.evaluate(() => {
            const st = document.createElement('style')
            st.id = 'cmp-lift-selftest'
            st.textContent = ".view-compare .ptable .cmp-nm.vy > [aria-hidden='true']{top:-1px!important}"
            document.head.append(st)
          })
          let lifted
          let liftRows
          try {
            lifted = await boxRules()
            liftRows = await page.evaluate(layoutAudit)
          } finally {
            await page.evaluate(() => document.getElementById('cmp-lift-selftest')?.remove())
          }
          const figRows = liftRows.baseline.filter((x) => /[\s,](?:2\/9|10\/4)@/.test(x))
          ctx.check(
            lifted.open === 3 && lifted.bad.length === 3 && lifted.bad.every((x) => /figure painted -1 px off the frame's baseline/.test(x)) && figRows.length === 3 && liftRows.baseline.length === 3,
            `Compare: the box check and the row audit report a lifted figure (self-test: ${lifted.bad.join('; ') || 'no box reported'} | ${liftRows.baseline.join(' | ') || 'no row reported'})`,
          )
        }
        if (tone === 'light') await dpr1Audit(w, `Compare unknown time ${w} ${tone}`, `compare-unknown-${w}-${tone}-dpr1`)
      }
      // W18 in the Devanagari label mode: the open names (her classes, nakṣatra, sign; the card's Moon line) hold
      // Devanagari, so their rule takes the shared depth (base.css `.vy`, 0.42em: 5.04 px at 12 px, where this view wrote
      // 3 px) and runs whole, clear of the matras and inside its cell or line, at 1440 and 1280 in both themes. The
      // "undetermined" marks beside them are English and keep 3 px.
      await ctx.setMode('hi')
      try {
        for (const [w, th] of [
          [1440, 'parchment-light'],
          [1440, 'parchment-dark'],
          [1280, 'parchment-light'],
          [1280, 'parchment-dark'],
        ]) {
          await ctx.setWindow(w, 900)
          await ctx.setTheme(th)
          await settled(null)
          const tone = th.endsWith('dark') ? 'dark' : 'light'
          const rd = await rulesUnder('deva')
          // her classes, nakṣatra and sign in the cells, the Tārā count's words with their halant (सम्पत्), and the card's
          // Moon sign with its degree, nakṣatra with its pāda, navāṃśa and its lord
          const words = ['वैश्य', 'धनिष्ठा', 'मकर', 'सम्पत्', 'कन्या', 'बुध']
          const missing = words.filter((x) => !rd.said.some((y) => y.includes(x)))
          ctx.check(
            rd.n >= 6 && rd.skipped.length === 0 && rd.bad.length === 0 && missing.length === 0 && rd.said.every((x) => /\(offset 5\.04px;/.test(x)),
            `W18, Compare unknown time in Devanagari ${w} ${tone}: under every open Devanagari name the dotted rule (0.42em) runs whole, clear of the matras and inside its cell or line (${rd.n} marks${rd.skipped.length ? `; on two lines: ${rd.skipped.join(', ')}` : ''}${missing.length ? `; not seen: ${missing.join(', ')}` : ''}${rd.bad.length ? `; wrong: ${rd.bad.join('; ')}` : ''}): ${rd.said.join('; ')}`,
          )
          const ud = await rulesUnder('undetermined')
          ctx.check(ud.n === uWant.length && ud.bad.length === 0 && ud.said.every((x) => /\(offset 3px;/.test(x)), `Compare unknown time in Devanagari ${w} ${tone}: the English “undetermined” keeps the 3 px rule (${ud.said.join('; ')}${ud.bad.length ? `; wrong: ${ud.bad.join('; ')}` : ''})`)
          // The boxes beside Devanagari words (सम्पत्, whose mark takes the 0.42em depth): the frame's rule is base.css's
          // own depth inside the frame, never the words' (5.04 px would cross the ring).
          const bxd = await boxRules()
          ctx.check(
            bxd.n === 3 && bxd.open === boxesOpen && bxd.bad.length === 0 && bxd.heights.length === 1,
            `W18, Compare unknown time in Devanagari ${w} ${tone}: each open count's box draws the shared marked-frame rule whole, clear of its figure and inside its frame, and every box is one frame on its row's baseline (${bxd.open} of ${bxd.n} boxes open; heights ${bxd.heights.join(', ')}${bxd.bad.length ? `; wrong: ${bxd.bad.join('; ')}` : ''}): ${bxd.said.join('; ')}`,
          )
          await audits(`Compare unknown time in Devanagari ${w} ${tone}`)
          await ctx.shot(`compare-unknown-${w}-${tone}-deva`)
          await view.locator('.cmp-kj').scrollIntoViewIfNeeded()
          await page.waitForTimeout(150)
          await ctx.shot(`compare-unknown-${w}-${tone}-deva-lower`)
          await page.evaluate(() => document.querySelector('.workspace')?.scrollTo(0, 0))
        }
      } finally {
        await ctx.setMode('English')
      }
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      // Under Devanagari numerals Mars in writes the houses as words ("eleventh or twelfth"; U6 §1, S3 §3.8), with nothing
      // after them (W14: the words state the day's houses; the "varies" tag, and the 208 px `.words` column it needed,
      // are gone), and the words must fit the 168 px column at both widths.
      await setNumerals('devanagari')
      await openCompare()
      await settled(null)
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await settled(null)
        const d = await page.evaluate(readCompare)
        const moonRow = shownKujaRows(d.halves[0] ?? { rows: [] })[1]
        const figs = await page.evaluate(readFigures)
        const latinFig = figs.filter((x) => /[0-9]/.test(x.text) || /[०-९](?:st|nd|rd|th)\b/.test(x.text))
        ctx.check(
          moonRow === 'Moon | eleventh or twelfth | undetermined | yes' && latinFig.length === 0,
          `Compare unknown time with Devanagari numerals ${w}: the Moon's Mars in "${moonRow}", no Latin figure${latinFig.length ? ` (${latinFig.map((x) => `${x.where} "${x.text}"`).join('; ')})` : ''}`,
        )
        // The widest lists the engine can give, three houses (the Moon or Venus and Mars each in two signs over the day):
        // every run of three as words, set into her Moon's cell in turn and measured, each on one line and inside the
        // cell's padding (S3 §3.8), then the cell's own text put back; and her Moon's own two houses as drawn.
        const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']
        const lists = ORD.map((x, i) => `${x}, ${ORD[(i + 1) % 12]} or ${ORD[(i + 2) % 12]}`)
        const widest = await page.evaluate((lists) => {
          const td = [...document.querySelectorAll('.view-compare .cmp-kh')][0]?.querySelectorAll('tbody tr')[1]?.children[1]
          const words = td?.firstChild
          if (!td || !words || words.nodeType !== Node.TEXT_NODE || td.childNodes.length !== 1) return null
          const was = words.data
          const fit = (list) => {
            words.data = list
            const r = document.createRange()
            r.selectNodeContents(words)
            const boxes = [...r.getClientRects()]
            const inner = td.getBoundingClientRect().right - parseFloat(getComputedStyle(td).paddingRight)
            const right = Math.max(...boxes.map((x) => x.right))
            const round = (x) => Math.round(x * 10) / 10
            return { list, boxes: boxes.length, text: round(right - Math.min(...boxes.map((x) => x.left))), spare: round(inner - right), width: Math.round(td.getBoundingClientRect().width) }
          }
          try {
            return [fit(was), ...lists.map(fit)]
          } finally {
            words.data = was
          }
        }, lists)
        const least = widest ? widest.reduce((a, b) => (b.spare < a.spare ? b : a)) : null
        ctx.check(
          widest?.length === 13 && widest[0]?.list === 'eleventh or twelfth' && widest.every((x) => x.boxes === 1 && x.spare >= 0),
          `Compare unknown time with Devanagari numerals ${w}: her Moon's "eleventh or twelfth" and every three-house list as words fit the ${widest?.[0]?.width} px Mars in cell on one line (widest "${least?.list}", ${least?.text} px, ${least?.spare} px spare${widest?.some((x) => x.spare < 0 || x.boxes !== 1) ? `; over: ${widest.filter((x) => x.spare < 0 || x.boxes !== 1).map((x) => `"${x.list}" ${x.spare}`).join(', ')}` : ''})`,
        )
        // W16 under Devanagari numerals: the guṇa figures and the total the day changes are Devanagari digits inside the
        // mark (their tag is gone, so nothing after them), on the one edge, and the rule runs whole under each, its "½"
        // included, and inside its cell (no digit's ink breaks it).
        await oneEdge(` unknown time with Devanagari numerals ${w}`, markedFigs)
        const rfd = await rulesUnder('figure')
        ctx.check(
          rfd.n === markedFigs && rfd.skipped.length === 0 && rfd.said.length === rfd.n && rfd.bad.length === 0 && rfd.said.every((x) => !/[0-9]/.test(x.split('”')[0])),
          `Compare unknown time with Devanagari numerals ${w}: under each marked guṇa and the total the dotted rule runs whole and inside its cell (${rfd.n} of ${markedFigs} marks${rfd.bad.length ? `; wrong: ${rfd.bad.join('; ')}` : ''}): ${rfd.said.join('; ')}`,
        )
        // The boxes in Devanagari figures ("२/९", "१०/४"): the same frame and rule, clear of every figure.
        const bxn = await boxRules()
        ctx.check(
          bxn.n === 3 && bxn.open === boxesOpen && bxn.bad.length === 0 && bxn.heights.length === 1 && bxn.said.every((x) => !/[0-9]/.test(x.split('”')[0])),
          `W18, Compare unknown time with Devanagari numerals ${w}: each open count's box draws the shared marked-frame rule whole, clear of its figure and inside its frame, and every box is one frame on its row's baseline (${bxn.open} of ${bxn.n} boxes open; heights ${bxn.heights.join(', ')}${bxn.bad.length ? `; wrong: ${bxn.bad.join('; ')}` : ''}): ${bxn.said.join('; ')}`,
        )
        await ctx.shot(`compare-unknown-${w}-deva-numerals`)
        await view.locator('.cmp-kj').scrollIntoViewIfNeeded()
        await page.waitForTimeout(150)
        await audits(`Compare unknown time with Devanagari numerals ${w}`)
        await ctx.shot(`compare-unknown-${w}-deva-numerals-lower`)
        await page.evaluate(() => document.querySelector('.workspace')?.scrollTo(0, 0))
      }
      await ctx.setWindow(1440, 900)
      await setNumerals(was.numerals)
    })

    await ctx.step('Compare: a partner with no Kuja doṣa (Mumbai 1988 as the bride, Delhi 1990 as the groom)', async () => {
      await ctx.palette(SEED.delhi, SEED.delhi)
      await page.locator('.chart-header .chart-name', { hasText: SEED.delhi }).waitFor({ timeout: 30_000 })
      await openCompare()
      await role('Groom').click()
      await view.locator('#cmp-partner').selectOption({ label: SEED.clear })
      await settled(null)
      const e = await page.evaluate(engineMatch, [SEED.clear, SEED.delhi])
      if (!ctx.check(e.match !== null, `Compare: the engine computes the pair with no Kuja doṣa for the bride (${e.err ?? 'ok'})`)) return
      const m = e.match
      const k = m.doshas.find((d) => d.ruleId === 'DOSHA-KUJA')
      ctx.check(
        k?.basis === '-/As,Mo,Ve' && m.kuja.bride.references.every((r) => m.kuja.bride.byReference[r].inSet === false),
        `Compare: the engine finds Mars in the set from none of her references (basis ${k?.basis}; ${m.kuja.bride.references.map((r) => `${r} ${m.kuja.bride.byReference[r].houses.join(',')}`).join(', ')})`,
      )
      // W15: her half of the Basis is the empty value of every view, the shared None ("—" aria-hidden in text-3, the ink
      // of a "no", then a visually hidden "none", why in its title), as the Kuja panel's out-of-set Cancelled cells below:
      // never the word "none" (it read "none / Lagna, Moon, Venus"). Her own value in the halves grammar of "Ādi / Ādi".
      for (const [w, th] of [
        [1440, 'parchment-light'],
        [1440, 'parchment-dark'],
        [1280, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await ctx.setWindow(w, 900)
        await ctx.setTheme(th)
        await settled(null)
        const tone = th.endsWith('dark') ? 'dark' : 'light'
        const c = await page.evaluate(readCompare)
        const b = await page.evaluate(() => {
          const td = [...document.querySelectorAll('.view-compare .cmp-ds tbody tr.dosha')].at(-1)?.children[1]
          const dash = td?.querySelector('[aria-hidden="true"]')
          const no = [...document.querySelectorAll('.view-compare .cmp-kh tbody td .t3')].find((x) => x.textContent === 'no')
          const spokenOf = (el) => {
            const x = el.cloneNode(true)
            for (const h of x.querySelectorAll('[aria-hidden="true"]')) h.remove()
            return x.textContent.replace(/\s+/g, ' ').trim()
          }
          return td && dash
            ? { dash: dash.textContent, title: dash.parentElement?.getAttribute('title') ?? '', ink: getComputedStyle(dash).color, noInk: no ? getComputedStyle(no).color : null, spoken: spokenOf(td), labelled: td.querySelectorAll('[aria-label]').length }
            : null
        })
        const kuja = c.groups[3]
        ctx.check(
          kuja?.basis === '— / Lagna, Moon, Venus' && !!b && b.dash === '—' && b.spoken === 'none / Lagna, Moon, Venus' && b.title === 'No reference has Mars in the set' && b.ink === b.noInk && b.labelled === 0,
          `Compare ${w} ${tone}: her empty Kuja Basis half is the shared “—”, spoken “none”, in the ink of a “no” (drawn “${kuja?.basis}”; spoken “${b?.spoken}”; “${b?.title}”; ${b?.ink} vs ${b?.noInk})`,
        )
        ctx.check(kuja?.state === 'present' && c.groups[1]?.note === BHAKOOT_NOTE, `Compare ${w} ${tone}: Kuja doṣa ${kuja?.state} (his references); the Bhakūṭa condition row ${c.groups[1]?.note ? 'shown' : 'missing'} under its ${c.groups[1]?.exc.length} exceptions`)
        await audits(`Compare, no Kuja doṣa for the bride, ${w} ${tone}`)
        await view.locator('.cmp-ds').scrollIntoViewIfNeeded()
        await page.waitForTimeout(150)
        await ctx.shot(`compare-nokuja-${w}-${tone}-lower`)
        await page.evaluate(() => document.querySelector('.workspace')?.scrollTo(0, 0))
      }
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    })
  } finally {
    // Whatever failed above: the route closed, the five charts' tabs closed, each deleted from its row's menu, the
    // display put back, and the golden path's chart shown again.
    for (let i = 0; i < 3 && (await page.locator('.view-compare, .settings-route, [role="dialog"]:visible').count()); i++) {
      if (await page.locator('.settings-route').count()) await page.locator('.settings-route .route-h .back').click()
      else await page.keyboard.press('Escape')
      await page.waitForTimeout(250)
    }
    for (const n of NAMES) {
      const tab = tabs.getByRole('tab', { name: n, exact: true })
      if (await tab.count()) await tab.locator('.tab-x').click()
    }
    await ctx.home()
    for (const n of NAMES) {
      const row = page.locator('.view-library .chart-list li', { has: page.locator('.ci-name', { hasText: n }) })
      if (!(await row.count())) continue
      await row.locator('.born').click({ button: 'right' })
      const menu = page.getByRole('menu', { name: `Actions for ${n}` })
      await menu.waitFor()
      await menu.getByRole('menuitem', { name: 'Delete…' }).click()
      const dlg = page.getByRole('dialog', { name: 'Delete saved chart?' })
      await dlg.waitFor()
      await dlg.getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
    }
    const left = await page.evaluate(async (names) => (await window.jyotish.listCharts()).value.filter((c) => names.includes(c.name)).map((c) => c.name), NAMES)
    ctx.check(left.length === 0, `Compare: the five seeded charts are deleted again (${left.join(', ') || 'none left'})`)
    await tabs.getByRole('tab', { name: golden ?? '', exact: true }).click()
    await page.locator('.viewbar').waitFor()
    const now = await settingsNow()
    if (modeWord(now) !== was.mode) await ctx.setMode(was.mode)
    if (now.format.numerals !== was.numerals) await setNumerals(was.numerals)
    if (now.theme !== was.theme) await ctx.setTheme(was.theme)
    await ctx.setWindow(was.size.w, was.size.h)
    const back = await settingsNow()
    ctx.check(modeWord(back) === was.mode && back.format.numerals === was.numerals && back.theme === was.theme, `Compare: label mode, numerals and theme are back (${modeWord(back)}, ${back.format.numerals}, ${back.theme})`)
  }
}
