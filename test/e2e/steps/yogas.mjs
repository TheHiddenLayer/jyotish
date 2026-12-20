/**
 * Yogas (view 6; docs/spec/redesign/S2.md §11.1; owner S2): the `core@1` catalogue as a list and condition table, and
 * the functional natures of BPHS ch. 34, against the engine (`window.jyotish.computeChart` with the settings in force,
 * for the open chart's stored input).
 *
 * The step's own formatter writes the expected values (ordinals, graha and sign abbreviations, the English dignity
 * words, the empty value's "—" with its spoken "none", the boolean words, the cancellation words by presence) and its
 * own `relationOf`; it holds the
 * Gajakesarī labels and rule phrases of S2 §6.2 and §6.4 as literal UI copy. Fast loop: `E2E_STEPS=yogas`.
 *
 * Steps: the E2E Chennai 1980 view (digits, list = engine, a partial match, cancellations, the graha link, the
 * keyboard, no score or prose, natures = engine); "E2E Gajakesarī, Chennai 2000" (the fixture: Gajakesarī present with
 * an `or` group of each kind, a cancelled Kemadruma, nīcabhaṅga with an unverified clause, Sagittarius natures); the
 * rule variant (Raman, yoga 1); an unknown birth time; widths, schemes, label languages, numerals and zoom.
 */
import { viewTabStep } from '../lib/harness.mjs'
import { decodePng, readRule, readTagRule, ruleFaults, ruleSaid, tagMarks, tagRuleFaults, tagRuleSaid, varyMarks } from '../lib/varies.mjs'
import { CARD_INSET, SHORT_ONLY_HI, cardFrames, frameOffences, shortFormsIn, textOffences, viewWords } from './jaimini.mjs'
import { setNumerals } from './transits.mjs'

const SHEET = '.view-birthform .bf-sheet'
const GRAHA = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
const DIGNITY_EN = { exalted: 'Exalted', moolatrikona: 'Moolatrikona', own: 'Own sign', greatFriend: 'Great friend', friend: 'Friend', neutral: 'Neutral', enemy: 'Enemy', greatEnemy: 'Great enemy', debilitated: 'Debilitated' }
const BOOL = { combust: ['combust', 'not combust'], sameSign: ['one sign', 'different signs'], fullAspect: ['aspects', 'no aspect'], mutualFullAspect: ['mutual aspect', 'no mutual aspect'], exchange: ['exchange', 'no exchange'] }
const VERDICT = { auspicious: 'Auspicious', slightlyAuspicious: 'Slightly auspicious', neutral: 'Neutral', malefic: 'Malefic' }
/** The flags in functional §2.9's order: IAST, and Devanagari (the inspector's Roles words in Devanagari mode). */
const FLAGS = [
  ['yogakaraka', 'Yogakāraka', 'योगकारक'],
  ['rajayogaKaraka', 'Rājayoga-kāraka', 'राजयोगकारक'],
  ['maraka', 'Māraka', 'मारक'],
  ['badhaka', 'Bādhaka', 'बाधक'],
  ['kendradhipati', 'Kendrādhipatya doṣa', 'केन्द्राधिपत्य दोष'],
]
/** The spoken words a value the unknown birth time decides carries (planetFacts `VARIES_SR`). */
const VARIES_SR = ', varies with birth time'
/** The title of a value the unknown birth time decides (planetFacts `VARIES_TITLE`). */
const VARIES_TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'
/** S2 §4.1, literal: the list head's note's title, and its "not counted" title under an unknown birth time. */
const COUNT_TITLE = 'The engine’s count of present yogas. A minor yoga, or one whose listed cancellation applies, is shown but not counted.'
const NOT_COUNTED_TITLE = 'The birth time is unknown: which yogas are present and counted can change with the birth time, so the engine states no count.'

/** S2 §6.2 and §6.4, literal UI copy (English label mode: graha runs are the abbreviations). */
const GAJA_RULE = {
  'bphs-36.3': 'Ju in a kendra from the Lagna or Mo, joined or aspected by a benefic, not debilitated, combust or in an inimical sign',
  'moon-kendra': 'Ju in a kendra from Mo only',
}
const GAJA_LABEL = {
  kendraFromLagna: 'Ju in a kendra from the Lagna',
  kendraFromMoon: 'Ju in a kendra from Mo',
  beneficConjunct: 'A benefic with Ju',
  beneficAspect: 'A benefic aspecting Ju',
  notDebilitated: 'Ju not debilitated',
  notCombust: 'Ju not combust',
  notEnemySign: 'Ju not in an inimical sign',
}
const SCORE_OR_PROSE = /score|rating|percent|%|\bpoints?\b|\bwill\b|wealth|fame|fortune|success/i

// ---------------------------------------------------------------------------------------------------
// The step's own formatter (S2 §11.1)
// ---------------------------------------------------------------------------------------------------

const ord = (n) => {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
/**
 * The Derivation card's Houses row as the step reads functional §2.2 and S2 §5.2: each ruled house's ordinal, then its
 * class by the house set's name (a kendra by the graha's static natural nature, the Moon, Mercury, Jupiter and Venus
 * benefic), never a list of ordinals that repeats the house's own ("8th 8th", QA S2-q1).
 */
function housesRow(g, houses) {
  const cls = (h) =>
    [1, 5, 9].includes(h) ? 'trikoṇa' : [4, 7, 10].includes(h) ? `kendra (natural ${['Mo', 'Me', 'Ju', 'Ve'].includes(g) ? 'benefic' : 'malefic'})` : [3, 6, 11].includes(h) ? 'triṣaḍāya' : [2, 12].includes(h) ? 'sāhacarya' : 'randhra'
  return houses.map((h) => `${ord(h)} ${cls(h)}`).join(' · ')
}
const fact = (factKey) => {
  const m = /^([A-Za-z][A-Za-z0-9]*)\(([^()]*)\)$/.exec(factKey)
  return m ? { name: m[1], args: m[2] === '' ? [] : m[2].split(',') } : { name: '', args: [] }
}
/** A condition's value as the view writes it in English with Latin numerals. */
function valueOf(c) {
  const { name } = fact(c.factKey)
  const v = c.value
  if (name === 'houseFrom') return v === null ? '—' : ord(v)
  // an empty list is the empty value (ruling W15): "—" as seen, its spoken "none" read apart (`emptySr`)
  if (['grahasIn', 'grahasInKendra', 'beneficsConjunct', 'beneficsFullAspect'].includes(name)) return v.length ? v.join(', ') : '—'
  if (name === 'dignity') return v === 'none' ? '—' : DIGNITY_EN[v]
  if (name === 'nature') return v === 'benefic' ? 'Benefic' : 'Malefic'
  if (name === 'd9Sign') return `${SIGN_ABBR[v]} ${SIGN_EN[v]}`
  if (name === 'lordOf') return v
  if (name === 'housesRuled') return v.join(', ')
  if (BOOL[name]) return v ? BOOL[name][0] : BOOL[name][1]
  return '?'
}
/**
 * A value cell's spoken-only words, in document order (`.visually-hidden`): the empty value's "none" (ruling W15: a "—"
 * is hidden from a screen reader, which hears "none") and, when the value is dotted, ", varies with birth time".
 */
const emptySr = (c, dotted) => [...(valueOf(c) === '—' ? ['none'] : []), ...(dotted ? [VARIES_SR] : [])].join('|')
/** The Grahas fact's spoken-only words: each varying button's VARIES_SR, or the empty value's "none" (and VARIES_SR). */
const grahasSr = (item, varies) => (item.participants.length ? item.participants.map(() => (varies ? VARIES_SR : '')).filter(Boolean) : ['none', ...(varies ? [VARIES_SR] : [])]).join('|')
/**
 * The step's own reading of yogas §1.2 and §2: a fact reads the Lagna when it counts from it (an argument `La`) or is a
 * house lordship (`lordOf`, `housesRuled`, counted from the Lagna sign); its value is the working Lagna's when it has one
 * (`houseFrom(none,La)` has none at any Lagna).
 */
const lagnaValued = (c) => c.value !== null && (['lordOf', 'housesRuled'].includes(fact(c.factKey).name) || fact(c.factKey).args.includes('La'))
/**
 * The step's own reading of yogas §3.12 and §3.14: a condition's pass or fail is the working Lagna's when it counts from
 * the Lagna and has a value; a lordship (`lordOf`, `housesRuled`) passes at every Lagna by construction ("always").
 */
const passLagna = (c) => c.value !== null && fact(c.factKey).args.includes('La')
/** S2 §6.7, literal: the unknown-time sentences by `applicabilityReason`. */
const APPLICABILITY = {
  'birth-time-unknown': 'The birth time is unknown and this rule reads the Lagna: the yoga is evaluated at the working moment only.',
  'positions-vary-in-window': 'The birth time is unknown: on the birth date a graha may change sign, or the Moon its pakṣa, so the yoga is evaluated at the working moment only.',
}
/** S2 §4.1, literal: the list headings' titles under an unknown birth time (a known time has none). */
const GROUP_TITLES = {
  present: 'Present at the working moment. A dotted yoga’s outcome varies with the birth time; every other yoga here is present at every instant of the birth date.',
  absent: 'Not present at the working moment. A dotted yoga’s outcome varies with the birth time; every other yoga here is not present at any instant of the birth date.',
}
/**
 * The engine's presence-level decision (yogas §4; S2 §12 R14, ruling W8). `undetermined` says that a fact the item reads
 * varies over the birth day, not that its outcome does: the outcome can vary unless the engine says it is the same at
 * every instant (`presenceVaries === false`); the participants vary only where the engine says so (`participantsVary`).
 */
const presenceVaries = (y) => y.applicable === 'undetermined' && y.presenceVaries !== false
const participantsVary = (y) => y.applicable === 'undetermined' && y.participantsVary === true
/** S2 §6.7, literal: the card's status from the engine's booleans; "at the working moment" only for an outcome that can vary. */
function statusOf(y) {
  const base = `${y.present ? 'Present' : 'Not present'}${presenceVaries(y) ? ' at the working moment' : ''}`
  if (!y.present) return base
  if (y.cancellations.some((c) => c.applies)) return `${base}; a cancellation applies, so it is not counted`
  if (y.minor) return `${base}; minor, so it is not counted`
  return base
}
const cancelWord = (applies, present) => (present ? (applies ? 'applies' : 'does not apply') : applies ? 'holds' : 'does not hold')
const instanceOf = (key) => (key.includes(':') ? key.slice(key.indexOf(':') + 1).split('-').filter((p) => GRAHA.includes(p)) : [])
/** S2 §2: part (a participant), named (the key's grahas, a graha argument of a condition's factKey), none. */
function relationOf(item, g) {
  if (item.participants.includes(g)) return 'part'
  if (instanceOf(item.key).includes(g)) return 'named'
  if (item.conditions.some((c) => fact(c.factKey).args.includes(g))) return 'named'
  return 'none'
}
const letters = (conds) => {
  const seen = new Map()
  return conds.map((c) => {
    if (!seen.has(c.group)) seen.set(c.group, String.fromCharCode(65 + seen.size))
    return seen.get(c.group)
  })
}
const placed = (eng, item) => item.participants.map((p) => `${p} ${SIGN_ABBR[eng.bodies[p]]} ${ord(eng.houseOf[p])}`).join(', ') || '—'

// ---------------------------------------------------------------------------------------------------
// Engine and page readers
// ---------------------------------------------------------------------------------------------------

/** The engine's result for a saved chart, by name, under the settings in force. */
async function engineFor(page, name) {
  return page.evaluate(async (name) => {
    const api = window.jyotish
    const list = await api.listCharts()
    const id = list.ok ? list.value.find((c) => c.name === name)?.id : undefined
    if (!id) return { err: `${name} is not in the library` }
    const f = await api.loadChart(id)
    if (!f.ok) return { err: f.error.message }
    const s = (await api.getSettings()).value
    const r = await api.computeChart({ input: f.value.input, settings: s.calc })
    if (!r.ok) return { err: r.error.message }
    const c = r.value
    return {
      err: null,
      yogas: c.yogas,
      functional: c.functional,
      natures: c.natures,
      bodies: Object.fromEntries(Object.entries(c.bodies).map(([k, v]) => [k, v.sign])),
      houseOf: c.houses.houseOf,
      indeterminate: c.indeterminate ?? [],
    }
  }, name)
}

/** The open chart's name (the chart header). */
const chartName = (page) => page.locator('.chart-header .chart-name').first().textContent().then((t) => (t ?? '').trim())

/** In the page: the visible Yogas view's list and conditions card. */
function readView() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return null
  const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  /** The text as seen: the spoken-only words (`.visually-hidden`: an empty value's "none", ", varies with birth time") left out. */
  const seen = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll('.visually-hidden')) x.remove()
    return t(c)
  }
  /** The text as spoken: what is hidden from a screen reader (`aria-hidden`: the empty value's "—") left out. */
  const spoken = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll('[aria-hidden="true"]')) x.remove()
    return t(c)
  }
  const list = root.querySelector('.yo-list')
  const card = root.querySelector('.yo-card')
  const dd = (name) => [...(card?.querySelectorAll('.yo-facts dt') ?? [])].find((d) => t(d) === name)?.nextElementSibling ?? null
  /** A run's or a value's own varies marks (the shared mark `.vy`: dotted rule, text-3 and the unknown-time title, W16). */
  const mark = (el) => {
    const dv = el?.querySelector('.yo-varies')
    const cs = dv ? getComputedStyle(dv) : null
    return {
      dotted: el?.querySelectorAll('.yo-varies').length ?? 0,
      rule: !!cs && cs.textDecorationLine === 'underline' && cs.textDecorationStyle === 'dotted',
      sr: [...(el?.querySelectorAll('.visually-hidden:not(.sr-text)') ?? [])].map((x) => x.textContent).join('|'),
      title: dv?.getAttribute('title') ?? '',
    }
  }
  /** A Placed or Functional run: what varies in it, its marks, and whether its graha leads as a mark. */
  const run = (r) => ({ varies: r.dataset.varies ?? '', dotted: r.querySelectorAll('.yo-varies').length, sr: [...r.querySelectorAll(':scope > .visually-hidden')].map((x) => x.textContent).join('|'), title: r.getAttribute('title') ?? '', graha: !!r.firstElementChild?.matches('.yo-varies'), text: seen(r) })
  return {
    count: seen(list?.querySelector('.yo-head .h-note')),
    countVaries: !!list?.querySelector('.yo-head .tag.varies'),
    countVary: mark(list?.querySelector('.yo-head .h-note')),
    groups: [...(list?.querySelectorAll('.yo-gh') ?? [])].map((h) => ({ name: t(h.querySelector('span')), n: seen(h.querySelector('.n')) })),
    // each group count's own varies mark (S2 §4.1, ruling W14)
    groupVary: [...(list?.querySelectorAll('.yo-gh') ?? [])].map((h) => ({ attr: h.querySelector('.n')?.dataset.varies === 'true', ...mark(h.querySelector('.n')) })),
    groupTitles: [...(list?.querySelectorAll('.yo-gh') ?? [])].map((h) => h.getAttribute('title') ?? ''),
    // the headings' ink (text-3, S2 §4.1): the ink a dotted row's name takes (`.yo-varies`, S2 §7)
    groupInk: list?.querySelector('.yo-gh') ? getComputedStyle(list.querySelector('.yo-gh')).color : null,
    none: t(list?.querySelector('.empty-well')),
    options: [...(list?.querySelectorAll('[role="option"]') ?? [])].map((o) => ({
      key: o.dataset.key,
      id: o.id,
      present: o.dataset.present === 'true',
      related: o.dataset.related ?? null,
      selected: o.getAttribute('aria-selected') === 'true',
      // the tags as seen (a marked tag's word is also spoken from a visually hidden copy), and each one's own mark: the
      // frame marked (`.vy`, base.css's one rule for a marked tag greys and dots its drawn word, W18), its spoken words
      // and its title
      tags: [...o.querySelectorAll('.yo-tags .tag, .yo-tags .badge')].map((x) => seen(x)),
      tagMarks: [...o.querySelectorAll('.yo-tags .tag, .yo-tags .badge')].map((x) => {
        const w = x.querySelector(':scope > [aria-hidden="true"]')
        const cs = w ? getComputedStyle(w) : null
        return {
          word: seen(x),
          marked: x.classList.contains('vy'),
          attr: x.dataset.varies === 'true',
          rule: !!cs && cs.textDecorationLine === 'underline' && cs.textDecorationStyle === 'dotted' && getComputedStyle(x).textDecorationLine === 'none',
          inner: x.querySelectorAll('.yo-varies, .vy').length,
          spoken: [...x.querySelectorAll('.visually-hidden')].map((y) => y.textContent).join('|'),
          title: x.getAttribute('title') ?? '',
        }
      }),
      // the row's own unknown-time mark (S2 §4.1, ruling W8): data-varies, the instance dotted (`.yo-varies` holding the
      // name, its computed dotted underline and text-3 ink), the spoken words and the title led by the varies title
      vary: (() => {
        const dv = o.querySelector(':scope > .yo-nmw > .yo-varies')
        const cs = dv ? getComputedStyle(dv) : null
        return {
          attr: o.dataset.varies === 'true',
          dotted: !!dv?.querySelector('.yo-nm') && cs?.textDecorationLine === 'underline' && cs?.textDecorationStyle === 'dotted',
          ink: cs ? cs.color : null,
          sr: o.querySelector(':scope > .yo-nmw > .visually-hidden')?.textContent ?? '',
          title: o.getAttribute('title') ?? '',
        }
      })(),
    })),
    active: list?.querySelector('[role="listbox"]')?.getAttribute('aria-activedescendant') ?? null,
    card: card
      ? {
          key: card.dataset.yoga,
          title: t(card.querySelector('.yo-head h2')),
          status: t(card.querySelector('.yo-head .h-note')),
          varies: !!card.querySelector('.yo-head .tag.varies'),
          rule: t(card.querySelector('.yo-rtext')),
          ruleTitle: dd('Rule')?.getAttribute('title') ?? null,
          source: t(dd('Source')),
          sourceTitle: dd('Source')?.getAttribute('title') ?? null,
          // the visible text: a participant the birth time can change adds its spoken words (VARIES_SR), and the empty
          // value its "none" (W15), read apart below
          grahas: seen(dd('Grahas')),
          grahasSpoken: spoken(dd('Grahas')),
          grahasVary: {
            dd: dd('Grahas')?.dataset.varies === 'true',
            dotted: dd('Grahas')?.querySelectorAll('.yo-varies').length ?? 0,
            sr: [...(dd('Grahas')?.querySelectorAll('.visually-hidden') ?? [])].map((x) => x.textContent).join('|'),
            titles: [...(dd('Grahas')?.querySelectorAll('.yo-g, .yo-varies[title]') ?? [])].map((x) => x.getAttribute('title') ?? ''),
          },
          // the visible text: a value the birth time decides adds its spoken words (VARIES_SR), read apart below
          placed: seen(dd('Placed')),
          placedSpoken: spoken(dd('Placed')),
          placedVaries: [...(dd('Placed')?.querySelectorAll('.yo-run') ?? [])].map(run),
          placedEmpty: dd('Placed')?.querySelector('.yo-run') ? null : { ...mark(dd('Placed')), spoken: spoken(dd('Placed')) },
          functional: seen(dd('Functional')),
          functionalSpoken: spoken(dd('Functional')),
          // each participant's run (ruling W14): its graha marked when the participants can vary, its verdict when the
          // working Lagna's natures do
          functionalVaries: [...(dd('Functional')?.querySelectorAll('.yo-run') ?? [])].map(run),
          functionalEmpty: dd('Functional')?.querySelector('.yo-run') ? null : { ...mark(dd('Functional')), spoken: spoken(dd('Functional')) },
          disc: card.querySelector('.yo-disc')?.getAttribute('aria-expanded') ?? null,
          readings: card.querySelector('.yo-readings') && !card.querySelector('.yo-readings').hidden ? [...card.querySelectorAll('.yo-readings li')].map((li) => t(li)) : null,
          conds: [...card.querySelectorAll('table.yo-cl tbody tr')].map((tr) => ({
            id: tr.dataset.cond,
            group: tr.dataset.group,
            pass: tr.dataset.pass === 'true',
            letter: t(tr.cells[0]),
            label: seen(tr.cells[1]).replace(/\s*Unverified$/, ''),
            // a label's graha read from the Lagna (a Viparīta's lord, ruling W14): its mark, the cell's title and words
            labelVary: { attr: tr.cells[1].dataset.varies ?? '', dotted: tr.cells[1].querySelectorAll('.yo-varies').length, sr: [...tr.cells[1].querySelectorAll('.visually-hidden')].map((x) => x.textContent).join('|'), title: tr.cells[1].getAttribute('title') ?? '' },
            unverified: !!tr.cells[1].querySelector('.badge'),
            // the visible text: a value the working Lagna decides adds its spoken words (VARIES_SR), and the empty value
            // its "none" (W15), read apart in `vary`
            value: seen(tr.cells[2]),
            vary: { dotted: tr.cells[2].querySelectorAll('.yo-varies').length, sr: [...tr.cells[2].querySelectorAll('.visually-hidden')].map((x) => x.textContent).join('|'), title: tr.cells[2].querySelector('.yo-varies')?.getAttribute('title') ?? '' },
            // the visible word: a result the working Lagna decides adds its spoken words (VARIES_SR), read apart in `resVary`
            result: t(tr.cells[3]).replaceAll(', varies with birth time', ''),
            resVary: { dotted: tr.cells[3].querySelectorAll('.yo-varies').length, sr: [...tr.cells[3].querySelectorAll('.visually-hidden')].map((x) => x.textContent).join('|'), title: tr.cells[3].querySelector('.yo-varies')?.getAttribute('title') ?? '', glyph: !!tr.cells[3].querySelector('.yo-res > .ico, .yo-res > svg') },
            h: Math.round(tr.getBoundingClientRect().height * 100) / 100,
          })),
          cancels: [...card.querySelectorAll('table.yo-cx tbody tr')].map((tr) => ({
            rule: tr.dataset.rule,
            applies: tr.dataset.applies === 'true',
            label: t(tr.cells[0]),
            value: seen(tr.cells[1]),
            vary: { dotted: tr.cells[1].querySelectorAll('.yo-varies').length, sr: [...tr.cells[1].querySelectorAll('.visually-hidden')].map((x) => x.textContent).join('|') },
            result: t(tr.cells[2]).replaceAll(', varies with birth time', ''),
            resVary: { dotted: tr.cells[2].querySelectorAll('.yo-varies').length, sr: [...tr.cells[2].querySelectorAll('.visually-hidden')].map((x) => x.textContent).join('|'), title: tr.cells[2].querySelector('.yo-varies')?.getAttribute('title') ?? '' },
          })),
          caps: [...card.querySelectorAll('.yo-cap')].map((c) => t(c)),
          // Ruling W15: every "—" of the card is the empty value (hidden from a screen reader, which hears the "none" after
          // it), and no fact value or Value cell shows the word "none" (a sentence keeps its words: "None in this rule.")
          empty: (() => {
            const dashes = []
            const words = []
            const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT)
            for (let n = w.nextNode(); n; n = w.nextNode()) {
              const s = (n.textContent ?? '').trim()
              const el = n.parentElement
              if (!el || el.closest('.visually-hidden')) continue
              if (s.includes('—')) {
                const sr = el.nextElementSibling
                dashes.push(s === '—' && el.getAttribute('aria-hidden') === 'true' && sr?.matches('.visually-hidden') && sr.textContent === 'none' ? 'ok' : `"${t(el.parentElement)}" (${el.outerHTML.slice(0, 90)})`)
              }
              if (/^none$/i.test(s) && el.closest('dd.yo-grahas, dd.yo-placed, dd.yo-fn, td.yo-val')) words.push(t(el.closest('dd, td')))
            }
            return { dashes, words }
          })(),
          notes: [...card.querySelectorAll('.yo-body > p.yo-note')].map((p) => t(p)),
        }
      : null,
  }
}

