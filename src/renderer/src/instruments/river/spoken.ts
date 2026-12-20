/**
 * The Bhāva River's spoken list (IK.md §11; docs/spec/redesign/IN-river.md §6): what the drawing shows, in words, one
 * line per item; Copy as text copies the same lines. The summary (the svg's name), the promise card's rows, then every
 * period drawn with its link to X and, for an antardaśā, its lord's place from the mahādaśā lord's in words (the strip's
 * glyphs are not read out), the all-three row, the gocara lanes, and each opt-in block's reading and periods. Every
 * fact the drawing sets as text hidden from assistive technology is said here (IK.md §11). The rail is said as `also rules the 8th from 10` (R-P). A level's name
 * is a common noun (ruling C46): a capital where a line, sentence, label or title starts (`Mahādaśā Venus (Ve), …`),
 * lower case in running text (`the first mahādaśā`, `Yoginī mahādaśā Siddhā …`, the summary's `…: mahādaśā Venus …`).
 */
import type { TimeWindow } from '../kit/bus'
import { leftOutText } from '../kit/leftOut'
import { standInText } from '../orrery/model'
import type { CardRow, PendingKey } from './layout'
import { BOTH_PROVENANCE, inWindow, LABEL, laneLabel, LEVEL_IAST, linkSay, ord, refName, relationSay, spreadSay, stackHint, type Glyph, type Link, type OPeriod, type RiverRef, type RowRung, type RPeriod, type Spread, type TransitSpan } from './model'

export interface SpokenFmt {
  /** A graha's name in the label mode (`Venus`, `Śukra`), as the summary and the period lines say it. */
  name: (g: RPeriod['key']) => string
  /** A period's path in keys (`Ve › Me › Ju`). */
  path: (p: RPeriod) => string
  date: (jd: number) => string
  /**
   * A Viṃśottarī span in words (model.ts `spanSaid`): `2011-10-15 to 2014-12-16`; under a picked seed each end as the
   * months it can fall between, never a date the birth time moves said as known (R-K, IN-river §8).
   */
  span: (s: number, e: number) => string
  /** A sign's name in the label mode. */
  sign: (s: number) => string
  /** Guru, Śani. */
  graha: (g: 'Ju' | 'Sa') => string
}

export interface SpokenInput {
  x: number
  ref: RiverRef
  /** Why the reference is forced to Candra (an unknown birth time, a polar birth), or null. */
  forced: string | null
  /** Why links are drawn dotted (`openWhy`: X itself, or the links that read an open sign), or null. */
  unsure: string | null
  /** X itself depends on the birth time (the reference's sign is open). */
  xOpen: boolean
  /**
   * An unknown birth time: the birth the periods assume, the seed named as the Daśā view's fact line names it (`2025-08-17
   * 02:20, the middle of the span of seed Sūrya (from 00:05 to 04:35)`; W10), else null.
   */
  unknownBirth: string | null
  /** The view instant's chain (MD, AD and, once loaded, PD). */
  chain: readonly RPeriod[]
  linkOf: ((g: RPeriod['key']) => Link) | null
  rows: readonly [readonly RPeriod[], readonly RPeriod[], readonly RPeriod[] | null]
  rungs: readonly RowRung[]
  win: TimeWindow
  birth: number
  relation: (ad: RPeriod) => { n: number; glyph: Glyph; open: boolean }
  /** The ADs whose glyph the strip draws (the spoken list names only those). */
  drawnGlyphs: ReadonlySet<string>
  /**
   * The all-three row: its spans, the pointer's span where none is in view, and the pointer's spread (C44: DA2's piece
   * of the boundary that span starts at, or the seed's span's) with the window it is over (`within`); `singleKeys`
   * whether `A` acts (D29), for the way the pointer's span is reached (`stackHint`).
   */
  stack: { spans: readonly [number, number][]; near: { dir: -1 | 0 | 1; sp: [number, number] | null } | null; chain: (s: number, e: number) => string; spread: Spread | null; within: string; singleKeys: boolean } | null
  /** The transits' reach (120 years after birth, the engine's GO1–GO3 window): past it the lanes state nothing. */
  transitsTo: number
  lanes: { Ju: readonly TransitSpan[] | null; Sa: readonly TransitSpan[] | null }
  bracket: readonly [number, number][] | null
  /** Where a known birth can fall, as the ±U chip says it (`the assumed ±5 min`, `±15 min`; W9, W11), or null for an exact time. */
  uWithin: string | null
  /**
   * An unknown time's spread over the picked seed's span, each side (the engine's earliest and latest first mahādaśā
   * end, C44); null otherwise. A known time's spread is each boundary's own (its band, the pointer's), never one figure.
   */
  seedSpread: Spread | null
  /**
   * The Viṃśottarī rate, as the header says it (`boundaries move −3.8 d per +1 min`; `Viṃśottarī boundaries move …` while
   * an opt-in row is shown, model.ts `rateWords`), or null.
   */
  rate: string | null
  /**
   * Under a picked seed whose span moves the rate as printed (C145): how, in words (`varying with the birth time over the
   * seed's span, between −2.0 and −1.9 d per +1 min`), said after the rate; null where the rate is plain.
   */
  rateVaries: string | null
  /** The balance chip at birth (`Me 14y 2m 3d`), `open` where a picked seed's span moves it; null without one. */
  balance: { text: string; open: boolean } | null
  /**
   * A Viṃśottarī period's caution band in words (DA2, IN-river §11.2: `within the assumed ±5 min its start can fall
   * from … to …`), or null where its start is no drawn boundary after birth or no band is asked.
   */
  band: (p: RPeriod) => string | null
  /** The caution bands are asked and not all landed. */
  bandsPending: boolean
  /**
   * The series whose request failed, or that wait on one that did (C165): each says `<label>: could not be computed`
   * (the Orrery's `standInText`), never `computing`.
   */
  failed: ReadonlySet<PendingKey>
  /** Why the Viṃśottarī rows draw no band where DA2 is not asked for them (a Lagna seed beyond the polar rule), or null. */
  bandsNote: string | null
  /** The opt-in blocks shown (IN-river §11.3), in their order. */
  opt: readonly SpokenOpt[]
  /** The promise card in words (`cardLines`), said after the summary. */
  card: readonly string[]
  /** The labels the drawing had no room for, in words (ruling C21: never dropped silently; the summary names them). */
  leftOut: readonly string[]
  fmt: SpokenFmt
}

