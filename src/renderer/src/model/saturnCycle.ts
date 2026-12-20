/**
 * The Transit view's Saturn cycle (transits §4; plan-final S5: the Sāṛhe Sātī panel lists the raw intervals and the
 * merged span): the lifetime ledger window, how a failed ledger shows, the zones in display order and the timeline
 * geometry.
 * Formatting and layout only (D24): every interval is the engine's `TransitLedger.saturn`.
 *
 * The timeline is the instrument (the raw intervals filled where Saturn is in the zone, each passage's merged span
 * framed round them, now as the Daśā lanes' now pin with what has run faded and what runs outlined, the transit instant
 * a dashed line when the view is not following now); the list beside it is secondary and gives the dates and each
 * passage's status.
 */
import { DateTime } from 'luxon'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import type { PlanetId, SaturnCycle, SaturnMerged, SaturnRaw, TransitCrossing, TransitEvent } from '@shared/types'
import { PIN, nowPin, pinChipBox } from '../shell/timeline'
import { jdToMs, msToJd, wallParts, zoneAt, type ZoneSpec } from './time'

/** The ledger covers the first 80 years from birth (SCOPE ruling 7: "the 80-year transit ledger"). */
export const LEDGER_YEARS = 80
const JULIAN_YEAR_D = 365.25

/**
 * SCOPE ruling 10: a ledger longer than about two years has its own 120 s answer timeout on the engine host
 * (src/engine-host/protocol.ts `LONG_LEDGER_MIN_DAYS`, pinned equal by test/ui/saturnCycle.test.ts) and, ruling 7, the
 * view shows progress while it runs.
 */
export const LONG_LEDGER_DAYS = 2 * JULIAN_YEAR_D

/**
 * The answer timeout the view names when a ledger times out, in seconds (SCOPE ruling 10): a long ledger's own 120 s
 * (src/engine-host/protocol.ts `LONG_LEDGER_TIMEOUT_MS`), else host B's 30 s (`HOST_TIMEOUT_MS.background`), each counted
 * from when the host starts the request's work; pinned equal to the host's by test/ui/saturnCycle.test.ts.
 */
export const LEDGER_TIMEOUT_S = { long: 120, short: 30 } as const

export function ledgerTimeoutS(w: { start: number; end: number }): number {
  return isLongLedger(w) ? LEDGER_TIMEOUT_S.long : LEDGER_TIMEOUT_S.short
}

/** The indeterminate progress bar's name and visible words while the full ledger runs (SCOPE ruling 7's words). */
export const LEDGER_PROGRESS_TEXT = `Computing the ${LEDGER_YEARS}-year transit ledger…`

/** Whether the window is the ledger's whole span from the birth (false: the bundled ephemeris cuts it short). */
export function ledgerFull(birthJd: number, w: { start: number; end: number }): boolean {
  return w.start === birthJd && w.end - w.start >= LEDGER_YEARS * JULIAN_YEAR_D - 1e-6
}

/**
 * The progress bar's name and words for one window, in every case (U5 converge-2): the 80-year ledger's, or, where the
 * ephemeris ends inside the 80 years, the span the ledger actually covers (never "80 years" for a shorter one).
 */
export function ledgerProgressText(birthJd: number, w: { start: number; end: number }): string {
  return ledgerFull(birthJd, w) ? LEDGER_PROGRESS_TEXT : 'Computing the transit ledger to the ephemeris\u2019s end…'
}

/** The panel's span in words: birth to 80 years, or to the ephemeris's end where it cuts the window. */
export function ledgerSpanText(birthJd: number, w: { start: number; end: number }): string {
  return ledgerFull(birthJd, w) ? `birth to ${LEDGER_YEARS} years` : 'birth to the ephemeris\u2019s end'
}

/**
 * The note the DISPUTED gocara rule for the nodes carries when it is chosen (transits §1.5 `UNVERIFIED_RULE`, §5.2,
 * §11.4; SCOPE ruling 1), verbatim. Shown beside the gocara table only under `transits.gochara.nodes = 'asSaturn'`.
 */
export const AS_SATURN_NOTE = 'Gocara of Rāhu and Ketu as Saturn (3rd, 6th, 11th from the Moon): no verse for it located; Phaladīpikā 26.2 judges the nodes like the Sun (3rd, 6th, 10th, 11th).'

