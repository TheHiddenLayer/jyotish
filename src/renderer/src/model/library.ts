/**
 * Home · library (U7b; DESIGN §5 Home; port of prototype screens.js `libraryRow`, `homeScreen`, `renderActLanes`): the
 * DOM-free pieces, so test/ui/library.test.ts runs them in node.
 *
 * - Sidebar views (All charts, Recent, Pinned, With notes, one per tag) over the `listCharts` summaries.
 * - The search field's grammar: free words match the name, place and tags; `md:` `ad:` `lagna:` `moon:` `tag:` filter
 *   on what the engine computed for each chart (a lookup of its running periods and D1 positions, D24). Matching
 *   ignores case and diacritics (`aslesa` finds Āśleṣā).
 * - The prep brief's "Next changes" pick and the cross-chart "Coming up" list.
 * - What a chart's Viṃśottarī says at now: the running MD › AD › PD (as deep as the tree goes: `vimshottari.levels` may
 *   be 1 or 2), or why there is none (the birth time is unknown and the engine offers seed candidates instead of a tree,
 *   UT-6; now lies past the computed timeline, which stops at age `dasha.maxAgeYears`; it has not begun), whether the
 *   chain still waits for its children (only then does a line hold its place), and the facts the engine marks
 *   indeterminate for an unknown birth time (UT-7), which Home shows as absent.
 * - The Daśā activity lanes' geometry (`layoutActivity`): −90 d … +180 d, the axis ending `actTail` inside the panel,
 *   month ticks, the time bar's clustered markers, each with one label anchored to it: right of it on the markers'
 *   line, else under it on its own lane's callout line, hung from a leader; never left of it, never between two lanes.
 *   The key and the level (`Ju PD`, as the time bar writes them), else the PDs' key alone; an MD's or an AD's label
 *   is always whole (a PD in its way gives up its label first, to its tooltip; one the now line alone leaves no room
 *   crosses it at its marker, the line breaking around it). The month gridlines and the now line stop at every
 *   label's knock-out (`labelKnockout`). The gutter sized to the names, the lanes' pitch from a stretched panel's
 *   spare height (`actPitch`), the key (the levels the trees have) laid out by measured width, and for a lane with no
 *   change in the window the running period's end ("Sa MD until …", the library row's word: the next period begins on
 *   that date, which "through" would include).
 * - Home's countdowns and time left in the shared forms the Daśā view uses (`in 41 d`, `1m 10d left`): one instant,
 *   one string.
 *
 * Every instant is an engine period boundary (`startJdUt`); nothing here derives a period.
 */
import { NAKSHATRA_NAMES, VIMSHOTTARI_ORDER } from '@shared/constants'
import { formatCountdown, formatLeft, formatPercent, toNumerals, type Numerals, type WallZone } from '@shared/format'
import { PLANET_IDS, type ChartResult, type ChartSummary, type DashaKey, type DashaPeriod, type DashaSeedCandidate, type DignityKey, type DisplaySettings, type MoonPhase, type PlanetId, type YuddhaPair } from '@shared/types'
import { shownDignity, showsRetro, stateTagVaries } from '../components/planetFacts'
import { fold } from '../shell/commands'
import { snapStroke } from './chartScene'
import { dashaRuler } from './dasha'
import { indeterminateOf } from './labels'
import { nakshatraName, pointAbbr, pointName, signAbbr, signName, signNameFull, type LabelMode } from './names'
import { chainAt, changesBetween, clusterMarks, diamond, LAGNA_SEED_LINE, LAGNA_SEED_TITLE, LVL_RANK, MK_SIZE, r1, STACK_DX, touchingMarks, type Cluster, type DashaChange, type Lvl, type Measure } from '../shell/timeline'

// ---------------------------------------------------------------------------------------------------
// Summaries
// ---------------------------------------------------------------------------------------------------

export interface WallTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

/** The summary's wall time as entered (`YYYY-MM-DD HH:MM:SS`, astronomical year), or null when it is not that shape. */
export function parseWallTime(s: string): WallTime | null {
  const m = /^(-?\d{1,6})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(s.trim())
  if (!m) return null
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), hour: Number(m[4]), minute: Number(m[5]), second: Number(m[6] ?? 0) }
}

/** `Chennai, Tamil Nadu`: the place and its admin area when the name does not already carry it (no country code). */
export function placeLine(p: { name: string; admin1?: string | null }): string {
  const own = p.name.split(/,\s*/)
  return p.admin1 && !own.includes(p.admin1) ? `${p.name}, ${p.admin1}` : p.name
}

/** A chart's name in a lane gutter: the sample's "(sample)" suffix goes (the prototype's `Delhi 2000`). */
export function laneName(name: string): string {
  return name.replace(/\s*\(sample\)$/i, '')
}

// ---------------------------------------------------------------------------------------------------
// Sidebar views
// ---------------------------------------------------------------------------------------------------

export type LibView = { kind: 'all' } | { kind: 'recent' } | { kind: 'pinned' } | { kind: 'notes' } | { kind: 'tag'; tag: string }

/** Recent: saved or edited in the last 30 days. */
export const RECENT_DAYS = 30
const DAY_MS = 86_400_000

export function isRecent(s: Pick<ChartSummary, 'modifiedAtIso'>, nowMs: number): boolean {
  const t = Date.parse(s.modifiedAtIso)
  return Number.isFinite(t) && nowMs - t <= RECENT_DAYS * DAY_MS
}