/** An opt-in block as the spoken list says it. */
export interface SpokenOpt {
  name: string
  /**
   * The block's reading in words, as its head in the card column and that head's title say it (`Aṣṭottarī rows, by its
   * lord: … Aṣṭottarī does not apply to this chart …`; Cara's `by lord and occupants, a convention`), said first.
   */
  reading: string
  /** The block's notes in words (no caution bands; every Cara period varying), said before its periods. */
  notes: readonly string[]
  rows: readonly [readonly OPeriod[], readonly OPeriod[]]
  rungs: readonly [RowRung, RowRung]
  /** The period's name (`Siddhā (Śukra)`, `Meṣa`) and path in keys. */
  title: (p: OPeriod) => string
  path: (p: OPeriod) => string
  /** Its link in words, or null while DA1 is pending. */
  say: (p: OPeriod) => string | null
  band: (p: OPeriod) => string | null
}

/** The summary: the svg's accessible name and the list's first line. */
export function summaryLine(s: SpokenInput): string {
  const head = `${s.forced ? `${s.forced}. ` : ''}Daśā links to bhāva ${s.x} from ${refName(s.ref)}`
  // running text after the head's colon: the level names in lower case (C46); past the tree's end (the instant a
  // boundary key sets there, or the time bar's) no period runs
  const links = !s.linkOf ? (s.failed.has('links') ? 'could not be computed' : 'computing') : s.chain.length ? s.chain.map((p) => `${LEVEL_IAST[p.lvl].toLowerCase()} ${s.fmt.name(p.key)} ${linkSay(s.linkOf!(p.key), s.x)}`).join('; ') : 'no period runs at the view instant'
  const birth =
    s.unknownBirth !== null
      ? ` The birth time is unknown: these periods are for a birth at ${s.unknownBirth}.${s.seedSpread !== null ? ` Over the seed's span every boundary can fall ${spreadSay(s.seedSpread)}.` : ''}${s.rate ? ` At that birth ${s.rate}${s.rateVaries ? `, ${s.rateVaries}` : ''}.` : ''}`
      : s.uWithin === null
        ? ` The birth time is recorded as exact, so no spread is drawn${s.rate ? ` (${s.rate})` : ''}.`
        : s.rate
          ? ` Within ${s.uWithin} of the birth time, ${s.rate}.`
          : ''
  const unsure = !s.unsure ? '' : s.xOpen ? ` ${s.x} itself depends on the birth time: ${s.unsure}.` : ` Links drawn dotted: ${s.unsure}.`
  const left = leftOutText(s.leftOut)
  return `${head}: ${links}.${birth}${unsure}${left ? ` ${left}.` : ''}`
}