/** In the page: the natures page's table, derivation and by-verdict cards. */
function readNatures() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return null
  const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const tbl = root.querySelector('.fn-table')
  // the visible text: a value the working Lagna decides adds its spoken words (VARIES_SR), and the empty value its "none"
  // (W15), read apart in `vary` and `spoken`
  const v = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll('.visually-hidden')) x.remove()
    return t(c)
  }
  /** The text as spoken: what is hidden from a screen reader (`aria-hidden`: the empty value's "—") left out. */
  const spoken = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll('[aria-hidden="true"]')) x.remove()
    return t(c)
  }
  /** A value's unknown-time mark: its dotted runs, its spoken words, the dotted run's (or the chip's) title. */
  const vary = (el) => ({ dotted: el?.querySelectorAll('.yo-varies').length ?? 0, sr: [...(el?.querySelectorAll('.visually-hidden') ?? [])].map((x) => x.textContent).join('|'), title: el?.querySelector('.yo-varies')?.getAttribute('title') ?? el?.getAttribute('title') ?? '' })
  /**
   * A tag's or a badge's unknown-time mark (W16, W18): the frame itself marked (`.vy`; base.css's one rule for a marked
   * tag or badge draws its word's rule), no mark of the view's own inside it (`inner`), its drawn word (the `aria-hidden`
   * child) dotted (`rule`, computed), its spoken words (the visually hidden copy) and its title.
   */
  const frame = (x) => {
    const w = x.querySelector(':scope > [aria-hidden="true"]')
    const cs = w ? getComputedStyle(w) : null
    return {
      marked: x.classList.contains('vy'),
      inner: x.querySelectorAll('.yo-varies, .vy').length,
      word: t(w ?? x),
      rule: !!cs && cs.textDecorationLine === 'underline' && cs.textDecorationStyle === 'dotted' && getComputedStyle(x).textDecorationLine === 'none',
      spoken: [...x.querySelectorAll('.visually-hidden')].map((y) => y.textContent).join('|'),
      title: x.getAttribute('title') ?? '',
    }
  }
  /** The marks of a run of text: its dotted runs and its marked frames (W18: a tag or badge is marked on its frame). */
  const MARKS = '.yo-varies, :is(.tag, .badge).vy'
  /** The spoken words of a run outside its frames (a frame speaks its own word, `frame`). */
  const srOut = (el) => [...(el?.querySelectorAll('.visually-hidden') ?? [])].filter((x) => !x.closest('.tag, .badge')).map((x) => x.textContent).join('|')
  return {
    error: t(root.querySelector('.empty-well.is-error')),
    head: t(tbl?.querySelector('.yo-head .h-note')),
    headSign: vary(tbl?.querySelector('.yo-head .h-note')),
    varies: !!tbl?.querySelector('.yo-head .tag.varies'),
    rows: [...(tbl?.querySelectorAll('tbody tr') ?? [])].map((tr) => ({
      g: tr.dataset.graha,
      sel: tr.classList.contains('sel'),
      natural: t(tr.cells[1]).replace(/, varies with birth time$/, ''),
      naturalTitle: tr.cells[1]?.getAttribute('title') ?? '',
      naturalVary: vary(tr.cells[1]),
      lord: v(tr.cells[2]),
      lordSpoken: spoken(tr.cells[2]),
      lordVary: vary(tr.cells[2]),
      fn: v(tr.cells[3]),
      fnVary: vary(tr.cells[3]),
      src: v(tr.cells[4]),
      srcVary: vary(tr.cells[4]),
      // each Notes tag's own mark (ruling W14), on its frame (W18)
      notesVary: [...tr.cells[6].querySelectorAll('.tag, .badge')].map((x) => frame(x)),
      srcTitle: tr.cells[4]?.getAttribute('title') ?? null,
      flags: [...tr.cells[5].querySelectorAll('.tag')].map((x) => v(x)),
      flagVary: [...tr.cells[5].querySelectorAll('.tag')].map((x) => frame(x)),
      flagKeys: [...tr.cells[5].querySelectorAll('.tag')].map((x) => x.dataset.flag),
      differs: !!tr.cells[6].querySelector('.fn-differs'),
      disputed: !!tr.cells[6].querySelector('.badge-disputed'),
      qualified: [...tr.cells[6].querySelectorAll('.tag')].some((x) => v(x) === 'Qualified'),
    })),
    deriv: {
      note: t(root.querySelector('.fn-deriv .yo-head .h-note')),
      noteVary: vary(root.querySelector('.fn-deriv .yo-head .h-note')),
      varies: !!root.querySelector('.fn-deriv .yo-head .tag.varies'),
      dts: Object.fromEntries([...root.querySelectorAll('.fn-deriv dd[data-row]')].map((d) => [d.dataset.row, t(d.previousElementSibling)])),
      rows: Object.fromEntries([...root.querySelectorAll('.fn-deriv dd[data-row]')].map((d) => [d.dataset.row, t(d)])),
      // per row, its unknown-time marks: dotted runs in the term and the text, the spoken words, the dotted runs' titles,
      // and the visible text without the spoken words
      vary: Object.fromEntries(
        [...root.querySelectorAll('.fn-deriv dd[data-row]')].map((d) => [
          d.dataset.row,
          {
            dt: d.previousElementSibling?.querySelectorAll(MARKS).length ?? 0,
            dd: d.querySelectorAll(MARKS).length,
            sr: srOut(d),
            // ", varies with birth time" spoken in the row, its frames included: once a row
            srN: [...d.querySelectorAll('.visually-hidden')].filter((x) => (x.textContent ?? '').endsWith(', varies with birth time')).length,
            frames: [...d.querySelectorAll('.tag, .badge')].map((x) => frame(x)),
            titles: [...(d.previousElementSibling?.querySelectorAll(MARKS) ?? []), ...d.querySelectorAll(MARKS)].map((x) => x.getAttribute('title') ?? ''),
            text: v(d),
          },
        ]),
      ),
      // each note, and its unknown-time marks (ruling W14, QA S2-q2): data-varies, the marks (the tag, marked on its frame
      // (W18), and the sentence's dotted run), their titles, the spoken words outside the tag (the tag speaks its own
      // word, `frame`), and the seen text left outside every mark
      notes: [...root.querySelectorAll('.fn-deriv p.yo-note')].map((p) => {
        let outside = ''
        const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
        for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement?.closest(`${MARKS}, .visually-hidden`)) outside += n.textContent
        const tag = p.querySelector(':scope > :is(.tag, .badge)')
        return {
          kind: p.dataset.note,
          text: v(p),
          seen: v(p),
          varies: p.dataset.varies === 'true',
          dotted: p.querySelectorAll(MARKS).length,
          titles: [...p.querySelectorAll(MARKS)].map((x) => x.getAttribute('title') ?? ''),
          sr: srOut(p),
          tag: tag ? frame(tag) : null,
          outside: outside.trim(),
        }
      }),
    },
    verdict: {
      title: t(root.querySelector('.fn-verdict .yo-head h2')),
      titleVary: vary(root.querySelector('.fn-verdict .yo-head h2')),
      varies: !!root.querySelector('.fn-verdict .yo-head .tag.varies'),
      note: t(root.querySelector('.fn-verdict .yo-head .h-note')),
      dts: Object.fromEntries([...root.querySelectorAll('.fn-verdict dd[data-row]')].map((d) => [d.dataset.row, t(d.previousElementSibling)])),
      rows: Object.fromEntries([...root.querySelectorAll('.fn-verdict dd[data-row]')].map((d) => [d.dataset.row, [...d.querySelectorAll('.yo-g')].map((b) => b.dataset.graha)])),
      // a row without a graha: its text as seen and as spoken (the empty value, W15: "—" spoken "none")
      empty: Object.fromEntries([...root.querySelectorAll('.fn-verdict dd[data-row]')].filter((d) => !d.querySelector('.yo-g')).map((d) => [d.dataset.row, { seen: v(d), spoken: spoken(d) }])),
      // each row's marks (ruling W14): data-varies, the buttons marked of all, the empty value marked
      vary: Object.fromEntries(
        [...root.querySelectorAll('.fn-verdict dd[data-row]')].map((d) => [
          d.dataset.row,
          { attr: d.dataset.varies === 'true', btns: d.querySelectorAll('.yo-g').length, marked: d.querySelectorAll('.yo-g[data-varies="true"] > .yo-varies').length, dash: d.querySelectorAll('.t3.yo-varies').length, sr: [...d.querySelectorAll('.visually-hidden:not(.sr-text)')].map((x) => x.textContent).join('|') },
        ]),
      ),
    },
  }
}

const yogasView = (page) => page.locator('.tab-panel:visible .view-yogas.yo-root')
async function selectYoga(page, key) {
  await yogasView(page).locator(`[role="option"][data-key="${key}"]`).click()
  await page.locator(`.tab-panel:visible .yo-card[data-yoga="${key}"]`).waitFor()
}
async function setSub(page, label) {
  const r = page.getByRole('radiogroup', { name: 'Yogas view' }).getByRole('radio', { name: label, exact: true })
  if (!(await r.isChecked())) await r.check()
  await page.waitForTimeout(150)
}
async function shotSettled(ctx, name, target) {
  await ctx.page.waitForTimeout(900)
  await ctx.shot(name, target)
}
async function modeNow(ctx) {
  const g = ctx.page.getByRole('radiogroup', { name: 'Label language' })
  for (const [name, v] of [
    ['English', 'English'],
    ['IAST', 'IAST'],
    ['देवनागरी', 'hi'],
  ]) {
    if (await g.getByRole('radio', { name, exact: true }).isChecked()) return v
  }
  return 'English'
}
/** The inspector docked (the reference layout of S2 §3.2); returns whether it was open. */
async function dockInspector(page, open = true) {
  const b = page.getByRole('button', { name: 'Inspector', exact: true })
  if (!(await b.count())) return null
  const was = (await b.getAttribute('aria-pressed')) === 'true'
  if (was !== open) {
    await b.click()
    await page.waitForTimeout(300)
  }
  return was
}

/**
 * W18: the dotted rule under each varies mark of the visible Yogas view matched by `sel` that holds Devanagari, read from
 * device pixels (lib/varies.mjs) where it shows (scrolled into view): whole, clear of the matras and with its foot inside
 * its box: a list row (which must be 24 px high), a graha button, a tag, a cell or a fact; a head's mark inside its head
 * (`.yo-head`, the line the eye reads it on: the note's own 14 px box and the title's 20 px one are tighter than the
 * 24 px head they sit in), and a title whose note wraps under it (the by-verdict head) with its rule clear of the note's
 * ink by at least one device pixel row. The surface under a mark is the colour the eye sees: a translucent wash (the
 * selected row's `--accent-wash`, a hovered row's) laid over the opaque one under it; `varyMarks` takes the wash's
 * colour without its alpha, which reads the whole band under a selected row as ink. Returns each mark's reading
 * (`row`: a list row's) and the faults.
 */
async function readDevaRules(page, sel) {
  await page.mouse.move(0, 0)
  const n = await page.evaluate(markDevaVaries, sel)
  const seen = []
  const off = []
  for (let i = 0; i < n; i++) {
    const where = await page.evaluate(markPlace, i)
    // a title over a wrapped note is read in its own line box (the capture stops above the note's ink); any other
    // head's mark in the head
    const line = where.under !== null ? '.yo-head > h2' : '.yo-opt, .yo-g, .tag, td, dd, dt, .yo-head'
    const [b] = await page.evaluate(varyMarks, { marks: `[data-e2e-mark="${i}"]`, line })
    if (!b) continue
    if (where.surf) b.surf = where.surf
    const r = await readRule(page, b)
    const bad = ruleFaults(b, r, { inLine: where.under === null })
    if (r && where.under !== null) {
      if (r.foot > where.headBottom - b.base + 0.01) bad.push(`its foot ${r.foot} px under the baseline, past its head (${Math.round((where.headBottom - b.base) * 100) / 100})`)
      const gap = await inkGap(page, b, r, where.under)
      if (gap === null || gap < 1) bad.push(`its rule ${gap === null ? 'not clear of' : `${gap} device px from`} the note's ink under it`)
      else where.said = `, ${gap} device px over the note's ink`
    }
    if (where.row && where.h !== 24) bad.push(`its row ${where.h} px high`)
    seen.push({ row: where.row, said: `${ruleSaid(b, r)}${where.said ?? ''}` })
    if (bad.length) off.push(`“${b.text}”: ${bad.join(', ')}`)
  }
  await page.evaluate(() => document.querySelectorAll('[data-e2e-mark]').forEach((el) => el.removeAttribute('data-e2e-mark')))
  return { seen, off }
}

/**
 * W18 inside a frame (base.css `:is(.tag, .badge).vy`, the one rule for a marked tag or badge): every marked tag and badge
 * of the visible Yogas view (the Flags chips, the Notes tags, the Derivation's conflict tag and its notes' tags), read
 * from device pixels by the shared reader (lib/varies.mjs `tagMarks`, `readTagRule`, `tagRuleFaults`) with its holder
 * scrolled into view: its word in the third text ink, dotted 1 px with skip-ink off, the rule whole, clear of the word,
 * inside the frame with a clear device row to the ring, the frame itself undecorated (no second rule); no mark of the
 * view's own inside any frame (the 2 px `.yo-varies` rule yogas.css drew there, skip-ink on, cut round the g of
 * `Rājayoga-kāraka`: QA S2-q3 52); and the marked frames of one holder (a Flags cell, a Notes cell: a tag's inline block
 * and a badge's inline flex side by side) draw their rules on one device row. Returns each reading and the faults.
 */
async function readFrameRules(page) {
  await page.mouse.move(0, 0)
  const at = await page.evaluate(() => {
    for (const el of document.querySelectorAll('[data-e2e-fhost]')) el.removeAttribute('data-e2e-fhost')
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const root = panel?.querySelector('.view-yogas.yo-root')
    if (!root) return { n: 0, inner: ['no view'] }
    const inner = [...root.querySelectorAll(':is(.tag, .badge) :is(.yo-varies, .vy)')].map((x) => `“${(x.textContent ?? '').trim()}” marked inside “${(x.closest('.tag, .badge')?.textContent ?? '').trim()}”`)
    const hosts = [...new Set([...root.querySelectorAll(':is(.tag, .badge).vy')].filter((x) => x.getClientRects().length > 0).map((x) => x.parentElement))]
    hosts.forEach((h, i) => h.setAttribute('data-e2e-fhost', String(i)))
    return { n: hosts.length, inner }
  })
  const seen = []
  const off = [...at.inner]
  for (let i = 0; i < at.n; i++) {
    await page.evaluate((j) => document.querySelector(`[data-e2e-fhost="${j}"]`)?.scrollIntoView({ block: 'center' }), i)
    await page.waitForTimeout(60)
    const [g] = await page.evaluate(tagMarks, { scope: `[data-e2e-fhost="${i}"]` })
    const rows = []
    for (const t of g?.tags.filter((x) => x.open) ?? []) {
      const r = await readTagRule(page, t)
      const bad = tagRuleFaults(t, r)
      if (r) rows.push(Math.round(r.at * r.k))
      seen.push(tagRuleSaid(t, r))
      if (bad.length) off.push(`“${t.text}”: ${bad.join(', ')}`)
    }
    if (new Set(rows).size > 1) off.push(`the marked frames of “${(g?.tags ?? []).map((x) => x.text).join(' ')}” draw their rules on ${new Set(rows).size} device rows (${rows.join(', ')})`)
  }
  await page.evaluate(() => document.querySelectorAll('[data-e2e-fhost]').forEach((el) => el.removeAttribute('data-e2e-fhost')))
  return { seen, off }
}

/**
 * W18 under a Derivation note whose sentence is one dotted run over several lines (QA S2-q2: the working Lagna's dispute,
 * dotted under an unknown birth time; in Devanagari it holds सूर्य, चन्द्र, लग्न and the sign): each line's piece of the
 * run read as a mark of its own from device pixels (lib/varies.mjs `readRule`), its rule whole, clear of the matras and
 * with its foot inside its own line box (the note's lines are its line-height apart; a line box taller than that is a
 * fault of its own, so the arithmetic of the lines below it holds). Returns each line's reading and the faults.
 */
async function readNoteRules(page) {
  await page.mouse.move(0, 0)
  const at = await page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const run = panel?.querySelector('.view-yogas .fn-deriv p.yo-note > .yo-varies.vy')
    if (!run) return null
    run.scrollIntoView({ block: 'center' })
    return true
  })
  if (!at) return { seen: [], off: ['no dotted note'] }
  await page.waitForTimeout(150)
  const m = await page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const run = panel.querySelector('.view-yogas .fn-deriv p.yo-note > .yo-varies.vy')
    const p = run.parentElement
    const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
    let surf = null
    for (let e = run; e && !surf; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) surf = rgb(bg)
    }
    const z = document.createElement('i')
    Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
    run.insertBefore(z, run.firstChild)
    const base0 = z.getBoundingClientRect().top
    z.remove()
    const frags = [...run.getClientRects()].filter((q) => q.width > 1)
    const L = parseFloat(getComputedStyle(p).lineHeight)
    const pr = p.getBoundingClientRect()
    const pt = pr.top + parseFloat(getComputedStyle(p).paddingTop)
    return {
      L,
      h: pr.height,
      n: frags.length,
      deva: !!run.querySelector(':is([lang="sa-Deva"], [lang="hi"])'),
      offset: getComputedStyle(run).textUnderlineOffset,
      lines: frags.map((q, i) => ({ text: `line ${i + 1}`, deva: true, l: q.left, r: q.right, base: base0 + (q.top - frags[0].top), lineBottom: pt + (i + 1) * L, ink: rgb(getComputedStyle(run).color), surf, offset: getComputedStyle(run).textUnderlineOffset })),
    }
  })
  const off = []
  const seen = []
  if (Math.abs(m.h - m.n * m.L) > 0.5) off.push(`the note is ${m.h} px high for ${m.n} lines of ${m.L} px (a line box stretched)`)
  if (!m.deva) off.push('the note holds no Devanagari')
  for (const b of m.lines) {
    const r = await readRule(page, b)
    const bad = ruleFaults(b, r, { inLine: true })
    seen.push(ruleSaid(b, r))
    if (bad.length) off.push(`${b.text}: ${bad.join(', ')}`)
  }
  return { seen, off, lines: m.n, lineHeight: m.L, offset: m.offset }
}

/**
 * In the page: mark `i` (`data-e2e-mark`, markDevaVaries) scrolled into view; whether it stands in a list row and the
 * row's height; its head's bottom and the top of a head note that wraps under it (null when none); and the surface the
 * eye sees under it (each ancestor's background from the first opaque one in, its alpha laid over what is under it;
 * null when a colour does not parse).
 */
function markPlace(i) {
  const el = document.querySelector(`[data-e2e-mark="${i}"]`)
  if (!el) return { row: false, h: 0, headBottom: 0, under: null, surf: null }
  el.scrollIntoView({ block: 'center' })
  const o = el.closest('.yo-opt')
  const head = el.closest('.yo-head')
  let under = null
  if (head) {
    const r = el.getBoundingClientRect()
    for (const nt of head.querySelectorAll('.h-note')) {
      const q = nt.getBoundingClientRect()
      if (!nt.contains(el) && q.top >= r.bottom - 1 && q.left < r.right && q.right > r.left) under = q.top
    }
  }
  const layers = []
  let base = null
  for (let e = el; e && !base; e = e.parentElement) {
    const c = getComputedStyle(e).backgroundColor
    const m = c.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/)
    if (!m) return { row: !!o, h: o ? Math.round(o.getBoundingClientRect().height * 100) / 100 : 0, headBottom: head?.getBoundingClientRect().bottom ?? 0, under, surf: null }
    const a = m[4] === undefined ? 1 : Number(m[4])
    if (a >= 1) base = [Number(m[1]), Number(m[2]), Number(m[3])]
    else if (a > 0) layers.push({ c: [Number(m[1]), Number(m[2]), Number(m[3])], a })
  }
  const surf = base ? layers.reverse().reduce((s, { c, a }) => s.map((v, k) => v * (1 - a) + c[k] * a), base) : null
  return { row: !!o, h: o ? Math.round(o.getBoundingClientRect().height * 100) / 100 : 0, headBottom: head?.getBoundingClientRect().bottom ?? 0, under, surf }
}

/**
 * The clear device pixel rows between a title's dotted rule (its foot, readRule) and the ink of the note wrapped under
 * it, across the title's text: the rows from the rule's foot down to the first row where a pixel stands a fifth or more
 * of the way from the surface toward the mark's ink (the note's text-3 ink is the mark's). Null when the capture holds
 * no such row (the note not under the title).
 */
async function inkGap(page, b, r, under) {
  const y0 = b.base + r.foot
  const clip = { x: Math.floor(b.l), y: Math.floor(y0), width: Math.max(1, Math.ceil(b.r) - Math.floor(b.l)), height: Math.max(1, Math.ceil(under + 12 - y0)) }
  const img = decodePng(await page.screenshot({ clip }))
  const k = img.w / clip.width
  const d = b.ink.map((v, j) => v - b.surf[j])
  const dd = d.reduce((a, v) => a + v * v, 0) || 1
  const skip = Math.round((y0 - clip.y) * k)
  for (let y = skip; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) if (img.px(x, y).reduce((a, v, j) => a + (v - b.surf[j]) * d[j], 0) / dd > 0.2) return y - skip
  }
  return null
}

/**
 * In the page: tags each varies mark matched by `sel` in the visible Yogas view that holds Devanagari and stands on one
 * line (`data-e2e-mark`, 0..n-1; W18). Returns n. A mark is on one line when its text boxes share a band (a Devanagari
 * run's box is taller than a Latin one's, so their tops differ).
 */
function markDevaVaries(sel) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  for (const el of document.querySelectorAll('[data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
  if (!root) return 0
  const deva = ':is(.deva, [lang="hi"], [lang="sa"], [lang="sa-Deva"])'
  let k = 0
  for (const el of root.querySelectorAll(sel)) {
    if (!el.matches(deva) && !el.querySelector(deva)) continue
    const rg = document.createRange()
    rg.selectNodeContents(el)
    const rs = [...rg.getClientRects()].filter((q) => q.width > 1 && q.height > 1)
    if (!rs.length || Math.max(...rs.map((q) => q.top)) >= Math.min(...rs.map((q) => q.bottom))) continue
    el.setAttribute('data-e2e-mark', String(k++))
  }
  return k
}

/** In the page: IAST or Devanagari text of the view without its lang (as jaimini.mjs `untagged`). */
function untagged(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return ['no view']
  const bad = new Set()
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = (n.textContent ?? '').trim()
    const el = n.parentElement
    if (!t || !el) continue
    const lang = el.closest('[lang]')?.getAttribute('lang') ?? ''
    if (/[āīūṛṝḷṃṅñṭḍṇśṣḥĀĪŪṚṜḶṂṄÑṬḌṆŚṢḤ]/.test(t) && !lang.startsWith('sa')) bad.add(`"${t.slice(0, 32)}" (${lang || 'no lang'})`)
    if (/[ऀ-ॿ]/.test(t) && lang !== 'sa-Deva') bad.add(`"${t.slice(0, 32)}" (${lang || 'no lang'})`)
  }
  return [...bad]
}
/** In the page: texts of the view cut to an ellipsis, and a workspace that scrolls sideways. */
function clippedIn(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return ['no view']
  const out = []
  for (const el of root.querySelectorAll('*')) {
    // Spoken-only words (`.visually-hidden`, base.css: a 1 px box that clips its text by design) are not shown text.
    if (el.getClientRects().length === 0 || el.closest('.visually-hidden')) continue
    const cs = getComputedStyle(el)
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push(`"${(el.textContent ?? '').trim().slice(0, 40)}" ${el.scrollWidth}>${el.clientWidth}`)
    // A one-line text wider than its box (nowrap) spills past it: a row's label, a tag.
    if (cs.overflowX !== 'visible' && cs.overflowX !== 'clip' && el.scrollWidth > el.clientWidth + 1 && !el.matches('.yo-lb, .yo-body')) out.push(`"${(el.textContent ?? '').trim().slice(0, 40)}" scrolls ${el.scrollWidth}>${el.clientWidth}`)
  }
  for (const el of root.querySelectorAll('.yo-lb, .yo-body')) if (el.scrollWidth > el.clientWidth + 1) out.push(`${el.className} scrolls sideways ${el.scrollWidth}>${el.clientWidth}`)
  const ws = document.querySelector('.workspace')
  if (ws && ws.scrollWidth > ws.clientWidth + 1) out.push(`the workspace scrolls sideways ${ws.scrollWidth}>${ws.clientWidth}`)
  return out
}
/** In the page: texts holding Latin digits under Devanagari numerals, leaving out the source citations. */
function latinDigits(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return { deva: 0, latin: ['no view'] }
  const latin = new Set()
  let deva = 0
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement
    const t = (n.textContent ?? '').trim()
    if (!t || !el || el.closest('[hidden]')) continue
    if (/[०-९]/.test(t)) deva += 1
    const rest = t
      .replace(/\bBPHS (?:ch\. )?\d+(?:\.\d+)?(?:[–-]\d+)?(?:, \d+\.\d+(?:[–-]\d+)?)*/g, '')
      .replace(/\b(?:Phaladīpikā|Bṛhat Jātaka|Jātaka Pārijāta) \d+(?:\.\d+)?(?:[–-]\d+)?(?:, \d+\.\d+(?:[–-]\d+)?)*(?: \(first clause\))?/g, '')
      .replace(/\bRaman, yoga \d+/g, '')
      .replace(/\b34\.\d+(?:[–-]\d+)?/g, '')
    if (/[0-9]/.test(rest)) latin.add(t.slice(0, 48))
  }
  return { deva, latin: [...latin] }
}