/** By name (numeric runs compared as numbers, case and accents ignored), then by id so the order is total. */
export function byName(a: Pick<ChartSummary, 'name' | 'id'>, b: Pick<ChartSummary, 'name' | 'id'>): number {
  return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

/** Newest first (ISO strings sort as instants), then by name. */
function byModified(a: ChartSummary, b: ChartSummary): number {
  return a.modifiedAtIso < b.modifiedAtIso ? 1 : a.modifiedAtIso > b.modifiedAtIso ? -1 : byName(a, b)
}

/** With notes: the chart's notes hold more than white space (the vault's `hasNotes`, E1 item 6). */
const hasNotes = (s: Pick<ChartSummary, 'hasNotes'>): boolean => s.hasNotes === true

/** The summaries a sidebar view lists, in its order: Recent newest first, every other view by name. */
export function viewItems(list: readonly ChartSummary[], view: LibView, pins: ReadonlySet<string>, nowMs: number): ChartSummary[] {
  switch (view.kind) {
    case 'all':
      return [...list].sort(byName)
    case 'recent':
      return list.filter((s) => isRecent(s, nowMs)).sort(byModified)
    case 'pinned':
      return list.filter((s) => pins.has(s.id)).sort(byName)
    case 'notes':
      return list.filter(hasNotes).sort(byName)
    case 'tag':
      return list.filter((s) => (s.tags ?? []).includes(view.tag)).sort(byName)
  }
}

export function viewCounts(list: readonly ChartSummary[], pins: ReadonlySet<string>, nowMs: number): { all: number; recent: number; pinned: number; notes: number } {
  return { all: list.length, recent: list.filter((s) => isRecent(s, nowMs)).length, pinned: list.filter((s) => pins.has(s.id)).length, notes: list.filter(hasNotes).length }
}

/** Every tag in the library with its chart count, by name. Empty when no chart has a tag (the Tags group is absent). */
export function tagCounts(list: readonly ChartSummary[]): { tag: string; n: number }[] {
  const m = new Map<string, number>()
  for (const s of list) for (const t of new Set(s.tags ?? [])) m.set(t, (m.get(t) ?? 0) + 1)
  return [...m].map(([tag, n]) => ({ tag, n })).sort((a, b) => a.tag.localeCompare(b.tag, undefined, { sensitivity: 'base' }))
}

export function sameView(a: LibView, b: LibView): boolean {
  return a.kind === b.kind && (a.kind !== 'tag' || (b.kind === 'tag' && a.tag === b.tag))
}

/** A view that no longer exists (its tag is gone) falls back to All charts. */
export function liveView(view: LibView, list: readonly ChartSummary[]): LibView {
  return view.kind === 'tag' && !list.some((s) => (s.tags ?? []).includes(view.tag)) ? { kind: 'all' } : view
}

// ---------------------------------------------------------------------------------------------------
// Search and filter
// ---------------------------------------------------------------------------------------------------

export const FILTER_KEYS = ['md', 'ad', 'lagna', 'moon', 'tag'] as const
export type FilterKey = (typeof FILTER_KEYS)[number]

export interface LibQuery {
  /** Free words, folded: each must occur in the name, the place or a tag. */
  words: string[]
  /** `key:value` tokens, value folded: each must match. */
  filters: { key: FilterKey; value: string }[]
}

const isFilterKey = (k: string): k is FilterKey => (FILTER_KEYS as readonly string[]).includes(k)

/** Whitespace-separated tokens; `md:ve` is a filter when its key is known and its value is not empty, else a word. */
export function parseQuery(q: string): LibQuery {
  const out: LibQuery = { words: [], filters: [] }
  for (const tok of q.trim().split(/\s+/)) {
    if (!tok) continue
    const i = tok.indexOf(':')
    const key = i > 0 ? tok.slice(0, i).toLowerCase() : ''
    const value = fold(tok.slice(i + 1))
    if (i > 0 && isFilterKey(key)) {
      if (value) out.filters.push({ key, value })
      continue
    }
    out.words.push(fold(tok))
  }
  return out
}

export function queryIsEmpty(q: LibQuery): boolean {
  return q.words.length === 0 && q.filters.length === 0
}

/**
 * What a computed chart answers to (D24: names of the engine's own results). Each list holds a key's accepted forms,
 * the short key first (`Ve`, `Venus`, `Śukra`); `place` adds the gazetteer's admin area to the summary's place name.
 */
export interface SearchFacts {
  md: readonly string[]
  ad: readonly string[]
  lagna: readonly string[]
  moon: readonly string[]
  place: string
}

const anyForm = (forms: readonly string[], value: string): boolean => forms.some((f) => fold(f).startsWith(value))

/**
 * Whether a summary passes the query; a chart not computed yet (`facts` null) passes only a query without engine filters.
 * Its words search the summary's place with its admin area (`ChartSummary.admin1`), so `tamil` finds a Chennai chart
 * before it computes, as the row already reads `Chennai, Tamil Nadu` then.
 */
export function matchesQuery(s: Pick<ChartSummary, 'name' | 'placeName' | 'admin1' | 'tags'>, facts: SearchFacts | null, q: LibQuery): boolean {
  const tags = s.tags ?? []
  if (q.words.length) {
    const hay = fold([s.name, s.placeName, s.admin1 ?? '', facts?.place ?? '', ...tags].join(' '))
    if (!q.words.every((w) => hay.includes(w))) return false
  }
  for (const f of q.filters) {
    if (f.key === 'tag') {
      if (!anyForm(tags, f.value)) return false
      continue
    }
    if (!facts || !anyForm(facts[f.key], f.value)) return false
  }
  return true
}

/** The filter chips the empty field offers for a chart: its running MD and its lagna (`md:ve`, `lagna:cn`). */
export function facetsFor(facts: SearchFacts | null): string[] {
  if (!facts) return []
  const md = facts.md[0]
  const lg = facts.lagna[0]
  return [md ? `md:${md.toLowerCase()}` : null, lg ? `lagna:${lg.toLowerCase()}` : null].filter((x): x is string => x !== null)
}

/**
 * Every name a graha is shown under, so a filter finds what the screen shows in any label setting: its key (`Ve`), the
 * English, IAST and Devanagari names (`Venus`, `Śukra`, `शुक्र`) and the Devanagari abbreviation (`शु`).
 */
export function planetForms(k: DashaKey, labels: DisplaySettings['labels']): string[] {
  const r = dashaRuler('vimshottari', k)
  if (r.kind !== 'planet') return [String(k)]
  return [r.id, pointName(r.id, 'en'), pointName(r.id, 'iast'), pointName(r.id, 'hi'), pointAbbr(r.id, { labels: { ...labels, script: 'hi' } })]
}

/** Every name a sign is shown under: `Cn`, `Cancer`, `Karka`, `Karkaṭa`, `कर्क` and its Devanagari key. */
export function signForms(sign0: number): string[] {
  return [signAbbr(sign0, 'en'), signName(sign0, 'en'), signName(sign0, 'iast'), signNameFull(sign0, 'iast'), signName(sign0, 'hi'), signAbbr(sign0, 'hi')]
}

/**
 * Every style a nakṣatra name is shown in: IAST, simple, Devanagari, and the short forms of both scripts (`UBha`); and
 * the common ASCII spelling a user types (`Uttara Bhadrapada`, `Shravana`, `Ashwini`: display §2.3's simple column), as
 * written and run together (a filter value is one word: `moon:purvaashadha`). The simple style now writes the IAST
 * name, whose folded form (`sravana`, `asvini`) the ASCII spellings do not start with.
 */
export function nakshatraForms(i: number, labels: DisplaySettings['labels']): string[] {
  const as = (nameStyle: DisplaySettings['nakshatra']['nameStyle'], script: DisplaySettings['labels']['script'] = labels.script): string =>
    nakshatraName(i, { nakshatra: { nameStyle }, labels: { ...labels, script } })
  const ascii = NAKSHATRA_NAMES[i]?.simple
  const typed = ascii ? [ascii, ascii.replace(/\s+/g, '')] : []
  // Each form once: the simple style writes the IAST name itself (Sanskrit proper names stay IAST in English mode).
  return [as('iast'), as('simple'), as('devanagari'), as('short', 'en'), as('short', 'hi'), ...typed].filter((x, k, all) => all.indexOf(x) === k)
}

// ---------------------------------------------------------------------------------------------------
// What the engine says at now, and what it cannot say for an unknown birth time
// ---------------------------------------------------------------------------------------------------

/**
 * Whether the engine lists `key` among the facts that are not the same at every instant of an unknown birth date
 * (`ChartResult.indeterminate`, unknown-time UT-7: `lagna`, `dashas.vimshottari`, `bodies.Mo.pada`, `panchanga.tithi`,
 * `karakas`, …). Such a fact is the noon (or sunrise) anchor's value, not the native's: Home shows it as absent.
 */
export function isIndeterminate(chart: Pick<ChartResult, 'indeterminate'>, key: string): boolean {
  return chart.indeterminate?.includes(key) ?? false
}

/**
 * The chart's Viṃśottarī at `now`:
 * - `running`: the MD › AD › PD lookup (start ≤ now < end at each level; the PD once its AD's children have come).
 *   `depth` is how many of those three levels the tree has at all (`maxLevels`, the `vimshottari.levels` setting, 1 … 6):
 *   with 1 there is never an AD, with 2 never a PD, so a shorter chain is complete, not waiting (`chainPending`);
 * - `unknownTime`: the engine chose no tree (UT-6, `dashas.vimshottari` indeterminate) and offers one seed candidate
 *   per Moon nakṣatra of the birth date (`unknownTime.dashaCandidates`, Viṃśottarī only; none when the seed is the
 *   Lagna);
 * - `pastTimeline`: now lies after the last computed period's end. The engine computes the periods until age
 *   `dasha.maxAgeYears` (dashas §1.5; Settings › Daśā systems › Generate up to age, 1 … 250, default 120) and stops after
 *   the MD that reaches it, so `jd` is that MD's end, past the age itself (with the default 120 the nine lords counted
 *   from the birth balance usually end before age 120, and the last MD is the first lord's second turn): what ended is the computed timeline,
 *   not "a 120-year cycle". `toAge` is the setting the chart was computed with;
 * - `notBegun`: now lies before the birth (a chart cast for a moment still to come), with that instant;
 * - `none`: the engine gave no periods.
 */
export type VimState =
  | { kind: 'running'; chain: DashaPeriod[]; depth: number }
  | { kind: 'unknownTime'; candidates: DashaSeedCandidate[] }
  | { kind: 'pastTimeline'; jd: number; toAge: number }
  | { kind: 'notBegun'; jd: number }
  | { kind: 'none' }

export function vimshottariState(
  chart: Pick<ChartResult, 'dashas' | 'indeterminate' | 'unknownTime' | 'settings'>,
  now: number,
  childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined,
): VimState {
  if (isIndeterminate(chart, 'dashas.vimshottari')) return { kind: 'unknownTime', candidates: (chart.unknownTime?.dashaCandidates ?? []).filter((c) => c.system === 'vimshottari') }
  const tree = chart.dashas.vimshottari
  const last = tree.periods[tree.periods.length - 1]
  if (!last) return { kind: 'none' }
  // Before the birth the tree's first MD runs only as the balance's arithmetic (`beforeBirth`): nothing is running yet.
  if (now < tree.jdBirthUt) return { kind: 'notBegun', jd: tree.jdBirthUt }
  if (now >= last.endJdUt) return { kind: 'pastTimeline', jd: last.endJdUt, toAge: chart.settings.dasha.dasha.maxAgeYears }
  const chain = chainAt(tree.periods, now, childrenOf)
  return chain.length ? { kind: 'running', chain, depth: Math.max(1, Math.min(3, tree.maxLevels)) } : { kind: 'none' }
}

/**
 * Whether the running chain still waits for a level the tree has (its deepest period's children have not come from
 * `expandDasha`): only then may a line hold its place. A level the tree does not have (`depth`), or children that came
 * and hold no period at now, are absent, and are shown as absent.
 */
export function chainPending(v: VimState, childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined): boolean {
  if (v.kind !== 'running') return false
  const deepest = v.chain[v.chain.length - 1]
  return v.chain.length < v.depth && deepest !== undefined && childrenOf(deepest) === undefined
}

/** What an unknown birth time leaves of the daśā: the time bar's first line (TimeBar `UnknownChain`), word for word. */
export const DASHA_DEPENDS = 'Daśā depends on the birth time'

/**
 * The library row's Daśā now cell for an unknown birth time (`vimshottariState` `unknownTime`), in the time bar's words
 * so one state reads alike on both (QA U7b f2: the row wrote `1 Viṃśottarī seed` over `depends on the birth time`,
 * read as one sentence that contradicted the brief under it, whose seed "is the same all day"; with two seeds it read
 * `2 Viṃśottarī seeds depends on …`). `head` is what the birth time decides, `DASHA_DEPENDS`; `sub` what the engine
 * offers: the seeds (the Daśā view's word, `1 Viṃśottarī seed`, `2 Viṃśottarī seeds`), or why there are none (a
 * Viṃśottarī seeded from the Lagna: the time bar's own line and title, `LAGNA_SEED_LINE` / `LAGNA_SEED_TITLE`, one
 * source for both, the term capitalised in prose, cohesion #23). `title` says what varies: with one seed only the
 * balance of its first MD (the running periods follow from it), with several which seed it is. `n` is the candidates'
 * count, `num` the display's numerals.
 */
export function unknownTimeDashaNote(n: number, lagnaSeed: boolean, num: (s: string) => string): { head: string; sub: string; title: string | undefined } {
  if (n === 0)
    return lagnaSeed
      ? { head: DASHA_DEPENDS, sub: LAGNA_SEED_LINE, title: LAGNA_SEED_TITLE }
      : { head: DASHA_DEPENDS, sub: 'Birth time unknown', title: undefined }
  return {
    head: DASHA_DEPENDS,
    sub: `${num(String(n))} Viṃśottarī ${n === 1 ? 'seed' : 'seeds'}`,
    title:
      n === 1
        ? 'Birth time unknown: the Moon gives one Viṃśottarī seed all day, but how much of its first mahādaśā is left at birth depends on the time'
        : `Birth time unknown: ${num(String(n))} Viṃśottarī seeds over the birth date, one per nakṣatra the Moon passes through`,
  }
}

/**
 * The Moon as far as the engine knows it: its nakṣatra (one, or the alternatives over an unknown birth date in time
 * order, UT-5), its pāda (null when indeterminate, which it always is for an unknown time), and its sign (likewise).
 */
export interface MoonFacts {
  nakshatras: number[]
  pada: number | null
  signs: number[]
}

const distinct = (xs: readonly number[]): number[] => xs.filter((x, i) => xs.indexOf(x) === i)

/**
 * The Moon's phase for the library row's porthole, or null when the engine marks it indeterminate (`bodies.Mo.phase`:
 * over an unknown birth date the Moon passes Pūrṇimā or Amāvāsyā, so the waxing or waning disc would be the noon
 * anchor's, UT-7).
 */
export function moonPhaseOf(chart: Pick<ChartResult, 'bodies' | 'indeterminate'>): MoonPhase | null {
  return isIndeterminate(chart, 'bodies.Mo.phase') ? null : (chart.bodies.Mo.phase ?? null)
}

export function moonFacts(chart: Pick<ChartResult, 'bodies' | 'indeterminate' | 'unknownTime'>): MoonFacts {
  const mo = chart.bodies.Mo
  const alt = chart.unknownTime
  return {
    nakshatras: isIndeterminate(chart, 'bodies.Mo.nakshatra') && alt ? distinct(alt.moonNakshatras.map((a) => a.value)) : [mo.nakshatra.index],
    pada: isIndeterminate(chart, 'bodies.Mo.pada') ? null : mo.nakshatra.pada,
    signs: isIndeterminate(chart, 'bodies.Mo.sign') && alt ? distinct(alt.moonSigns.map((a) => a.value)) : [mo.sign],
  }
}

/**
 * The Sun's signs as the prep brief's caption states them (W8: a fact that varies over the birth day is marked, one
 * that cannot is never). Its one sign, unless the engine marks it indeterminate (`bodies.Su.sign`: a saṃkrānti falls on
 * an unknown birth date, UT-7); then the signs at the two ends of the birth date's window in time order, from the
 * engine's arc (`unknownTime.arcs.Su`, UT-8: its longitude at U0 and at U1; the Sun never stations, so it passes from
 * the one to the other), each the sign its longitude is written in (truncated, as every angle is). Empty when the
 * engine marks the sign but the arc does not show two (the caption then says the sign varies, in words).
 */
export function sunSigns(chart: Pick<ChartResult, 'bodies' | 'indeterminate' | 'unknownTime'>): number[] {
  if (!isIndeterminate(chart, 'bodies.Su.sign')) return [chart.bodies.Su.sign]
  const arc = chart.unknownTime?.arcs.Su
  if (!arc) return []
  const signOf = (lon: number): number => Math.floor((((lon % 360) + 360) % 360) / 30)
  const xs = distinct([signOf(arc.startLon), signOf(arc.endLon)])
  return xs.length > 1 ? xs : []
}

/**
 * The title of the Sun's signs over an unknown birth date, in the words of the Moon's (shell/identity
 * `moonOverDayTitle`): `Sun in Mīna or Meṣa over the birth date (birth time unknown)`.
 */
export function sunOverDayTitle(names: readonly string[]): string {
  return `Sun in ${names.join(' or ')} over the birth date (birth time unknown)`
}

/** The title of the word `varies` where the engine marks the Sun's sign but names no two (`sunSigns` empty). */
export const SUN_SIGN_VARIES_TITLE = 'The birth time is unknown: the Sun changes sign over the birth date.'

/**
 * The Moon's quarter in the Home's titles (the library row's Moon line, the prep brief's Nakṣatra), after the
 * nakṣatra's name: `, pāda 4`, or `, pāda varies (birth time unknown)` when the engine marks it indeterminate (the
 * pāda changes over the birth date). `pāda varies` is the one name of that state, as the chart header, Home's row and
 * the palette write it (shell/identity.ts); the title adds only why. The word is `pāda` (पाद), as the Pañcāṅga, the
 * Grahas table (`Nakṣatra · pāda`) and the inspector write it; the ārūḍha pada is another word. One clause for both
 * titles, so the two never spell the term apart. The figure in the display's numerals (`, pāda ४`), as the cell beside
 * it writes it.
 */
export function padaClause(pada: number | null, numerals: Numerals): string {
  return pada !== null ? `, pāda ${toNumerals(String(pada), numerals)}` : ', pāda varies (birth time unknown)'
}

/** The pañcāṅga limbs the prep brief lists that an unknown birth time can decide (the Nakṣatra has its own forms). */
export type BriefLimb = 'vāra' | 'tithi' | 'yoga' | 'karaṇa'

/**
 * What the prep brief writes for a pañcāṅga limb the engine flags (`panchanga.<limb>`, an unknown birth time): the words
 * the intake preview writes for its flagged Tithi, `varies over the day`, under the shared varies mark (W16: the
 * dotted rule and the unknown-time title, never a plain grey phrase), and that title, in the preview's words. One fact,
 * one wording and one treatment on Home, the intake preview and the Overview (QA U7b r1q1: the brief wrote a plain grey
 * `depends on the birth time`, the Daśā's wording, beside the dotted Nakṣatra in the same card).
 */
export const LIMB_VARIES_TEXT = 'varies over the day'

export function limbOverDayTitle(limb: BriefLimb): string {
  return `The birth time is unknown: the ${limb} changes over the birth date.`
}

/** The dignities the prep brief's States row names (the prototype's `strong`): the rest are relations, not states. */
export const BRIEF_STATE_DIGNITIES: readonly DignityKey[] = ['exalted', 'moolatrikona', 'own', 'debilitated']

/** What the prep brief's States row states, each a fact that holds at every instant of the birth date. */
export interface BriefStates {
  /** Combust (C), by the engine's `dignity.combustion`. */
  combust: PlanetId[]
  /** Retrograde (R), as the planet table shows it (`showsRetro`). */
  retro: PlanetId[]
  /** The graha yuddha pairs (`dignity.yuddha`, E7a's one detector). */
  yuddha: YuddhaPair[]
  /** The strong dignities (`BRIEF_STATE_DIGNITIES`), as the Grahas table's Dignity cell shows them (`shownDignity`). */
  strong: { p: PlanetId; k: DignityKey }[]
  /** The ātmakāraka. */
  ak: PlanetId | undefined
  /** Whether the unknown birth time decides a state the row leaves out (`others depend on the birth time`). */
  partial: boolean
}

/**
 * The prep brief's States row (U7 §3). On an unknown birth time each state is decided by the engine's own key for the
 * fact it states (W14, W8; unknown-time UT-7.2), the keys the chart and the Grahas table read (model/labels
 * `indeterminateOf`, planetFacts `stateTagVaries`), so the three surfaces agree:
 * - C by `dignity.combustion.<P>`; R by `bodies.<P>.motion`; a yuddha pair by both members' `dignity.yuddha.<P>`;
 * - a strong dignity by the graha's D1 dignity (`vargas.D1.<P>.dignity`, or its sign: `Indeterminate.d1Dignity`);
 * - the ātmakāraka by `karakas`.
 * Never the whole `dignity` record, which the engine raises whenever any graha changes sign over the day: on London
 * 20 Apr 1975 the Moon's Cancer → Leo raised it and the row dropped the Sun's exaltation in Aries, Jupiter's and Venus's
 * own signs and Mercury's combustion, all of which hold all day, and said they "depend on the birth time" (QA U7b
 * r1q1). A state whose key is flagged is left out (it may be gone at another birth time) and `partial` says the row
 * leaves something out: some C, R, Yd or D1-dignity key, or `karakas`, is flagged. Every list is empty and `partial`
 * false where nothing holds; on a known birth time no key is ever flagged.
 */
export function briefStates(chart: ChartResult, display: Pick<DisplaySettings, 'markers'>): BriefStates {
  const open = indeterminateOf(chart)
  const yd = (p: PlanetId): boolean => stateTagVaries(chart, p, 'Yd')
  const combust = PLANET_IDS.filter((p) => chart.dignity.combustion[p]?.combust === true && !open.combust(p))
  const retro = PLANET_IDS.filter((p) => !open.motion(p) && showsRetro(chart, p, display))
  const yuddha = chart.dignity.yuddha.filter((y) => !yd(y.a) && !yd(y.b))
  const strong = PLANET_IDS.flatMap((p) => {
    const k = open.d1Dignity(p) ? null : shownDignity(chart, p, display)
    return k !== null && BRIEF_STATE_DIGNITIES.includes(k) ? [{ p, k }] : []
  })
  const ak = isIndeterminate(chart, 'karakas') ? undefined : PLANET_IDS.find((p) => chart.karakas.byPlanet[p] === 'AK')
  const partial = chart.input.timeKnown === false && (isIndeterminate(chart, 'karakas') || PLANET_IDS.some((p) => open.combust(p) || open.motion(p) || open.d1Dignity(p) || yd(p)))
  return { combust, retro, yuddha, strong, ak, partial }
}

// ---------------------------------------------------------------------------------------------------
// Prep brief and Coming up
// ---------------------------------------------------------------------------------------------------

/** "Next changes": the very next change (any level), then the next MD or AD changes; two rows. */
export function briefChanges(after: readonly DashaChange[]): DashaChange[] {
  return after.filter((e, i) => i === 0 || e.lvl !== 'PD').slice(0, 2)
}

/**
 * The prep brief's "Next changes", looked for over the rest of the computed timeline (with MDs alone, as
 * `vimshottari.levels` 1 gives, the second change can be 36 years away), and `end`, the timeline's last instant, when
 * fewer than two changes come before it: the brief says there that no period is computed after it, never an empty row.
 */
export function briefNext(mds: readonly DashaPeriod[], now: number, childrenOf: (p: DashaPeriod) => readonly DashaPeriod[] | undefined): { changes: DashaChange[]; end: number | null } {
  const last = mds[mds.length - 1]
  if (!last) return { changes: [], end: null }
  const changes = briefChanges(changesBetween(mds, now, last.endJdUt, childrenOf))
  return { changes, end: changes.length < 2 ? last.endJdUt : null }
}

/** The key a change shows: the lord of the level that changes (`Sa` for `PD Ve › Me › Sa`). */
export function changeKey(e: Pick<DashaChange, 'lvl' | 'path'>): DashaKey | undefined {
  return e.path[LVL_RANK[e.lvl]]
}

/**
 * A progress meter's value (`aria-valuenow`, 0 … 100): the elapsed share cut as display §9.6.4 cuts it
 * (`formatPercent`, truncated), the number the Daśā view writes for the same instant (`33% elapsed`). Rounding made
 * Home's meters say 34 there (cohesion review, U7b).
 */
export function elapsedPercent(f: number): number {
  return Number.parseInt(formatPercent(Math.min(1, Math.max(0, f))), 10)
}

/**
 * The time a running period has left, as the Daśā view's period inspector says it (its Remaining, display §9.6.3
 * `formatLeft`: the calendar difference between today's date and the end's in the daśā zone, `6y 4m 14d`, `1m 10d`,
 * `9d`; under 24 h of elapsed time the clock form, `5h 03m`, across midnight too: SCOPE ruling 12), with `left` after
 * it. Null once the period has ended.
 * Home writes no duration of its own (cohesion review, U7b: Home's `6 y 4 mo 14 d` against the Daśā view's
 * `1m 10d` for the same instant); the exact countdown goes in the title (`formatCountdown`).
 */
export function timeLeft(nowJd: number, endJd: number, zone: WallZone, numerals: Numerals = 'latin'): string | null {
  const left = formatLeft(nowJd, endJd, zone, numerals)
  return left === null ? null : `${left} left`
}

/**
 * A change's countdown on Home (the brief's next changes and its "Periods computed to" footer, Coming up): the shared
 * `formatCountdown` with `yearsMonths`, the call the Daśā view's Status column, period inspector and Next changes make
 * (DESIGN §2.2 "Countdowns", display §9.6.3): civil days in the daśā zone, `in 41 d`, from one calendar year on
 * `in 1y 3m`, under 24 h of elapsed time the clock form (`in 2h 36m`, across midnight too: SCOPE ruling 12), `3 d ago`
 * once passed; `exact` for the title. So the same
 * instant reads the same on both screens (cohesion review, U7b: the Ju PD of 2027-01-18 read `in 1 mo 10 d` on Home
 * and `in 41d` in the Daśā view).
 */
export function changeCountdown(nowJd: number, jd: number, zone: WallZone, numerals: Numerals = 'latin'): { text: string; exact: string } {
  return formatCountdown(nowJd, jd, zone, { yearsMonths: true, numerals })
}

/**
 * The word after the lagna's sign in a library row, in the label mode's script: `लग्न` in Devanagari, as the chart
 * header writes it (`मीन लग्न`; never the Latin word after a Devanagari name: cohesion review, U7b, `मीन lagna` on Home);
 * else `Lagna`, the term with its capital as every other surface writes it in prose (cohesion #23: the chart header's
 * `Lagna Karka`, the chart tab's title `Karka Lagna`, the brief's caption `Lagna Pi 8°38′`). The row wrote `Karka lagna`,
 * the app's one lower-case Latin `lagna` (QA U7b f2). The brief's caption writes it too (PrepBrief `LagnaWord`:
 * `लग्न मी 8°38′` in Devanagari; it wrote the Latin `Lagna मी 8°38′` under the row's `मीन लग्न`, Wave 2A close).
 */
export function lagnaWord(mode: LabelMode): string {
  return mode === 'hi' ? 'लग्न' : 'Lagna'
}

/** "Coming up": the first `n` changes across every chart, by instant (a chart's own order is kept on a tie). */
export function comingUp<T extends { jd: number }>(perChart: readonly (readonly T[])[], n: number): T[] {
  return perChart
    .flatMap((list, c) => list.map((e, i) => ({ e, c, i })))
    .sort((a, b) => a.e.jd - b.e.jd || a.c - b.c || a.i - b.i)
    .slice(0, n)
    .map((x) => x.e)
}

/**
 * Coming up's head note: the window and whose changes, or, when the list shows fewer changes than the window holds,
 * how many of them it shows (`next 180 days · 3 of 7 shown`), so a short list is never read as the whole; the title
 * says it in full. Its figures in the display's numerals (`next १८० days`), as every other figure on Home.
 */
export function comingUpNote(shown: number, total: number, allCharts: boolean, numerals: Numerals): { text: string; title: string } {
  const whose = allCharts ? 'all charts' : 'the charts in view'
  const n = (s: string): string => toNumerals(s, numerals)
  if (shown >= total) return { text: n(`next ${ACT.ahead} days · ${whose}`), title: n(`Daśā changes in the next ${ACT.ahead} days across ${whose}`) }
  return {
    text: n(`next ${ACT.ahead} days · ${shown} of ${total} shown`),
    title: n(`The ${shown} soonest of the ${total} daśā changes in the next ${ACT.ahead} days across ${whose}; filter the library to narrow them`),
  }
}

/**
 * The Daśā activity panel's head notes, in the display's numerals: its window (`90 days back · 180 ahead`, from the
 * window the lanes draw, `ACT.back` and `ACT.ahead`), and, when the column's budget leaves charts without a lane, how
 * many (`2 more charts not shown`).
 */
export function lanesWindowNote(numerals: Numerals): string {
  return toNumerals(`${ACT.back} days back · ${ACT.ahead} ahead`, numerals)
}
export function moreLanesNote(n: number, numerals: Numerals): string {
  return toNumerals(`${n} more ${n === 1 ? 'chart' : 'charts'} not shown`, numerals)
}

/**
 * The charts given a lane when the budget allows `cap` of them: those whose next change comes soonest (one with no
 * change ahead in the window after every one with a change; the list's order on a tie), so the change Coming up names
 * first has its lane, and the selected chart always (in place of the last of the others). Drawn in the list's order, so
 * the lanes read down as the table does.
 */
export function pickLanes<T extends { id: string; changes: readonly { jd: number }[] }>(all: readonly T[], cap: number, selId: string | null, now: number): T[] {
  if (all.length <= cap) return [...all]
  const next = (l: T): number => l.changes.find((e) => e.jd > now)?.jd ?? Infinity
  const ranked = all.map((l, i) => ({ l, i, t: next(l) })).sort((p, q) => p.t - q.t || p.i - q.i)
  const head = ranked.slice(0, Math.max(0, cap))
  const own = ranked.find((r) => r.l.id === selId)
  const chosen = own && head.length && !head.includes(own) ? [...head.slice(0, -1), own] : head
  return chosen.sort((p, q) => p.i - q.i).map((r) => r.l)
}

/**
 * The edges the prep brief draws its D1 picture at, smallest first (U2.md §6 "What a grown picture needs"): the XS tile
 * floor 202 (ChartView REF_TILE), then XS edges 2 px apart up to its last, 215, then size class S edges, where a crowded
 * cell takes S's R, C and arrows as well. A chart that is not whole at the floor (ChartView `onFit`: a "+n" chip, a
 * protected token without room, crowded type) is drawn at the first rung where it is; the brief is a picture with no grid
 * to double in. Measured on Inter's real advances over 840 seeded births (two seeds), three styles, DPR 1 and 2, sign
 * labels off and on: 0.3 to 1.3 % of D1s per style are not whole at 202; of those, every one that is whole somewhere in
 * XS is first whole at 203 … 212 and whole at 215 (one, South at DPR 1, not at 211 between), and often not at 216 … 251
 * (S's extra marks); the rest are first whole in S at 223, 236 or 257 and at every edge above. So the S rungs start at
 * 228, and every chart seen is whole by 260; 288 and 323 (the last S edge) are a margin, so the brief stays a small
 * picture (test/ui/briefFit.test.ts). Each
 * rung is one synchronous re-render (ChartView answers before paint), twelve at most: far under React's nested-update
 * limit.
 */
export const BRIEF_EDGES: readonly number[] = [202, 204, 206, 208, 210, 212, 215, 228, 244, 260, 288, 323]

/** The rung the brief draws at after ChartView's `onFit` answer at rung `i`: the next where the chart is not whole, at most the last. */
export function nextBriefRung(i: number, fits: boolean): number {
  return fits ? i : Math.min(i + 1, BRIEF_EDGES.length - 1)
}

/**
 * The edge the brief settles at for a chart whole at the edges `whole` says (PrepBrief `useBriefEdge` steps the same
 * way, rung by rung on ChartView's answers): the first rung where it is whole, else the last.
 */
export function briefEdge(whole: (edge: number) => boolean): number {
  let i = 0
  while (i < BRIEF_EDGES.length - 1 && !whole(BRIEF_EDGES[i]!)) i = nextBriefRung(i, false)
  return BRIEF_EDGES[i]!
}

/** The prep brief's one height (DESIGN §5 Home): its picture column at the floor, 12 + 204 + 6 + 32 + 10. */
export const BRIEF_H = 264
/** The picture's box at the floor: the 202 edge and ChartView's 1 px pad each side. */
export const BRIEF_BOX = 204
/** The caption's two lines (library.css `.bcap`, 16 px each), kept in every state. */
export const BRIEF_CAPTION_H = 32
/** The picture column's insets at the floor (above the picture, between it and the caption, under the caption) … */
export const BRIEF_INSETS = { top: 12, gap: 6, bottom: 10 } as const
/** … and at their least: the frame 8 px under the brief's edge, the caption's capitals about 8 px under the frame. */
export const BRIEF_INSETS_MIN = { top: 7, gap: 3, bottom: 5 } as const

/**
 * The picture column for a picture whose box is `box` px (the drawn edge and ChartView's 1 px pad each side): the brief
 * is ONE height, `BRIEF_H`, whatever its picture, so nothing under it moves with the selection. A picture larger than
 * the floor's takes its room from the column's insets (12 above, 6 to the caption, 10 below, down to 7, 3 and 5: 13 px,
 * a box of 217, every XS rung of `BRIEF_EDGES` to 215), the gap giving 3 of each 13 and the top and the bottom the rest
 * in turn (the top first), whole pixels; only a picture the insets cannot hold (one drawn in size class S, from 228: of
 * the 2 904 cases of test/ui/briefFit.test.ts, 14 are grown and 2 of them, one North chart at DPR 1 with sign labels off
 * and on, drawn at 244, are taller: 293 px) makes the brief taller, by what is left over. The column grows as wide as
 * the box (library.css: box + 24); that moves nothing outside the brief.
 */
export function briefColumn(box: number): { top: number; gap: number; bottom: number; height: number } {
  const room = BRIEF_INSETS.top + BRIEF_INSETS.gap + BRIEF_INSETS.bottom - (BRIEF_INSETS_MIN.top + BRIEF_INSETS_MIN.gap + BRIEF_INSETS_MIN.bottom)
  const take = Math.max(0, Math.min(room, Math.round(box) - BRIEF_BOX))
  const gapTake = Math.floor((take * (BRIEF_INSETS.gap - BRIEF_INSETS_MIN.gap)) / room)
  const rest = take - gapTake
  const top = BRIEF_INSETS.top - Math.ceil(rest / 2)
  const gap = BRIEF_INSETS.gap - gapTake
  const bottom = BRIEF_INSETS.bottom - Math.floor(rest / 2)
  return { top, gap, bottom, height: top + Math.round(box) + gap + BRIEF_CAPTION_H + bottom }
}

/**
 * The empty frame of a D1 in a chart style, drawn where ChartView draws its own (DESIGN §5 Home, the brief's picture
 * with no picture): the frame's centre lines on the cells' square `pad … pad + s`, snapped to the device grid as
 * chartScene snaps them (`snapStroke`, a 1 px stroke), the diagonals between the square's corners and midpoints, South's
 * and East's inner rules on the snapped quarters and thirds. So an empty frame and a drawn one cover the same device
 * pixels, and stepping from a drawn brief to an empty one moves nothing.
 */
export function emptyFramePath(style: 'north' | 'south' | 'east', s: number, pad: number, dpr: number): string {
  const fr = snapStroke(pad, 1, dpr)
  const fe = snapStroke(pad + s, 1, dpr)
  const e = pad + s
  const q = (f: number): number => pad + f * s
  const box = `M${fr} ${fr}H${fe}V${fe}H${fr}Z`
  if (style === 'north') return `${box}M${q(0)} ${q(0)}L${q(1)} ${q(1)}M${q(1)} ${q(0)}L${q(0)} ${q(1)}M${q(0.5)} ${q(0)}L${q(1)} ${q(0.5)}L${q(0.5)} ${q(1)}L${q(0)} ${q(0.5)}Z`
  if (style === 'south') {
    const X = (k: number): number => snapStroke(pad + (k * s) / 4, 1, dpr)
    return `${box}M${pad} ${X(1)}H${e}M${pad} ${X(3)}H${e}M${pad} ${X(2)}H${X(1)}M${X(3)} ${X(2)}H${e}M${X(1)} ${pad}V${e}M${X(3)} ${pad}V${e}M${X(2)} ${pad}V${X(1)}M${X(2)} ${X(3)}V${e}`
  }
  const g = (k: number): number => snapStroke(pad + (k * s) / 3, 1, dpr)
  return `${box}M${g(1)} ${pad}V${e}M${g(2)} ${pad}V${e}M${pad} ${g(1)}H${e}M${pad} ${g(2)}H${e}M${q(0)} ${q(0)}L${q(1 / 3)} ${q(1 / 3)}M${q(1)} ${q(0)}L${q(2 / 3)} ${q(1 / 3)}M${q(0)} ${q(1)}L${q(1 / 3)} ${q(2 / 3)}M${q(1)} ${q(1)}L${q(2 / 3)} ${q(2 / 3)}`
}

// ---------------------------------------------------------------------------------------------------
// Daśā activity lanes (DESIGN §5 Home "Daśā activity"; prototype renderActLanes)
// ---------------------------------------------------------------------------------------------------

/**
 * The lanes' window (days around now); the name gutter's floor `G` (the prototype's 84), ceiling `Gmax`, and `gShare`,
 * the most of a narrow panel it takes for a name it then draws whole (a third for one it cuts: `layoutActivity`); the lane
 * height `LH` the column's budget counts on (a panel with height to spare, beside a taller Coming up, draws its lanes
 * further apart, `pitchMax` at most), the top inset, the label fonts, the key's item gap and line height, and the height
 * of the cap at a timeline's end.
 * A lane holds two lines: the markers' line `mY` below its top, and `cDy` under it the callout line, where a label with
 * no room beside its marker hangs from a leader (`LH` holds both, so the column's budget never depends on which labels
 * need one: their boxes, Devanagari marks included, 1.5 px under the lane's top and 2.5 px over the next lane's; an
 * MD's leader 4.3 px long). With no callout in the panel the markers' line is centred in its lane, where the first
 * label stands as far under the panel's top as it did in a one-line, 30 px lane under a 6 px inset (the inset is 4 now:
 * 34 px lanes cost the column 4 px each, which a full Coming up's third row at 1440 × 900 had to spare).
 * `after`: a label right of its marker ends this far before the next marker's outline (its letters 8 px from it, against
 *   3 px from their own; closer, they read as that marker's);
 * `gap`: between two labels on one line; `clear`: a lane's "through" line from the gutter;
 * `slant`: how far a callout's leader may lean from its marker (the label's first letter at most this far aside);
 * `lead`: the air between a leader and its marker, and over its label.
 * `minPiece`: the shortest piece of a month gridline or the now line drawn between labels' knock-outs (`linePieces`).
 * `plotH`: the plot's height under the last lane (the month labels and `today`); the key follows in its own drawing,
 * `keyH` high for one line (`actHeight` = both).
 */
export const ACT = {
  back: 90,
  ahead: 180,
  G: 84,
  Gmax: 160,
  gShare: 2 / 5,
  LH: 34,
  pitchMax: 51,
  y0: 4,
  mY: 8,
  cDy: 20,
  // the lane's name (library.css `.lane-n`, `--fs-sm`): on the type scale, as Coming up writes the same names
  laneFs: 12,
  evFs: 10.5,
  tickFs: 10,
  keyFs: 10,
  keyGap: 14,
  keyLH: 16,
  capH: 12,
  clear: 16,
  after: 6,
  gap: 4,
  slant: 12,
  lead: 1.5,
  plotH: 18,
  keyH: 16,
  minPiece: 3,
} as const

/** The drawing's height for `n` lanes `LH` apart with the key on one line (an empty panel keeps the two-lane height). */
export const actHeight = (n: number): number => ACT.y0 + n * ACT.LH + ACT.plotH + ACT.keyH

/**
 * The lanes' pitch and the drawing's top inset in a panel whose drawing area is `h` high when the drawing at `LH` is
 * `natural` high (`n` lanes): the spare height goes into the pitch, `pitchMax` at most (whole pixels, so every lane rule
 * stays on the pixel grid), and what is left is shared above and below the drawing, so no band collects at the foot.
 */
export function actPitch(n: number, natural: number, h: number): { pitch: number; top: number } {
  const spare = Math.max(0, Math.floor(h - natural))
  const pitch = n > 0 ? Math.min(ACT.pitchMax, ACT.LH + Math.floor(spare / n)) : ACT.LH
  return { pitch, top: Math.floor((spare - n * (pitch - ACT.LH)) / 2) }
}

export interface ActLane {
  id: string
  name: string
  /** `changesBetween(mds, a, b)` of the chart (one per instant, highest level). */
  changes: readonly DashaChange[]
  /**
   * The end of the computed timeline (the last MD's `endJdUt`: the engine computes the periods until age
   * `dasha.maxAgeYears`). When it falls inside the window the lane draws a cap there and a dashed run after it: not
   * computed further, which is not the end of a daśā.
   */
  end?: number | null
  /**
   * The running period a lane with no change in the window says, muted, in place of markers: its lord's key and the
   * rest (`Sa` and `MD until 2033-04-22`, as the library row writes an MD's end). Without it such a lane is empty.
   */
  through?: { key: string; rest: string } | null
  /** The instants of this chart's changes that Coming up lists: their PD labels are placed before any other PD's. */
  soon?: readonly number[]
}

export interface ActMark {
  cl: Cluster
  past: boolean
  /** The top level's diamond; `stack` the second diamond behind it when the cluster holds several changes. */
  d: string
  stack: string | null
  /**
   * No room for its label beside it or on the callout line, even as its key alone (`ActLayout.bare`): only its
   * tooltip names it. Never above it, between two lanes, where a label reads as the other lane's (cohesion review, U7b).
   */
  bare: boolean
}

export interface ActLabel {
  /** The text's start and baseline. */
  x: number
  y: number
  key: string
  lvl: Lvl
  /**
   * The key and the level (`Ju PD`), or a PD's key alone (`Ju`) where the panel's labels do not all fit whole: one rule
   * for the panel (`ActLayout.form`), the level then read from the marker's shape (the hollow ◇ PD, the key under the
   * lanes). An MD's and an AD's label is always whole (`Ra MD`): their filled ◆ differ only in size.
   */
  full: boolean
  /**
   * Right of its marker on the markers' line, or under it on the lane's callout line, hung from a leader (`lead`). Both
   * read rightwards from their marker: a label never sits left of its own marker, where it reads as the one before.
   */
  side: 'right' | 'below'
  /**
   * The label crosses the now line, which breaks around it (`ActLayout.now`): only an MD's or an AD's, and only where
   * the now line leaves it no room on either line (the change came less than a label's width before today). A label is
   * never moved off its marker to clear the now line: that would misplace it in time (DESIGN §5 Today, the day scroll).
   */
  cross: boolean
  /** Its marker's x (the cluster's), so the drawing can tie each label to its diamond. */
  of: number
  /** The label's box (its text's width + 2) and its key's width (the bold part). */
  w: number
  kw: number
  /** A callout's leader: from under its marker's lower point to over the label's first letter. */
  lead: { x1: number; y1: number; x2: number; y2: number } | null
}

/** A vertical line's drawn pieces, `[y1, y2]` top to bottom: the line minus the knock-outs it passes. */
export type Pieces = [number, number][]

export interface ActRow {
  id: string
  /** The gutter text (ellipsis when the name is wider than the gutter) and the full name (its title). */
  name: string
  full: string
  y: number
  /** The markers' line; the callout line `cDy` under it when the panel has callouts. */
  cy: number
  marks: ActMark[]
  /** In x order on each line. */
  labels: ActLabel[]
  /** Where the computed timeline ends inside the window (`ActLane.end`), else null. */
  endX: number | null
  /**
   * A lane with no change in the window: where its `through` line starts (right of the now line, else left of it) and
   * its measured width (`w`: the month gridlines stop short of the whole line, not only of its glyphs).
   */
  thru: { x: number; w: number; key: string; rest: string } | null
}

export interface ActKeyItem {
  /** Glyph left edge and the line's offset below the first key line; `kind` picks the glyph. */
  x: number
  y: number
  kind: 'MD' | 'AD' | 'PD' | 'stack' | 'end' | 'none'
  text: string
  tx: number
}

export interface ActLayout {
  W: number
  /** The whole drawing's height (`plot` + the key's), `plot` the lanes and their month labels. */
  H: number
  plot: number
  /** The key's own drawing: its height (one line or more). */
  keyH: number
  /** The lanes' pitch (`LH`, or more in a panel with height to spare). */
  pitch: number
  /** The name gutter: the longest name plus 10 px, from 84 up to 160 px (a third of a narrower panel). */
  G: number
  /** Bottom of the last lane: the month labels and `today` sit under it. */
  yb: number
  /**
   * The axis's room after the window's last day (px from the panel's edge): the widest whole MD or AD label, hung under
   * a change on that day with its leader leaning `ACT.slant`, ends inside the panel (`actTail`).
   */
  tail: number
  /**
   * Month ticks: the gridline's x, its label (null where dropped), and its drawn pieces (`ys`), which stop short of every
   * label's knock-out (`labelKnockout`) and of a lane's "through" line, so no gridline runs between a key and its level.
   */
  ticks: { x: number; label: string | null; ys: Pieces }[]
  rows: ActRow[]
  /** The now line's x: the half-pixel of today's, ⌊X(now)⌋ + 0.5, where a leader of a marker in that pixel starts too. */
  nowX: number
  /** The now line's drawn pieces: whole, unless an MD or AD label crosses it (`ActLabel.cross`), which it breaks around. */
  now: Pieces
  /**
   * Which labels carry their level (`ActLabel.full`), one rule for the panel: every one (`Ju PD`); else every MD and AD
   * label (`Ra MD`) and the PDs' key alone (`Ju`: the hollow ◇ says PD, while ◆ MD and ◆ AD differ only in size). There
   * is no third form: an MD's or an AD's label never loses its level. `full`: every one.
   */
  form: 'all' | 'md-ad'
  full: boolean
  /** Whether any label hangs on a callout line. */
  callouts: boolean
  key: ActKeyItem[]
  /** px by which the key would overrun the panel (0 when it fits; the page fails otherwise). */
  keyOverrun: number
  /** Markers closer than their outlines + 1 px (the time bar's audit), as `lane: x`. */
  touching: string[]
  /**
   * The markers left to their tooltip, as `lane: level x`: PDs only, under the `md-ad` form, where even the key alone
   * finds no room beside them or on the callout line; `soonBare` those of a change Coming up lists.
   */
  bare: string[]
  soonBare: string[]
}

/**
 * A label's knock-out, `[x, y, w, h]`: its box (`labelWidth`, the text + 2 px) 2 px wider each side, from the ascender to
 * the descender of either face it may be set in (Inter 10.17 px over the baseline at 10.5 px, Noto Sans Devanagari 4.28
 * px under it). The month gridlines and the now line stop at it (`ActLayout.ticks[].ys`, `ActLayout.now`), so none runs
 * through a label, nor through the word space between its key and its level (QA round 1: a gridline between `Ma` and
 * `AD`, which a halo around the glyphs' ink alone left there).
 */
export const labelKnockout = (x: number, baseline: number, w: number): [number, number, number, number] => [x - 2, baseline - 10.5, w + 4, 15]

/**
 * The pieces of a vertical line at `x` (1 px wide) from `top` to `bottom` that lie outside every box (`[x, y, w, h]`),
 * leaving out a piece shorter than `min` (between two labels, or over the first lane's, it would be a speck, not a line).
 */
export function linePieces(x: number, top: number, bottom: number, boxes: readonly (readonly [number, number, number, number])[], min = 0.5): Pieces {
  const cuts = boxes
    .filter(([bx, , bw]) => bx < x + 0.5 && bx + bw > x - 0.5)
    .map(([, by, , bh]): [number, number] => [by, by + bh])
    .sort((p, q) => p[0] - q[0])
  const out: Pieces = []
  let y = top
  for (const [a, b] of cuts) {
    if (a > y) out.push([y, Math.min(a, bottom)])
    y = Math.max(y, b)
    if (y >= bottom) break
  }
  if (y < bottom) out.push([y, bottom])
  return out.filter(([a, b]) => b - a >= min)
}

/**
 * The axis's room after the window's last day (`ActLayout.tail`): a change on that day hangs its whole label (`Me MD`,
 * the widest of the nine lords' in the label mode) under it, its leader leaning `ACT.slant` at most, inside the panel.
 * Without it an AD in the window's last week had room only for its key (QA round 1: the panel fell to keys alone).
 */
export function actTail(keyText: (k: DashaKey) => string, measure: Measure): number {
  const widest = VIMSHOTTARI_ORDER.reduce((m, k) => Math.max(m, labelWidth(`${keyText(k)} MD`, measure), labelWidth(`${keyText(k)} AD`, measure)), 0)
  return Math.max(4, Math.ceil(widest - ACT.slant))
}

/** `text` cut to `max` px with a trailing ellipsis (whole code points), or as is when it fits. */
export function fitText(text: string, max: number, px: number, weight: 400 | 500 | 600, measure: Measure): string {
  if (measure(text, px, weight) <= max) return text
  const cps = [...text]
  for (let n = cps.length - 1; n > 0; n--) {
    const t = `${cps.slice(0, n).join('').trimEnd()}…`
    if (measure(t, px, weight) <= max) return t
  }
  return '…'
}

/** The label's width as drawn (the key 600, the level 400; measured at 600 throughout, so never under) plus 2 px. */
export const labelWidth = (text: string, measure: Measure): number => measure(text, ACT.evFs, 600) + 2

/** The key's words for a timeline's end: its cap, and the dashed run after it (no period is computed there). */
export const ACT_END_KEY = 'not computed'
/** The end glyph's width in the key: the cap, then a short dashed run. */
export const ACT_END_GW = 14

/**
 * Boxes `w` wide on one line in their given order, `gap` apart, inside `lo … hi`, each as near its preferred start
 * `pref` as they go: the least-squares placement (pool adjacent violators over the starts less the widths before them,
 * clamped to the line). `block[k]`: the run of boxes that box k was pooled with (they push one another). Null when they
 * do not fit the line together.
 */
export function packLine(pref: readonly number[], w: readonly number[], gap: number, lo: number, hi: number): { x: number[]; block: number[] } | null {
  const n = pref.length
  if (!n) return { x: [], block: [] }
  const c: number[] = []
  let acc = 0
  for (let k = 0; k < n; k++) {
    c.push(acc)
    acc += w[k]! + gap
  }
  const zhi = hi - (c[n - 1]! + w[n - 1]!)
  if (zhi < lo - 1e-9) return null
  const blocks: { sum: number; n: number }[] = []
  for (let k = 0; k < n; k++) {
    blocks.push({ sum: pref[k]! - c[k]!, n: 1 })
    for (;;) {
      const q = blocks[blocks.length - 1]!
      const p = blocks[blocks.length - 2]
      if (!p || p.sum / p.n <= q.sum / q.n) break
      blocks.pop()
      p.sum += q.sum
      p.n += q.n
    }
  }
  const x: number[] = []
  const block: number[] = []
  for (const [bi, bl] of blocks.entries()) {
    const z = Math.min(zhi, Math.max(lo, bl.sum / bl.n))
    for (let k = 0; k < bl.n; k++) {
      x.push(z + c[x.length]!)
      block.push(bi)
    }
  }
  return { x, block }
}

/**
 * The lanes for a panel of width `W` (the SVG's), from `now − 90 d` to `now + 180 d`, `pitch` apart (`LH` unless the
 * panel has height to spare: `actPitch`), the window's last day `tail` px inside the panel's edge (`actTail`). `ticks`
 * are month starts in the axis zone (`label` = `Oct`, the year at January); `keyText` gives a lord's short key.
 *
 * Every marker gets one label, anchored to it (final check #2: a bare MD, and labels set between two markers or left
 * of their own, read as a neighbour's):
 * - right of its marker on the markers' line, when it ends `ACT.after` before the next marker and touches neither the
 *   now line (± 2 px) nor the timeline's end;
 * - else on its lane's callout line, under the marker, hung from a leader that runs from just under the marker's lower
 *   point to just over the label's first letter. A lane's callouts keep their markers' order (so no two leaders cross),
 *   `ACT.gap` apart, as near their markers as they go (least squares, `packLine`); a leader leans `ACT.slant` at most,
 *   never across the now line, and keeps 1.5 px from every other diamond and every other label; a callout stays inside
 *   the window and before the timeline's end.
 * So a label always reads rightwards from its own marker, never from the left of it, where it reads as the marker
 * before; and never above or below a marker between two lanes, where it reads as the other lane's (cohesion review,
 * U7b): the callout line is the marker's own lane's.
 * One rule for the whole panel's labels (`form`): the key and the level (`Ju PD`, as the time bar and Coming up write a
 * change) when every marker's label fits so; else the PDs' key alone (`Ju`: the hollow ◇ says PD, which the key under
 * the lanes names), the MDs and ADs still whole. An MD's or an AD's label never loses its level (QA round 1: the old
 * third form, every key alone, made a Rāhu MD read `Ra` like any AD, their filled ◆ differing only in size):
 * - a PD in its way gives up its label first (its key alone, then its tooltip: `bare`, reported), one Coming up lists
 *   last among the PDs, then the one whose label, left out, leaves the fewest crowded, then the one farthest from now;
 * - where the now line alone leaves it no room (the change came less than a label's width before today), the label
 *   crosses the now line at its own marker, beside it or straight under it, and the now line breaks around it
 *   (`ActLabel.cross`, `now`): moved off its marker to clear the line, it would be misplaced in time;
 * - near the window's last day the axis's `tail` keeps its room.
 * The month gridlines and the now line stop at every label's knock-out (`labelKnockout`, `ticks[].ys`, `now`).
 *
 * `levels`: the deepest level any lane's tree has (`vimshottari.levels`, 1 … 3 here): the key lists only the levels
 * that can be drawn (no AD or PD with 1, no PD with 2), "stacked = several" only when a stacked marker is drawn, and
 * the cap of a computed timeline's end only when a lane draws one.
 */
export function layoutActivity(inp: {
  W: number
  now: number
  lanes: readonly ActLane[]
  ticks: readonly ActTick[]
  keyText: (k: DashaKey) => string
  measure: Measure
  levels?: number
  pitch?: number
}): ActLayout {
  const { W, now, lanes, measure } = inp
  const { y0 } = ACT
  const P = Math.max(ACT.LH, Math.min(ACT.pitchMax, Math.floor(inp.pitch ?? ACT.LH)))
  // The gutter fits the longest name and 10 px, from 84 up to ACT.Gmax, within a third of a narrow panel; past a third,
  // up to two fifths of it (`ACT.gShare`), only for a name it then draws whole, so the plot gives up no room to a name cut
  // anyway. Side by side with Coming up the lanes are 452 px at the narrowest (1440 × 900), where two fifths is past the
  // ceiling: a name of up to 150 px, a 22-character one, is whole there (QA U7b f2: a third, 150 px, cut `E2E Cleared
  // new person`, 140 px and a gutter of 151, to `E2E Cleared new pers…`).
  const fulls = lanes.map((l) => laneName(l.name))
  const need = fulls.map((n) => Math.ceil(measure(n, ACT.laneFs, 500)) + 10)
  const cap = (share: number): number => Math.max(ACT.G, Math.min(ACT.Gmax, Math.floor(W * share)))
  const third = cap(1 / 3)
  const wide = cap(ACT.gShare)
  const G = Math.max(ACT.G, Math.min(third, Math.max(0, ...need)), ...need.filter((g) => g <= wide))
  const a = now - ACT.back
  const b = now + ACT.ahead
  // The window's last day `tail` px inside the panel's edge: room for a whole MD or AD label hung under it.
  const tail = actTail(inp.keyText, measure)
  const X = (jd: number): number => G + ((jd - a) / (b - a)) * (W - G - tail)
  const yb = y0 + lanes.length * P
  /** A leader's x at the half-pixel of its marker's, so one that does not lean is drawn sharp. */
  const snap = (x: number): number => Math.floor(x) + 0.5
  // The now line on the half-pixel of today's x, as a leader is on its marker's (U7, ruling C69): a leader whose marker
  // stands in this pixel starts on the line and leans away from it.
  const nowX = snap(X(now))
  // Month ticks and their labels, dropped rather than clipped, clear of `today` and of each other; the year at January,
  // else on the first month of that year with room for it (`tickLabels`).
  const ticks = tickLabels(
    inp.ticks.filter((t) => t.jd > a && t.jd < b).map((t) => ({ ...t, at: X(t.jd) })),
    X(now),
    nowX,
    W,
    measure,
  )
  const touching: string[] = []
  const keyW = (key: string): number => measure(key, ACT.evFs, 600)
  // Per lane: its markers (clustered as the time bar's), where its computed timeline ends, and the markers to label.
  const base = lanes.map((lane, i) => {
    const cls = clusterMarks(
      lane.changes.filter((e) => e.jd > a && e.jd <= b),
      X,
    )
    for (const x of touchingMarks(cls)) touching.push(`${lane.name}: ${x}`)
    // The end of the computed timeline, when it falls in the window: its cap is drawn there.
    const endX = lane.end !== undefined && lane.end !== null && lane.end > a && lane.end <= b ? Math.round(X(lane.end)) + 0.5 : null
    const soon = new Set(lane.soon ?? [])
    const items = cls.flatMap((cl) => {
      const k = changeKey(cl.top)
      return k === undefined ? [] : [{ cl, key: inp.keyText(k), soon: cl.items.some((e) => soon.has(e.jd)) }]
    })
    return { lane, i, cls, endX, items }
  })
  type Base = (typeof base)[number]
  type Item = Base['items'][number]
  type Placed = { it: Item; w: number; side: 'right' | 'below'; x: number }
  // Which PD gives up its label first when the labels of a stretch of the callout line do not all fit: one Coming up
  // does not list before one it lists, and within a rank the one whose label, left out, leaves the fewest crowded, then
  // the one farthest from now (an MD or AD never gives up its own).
  const rank = (p: Item): number => LVL_RANK[p.cl.top.lvl] + (p.cl.top.lvl === 'PD' && !p.soon ? 1 : 0)
  const worse = (p: Item, q: Item): Item => (rank(q) !== rank(p) ? (rank(q) > rank(p) ? q : p) : Math.abs(q.cl.top.jd - now) > Math.abs(p.cl.top.jd - now) ? q : p)
  // The geometry of a lane's two lines, from its markers' line (y 0, markers' centres): a label's box on the markers'
  // line (baseline 4) and on the callout line (baseline `cDy`), Devanagari marks over the headline and under the
  // baseline included; a leader from `lead` under a marker's lower point to `lead` over its label's capitals.
  const C = ACT.cDy
  const IN_BOX = [4 - 10.5, 4 + 3.5] as const
  const OUT_BOX = [C - 10.5, C + 3.5] as const
  const leadY2 = C - 7.7 - ACT.lead
  /** Whether a leader keeps 1.5 px from every other diamond and every other label (`inl` beside, `outs` under markers). */
  const leaderClear = (row: Base, own: Item, x1: number, y1: number, x2: number, inl: readonly Placed[], outs: readonly { x: number; w: number }[]): boolean => {
    const len = Math.hypot(x2 - x1, leadY2 - y1)
    const n = Math.max(2, Math.ceil(len / 0.5))
    for (let k = 0; k <= n; k++) {
      const px = x1 + ((x2 - x1) * k) / n
      const py = y1 + ((leadY2 - y1) * k) / n
      for (const o of row.cls) {
        if (o === own.cl) continue
        const r = MK_SIZE[o.top.lvl] + 1.5
        if (Math.abs(px - o.x) + Math.abs(py) < r) return false
        if (o.items.length > 1 && Math.abs(px - o.x - STACK_DX) + Math.abs(py) < r) return false
      }
      for (const l of inl) if (px > l.x - 1.5 && px < l.x + l.w + 1.5 && py > IN_BOX[0] - 1.5 && py < IN_BOX[1] + 1.5) return false
      for (const l of outs) if (px > l.x - 1.5 && px < l.x + l.w + 1.5 && py > OUT_BOX[0] - 1.5 && py < OUT_BOX[1] + 1.5) return false
    }
    return true
  }
  const isPd = (it: Item): boolean => it.cl.top.lvl === 'PD'
  /** Whether a marker's label carries its level in a form: an MD's and an AD's in every form. */
  const whole = (form: ActLayout['form'], it: Item): boolean => form === 'all' || !isPd(it)
  /**
   * One lane's labels in one form: each right of its marker where it fits, the rest on the callout line, packed as near
   * their markers as they go; the PDs whose label still has no room. An MD's or an AD's label always has its place:
   * where the now line alone leaves it none, it crosses it (`cross`), beside its marker or straight under it; where a
   * PD's label beside its own marker is in its leader's way, that PD's label moves (`evicted`). `free`: the MDs and ADs
   * free to cross the now line from the start (`placeRow`).
   */
  const attempt = (row: Base, form: ActLayout['form'], free: ReadonlySet<Item>): { labels: Placed[]; bare: Item[]; cross: Set<Item> } => {
    const lw = (it: Item): number => labelWidth(whole(form, it) ? `${it.key} ${it.cl.top.lvl}` : it.key, measure)
    // Labels end before the timeline's end (nothing is computed past it) and inside the panel.
    const stop = row.endX !== null ? row.endX - ACT.capH / 2 : W
    const cross = new Set<Item>(free)
    const evicted = new Set<Item>()
    for (;;) {
      const inl: Placed[] = []
      const rest: Item[] = []
      for (const it of row.items) {
        const w = lw(it)
        const x = it.cl.x + it.cl.s + 3
        const next = row.cls.find((o) => o.x > it.cl.x)
        const fits = !evicted.has(it) && (!next || x + w + ACT.after <= next.x - next.s) && x + w < stop && (cross.has(it) || x > nowX + 2 || x + w < nowX - 2)
        if (fits) inl.push({ it, w, side: 'right', x })
        else rest.push(it)
      }
      // A crossing label with no room beside its marker hangs straight under it (its leader does not lean).
      const fixed: Placed[] = rest
        .filter((it) => cross.has(it))
        .map((it) => {
          const w = lw(it)
          return { it, w, side: 'below', x: Math.min(stop - 1 - w, Math.max(G + 2, snap(it.cl.x) - 2)) }
        })
      // The callout line's cuts: the now line (no leader crosses it) and each crossing callout (no two leaders cross).
      // A callout lies between the cuts on either side of its marker, inside the window and before the timeline's end.
      const cuts = [{ at: nowX, lo: nowX + 3, hi: nowX - 3 }, ...fixed.map((f) => ({ at: f.it.cl.x, lo: f.x + f.w + ACT.gap, hi: f.x - ACT.gap }))]
      const segs = new Map<string, { its: Item[]; lo: number; hi: number }>()
      for (const it of rest) {
        if (cross.has(it)) continue
        const lo = Math.max(G + 2, ...cuts.filter((c) => c.at <= it.cl.x).map((c) => c.lo))
        const hi = Math.min(stop - 1, ...cuts.filter((c) => c.at > it.cl.x).map((c) => c.hi))
        const seg = segs.get(`${lo} ${hi}`) ?? { its: [], lo, hi }
        seg.its.push(it)
        segs.set(`${lo} ${hi}`, seg)
      }
      const outs: Placed[] = [...fixed]
      const bare: Item[] = []
      let again = false
      for (const seg of segs.values()) {
        /** These labels packed on the stretch: their places, and those still crowded (empty when all fit). */
        const pack = (its: readonly Item[]): { x: number[]; ws: number[]; bad: Item[] } => {
          const ws = its.map(lw)
          const packed = packLine(
            its.map((it) => snap(it.cl.x) - 2),
            ws,
            ACT.gap,
            seg.lo,
            seg.hi,
          )
          if (!packed) return { x: [], ws, bad: [...its] }
          const boxes = packed.x.map((x, k) => ({ x, w: ws[k]! }))
          const off = new Set<number>()
          for (const [k, it] of its.entries()) {
            const x1 = snap(it.cl.x)
            const x2 = packed.x[k]! + 2
            const y1 = MK_SIZE[it.cl.top.lvl] + ACT.lead
            const others = [...fixed, ...boxes.filter((_, j) => j !== k)]
            if (Math.abs(x2 - x1) > ACT.slant + 1e-6 || !leaderClear(row, it, x1, y1, x2, inl, others)) off.add(packed.block[k]!)
          }
          return { x: packed.x, ws, bad: its.filter((_, k) => off.has(packed.block[k]!)) }
        }
        let its = seg.its
        for (;;) {
          const { x: px, ws, bad } = pack(its)
          if (!bad.length) {
            for (const [k, it] of its.entries()) outs.push({ it, w: ws[k]!, side: 'below', x: px[k]! })
            break
          }
          // No room for every one: a PD gives up its label. Of the PDs of the lowest rank among those crowded, the one
          // whose label, left out, leaves the fewest of the stretch crowded (QA round 1: always the farthest from now
          // emptied the window's start, three past PDs, while two near the now line crowded each other); then the one
          // farthest from now.
          const pds = bad.filter(isPd)
          if (pds.length) {
            const low = Math.max(...pds.map(rank))
            const left = pds
              .filter((p) => rank(p) === low)
              .map((p) => ({ p, n: pack(its.filter((it) => it !== p)).bad.length }))
            const drop = left.reduce((a, b) => (a.n !== b.n ? (b.n < a.n ? b : a) : worse(a.p, b.p) === b.p ? b : a)).p
            bare.push(drop)
            its = its.filter((it) => it !== drop)
            continue
          }
          // Only MDs and ADs left in the way: one before the now line crosses it; else a PD's label beside its marker in
          // the leader's reach moves. (Neither is ever short at any width the tests lay out: the audit fails a bare MD.)
          const first = bad[0]!
          if (first.cl.x < nowX && !cross.has(first)) cross.add(first)
          else {
            const reach = inl.filter((l) => isPd(l.it) && l.x < snap(first.cl.x) + 2 && l.x + l.w > snap(first.cl.x) - ACT.slant - 4)
            if (reach.length) for (const l of reach) evicted.add(l.it)
            else {
              bare.push(first)
              its = its.filter((it) => it !== first)
              continue
            }
          }
          again = true
          break
        }
        if (again) break
      }
      if (again) continue
      return { labels: [...inl, ...outs].sort((p, q) => p.x - q.x), bare, cross }
    }
  }
  /**
   * A lane's labels in the panel's form: as `attempt` places them; and where that leaves a PD to its tooltip, an MD or AD
   * just before the now line (its label beside it would cross the line) crosses it instead of taking its room left of
   * the line, when that labels more of the lane's markers.
   */
  const placeRow = (row: Base, form: ActLayout['form'], first: ReturnType<typeof attempt>): ReturnType<typeof attempt> => {
    if (!first.bare.length) return first
    const near = row.items.filter((it) => {
      const x = it.cl.x + it.cl.s + 3
      const w = labelWidth(`${it.key} ${it.cl.top.lvl}`, measure)
      return !isPd(it) && !first.cross.has(it) && it.cl.x < nowX && x < nowX + 2 && x + w > nowX - 2
    })
    if (!near.length) return first
    const alt = attempt(row, form, new Set([...first.cross, ...near]))
    return alt.bare.length < first.bare.length ? alt : first
  }
  // The whole label wherever every marker of the panel can have it, else the PDs' key alone (never an MD's or an AD's);
  // the form is chosen before any optional crossing of the now line, which only ever saves a PD's label in that form.
  let form: ActLayout['form'] = 'all'
  let placed = base.map((row) => attempt(row, form, new Set()))
  if (placed.some((p) => p.bare.length)) {
    form = 'md-ad'
    placed = base.map((row) => attempt(row, form, new Set()))
  }
  placed = placed.map((p, i) => placeRow(base[i]!, form, p))
  const full = form === 'all'
  const callouts = placed.some((p) => p.labels.some((l) => l.side === 'below'))
  // Named as the gutter names the lane (its whole name, the sample's "(sample)" dropped).
  const bareOf = placed.flatMap((p, i) => p.bare.map((it) => ({ i, it })))
  const bareName = ({ i, it }: { i: number; it: Item }): string => `${fulls[i] ?? lanes[i]!.name}: ${it.cl.top.lvl} ${r1(it.cl.x)}`
  const bare = bareOf.map(bareName)
  const soonBare = bareOf.filter((x) => x.it.soon).map(bareName)
  const rows: ActRow[] = base.map((row, i) => {
    const { lane, cls, endX } = row
    const y = y0 + i * P
    // Two lines (markers, callouts) from the lane's top, their spare height shared above and below; one line centred.
    const cy = callouts ? y + ACT.mY + Math.floor((P - ACT.LH) / 2) : y + P / 2
    const gone = new Set(placed[i]!.bare.map((it) => it.cl))
    const marks: ActMark[] = cls.map((cl) => {
      const s = MK_SIZE[cl.top.lvl]
      return { cl, past: cl.top.jd < now, d: diamond(cl.x, cy, s), stack: cl.items.length > 1 ? diamond(cl.x + STACK_DX, cy, s) : null, bare: gone.has(cl) }
    })
    const labels: ActLabel[] = placed[i]!.labels.map(({ it, w, side, x }) => ({
      x: r1(x),
      y: side === 'right' ? cy + 4 : cy + C,
      key: it.key,
      lvl: it.cl.top.lvl,
      full: whole(form, it),
      side,
      cross: x < nowX + 2 && x + w > nowX - 2,
      of: r1(it.cl.x),
      w: r1(w),
      kw: r1(keyW(it.key)),
      lead: side === 'below' ? { x1: snap(it.cl.x), y1: r1(cy + MK_SIZE[it.cl.top.lvl] + ACT.lead), x2: r1(x + 2), y2: r1(cy + leadY2) } : null,
    }))
    // No change in the window: the running period's end, muted, right of the now line (else left of it), never past
    // the end of the computed timeline.
    let thru: ActRow['thru'] = null
    if (!cls.length && lane.through) {
      const t = lane.through
      const tw = labelWidth(`${t.key} ${t.rest}`, measure)
      const stop = endX !== null ? endX - ACT.capH / 2 - 4 : W - 4
      const x = [nowX + 8, G + ACT.clear].find((x0) => x0 + tw <= stop && (x0 > nowX + 2 || x0 + tw < nowX - 2))
      if (x !== undefined) thru = { x: r1(x), w: r1(tw), key: t.key, rest: t.rest }
    }
    const fullName = fulls[i] ?? lane.name
    return { id: lane.id, name: fitText(fullName, G - 10, ACT.laneFs, 500, measure), full: fullName, y, cy, marks, labels, endX, thru }
  })
  // The key: glyph + word pairs, 14 px apart, starting at the gutter; when one line from the gutter would pass the
  // panel's edge, from the panel's left edge if one line fits there (the lanes beside Coming up), else from the gutter
  // with an item that would pass the edge starting a new line (a narrow panel), so only an item wider than the whole
  // line can overrun. So the key is one line at every width the column's budget is measured at (Library `fit` measures
  // the layouts against the drawing it has, so its height must not depend on which layout drew it). Only the levels
  // the trees have, "stacked = several" only when a stacked marker is drawn, and the cap and dashed run of a computed
  // timeline's end (`ACT_END_KEY`) only when a lane draws them (a legend names nothing absent; leaving one out only
  // shortens the line, so the key's height holds: every item together fits one line in the narrowest panel, the lanes
  // beside Coming up at 1280).
  const lv = Math.max(1, Math.min(3, Math.floor(inp.levels ?? 3)))
  const stacked = rows.some((r) => r.marks.some((m) => m.stack !== null))
  const ended = rows.some((r) => r.endX !== null)
  const items: { kind: ActKeyItem['kind']; gw: number; text: string }[] = [
    { kind: 'MD', gw: 2 * MK_SIZE.MD, text: 'MD' },
    ...(lv >= 2 ? [{ kind: 'AD' as const, gw: 2 * MK_SIZE.AD, text: 'AD' }] : []),
    ...(lv >= 3 ? [{ kind: 'PD' as const, gw: 2 * MK_SIZE.PD, text: 'PD' }] : []),
    ...(stacked ? [{ kind: 'stack' as const, gw: 2 * MK_SIZE.AD + STACK_DX, text: 'stacked = several' }] : []),
    { kind: 'none', gw: -4, text: 'faded = passed' },
    ...(ended ? [{ kind: 'end' as const, gw: ACT_END_GW, text: ACT_END_KEY }] : []),
  ]
  const widths = items.map((it) => it.gw + 4 + measure(it.text, ACT.keyFs, 400))
  const line = widths.reduce((s, w) => s + w, 0) + ACT.keyGap * (widths.length - 1)
  const k0 = G + line <= W || line > W ? G : 0
  let kx = 0
  let ky = 0
  let overrun = 0
  const key: ActKeyItem[] = []
  for (const [i, it] of items.entries()) {
    const w = widths[i]!
    if (kx > 0 && k0 + kx + w > W) {
      kx = 0
      ky += ACT.keyLH
    }
    key.push({ x: r1(k0 + kx), y: ky, kind: it.kind, text: it.text, tx: r1(k0 + kx + it.gw + 4) })
    overrun = Math.max(overrun, k0 + kx + w - W)
    kx += w + ACT.keyGap
  }
  const plot = yb + ACT.plotH
  const keyH = ACT.keyH + ky
  // The month gridlines (from the lanes' top to the axis) stop at every label's knock-out and a "through" line's, and the
  // now line (2 px past both) at a crossing label's: drawn in pieces, so none runs through a label or between its words.
  const kos = rows.flatMap((r) => [...r.labels.map((l) => labelKnockout(l.x, l.y, l.w)), ...(r.thru ? [labelKnockout(r.thru.x, r.cy + 4, r.thru.w)] : [])])
  const drawn = ticks.map((t) => ({ ...t, ys: linePieces(t.x, y0, yb, kos, ACT.minPiece) }))
  const nowPieces = linePieces(
    nowX,
    y0 - 2,
    yb + 2,
    rows.flatMap((r) => r.labels.filter((l) => l.cross).map((l) => labelKnockout(l.x, l.y, l.w))),
    ACT.minPiece,
  )
  return { W, H: plot + keyH, plot, keyH, pitch: P, G, yb, tail, ticks: drawn, rows, nowX, now: nowPieces, form, full, callouts, key, keyOverrun: overrun > 0 ? r1(overrun) : 0, touching, bare, soonBare }
}

/**
 * Month-start ticks' labels: `Oct`, and the year at January (`2027`), the year in the display's numerals (`२०२७`), as
 * the time bar's axis writes it.
 */
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const
export function monthTickLabel(year: number, month: number, numerals: Numerals): string {
  return month === 1 ? toNumerals(String(year), numerals) : (MON3[month - 1] ?? '?')
}

/**
 * A month-start tick of the lanes' axis (`layoutActivity`): its label (`monthTickLabel`), the year it lies in, whether it
 * is January (its label is the year), and the month with its year (`Feb 2027`, `Feb २०२७`), which the first month of a
 * year whose January label is dropped writes instead (`tickLabels`).
 */
export interface ActTick {
  jd: number
  label: string
  year?: number
  jan?: boolean
  dated?: string
}

/** The axis tick of a month start: `jd` the month's first instant, `year` and `month` its civil date. */
export function monthTick(jd: number, year: number, month: number, numerals: Numerals): ActTick {
  const tick: ActTick = { jd, label: monthTickLabel(year, month, numerals), year, jan: month === 1 }
  if (month !== 1) tick.dated = `${MON3[month - 1] ?? '?'} ${toNumerals(String(year), numerals)}`
  return tick
}

/** The word under the now line on the lanes' axis (ActivityLanes `.now-t`: 600, `ACT.tickFs`, centred on the line). */
export const ACT_TODAY = 'today'

/**
 * The month labels of the lanes' axis (DESIGN §5 Home: month labels start 3 px after their tick and are dropped, not
 * clipped; the year shows at January). Each label `ticks[i].label` starts 3 px right of its tick (`x`, the tick's
 * gridline; `at` its unrounded x); it is drawn only where it
 * - ends ≥ 4 px inside the panel (`W`),
 * - its tick lies more than 24 px from the now line (`nowAt`),
 * - and its box keeps `ACT.gap` from `today` (centred on the now line at `nowX`) and from every other label drawn
 *   (QA f2: a tick 24 … 40 px left of the now line wrote its label into `today`);
 * else it is dropped. The year comes first: January's label (the year) where it is drawn; where it is dropped (near
 * `today`, or past the panel's end), the first later month of that year whose dated form (`Feb 2027`) is drawn by the
 * same rules carries it, so the months after the now line never read without their year (QA f2: at 1280 × 800 on
 * 9 December, `Oct Nov today Feb Mar …`). Then every other month in order, its own label where it has room.
 */
export function tickLabels(ticks: readonly (ActTick & { at: number })[], nowAt: number, nowX: number, W: number, measure: Measure): { x: number; label: string | null }[] {
  const todayW = measure(ACT_TODAY, ACT.tickFs, 600)
  const drawn: [number, number][] = [[nowX - todayW / 2, nowX + todayW / 2]]
  const x = ticks.map((t) => Math.round(t.at) + 0.5)
  const out: (string | null)[] = ticks.map(() => null)
  const fits = (i: number, text: string): boolean => {
    const t = ticks[i]!
    const l = x[i]! + 3
    const r = l + measure(text, ACT.tickFs, 400)
    return r <= W - 4 && Math.abs(t.at - nowAt) > 24 && drawn.every(([p, q]) => r + ACT.gap <= p || l >= q + ACT.gap)
  }
  const put = (i: number, text: string): void => {
    const l = x[i]! + 3
    out[i] = text
    drawn.push([l, l + measure(text, ACT.tickFs, 400)])
  }
  // The year: at January, else on the first month of that year with room for its dated form.
  for (let j = 0; j < ticks.length; j++) {
    const jan = ticks[j]!
    if (!jan.jan) continue
    if (fits(j, jan.label)) {
      put(j, jan.label)
      continue
    }
    for (let i = j + 1; i < ticks.length; i++) {
      const t = ticks[i]!
      if (t.year !== jan.year || t.dated === undefined || !fits(i, t.dated)) continue
      put(i, t.dated)
      break
    }
  }
  // Then each month, in order, where its label has room.
  for (let i = 0; i < ticks.length; i++) if (out[i] === null && fits(i, ticks[i]!.label)) put(i, ticks[i]!.label)
  return ticks.map((_, i) => ({ x: x[i]!, label: out[i] ?? null }))
}