/** The setting whose `UNVERIFIED_RULE` the gocara panel shows (so the ledger's list does not repeat it). */
export const AS_SATURN_SETTING = 'transits.gochara.nodes'

/** The ledger window: birth to 80 years after it, inside the bundled ephemeris (astro-core §1.3.1). Null if empty. */
export function ledgerWindow(birthJd: number): { start: number; end: number } | null {
  const start = Math.max(birthJd, JD_UT_MIN)
  const end = Math.min(start + LEDGER_YEARS * JULIAN_YEAR_D, JD_UT_MAX)
  return end > start ? { start, end } : null
}

/**
 * The transit events table's window (plan-final S5: "ledger rows for a 2-year window"; transits §3): two Julian years
 * from `dayStart`, the first instant of the transit date on the display clock (`dayStartJd`), inside the bundled
 * ephemeris; null if empty. Exactly two years, so never a long ledger (`isLongLedger`): host B's 30 s bounds it. (U5 f2
 * #9: it began at 00:00 UT of the instant's UT date, so in India before 05:30 the window, and its note "from the transit
 * date", began on the day before the date the view shows.)
 */
export const EVENT_YEARS = 2

export function eventWindow(dayStart: number): { start: number; end: number } | null {
  const start = Math.max(dayStart, JD_UT_MIN)
  const end = Math.min(start + EVENT_YEARS * JULIAN_YEAR_D, JD_UT_MAX)
  return end > start ? { start, end } : null
}

/**
 * 00:00 of the civil date an instant falls on, on clock `z` (the first instant of that date where the clock skips
 * midnight), as a JD (calendar arithmetic only, D24).
 */
export function dayStartJd(jd: number, z: ZoneSpec): number {
  const p = wallParts(jd, z)
  const at = zoneAt(z, jdToMs(jd))
  const date = { year: p.year, month: p.month, day: p.day }
  const ms = at.kind === 'iana' ? DateTime.fromObject(date, { zone: at.zone }).toMillis() : DateTime.fromObject(date, { zone: 'UTC' }).toMillis() - at.offsetMinutes * 60_000
  return msToJd(ms)
}

/**
 * The words after a crossing that is made against its graha's mean direction (the ledger's `contrary`, transits §3.4):
 * the Sun to Saturn moving back, Rāhu and Ketu moving forward; nothing for a crossing in the mean direction (U5 f2 #8:
 * read from `motion`, every Rāhu and Ketu crossing said "moving back", their own mean motion).
 */
export function contraryWords(e: Pick<TransitCrossing, 'body' | 'contrary'>): string | null {
  if (!e.contrary) return null
  return e.body === 'Ra' || e.body === 'Ke' ? 'moving forward' : 'moving back'
}

/** Which of the window's events the table shows: every graha, all but the Moon (her ~1000 crossings), or one graha. */
export type EventBodies = 'all' | 'noMoon' | PlanetId
export type EventKinds = 'all' | TransitEvent['kind']

/** The ledger's events the table lists, in the ledger's order (D24: a selection, never a computation). */
export function eventRows(events: readonly TransitEvent[], bodies: EventBodies, kinds: EventKinds): TransitEvent[] {
  return events.filter((e) => (bodies === 'all' || (bodies === 'noMoon' ? e.body !== 'Mo' : e.body === bodies)) && (kinds === 'all' || e.kind === kinds))
}

/** An event's kind in words (no raw enum on screen, plan-final S5). */
export const EVENT_KIND_WORDS: Readonly<Record<TransitEvent['kind'], string>> = { sign: 'sign', nakshatra: 'nakṣatra', station: 'station' }

export function isLongLedger(w: { start: number; end: number }): boolean {
  return w.end - w.start > LONG_LEDGER_DAYS
}

/**
 * How a failed ledger request shows (its error read `CODE: message`, api.ts `errorDetail`, as the Transit view's
 * ledger request rethrows it): CANCELLED is silent
 * (a newer request or the host's shutdown superseded it; nothing failed), TIMEOUT is an error with Try again (SCOPE
 * ruling 10: 120 s for a ledger longer than two years, host B's 30 s for a shorter one, each counted from when the host
 * starts the request's work, `ledgerTimeoutS`), anything else an error with Try again.
 */