/**
 * In the page: the visible conditions card's condition rows against the wrap rule (S2 §4.2, yogas.css `.yo-lbl`): each
 * row's id, its height, its label's width set on one line (`natural`, the spoken-only words set aside), the Condition
 * column's content width (`room`) and the lines its label takes (its text's line boxes, by their tops). Null with no card.
 */
function labelWraps() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const card = panel?.querySelector('.view-yogas section.yo-card')
  if (!card) return null
  const r2 = (v) => Math.round(v * 100) / 100
  return [...card.querySelectorAll('table.yo-cl tbody tr')].map((tr) => {
    const td = tr.cells[1]
    const cs = getComputedStyle(td)
    const room = td.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const hidden = [...td.querySelectorAll('.visually-hidden')]
    for (const h of hidden) h.style.setProperty('display', 'none')
    const tops = []
    const walk = document.createTreeWalker(td, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const r = document.createRange()
      r.selectNodeContents(n)
      for (const q of r.getClientRects()) if (q.width > 0 && !tops.some((t) => Math.abs(t - q.top) < 8)) tops.push(q.top)
    }
    td.style.setProperty('white-space', 'nowrap')
    const range = document.createRange()
    range.selectNodeContents(td)
    const natural = range.getBoundingClientRect().width
    td.style.removeProperty('white-space')
    for (const h of hidden) h.style.removeProperty('display')
    return { id: tr.dataset.cond, h: r2(tr.getBoundingClientRect().height), natural: r2(natural), room: r2(room), lines: tops.length }
  })
}

/**
 * In the page: every one-line table cell of the view whose text runs past its content box into the next column (the
 * Group header ran into "Condition": overflow is visible, so no scroll width shows it), each with its ink width and room.
 */
function cellSpills() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return ['no view']
  const out = []
  for (const c of root.querySelectorAll('table.ptable th, table.ptable td')) {
    if (c.getClientRects().length === 0 || !c.textContent.trim()) continue
    const cs = getComputedStyle(c)
    const r = c.getBoundingClientRect()
    // The ink on screen: spoken-only words (`.visually-hidden`, a value's ", varies with birth time") lay out their text
    // past their clipped 1 px box and take no room, so they are set aside while the cell is measured.
    const hidden = [...c.querySelectorAll('.visually-hidden')]
    for (const h of hidden) h.style.setProperty('display', 'none')
    const range = document.createRange()
    range.selectNodeContents(c)
    const ink = range.getBoundingClientRect()
    for (const h of hidden) h.style.removeProperty('display')
    const room = r.right - parseFloat(cs.paddingRight)
    if (ink.right > room + 0.5 || ink.left < r.left - 0.5) out.push(`"${c.textContent.trim().slice(0, 24)}" ${Math.round(ink.width * 100) / 100} px of ink in ${Math.round((room - r.left - parseFloat(cs.paddingLeft)) * 100) / 100}`)
  }
  return out
}

/**
 * In the page: each condition and cancellation row whose Result word does not stand on the line of its Value text (the
 * inline-flex result had set "fails" 1 px above the row's other words), with the offset in CSS px.
 */
function resultOffsets() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return ['no view']
  const textBox = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim()) continue
      const r = document.createRange()
      r.selectNodeContents(n)
      const b = r.getClientRects()[0]
      if (b) return b
    }
    return null
  }
  const out = []
  for (const tr of root.querySelectorAll('table.yo-cl tbody tr, table.yo-cx tbody tr')) {
    const res = textBox(tr.querySelector('.yo-res'))
    const val = textBox(tr.querySelector('.yo-val'))
    if (!res || !val || tr.querySelector('.yo-val').getClientRects().length > 1) continue
    const d = Math.round((res.bottom - val.bottom) * 100) / 100
    // a Value that wraps to two lines is centred differently; compare one-line values only
    if (val.height <= 20 && Math.abs(d) > 0.5) out.push(`${tr.dataset.cond ?? tr.dataset.rule} ${d}`)
  }
  return out
}

/** In the page: the Combinations row's geometry against the workspace's content box (S2 §3.3). */
function fillFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  const ws = root?.closest('.workspace')
  if (!root || !ws) return null
  const wr = ws.getBoundingClientRect()
  const wcs0 = getComputedStyle(ws)
  const pb = parseFloat(wcs0.paddingBottom) || 0
  // The content box as laid out (fractional), not from the whole-pixel clientHeight: the view measures it so (Yogas.tsx).
  const contentBottom = wr.bottom - (parseFloat(wcs0.borderBottomWidth) || 0) - pb
  const r = (el) => el?.getBoundingClientRect()
  const list = r(root.querySelector('.yo-list'))
  const card = r(root.querySelector('.yo-card'))
  const heads = [...root.querySelectorAll('table.ptable thead tr')].map((tr) => Math.round(tr.getBoundingClientRect().height * 100) / 100)
  const rows = [...root.querySelectorAll('table.yo-cl tbody tr, table.yo-cx tbody tr')].map((tr) => Math.round(tr.getBoundingClientRect().height * 100) / 100)
  const opts = [...root.querySelectorAll('.yo-opt')].map((o) => Math.round(o.getBoundingClientRect().height * 100) / 100)
  // What lengthens the workspace when it scrolls: every box in it (in flow or absolute, the workspace's `contain: layout`
  // makes it their containing block) whose margin box ends below the content box and that no scroller or clip between it
  // and the workspace holds, deepest first (QA S2-q1: a 6–7 px scroll after the Raman variant, cause not in the row).
  const culprits = []
  const over = ws.scrollHeight > ws.clientHeight + 1
  // A scrollbar that stays after its overflow went is the same defect to the reader (the cards narrower by its width):
  // QA S2-q1's Raman render had one with no overflow left (Chromium keeps an auto scrollbar a stale layout added).
  const wcs = getComputedStyle(ws)
  const wsBar = Math.round((ws.offsetWidth - ws.clientWidth - (parseFloat(wcs.borderLeftWidth) || 0) - (parseFloat(wcs.borderRightWidth) || 0)) * 100) / 100
  const wsScroll = over || wsBar > 0
  if (over) {
    const limit = ws.clientHeight - pb
    for (const el of ws.querySelectorAll('*')) {
      if (!el.getClientRects().length) continue
      const cs = getComputedStyle(el)
      if (cs.position === 'fixed') continue
      let held = false
      for (let a = el.parentElement; a && a !== ws; a = a.parentElement) {
        const ac = getComputedStyle(a)
        if (ac.overflowY !== 'visible' || ac.position === 'fixed') {
          held = true
          break
        }
      }
      if (held) continue
      const y = el.getBoundingClientRect().bottom + (parseFloat(cs.marginBottom) || 0) - (wr.top + ws.clientTop) + ws.scrollTop
      if (y > limit + 0.5) culprits.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} (${cs.position}) "${(el.textContent ?? '').trim().slice(0, 24)}" ends ${Math.round((y - limit) * 100) / 100} px below`)
    }
  }
  return {
    rootW: Math.round(root.getBoundingClientRect().width),
    listW: list ? Math.round(list.width * 100) / 100 : null,
    listBottom: list ? Math.round((contentBottom - list.bottom) * 100) / 100 : null,
    cardBottom: card ? Math.round((contentBottom - card.bottom) * 100) / 100 : null,
    stacked: list && card ? card.top >= list.bottom - 1 : null,
    wsScroll,
    wsOver: ws.scrollHeight - ws.clientHeight,
    wsBar,
    culprits: culprits.reverse().slice(0, 6),
    heads,
    rows,
    opts,
  }
}

/**
 * In the page: the selected option's box against the listbox's content box (S2 §8: the selection stays in view, with the
 * listbox's padding under it as under the last row, never against the card's edge).
 */
function selectedInList() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const lb = panel?.querySelector('.view-yogas .yo-lb')
  const opt = lb?.querySelector('[role="option"][aria-selected="true"]')
  if (!lb || !opt) return null
  const cs = getComputedStyle(lb)
  const edge = lb.getBoundingClientRect().top + lb.clientTop
  const top = edge + (parseFloat(cs.paddingTop) || 0)
  const bottom = edge + lb.clientHeight - (parseFloat(cs.paddingBottom) || 0)
  const r = opt.getBoundingClientRect()
  const px = (v) => Math.round(v * 100) / 100
  // S2 §4.1: the selected row stands whole below its group's heading, the heading whole in view (sticky, or in place
  // above a group's first row); and every row in view, wholly or in part and not under a heading, has its group's
  // heading whole in view (QA: "Present at the working moment" cut in half above Sunaphā; at 1280 × 800 the list began
  // at Ubhayacarī with "Present" out of view).
  const viewTop = edge
  const viewBottom = edge + lb.clientHeight
  const headOf = (o) => o.parentElement?.querySelector(':scope > .yo-gh')?.getBoundingClientRect() ?? null
  const h = headOf(opt)
  const lost = []
  for (const o of lb.querySelectorAll('[role="option"]')) {
    const or = o.getBoundingClientRect()
    const oh = headOf(o)
    const lo = Math.max(or.top, viewTop, ...[...lb.querySelectorAll('.yo-gh')].map((x) => x.getBoundingClientRect()).filter((x) => x.top <= or.top + 0.5 && x.bottom > or.top + 0.5).map((x) => x.bottom))
    const hi = Math.min(or.bottom, viewBottom)
    if (hi - lo > 0.5 && (!oh || oh.top < viewTop - 0.5 || oh.bottom > viewBottom + 0.5)) lost.push(o.dataset.key)
  }
  return {
    key: opt.dataset.key,
    above: px(top - r.top),
    below: px(r.bottom - bottom),
    inside: r.top >= top - 0.5 && r.bottom <= bottom + 0.5,
    head: h ? { top: px(h.top - viewTop), bottom: px(h.bottom - viewTop), sticky: getComputedStyle(opt.parentElement.querySelector(':scope > .yo-gh')).position === 'sticky' } : null,
    headInside: !!h && h.top >= viewTop - 0.5 && h.bottom <= viewBottom + 0.5,
    belowHead: !!h && r.top >= h.bottom - 0.5,
    lost,
    scrollTop: px(lb.scrollTop),
    hidden: px(lb.scrollHeight - lb.clientHeight),
  }
}

/** The group checks of `selectedInList` as one sentence's facts. */
const groupContext = (si) => si?.headInside === true && si.belowHead === true && si.lost.length === 0

/**
 * In the page: visible text of the view that writes the Lagna in Latin (in Devanagari mode every mention is `लग्न`, as
 * the chart header and the inspector write it). Left out, with their reason: titles (English by S2 §6) and the spoken
 * words. Functional §2.9's dispute and qualification notes in the Derivation card are in: they write the Lagna as a run
 * (S2 §5.2; QA S2-q1/61, when they were literal English, "for Pisces Lagna", they were left out).
 */
function latinLagna(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return ['no view']
  const out = []
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement
    if (!el || !/(?<!\p{L})Lagna(?!\p{L})/u.test(n.textContent ?? '')) continue
    if (el.closest('.visually-hidden, [hidden]') || el.getClientRects().length === 0) continue
    out.push(`"${(el.closest('p, dd, td, li, h2, .h-note, span') ?? el).textContent.replace(/\s+/g, ' ').trim().slice(0, 60)}"`)
  }
  return [...new Set(out)]
}

/**
 * In the page: the first text of every visual line of each wrapping graha dd (`sel`), against the dd's content edge
 * (QA S2-q1: a wrapped line's first button set its text 4 px in). Lines are told apart by their item's top.
 */
function ddLineStarts(sel) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return { out: ['no view'], lines: 0, wrapped: 0 }
  const out = []
  let lines = 0
  let wrapped = 0
  for (const dd of root.querySelectorAll(sel)) {
    if (!dd.getClientRects().length) continue
    const edge = dd.getBoundingClientRect().left + dd.clientLeft + parseFloat(getComputedStyle(dd).paddingLeft)
    const firsts = new Map()
    for (const it of dd.children) {
      const w = document.createTreeWalker(it, NodeFilter.SHOW_TEXT)
      let n = w.nextNode()
      while (n && !n.textContent.trim()) n = w.nextNode()
      if (!n) continue
      const rg = document.createRange()
      rg.selectNodeContents(n)
      const left = rg.getClientRects()[0]?.left
      if (left === undefined) continue
      const line = Math.round(it.getBoundingClientRect().top)
      if (!firsts.has(line) || left < firsts.get(line)) firsts.set(line, left)
    }
    lines += firsts.size
    if (firsts.size > 1) wrapped += 1
    let i = 0
    for (const [, left] of firsts) {
      i += 1
      if (Math.abs(left - edge) > 0.5) out.push(`${dd.dataset.row ?? dd.previousElementSibling?.textContent} line ${i}: ${Math.round((left - edge) * 100) / 100} px from the dd's edge`)
    }
  }
  return { out, lines, wrapped }
}

/** In the page: the natures page's two lower cards, their heads and first fact rows (QA S2-q1: half a row out of step). */
function naturesRowsFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  const px = (v) => (v === undefined ? null : Math.round(v * 100) / 100)
  const box = (sel) => root?.querySelector(sel)?.getBoundingClientRect()
  return {
    side: px(box('.fn-verdict')?.top) === px(box('.fn-deriv')?.top),
    heads: [px(box('.fn-deriv .yo-head')?.height), px(box('.fn-verdict .yo-head')?.height)],
    dt: [px(box('.fn-deriv .yo-facts dt')?.top), px(box('.fn-verdict .yo-facts dt')?.top)],
    bottoms: [px(box('.fn-deriv')?.bottom), px(box('.fn-verdict')?.bottom)],
  }
}

/**
 * In the page: every text of a card head that runs below the head's box, where the listbox or the card body painted over
 * it (a flex head shrunk to its 24 px floor under a tall list: "not counted", wrapped under the varies tag at 1280,
 * was cut in half by the sticky group heading).
 */
function headTextOutside() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return ['no view']
  const out = []
  for (const h of root.querySelectorAll('.yo-head')) {
    if (!h.getClientRects().length) continue
    const r = h.getBoundingClientRect()
    const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim() || n.parentElement?.closest('.visually-hidden, button')) continue
      const rg = document.createRange()
      rg.selectNodeContents(n)
      for (const b of rg.getClientRects()) if (b.bottom > r.bottom + 0.5) out.push(`"${n.textContent.trim().slice(0, 32)}" ends ${Math.round((b.bottom - r.bottom) * 100) / 100} px below its ${Math.round(r.height * 100) / 100} px head`)
    }
  }
  return out
}

/**
 * In the page: each head's varies tag against its title, by text baseline (a zero-size inline-block probe set before the
 * first text of each: its bottom is that line's baseline). Centred in its head, the tag stood on the baseline only in a
 * one-line head; where the note wrapped (the by-verdict card, the list head at 1280) its word stood 2 px above the
 * title's (cohesion S2-q2). Returns each tagged head's offset (tag − title, px) and the shown heads' count.
 */
function varTagBaselines() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return { heads: [], err: 'no view' }
  const baseline = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let n = w.nextNode()
    while (n && (!n.textContent.trim() || n.parentElement?.closest('.visually-hidden'))) n = w.nextNode()
    if (!n) return null
    const s = document.createElement('span')
    s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    n.parentNode.insertBefore(s, n)
    const y = s.getBoundingClientRect().bottom
    s.remove()
    return y
  }
  const heads = []
  for (const h of root.querySelectorAll('.yo-head')) {
    const tag = h.querySelector(':scope > .tag.varies')
    if (!h.getClientRects().length || !tag) continue
    const title = baseline(h.querySelector(':scope > h2'))
    const word = baseline(tag)
    const card = h.parentElement?.className.split(' ').find((c) => /^(yo|fn)-/.test(c)) ?? '?'
    heads.push({ card, d: title === null || word === null ? null : Math.round((word - title) * 100) / 100, h: Math.round(h.getBoundingClientRect().height * 100) / 100 })
  }
  return { heads, err: '' }
}

/**
 * The varies tags against their titles (`varTagBaselines`): exactly the `want` cards' heads carry one, and each tag's
 * word stands on its title's baseline within 0.5 px. An empty `want` is a failure: the step's chart must have tags to
 * measure.
 */
function checkTagBaselines(ctx, tb, want, label) {
  const off = tb.heads.filter((x) => x.d === null || Math.abs(x.d) > 0.5)
  const cards = tb.heads.map((x) => x.card)
  ctx.check(
    !tb.err && want.length > 0 && cards.join() === want.join() && off.length === 0,
    `${label}: the varies tag of each of the ${want.join(', ') || 'no'} heads stands on its title's baseline (±0.5 px; ${tb.err || tb.heads.map((x) => `${x.card} ${x.d} px in a ${x.h} px head`).join('; ') || 'no tagged head'})`,
  )
}

/**
 * In the page: each Derivation note's height against its lines (QA S2-f2, shot 61: the Devanagari graha, sign and Lagna
 * runs of a §2.9 note stood each line 17 px apart, not the note's 16). Lines are told apart by their words' tops.
 */
function derivNoteLines() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  return [...(root?.querySelectorAll('.fn-deriv p.yo-note') ?? [])].map((p) => {
    const tops = []
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.parentElement?.closest('.visually-hidden')) continue
      for (const m of n.textContent.matchAll(/\S+/g)) {
        const rg = document.createRange()
        rg.setStart(n, m.index)
        rg.setEnd(n, m.index + m[0].length)
        const r = rg.getClientRects()[0]
        if (r && !tops.some((t) => Math.abs(t - r.top) < 6)) tops.push(r.top)
      }
    }
    return { h: Math.round(p.getBoundingClientRect().height * 100) / 100, lines: tops.length, lh: parseFloat(getComputedStyle(p).lineHeight) }
  })
}

/** In the page: every note of the view that wraps and leaves one word alone on its last line (QA S2-q1: "derived"). */
function orphanNotes() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-yogas.yo-root')
  if (!root) return ['no view']
  const out = []
  for (const el of root.querySelectorAll('.h-note, .yo-note, .yo-readings li')) {
    if (!el.getClientRects().length) continue
    const tops = []
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.parentElement?.closest('.visually-hidden')) continue
      for (const m of n.textContent.matchAll(/\S+/g)) {
        const rg = document.createRange()
        rg.setStart(n, m.index)
        rg.setEnd(n, m.index + m[0].length)
        const r = rg.getClientRects()[0]
        if (r) tops.push({ t: r.top, word: m[0] })
      }
    }
    const lines = []
    for (const x of tops) {
      const l = lines.find((y) => Math.abs(y.t - x.t) < 4)
      if (l) l.words.push(x.word)
      else lines.push({ t: x.t, words: [x.word] })
    }
    lines.sort((a, b) => a.t - b.t)
    if (lines.length > 1 && lines.at(-1).words.length === 1) out.push(`"${(el.textContent ?? '').trim().slice(0, 32)}…" ends on "${lines.at(-1).words[0]}" alone`)
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// Checks shared by the steps
// ---------------------------------------------------------------------------------------------------

/** The list against the engine (S2 §11.1 step 1.2). */
async function checkList(ctx, eng, label) {
  const v = await ctx.page.evaluate(readView)
  const ys = eng.yogas.yogas
  const present = ys.filter((y) => y.present).map((y) => y.key)
  const absent = ys.filter((y) => !y.present).map((y) => y.key)
  const got = v.options.map((o) => o.key)
  ctx.check(JSON.stringify(got) === JSON.stringify([...present, ...absent]), `${label}: the list is the engine's present keys in order, then its absent keys (${got.length} rows: ${present.length} present, ${absent.length} not)`)
  // The group headings are the plain words under any birth time, and each row marks its own outcome (ruling W8, QA
  // S2-q1/38): the stale form headed a group "… at the working moment" whenever one of its items could vary, over rows
  // the engine decides for the whole birth day (Sunaphā, Amala, Rucaka) whose cards read the plain status. Under an
  // unknown time (`presentCount` null) the heading's title says the rows are grouped at the working moment.
  const wantGroups = [...(present.length ? [{ name: 'Present', n: String(present.length) }] : []), ...(absent.length ? [{ name: 'Not present', n: String(absent.length) }] : [])]
  ctx.check(JSON.stringify(v.groups) === JSON.stringify(wantGroups), `${label}: the group headings are the plain words and the counts the engine's (${JSON.stringify(v.groups)})`)
  const unknown = eng.yogas.presentCount === null
  // Ruling W14 (QA S2-q1/48): a group holds the items present (or not) at the working moment, so its count changes over
  // the birth day exactly when some item's outcome can (the engine's `presenceVaries`): then each count is the shared
  // varies mark (dotted, text-3, titled, spoken); otherwise plain. (The stale check asserted the counts plain under an
  // unknown time, beside 7 dotted rows that can change group.)
  const countsVary = unknown && ys.some(presenceVaries)
  const gOff = v.groupVary.filter((x) => x.attr !== countsVary || x.dotted !== (countsVary ? 1 : 0) || x.rule !== countsVary || x.sr !== (countsVary ? VARIES_SR : '') || x.title !== (countsVary ? VARIES_TITLE : ''))
  ctx.check(gOff.length === 0 && v.groupVary.length === wantGroups.length, `${label}: the group counts are ${countsVary ? 'each the shared varies mark (dotted, titled, spoken), as rows can change group over the birth day' : 'plain (no row can change group)'} (${JSON.stringify(v.groupVary.map((x) => [x.attr, x.dotted, x.rule]))})`)
  const wantTitles = [...(present.length ? [GROUP_TITLES.present] : []), ...(absent.length ? [GROUP_TITLES.absent] : [])].map((x) => (unknown ? x : ''))
  ctx.check(JSON.stringify(v.groupTitles) === JSON.stringify(wantTitles), `${label}: the headings' titles ${unknown ? 'say the rows are grouped at the working moment' : 'are absent (a known birth time)'} (${JSON.stringify(v.groupTitles)})`)
  // Each row is dotted, titled and spoken as varying exactly when the engine says its outcome can vary (`presenceVaries`).
  const varyOff = ys.flatMap((y) => {
    const o = v.options.find((x) => x.key === y.key)
    const want = presenceVaries(y)
    const got = o ? [o.vary.attr, o.vary.dotted && o.vary.ink === v.groupInk, o.vary.sr === VARIES_SR, o.vary.title.startsWith(`${VARIES_TITLE} `)] : null
    return got && got.every((x) => x === want) ? [] : [`${y.key} ${JSON.stringify(got)} for presenceVaries ${want}`]
  })
  const nVary = ys.filter(presenceVaries).length
  ctx.check(varyOff.length === 0, `${label}: each row's name is dotted (text-3), titled and spoken as varying exactly when the engine says its outcome can vary (${nVary} of ${ys.length}${varyOff.length ? `: ${varyOff.slice(0, 4).join('; ')}` : ''})`)
  // The head: the engine's count, or under an unknown time "not counted" drawn as the shared varies mark (ruling W16), and
  // no card-wide varies tag beside the title (ruling W14: most rows are decided for the whole birth day; each row and each
  // count marks its own). The stale check asked for the tag.
  const wantCount = unknown ? 'not counted' : `${eng.yogas.presentCount} counted`
  const cv = v.countVary
  ctx.check(
    v.count === wantCount && !v.countVaries && cv.dotted === (unknown ? 1 : 0) && cv.rule === unknown && cv.sr === (unknown ? VARIES_SR : '') && cv.title === (unknown ? `${NOT_COUNTED_TITLE} ${COUNT_TITLE}` : ''),
    `${label}: the head reads "${v.count}" (engine: ${wantCount})${unknown ? ', the shared varies mark, titled and spoken' : ''}, and carries no varies tag (${JSON.stringify(cv)}; tag ${v.countVaries})`,
  )
  const tagOff = ys.flatMap((y) => {
    const o = v.options.find((x) => x.key === y.key)
    const want = [...(y.present && y.cancellations.some((c) => c.applies) ? ['cancelled'] : []), ...(y.minor ? ['minor'] : []), ...(y.flags.length ? ['Unverified'] : [])]
    return JSON.stringify(o?.tags) === JSON.stringify(want) ? [] : [`${y.key} ${JSON.stringify(o?.tags)} for ${JSON.stringify(want)}`]
  })
  ctx.check(tagOff.length === 0, `${label}: cancelled, minor and Unverified stand exactly on the items whose engine fields say so (${tagOff.slice(0, 4).join('; ') || 'all rows'})`)
  // Whether a listed cancellation applies is part of the outcome the engine decides over the birth day (yogas §4.1), so a
  // `cancelled` tag is marked on its frame exactly when its row's outcome can vary (`presenceVaries`; rulings W14, W16,
  // W18: the frame `.vy` with data-varies and the varies title, its drawn word dotted by base.css, no mark of the view's
  // own inside it), its word spoken alone (the row speaks ", varies with birth time" once, after its name); `minor`
  // (fixed by the yoga's id) and `Unverified` are never marked. The stale view drew a plain tag on every row.
  let nCancel = 0
  let nMarked = 0
  const markOff = ys.flatMap((y) => {
    const o = v.options.find((x) => x.key === y.key)
    if (!o) return []
    return o.tagMarks.flatMap((m) => {
      const want = m.word === 'cancelled' && presenceVaries(y)
      if (m.word === 'cancelled') nCancel += 1
      if (want) nMarked += 1
      const ok = want ? m.marked && m.attr && m.rule && m.inner === 0 && m.spoken === 'cancelled' && m.title === VARIES_TITLE : !m.marked && !m.attr && m.inner === 0 && !m.spoken.includes(VARIES_SR)
      return ok ? [] : [`${y.key} “${m.word}” ${JSON.stringify(m)} for ${want ? 'marked' : 'plain'}`]
    })
  })
  ctx.check(markOff.length === 0, `${label}: each tag is marked on its frame exactly when it is a cancelled tag on a row whose outcome can vary (${nMarked} of ${nCancel} cancelled tags marked; minor and Unverified plain)${markOff.length ? `: ${markOff.slice(0, 4).join('; ')}` : ''}`)
  return v
}

