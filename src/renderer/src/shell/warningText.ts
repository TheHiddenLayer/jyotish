/**
 * The banner's words (shell/WarningBanner.tsx; DOM-free for test/ui/shell.test.ts):
 * - TIME_AMBIGUOUS and TIME_NONEXISTENT are worded from the chart's own time resolution (the entered wall time, the zone
 *   as people say it, the offset used and the other one), because the engine's message carries machine instants; any
 *   other warning is the engine's message, its apostrophes and quotes typographic (`curly`: `Saturn's part` →
 *   `Saturn’s part`), as Compare and the Pañcāṅga notes print the engine's notes;
 * - one banner entry per warning code (`groupWarnings`): notes that share a code but say different things (the four
 *   SUNRISE_POLAR notes of a polar day, one per module, unknown-time §10.3) are listed under one head: the cause they
 *   all state, in the engine's words, else their count (`groupHead`), never the code;
 * - the numbers of every message in the display's numerals (`messageNumerals`), identifiers kept as written.
 * Formatting only (D24).
 */
import { citedNumerals, toNumerals, type Numerals } from '@shared/format'
import type { ChartResult, ChartWarning } from '@shared/types'
import { isoDate, plural } from '../model/format'
import { formatOffset } from '../model/time'
import { curly } from './defaultsText'

const pad2 = (n: number): string => String(n).padStart(2, '0')

/**
 * A zone as people say it: the city of its IANA id (`America/New_York` → `New York time`,
 * `America/Argentina/Buenos_Aires` → `Buenos Aires time`). An id without a city (`Etc/GMT+5`, `EST5EDT`) uses ICU's
 * generic name for it (`Eastern Time`), else the id itself. The id stays available as the run's title.
 */
export function zoneSpoken(id: string): string {
  const parts = id.split('/')
  const city = parts.length > 1 && parts[0] !== 'Etc' ? parts[parts.length - 1]! : null
  if (city) return `${city.replace(/_/g, ' ')} time`
  try {
    const n = new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'longGeneric' }).formatToParts(0).find((p) => p.type === 'timeZoneName')?.value
    if (n && !/^GMT/.test(n)) return n
  } catch {
    // An id ICU does not know: the id itself.
  }
  return id
}

/** A run of a banner sentence; a zone run carries its IANA id as `title`. */
export interface WarningRun {
  text: string
  title?: string
}

/**
 * The banner's sentence for a warning, as runs: TIME_AMBIGUOUS / TIME_NONEXISTENT from the chart's time resolution
 * (the wall time, the zone as people say it, the offset used and the other candidate); anything else the engine's
 * message with typographic apostrophes and quotes (`curly`; the engine writes angles with ′ and ″, never an ASCII mark,
 * so no prime is turned). The banner and the ⓘ popover both print a note through here, so neither prints `Saturn's`.
 * Formatting only (D24).
 */
export function warningRuns(chart: Pick<ChartResult, 'input' | 'time'>, w: Pick<ChartWarning, 'code' | 'message'>): WarningRun[] {
  const { input, time } = chart
  const used = time.offsetMinutes
  if ((w.code !== 'TIME_AMBIGUOUS' && w.code !== 'TIME_NONEXISTENT') || used === null || !time.zone) return [{ text: curly(w.message) }]
  const dt = input.dateTime
  const sec = Math.floor(dt.second)
  const wall = `${pad2(dt.hour)}:${pad2(dt.minute)}${sec ? `:${pad2(sec)}` : ''}`
  const day = isoDate(dt)
  const offsets = w.code === 'TIME_AMBIGUOUS' ? time.candidates.map((c) => c.offsetMinutes) : time.gap ? [time.gap.offsetBefore, time.gap.offsetAfter] : []
  const other = offsets.find((o) => Math.abs(o - used) > 1e-6)
  const tail = `${formatOffset(used)} was used${other !== undefined ? `; the other reading is ${formatOffset(other)}` : ''}.`
  const zone: WarningRun = { text: zoneSpoken(time.zone), title: time.zone }
  if (w.code === 'TIME_AMBIGUOUS') return [{ text: `${wall} ` }, zone, { text: ` happened twice on ${day}. ${tail}` }]
  const g = time.gap
  const jump = g ? ` Clocks jumped from ${g.wallBefore.slice(11, 16)} to ${g.wallAfter.slice(11, 16)}.` : ''
  return [{ text: `${wall} ` }, zone, { text: ` did not occur on ${day}.${jump} ${tail}` }]
}

/** The banner's sentence as plain text (warningRuns joined). */
export function warningText(chart: Pick<ChartResult, 'input' | 'time'>, w: Pick<ChartWarning, 'code' | 'message'>): string {
  return warningRuns(chart, w)
    .map((r) => r.text)
    .join('')
}

/** The notes of one warning code, in the order the engine gave them (the first note's position orders the groups). */
export interface WarningGroup<W extends Pick<ChartWarning, 'code'>> {
  code: string
  notes: W[]
}

/**
 * The banner's entries: one per warning code (unknown-time §10.3, §16 U1b/S1 acceptance: Tromsø 2026-12-07 12:00 shows
 * one SUNRISE_POLAR entry with its four notes, not four). The engine keeps same-code notes that differ, because each
 * names what its own module did not compute; grouping keeps every note and its order.
 */