/**
 * The promise card in words (IN-river §6): its head (`head`), then a line per row, its key and its title (the row's
 * facts in words; the SAV row's mean after it, as the card sets it), the DA1 rows' pending line while DA1 is on its way,
 * or their failed line once it could not be computed (`failed`, C165).
 */
export function cardLines(head: string, rows: readonly CardRow[], linkRows: readonly CardRow[] | null, pending: string, failed: boolean): string[] {
  const say = (r: CardRow): string => `Promise card, ${r.k}: ${r.title}${r.sav && r.note ? `; ${r.note}` : ''}.`
  return [head, ...rows.map(say), ...(linkRows ? linkRows.map(say) : [standInText(pending, failed)])]
}

/** The series in the order the card's failure note names them (BhavaRiver's pending order). */
export const FAIL_ORDER: readonly PendingKey[] = ['links', 'card', 'pd', 'stack', 'Ju', 'Sa', 'both', 'bands', 'appl']

/**
 * The card's failure note (C165): every series whose request failed or that waits on one that did, by its label in
 * `FAIL_ORDER`, never only the first.
 */
export function failedNote(labels: readonly string[]): string {
  const list = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}` : (labels[0] ?? '')
  return `${list} could not be computed; the daśā tree below is the engine's output.`
}

/**
 * A row's accessible name (IN-river §6): the level's row, its selected period in words (`said`), and the keys that
 * select there; a row whose periods are on their way or could not be computed (`pending`, the PD row's stand-in words)
 * says so instead and names no key, since Enter or Space there has no period to select.
 */
export function rowName(level: string, said: string | null, pending: string | null): string {
  if (pending !== null) return `${level} row: ${pending}`
  return `${level} row${said ? `: ${said}` : ''}. Enter or Space selects the period at the view instant`
}

export function spokenLines(s: SpokenInput): string[] {
  const out = [summaryLine(s), ...s.card]
  // the balance chip, while the window holds birth (where the drawing places it)
  if (s.balance && s.birth > s.win.start && s.birth < s.win.end) out.push(`Birth: the balance of the first mahādaśā is ${s.balance.text}${s.balance.open ? ', which varies with the birth time' : ''}.`)
  if (!s.linkOf) out.push(standInText(LABEL.links, s.failed.has('links')))
  if (s.bandsPending || s.failed.has('bands')) out.push(standInText(LABEL.bands, !s.bandsPending))
  if (s.bandsNote) out.push(s.bandsNote)
  for (let lvl = 0; lvl < 3; lvl++) {
    const level = s.rows[lvl]
    if (s.rungs[lvl] === 'mid') {
      out.push(`${LEVEL_IAST[lvl]}s are below resolution at this zoom; zoom in to list them.`)
      continue
    }
    if (!level) {
      out.push(standInText(LABEL.pd, s.failed.has('pd')))
      continue
    }
    for (const p of inWindow(level, s.win)) {
      const head = `${LEVEL_IAST[lvl]} ${s.fmt.name(p.key)} (${s.fmt.path(p)}), ${s.fmt.span(p.s, p.e)}`
      if (p.e <= s.birth) {
        out.push(`${head}: before birth`)
        continue
      }
      const rel = lvl === 1 && s.drawnGlyphs.has(p.id) ? relationSay(s.relation(p)) : ''
      const link = s.linkOf ? linkSay(s.linkOf(p.key), s.x) : ''
      const tail = [link, rel, s.band(p) ?? ''].filter(Boolean).join('; ')
      out.push(tail ? `${head}: ${tail}` : head)
    }
  }
  out.push(stackLine(s))
  out.push(...gocaraLines(s))
  for (const b of s.opt) out.push(...optLines(s, b))
  return out
}