/** A conditions card against its engine item (S2 §11.1 step 1.3). */
async function checkCard(ctx, eng, item, label, extra = {}) {
  await selectYoga(ctx.page, item.key)
  const v = (await ctx.page.evaluate(readView)).card
  const conds = item.conditions
  const L = letters(conds)
  const off = []
  if (JSON.stringify(v.conds.map((c) => c.id)) !== JSON.stringify(conds.map((c) => c.id))) off.push(`ids ${v.conds.map((c) => c.id).join(',')}`)
  conds.forEach((c, i) => {
    const r = v.conds[i]
    if (!r) return
    if (r.value !== valueOf(c)) off.push(`${c.id} value "${r.value}" for "${valueOf(c)}"`)
    if (r.result !== (c.pass ? 'passes' : 'fails') || r.pass !== c.pass) off.push(`${c.id} result "${r.result}"`)
    if (r.letter !== L[i]) off.push(`${c.id} letter ${r.letter} for ${L[i]}`)
    if (extra.labels && r.label !== extra.labels[c.id]) off.push(`${c.id} label "${r.label}"`)
  })
  ctx.check(off.length === 0, `${label}: ${conds.length} condition ${conds.length === 1 ? 'row' : 'rows'} in engine order, each value, result and group letter the engine's (letters ${v.conds.map((c) => c.letter).join(' ')})${off.length ? `: ${off.slice(0, 5).join('; ')}` : ''}`)
  // An absent item's Grahas is the empty value (ruling W15): "—" as seen, "none" as spoken, as Placed and Functional
  // beside it (QA final2/663: Grahas read "none" above Placed "—" and Functional "—").
  const wantGrahas = item.participants.length ? item.participants.join('') : '—'
  ctx.check(
    v.grahas.replace(/\s+/g, '').replace(/(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu|Rāhu)/g, '') === wantGrahas && (item.participants.length > 0 || v.grahasSpoken === 'none'),
    `${label}: Grahas reads "${v.grahas}" (engine participants: ${wantGrahas})${item.participants.length ? '' : `, spoken "${v.grahasSpoken}"`}`,
  )
  ctx.check(v.placed === placed(eng, item) && (item.participants.length > 0 || v.placedSpoken === 'none'), `${label}: Placed reads "${v.placed}" (the step's formatting of the engine's signs and houses: "${placed(eng, item)}")${item.participants.length ? '' : `, spoken "${v.placedSpoken}"`}`)
  ctx.check(
    v.empty.dashes.every((x) => x === 'ok') && v.empty.words.length === 0,
    `${label}: every "—" on the card (${v.empty.dashes.length}) is the empty value, spoken "none", and no value shows the word "none" (W15)${v.empty.dashes.some((x) => x !== 'ok') || v.empty.words.length ? `: ${[...v.empty.dashes.filter((x) => x !== 'ok'), ...v.empty.words].slice(0, 4).join('; ')}` : ''}`,
  )
  const cOff = item.cancellations.flatMap((c, i) => {
    const r = v.cancels[i]
    const want = cancelWord(c.applies, item.present)
    const val = c.conditions.map(valueOf).join('; ')
    return r && r.rule === c.ruleId && r.result === want && r.applies === c.applies && r.value === val ? [] : [`${c.ruleId}: ${JSON.stringify(r)} for ${want} / ${val}`]
  })
  ctx.check(v.cancels.length === item.cancellations.length && cOff.length === 0, `${label}: ${item.cancellations.length} cancellation rows, each result the engine's in the ${item.present ? 'present' : 'absent'} form (${v.cancels.map((c) => c.result).join(', ') || 'none'})${cOff.length ? `: ${cOff.join('; ')}` : ''}`)
  return v
}

/** On the natures page: the table against the engine (S2 §11.1 step 1.8). */
async function checkNatures(ctx, eng, label) {
  await setSub(ctx.page, 'Functional natures')
  const n = await ctx.page.evaluate(readNatures)
  const fn = eng.functional
  const off = []
  if (JSON.stringify(n.rows.map((r) => r.g)) !== JSON.stringify(GRAHA)) off.push(`rows ${n.rows.map((r) => r.g).join(',')}`)
  for (const r of n.rows) {
    const nat = eng.natures.byPlanet[r.g]
    if (r.natural !== (nat.nature === 'benefic' ? 'Benefic' : 'Malefic')) off.push(`${r.g} natural ${r.natural}`)
    const rec = fn.byPlanet[r.g]
    if (!rec) {
      if (r.fn !== 'Not classified' || r.src !== 'BPHS 34.16' || r.lord !== '—' || r.lordSpoken !== 'none') off.push(`${r.g} node ${r.fn} / ${r.src} / ${r.lord} (spoken "${r.lordSpoken}")`)
      continue
    }
    if (r.lord !== rec.housesRuled.join(', ')) off.push(`${r.g} lord ${r.lord}`)
    if (r.fn !== VERDICT[rec.verdict]) off.push(`${r.g} verdict ${r.fn}`)
    const src = rec.ref.startsWith('derived:') ? 'Derived' : rec.ref
    if (r.src !== src) off.push(`${r.g} source ${r.src} for ${src}`)
    const flags = FLAGS.filter(([k]) => rec.flags[k]).map(([, w]) => w)
    if (JSON.stringify(r.flags) !== JSON.stringify(flags)) off.push(`${r.g} flags ${r.flags.join(',')}`)
    if (r.differs !== rec.conflict) off.push(`${r.g} differs ${r.differs}`)
    if (r.disputed !== rec.trace.some((l) => l.startsWith('disputed '))) off.push(`${r.g} disputed ${r.disputed}`)
  }
  ctx.check(n.rows.length === 9 && off.length === 0, `${label}: the natures table's nine rows are the engine's (natural, lord of, functional, source, flags, differs, Disputed; the nodes' Lord of the empty value)${off.length ? `: ${off.slice(0, 5).join('; ')}` : ''}`)
  // Ruling W15: a by-verdict row without a graha is the empty value, "—" spoken "none" (it read "none"); under an unknown
  // birth time the working Lagna's, so marked and spoken ", varies with birth time" too (ruling W14).
  const emptyRows = Object.entries(n.verdict.empty)
  const wantEmpty = [...Object.keys(VERDICT).filter((v) => !GRAHA.some((g) => fn.byPlanet[g]?.verdict === v)), ...FLAGS.filter(([k]) => !GRAHA.some((g) => fn.byPlanet[g]?.flags[k])).map(([k]) => k)]
  const emptySpoken = `none${eng.indeterminate.includes('functional') ? VARIES_SR : ''}`
  ctx.check(
    JSON.stringify(emptyRows.map(([k]) => k)) === JSON.stringify(wantEmpty) && emptyRows.every(([, x]) => x.seen === '—' && x.spoken === emptySpoken),
    `${label}: each by-verdict row without a graha (${emptyRows.map(([k]) => k).join(', ') || 'none'}; the engine's: ${wantEmpty.join(', ') || 'none'}) reads "—", spoken "${emptySpoken}" (W15)${emptyRows.some(([, x]) => x.seen !== '—' || x.spoken !== emptySpoken) ? `: ${JSON.stringify(emptyRows)}` : ''}`,
  )
  const basis = fn.basis === 'derived' ? 'Derived from lordship' : 'BPHS ch. 34 table'
  ctx.check(n.head === `${SIGN_EN[fn.lagnaSign]} Lagna · ${basis}`, `${label}: the natures head names the engine's Lagna and basis ("${n.head}")`)
  return n
}

/** A chart entered through the birth form (as jaimini.mjs's Tromsø chart), its tab open. */
async function createChart(ctx, { name, date, time, unknown }) {
  const { page } = ctx
  await page.getByRole('button', { name: 'New chart' }).first().click()
  await page.locator(SHEET).waitFor()
  const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.count()) await clear.click()
  await page.locator('#bf-name').fill(name)
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially('Chennai', { delay: 30 })
  const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
  await opt.waitFor()
  await opt.click()
  await page.locator('#bf-date').fill(date)
  if (unknown) await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
  else await page.locator('#bf-time').fill(time)
  await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
  await page.locator('.chart-header .chart-name', { hasText: name }).waitFor({ timeout: 30_000 })
  await page.mouse.move(2, 2)
  await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 15_000 }).catch(() => undefined)
}

/** Close a created chart's tab, delete it from its Home row, and go back to the tab `back`'s Yogas view. */
async function deleteChart(ctx, name, back) {
  const { page } = ctx
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  for (let i = 0; i < 3 && (await page.locator(SHEET).count()); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
  }
  // By its name run: an unknown-time chart's tab is named "<name>, birth time unknown" (Toolbar.tsx).
  const tab = tabs.locator('.ctab').filter({ has: page.locator('.tab-name').getByText(name, { exact: true }) })
  if (await tab.count()) await tab.locator('.tab-x').click()
  ctx.check((await tab.count()) === 0, `Yogas: the tab of "${name}" is closed`)
  await ctx.home()
  const row = page.locator('.view-library .chart-list li', { has: page.locator('.ci-name', { hasText: name }) })
  if (await row.count()) {
    await row.locator('.born').click({ button: 'right' })
    const menu = page.getByRole('menu', { name: `Actions for ${name}` })
    await menu.waitFor()
    await menu.getByRole('menuitem', { name: 'Delete…' }).click()
    const dlg = page.getByRole('dialog', { name: 'Delete saved chart?' })
    await dlg.waitFor()
    await dlg.getByRole('button', { name: 'Delete', exact: true }).click()
    await row.waitFor({ state: 'detached' })
  }
  const left = await page.evaluate(async (n) => (await window.jyotish.listCharts()).value.filter((c) => c.name === n).length, name)
  ctx.check(left === 0, `Yogas: "${name}" is deleted again (${left} left)`)
  await tabs.getByRole('tab', { name: back ?? '', exact: true }).click()
  await page.locator('.viewbar').waitFor()
  await ctx.openTab('Yogas')
}

/**
 * The Gajakesarī rule, as a user changes it: the card's Change rule opens Settings on the yogas section (S2 §4.2), where
 * the rule's row shows without a search; then back to the chart's Yogas view. Returns whether the row showed unsearched.
 * The conditions card must be shown (the figure's step chooses Conditions first).
 */
export async function setGajakesari(ctx, v) {
  const { page } = ctx
  await ctx.toWorkspace()
  await ctx.openTab('Yogas')
  await setSub(page, 'Combinations')
  await selectYoga(page, 'gajakesari')
  await page.locator('.tab-panel:visible .yo-card .yo-btn').click()
  await page.locator('.settings-route').waitFor()
  const row = page.locator('.view-settings .st-row[data-key$="yogas.gajakesari"]').filter({ visible: true }).first()
  const shown = await row
    .waitFor({ timeout: 5_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) {
    await page.getByRole('searchbox', { name: 'Find a setting' }).fill('Gajakesar')
    await row.waitFor({ timeout: 10_000 })
  }
  await row.locator('select').selectOption(v)
  // Wait for the state, never a fixed time: the setting saved (the engine reads it), then the open chart recomputed under
  // it (its Gajakesarī card states the rule in force). A 400 ms pause lost the race under three concurrent e2e runs, and
  // the step read the engine before the save while its shot, taken later, showed the new rule. Polled from here:
  // `waitForFunction` takes an async predicate's promise as truthy and returns at once.
  const saved = () => page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.yogas.gajakesari)
  for (const t0 = Date.now(); (await saved()) !== v; ) {
    if (Date.now() - t0 > 10_000) throw new Error(`Settings: yogas.gajakesari is not saved as ${v} after 10 s`)
    await page.waitForTimeout(100)
  }
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  if (await find.count()) await find.fill('')
  await ctx.toWorkspace()
  await ctx.openTab('Yogas')
  await setSub(page, 'Combinations')
  await selectYoga(page, 'gajakesari')
  await page.waitForFunction((want) => [...document.querySelectorAll('.tab-panel')].some((p) => p.getClientRects().length > 0 && p.querySelector('.yo-card[data-yoga="gajakesari"] .yo-rtext')?.textContent?.replace(/\s+/g, ' ').trim() === want), GAJA_RULE[v], { timeout: 10_000 })
  return shown
}

// ---------------------------------------------------------------------------------------------------
// The steps
// ---------------------------------------------------------------------------------------------------