export type LedgerFailure = 'cancelled' | 'timeout' | 'other'

export function ledgerFailure(error: string): LedgerFailure {
  if (/^CANCELLED:/.test(error)) return 'cancelled'
  if (/^TIMEOUT:/.test(error)) return 'timeout'
  return 'other'
}

/** The words after the code (`TIMEOUT: The calculation did not finish within 120 s` → the sentence). */
export function failureMessage(error: string): string {
  const m = /^[A-Z_]+: (.*)$/s.exec(error)
  return (m ? m[1]! : error).trim()
}

export type ZoneKey = 'sadeSati' | 'ashtama' | 'kantaka' | 'dhaiya'

/** The four zones in display order, each with its name in both scripts and the name's language (DESIGN I8). */
export const ZONES: readonly { key: ZoneKey; iast: string; deva: string; langLatn: string; langDeva: string }[] = [
  // Sāṛhe Sātī and Ḍhaiyā are Hindi words (seven and a half; two and a half), Aṣṭama and Kaṇṭaka Sanskrit terms. The
  // flap ढ़ of साढ़े is ṛh (ISO 15919, the scheme the app uses for letters IAST lacks; SCOPE C79), so the Latin form and
  // the Devanagari spell one word.
  { key: 'sadeSati', iast: 'Sāṛhe Sātī', deva: 'साढ़े साती', langLatn: 'hi-Latn', langDeva: 'hi' },
  { key: 'ashtama', iast: 'Aṣṭama', deva: 'अष्टम', langLatn: 'sa-Latn', langDeva: 'sa-Deva' },
  { key: 'kantaka', iast: 'Kaṇṭaka', deva: 'कण्टक', langLatn: 'sa-Latn', langDeva: 'sa-Deva' },
  { key: 'dhaiya', iast: 'Ḍhaiyā', deva: 'ढैया', langLatn: 'hi-Latn', langDeva: 'hi' },
]

/** Sāṛhe Sātī's phases (transits §4.3, AS-SS: rising, peak, setting on the 12th, 1st and 2nd sign from the Moon). */
export const PHASE_WORDS: Readonly<Record<1 | 2 | 3, string>> = { 1: 'rising', 2: 'peak', 3: 'setting' }