/** An opt-in block's periods in view, each with its link and its band (IN-river §11.3). */
function optLines(s: SpokenInput, b: SpokenOpt): string[] {
  const out: string[] = [b.reading, ...b.notes]
  for (const lvl of [0, 1] as const) {
    if (b.rungs[lvl] === 'mid') {
      out.push(`${b.name} ${LEVEL_IAST[lvl].toLowerCase()}s are below resolution at this zoom; zoom in to list them.`)
      continue
    }
    for (const p of inWindow(b.rows[lvl], s.win)) {
      const head = `${b.name} ${LEVEL_IAST[lvl].toLowerCase()} ${b.title(p)} (${b.path(p)}), ${s.fmt.date(p.s)} to ${s.fmt.date(p.e)}`
      if (p.e <= s.birth) {
        out.push(`${head}: before birth`)
        continue
      }
      const tail = [b.say(p) ?? '', b.band(p) ?? ''].filter(Boolean).join('; ')
      out.push(tail ? `${head}: ${tail}` : head)
    }
  }
  return out
}

function stackLine(s: SpokenInput): string {
  if (!s.stack) return standInText(LABEL.stack, s.failed.has('stack'))
  const { spans, near, chain } = s.stack
  const inView = spans.filter(([a, b]) => b > s.win.start && a < s.win.end)
  if (inView.length) return `All three levels linked to ${s.x}: ${inView.map(([a, b]) => `${chain(a, b)}, ${s.fmt.span(a, b)}`).join('; ')}.`
  if (near && near.sp && near.dir) {
    const [a, b] = near.sp
    const spread = s.stack.spread ? `; within ${s.stack.within} its start can fall ${spreadSay(s.stack.spread)}` : ''
    return `All three levels linked to ${s.x}: none in view; the ${near.dir > 0 ? 'next' : 'last'} is ${chain(a, b)}, ${s.fmt.span(a, b)}${spread} (${stackHint(near.dir, s.stack.singleKeys, 'Shift')}).`
  }
  return `All three levels linked to ${s.x}: none in this life.`
}

function gocaraLines(s: SpokenInput): string[] {
  const out: string[] = []
  const pre = s.win.start < s.birth
  // past the transits' reach the lanes are hatched and state nothing (IN-river §2 Hatch): never said as empty
  const post = s.win.end > s.transitsTo
  const reach = s.fmt.date(s.transitsTo)
  const aft = pre && post ? ` after birth and up to ${reach}` : pre ? ' after birth' : post ? ` up to ${reach}` : ''
  if (pre) out.push(s.win.end <= s.birth ? `Gocara: this view is before birth (${s.fmt.date(s.birth)}); the transits are computed from birth and state nothing here.` : `Gocara: the transits are computed from birth (${s.fmt.date(s.birth)}); before it the lanes are hatched and state nothing.`)
  if (s.win.end <= s.birth) return out
  if (post) out.push(s.win.start >= s.transitsTo ? `Gocara: this view is past the transits' reach (${reach}, 120 years after birth); they are not computed here and state nothing.` : `Gocara: the transits are computed up to ${reach}, 120 years after birth; after it the lanes are hatched and state nothing.`)
  if (s.win.start >= s.transitsTo) return out
  for (const g of ['Ju', 'Sa'] as const) {
    const spans = s.lanes[g]
    if (!spans) {
      out.push(standInText(laneLabel(s.fmt.graha(g)), s.failed.has(g)))
      continue
    }
    const inView = spans.filter((q) => q.end > s.win.start && q.start < s.win.end)
    if (!inView.length) {
      out.push(`${s.fmt.graha(g)} in gocara: no relation to ${s.x} in view${aft}.`)
      continue
    }
    for (const q of inView) {
      const where = q.sign === null ? '' : `in ${s.fmt.sign(q.sign)}, `
      const how = q.kind === 'occupy' ? `transiting ${s.x}` : `aspecting ${s.x}, the ${ord(q.nth ?? 0)} sign from ${s.fmt.graha(g)}`
      out.push(`${s.fmt.graha(g)} in gocara: ${where}${how}, ${s.fmt.date(q.start)} to ${s.fmt.date(q.end)}.`)
    }
  }
  if (!s.bracket) out.push(standInText(LABEL.both, s.failed.has('both')))
  else {
    const dts = s.bracket.filter(([a, b]) => b > s.win.start && a < s.win.end)
    // the rule's provenance said with it (GO3 is always unverified: INSTRUMENTS §1.9, W6)
    out.push(dts.length ? `Double transit (${s.fmt.graha('Ju')} and ${s.fmt.graha('Sa')} both occupy or aspect ${s.x}; ${BOTH_PROVENANCE}): ${dts.map(([a, b]) => `${s.fmt.date(a)} to ${s.fmt.date(b)}`).join('; ')}.` : `No double transit to ${s.x} in view${aft} (${BOTH_PROVENANCE}).`)
  }
  return out
}