export async function run(ctx) {
  const { page } = ctx
  let inspectorWas = null
  // The label language in force before the step (restored at its end): the engine checks of steps 1 to 4 read the view
  // in English, where the step's own formatter writes the expected text; step 5 shoots and checks every language.
  let modeWas = null

  await viewTabStep(ctx, 'Yogas', 'yogas', async () => {
    inspectorWas = await dockInspector(page, true)
    await ctx.openTab('Overview')
    modeWas = await modeNow(ctx)
    if (modeWas !== 'English') await ctx.setMode('English')
    await ctx.openTab('Yogas')
    const name = await chartName(page)
    const eng = await engineFor(page, name)
    ctx.check(!eng.err && !!eng.yogas, `Yogas: the engine's result for "${name}" (${eng.err ?? `${eng.yogas?.yogas.length} items`})`)
    if (eng.err) return
    const item = (k) => eng.yogas.yogas.find((y) => y.key === k)

    // 1. Digits: the view bar reads 1–8 with no gap, and 6 selects Yogas.
    const keys = await page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab').evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-keyshortcuts')).join(' '))
    ctx.check(keys === '1 2 3 4 5 6 7 8', `Yogas: the view bar's digits read "${keys}"`)
    await ctx.openTab('Overview')
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.keyboard.press('6')
    await page.waitForTimeout(300)
    ctx.check((await ctx.tab('Yogas').getAttribute('aria-selected')) === 'true', 'Yogas: from Overview, the digit 6 selects the Yogas tab')
    await ctx.openTab('Yogas')
    await setSub(page, 'Combinations')

    // 2. List = engine.
    await checkList(ctx, eng, 'Yogas, E2E Chennai 1980')

    // 3. Partial match under the default rule.
    const g = item('gajakesari')
    const gv = await checkCard(ctx, eng, g, 'Yogas, Gajakesarī (bphs-36.3)', { labels: GAJA_LABEL })
    ctx.check(gv.status === (g.present ? 'Present' : 'Not present') && !g.present, `Yogas, Gajakesarī: status "${gv.status}" (engine: ${g.present ? 'present' : 'not present'})`)
    ctx.check(gv.rule === GAJA_RULE[g.ruleVariant], `Yogas, Gajakesarī: the Rule is the ${g.ruleVariant} phrase ("${gv.rule}")`)
    // The pointer's parts are joined by "›" (QA S2-q1: a comma-joined pointer read "Dignity, aspects, Jaimini, Relationship" as
    // four items); the group stays whole.
    ctx.check(/^Rule in force: BPHS 36\.3–4\. Settings › Yogas and functional natures › Gajakesarī rule\.$/.test(gv.ruleTitle ?? ''), `Yogas, Gajakesarī: the Rule's title names the rule in force and where it is set ("${gv.ruleTitle}")`)
    ctx.check(gv.source === 'BPHS 36.3–4' && gv.sourceTitle === 'Bṛhat Parāśara Horā Śāstra 36.3–4', `Yogas, Gajakesarī: Source "${gv.source}", title "${gv.sourceTitle}"`)
    ctx.check(gv.grahas === '—' && gv.grahasSpoken === 'none', `Yogas, Gajakesarī (absent): Grahas reads "${gv.grahas}", spoken "${gv.grahasSpoken}" (W15: the empty value, as Placed and Functional write it)`)
    ctx.check(gv.disc === 'false' && gv.readings === null, `Yogas, Gajakesarī: the Disputed disclosure starts closed (aria-expanded ${gv.disc})`)
    const disc = page.locator('.tab-panel:visible .yo-card .yo-disc')
    await disc.click()
    const gv2 = (await page.evaluate(readView)).card
    ctx.check(
      gv2.disc === 'true' && gv2.readings?.length === 2 && /^Other reading, not applied: Ju in a kendra from Mo only \(B\. V\. Raman, yoga 1; Phaladīpikā 6\.14\)/.test(gv2.readings[0]) && /^Other reading, not applied: B\. V\. Raman’s sign labels.* Settings › Dignity, aspects, Jaimini › Relationship\.$/.test(gv2.readings[1]),
      `Yogas, Gajakesarī: the disclosure opens two readings, Q20 and Q5, Q5 ending on its setting's whole group (${gv2.readings?.map((r) => `${r.slice(0, 48)} … ${r.slice(-56)}`).join(' | ')})`,
    )
    await shotSettled(ctx, 'yogas-gajakesari-partial', page.locator('.tab-panel:visible .yo-card'))
    await disc.click()

    // 4. Cancellations of an absent Kemadruma; an item without cancellations.
    const k = item('kemadruma')
    const kv = await checkCard(ctx, eng, k, 'Yogas, Kemadruma')
    ctx.check(!k.present && kv.cancels.every((c) => c.result !== 'applies' && c.result !== 'does not apply'), `Yogas, Kemadruma (absent): its cancellations read holds / does not hold, never "applies" (${kv.cancels.map((c) => c.result).join(', ')})`)
    ctx.check(kv.caps.some((c) => c.endsWith('Not present, so none is in force; each is shown as evaluated.')), `Yogas, Kemadruma: the caption says none is in force (${kv.caps.join(' | ')})`)
    ctx.check(kv.notes.includes('Sources: Bṛhat Jātaka 13.3; Phaladīpikā 6.5; Raman, yoga 5.'), `Yogas, Kemadruma: the sources note (${kv.notes.join(' | ')})`)
    const kOpt = (await page.evaluate(readView)).options.find((o) => o.key === 'kemadruma')
    ctx.check(!kOpt.tags.includes('cancelled'), `Yogas, Kemadruma (absent): no cancelled tag on its row (${kOpt.tags.join(',') || 'none'})`)
    await selectYoga(page, 'mahapurusha.bhadra')
    const bv = (await page.evaluate(readView)).card
    ctx.check(bv.cancels.length === 0 && (await page.locator('.tab-panel:visible .yo-card .yo-none-rule').textContent()) === 'None in this rule.', 'Yogas, Bhadra: "None in this rule." under Cancellations')

    // 5. The graha link.
    const rmj = item('raja:Mo-Ju')
    ctx.check(!!rmj?.present, `Yogas: raja:Mo-Ju is present in the engine (${!!rmj?.present})`)
    if (rmj) {
      await checkCard(ctx, eng, rmj, 'Yogas, Rāja Mo–Ju')
      const ju = page.locator('.tab-panel:visible .yo-card .yo-facts .yo-g[data-graha="Ju"]')
      await ju.click()
      await page.waitForTimeout(250)
      const pressed = await ju.getAttribute('aria-pressed')
      const insp = ((await page.locator('.inspector').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim()
      ctx.check(pressed === 'true' && /Jupiter/.test(insp), `Yogas: pressing Ju in the Grahas row focuses Jupiter (aria-pressed ${pressed}; inspector "${insp.slice(0, 60)}")`)
      const rel = (await page.evaluate(readView)).options
      const relOff = eng.yogas.yogas.flatMap((y) => {
        const o = rel.find((x) => x.key === y.key)
        return o?.related === relationOf(y, 'Ju') ? [] : [`${y.key} ${o?.related} for ${relationOf(y, 'Ju')}`]
      })
      const relOf = (key) => rel.find((o) => o.key === key)?.related
      ctx.check(
        relOff.length === 0 && relOf('raja:Mo-Ju') === 'part' && relOf('mahapurusha.hamsa') === 'named' && relOf('gajakesari') === 'named' && relOf('mahapurusha.ruchaka') === 'none',
        `Yogas: every row's relation to Jupiter is the step's relationOf (raja:Mo-Ju ${relOf('raja:Mo-Ju')}, Haṃsa ${relOf('mahapurusha.hamsa')}, Gajakesarī ${relOf('gajakesari')}, Rucaka ${relOf('mahapurusha.ruchaka')})${relOff.length ? `: ${relOff.slice(0, 4).join('; ')}` : ''}`,
      )
      const marks = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const s = (sel) => {
          const el = panel?.querySelector(sel)
          if (!el) return null
          const cs = getComputedStyle(el)
          return { bg: cs.backgroundColor, bw: cs.borderTopWidth, w: el.getBoundingClientRect().width }
        }
        return { part: s('.yo-mk .mk.part'), named: s('.yo-mk .mk.named') }
      })
      const transparent = (c) => /rgba\(0, 0, 0, 0\)|transparent/.test(c ?? '')
      ctx.check(
        marks.part && marks.named && !transparent(marks.part.bg) && marks.part.bw === '0px' && transparent(marks.named.bg) && parseFloat(marks.named.bw) >= 1.4,
        `Yogas: the two marks differ in shape: a filled dot (${JSON.stringify(marks.part)}) and a ring (${JSON.stringify(marks.named)})`,
      )
      // The relation words are visually hidden (absolute): they stay inside the scrolling list, never lengthening the
      // workspace (they had made it scroll with Jupiter focused).
      const fl = await page.evaluate(fillFacts)
      ctx.check(!fl.wsScroll && Math.abs(fl.listBottom) <= 1 && Math.abs(fl.cardBottom) <= 1, `Yogas: with Jupiter focused the workspace does not scroll (${fl.wsOver} px over, a ${fl.wsBar} px scrollbar) and both cards still end on its content bottom (list ${fl.listBottom}, card ${fl.cardBottom} px off)`)
      await shotSettled(ctx, 'yogas-graha-link')
      await page.keyboard.press('Escape')
      await page.waitForTimeout(250)
      const after = (await page.evaluate(readView)).options
      ctx.check(after.every((o) => o.related === null), `Yogas: Esc clears the focus and every mark (${after.filter((o) => o.related !== null).length} rows still marked)`)
      const insp0 = ((await page.locator('.inspector').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ')
      await selectYoga(page, 'gajakesari')
      const insp1 = ((await page.locator('.inspector').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ')
      ctx.check(insp0 === insp1, 'Yogas: selecting another yoga leaves the inspector as it was')
    }

    // 6. The keyboard: one tab stop, ↓ / Home / End move the selection, the card follows.
    const lb = page.locator('.tab-panel:visible .yo-lb')
    await lb.focus()
    const order = (await page.evaluate(readView)).options
    const v0 = await page.evaluate(readView)
    const i0 = order.findIndex((o) => o.selected)
    await page.keyboard.press('ArrowDown')
    const v1 = await page.evaluate(readView)
    ctx.check(v1.active === order[i0 + 1]?.id && v1.card.key === order[i0 + 1]?.key, `Yogas: ↓ moves the active option and the card to the next row (${v0.card.key} → ${v1.card.key})`)
    await page.keyboard.press('End')
    const v2 = await page.evaluate(readView)
    await page.keyboard.press('Home')
    const v3 = await page.evaluate(readView)
    ctx.check(v2.card.key === order.at(-1).key && v3.card.key === order[0].key && v3.active === order[0].id, `Yogas: End and Home reach the last and first rows (${v2.card.key}, ${v3.card.key})`)
    ctx.check((await ctx.tab('Yogas').getAttribute('aria-selected')) === 'true', 'Yogas: the list keys leave the section where it is')
    await page.keyboard.press('Tab')
    const leftList = await page.evaluate(() => !document.activeElement?.closest('.yo-lb'))
    ctx.check(leftList, 'Yogas: the next Tab leaves the list (one tab stop)')

    // 7. No score, no prose; no raw id.
    await checkNoScore(ctx, eng, 'Combinations')

    // 8. Natures = engine; Jupiter's Q4 text for a Pisces Lagna.
    const n = await checkNatures(ctx, eng, 'Yogas natures, E2E Chennai 1980')
    const juRow = n.rows.find((r) => r.g === 'Ju')
    ctx.check(eng.functional.lagnaSign !== 11 || juRow.disputed, `Yogas natures, Pisces Lagna: Jupiter's row carries Disputed (${juRow.disputed})`)
    await page.locator('.tab-panel:visible .fn-table tr[data-graha="Ju"] .yo-g').click()
    await page.waitForTimeout(200)
    const n2 = await page.evaluate(readNatures)
    ctx.check(
      n2.deriv.note.endsWith('focused') && n2.deriv.notes.some((x) => x.kind === 'disputed' && x.text.startsWith('Disputed BPHS 34.43 names Ju only with Ma, as the yogakārakas')) && n2.rows.find((r) => r.g === 'Ju').sel,
      `Yogas natures: pressing Ju selects its row and its derivation shows the Q4 Pi Ju text (${n2.deriv.note}; ${n2.deriv.notes.map((x) => x.text.slice(0, 40)).join(' | ')})`,
    )
    await checkNoScore(ctx, eng, 'Functional natures')
    await shotSettled(ctx, 'yogas-natures')
    await page.keyboard.press('Escape')
    await setSub(page, 'Combinations')
  })

  await ctx.step('Yogas: Gajakesarī under the default rule (Chennai 2000-08-09 16:00)', async () => {
    const NAME = 'E2E Gajakesarī, Chennai 2000'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    try {
      await createChart(ctx, { name: NAME, date: '2000-08-09', time: '16:00:00' })
      const eng = await engineFor(page, NAME)
      ctx.check(!eng.err, `Yogas: the Gajakesarī chart is created from the birth form and saved (${eng.err ?? 'ok'})`)
      if (eng.err) return
      await ctx.openTab('Yogas')
      await setSub(page, 'Combinations')
      await checkList(ctx, eng, 'Yogas, Chennai 2000')
      const item = (k) => eng.yogas.yogas.find((y) => y.key === k)
      const g = item('gajakesari')
      const v = await checkCard(ctx, eng, g, 'Yogas, Chennai 2000 Gajakesarī', { labels: GAJA_LABEL })
      const row = (id) => v.conds.find((c) => c.id === id)
      ctx.check(g.present && v.status === 'Present' && (await page.evaluate(readView)).groups[0]?.name === 'Present', `Yogas, Chennai 2000: Gajakesarī is present (status "${v.status}")`)
      ctx.check(
        row('kendraFromLagna')?.result === 'fails' && row('kendraFromLagna')?.value === '6th' && row('kendraFromMoon')?.result === 'passes' && row('kendraFromMoon')?.value === '7th',
        `Yogas, Chennai 2000: the kendra group holds by its Moon row (from the Lagna ${row('kendraFromLagna')?.value} ${row('kendraFromLagna')?.result}, from the Moon ${row('kendraFromMoon')?.value} ${row('kendraFromMoon')?.result})`,
      )
      ctx.check(
        row('beneficConjunct')?.result === 'fails' && row('beneficConjunct')?.value === '—' && row('beneficAspect')?.result === 'passes' && row('beneficAspect')?.value === 'Mo',
        `Yogas, Chennai 2000: the benefic group holds by its aspect row (with: ${row('beneficConjunct')?.value} ${row('beneficConjunct')?.result}; aspecting: ${row('beneficAspect')?.value} ${row('beneficAspect')?.result})`,
      )
      ctx.check(v.placed === 'Mo Sc 12th, Ju Ta 6th', `Yogas, Chennai 2000: Placed reads "${v.placed}"`)
      await shotSettled(ctx, 'yogas-gajakesari')
      // Kemadruma present and cancelled.
      const k = item('kemadruma')
      const kv = await checkCard(ctx, eng, k, 'Yogas, Chennai 2000 Kemadruma')
      const kOpt = (await page.evaluate(readView)).options.find((o) => o.key === 'kemadruma')
      ctx.check(
        k.present && kOpt.tags.includes('cancelled') && kv.status === 'Present; a cancellation applies, so it is not counted' && kv.cancels.find((c) => c.rule === 'kemadruma.cancel.kendraFromMoon')?.result === 'applies',
        `Yogas, Chennai 2000: Kemadruma is present and cancelled ("${kv.status}"; tags ${kOpt.tags.join(',')}; the kendra-from-the-Moon row ${kv.cancels.find((c) => c.rule === 'kemadruma.cancel.kendraFromMoon')?.result})`,
      )
      // A present item's "does not apply" (the longest Result word, 99.67 px with its icon) stands inside its column (QA w2r
      // residue: it ran 1.67 px into the 112 px column's padding; no step measured a present item's cancellations).
      const kSpill = await page.evaluate(cellSpills)
      ctx.check(kSpill.length === 0, `Yogas, Chennai 2000 Kemadruma: every cell's text in its column, "does not apply" included${kSpill.length ? ` (${kSpill.slice(0, 4).join('; ')})` : ''}`)
      // Nīcabhaṅga of the Moon and Mars: the unverified clause f.
      for (const key of ['neechabhanga:Mo', 'neechabhanga:Ma']) {
        const nb = item(key)
        if (!nb) {
          ctx.fail(`Yogas, Chennai 2000: no ${key} in the engine's result`)
          continue
        }
        const nv = await checkCard(ctx, eng, nb, `Yogas, Chennai 2000 ${key}`)
        const f = nv.conds.find((c) => c.id === 'f')
        const opt = (await page.evaluate(readView)).options.find((o) => o.key === key)
        ctx.check(
          opt.tags.includes('Unverified') && f?.pass && f.unverified && nv.notes.some((x) => x.startsWith('Unverified The exchange with the dispositor has no classical source located')),
          `Yogas, Chennai 2000 ${key}: Unverified on its row, its f row passes with the badge, and the flag sentence shows (${opt.tags.join(',')}; f ${f?.result}${f?.unverified ? ' Unverified' : ''})`,
        )
        // The wrap rule (S2 §4.2, yogas.css `.yo-lbl`), checked rather than reported (ruling C83): a row is one 24 px line
        // where its label fits the Condition column on one line, and one 16 px line more for each line its label wraps to
        // only where it does not (a label within half a pixel of the column may go either way; its height still counts).
        const wraps = await page.evaluate(labelWraps)
        const bad = (wraps ?? []).flatMap((w) => {
          const fits = w.natural <= w.room - 0.5 ? true : w.natural > w.room + 0.5 ? false : null
          const want = 24 + 16 * (w.lines - 1)
          const why = []
          if (fits === true && w.lines !== 1) why.push(`its label (${w.natural} px) fits the ${w.room} px column yet takes ${w.lines} lines`)
          if (fits === false && w.lines < 2) why.push(`its label (${w.natural} px) is wider than the ${w.room} px column yet takes ${w.lines} line`)
          if (Math.abs(w.h - want) > 0.5) why.push(`${w.h} px high for ${w.lines} line${w.lines === 1 ? '' : 's'} (${want} px)`)
          return why.length ? [`${w.id}: ${why.join(', ')}`] : []
        })
        ctx.check(
          wraps !== null && wraps.length === nv.conds.length && bad.length === 0,
          `Yogas, Chennai 2000 ${key}: each condition row is one 24 px line where its label fits the Condition column, one 16 px line more per wrapped line where it does not (${bad.join('; ') || (wraps ?? []).map((w) => `${w.id} ${w.h} px, ${w.lines} line${w.lines === 1 ? '' : 's'}, ${w.natural} of ${w.room} px`).join('; ') || 'no rows'})`,
        )
      }
      await shotSettled(ctx, 'yogas-neechabhanga')
      // The fixture's one parivartana (Dainya Mo–Ma, the 12th and the 8th): its class is verified, not disputed (yogas §11
      // Q24 `[VERIFIED PD 6.32]`, SCOPE C91), so its card has no Disputed disclosure and no readings (S2 §6.8).
      const pv = eng.yogas.yogas.filter((y) => y.key.startsWith('parivartana:'))
      ctx.check(pv.length === 1 && pv[0].id === 'parivartana.dainya', `Yogas, Chennai 2000: one parivartana, Dainya (${pv.map((y) => `${y.key} ${y.id}`).join(', ') || 'none'})`)
      if (pv[0]) {
        const pc = await checkCard(ctx, eng, pv[0], `Yogas, Chennai 2000 ${pv[0].key}`)
        ctx.check(pc.disc === null && pc.readings === null, `Yogas, Chennai 2000 ${pv[0].key}: no Disputed disclosure (aria-expanded ${pc.disc}) and no readings (${pc.readings?.join(' | ') ?? 'none'})`)
      }
      // Natures, Sagittarius Lagna.
      const n = await checkNatures(ctx, eng, 'Yogas natures, Chennai 2000')
      const me = n.rows.find((r) => r.g === 'Me')
      ctx.check(
        eng.functional.lagnaSign === 8 && JSON.stringify(me.flags) === JSON.stringify(['Rājayoga-kāraka', 'Māraka', 'Bādhaka', 'Kendrādhipatya doṣa']) && me.differs && me.disputed,
        `Yogas natures, Sagittarius Lagna: Mercury carries Rājayoga-kāraka, Māraka, Bādhaka, Kendrādhipatya doṣa, differs and Disputed (${me.flags.join(', ')}; differs ${me.differs}; disputed ${me.disputed})`,
      )
      await page.locator('.tab-panel:visible .fn-table tr[data-graha="Me"] .yo-g').click()
      await page.waitForTimeout(200)
      const d = (await page.evaluate(readNatures)).deriv
      ctx.check(
        d.notes.some((x) => x.text.startsWith('Disputed BPHS 34.37 names Me only in a yoga with Su and puts him in neither nature list')) && (d.rows.shown ?? '').endsWith('Table and derivation differ'),
        `Yogas natures: Mercury's derivation shows the Q4 Sg Me text and "Table and derivation differ" (${d.rows.shown})`,
      )
      await shotSettled(ctx, 'yogas-gajakesari-natures')
      await page.locator('.tab-panel:visible .fn-table tr[data-graha="Sa"] .yo-g').click()
      await page.waitForTimeout(200)
      const ds = (await page.evaluate(readNatures)).deriv
      ctx.check(ds.notes.some((x) => x.text.startsWith('Disputed BPHS 34.37 says Ve alone is malefic for ')), `Yogas natures: Saturn's derivation shows the Q14 Sg Sa text (${ds.notes.map((x) => x.text.slice(0, 40)).join(' | ')})`)
      await page.keyboard.press('Escape')
      await setSub(page, 'Combinations')
    } finally {
      await deleteChart(ctx, NAME, back)
    }
  })

  await ctx.step('Yogas: the rule variant (Raman, yoga 1)', async () => {
    try {
      const shown = await setGajakesari(ctx, 'moon-kendra')
      ctx.check(shown, 'Yogas: the card’s Change rule opens Settings on the yogas section, the Gajakesarī rule showing without a search')
      await setSub(page, 'Combinations')
      await selectYoga(page, 'gajakesari')
      const eng = await engineFor(page, await chartName(page))
      const g = eng.yogas.yogas.find((y) => y.key === 'gajakesari')
      ctx.check(g.ruleVariant === 'moon-kendra', `Yogas: the engine runs Gajakesarī under moon-kendra (${g.ruleVariant})`)
      const v = await checkCard(ctx, eng, g, 'Yogas, Gajakesarī (moon-kendra)', { labels: GAJA_LABEL })
      ctx.check(g.present && v.status === 'Present' && v.rule === GAJA_RULE['moon-kendra'] && v.conds.length === 1 && v.conds[0].id === 'kendraFromMoon' && v.conds[0].value === '7th' && v.conds[0].result === 'passes', `Yogas, moon-kendra: Gajakesarī is present on one row ("${v.rule}"; ${v.conds.map((c) => `${c.id} ${c.value} ${c.result}`).join(', ')})`)
      ctx.check(v.source === 'Raman, yoga 1' && v.sourceTitle === 'B. V. Raman, Three Hundred Important Combinations, yoga 1', `Yogas, moon-kendra: Source "${v.source}", title "${v.sourceTitle}"`)
      ctx.check(/^Rule in force: Raman, yoga 1 \(from the Moon only\)\./.test(v.ruleTitle ?? ''), `Yogas, moon-kendra: the Rule's title names the rule in force ("${v.ruleTitle}")`)
      await page.locator('.tab-panel:visible .yo-card .yo-disc').click()
      const r = (await page.evaluate(readView)).card.readings
      ctx.check(r?.length === 1 && r[0].includes('(BPHS 36.3–4), the other value of this setting.'), `Yogas, moon-kendra: one reading, Q20 naming BPHS 36.3–4 (${r?.map((x) => x.slice(0, 60)).join(' | ')})`)
      const lv = await checkList(ctx, eng, 'Yogas, moon-kendra')
      ctx.check(lv.count === `${eng.yogas.presentCount} counted`, `Yogas, moon-kendra: the head count follows the engine (${lv.count})`)
      // S2 §3.3 in this state too: the "saved with other settings" banner is two lines here and the reading is open
      // (QA S2-q1: the workspace showed a scrollbar, the cards 11 px narrower; step 5 measured only the plain state). Its
      // cause: the two-line banner leaves a 650.5 px workspace, whose whole-pixel clientHeight (651) the row was measured
      // from, so the row ended 0.5 px past the content box; scrollHeight rounds that away, so `wsBar` reads the bar.
      await page.waitForTimeout(300)
      const W = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
      const fl = await page.evaluate(fillFacts)
      const banner = await page.evaluate(() => {
        const b = [...document.querySelectorAll('.wbanner')].find((x) => x.getClientRects().length > 0)
        return b ? Math.round(b.getBoundingClientRect().height) : null
      })
      ctx.check(
        !fl.wsScroll && Math.abs(fl.listBottom) <= 1 && Math.abs(fl.cardBottom) <= 1,
        `Yogas, moon-kendra at ${W.w} × ${W.h}, its reading open (banner ${banner ?? '?'} px): the workspace does not scroll (${fl.wsOver} px over, a ${fl.wsBar} px scrollbar) and both cards end on its content bottom (list ${fl.listBottom}, card ${fl.cardBottom} px off)${fl.culprits.length ? `; below the content box: ${fl.culprits.join('; ')}` : ''}`,
      )
      await shotSettled(ctx, 'yogas-raman-variant')
      const fl2 = await page.evaluate(fillFacts)
      // And as captured (the QA render is the evidence the defect was reported on).
      ctx.check(!fl2.wsScroll, `Yogas, moon-kendra as shot: the workspace shows no scrollbar (${fl2.wsOver} px over, a ${fl2.wsBar} px scrollbar)${fl2.culprits.length ? `; ${fl2.culprits.join('; ')}` : ''}`)
      await page.locator('.tab-panel:visible .yo-card .yo-disc').click()
    } finally {
      await setGajakesari(ctx, 'bphs-36.3')
    }
  })

  await ctx.step('Yogas: unknown birth time', async () => {
    const NAME = 'E2E Ananya, time unknown'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    try {
      await createChart(ctx, { name: NAME, date: '1987-08-23', unknown: true })
      const eng = await engineFor(page, NAME)
      ctx.check(!eng.err && eng.yogas.presentCount === null, `Yogas: the unknown-time chart is created and its presentCount is null (${eng.err ?? eng.yogas.presentCount})`)
      if (eng.err) return
      await ctx.openTab('Yogas')
      await setSub(page, 'Combinations')
      const v = await checkList(ctx, eng, 'Yogas, unknown time')
      // The head states no count (presentCount null, yogas §5.3): "not counted" as the shared varies mark (W16), and no
      // card-wide tag (W14: QA S2-q1/48, the tag stood beside the title over 30 rows decided for the whole day); the group
      // headings are plain, each row marks its own outcome and each count its own (checkList, rulings W8, W14).
      ctx.check(
        v.count === 'not counted' && !v.countVaries && v.countVary.dotted === 1 && v.countVary.rule && v.groupVary.length === 2 && v.groupVary.every((x) => x.dotted === 1 && x.rule),
        `Yogas, unknown time (W14): "not counted" is the shared varies mark with no tag beside the title, and both group counts (${v.groups.map((gr) => `${gr.name} ${gr.n}`).join(', ')}) are marked (7 rows can change group)`,
      )
      // A Rāja pair whose outcome can vary (a pair is read from the Lagna's lordships; at another Lagna it is no pair).
      const raja = eng.yogas.yogas.find((y) => y.id === 'raja' && y.applicabilityReason === 'birth-time-unknown' && presenceVaries(y))
      if (raja) {
        await selectYoga(page, raja.key)
        const c = (await page.evaluate(readView)).card
        ctx.check(c.varies && c.notes.includes('The birth time is unknown and this rule reads the Lagna: the yoga is evaluated at the working moment only.'), `Yogas, unknown time: ${raja.key} carries the varies tag and the birth-time-unknown sentence (${c.notes.join(' | ')})`)
      } else ctx.fail('Yogas, unknown time: no raja item with birth-time-unknown whose outcome can vary in the engine')
      const sun = eng.yogas.yogas.find((y) => y.key === 'sunapha')
      await selectYoga(page, 'sunapha')
      const sc = (await page.evaluate(readView)).card
      // Ruling W8 (QA S2-q1/38: Sunaphā carried the varies tag and "Present at the working moment"): Sunaphā reads only the
      // signs of the Moon and the five tārāgrahas (yogas §3.5, `grahasIn(2,Mo,TARA)`, `grahasIn(12,Mo,TARA)`). The engine
      // marks none of those signs (`bodies.<P>.sign`) on 1987-08-23, so nothing Sunaphā reads varies over the birth day
      // and nothing on its card may say it does: no varies tag, "Present", no unknown-time sentence. The view follows the
      // engine's `applicable` (D24); the engine decides it (yogas §4).
      const sunSigns = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].filter((p) => eng.indeterminate.includes(`bodies.${p}.sign`))
      ctx.check(
        sunSigns.length === 0 && sun.present && !sc.varies && sc.status === 'Present' && !sc.notes.some((x) => x.startsWith('The birth time is unknown')),
        `Yogas, unknown time (W8): Sunaphā, whose every fact holds over 1987-08-23 (signs of Mo and the tārāgrahas that vary: ${sunSigns.join(', ') || 'none'}), carries no varies tag and reads "Present" with no unknown-time sentence (tag ${sc.varies}; "${sc.status}"; ${sc.notes.join(' | ') || 'no note'}; engine applicable ${sun.applicable}, ${sun.applicabilityReason ?? 'no reason'})`,
      )
      // Brought up from the Rāja row below, the group's first row stands under its whole heading (QA: the heading was cut
      // in half above Sunaphā).
      const up = await page.evaluate(selectedInList)
      ctx.check(up?.key === 'sunapha' && up.inside && groupContext(up), `Yogas, unknown time, Rāja then Sunaphā: the row (${up?.key}) whole in view below its group heading, the heading whole (${JSON.stringify(up?.head)}; rows in view without their heading: ${up?.lost.join(', ') || 'none'})`)
      // The Lagna-derived facts are drawn as the Overview draws them (QA: "Placed: Mo Cn 9th …" and "Functional: Mo
      // Auspicious …" stated as certain): each house and sign the engine marks indeterminate is dotted and spoken.
      const houseV = eng.indeterminate.includes('houses')
      const pv = sun.participants.map((p, i) => {
        const want = [eng.indeterminate.includes(`bodies.${p}.sign`) && 'sign', houseV && 'house'].filter(Boolean)
        const r = sc.placedVaries[i]
        return r && r.varies === want.join(' ') && r.dotted === want.length && r.sr === (want.length ? VARIES_SR : '') ? null : `${p} ${JSON.stringify(r)} for ${want.join(' ') || 'none'}`
      })
      ctx.check(houseV && sc.placedVaries.length === sun.participants.length && pv.every((x) => x === null), `Yogas, unknown time: Placed dots each house (houses indeterminate: ${houseV}) and each sign the engine marks, and says "varies with birth time" (${pv.filter(Boolean).join('; ') || sc.placedVaries.map((r) => r.varies).join(' | ')})`)
      ctx.check(sc.placed === placed(eng, sun), `Yogas, unknown time: Placed reads "${sc.placed}" besides the spoken words (the engine's: "${placed(eng, sun)}")`)
      const fnV = eng.indeterminate.includes('functional')
      const graded = sun.participants.filter((p) => eng.functional.byPlanet[p])
      ctx.check(
        fnV && sc.functionalVaries.length === graded.length && sc.functionalVaries.every((x) => x.varies === 'verdict' && x.dotted === 1 && !x.graha && x.sr === VARIES_SR),
        `Yogas, unknown time: each Functional verdict is dotted and spoken as varying, its graha plain (Sunaphā's participants are the same all day) (functional indeterminate: ${fnV}; ${JSON.stringify(sc.functionalVaries.map((x) => [x.varies, x.dotted, x.graha]))})`,
      )
      await shotSettled(ctx, 'yogas-unknown-time')
      // Every card against its engine item (ruling W8: a fact that varies over the birth day is marked wherever it is
      // stated; a fact that cannot vary is never marked). The head's varies tag, the status's "at the working moment" and
      // the unknown-time sentence follow the engine's presence-level decision (yogas §4, `presenceVaries`), the Grahas
      // fact its `participantsVary` (QA S2-q1: Rucaka, absent all day, read "Not present at the working moment"). A Value the
      // working Lagna decides (a count from the Lagna, a lordship) is dotted, titled and spoken as the Placed house above
      // it (QA: Amala's 10th from the Lagna plain beside Placed "Me Le 10th" dotted, and a Rāja pair's lordships plain
      // beside its dotted Functional verdicts). So is a Result that counts from the Lagna (QA S2-q1/44: Amala's row A
      // "fails" plain beside its dotted Value), its glyph kept; a lordship's "passes" holds at every Lagna (yogas §3.12,
      // §3.14 "always") and stays plain beside its dotted Value; a value or result counted from the Moon or a graha stays
      // plain.
      const rowsSeen = { lagna: 0, plain: 0, cancel: 0, res: 0, cancelRes: 0, lordship: 0 }
      const vOff = []
      const headOff = []
      const grahasOff = []
      const emptyOff = []
      const restateOff = []
      const labelOff = []
      let emptySeen = 0
      let grahasSeen = 0
      let restateSeen = 0
      let labelSeen = 0
      for (const it of eng.yogas.yogas) {
        await selectYoga(page, it.key)
        const cv = (await page.evaluate(readView)).card
        const unkNotes = cv.notes.filter((x) => x.startsWith('The birth time is unknown'))
        const wantNotes = presenceVaries(it) && it.applicabilityReason ? [APPLICABILITY[it.applicabilityReason]] : []
        if (cv.varies !== presenceVaries(it) || cv.status !== statusOf(it) || JSON.stringify(unkNotes) !== JSON.stringify(wantNotes))
          headOff.push(`${it.key}: tag ${cv.varies}, "${cv.status}", ${JSON.stringify(unkNotes)} for applicable ${it.applicable}, presenceVaries ${it.presenceVaries}`)
        // Grahas: each button (or the empty value's "—") dotted, titled and spoken as varying exactly when the participants
        // can vary; the empty value spoken "none" before it (W15).
        const pv = participantsVary(it)
        const nG = Math.max(it.participants.length, 1)
        if (pv) grahasSeen += 1
        if (cv.grahasVary.dd !== pv || cv.grahasVary.dotted !== (pv ? nG : 0) || cv.grahasVary.sr !== grahasSr(it, pv) || (pv && !cv.grahasVary.titles.every((x) => x.startsWith(VARIES_TITLE))))
          grahasOff.push(`${it.key}: ${JSON.stringify(cv.grahasVary)} for ${pv ? 'varying' : 'plain'}`)
        // Ruling W14 (QA S2-q1/45, /56): Placed and Functional restate the participants, so each participant's graha (or
        // the empty value) is marked there exactly as in Grahas; a run's own sign, house and verdict marks follow their
        // own keys; one title led by the varies title and one spoken ", varies with birth time" a run.
        if (it.participants.length) {
          const wantP = it.participants.map((p) => [pv && 'graha', eng.indeterminate.includes(`bodies.${p}.sign`) && 'sign', houseV && 'house'].filter(Boolean).join(' '))
          const graded = (p) => !!eng.functional.byPlanet[p]
          const wantF = it.participants.map((p) => [pv && 'graha', fnV && graded(p) && 'verdict'].filter(Boolean).join(' '))
          const runOk = (r, want) => r && r.varies === want && r.graha === pv && r.dotted === want.split(' ').filter(Boolean).length && r.sr === (want ? VARIES_SR : '') && (!want || r.title.startsWith(VARIES_TITLE))
          if (cv.placedVaries.length !== it.participants.length || !cv.placedVaries.every((r, i) => runOk(r, wantP[i]))) restateOff.push(`${it.key} Placed ${JSON.stringify(cv.placedVaries.map((r) => [r.varies, r.graha, r.dotted, r.sr]))} for ${JSON.stringify(wantP)}`)
          if (cv.functionalVaries.length !== it.participants.length || !cv.functionalVaries.every((r, i) => runOk(r, wantF[i]))) restateOff.push(`${it.key} Functional ${JSON.stringify(cv.functionalVaries.map((r) => [r.varies, r.graha, r.dotted, r.sr]))} for ${JSON.stringify(wantF)}`)
        } else {
          for (const [name, e] of [
            ['Placed', cv.placedEmpty],
            ['Functional', cv.functionalEmpty],
          ])
            if (!e || e.dotted !== (pv ? 1 : 0) || e.rule !== pv || e.sr !== (pv ? VARIES_SR : '') || e.spoken !== `none${pv ? VARIES_SR : ''}` || (pv && e.title !== VARIES_TITLE)) restateOff.push(`${it.key} ${name} ${JSON.stringify(e)} for ${pv ? 'varying' : 'plain'}`)
        }
        if (pv) restateSeen += 1
        // Ruling W14 (QA S2-q1/45): a Viparīta's "Ma in the 6th, 8th or 12th" names the lord its row A states as a Value
        // read from the Lagna: the graha run is that Value's mark (dotted, the cell titled, spoken once); every other
        // label is plain.
        it.conditions.forEach((c, i) => {
          const r = cv.conds[i]
          const want = houseV && it.id.startsWith('viparita.') && c.id === 'lordInDusthana'
          if (want) labelSeen += 1
          const lv = r?.labelVary
          if (!lv || lv.attr !== (want ? 'lagna' : '') || lv.dotted !== (want ? 1 : 0) || lv.sr !== (want ? VARIES_SR : '') || (want && !lv.title.startsWith(VARIES_TITLE)))
            labelOff.push(`${it.key} ${c.id}: ${JSON.stringify(lv)} for ${want ? 'dotted' : 'plain'}`)
          if (want && r.label !== `${it.conditions.find((k) => k.id === 'lord')?.value} in the 6th, 8th or 12th`) labelOff.push(`${it.key} ${c.id}: "${r.label}"`)
        })
        // W15 on every card, a varying empty value included
        emptySeen += cv.empty.dashes.length
        if (cv.empty.dashes.some((x) => x !== 'ok') || cv.empty.words.length) emptyOff.push(`${it.key}: ${[...cv.empty.dashes.filter((x) => x !== 'ok'), ...cv.empty.words].slice(0, 2).join('; ')}`)
        it.conditions.forEach((c, i) => {
          const want = houseV && lagnaValued(c)
          const wantRes = houseV && passLagna(c)
          const r = cv.conds[i]
          rowsSeen[want ? 'lagna' : 'plain'] += 1
          if (wantRes) rowsSeen.res += 1
          if (want && !wantRes) rowsSeen.lordship += 1
          if (!r || r.vary.dotted !== (want ? 1 : 0) || r.vary.sr !== emptySr(c, want) || r.vary.title !== (want ? VARIES_TITLE : '') || r.value !== valueOf(c))
            vOff.push(`${it.key} ${c.id} ${c.factKey}: value ${JSON.stringify(r?.vary)} "${r?.value}" for ${want ? 'dotted' : 'plain'} "${valueOf(c)}"`)
          if (!r || r.resVary.dotted !== (wantRes ? 1 : 0) || r.resVary.sr !== (wantRes ? VARIES_SR : '') || r.resVary.title !== (wantRes ? VARIES_TITLE : '') || !r.resVary.glyph || r.result !== (c.pass ? 'passes' : 'fails'))
            vOff.push(`${it.key} ${c.id} ${c.factKey}: result ${JSON.stringify(r?.resVary)} "${r?.result}" for ${wantRes ? 'dotted' : 'plain'}`)
        })
        it.cancellations.forEach((k, i) => {
          const want = k.conditions.filter((c) => houseV && lagnaValued(c)).length
          const wantRes = houseV && k.conditions.some(passLagna)
          const r = cv.cancels[i]
          rowsSeen.cancel += want
          if (wantRes) rowsSeen.cancelRes += 1
          const wantSr = k.conditions.map((c) => emptySr(c, houseV && lagnaValued(c))).filter(Boolean).join('|')
          if (!r || r.vary.dotted !== want || r.vary.sr !== wantSr || r.value !== k.conditions.map(valueOf).join('; ')) vOff.push(`${it.key} ${k.ruleId}: value ${JSON.stringify(r?.vary)} for ${want} dotted`)
          if (!r || r.resVary.dotted !== (wantRes ? 1 : 0) || r.resVary.sr !== (wantRes ? VARIES_SR : '') || r.resVary.title !== (wantRes ? VARIES_TITLE : '') || r.result !== cancelWord(k.applies, it.present))
            vOff.push(`${it.key} ${k.ruleId}: result ${JSON.stringify(r?.resVary)} "${r?.result}" for ${wantRes ? 'dotted' : 'plain'}`)
        })
      }
      const nUnd = eng.yogas.yogas.filter((y) => y.applicable === 'undetermined').length
      const nVar = eng.yogas.yogas.filter(presenceVaries).length
      ctx.check(headOff.length === 0, `Yogas, unknown time: each of the ${eng.yogas.yogas.length} cards carries the varies tag, "at the working moment" and its unknown-time sentence exactly when its outcome can vary (${nVar} of the ${nUnd} undetermined)${headOff.length ? `: ${headOff.slice(0, 4).join('; ')}` : ''}`)
      // The engine states the decision on exactly the undetermined items (yogas §4.1; S2 §12 R14 landed 2026-12-09, so the
      // transitional "until the engine decides" pass is gone), and Ananya has items whose grahas vary (raja:Su-Ma: no pair
      // at another Lagna).
      const decides = eng.yogas.yogas.every((y) => (y.applicable === 'undetermined') === ('presenceVaries' in y && 'participantsVary' in y))
      ctx.check(grahasOff.length === 0 && decides && grahasSeen > 0, `Yogas, unknown time: the Grahas fact is dotted, titled and spoken as varying on exactly the ${grahasSeen} cards whose participants the engine says can vary (engine states the decision on exactly the undetermined items: ${decides})${grahasOff.length ? `: ${grahasOff.slice(0, 4).join('; ')}` : ''}`)
      ctx.check(
        restateOff.length === 0 && restateSeen > 0,
        `Yogas, unknown time (W14): on each of the ${eng.yogas.yogas.length} cards Placed and Functional mark each participant (or the empty value) exactly when Grahas does (${restateSeen} cards whose participants the engine says can vary), beside their sign, house and verdict marks${restateOff.length ? `: ${restateOff.slice(0, 4).join('; ')}` : ''}`,
      )
      ctx.check(labelOff.length === 0 && labelSeen === 3, `Yogas, unknown time (W14): the ${labelSeen} Viparīta labels name their duḥsthāna lord as the dotted Value it restates, titled and spoken once; every other condition label is plain${labelOff.length ? `: ${labelOff.slice(0, 4).join('; ')}` : ''}`)
      // Ruling W15: on every card an empty value is one token, "—" spoken "none" (a varying one keeps the varies mark).
      ctx.check(emptyOff.length === 0 && emptySeen > 0, `Yogas, unknown time: every "—" of the ${eng.yogas.yogas.length} cards (${emptySeen}) is the empty value, spoken "none", and no value shows the word "none" (W15)${emptyOff.length ? `: ${emptyOff.slice(0, 4).join('; ')}` : ''}`)
      // QA S2-q1 (ruling W8): Rucaka is absent and Amala present at every instant of 1987-08-23 (Mars in Leo all day;
      // Jupiter alone in the 10th from the Moon all day, 72 instants probed), yet both read the Lagna. The engine's
      // presence-level decision (yogas §4, S2 §12 R14) states it, and neither card may say its outcome varies: no tag, the
      // plain status, no unknown-time sentence, Grahas plain; Amala's row A (the 10th from the Lagna) keeps its dotted
      // Value and Result, which the working Lagna decides.
      for (const [key, want] of [
        ['mahapurusha.ruchaka', 'Not present'],
        ['amala', 'Present'],
      ]) {
        const it = eng.yogas.yogas.find((y) => y.key === key)
        if (!it) {
          ctx.fail(`Yogas, unknown time (W8): no ${key} item in the engine`)
          continue
        }
        await selectYoga(page, key)
        const cv = (await page.evaluate(readView)).card
        const rA = cv.conds.find((r) => r.id === 'tenthFromLagna')
        ctx.check(
          it.presenceVaries === false &&
            it.participantsVary === false &&
            !cv.varies &&
            cv.status === want &&
            !cv.notes.some((x) => x.startsWith('The birth time is unknown')) &&
            !cv.grahasVary.dd &&
            cv.grahasVary.dotted === 0 &&
            (it.participants.length > 0 || (cv.grahas === '—' && cv.grahasSpoken === 'none')) &&
            (key !== 'amala' || (rA?.vary.dotted === 1 && rA.resVary.dotted === 1)),
          `Yogas, unknown time (W8): ${key}, ${want.toLowerCase()} at every instant of 1987-08-23, is decided by the engine (presenceVaries ${it.presenceVaries}, participantsVary ${it.participantsVary}) and its card reads "${cv.status}" with no varies tag (${cv.varies}), no unknown-time sentence (${cv.notes.filter((x) => x.startsWith('The birth time is unknown')).length}) and its Grahas "${cv.grahas}" plain (${cv.grahasVary.dotted} dotted${it.participants.length ? '' : `; the empty value, spoken "${cv.grahasSpoken}"`})${key === 'amala' ? `; row A's Value and Result dotted (${rA?.vary.dotted}, ${rA?.resVary.dotted})` : ''}`,
        )
      }
      ctx.check(
        vOff.length === 0 && rowsSeen.lagna > 0 && rowsSeen.plain > 0 && rowsSeen.res > 0 && rowsSeen.lordship > 0 && rowsSeen.cancelRes > 0,
        `Yogas, unknown time: ${rowsSeen.lagna} condition Values the working Lagna decides (and ${rowsSeen.cancel} in cancellations) are dotted, titled and spoken as varying, ${rowsSeen.plain} others plain; ${rowsSeen.res} Results that count from the Lagna (and ${rowsSeen.cancelRes} cancellation results) likewise, the glyph kept, while ${rowsSeen.lordship} lordship rows keep a plain "passes"${vOff.length ? `: ${vOff.slice(0, 4).join('; ')}` : ''}`,
      )
      // QA S2-q1/44, Amala: row A (the 10th from the Lagna) has its Value and its Result dotted; row B (from the Moon)
      // has both plain.
      if (eng.yogas.yogas.some((y) => y.key === 'amala')) {
        await selectYoga(page, 'amala')
        const av = (await page.evaluate(readView)).card
        const rA = av.conds.find((r) => r.id === 'tenthFromLagna')
        const rB = av.conds.find((r) => r.id === 'tenthFromMoon')
        ctx.check(
          houseV && rA?.vary.dotted === 1 && rA.resVary.dotted === 1 && rA.resVary.sr === VARIES_SR && rB?.vary.dotted === 0 && rB.resVary.dotted === 0 && rB.resVary.sr === '',
          `Yogas, unknown time, Amala: row A (from the Lagna) "${rA?.value}" "${rA?.result}", Value and Result dotted and spoken as varying; row B (from the Moon) "${rB?.value}" "${rB?.result}", both plain (${JSON.stringify([rA?.vary, rA?.resVary, rB?.vary, rB?.resVary])})`,
        )
      } else ctx.fail('Yogas, unknown time: no amala item in the engine')
      // The QA renders of ruling W14 (S2-q1/45, /56), card by card: Harṣa, absent now and formed at other Lagnas, reads
      // "—" in Grahas, Placed and Functional alike, each the dotted empty value spoken "none, varies with birth time", and
      // its row B label "Ma in the 6th, 8th or 12th" dots the Ma that row A's Value dots; Rāja Su–Ma's Placed and
      // Functional runs lead with a dotted graha; Amala's Jupiter (all day) stays plain in both.
      {
        const fx = async (key) => {
          await selectYoga(page, key)
          return (await page.evaluate(readView)).card
        }
        const h = await fx('viparita.harsha')
        const hb = h.conds.find((r) => r.id === 'lordInDusthana')
        const ha = h.conds.find((r) => r.id === 'lord')
        const dash = (e) => !!e && e.dotted === 1 && e.rule && e.spoken === `none${VARIES_SR}` && e.title === VARIES_TITLE
        ctx.check(
          h.grahas === '—' && h.grahasVary.dotted === 1 && h.placed === '—' && h.functional === '—' && dash(h.placedEmpty) && dash(h.functionalEmpty) && hb?.labelVary.dotted === 1 && hb.label.startsWith(`${ha?.value} `) && ha?.vary.dotted === 1,
          `Yogas, unknown time (W14), Harṣa: Grahas, Placed and Functional "—" each dotted and spoken "none, varies with birth time" (${JSON.stringify([h.grahasSpoken, h.placedEmpty?.spoken, h.functionalEmpty?.spoken])}); row B "${hb?.label}" dots the ${ha?.value} row A's Value dots (${hb?.labelVary.dotted}, ${ha?.vary.dotted})`,
        )
        const rj = await fx('raja:Su-Ma')
        ctx.check(
          rj.placedVaries.length === 2 && rj.placedVaries.every((r) => r.graha && r.varies.startsWith('graha')) && rj.functionalVaries.length === 2 && rj.functionalVaries.every((r) => r.graha && r.varies === 'graha verdict'),
          `Yogas, unknown time (W14), Rāja Su–Ma: the Placed runs "${rj.placed}" and the Functional runs "${rj.functional}" lead with a dotted graha (${JSON.stringify([...rj.placedVaries, ...rj.functionalVaries].map((r) => r.varies))})`,
        )
        const am = await fx('amala')
        ctx.check(
          am.placedVaries.length === 1 && !am.placedVaries[0].graha && !am.placedVaries[0].varies.includes('graha') && am.functionalVaries.length === 1 && !am.functionalVaries[0].graha && am.functionalVaries[0].varies === 'verdict',
          `Yogas, unknown time (W14), Amala: Jupiter, its only participant all day, is plain in Placed "${am.placed}" and Functional "${am.functional}" (${JSON.stringify([...am.placedVaries, ...am.functionalVaries].map((r) => r.varies))})`,
        )
      }
      // Renders for the eye: a Result that counts from the Lagna and passes (Rucaka's kendra from the Lagna: the check in
      // the row's tone, the word dotted), a present Rāja pair whose lordship rows keep a plain "passes" beside their
      // dotted Values, and an absent item whose outcome varies (a Viparīta: its row dotted among the plain Not present
      // rows, S2 §4.1).
      for (const key of ['mahapurusha.ruchaka', eng.yogas.yogas.find((y) => y.id === 'raja' && y.present)?.key, eng.yogas.yogas.find((y) => !y.present && presenceVaries(y))?.key].filter(Boolean)) {
        await selectYoga(page, key)
        await shotSettled(ctx, `yogas-unknown-time-${key.replace(/[^A-Za-z0-9]+/g, '-')}`)
      }

      // The natures page states the Lagna-derived facts as the Combinations card and the inspector beside it do (QA: the
      // table, the derivation and the by-verdict card stated them as certain beside the inspector's dotted Roles).
      const n = await checkNatures(ctx, eng, 'Yogas natures, unknown time')
      ctx.check(n.varies === eng.indeterminate.includes('functional'), `Yogas natures, unknown time: the head's varies tag follows indeterminate (${n.varies})`)
      const lagV = eng.indeterminate.includes('lagna')
      const marked = (on, x, title = VARIES_TITLE, sr = VARIES_SR) => x.dotted === (on ? 1 : 0) && x.sr === (on ? sr : '') && (!on || x.title.startsWith(title))
      // W18 (the gate's css-scope test; QA S2-q3 52): a chip or tag is marked on its frame, its drawn word dotted by
      // base.css's one rule for a marked tag or badge, no mark of the view's own inside it; the stale reader counted a
      // `.yo-varies` inside the frame, dotted by a 2 px rule of yogas.css's own. Its word is spoken from a visually hidden
      // copy, then ", varies with birth time" (`sr`; a Derivation row or note says it once for its marks).
      const framed = (on, x, sr = VARIES_SR) => x.marked === on && x.inner === 0 && (on ? x.rule && x.spoken.endsWith(sr) && x.title.startsWith(VARIES_TITLE) : !x.spoken.includes(VARIES_SR))
      const nOff = []
      // Ruling W14 (QA S2-q1/49): Source cites the working Lagna's verse and Notes qualify it (each Lagna has its own verse
      // of BPHS ch. 34, its own disputes), so each is marked where it is shown; the stale check held them plain under the
      // head's tag, beside the dotted verdict they cite. Under the derived basis every Source cell reads "Derived" at every
      // Lagna and stays plain (not this chart). The nodes' cells (Not classified, BPHS 34.16) never vary.
      const srcV = fnV && eng.functional.basis !== 'derived'
      let notesSeen = 0
      for (const r of n.rows) {
        const rec = eng.functional.byPlanet[r.g]
        if (!marked(eng.indeterminate.includes(`natures.${r.g}`), r.naturalVary, 'Varies with birth time')) nOff.push(`${r.g} natural ${JSON.stringify(r.naturalVary)}`)
        if (!rec) {
          if (r.lordVary.dotted || r.fnVary.dotted || r.srcVary.dotted || r.notesVary.some((x) => x.marked || x.inner)) nOff.push(`${r.g} (not classified) dotted`)
          continue
        }
        if (!marked(srcV, r.srcVary)) nOff.push(`${r.g} source ${JSON.stringify(r.srcVary)}`)
        r.notesVary.forEach((x, i) => {
          notesSeen += 1
          if (!framed(fnV, x)) nOff.push(`${r.g} note ${i} ${JSON.stringify(x)}`)
        })
        if (!marked(houseV, r.lordVary)) nOff.push(`${r.g} lord of ${JSON.stringify(r.lordVary)}`)
        if (!marked(fnV, r.fnVary)) nOff.push(`${r.g} functional ${JSON.stringify(r.fnVary)}`)
        r.flagVary.forEach((x, i) => {
          if (!framed(fnV, x) || (fnV && x.spoken !== `${x.word}${VARIES_SR}`)) nOff.push(`${r.g} ${r.flagKeys[i]} ${JSON.stringify(x)}`)
        })
      }
      const nFlags = n.rows.reduce((a, r) => a + r.flags.length, 0)
      ctx.check(
        nOff.length === 0 && nFlags > 0 && notesSeen > 0,
        `Yogas natures, unknown time: each graded graha's Lord of (houses: ${houseV}), Functional, Source, ${nFlags} Flags chips and ${notesSeen} Notes tags (functional: ${fnV}) are dotted, titled and spoken as varying; Natural only where natures.<P> varies; the nodes stay plain${nOff.length ? `: ${nOff.slice(0, 5).join('; ')}` : ''}`,
      )
      // Ruling W14 (QA S2-q1/49): each by-verdict list is the working Lagna's verdicts or flags, so each graha in it (or
      // the empty value) is marked, and the head's tag summarises marked rows only; Not classified (Ra, Ke) stays plain.
      const bvOff = Object.entries(n.verdict.vary).filter(([k, x]) => {
        const want = fnV && k !== 'nodes'
        return x.attr !== want || (x.btns ? x.marked !== (want ? x.btns : 0) : x.dash !== (want ? 1 : 0)) || x.sr.split('|').filter(Boolean).length !== (want ? Math.max(x.btns, 1) : 0)
      })
      ctx.check(bvOff.length === 0 && Object.keys(n.verdict.vary).length === 10, `Yogas natures, unknown time (W14): every by-verdict row but Not classified marks each graha (or its "—") as varying, Not classified plain${bvOff.length ? `: ${JSON.stringify(bvOff.slice(0, 3))}` : ''}`)
      ctx.check(n.deriv.varies === fnV && n.verdict.varies === fnV, `Yogas natures, unknown time: the Derivation and by-verdict heads carry the varies tag (${n.deriv.varies}, ${n.verdict.varies})`)
      // The heads' Lagna sign and the Lagna lord are the working Lagna's: dotted and titled; the head's own tag speaks.
      const lordNote = /lord$/.test(n.deriv.note)
      ctx.check(marked(lagV, n.headSign, VARIES_TITLE, '') && marked(lagV, n.verdict.titleVary, VARIES_TITLE, '') && marked(lagV && lordNote, n.deriv.noteVary, VARIES_TITLE, ''), `Yogas natures, unknown time: the natures head's sign ("${n.head}"), the by-verdict title's sign ("${n.verdict.title}") and the Lagna lord ("${n.deriv.note}") are dotted and titled (lagna indeterminate: ${lagV}; ${JSON.stringify([n.headSign, n.verdict.titleVary, n.deriv.noteVary])})`)
      // QA S2-q1 (ruling W8): the Derivation card stated plain what the table above it dots ("Houses 1st trikoṇa · 6th …",
      // "Shown Neutral · BPHS 34.36"). Each run the working Lagna decides is dotted where the card states it: each ruled
      // house and its class (`houses`), the derived rule and its verdict, the BPHS 34 table row (the working Lagna's verse,
      // its kind and grade), the Shown verdict, its ref and its conflict tag, and each flag row, its name and its reason
      // (`functional`; ruling W14, QA S2-q1/49: the verse rows were held plain, so the card dotted "Neutral" in Shown and
      // left it plain in the row above). For the Lagna lord (the default) and for a graha the user focused (Ju).
      const derivCheck = (d, g, who) => {
        const rec = eng.functional.byPlanet[g]
        const off = []
        // a flag row's runs (the Māraka row may join two); no flag row carries the conflict tag
        const runs = (k) => (d.vary[k]?.text ?? '').split(' · ').length
        for (const [k, x] of Object.entries(d.vary)) {
          const flagRow = !['houses', 'derived', 'table', 'shown'].includes(k)
          const wantDd = k === 'houses' ? (houseV ? rec.housesRuled.length : 0) : k === 'shown' ? (fnV ? 2 + (rec.conflict ? 1 : 0) : 0) : fnV ? runs(k) : 0
          const wantDt = flagRow && fnV ? 1 : 0
          // a marked frame (the Shown row's conflict tag, W18) says its word only: the row says ", varies with birth time" once
          const fOff = x.frames.filter((f) => f.marked !== fnV || f.inner !== 0 || (fnV && !f.rule) || f.spoken.includes(VARIES_SR))
          if (x.dd !== wantDd || x.dt !== wantDt || x.sr !== (wantDd ? VARIES_SR : '') || x.srN !== (wantDd ? 1 : 0) || fOff.length || !x.titles.every((tt) => tt.startsWith(VARIES_TITLE))) off.push(`${k} ${JSON.stringify(x)} for ${wantDt}+${wantDd} dotted`)
        }
        const hr = d.vary.houses?.text
        ctx.check(
          off.length === 0 && d.vary.derived?.dd === (fnV ? 2 : 0) && hr === housesRow(g, rec.housesRuled),
          `Yogas natures, unknown time, Derivation (${who}): the houses (${houseV}) and every derived rule, verse, verdict, ref, conflict tag and flag (${fnV}) dotted, titled and spoken once a row; Houses "${hr}" names each house once (want "${housesRow(g, rec.housesRuled)}")${off.length ? `: ${off.slice(0, 4).join('; ')}` : ''}`,
        )
      }
      const lagnaLord = Object.keys(eng.functional.byPlanet).find((g) => eng.functional.byPlanet[g]?.housesRuled.includes(1))
      derivCheck(n.deriv, lagnaLord, `${lagnaLord}, Lagna lord`)
      await page.locator('.tab-panel:visible .fn-table tr[data-graha="Ju"] .yo-g').click()
      await page.waitForTimeout(200)
      const nJu = await page.evaluate(readNatures)
      ctx.check(nJu.deriv.note.endsWith('focused') && nJu.deriv.noteVary.dotted === 0, `Yogas natures, unknown time: pressing Ju shows its derivation, its note plain (a graha the user chose; "${nJu.deriv.note}")`)
      derivCheck(nJu.deriv, 'Ju', 'Ju, focused')
      await shotSettled(ctx, 'yogas-natures-unknown-time-ju')
      // QA S2-q2 (ruling W14): the Sun's note (BPHS 34.35 names him only with the Moon; "… lists Su neutral for
      // <the working Lagna's sign>") is the working Lagna's dispute, as the table's dotted Disputed for the same graha says:
      // its tag's word and its sentence dotted, each titled, spoken once, no seen word outside a dotted run (it read
      // plain under a dotted head sign). Mars (the Lagna lord) and Jupiter have no note.
      await page.locator('.tab-panel:visible .fn-table tr[data-graha="Su"] .yo-g').click()
      await page.waitForTimeout(200)
      const nSu = await page.evaluate(readNatures)
      const suSign = SIGN_EN[eng.functional.lagnaSign]
      // the tag marked on its frame (W18), its word spoken once from the visually hidden copy, without the note's ", varies"
      const suOff = nSu.deriv.notes.filter((x) => x.varies !== fnV || x.dotted !== (fnV ? 2 : 0) || x.titles.some((tt) => tt !== VARIES_TITLE) || x.sr !== (fnV ? VARIES_SR : '') || (fnV && x.outside !== '') || !x.tag || !framed(fnV, x.tag, x.tag.word) || (fnV && x.tag.spoken !== x.tag.word))
      ctx.check(
        nSu.deriv.note.endsWith('focused') && nSu.deriv.notes.length === 1 && nSu.deriv.notes[0].kind === 'disputed' && nSu.deriv.notes[0].seen.endsWith(`lists Su neutral for ${suSign}.`) && suOff.length === 0,
        `Yogas natures, unknown time: pressing Su shows its Disputed note, the working Lagna's (${suSign}) dispute, its tag's word and its sentence dotted, titled and spoken once, no seen word left plain (functional: ${fnV}; ${JSON.stringify(nSu.deriv.notes.map((x) => ({ ...x, text: x.text.slice(0, 40), seen: x.seen.slice(-40) })))})`,
      )
      derivCheck(nSu.deriv, 'Su', 'Su, focused')
      await shotSettled(ctx, 'yogas-natures-unknown-time-su')
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      await shotSettled(ctx, 'yogas-natures-unknown-time')

      // Both schemes at both reference widths (S2 §3.2): the Lagna card's dotted Values and the natures page's dotted
      // cells, chips and titles break no layout rule.
      const W0 = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
      const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      const amala = eng.yogas.yogas.find((y) => y.key === 'amala') ?? raja
      try {
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            const label = `Yogas, unknown time, ${w} × ${h} ${theme.replace('parchment-', '')}`
            await setSub(page, 'Combinations')
            if (amala) await selectYoga(page, amala.key)
            await ctx.verifyNoOverflow(label)
            const cut = await page.evaluate(clippedIn, 'view-yogas')
            const spill = await page.evaluate(cellSpills)
            const off2 = await page.evaluate(resultOffsets)
            const hd = await page.evaluate(headTextOutside)
            ctx.check(cut.length === 0 && spill.length === 0 && off2.length === 0 && hd.length === 0, `${label}, ${amala?.key}: no text cut (the list head's "not counted" whole), every cell's text in its column, each Result on its Value's line${[...cut, ...spill, ...off2, ...hd].length ? ` (${[...cut, ...spill, ...off2, ...hd].slice(0, 4).join('; ')})` : ''}`)
            await shotSettled(ctx, `yogas-unknown-time-lagna-${w}-${theme.replace('parchment-', '')}`)
            // The card head of an outcome that can vary carries the tag on its title's baseline; the list head carries none
            // (ruling W14: its "not counted" and its counts are marked themselves; the stale check measured a list-head tag
            // over 30 rows decided for the whole day). Amala is decided all day, so its head has no tag: a Rāja pair's has.
            if (!raja) {
              ctx.fail(`${label}: no Rāja pair whose outcome varies to measure`)
              continue
            }
            await selectYoga(page, raja.key)
            checkTagBaselines(ctx, await page.evaluate(varTagBaselines), ['yo-card'], `${label}, Combinations, ${raja.key}`)
            const cut2 = [...(await page.evaluate(clippedIn, 'view-yogas')), ...(await page.evaluate(cellSpills)), ...(await page.evaluate(headTextOutside))]
            ctx.check(cut2.length === 0, `${label}, ${raja.key}: no text cut, every cell's text in its column, each head's text inside its head (the dotted Placed and Functional runs included)${cut2.length ? ` (${cut2.slice(0, 4).join('; ')})` : ''}`)
            await shotSettled(ctx, `yogas-unknown-time-raja-${w}-${theme.replace('parchment-', '')}`)
            // Harṣa (absent, its participants varying): the three dotted "—" and row B's label graha read from the Lagna,
            // dotted as row A's Value (ruling W14), in both schemes at both widths.
            const harsha = eng.yogas.yogas.find((y) => y.key === 'viparita.harsha')
            if (!harsha) {
              ctx.fail(`${label}: no Harṣa item to measure`)
              continue
            }
            await selectYoga(page, harsha.key)
            const cut3 = [...(await page.evaluate(clippedIn, 'view-yogas')), ...(await page.evaluate(cellSpills)), ...(await page.evaluate(headTextOutside))]
            ctx.check(cut3.length === 0, `${label}, ${harsha.key}: no text cut, every cell's text in its column, each head's text inside its head (the dotted "—" and row B's dotted label graha)${cut3.length ? ` (${cut3.slice(0, 4).join('; ')})` : ''}`)
            await shotSettled(ctx, `yogas-unknown-time-harsha-${w}-${theme.replace('parchment-', '')}`)
            await setSub(page, 'Functional natures')
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
            const nr = await page.evaluate(naturesRowsFacts)
            ctx.check(nr.side && Math.abs(nr.dt[0] - nr.dt[1]) <= 0.5 && nr.bottoms[0] === nr.bottoms[1], `${label}, natures: the Derivation and Lagna cards side by side, their first fact rows level (${nr.dt.join(', ')}; heads ${nr.heads.join(', ')} px) and their bottoms on one line (${nr.bottoms.join(', ')})`)
            const ls = await page.evaluate(ddLineStarts, '.fn-dl2 dd')
            const orphN = await page.evaluate(orphanNotes)
            const cutN = await page.evaluate(clippedIn, 'view-yogas')
            const spillN = await page.evaluate(cellSpills)
            const framesN = frameOffences(await page.evaluate(cardFrames, 'view-yogas'))
            const bad = [...ls.out, ...orphN, ...cutN, ...spillN, ...framesN, ...(await page.evaluate(headTextOutside))]
            ctx.check(bad.length === 0, `${label}, natures: lines start on the dd's edge, no note leaves a word alone, no text cut, every cell's text in its column, every card's title ${CARD_INSET.join(' / ')} px in${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
            // The natures head and the Derivation head (one line) and the by-verdict head (its note wrapped under it).
            checkTagBaselines(ctx, await page.evaluate(varTagBaselines), fnV ? ['fn-table', 'fn-deriv', 'fn-verdict'] : [], `${label}, natures`)
            // W18: every marked chip and tag (the Flags chips, the Notes tags, the Derivation's conflict tag) draws base.css's
            // one rule inside its frame, read from device pixels; the view draws none of its own there
            const fr = await readFrameRules(page)
            ctx.check(fr.seen.length > 0 && fr.off.length === 0, `${label}, natures: each marked chip and tag (${fr.seen.length}) draws base.css's one rule inside its frame, whole, clear of its word and its ring, one device row a cell, and no mark of the view's own inside a frame${fr.off.length ? `; wrong: ${fr.off.slice(0, 6).join('; ')}` : ''}: ${fr.seen.join('; ')}`)
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
            await ctx.verifyNoOverflow(`${label}, natures`)
            await shotSettled(ctx, `yogas-natures-unknown-time-${w}-${theme.replace('parchment-', '')}`)
            // The Sun focused (QA S2-q2): its dotted Disputed note, wrapped over several lines, breaks no layout rule.
            await page.locator('.tab-panel:visible .fn-table tr[data-graha="Su"] .yo-g').click()
            await page.waitForTimeout(200)
            const badSu = [...(await page.evaluate(orphanNotes)), ...(await page.evaluate(clippedIn, 'view-yogas')), ...(await page.evaluate(cellSpills)), ...(await page.evaluate(headTextOutside))]
            ctx.check(badSu.length === 0, `${label}, natures, Su focused: its dotted note leaves no word alone, no text cut, every cell's text in its column${badSu.length ? ` (${badSu.slice(0, 4).join('; ')})` : ''}`)
            // W18: the note's Disputed badge, marked on its frame, among them
            const frSu = await readFrameRules(page)
            ctx.check(frSu.off.length === 0 && frSu.seen.some((x) => x.startsWith('“Disputed”')), `${label}, natures, Su focused: each marked chip and tag (${frSu.seen.length}), the note's Disputed badge among them, draws base.css's one rule inside its frame${frSu.off.length ? `; wrong: ${frSu.off.slice(0, 6).join('; ')}` : ''}: ${frSu.seen.join('; ')}`)
            await ctx.verifyNoOverflow(`${label}, natures, Su focused`)
            await page.locator('.tab-panel:visible .fn-deriv p.yo-note').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
            await shotSettled(ctx, `yogas-natures-unknown-time-su-${w}-${theme.replace('parchment-', '')}`)
            await page.keyboard.press('Escape')
            await page.waitForTimeout(150)
          }
        }
      } finally {
        await ctx.setTheme(theme0)
        await ctx.setWindow(W0.w, W0.h)
      }

      // W18 (w2r #34): in Devanagari the dotted rule of a row whose outcome varies runs whole under its matras, clear of
      // them and inside its 24 px row (`राज सूर्य–मङ्गल`: the ू of सूर्य; `राज मङ्गल–शुक्र`, `धन मङ्गल–बुध`: the ु; at the old
      // 3 px the ु sat on the rule and skip-ink cut it), at the shared depth (base.css `.vy`, 0.42em; yogas.css
      // `.yo-varies` reads `--vy-offset`), read from device pixels (lib/varies.mjs); the selected card's Devanagari marks
      // (a varying Grahas button, a lordship's graha Value) likewise, inside their 24 px button or their cell. At 1440 and
      // 1280, light and dark.
      // The label language from the stored settings (model/names.ts `labelModeOf`): `modeNow` reads Overview's view bar,
      // which the Yogas tab does not show.
      const modeBack = await page.evaluate(async () => {
        const d = (await window.jyotish.getSettings()).value.display
        return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
      })
      const W1 = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
      const theme1 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      const rajaKey = 'raja:Su-Ma'
      try {
        await ctx.setMode('hi')
        await setSub(page, 'Combinations')
        const hasRaja = eng.yogas.yogas.some((y) => y.key === rajaKey && presenceVaries(y))
        ctx.check(hasRaja, `Yogas, unknown time in Devanagari: ${rajaKey} is a row whose outcome varies (the engine's presence-level decision)`)
        if (hasRaja) await selectYoga(page, rajaKey)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.evaluate(() => document.fonts.ready)
            const label = `W18, Yogas unknown time in Devanagari (${w} ${theme.replace('parchment-', '')})`
            const cv = await readDevaRules(page, '.yo-opt > .yo-nmw > .yo-varies.vy, .yo-card .yo-varies.vy')
            const seenRows = cv.seen.filter((x) => x.row).map((x) => x.said)
            const seenCard = cv.seen.filter((x) => !x.row).map((x) => x.said)
            // the named row (its ू) and a row with a ु (शुक्र, बुध) among those read
            const want = ['राज सूर्य–मङ्गल', 'ु']
            const missing = want.filter((x) => !seenRows.some((y) => y.includes(x)))
            ctx.check(
              seenRows.length > 0 && cv.off.length === 0 && missing.length === 0,
              `${label}: under each dotted row (${seenRows.length}) and each Devanagari mark of the ${rajaKey} card (${seenCard.length}) the dotted rule runs whole, clear of the matras and inside its 24 px row or its cell${missing.length ? `; not seen: ${missing.join(', ')}` : ''}${cv.off.length ? `; wrong: ${cv.off.join('; ')}` : ''}: ${[...seenRows, ...seenCard].join('; ')}`,
            )
            await page.locator('.tab-panel:visible .yo-lb').evaluate((lb) => {
              const o = lb.querySelector('[aria-selected="true"]')
              if (o) lb.scrollTop = Math.max(0, o.offsetTop - lb.clientHeight / 2)
            })
            await page.locator('.tab-panel:visible .yo-body').evaluate((el) => el.scrollTo(0, 0))
            await shotSettled(ctx, `yogas-unknown-time-devanagari-${w}-${theme.replace('parchment-', '')}`)
            // The natures page: the heads' Lagna sign and Lagna lord and the Derivation's flag names, each Devanagari mark
            // whole, clear and inside its box (a head's inside its head; the by-verdict title's clear of the note wrapped
            // under it); the table's flag chips, marked on their frames, by base.css's one rule inside the frame (W18).
            await setSub(page, 'Functional natures')
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
            const nv = await readDevaRules(page, '.fn-table .yo-varies.vy, .fn-deriv .yo-varies.vy, .fn-verdict .yo-varies.vy')
            ctx.check(
              nv.seen.length > 0 && nv.off.length === 0,
              `${label}, natures: under each Devanagari mark (${nv.seen.length}) the dotted rule runs whole, clear of the matras and inside its box (a cell, a fact, a head; the by-verdict title's rule clear of its note's ink)${nv.off.length ? `; wrong: ${nv.off.join('; ')}` : ''}: ${nv.seen.map((x) => x.said).join('; ')}`,
            )
            // the Flags chips in Devanagari (योगकारक, मारक, …: the drawn word `sa-Deva`, at base.css's Devanagari depth inside
            // the frame) and the Notes tags, marked on their frames (W18)
            const frD = await readFrameRules(page)
            ctx.check(
              frD.seen.some((x) => /\p{Script=Devanagari}/u.test(x)) && frD.off.length === 0,
              `${label}, natures: each marked chip and tag (${frD.seen.length}), the Devanagari Flags chips among them, draws base.css's one rule inside its frame, whole, clear of its word and its ring${frD.off.length ? `; wrong: ${frD.off.slice(0, 6).join('; ')}` : ''}: ${frD.seen.join('; ')}`,
            )
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
            await shotSettled(ctx, `yogas-natures-unknown-time-devanagari-${w}-${theme.replace('parchment-', '')}`)
            // The Sun focused (QA S2-q2): its note, one dotted run over several lines holding सूर्य, चन्द्र and वृश्चिक,
            // its rule whole under each line, clear of the matras, its foot inside the line's own box (W18: the note's
            // lines grow to contain it, yogas.css), in view for the shot.
            await page.locator('.tab-panel:visible .fn-table tr[data-graha="Su"] .yo-g').click()
            await page.waitForTimeout(200)
            const nr2 = await readNoteRules(page)
            ctx.check(
              nr2.off.length === 0 && nr2.lines >= 2,
              `${label}, natures, Su focused: under each of the ${nr2.lines} lines of its dotted note (line-height ${nr2.lineHeight} px, offset ${nr2.offset}) the rule runs whole, clear of the matras, its foot inside its line's box${nr2.off.length ? `; wrong: ${nr2.off.join('; ')}` : ''}: ${nr2.seen.join('; ')}`,
            )
            // its Disputed badge, marked on its frame in a 20 px Devanagari note line (W18)
            const frDs = await readFrameRules(page)
            ctx.check(frDs.off.length === 0 && frDs.seen.some((x) => x.startsWith('“Disputed”')), `${label}, natures, Su focused: each marked chip and tag (${frDs.seen.length}), the note's Disputed badge among them, draws base.css's one rule inside its frame${frDs.off.length ? `; wrong: ${frDs.off.slice(0, 6).join('; ')}` : ''}: ${frDs.seen.join('; ')}`)
            await page.locator('.tab-panel:visible .fn-deriv p.yo-note').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
            await shotSettled(ctx, `yogas-natures-unknown-time-devanagari-su-${w}-${theme.replace('parchment-', '')}`)
            await page.keyboard.press('Escape')
            await page.waitForTimeout(150)
            await setSub(page, 'Combinations')
          }
        }
      } finally {
        await ctx.setMode(modeBack)
        await ctx.setTheme(theme1)
        await ctx.setWindow(W1.w, W1.h)
      }
      await setSub(page, 'Combinations')
    } finally {
      await deleteChart(ctx, NAME, back)
    }
  })

  // QA w2r residue (YogaOption tags; rulings W14, W16, W18): whether a listed cancellation applies is part of the outcome
  // the engine decides over the birth day (yogas §4.1). Under the default `bphs-37.11` Kemadruma also needs the kendras
  // from the Lagna empty (yogas §3.6), so on Chennai 1987-01-13 it is present and cancelled (`kendraFromMoon`) at the
  // working moment and absent at other instants (03:00–06:00, 09:00–11:00 by hourly samples): its row's `cancelled` tag
  // is marked on its frame with the row's name (checkList), spoken once by the row, and drawn by base.css's one rule
  // inside the frame, read from device pixels, with the row selected and not, at 1440 and 1280, light and dark.
  await ctx.step('Yogas: unknown birth time, a cancellation the birth time decides (Chennai 1987-01-13)', async () => {
    const NAME = 'E2E Kemadruma, time unknown'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    const W0 = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    try {
      await createChart(ctx, { name: NAME, date: '1987-01-13', unknown: true })
      const eng = await engineFor(page, NAME)
      const kem = eng.err ? null : eng.yogas.yogas.find((y) => y.key === 'kemadruma')
      const applying = kem ? kem.cancellations.filter((c) => c.applies).map((c) => c.ruleId) : []
      ctx.check(
        !!kem && eng.yogas.presentCount === null && kem.present && applying.length > 0 && presenceVaries(kem),
        `Yogas, unknown time, Kemadruma: the engine has it present at the working moment, cancelled (${applying.join(', ') || 'none applies'}), its outcome able to vary over the day (applicable ${kem?.applicable}, presenceVaries ${kem?.presenceVaries}; ${eng.err ?? 'no error'})`,
      )
      if (!kem) return
      await ctx.openTab('Yogas')
      await setSub(page, 'Combinations')
      await checkList(ctx, eng, 'Yogas, unknown time, Kemadruma')
      await selectYoga(page, 'kemadruma')
      const v = await page.evaluate(readView)
      const o = v.options.find((x) => x.key === 'kemadruma')
      const m = o?.tagMarks.find((x) => x.word === 'cancelled')
      ctx.check(
        JSON.stringify(o?.tags) === '["cancelled"]' && !!m && m.marked && m.rule && m.spoken === 'cancelled' && m.title === VARIES_TITLE && o.vary.attr && o.vary.sr === VARIES_SR,
        `Yogas, unknown time, Kemadruma: the row's name dotted and spoken ", varies with birth time" once, its cancelled tag marked on its frame (dotted word, the varies title, spoken "cancelled" alone) (${JSON.stringify({ tags: o?.tags, mark: m, sr: o?.vary.sr })})`,
      )
      ctx.check(
        v.card.status === 'Present at the working moment; a cancellation applies, so it is not counted' && v.card.varies,
        `Yogas, unknown time, Kemadruma: the card reads "${v.card.status}" with the varies tag (${v.card.varies}), as its row`,
      )
      try {
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            const label = `Yogas, unknown time, Kemadruma, ${w} × ${h} ${theme.replace('parchment-', '')}`
            for (const sel of ['kemadruma', 'sunapha', 'anapha', 'durudhara'].filter((k) => eng.yogas.yogas.some((y) => y.key === k))) {
              await selectYoga(page, sel)
              const fr = await readFrameRules(page)
              ctx.check(
                fr.off.length === 0 && fr.seen.some((x) => x.startsWith('“cancelled”')),
                `${label}, ${sel === 'kemadruma' ? 'its row selected' : `${sel} selected`}: the marked cancelled tag draws base.css's one rule inside its frame, whole, clear of its word and its ring, no mark of the view's own inside it${fr.off.length ? `; wrong: ${fr.off.slice(0, 4).join('; ')}` : ''}: ${fr.seen.join('; ')}`,
              )
              if (sel !== 'kemadruma') break
            }
            await selectYoga(page, 'kemadruma')
            await ctx.verifyNoOverflow(label)
            const cut = [...(await page.evaluate(clippedIn, 'view-yogas')), ...(await page.evaluate(cellSpills)), ...(await page.evaluate(headTextOutside))]
            ctx.check(cut.length === 0, `${label}: no text cut, every cell's text in its column, each head's text inside its head${cut.length ? ` (${cut.slice(0, 4).join('; ')})` : ''}`)
            await page.locator('.tab-panel:visible .yo-lb').evaluate((lb) => {
              const sel = lb.querySelector('[aria-selected="true"]')
              if (sel) lb.scrollTop = Math.max(0, sel.offsetTop - lb.clientHeight / 2)
            })
            await shotSettled(ctx, `yogas-unknown-time-cancelled-${w}-${theme.replace('parchment-', '')}`)
          }
        }
      } finally {
        await ctx.setTheme(theme0)
        await ctx.setWindow(W0.w, W0.h)
      }
    } finally {
      await deleteChart(ctx, NAME, back)
    }
  })

  await ctx.step('Yogas: widths, schemes, labels, numerals', async () => {
    const W0 = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    const was = modeWas ?? 'English'
    try {
      // The reference renders in the label language the run had before this step (the app's own, not the checks').
      if (was !== 'English') {
        await ctx.openTab('Overview')
        await ctx.setMode(was)
        await ctx.openTab('Yogas')
      }
      await setSub(page, 'Combinations')
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          const label = `Yogas ${w} × ${h} ${theme.replace('parchment-', '')}`
          const f = await page.evaluate(fillFacts)
          const wantList = f.rootW >= 1000 ? 320 : 280
          ctx.check(Math.abs(f.listW - wantList) <= 1, `${label}: the list is ${f.listW} px wide in a ${f.rootW} px view (${wantList} for the tier)`)
          ctx.check(Math.abs(f.listBottom) <= 1 && Math.abs(f.cardBottom) <= 1 && !f.wsScroll, `${label}: both cards end on the workspace's content bottom (list ${f.listBottom}, card ${f.cardBottom} px off) and the workspace does not scroll (${f.wsOver} px over, a ${f.wsBar} px scrollbar)${f.culprits.length ? `; ${f.culprits.join('; ')}` : ''}`)
          ctx.check(f.heads.every((x) => x === 28) && f.opts.every((x) => x === 24) && f.rows.every((x) => x >= 24), `${label}: headers 28, list rows 24, table rows 24 or taller where a label wraps (${[...new Set(f.rows)].join(', ')})`)
          const frames = await page.evaluate(cardFrames, 'view-yogas')
          const off = frameOffences(frames)
          ctx.check(frames?.length === 2 && off.length === 0, `${label}: each card stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in (${off.join('; ') || frames?.map((c) => `${c.t} @${c.dx}/${c.dy}`).join(', ')})`)
          await ctx.verifyNoOverflow(label)
          const cut = [...(await page.evaluate(clippedIn, 'view-yogas')), ...(await page.evaluate(headTextOutside))]
          ctx.check(cut.length === 0, `${label}: no text is cut, nothing scrolls sideways${cut.length ? ` (${cut.slice(0, 4).join('; ')})` : ''}`)
          const spill = await page.evaluate(cellSpills)
          ctx.check(spill.length === 0, `${label}: every table cell's text stays in its column${spill.length ? ` (${spill.slice(0, 4).join('; ')})` : ''}`)
          const off2 = await page.evaluate(resultOffsets)
          ctx.check(off2.length === 0, `${label}: each Result word stands on the line of its row's Value${off2.length ? ` (px off: ${off2.slice(0, 4).join('; ')})` : ''}`)
          // The previous iteration switched sub-views (the page remounted) and the window may have changed size: the
          // selected row is still wholly in the listbox's view (QA S2-q1: Gajakesarī cut by the card's edge at 1280).
          const si = await page.evaluate(selectedInList)
          ctx.check(si?.inside === true, `${label}: the selected row (${si?.key}) lies wholly inside the listbox's content box (${si?.above} px above its top, ${si?.below} px below its bottom; scrollTop ${si?.scrollTop} of ${si?.hidden})`)
          ctx.check(groupContext(si) && si.head?.sticky === true, `${label}: the selected row stands below its whole group heading, and every row in view has its group's heading in view (${JSON.stringify(si?.head)}; without it: ${si?.lost.join(', ') || 'none'}; scrollTop ${si?.scrollTop})`)
          const orph = await page.evaluate(orphanNotes)
          ctx.check(orph.length === 0, `${label}: no note leaves one word alone on its last line${orph.length ? ` (${orph.slice(0, 3).join('; ')})` : ''}`)
          await shotSettled(ctx, `yogas-${w}-${theme.replace('parchment-', '')}`)
          await setSub(page, 'Functional natures')
          // A wrapped graha line starts where the dd's first line and the empty rows' "—" start (QA S2-q1: 4 px in).
          const ls = await page.evaluate(ddLineStarts, '.fn-dl2 dd')
          ctx.check(ls.out.length === 0 && ls.lines >= 10, `${label}, natures: the first text of each of the by-verdict list's ${ls.lines} lines (${ls.wrapped} rows wrapped) stands on the dd's edge${ls.out.length ? ` (${ls.out.slice(0, 4).join('; ')})` : ''}`)
          const nr = await page.evaluate(naturesRowsFacts)
          ctx.check(nr.side && Math.abs(nr.dt[0] - nr.dt[1]) <= 0.5 && nr.bottoms[0] === nr.bottoms[1], `${label}, natures: the Derivation and Lagna cards side by side, their first fact rows level (${nr.dt.join(', ')}; heads ${nr.heads.join(', ')} px) and their bottoms on one line (${nr.bottoms.join(', ')})`)
          if (w === 1440) {
            // The shared head track adds no height: the page still fits the 1440 × 900 workspace (the basis note under
            // the list instead had made it scroll there).
            const fn = await page.evaluate(fillFacts)
            ctx.check(!fn.wsScroll, `${label}, natures: the page fits the workspace (${fn.wsOver} px over, a ${fn.wsBar} px scrollbar)`)
          }
          const orphN = await page.evaluate(orphanNotes)
          ctx.check(orphN.length === 0, `${label}, natures: no note leaves one word alone on its last line${orphN.length ? ` (${orphN.slice(0, 3).join('; ')})` : ''}`)
          await ctx.verifyNoOverflow(`${label}, natures`)
          const cutN = [...(await page.evaluate(clippedIn, 'view-yogas')), ...(await page.evaluate(headTextOutside))]
          ctx.check(cutN.length === 0, `${label}, natures: no text is cut${cutN.length ? ` (${cutN.slice(0, 4).join('; ')})` : ''}`)
          const spillN = await page.evaluate(cellSpills)
          ctx.check(spillN.length === 0, `${label}, natures: every table cell's text stays in its column${spillN.length ? ` (${spillN.slice(0, 4).join('; ')})` : ''}`)
          const framesN = frameOffences(await page.evaluate(cardFrames, 'view-yogas'))
          ctx.check(framesN.length === 0, `${label}, natures: every card's title ${CARD_INSET.join(' / ')} px in (${framesN.join('; ') || 'all'})`)
          await shotSettled(ctx, `yogas-natures-${w}-${theme.replace('parchment-', '')}`)
          await setSub(page, 'Combinations')
        }
      }
      // A row below the list's fold keeps its place across two sub-view switches and a resize (QA S2-q1: the remount put
      // the list back at scrollTop 0, the selected row out of view).
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1280, 800)
      await setSub(page, 'Combinations')
      await page.locator('.tab-panel:visible .yo-lb').focus()
      await page.keyboard.press('End')
      await page.waitForTimeout(150)
      const end0 = await page.evaluate(selectedInList)
      ctx.check(end0?.inside === true && end0.scrollTop > 0, `Yogas 1280 × 800: End selects the last row (${end0?.key}), below the list's fold, and shows it (scrollTop ${end0?.scrollTop})`)
      ctx.check(groupContext(end0), `Yogas 1280 × 800, End: the last row's group heading stands whole at the list's top, and every row in view has its heading (${JSON.stringify(end0?.head)}; without it: ${end0?.lost.join(', ') || 'none'})`)
      // Home from there: the first group's first row under its heading, the list at its top.
      await page.keyboard.press('Home')
      await page.waitForTimeout(150)
      const home = await page.evaluate(selectedInList)
      ctx.check(home?.inside === true && groupContext(home) && home.scrollTop === 0, `Yogas 1280 × 800, Home: the first row under its whole heading, the list at its top (${JSON.stringify(home?.head)}; scrollTop ${home?.scrollTop})`)
      await page.keyboard.press('End')
      await page.waitForTimeout(150)
      // The keyboard focus ring is the frame's (`.yo-lbw::after`), drawn over the heading stuck at the list's top.
      const ring = await page.evaluate(() => {
        const w = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)?.querySelector('.view-yogas .yo-lbw')
        const lb = w?.querySelector('.yo-lb')
        return { focused: !!lb && document.activeElement === lb, visible: !!lb?.matches(':focus-visible'), shadow: w ? getComputedStyle(w, '::after').boxShadow : 'no frame', z: w ? getComputedStyle(w.querySelector('.yo-gh')).zIndex : null }
      })
      ctx.check(ring.focused && ring.visible && /inset/.test(ring.shadow) && ring.z === 'auto', `Yogas 1280 × 800: the focused listbox shows its 2 px ring on its frame, above the sticky heading (z-index ${ring.z}; ${ring.shadow})`)
      await shotSettled(ctx, 'yogas-1280-list-focused')
      for (const n of [1, 2]) {
        await setSub(page, 'Functional natures')
        await setSub(page, 'Combinations')
        const si = await page.evaluate(selectedInList)
        ctx.check(si?.key === end0?.key && si?.inside === true, `Yogas 1280 × 800, sub-view switch ${n}: the selected row (${si?.key}) lies wholly inside the listbox's content box (${si?.above} px above, ${si?.below} px below; scrollTop ${si?.scrollTop})`)
      }
      // A section switch hides the page (React Activity) and shows it again at the 360 px floor before its measure.
      await ctx.openTab('Overview')
      await ctx.openTab('Yogas')
      await page.waitForTimeout(200)
      const sw = await page.evaluate(selectedInList)
      ctx.check(sw?.key === end0?.key && sw?.inside === true, `Yogas 1280 × 800, to Overview and back: the selected row (${sw?.key}) lies wholly inside the listbox's content box (${sw?.above} px above, ${sw?.below} px below; scrollTop ${sw?.scrollTop})`)
      await ctx.setWindow(1440, 900)
      await ctx.setWindow(1280, 800)
      await page.waitForTimeout(200)
      const sr = await page.evaluate(selectedInList)
      ctx.check(sr?.key === end0?.key && sr?.inside === true, `Yogas 1280 × 800 after a resize to 1440 × 900 and back: the selected row (${sr?.key}) lies wholly inside the listbox's content box (${sr?.above} px above, ${sr?.below} px below)`)
      const fe = await page.evaluate(fillFacts)
      ctx.check(!fe.wsScroll, `Yogas 1280 × 800, the last row selected: the workspace does not scroll (${fe.wsOver} px over, a ${fe.wsBar} px scrollbar)${fe.culprits.length ? `; ${fe.culprits.join('; ')}` : ''}`)
      await selectYoga(page, 'gajakesari')
      await ctx.setWindow(W0.w, W0.h)

      // Label languages.
      for (const m of ['IAST', 'hi']) {
        await ctx.setMode(m)
        await ctx.openTab('Yogas')
        for (const sub of ['Combinations', 'Functional natures']) {
          await setSub(page, sub)
          const label = `Yogas ${sub}, ${m === 'hi' ? 'Devanagari' : m}`
          const bad = await page.evaluate(untagged, 'view-yogas')
          ctx.check(bad.length === 0, `${label}: every IAST and Devanagari run carries its lang${bad.length ? ` (${bad.slice(0, 5).join('; ')})` : ''}`)
          const words = await page.evaluate(viewWords, 'view-yogas')
          const offs = textOffences(words)
          ctx.check(offs.length === 0, `${label}: one spelling per term, typographic quotes${offs.length ? ` (${offs.slice(0, 4).join('; ')})` : ''}`)
          await ctx.verifyNoDevStrings(label)
          if (sub === 'Functional natures') {
            // QA S2-q1/61: the Derivation card's §2.9 notes named "Jupiter", "Mars" and "Pisces" in every label mode. They
            // write each graha, sign and the Lagna as the card around them does (S2 §5.2, §7); only a quotation of a
            // translation keeps the translator's English.
            const ns = (await page.evaluate(readNatures)).deriv.notes
            const english = ns.flatMap((x) => (x.text.replace(/“[^”]*”/g, '“…”').match(/(?<!\p{L})(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)(?!\p{L})/gu) ?? []))
            const deva = ns.every((x) => /\p{Script=Devanagari}/u.test(x.text))
            ctx.check(ns.length > 0 && english.length === 0 && (m !== 'hi' || deva), `${label}: the Derivation card's ${ns.length} §2.9 note(s) name no graha or sign in English${m === 'hi' ? ', and write them in Devanagari' : ''} (${english.join(', ') || 'none'}; "${ns[0]?.text.slice(0, 90) ?? ''}…")`)
            const nl = await page.evaluate(derivNoteLines)
            ctx.check(nl.length > 0 && nl.every((x) => x.lines > 1 && Math.abs(x.h - x.lines * x.lh) <= 0.5), `${label}: each Derivation note's lines stand one line-height apart, its runs not stretching them (${nl.map((x) => `${x.lines} lines, ${x.h} px for ${x.lines} × ${x.lh}`).join('; ')})`)
          }
          if (m === 'hi') {
            const strays = await page.evaluate(shortFormsIn, ['view-yogas', SHORT_ONLY_HI, []])
            ctx.check(strays?.length === 0, `${label}: no graha or sign short form in the view (${strays?.slice(0, 5).join('; ') || 'none'})`)
            // One name per point and per role on the screen (QA: "मीन Lagna" under the header's "मीन लग्न", "from the
            // Lagna" beside the inspector's "from लग्न", the Flags chips in IAST beside the inspector's Devanagari Roles).
            const ll = await page.evaluate(latinLagna, 'view-yogas')
            ctx.check(ll.length === 0, `${label}: the Lagna is लग्न wherever the view names it, as the chart header and the inspector write it (${ll.slice(0, 4).join('; ') || 'no Latin "Lagna"'})`)
            if (sub === 'Combinations') {
              const c = (await page.evaluate(readView)).card
              const kl = c?.conds.find((x) => x.id === 'kendraFromLagna')?.label ?? ''
              ctx.check(c?.key === 'gajakesari' && /from लग्न or /.test(c.rule) && /from लग्न$/.test(kl), `${label}: the Gajakesarī rule and its Lagna row write लग्न ("${c?.rule}"; "${kl}")`)
            } else {
              const n = await page.evaluate(readNatures)
              ctx.check(/^\S+ लग्न · /.test(n.head) && /^\S+ लग्न$/.test(n.verdict.title) && (/लग्न lord$/.test(n.deriv.note) || /focused$/.test(n.deriv.note)), `${label}: the heads write the Lagna as लग्न ("${n.head}"; "${n.verdict.title}"; "${n.deriv.note}")`)
              const fOff = n.rows.flatMap((r) => r.flagKeys.flatMap((k, i) => (FLAGS.find((f) => f[0] === k)?.[2] === r.flags[i] ? [] : [`${r.g} ${k} "${r.flags[i]}"`])))
              ctx.check(fOff.length === 0 && n.rows.some((r) => r.flags.length > 0), `${label}: the Flags chips are in Devanagari (${n.rows.flatMap((r) => r.flags).join(', ')})${fOff.length ? `: ${fOff.join('; ')}` : ''}`)
              const vOff = FLAGS.filter(([k, , d]) => n.verdict.dts[k] !== d).map(([k]) => `${k} "${n.verdict.dts[k]}"`)
              const dOff = Object.entries(n.deriv.dts).flatMap(([k, t]) => {
                const f = FLAGS.find((x) => x[0] === (k === 'rajayoga' ? 'rajayogaKaraka' : k))
                return f && t !== f[2] ? [`${k} "${t}"`] : []
              })
              ctx.check(vOff.length === 0 && dOff.length === 0, `${label}: the by-verdict and Derivation rows name the flags in Devanagari${vOff.length || dOff.length ? ` (${[...vOff, ...dOff].join('; ')})` : ''}`)
              // the inspector's Roles chips beside it, where the inspector shows them (nothing focused, docked)
              const roles = await page.evaluate(() => [...document.querySelectorAll('.ins-sec[data-sec="flags"] .rchip')].filter((x) => x.getClientRects().length > 0).map((x) => ({ key: x.dataset.role, word: (x.querySelector('.k')?.textContent ?? '').trim() })))
              const rOff = roles.filter((r) => FLAGS.find((f) => f[0] === r.key)?.[2] !== r.word || !n.rows.some((row) => row.flags.includes(r.word)))
              ctx.check(rOff.length === 0, `${label}: each Roles chip the inspector shows (${roles.length}) names its role as the table's chips do (${roles.map((r) => r.word).join(', ') || 'none shown'})${rOff.length ? `: ${JSON.stringify(rOff)}` : ''}`)
            }
            await shotSettled(ctx, `yogas-devanagari-${sub === 'Combinations' ? 'list' : 'natures'}`)
          }
        }
        await setSub(page, 'Combinations')
      }
      await ctx.openTab('Overview')
      await ctx.setMode('English')
      await ctx.openTab('Yogas')

      // Devanagari numerals.
      await setNumerals(ctx, 'devanagari')
      await ctx.openTab('Yogas')
      await setSub(page, 'Combinations')
      await selectYoga(page, 'gajakesari')
      const dv = await page.evaluate(readView)
      const ld = await page.evaluate(latinDigits, 'view-yogas')
      ctx.check(/^[०-९]+ counted$/.test(dv.count) && dv.card.conds.every((c) => !/\d/.test(c.value)) && dv.card.conds[0].value === 'sixth', `Yogas, Devanagari numerals: the count in Devanagari digits ("${dv.count}"), the ordinals as words (${dv.card.conds.map((c) => c.value).join(', ')})`)
      ctx.check(ld.latin.length === 0, `Yogas, Devanagari numerals: no Latin digit outside the citations (${ld.latin.slice(0, 5).join(' | ') || 'none'}; ${ld.deva} texts in Devanagari digits)`)
      await setSub(page, 'Functional natures')
      const ldn = await page.evaluate(latinDigits, 'view-yogas')
      ctx.check(ldn.latin.length === 0 && ldn.deva > 0, `Yogas natures, Devanagari numerals: house lists in Devanagari digits, citations Latin (${ldn.latin.slice(0, 5).join(' | ') || 'none'}; ${ldn.deva} texts)`)
      // One scale for the Devanagari digits app-wide (Wave 2A close, INT-R requests; tokens.test.ts): the view draws in
      // tokens.css's stacks, not a view face of its own (the root put 'Noto Sans Devanagari Figures' first), so the same
      // ten digits at the same size and weight lay out to the same width inside the view as on the page outside it.
      const scale = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const root = panel?.querySelector('.view-yogas.yo-root')
        if (!root) return { err: 'no view' }
        const app = getComputedStyle(document.documentElement)
        const own = getComputedStyle(root)
        const stacks = ['--font-ui', '--font-display'].filter((v) => own.getPropertyValue(v).trim() !== app.getPropertyValue(v).trim()).map((v) => `${v} "${own.getPropertyValue(v).trim()}"`)
        const probe = (parent, family) => {
          const s = document.createElement('span')
          s.textContent = '०१२३४५६७८९'
          s.style.cssText = `position: absolute; visibility: hidden; white-space: nowrap; font-family: var(${family}); font-size: 13px; font-weight: 400`
          parent.appendChild(s)
          const w = s.getBoundingClientRect().width
          s.remove()
          return w
        }
        const widths = ['--font-ui', '--font-display'].map((f) => ({ f, inView: probe(root, f), outside: probe(document.body, f) }))
        return { stacks, widths }
      })
      ctx.check(
        !scale.err && scale.stacks.length === 0 && scale.widths.every((x) => x.inView > 0 && Math.abs(x.inView - x.outside) < 0.01),
        `Yogas, Devanagari numerals: the view reads the app's --font-ui and --font-display (${scale.err ?? (scale.stacks.join('; ') || 'both')}), and ten digits at 13 px are as wide inside it as outside (${scale.widths?.map((x) => `${x.f} ${x.inView.toFixed(2)} / ${x.outside.toFixed(2)} px`).join('; ')})`,
      )
      await shotSettled(ctx, 'yogas-devanagari-numerals')
      await setSub(page, 'Combinations')
      await setNumerals(ctx, 'latin')
      await ctx.openTab('Yogas')

      // 150 % and 200 % zoom at 1280 × 800: stacked.
      for (const z of [1.5, 2]) {
        await ctx.setWindow(1280, 800, z)
        for (const sub of ['Combinations', 'Functional natures']) {
          await setSub(page, sub)
          const label = `Yogas ${sub} at ${z * 100} %`
          const f = await page.evaluate(fillFacts)
          if (sub === 'Combinations') ctx.check(f.stacked && f.rootW <= 860, `${label}: stacked in a ${f.rootW} px view (the conditions card under the list)`)
          await ctx.verifyNoOverflow(label)
          const cut = await page.evaluate(clippedIn, 'view-yogas')
          ctx.check(cut.length === 0, `${label}: no text is cut, nothing scrolls sideways${cut.length ? ` (${cut.slice(0, 4).join('; ')})` : ''}`)
          const spill = await page.evaluate(cellSpills)
          ctx.check(spill.length === 0, `${label}: every table cell's text stays in its column${spill.length ? ` (${spill.slice(0, 4).join('; ')})` : ''}`)
          if (z === 2 && sub === 'Combinations') await shotSettled(ctx, 'yogas-200', 'window')
        }
        await setSub(page, 'Combinations')
      }
    } finally {
      await ctx.setWindow(W0.w, W0.h)
      await ctx.setTheme('parchment-light')
      await ctx.openTab('Overview')
      if ((await modeNow(ctx)) !== was) await ctx.setMode(was)
      await ctx.openTab('Yogas')
      await setSub(page, 'Combinations')
      if (inspectorWas === false) await dockInspector(page, false)
    }
  })
}