/** `4th`, `8th`, `12th`: an English ordinal (house counts). */
export function ordinal(n: number): string {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/** The raw intervals of one passage: those inside its merged span (transits §4.2). */
export function rawsOf(span: Pick<SaturnMerged, 'start' | 'end'>, raw: readonly SaturnRaw[]): SaturnRaw[] {
  return raw.filter((r) => r.start >= span.start && r.end <= span.end)
}

/**
 * The houses Saturn holds in one passage, in order of first entry (Kaṇṭaka, Ḍhaiyā: one per passage; Sāṛhe Sātī's are
 * its phases). Empty under the degree-window basis (no sign, no house).
 */
export function passageHouses(span: Pick<SaturnMerged, 'start' | 'end'>, raw: readonly SaturnRaw[]): number[] {
  const out: number[] = []
  for (const r of rawsOf(span, raw)) if (r.house !== null && !out.includes(r.house)) out.push(r.house)
  return out
}

/** One zone's passages that meet the window, with their raw intervals (all of them: those outside the window too). */
export function zonePassages(cycle: SaturnCycle, key: ZoneKey, w: { start: number; end: number }): { span: SaturnMerged; raw: SaturnRaw[] }[] {
  const z = cycle[key]
  return z.merged.filter((m) => m.start < w.end && m.end > w.start).map((m) => ({ span: m, raw: rawsOf(m, z.raw) }))
}

/**
 * A passage's status in the list, in the Daśā tree's Status grammar (I4: past is a fade plus the word "past"): run out
 * (its last exit at or before now), running (now inside its merged span, retrograde gaps included), or to come.
 */
export function passageStatus(span: Pick<SaturnMerged, 'start' | 'end'>, now: number): 'past' | 'running' | 'future' {
  return span.end <= now ? 'past' : span.start <= now ? 'running' : 'future'
}

// ---------------------------------------------------------------------------------------------------
// Timeline geometry
// ---------------------------------------------------------------------------------------------------

/**
 * The timeline's metrics (px): the axis row, then one 14 px row per zone, 4 px apart. `IN_BASE`: a bar label's baseline
 * below its row's top. `NOW_PX`: the now label (600, the Daśā lanes' `now` label, dashas.css `.now-t`). `CLEAR`: what
 * keeps an axis label from the next (§4.7 rule 9) and a year tick from the pin's head (rule 3). The year ticks, the
 * instant's date, the phase and house figures (`LABEL_PX`) and the zone names (`NAME_PX`) are at the 10 px floor
 * (SCOPE I4, DESIGN §2.2; were 9.5): a figure's ink (7.37 px tall at 10 px in the bundled Inter) on the 10.5 baseline
 * stands 3.1 px under the row's top and 3.4 over its foot.
 */
export const ST = { AXIS_Y: 10, Y0: 18, ROW_H: 14, GAP: 4, LABEL_PX: 10, NAME_PX: 10, NAME_GAP: 10, IN_PAD: 2, TICK_GAP: 8, IN_BASE: 10.5, NOW_PX: 10, CLEAR: 4 } as const

export interface SatRowIn {
  key: ZoneKey
  /** The zone's name as drawn, and its measured width at ST.NAME_PX. */
  name: string
  nameW: number
  passages: { span: Pick<SaturnMerged, 'start' | 'end' | 'openStart' | 'openEnd'>; raw: Pick<SaturnRaw, 'start' | 'end' | 'phase' | 'house'>[] }[]
}

export interface SatTimelineIn {
  width: number
  start: number
  end: number
  rows: readonly SatRowIn[]
  /** Now: the pin, its axis label (`nowLabel`, `now 2026-12`), and what has run (past) and what runs (current). */
  now: number
  nowLabel: string
  /**
   * The transit instant when the view is not following now (the view's cursor), else null: a dashed line with its date
   * (`atLabel`) on the axis, where it stands clear of the pin.
   */
  at: number | null
  atLabel: string
  /** Calendar years: the instant each begins on the display clock, and the year's label as drawn. */
  yearStart: (year: number) => number
  yearOf: (jd: number) => number
  yearLabel: (year: number) => string
  measure: (text: string, px: number, weight: 400 | 500 | 600) => number
}

/** A text box [x0, y0, x1, y1]. */
export type SatBox = [number, number, number, number]

export interface SatBar {
  x: number
  w: number
  /** Sāṛhe Sātī's phase (1, 2, 3), else null. */
  phase: 1 | 2 | 3 | null
  house: number | null
  /** Run out before now (faded), and running now (outlined: `cur`, the 1 px accent outline `.cur-o`, §4.7 rule 2). */
  past: boolean
  cur: { x: number; w: number } | null
  /**
   * The phase or house written inside when it fits with ST.IN_PAD clear either side (at 600 in the running bar, as the
   * Daśā lanes' current key); else null. `box`: its ink box; `chip`: the knock-out chip in the bar's own fill where the
   * now pin's stem would cross it (§4.7 rule 3, `pinChipBox`), else null.
   */
  label: { x: number; text: string; weight: 500 | 600; box: SatBox; chip: SatBox | null } | null
  /**
   * The interval runs on past the window's start or end (its start before the window's, its end after it): the bar has
   * no rim on that side, whatever its width, as its passage's frame (U5 q1: a 4 px Kaṇṭaka sliver cut by the birth kept
   * its own left rim and read as a passage beginning at the window's edge). `dash`: the rim's stroke-dasharray that
   * leaves the cut sides out (a rect's outline runs top, right, bottom, left from its top-left corner), else null.
   */
  cutL: boolean
  cutR: boolean
  dash: string | null
}

/**
 * The dash pattern of a bar's rim with its cut sides left out (`SatBar.dash`), for a `w` × `h` rect: its outline runs
 * from the top-left corner along the top (w), the right (h), the bottom (w) and the left (h). Null when neither is cut.
 */
export function rimDash(w: number, h: number, cutL: boolean, cutR: boolean): string | null {
  const f = (x: number): string => String(Math.round(x * 1000) / 1000)
  if (cutL && cutR) return `${f(w)} ${f(h)}`
  if (cutL) return `${f(2 * w + h)} ${f(h)}`
  if (cutR) return `${f(w)} ${f(h)} ${f(w + h)} 0`
  return null
}

export interface SatFrame {
  x: number
  w: number
  /** The passage runs on past the window's start or end: the frame is open on that side. */
  cutL: boolean
  cutR: boolean
  /** The passage ended before now. */
  past: boolean
}

export interface SatTimeline {
  W: number
  H: number
  /** The plot's left edge (after the names) and right edge. */
  x0: number
  x1: number
  rows: { key: ZoneKey; y: number; name: string; frames: SatFrame[]; bars: SatBar[] }[]
  /**
   * Year ticks; a tick whose centred label would leave the plot, or come within ST.CLEAR of the now or the instant
   * label, keeps its line and drops the label (null). `y1`: where its line starts (the lanes' top, not above it, where it
   * would come within ST.CLEAR of the pin's head).
   */
  ticks: { x: number; label: string | null; lx: number; y1: number }[]
  /** The now pin (shell/timeline `nowPin`, over every lane) and its label centred over the head, or null outside the window. */
  now: { x: number; d: string; x0: number; x1: number; label: { x: number; text: string; w: number } } | null
  /** The instant's dashed line, broken round the bar labels it would cross, with its date over it (null where it would meet the now label). */
  at: { x: number; pieces: [number, number][]; label: { x: number; text: string; w: number } | null } | null
  /** Layout faults (an overlap or a label out of bounds); [] when clean. */
  errors: string[]
}

/** An ink box for text whose baseline is y (cap height .74 em + 1 px, as `labelChipBox` takes it). */
const inkBox = (x: number, y: number, w: number, px: number): SatBox => [x, y - px * 0.74 - 1, x + w, y + 1]
const meets = (a: SatBox, b: SatBox, pad = 0): boolean => a[0] < b[2] + pad && b[0] < a[2] + pad && a[1] < b[3] + pad && b[1] < a[3] + pad

/**
 * Lays the zones out on one time axis. Each raw interval is a filled bar (Sāṛhe Sātī's in its phase's tone, with the
 * phase number inside where it fits; the others with their house), each passage's merged span a frame round its bars,
 * open where it runs past the window. Year ticks every 10 years, or 20 or 40 where 10 would crowd their labels (a label
 * is centred on its tick and ST.TICK_GAP clear of the next; one that would leave the plot is dropped, its tick kept).
 * Bars and frames are clipped to the window, and neither has a rim on a side the window cuts (`cutL`, `cutR`); a bar
 * narrower than 1 px is drawn 1 px wide so a short re-entry still shows.
 *
 * Now in the Daśā lanes' grammar (DESIGN §4.7 rules 2, 3, 9, 11; I4): the now pin over every lane with `now 2026-12`
 * in the accent over its head, the year labels that would meet it dropped; the running bar outlined (`.cur-o`), what
 * has run faded. The transit instant, when the view is not following now, is a dashed line with its date.
 */
export function layoutSaturnTimeline(i: SatTimelineIn): SatTimeline {
  const errors: string[] = []
  const W = Math.max(0, Math.floor(i.width))
  const x0 = Math.ceil(Math.max(0, ...i.rows.map((r) => r.nameW)) + ST.NAME_GAP)
  const x1 = W - 1
  const span = i.end - i.start
  const xOf = (jd: number): number => x0 + ((Math.min(i.end, Math.max(i.start, jd)) - i.start) / span) * (x1 - x0)
  const digits = (n: number | null): string => (n === null ? '' : String(n))
  const top = ST.Y0
  const bot = ST.Y0 + i.rows.length * (ST.ROW_H + ST.GAP) - ST.GAP
  // The pin: an integer pixel boundary at the stem's centre, so its 2 px stem is crisp (shell/timeline `nowPin`).
  const nx = i.now >= i.start && i.now < i.end ? Math.round(xOf(i.now)) : null
  const pin = nx === null ? null : nowPin(nx, top, bot)
  const rows = i.rows.map((r, k) => {
    const y = ST.Y0 + k * (ST.ROW_H + ST.GAP)
    const frames: SatFrame[] = []
    const bars: SatBar[] = []
    for (const p of r.passages) {
      if (p.span.end <= i.start || p.span.start >= i.end) continue
      const a = xOf(p.span.start)
      const b = xOf(p.span.end)
      frames.push({ x: a, w: Math.max(1, b - a), cutL: p.span.start < i.start, cutR: p.span.end > i.end, past: p.span.end <= i.now })
      for (const q of p.raw) {
        if (q.end <= i.start || q.start >= i.end) continue
        const qa = xOf(q.start)
        const qw = Math.max(1, xOf(q.end) - qa)
        const running = q.start <= i.now && i.now < q.end
        // The outline on the bar's own pixel edges, inside them (the frame's edges are the same rows of pixels).
        const ra = Math.round(qa)
        const cur = running ? { x: ra + 0.5, w: Math.max(1, Math.round(qa + qw) - ra - 1) } : null
        const text = r.key === 'sadeSati' ? digits(q.phase) : digits(q.house)
        const weight = running ? 600 : 500
        const tw = text ? i.measure(text, ST.LABEL_PX, weight) : 0
        let label: SatBar['label'] = null
        if (text && qw >= tw + 2 * ST.IN_PAD) {
          const lx = qa + qw / 2
          const box = inkBox(lx - tw / 2, y + ST.IN_BASE, tw, ST.LABEL_PX)
          const chip = pin && pinChipBox(pin, lx - tw / 2, y + ST.IN_BASE, tw, ST.LABEL_PX)
          label = { x: lx, text, weight, box, chip: chip ?? null }
        }
        const cutL = q.start < i.start
        const cutR = q.end > i.end
        bars.push({ x: qa, w: qw, phase: q.phase, house: q.house, past: q.end <= i.now, cur, label, cutL, cutR, dash: rimDash(qw, ST.ROW_H - 1, cutL, cutR) })
      }
    }
    return { key: r.key, y, name: r.name, frames, bars }
  })
  // The axis row's reserved labels: now over the pin's head (rule 3: centred on it, kept inside the drawing), then the
  // instant's date over its line where it stays ST.CLEAR from the now label.
  const nowW = i.measure(i.nowLabel, ST.NOW_PX, 600)
  const nowLab = nx === null ? null : { x: Math.min(Math.max(nx, nowW / 2), W - nowW / 2), text: i.nowLabel, w: nowW }
  const reserved: [number, number][] = nowLab ? [[nowLab.x - nowW / 2, nowLab.x + nowW / 2]] : []
  let at: SatTimeline['at'] = null
  if (i.at !== null && i.at >= i.start && i.at <= i.end) {
    const ax = Math.round(xOf(i.at)) + 0.5
    // Drawn where it stands clear of the pin's head; nearer, the pin marks the same time.
    if (nx === null || Math.abs(ax - nx) >= PIN.head / 2 + 2) {
      // Broken round each bar label it would cross (§4.7 rule 1: no stroke crosses text).
      const cuts = rows
        .flatMap((r) => r.bars.map((b) => b.label?.box))
        .filter((b): b is SatBox => !!b && ax + 0.5 > b[0] - 1 && ax - 0.5 < b[2] + 1)
        .map((b) => [b[1] - 1, b[3] + 1] as [number, number])
        .sort((a, b) => a[0] - b[0])
      const pieces: [number, number][] = []
      let y = top - 3
      for (const [a, b] of cuts) {
        if (a > y) pieces.push([y, a])
        y = Math.max(y, b)
      }
      if (y < bot) pieces.push([y, bot])
      const aw = i.measure(i.atLabel, ST.LABEL_PX, 500)
      const alx = Math.min(Math.max(ax, aw / 2), W - aw / 2)
      const free = !reserved.some(([a, b]) => alx + aw / 2 > a - ST.CLEAR && alx - aw / 2 < b + ST.CLEAR)
      at = { x: ax, pieces, label: free ? { x: alx, text: i.atLabel, w: aw } : null }
      if (free) reserved.push([alx - aw / 2, alx + aw / 2])
    }
  }
  // Year ticks: the first step whose labels keep ST.TICK_GAP apart (a label leaving [x0, x1] is dropped, not moved off
  // its tick); then a label within ST.CLEAR of a reserved one is dropped (rule 9), its tick kept, and a tick within
  // ST.CLEAR of the pin's head starts at the lanes' top (rule 3).
  const y0 = i.yearOf(i.start)
  const y1 = i.yearOf(i.end)
  let ticks: SatTimeline['ticks'] = []
  for (const step of [10, 20, 40]) {
    const cand: SatTimeline['ticks'] = []
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) {
      const jd = i.yearStart(y)
      if (jd < i.start || jd > i.end) continue
      const text = i.yearLabel(y)
      const x = xOf(jd)
      const w = i.measure(text, ST.LABEL_PX, 500)
      const lx = x - w / 2
      cand.push({ x, label: lx >= x0 && lx + w <= x1 ? text : null, lx, y1: top - 3 })
    }
    const shown = cand.filter((t) => t.label !== null)
    const fits = shown.every((t, k) => {
      const next = shown[k + 1]
      return !next || t.lx + i.measure(t.label!, ST.LABEL_PX, 500) + ST.TICK_GAP <= next.lx
    })
    if (fits && shown.length >= 2) {
      ticks = cand
      break
    }
  }
  ticks = ticks.map((t) => {
    const w = t.label === null ? 0 : i.measure(t.label, ST.LABEL_PX, 500)
    const hit = t.label !== null && reserved.some(([a, b]) => t.lx + w > a - ST.CLEAR && t.lx < b + ST.CLEAR)
    const nearHead = nx !== null && Math.abs(Math.round(t.x) + 0.5 - nx) < PIN.head / 2 + ST.CLEAR
    return { ...t, label: hit ? null : t.label, y1: nearHead ? top : t.y1 }
  })
  if (!ticks.some((t) => t.label !== null) && y1 - y0 >= 40) errors.push('no year step fits its labels')
  for (const r of rows)
    for (const b of r.bars)
      if (b.label) {
        const w = i.measure(b.label.text, ST.LABEL_PX, b.label.weight)
        if (b.label.x - w / 2 < b.x + ST.IN_PAD - 1e-6 || b.label.x + w / 2 > b.x + b.w - ST.IN_PAD + 1e-6) errors.push(`${r.key}: label ${b.label.text} outside its bar`)
        // Rule 3: the stem crosses no label off its chip.
        if (pin && !b.label.chip && pin.x1 + 1 > b.label.box[0] && pin.x0 - 1 < b.label.box[2]) errors.push(`${r.key}: now pin crosses ${b.label.text}`)
      }
  // Rules 3, 4: the axis row's labels apart, inside the drawing, and clear of the pin's head.
  const axis: { s: string; box: SatBox }[] = [
    ...(nowLab ? [{ s: nowLab.text, box: inkBox(nowLab.x - nowLab.w / 2, ST.AXIS_Y, nowLab.w, ST.NOW_PX) }] : []),
    ...(at?.label ? [{ s: at.label.text, box: inkBox(at.label.x - at.label.w / 2, ST.AXIS_Y, at.label.w, ST.LABEL_PX) }] : []),
    ...ticks.filter((t) => t.label !== null).map((t) => ({ s: t.label!, box: inkBox(t.lx, ST.AXIS_Y, i.measure(t.label!, ST.LABEL_PX, 500), ST.LABEL_PX) })),
  ]
  axis.forEach((a, k) => {
    if (a.box[0] < -1e-6 || a.box[2] > W + 1e-6 || a.box[1] < 0) errors.push(`axis: ${a.s} leaves the drawing`)
    for (const b of axis.slice(k + 1)) if (meets(a.box, b.box)) errors.push(`axis: ${a.s} meets ${b.s}`)
    if (nx !== null && meets(a.box, [nx - PIN.head / 2, top - PIN.over, nx + PIN.head / 2, top - PIN.over + PIN.headH], 3 - 1e-6)) errors.push(`axis: ${a.s} within 3 px of the now pin's head`)
  })
  // The drawing's foot: the pin's tail (rule 3: it stays in the SVG).
  const H = bot + PIN.over
  return { W, H, x0, x1, rows, ticks, now: pin && nowLab ? { x: nx!, d: pin.d, x0: pin.x0, x1: pin.x1, label: nowLab } : null, at, errors }
}