export function groupWarnings<W extends Pick<ChartWarning, 'code'>>(list: readonly W[]): WarningGroup<W>[] {
  const out: WarningGroup<W>[] = []
  const at = new Map<string, WarningGroup<W>>()
  for (const w of list) {
    const g = at.get(w.code)
    if (g) g.notes.push(w)
    else {
      const ng = { code: w.code, notes: [w] }
      at.set(w.code, ng)
      out.push(ng)
    }
  }
  return out
}

/** A note as its group's head reads it: its code and the engine's message. */
type GroupNote = Pick<ChartWarning, 'code' | 'message'>

/**
 * The cause a note states: the clause after its message's first ': ', up to the ' (' of a parenthesis, the end of a
 * sentence ('. ') or the closing '.', or null when it states none. Every `SUNRISE_POLAR` note of a chart is worded
 * "<what is not computed>: <cause>." (panchanga §7, after jaimini-misc §8.7, §9.4 and strength §B3.0, whose note adds a
 * parenthesis of what needs the missing event), so notes with the same cause state the same clause, word for word.
 */
function noteCause(message: string): string | null {
  const at = message.indexOf(': ')
  if (at < 0) return null
  const tail = message.slice(at + 2)
  const end = tail.search(/ \(|\. |\.$/)
  const cause = end < 0 ? tail : tail.slice(0, end)
  return cause === '' ? null : cause
}

/**
 * The cause the head of a code's notes states (and each note then drops), or null: then the group is headed by its
 * count alone (`2 related notes`) and every note is kept whole; a code is never shown.
 *
 * `SUNRISE_POLAR` notes are worded with their cause (`noteCause`). When every note states the same one, it is the
 * head, in the engine's own words (W4: no renderer copy of the cause; if the engine rewords it, the head follows):
 * `This Vedic day has no sunrise at this place` (Tromsø 2026-12-07 12:00), `… no next sunrise …` (Tromsø 1990-11-23
 * 22:00, which kept its sunrise). Notes that lack different events state different causes, so they are counted, each
 * with its own cause. No other code words its notes so; they are counted.
 */
function groupCause(code: string, notes: readonly GroupNote[]): string | null {
  if (code !== 'SUNRISE_POLAR') return null
  const causes = notes.map((w) => noteCause(w.message))
  const first = causes[0]
  return first !== null && first !== undefined && causes.every((c) => c === first) ? first : null
}

/** The head of a group of two notes or more, and the cause each of its notes drops (`groupNote`). */
export interface GroupHead {
  /** What the notes share (`This Vedic day has no sunrise at this place`), else the count (`2 related notes`). */
  text: string
  /** The number of notes beside a head that says what they share (`4 notes`), else ''. */
  count: string
  /** The clause each note's message states and the head now says for all of them, as the engine wrote it, or null. */
  cause: string | null
}

/**
 * The head of a group of ≥ 2 notes: the cause they all state (`groupCause`), capitalised, with its apostrophes and
 * numbers as a note's are (`curly`, `messageNumerals`), and the count; else the count alone. In the display's numerals.
 */
export function groupHead(code: string, notes: readonly GroupNote[], numerals: Numerals): GroupHead {
  const n = notes.length
  const cause = groupCause(code, notes)
  if (cause === null) return { text: toNumerals(plural(n, 'related note'), numerals), count: '', cause: null }
  return { text: messageNumerals(curly(cause.charAt(0).toUpperCase() + cause.slice(1)), numerals), count: toNumerals(plural(n, 'note'), numerals), cause }
}

/**
 * A grouped note's message without the cause its head states (`groupHead` `cause`), so the notes under the head say
 * only what each module did not compute: "Gulika, Māndi, … are not computed: this Vedic day has no sunrise at this
 * place." reads "Gulika, Māndi, … are not computed." A "need it" whose "it" was the event the cause says is missing
 * names that event in the cause's own words ("Tribhāga, Vāra and Horā bala need the sunrise"). A message that does not
 * state the cause as a whole clause, or whose rest would still point back at the dropped cause ("it", "them"), is
 * kept whole (a day record's §15.0.2 note, "No sunrise at this place for 2026-12-07: …"). Formatting only.
 */
export function groupNote(message: string, cause: string | null): string {
  if (cause === null) return message
  const at = message.indexOf(`: ${cause}`)
  if (at < 0) return message
  let rest = message.slice(at + cause.length + 2)
  if (!/^( \(|\.|$)/.test(rest)) return message
  const event = /\bhas no (.+) at this place$/.exec(cause)?.[1]
  if (event !== undefined) rest = rest.replace(/^( \([^)]*?\bneeds?) it\)/, `$1 the ${event})`)
  return /(?<![\p{L}\p{N}])(?:it|them)(?![\p{L}\p{N}])/u.test(rest) ? message : message.slice(0, at) + rest
}

/**
 * Every number of a message in the display's numerals (display §4.4): each run of digits (with its decimal or clock
 * separators: `0.81`, `05:30`, `2021-11-07`). Identifiers keep their digits, as the status bar keeps the versions: a run
 * joined to a letter before it (`D9`, `D108`), a dotted version (`2.10.04`, `0.2.0`) and a tzdata release (`2025b`).
 * A citation keeps its Latin digits as printed (`BPHS 32.13-17`, `Phaladīpikā ch. 3`, `PD 15.1 against 15.5`). This is
 * ruling C23's one shared helper (`@shared/format` `citedNumerals`), under the name the warnings' callers import; the
 * shell's own pattern, the union of the app's three, became that helper's.
 */
export const messageNumerals = citedNumerals