/** S2 §11.1 step 1.7: no score or prose on the page; no engine id in any shown text, title or accessible name. */
async function checkNoScore(ctx, eng, page) {
  const words = await ctx.page.evaluate(viewWords, 'view-yogas')
  const m = SCORE_OR_PROSE.exec(words)
  ctx.check(!m, `Yogas ${page}: no score or prose (${m ? `"${words.slice(Math.max(0, m.index - 30), m.index + 30)}"` : 'none'})`)
  const two = await ctx.page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const root = panel?.querySelector('.view-yogas.yo-root')
    const out = []
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.parentElement?.closest('.yo-readings, .yo-note, .empty-well')) continue
      const t = (n.textContent ?? '').trim()
      if (/[.!?]\s+[A-Z]/.test(t)) out.push(t.slice(0, 60))
    }
    return out
  })
  ctx.check(two.length === 0, `Yogas ${page}: no text outside the notes holds two sentences (${two.slice(0, 3).join(' | ') || 'none'})`)
  const ids = new Set(['core@1'])
  for (const y of eng.yogas.yogas) {
    ids.add(y.ruleVariant)
    for (const c of [...y.conditions, ...y.cancellations.flatMap((x) => x.conditions)]) {
      ids.add(c.factKey)
      if (!/^[a-z]+$/.test(c.id)) ids.add(c.id)
    }
    for (const x of y.cancellations) ids.add(x.ruleId)
  }
  const plain = words.replace(/“[^”]*”/g, '')
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const found = [...ids].filter((id) => new RegExp(`(?<![\\p{L}\\p{N}.@-])${esc(id)}(?![\\p{L}\\p{N}])`, 'u').test(plain))
  ctx.check(found.length === 0, `Yogas ${page}: no condition id, ruleId, factKey, ruleVariant or core@1 in the text, titles or accessible names (${found.slice(0, 5).join(', ') || `${ids.size} ids checked`})`)
}
