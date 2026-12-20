/**
 * Daśā view model (DESIGN §5 Daśā explorer, §4.7 lanes audit; display §8.2, §9.6; docs/spec/redesign/U4.md). Every
 * boundary is the engine's (D24): this module only looks periods up by the half-open rule start ≤ t < end, lays the
 * engine's dates out on lanes and names what it finds. Nothing here computes a daśā date, a balance or a sensitivity.
 */
import { DURATION_EPSILON_DAYS, calendarAge, dayIndex, formatClockDuration, formatDashaPeriodDuration, formatDays, formatTruncated, formatYmd, toNumerals, wallPartsAt, ymdFromYears, zoneOffsetMs, type CalendarDiff, type DashaPeriodSpan, type Numerals, type WallParts, type WallZone } from '@shared/format'
import { dashaYearModel } from '@shared/settings/dasha'
import { DIGNITY_NAMES } from '@shared/constants'
import type { CalcSettings, ChartResult, ChartWarning, CompoundRelation, DashaKey, DashaPeriod, DashaSystem, DashaTree, ExpandDashaRequest, PointId, YoginiName } from '@shared/types'
import { PIN, nowPin, r1, type Measure } from '../shell/timeline'
import { LEVEL_NAMES, YOGINI_PLANET, pointName, signName, yoginiLabel, type LabelMode } from './names'
import { ITEMS as DASHA_SETTING_ITEMS } from './settingsMeta/dasha'

/** display §8.2: current period is start ≤ now < end. */
export function isCurrentPeriod(p: Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>, now: number): boolean {
  return p.startJdUt <= now && now < p.endJdUt
}

export function findCurrent<T extends Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>>(periods: readonly T[], now: number): T | null {
  for (const p of periods) if (isCurrentPeriod(p, now)) return p
  return null
}

/** Running path from MD down to the deepest eagerly loaded level. */
export function currentPath(periods: readonly DashaPeriod[], now: number): DashaPeriod[] {
  return runningChain(periods, now, (p) => p.children)
}

/** Source of a period: computed with the chart (the eager levels), or derived from its parent by the engine on request. */
export function periodSource(tree: Pick<DashaTree, 'levelsComputed'>, p: Pick<DashaPeriod, 'level'>): 'engine' | 'derived' {
  return p.level <= tree.levelsComputed ? 'engine' : 'derived'
}

/** The system's levels (1 … tree.maxLevels) the engine computed with the chart, and those it derives on request. */
export function sourceLevels(tree: Pick<DashaTree, 'levelsComputed' | 'maxLevels'>): { engine: string[]; derived: string[] } {
  const short = (l: number): string => LEVEL_NAMES[l - 1]?.short ?? `L${l}`
  const levels = Array.from({ length: tree.maxLevels }, (_, i) => i + 1)
  return {
    engine: levels.filter((l) => periodSource(tree, { level: l }) === 'engine').map(short),
    derived: levels.filter((l) => periodSource(tree, { level: l }) === 'derived').map(short),
  }
}

/**
 * The tree's source note, one string wherever it is written (the lanes header's fact chip and the inspector's
 * Derivation note; DESIGN §5 `MD · AD engine, PD derived`): the engine's levels joined by ` · `, then the derived ones,
 * several as a range (`MD · AD engine, PD–PrD derived`). It names the system's levels, not the focused chain's, so the
 * header and the inspector read the same text at every depth (QA cohesion: they wrote one fact two ways,
 * `MD · AD engine, PD–PrD derived` over `MD, AD engine · PD derived`); each Derivation step keeps its own source tag.
 */
export function sourceNote(tree: Pick<DashaTree, 'levelsComputed' | 'maxLevels'>): string {
  const { engine, derived } = sourceLevels(tree)
  const der = derived.length > 1 ? `${derived[0]}–${derived[derived.length - 1]}` : derived[0]
  return [engine.length ? `${engine.join(' · ')} engine` : '', der ? `${der} derived` : ''].filter(Boolean).join(', ')
}

/**
 * The fact chips that may leave the lanes header's line when it does not fit beside the title, as the sets tried in
 * turn (the first whose chips fit wins). Each chip that may go is stated elsewhere: Year by the status bar and the
 * Derivation's year line, the source levels by the tree's Source column and the Derivation's header. DESIGN §5 drops
 * Year in the compact tier only (`.f.yr`, under 1440 CSS px, where the line is then 698 of 747 px), so there it goes
 * first. At 1440 and up DESIGN's line keeps Year (Seed, Birth balance, Year, source levels, Times); the birth-time
 * sensitivity chip (E14) it did not have needs the room of one chip, so the source levels go first (QA cohesion: Year
 * was left out at 1440 on the reference chart). When that is not enough at 1440 and up, as with Aṣṭottarī's longer seed
 * (`… 32.83% of its group elapsed`, whose words are the fact: the share runs over the lord's group, not the nakṣatra),
 * Year goes instead where Year alone frees the room, so one chip leaves rather than two, else both go. The sensitivity
 * chip never goes: plan-final U4 requires it whenever the engine supplies it, and nothing else on the screen states it.
 * (The Kolkata 1863 Viṃśottarī line, which the QA saw without Year at 1440, lost it to the region's own scroll bar,
 * 11 px of the header's width: `viewFit`; it keeps Year now.)
 */
export const FACT_DROPS: { readonly wide: readonly (readonly string[])[]; readonly compact: readonly (readonly string[])[] } = {
  wide: [[], ['src'], ['year'], ['src', 'year']],
  compact: [[], ['year'], ['year', 'src']],
}

/**
 * Which fact chips leave the line (`FACT_DROPS`): `widths` holds each chip's width by its key in line order, `gap` the
 * space between two chips, `avail` the room beside the title. When no set fits, the last set's chips go and `total`
 * says how wide the rest still are (the line then takes its own row under the title and wraps).
 */
export function factDrops(widths: ReadonlyMap<string, number>, gap: number, avail: number, compact: boolean): { gone: string[]; total: number } {
  const tries = compact ? FACT_DROPS.compact : FACT_DROPS.wide
  const total = (gone: readonly string[]): number => {
    let t = -gap
    for (const [k, w] of widths) if (!gone.includes(k)) t += w + gap
    return Math.max(0, t)
  }
  let out: { gone: string[]; total: number } = { gone: [], total: total([]) }
  for (const t of tries) {
    const gone = t.filter((k) => widths.has(k))
    out = { gone, total: total(gone) }
    if (out.total <= avail) break
  }
  return out
}

/**
 * The Cara variant by the words Settings gives its option (settingsMeta `dasha.chara.variant`: `K. N. Rao`, `BPHS`),
 * so the fact line and Settings cannot spell one option two ways (QA cohesion: `K.N. Rao` beside `K. N. Rao`).
 */
export function charaVariantName(variant: string): string {
  const meta = DASHA_SETTING_ITEMS.find((m) => m.technical.key === 'dasha.chara.variant')
  return meta?.options?.find((o) => o.value === variant)?.label ?? variant
}

export type ChildrenOf = (p: DashaPeriod) => readonly DashaPeriod[] | undefined

/**
 * The running chain MD › AD › PD … at `t`, as deep as `childrenOf` has children (eager or expanded through the engine)
 * and at most `maxDepth` levels. Zero-length periods (dashas §5.4) never run.
 */
export function runningChain(mds: readonly DashaPeriod[], t: number, childrenOf: ChildrenOf, maxDepth = Infinity): DashaPeriod[] {
  const out: DashaPeriod[] = []
  let level: readonly DashaPeriod[] | undefined = mds
  while (level && level.length && out.length < maxDepth) {
    const cur: DashaPeriod | undefined = level.find((p) => !p.zeroLength && isCurrentPeriod(p, t))
    if (!cur) break
    out.push(cur)
    level = childrenOf(cur)
  }
  return out
}

/** Stable id of a period inside its tree (the system is part of it: two systems may share a key and a start). */
export function periodId(p: Pick<DashaPeriod, 'system' | 'path' | 'startJdUt'>): string {
  return `${p.system}:${p.path.join('/')}@${p.startJdUt}`
}

/** The systems' names as the explorer writes them (IAST, the anusvāra ṃ: SCOPE port deltas); never the stored id. */
export const SYSTEM_LABEL: Readonly<Record<DashaSystem, string>> = { vimshottari: 'Viṃśottarī', yogini: 'Yoginī', ashtottari: 'Aṣṭottarī', chara: 'Cara' }

export const PLANET_KEYS = new Set<string>(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
export const YOGINI_KEYS = new Set<string>(['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata'])

export type DashaRuler =
  | { kind: 'planet'; id: PointId }
  | { kind: 'yogini'; name: YoginiName }
  | { kind: 'sign'; sign0: number }

export function dashaRuler(system: DashaSystem, key: DashaKey): DashaRuler {
  if (typeof key === 'number') return { kind: 'sign', sign0: key }
  if (system === 'yogini' && YOGINI_KEYS.has(key)) return { kind: 'yogini', name: key as YoginiName }
  return { kind: 'planet', id: key as PointId }
}

/**
 * A name without the alias display §2 writes beside some IAST names (`Guru (Bṛhaspati)` → `Guru`, `Karka (Karkaṭa)` →
 * `Karka`): the form a table cell or a compound takes, as `signName` does for signs; the full name stays for a title.
 */
export function primaryName(name: string): string {
  return name.replace(/\s*\([^()]*\)$/, '')
}

/**
 * How much of its gloss a Period cell shows beside its key (Dasha.tsx `useGlossRungs`), fullest first: 0 the whole
 * gloss (`Gemini · 6 y · cycle 2`), 1 without its cycle (`Gemini · 6 y`), 2 the name alone (`Gemini`), 3 the key alone.
 * The parts the row says elsewhere go first, the cycle (the row order) and then the years (the Duration column); the
 * name goes last. Whatever a rung leaves out is in the key's title and still read by a screen reader.
 */
export type GlossRung = 0 | 1 | 2 | 3
/** The rung where a cell shows its key alone. */
export const KEY_ALONE: GlossRung = 3

/** One drawn row for `glossRungs`: its level, the room right of its key, and its gloss's width at rungs 0, 1 and 2. */
export interface GlossFit {
  level: number
  room: number
  widths: readonly [number, number, number]
}

/**
 * The rung of each of the tree's levels, as `level:rung` pairs, ascending and comma-joined (`1:1,5:3`; a level at rung
 * 0 is left out, `''` when every gloss is whole). A level takes the least rung at which every row of it fits: a gloss
 * fits when its width, laid out on one line, is no wider than the room right of its key less half a pixel, so no
 * rounding of the layout can cut it. One rung per level, so a column never shows `Ma Mars` over a bare `Me`, nor
 * `· 7 y` on one MD and not on the next. The rungs are monotonic: a level whose keys stand alone takes every deeper
 * level with it, so a parent never loses its name while its children keep theirs (QA U4-q2: one long second-cycle MD,
 * `Gemini · 6 y · cycle 2`, stripped all twenty of Cara's MDs to their keys over named ADs at 1280).
 */
export function glossRungs(rows: Iterable<GlossFit>): string {
  const need = new Map<number, GlossRung>()
  for (const r of rows) {
    const k = r.widths.findIndex((w) => w <= r.room - 0.5)
    const rung: GlossRung = k === 0 || k === 1 || k === 2 ? k : KEY_ALONE
    need.set(r.level, Math.max(need.get(r.level) ?? 0, rung) as GlossRung)
  }
  let alone = Infinity
  for (const [level, rung] of need) if (rung === KEY_ALONE) alone = Math.min(alone, level)
  return [...need]
    .map(([level, rung]): [number, GlossRung] => [level, level >= alone ? KEY_ALONE : rung])
    .filter(([, rung]) => rung > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([level, rung]) => `${level}:${rung}`)
    .join(',')
}

/** A level's rung in a `glossRungs` code: its own, or the key alone under a shallower level whose keys stand alone. */
export function glossRungAt(code: string, level: number): GlossRung {
  let own: GlossRung = 0
  for (const pair of code ? code.split(',') : []) {
    const [l, g] = pair.split(':').map(Number) as [number, number]
    if (g === KEY_ALONE && l <= level) return KEY_ALONE
    if (l === level && (g === 1 || g === 2)) own = g
  }
  return own
}

/** A ruler's name in the label mode: `Śukra` / `Venus`; a sign `Karka`; a yoginī by her graha (`Candra`). */
export function rulerName(system: DashaSystem, k: DashaKey, mode: LabelMode): string {
  const r = dashaRuler(system, k)
  if (r.kind === 'planet') return pointName(r.id, mode)
  if (r.kind === 'sign') return signName(r.sign0, mode)
  return pointName(YOGINI_PLANET[r.name], mode)
}

/**
 * Whose period it is, in words (the inspector's subtitle, the lanes' titles and accessible names): a graha `Śukra`, a
 * sign `Karka`, a yoginī by her name with the graha born of her from the engine's `planet` (`Siddhā (Śukra)`). Her name
 * is written as the label mode writes every Sanskrit proper name (names.ts `yoginiLabel`): IAST `Siddhā` in the IAST and
 * English modes (as the nakṣatras' `Dhaniṣṭhā`), Devanagari `सिद्धा`; her graha in the mode (`Siddhā (Venus)` in English).
 */
export function periodName(p: Pick<DashaPeriod, 'system' | 'key' | 'planet'>, mode: LabelMode): string {
  const r = dashaRuler(p.system, p.key)
  if (r.kind !== 'yogini') return rulerName(p.system, p.key, mode)
  // The graha's primary name only: an IAST name that carries its alias (`Guru (Bṛhaspati)`) would nest parentheses.
  const name = yoginiLabel(r.name, mode)
  return p.planet ? `${name} (${primaryName(pointName(p.planet, mode))})` : name
}

/**
 * A period's name for a title or a list (the inspector's subtitle): `periodName` without the alias display §2 writes
 * beside some IAST names (`Guru`, not `Guru (Bṛhaspati)`); a yoginī keeps her graha (`Siddhā (Śukra)`).
 */
export function periodTitleName(p: Pick<DashaPeriod, 'system' | 'key' | 'planet'>, mode: LabelMode): string {
  return dashaRuler(p.system, p.key).kind === 'yogini' ? periodName(p, mode) : primaryName(periodName(p, mode))
}

/** Visible window for a timeline: the whole tree span. */
export function treeSpan(periods: readonly DashaPeriod[]): { jd0: number; jd1: number } | null {
  const first = periods[0]
  const last = periods[periods.length - 1]
  if (!first || !last) return null
  return { jd0: first.startJdUt, jd1: last.endJdUt }
}

/**
 * How far an unknown birth time's picked seed lets every boundary of its tree fall from where the tree has it (R-K, W8;
 * IN-river §8): each boundary follows the first mahādaśā's end by the tree's own lengths, so over the seed's span it
 * moves as that end does, from the engine's earliest to its latest (unknown-time UT-6.3 `md1EndEarliest`,
 * `md1EndLatest`). The shift from the tree's own first end (`md1End`), earlier (≤ 0) and later (≥ 0), in days; null
 * where the engine gives no ends.
 */
export function seedShift(md1End: number, earliest: number | null, latest: number | null): readonly [number, number] | null {
  if (earliest === null || latest === null) return null
  return [earliest - md1End, latest - md1End]
}

// ---------------------------------------------------------------------------------------------------
// Tree expansion (plan-redesign §3.3 "re-expand every 30 s"; plan-final U4 "the re-expand fix")
// ---------------------------------------------------------------------------------------------------

/**
 * Which rows are open. The running path is opened when the chart, the system or the running path itself changes,
 * never on a clock tick that leaves the path as it was, so a branch the user collapsed stays collapsed.
 */
export interface ExpansionState {
  /** The chart and system the set belongs to; another scope starts a fresh set. */
  scope: string | null
  /** The running-path ids last opened automatically. */
  auto: string
  open: ReadonlySet<string>
}

export type ExpansionAction =
  /** The view's running path (ids, MD first) for `scope`; a no-op while scope and path are unchanged. */
  | { t: 'auto'; scope: string; ids: readonly string[] }
  | { t: 'toggle'; id: string }
  | { t: 'open'; ids: readonly string[] }
  | { t: 'close'; id: string }

export const INITIAL_EXPANSION: ExpansionState = { scope: null, auto: '', open: new Set() }

export function expansionReducer(s: ExpansionState, a: ExpansionAction): ExpansionState {
  switch (a.t) {
    case 'auto': {
      const auto = a.ids.join('|')
      if (s.scope === a.scope && s.auto === auto) return s
      const base = s.scope === a.scope ? s.open : new Set<string>()
      const open = new Set(base)
      for (const id of a.ids) open.add(id)
      return { scope: a.scope, auto, open }
    }
    case 'toggle': {
      const open = new Set(s.open)
      if (open.has(a.id)) open.delete(a.id)
      else open.add(a.id)
      return { ...s, open }
    }
    case 'open': {
      if (a.ids.every((id) => s.open.has(id))) return s
      const open = new Set(s.open)
      for (const id of a.ids) open.add(id)
      return { ...s, open }
    }
    case 'close': {
      if (!s.open.has(a.id)) return s
      const open = new Set(s.open)
      open.delete(a.id)
      return { ...s, open }
    }
  }
}

/** One row of the tree grid, in display order. */
export interface TreeRow {
  p: DashaPeriod
  id: string
  parent: DashaPeriod | null
  expandable: boolean
  expanded: boolean
  /** Expanded, but the engine has not returned the children yet. */
  loading: boolean
  /** Opened, but the engine could not return its children: shown closed, with a could-not-load state (no retry loop). */
  failed: boolean
}

/**
 * The visible rows: every MD, and the children of every open row whose children are loaded. Zero-length periods are
 * hidden (dashas §5.4). An open row whose children failed to load (`failed`) shows closed, never busy.
 */
export function flattenTree(tree: Pick<DashaTree, 'periods' | 'maxLevels'>, open: ReadonlySet<string>, childrenOf: ChildrenOf, failed: (p: DashaPeriod) => boolean = () => false): TreeRow[] {
  const out: TreeRow[] = []
  const walk = (list: readonly DashaPeriod[], parent: DashaPeriod | null): void => {
    for (const p of list) {
      if (p.zeroLength) continue
      const id = periodId(p)
      const expandable = p.level < tree.maxLevels
      const kids = expandable && open.has(id) ? childrenOf(p) : undefined
      const fail = expandable && open.has(id) && !kids && failed(p)
      const expanded = expandable && open.has(id) && !fail
      out.push({ p, id, parent, expandable, expanded, loading: expanded && !kids, failed: fail })
      if (kids) walk(kids, p)
    }
  }
  walk(tree.periods, null)
  return out
}

// ---------------------------------------------------------------------------------------------------
// Row facts (DESIGN §5 Daśā explorer, Status values)
// ---------------------------------------------------------------------------------------------------

export type PeriodStatus = 'past' | 'running' | 'now' | 'future'

/**
 * past (end ≤ now) · future (start > now) · running · `now` for the deepest running row shown (the one NOW tag; the
 * reference's Ju PD), given whether one of its children is itself shown as running.
 */
export function periodStatus(p: Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>, now: number, runningChildShown: boolean): PeriodStatus {
  if (p.endJdUt <= now) return 'past'
  if (p.startJdUt > now) return 'future'
  return runningChildShown ? 'running' : 'now'
}

/**
 * A period's phase at `now` with every boundary moved `d` days (a picked seed's shift, `seedShift`; R-K, IN-river §8), in
 * the words a Varies title says it in: `past`, `running` or `still to come`. The phase only moves on as d grows (past,
 * then running, then still to come), so its phases over a shift are those at the shift's two ends.
 */
export function phaseAt(p: Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>, now: number, d = 0): 'past' | 'running' | 'still to come' {
  const s = periodStatus({ startJdUt: p.startJdUt + d, endJdUt: p.endJdUt + d }, now, true)
  return s === 'past' ? 'past' : s === 'future' ? 'still to come' : 'running'
}

/**
 * Within-parent bar: the period's place in [a, b) in percent (drawn at least 1.5 % wide, as the prototype), now's
 * place, and the true span (`from`, `to`, whole percent truncated) for the words a screen reader hears.
 */
export function spanBar(p: Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>, a: number, b: number, now: number): { left: number; width: number; now: number | null; from: number; to: number } {
  const P = (jd: number): number => (b > a ? Math.max(0, Math.min(100, ((jd - a) / (b - a)) * 100)) : 0)
  const left = P(p.startJdUt)
  const width = Math.max(1.5, P(p.endJdUt) - left)
  return { left: r1(Math.min(left, 100 - width)), width: r1(width), now: isCurrentPeriod(p, now) ? r1(P(now)) : null, from: Math.floor(left + 1e-9), to: Math.floor(P(p.endJdUt) + 1e-9) }
}

/**
 * The birth as a daśā view reads it: its instant (the tree's `jdBirthUt`, UT1) and its wall time in the view's zone
 * from the entered civil time (model/time.ts `birthWallParts`), never from the JD read as UTC.
 */
export interface BirthAnchor {
  jdUt: number
  wall: WallParts
}

/**
 * display §9.6.5 item 6: the wall time of a daśā instant in `zone`. The periods that start at the birth (Cara's first
 * MD, its first AD and that AD's first PD: dashas §1.2.2 `A(0) = jdBirthUt`; exactly these start at `jdBirthUt`,
 * vector E14-BIRTH-01) read the birth's own wall time: their instant is the birth's UT1, which for a local-midnight
 * birth after 1971 with UT1 − UTC < 0 reads 23:59:59 on the previous date (New York 2005-01-01 00:00 → 2004-12-31
 * 23:59:59.496). Every other instant reads as display §9.6.0 reads it.
 */
export function instantWall(jdUt: number, zone: WallZone, birth: BirthAnchor | null): WallParts {
  return birth !== null && jdUt === birth.jdUt ? birth.wall : wallPartsAt(jdUt, zone)
}

/**
 * The tree's Age at start (display §9.6.2 `calendarAge(birth date, start date)`, compared in wall time): null for a
 * period that starts before the birth; `0y 0m 0d` for one that starts at it (its start read as the birth wall time,
 * `instantWall`), and for a start after the birth instant whose UT1 still reads an earlier date than the birth's (a
 * start within |UT1 − UTC| < 1 s of a midnight birth: no such period exists today, E14-BIRTH-01, but a start after the
 * birth is never older than the birth). `calendarAge` itself stays defined for date ≥ birth only (display §9.6.5 item 6).
 */
export function ageAtStart(p: Pick<DashaPeriod, 'startJdUt'>, zone: WallZone, birth: BirthAnchor): CalendarDiff | null {
  if (p.startJdUt < birth.jdUt) return null
  const w = instantWall(p.startJdUt, zone, birth)
  const b = birth.wall
  if (dayIndex(w.year, w.month, w.day) < dayIndex(b.year, b.month, b.day)) return { years: 0, months: 0, days: 0 }
  return calendarAge({ year: b.year, month: b.month, day: b.day }, { year: w.year, month: w.month, day: w.day })
}

/** Whether a period's duration prints in clock units (`formatDashaDuration`'s own test: under one daśā day). */
export function isSubDay(p: Pick<DashaPeriod, 'startYearsFromBirth' | 'endYearsFromBirth'>, yearDays: number): boolean {
  const v = ymdFromYears(Math.max(0, p.endYearsFromBirth - p.startYearsFromBirth), yearDays)
  return v.years === 0 && v.months === 0 && v.days === 0
}

/**
 * The unit pair a sibling group's durations share when the group holds a period under a day (U4.md §1: siblings read
 * to one precision), chosen from its longest member: `dh` when a member lasts a day or more (each reads its days and
 * whole hours: `0d 12h`, `1d 7h`), `hm` from an hour (`0h 42m`, `2h 01m`), `ms` from a minute (`0m 18s`), `s` under a
 * minute. Never `42m 37s` beside `1h 49m`, nor `12h 10m` beside `1d 7h`. A group with no period under a day reads to
 * the day (null: `formatDashaPeriodDuration`).
 */
export type FineUnit = 'dh' | 'hm' | 'ms' | 's'

/** A period's elapsed seconds as display §9.6.1 counts them for clock units: S = floor((E + ε)·86400). */
function clockSeconds(p: DashaPeriodSpan): number {
  return Math.max(0, Math.floor((p.endJdUt - p.startJdUt + DURATION_EPSILON_DAYS) * 86_400))
}

/** The unit pair of one sibling group (its zero-length periods aside), or null when it reads to the day. */
export function fineUnit(group: readonly (DashaPeriodSpan & Pick<DashaPeriod, 'zeroLength'>)[], yearDays: number): FineUnit | null {
  const live = group.filter((p) => !p.zeroLength)
  if (!live.some((p) => isSubDay(p, yearDays))) return null
  if (live.some((p) => !isSubDay(p, yearDays))) return 'dh'
  const S = Math.max(...live.map(clockSeconds))
  return S >= 3600 ? 'hm' : S >= 60 ? 'ms' : 's'
}

/**
 * A tree column header's title where its unit needs saying (QA U4/S4: a PD's Duration `1m 30d` beside a calendar
 * `1m 9d`). Duration counts daśā months, a twelfth of the daśā year (display §9.6.1: days `0 ≤ d < Y/12`, truncated;
 * its vectors), so `1m 30d` is a month and 30 of its 30.43 days, under two months; Age at start counts calendar months
 * from the birth date (§9.6.2). Normalising `1m 30d` to `2m 0d` would round 60.72 d up by 3.65 h, against §9.6.1's
 * truncation; the unit is said instead.
 */
export function treeHeaderTitle(h: string, yearDays: number, numerals: Numerals = 'latin'): string | undefined {
  if (h === 'Duration') return toNumerals(`Length in daśā years, months and days: a month is a twelfth of the daśā year, ${formatTruncated(yearDays / 12, 2)} d, so 1m 30d is under two months`, numerals)
  if (h === 'Age at start') return 'Calendar years, months and days from the birth date'
  return undefined
}

/**
 * A period's Duration (the tree's column, the inspector's Duration and derivation): `formatDashaPeriodDuration`
 * (display §9.6.1) when its sibling group reads to the day (`unit` null); else in the group's unit pair (`fineUnit`):
 * `dh` the same years, months and days (compact, `0d` under a day) then the same length's `dayFraction` in whole hours,
 * truncated; `hm`, `ms`, `s` the clock units of display §9.6.1 from the same elapsed seconds, with the leading unit kept
 * at zero (`0h 42m`) so every sibling names the same two units.
 */
export function periodDuration(p: DashaPeriodSpan, yearDays: number, unit: FineUnit | null, numerals: Numerals = 'latin'): string {
  if (!unit) return formatDashaPeriodDuration(p, yearDays, { numerals })
  if (unit === 'dh') {
    const v = ymdFromYears(Math.max(0, p.endYearsFromBirth - p.startYearsFromBirth), yearDays)
    return `${formatYmd(v, { numerals })} ${toNumerals(String(Math.floor(v.dayFraction * 24 + 1e-9)), numerals)}h`
  }
  const S = clockSeconds(p)
  const p2 = (x: number): string => String(x).padStart(2, '0')
  const out = unit === 'hm' ? `${Math.floor(S / 3600)}h ${p2(Math.floor((S % 3600) / 60))}m` : unit === 'ms' ? `${Math.floor(S / 60)}m ${p2(S % 60)}s` : `${S}s`
  return toNumerals(out, numerals)
}

/**
 * A period's length written on its own, not in a column of its siblings: the inspector's Duration and each step of its
 * Derivation (U4.md §1). A period under a day reads its own clock pair, truncated, its leading unit never zero (`42m
 * 37s`, `12h 10m`: display §9.6.1, the form `derivationSpan` gives the same length in the share line), never its tree
 * row's padded group pair (`0h 42m`, `0d 12h`), which exists only to align a column. A period of a day or more reads
 * as its row does (`periodDuration`: `19y 0m 0d`, or `1d 7h` among sub-day siblings). QA q3: one prāṇa read `Duration
 * 0h 42m` a few lines above its share line's `= 42m 37s`.
 */
export function ownDuration(p: DashaPeriodSpan, yearDays: number, unit: FineUnit | null, numerals: Numerals = 'latin'): string {
  return periodDuration(p, yearDays, isSubDay(p, yearDays) ? null : unit, numerals)
}

/** The key of a tree row's sibling group: its parent's id, or `''` for the Mahādaśās. */
export function groupOf(r: Pick<TreeRow, 'parent'>): string {
  return r.parent ? periodId(r.parent) : ''
}

/**
 * The unit pair of each sibling group of the tree that holds a period under a day (`fineUnit`; absent groups read to
 * the day). A row's text depends on its own group only (its parent's children, all shown while the parent is open),
 * never on another branch being open: opening a level-5 branch in 1973 leaves the 2027 rows as they were.
 */
export function fineGroups(rows: readonly Pick<TreeRow, 'p' | 'parent'>[], yearDays: number): ReadonlyMap<string, FineUnit> {
  const groups = new Map<string, DashaPeriod[]>()
  for (const r of rows) {
    const g = groupOf(r)
    const list = groups.get(g)
    if (list) list.push(r.p)
    else groups.set(g, [r.p])
  }
  const out = new Map<string, FineUnit>()
  for (const [g, ps] of groups) {
    const u = fineUnit(ps, yearDays)
    if (u) out.set(g, u)
  }
  return out
}

/** A whole number of daśā years (`20`) when the period's nominal length is one, else null (dashas §1.7: lengths snap). */
export function wholeYearsOf(p: Pick<DashaPeriod, 'startYearsFromBirth' | 'endYearsFromBirth'>, yearDays: number): number | null {
  const v = ymdFromYears(p.endYearsFromBirth - p.startYearsFromBirth, yearDays)
  return v.months === 0 && v.days === 0 && v.years > 0 ? v.years : null
}

/**
 * A lord's whole years as every surface writes them beside its name (`7 y`, in the chart's numerals): a level-1 row of
 * the tree (`Ma Mars · 7 y`), a seed in the unknown-time chooser and the prep brief's seeds. The lord's length, never a
 * balance (`7y 0m 0d` is the known time's balance at birth, which an unknown time does not have).
 */
export function lordYearsText(years: number, numerals: Numerals): string {
  return toNumerals(`${years} y`, numerals)
}

/** The graha whose natal place a period's row shows: the planet itself, a yoginī's graha (BPHS 46.195), Cara's lord counted to. */
export function periodLord(system: DashaSystem, p: Pick<DashaPeriod, 'key' | 'planet'>, charaLord?: (sign0: number) => PointId | 'both' | undefined): PointId | 'both' | null {
  if (typeof p.key === 'number') return charaLord?.(p.key) ?? null
  if (system === 'yogini') return p.planet ?? null
  return PLANET_KEYS.has(p.key) ? (p.key as PointId) : null
}

/** The prototype's names for the count n of a pair n/m (core.js POS_NAME): a fixed lookup of the number. */
export const COUNT_NAMES: Readonly<Record<number, string>> = {
  1: 'same sign',
  2: '2nd',
  3: '3rd',
  4: 'kendra',
  5: 'trikoṇa',
  6: 'duḥsthāna',
  7: 'kendra',
  8: 'duḥsthāna',
  9: 'trikoṇa',
  10: 'kendra',
  11: '11th',
  12: 'duḥsthāna',
}

/**
 * A relationship of one graha to another (the engine's natural or compound value, jaimini-misc §3) by the name the
 * dignity table gives the same relation (display §2.5 `DIGNITY_NAMES`, the Grahas table's and the inspector's Dignity
 * column): `Śatru` / `शत्रु` / `Enemy`, `Adhiśatru` / `अधिशत्रु` / `Great enemy`, in the label mode, so one relation has
 * one name on every screen (QA cohesion: Between the lords wrote `great enemy` in IAST and Devanagari beside the
 * Dignity column's `Adhiśatru` / `अधिशत्रु`; the Compare view's Grahamaitrī cell reads the same table). `english` is
 * its English name, the title of a Sanskrit one as the Grahas table's Dignity cell has it. A lookup of the engine's key
 * (D24).
 */
export function relationName(key: CompoundRelation, mode: LabelMode): { text: string; english: string } {
  const n = DIGNITY_NAMES[key]
  return { text: mode === 'hi' ? n.devanagari : mode === 'iast' ? n.iast : n.english, english: n.english }
}

/**
 * The label rungs of a key, longest first (§4.7 rule 7), one entry per rung so a lane can take one rung for all its
 * segments (`layoutLanes`): [0] the name; [1], when given, its short key (`short`: a yoginī's graha key `Mo` from the
 * engine's `planet`, the key the tradition files her period under), the last rung before a segment joins a run. The
 * explorer shortens a yoginī one way everywhere, the lanes, the inspector's path and Next changes alike (QA: Yoginī
 * short forms, which found `Bha. › Maṅ. › Siddhā` in the inspector beside `Me · Bhadrikā MD` on the lanes and the
 * names in the tree). No cut of a name is ever a rung: `Bha.` and `Maṅ.` are no traditional abbreviation and must be
 * mapped back, and a two-letter cut would read as another ruler (Saṅkaṭā `Sa` is Rāhu's, not Śani's) or name two at once
 * (Bhrāmarī / Bhadrikā `Bh`).
 */
export function keyForms(full: string, short?: string): string[] {
  return short && short !== full ? [full, short] : [full]
}

/**
 * The period ←/→ (`dir`) of `p` at the same level, crossing into the parent's neighbour when `p` is the first or last
 * child. `childrenOf` returns undefined for children not loaded yet: the caller loads `need` and asks again.
 */
export function siblingOf(mds: readonly DashaPeriod[], p: DashaPeriod, dir: -1 | 1, childrenOf: ChildrenOf): { hit: DashaPeriod | null; need: DashaPeriod | null } {
  const visible = (list: readonly DashaPeriod[] | undefined): DashaPeriod[] | undefined => list?.filter((x) => !x.zeroLength)
  const chain = ancestorsOf(mds, p, childrenOf)
  const parent = chain[chain.length - 2] ?? null
  const list = parent ? visible(childrenOf(parent)) : visible(mds)
  if (!list) return { hit: null, need: parent }
  const i = list.findIndex((x) => x.startJdUt === p.startJdUt && x.level === p.level)
  const j = list[i + dir]
  if (j) return { hit: j, need: null }
  if (!parent) return { hit: null, need: null }
  const up = siblingOf(mds, parent, dir, childrenOf)
  if (!up.hit) return up
  const kids = visible(childrenOf(up.hit))
  if (!kids) return { hit: null, need: up.hit }
  return { hit: (dir > 0 ? kids[0] : kids[kids.length - 1]) ?? null, need: null }
}

/**
 * The chain the explorer starts from: the running chain at `now` when a period runs; when the timeline has ended
 * (every daśā of a historical chart has run out), the last period at each level; when it has not begun, the chain
 * running at birth. As deep as `childrenOf` has children and at most `maxDepth` levels; the caller loads the last
 * element's children and asks again. Lookup only: every element is an engine period.
 */
export function nearestChain(mds: readonly DashaPeriod[], now: number, jdBirth: number, childrenOf: ChildrenOf, maxDepth = Infinity): DashaPeriod[] {
  const live = (list: readonly DashaPeriod[] | undefined): DashaPeriod[] => (list ?? []).filter((p) => !p.zeroLength)
  const all = live(mds)
  const first = all[0]
  const last = all[all.length - 1]
  if (!first || !last) return []
  if (now >= last.endJdUt) {
    const out: DashaPeriod[] = []
    for (let p: DashaPeriod | undefined = last; p && out.length < maxDepth; ) {
      out.push(p)
      const kids: DashaPeriod[] = live(childrenOf(p))
      p = kids.length ? kids[kids.length - 1] : undefined
    }
    return out
  }
  if (now < first.startJdUt) return runningChain(mds, Math.max(jdBirth, first.startJdUt), childrenOf, maxDepth)
  return runningChain(mds, now, childrenOf, maxDepth)
}

/** Where `now` stands against the timeline: inside it, after its last period ended, or before its first began. */
export function timelineState(mds: readonly DashaPeriod[], now: number): { state: 'running' | 'ended' | 'notBegun'; jd: number } {
  const live = mds.filter((p) => !p.zeroLength)
  const first = live[0]
  const last = live[live.length - 1]
  if (last && now >= last.endJdUt) return { state: 'ended', jd: last.endJdUt }
  if (first && now < first.startJdUt) return { state: 'notBegun', jd: first.startJdUt }
  return { state: 'running', jd: now }
}

/**
 * The chain the explorer rests on while nothing of its system is focused: the running chain (every level loaded), else,
 * when no period runs (a historical chart's daśās have all run out, a future birth's have not begun), the nearest MD
 * and AD at the timeline's edge (`nearestChain`). The tree pins its MD and AD and the lanes zoom into them, so the
 * funnel shows whatever the focus: under the note `… The last periods are shown.` a cleared or lost focus collapsed the
 * lanes to the Life lane alone (QA U4 r2, Kolkata 1863), while the pins went on showing those periods.
 */
export function restingChain(mds: readonly DashaPeriod[], now: number, jdBirth: number, childrenOf: ChildrenOf): DashaPeriod[] {
  const running = runningChain(mds, now, childrenOf)
  return running.length ? running : nearestChain(mds, now, jdBirth, childrenOf, 2)
}

/** What the explorer saw last: the tab's chart and its period focus (the shell's workspace `period`). */
export interface HeldFocus {
  chart: Pick<ChartResult, 'dashas'>
  focus: DashaPeriod | null
}

/**
 * The period focus the explorer takes back when the tab's chart object is replaced under it (⌘S saves the chart, a new
 * chart's file reads back, a settings change recomputes it) and the replacement lost the focus: the shell carries it
 * over by path through the chart's own levels, and a period below them (the running PD the explorer opens on) is not
 * there until the engine expands it (QA U4 r2: after ⌘S the inspector read `Focus None` and no row was selected).
 * `keep`: the same period, when the daśā trees are the very same objects (a save, a file read back: the period is one
 * of them). `open`: new trees (a recompute or an edit whose period is gone): the explorer's open rule focuses afresh.
 * Null leaves the focus alone: no replacement, a focus that survived it, none before it, or a graha or bhāva selected
 * (a focus the user cleared or moved never changes the chart, so it is never undone).
 */
export function refocusAfterReplace(was: HeldFocus | null, chart: Pick<ChartResult, 'dashas'>, focus: DashaPeriod | null, selection: boolean): { keep: DashaPeriod } | { open: true } | null {
  if (!was || was.chart === chart || !was.focus || focus || selection) return null
  return was.chart.dashas === chart.dashas ? { keep: was.focus } : { open: true }
}

/**
 * The next `n` changes after `now` in a tree (each a period start at its highest level: an MD start is one change),
 * walked in time order over the levels the view shows (MD, AD and PD, to `maxLevels`). Every AD whose span the window
 * of those changes reaches must have its PDs loaded (an MD its ADs) before the list can be trusted: the walk stops at
 * the first such parent and returns it in `need`, so the caller loads it and asks again instead of listing a later AD
 * start in place of an earlier PD change. `list` is final only when `need` is null.
 */
export function nextChanges(mds: readonly DashaPeriod[], now: number, maxLevels: number, childrenOf: ChildrenOf, n = 4): { list: { jd: number; level: number; period: DashaPeriod }[]; need: DashaPeriod | null } {
  const list: { jd: number; level: number; period: DashaPeriod }[] = []
  const depth = Math.min(3, maxLevels)
  let need: DashaPeriod | null = null
  /** Visit `p` (its start, then its children in order); false once the walk must stop (n found, or children missing). */
  const visit = (p: DashaPeriod): boolean => {
    if (p.zeroLength || p.endJdUt <= now) return true
    // In time order, a period starts at or after every change listed before it (they come from its ancestors' starts
    // and the subtrees before it): a full list ends the walk, and so does a period whose start is the last change.
    if (p.startJdUt > now && list[list.length - 1]?.jd !== p.startJdUt) {
      if (list.length >= n) return false
      list.push({ jd: p.startJdUt, level: p.level, period: p })
    }
    if (list.length >= n) return false
    if (p.level >= depth) return true
    const kids = childrenOf(p)
    if (!kids) {
      need = p
      return false
    }
    for (const k of kids) if (!visit(k)) return false
    return true
  }
  for (const md of mds) if (!visit(md)) break
  return { list, need }
}

/**
 * The ExpandDashaRequest for `p` (dashas §2.4), as the explorer sends it: the chart's birth instant and settings, its
 * observer (topocentric boundaries, astro-core §2.1) and, for a calendar-year tree, the tree's `calendarZone`, so lazy
 * children are bit-identical to eager ones (dashas §1.2.2). A place whose elevation is not known (`null`: a blank
 * intake field, a gazetteer row without one, coordinates away from the named place) is the observer at 0 m, as the
 * engine reads it for the eager levels (types/place `elevation`, astro-core §5.1 step 5, engine `elevationOf`); the
 * request's `GeoPosition` carries a number, which the IPC validator requires.
 */
export function expandRequest(chart: Pick<ChartResult, 'input' | 'time' | 'settings' | 'dashas'>, p: DashaPeriod, depth = 1): ExpandDashaRequest {
  const { lat, lon, elevation } = chart.input.place
  const calendarZone = chart.dashas[p.system]?.calendarZone
  return { parent: p, depth, jdBirthUt: chart.time.jdUt, settings: chart.settings, geo: { lat, lon, elevation: elevation ?? 0 }, ...(calendarZone ? { calendarZone } : {}) }
}

/**
 * Why sub-periods could not be loaded, in the user's words (DESIGN I2: no codes, no engine messages), by the engine's
 * error code; null for a request cancelled by a newer one (not a failure: nothing to say, nothing to remember).
 */
export function expandFailureCause(code: string): string | null {
  switch (code) {
    case 'CANCELLED':
      return null
    case 'TIMEOUT':
      return 'The calculation took too long.'
    case 'ENGINE_UNAVAILABLE':
      return 'The calculation engine stopped and could not be restarted.'
    case 'EPHEMERIS_FILE':
    case 'EPHEMERIS_ERROR':
      return 'The ephemeris files could not be read.'
    case 'DATE_OUT_OF_RANGE':
      return 'Their dates fall outside the ephemeris (1800 to 2399).'
    case 'INVALID_INPUT':
    case 'INVALID_SETTINGS':
      return 'The engine could not compute them with the current daśā settings.'
    default:
      return 'Something went wrong in the calculation.'
  }
}

/**
 * The chain MD … p of the period `p`, found by its path and its start (each ancestor contains p's start); the chain
 * stops where children are not loaded. The last element is p itself when the whole chain is found.
 */
export function ancestorsOf(mds: readonly DashaPeriod[], p: Pick<DashaPeriod, 'path' | 'startJdUt' | 'level'>, childrenOf: ChildrenOf): DashaPeriod[] {
  const out: DashaPeriod[] = []
  let level: readonly DashaPeriod[] | undefined = mds
  for (let i = 0; i < p.path.length && level; i++) {
    const key = p.path[i]
    const hit: DashaPeriod | undefined = level.find((x) => x.key === key && x.startJdUt <= p.startJdUt && p.startJdUt < x.endJdUt) ?? (i === p.path.length - 1 ? level.find((x) => x.key === key && x.startJdUt === p.startJdUt) : undefined)
    if (!hit) break
    out.push(hit)
    level = childrenOf(hit)
  }
  return out
}

/**
 * A zoomed lane's gutter, line 1 (`LaneSpec.zoom.label`): the period by the key the lane above draws it with, so the
 * gutter and the segment above read as one. Drawn by its name, the name alone (`Bhrāmarī MD`); drawn by another key (a
 * yoginī under her graha's key: Maṅgalā is 1/36 of her parent, so Yoginī lanes take the graha rung), that key and the
 * name, `Mo · Maṅgalā AD`, so the yoginī is named on the lanes too.
 */
export function zoomGutter(name: string, drawn: string, lvl: string): string {
  return `${drawn === name ? name : `${drawn} · ${name}`} ${lvl}`
}

// ---------------------------------------------------------------------------------------------------
// The tree panel's whole rows (U4.md §2 Layout; Dashas.tsx fit)
// ---------------------------------------------------------------------------------------------------

/**
 * The tree's row pitch (`.trow`), the least panel surface under its last whole row (the reference's 4 px: the row's
 * rule never meets the panel's border and a focus ring on it keeps clear of the rounded corners), and the least band
 * (a fade under 8 px reads as a smudge).
 */
export const TREE_FIT = { row: 24, pad: 4, band: 8 } as const

/**
 * How the tree's box holds its rows (U4.md §2), from the height the panel gives the rows (inside its chrome, less the
 * header): `rows` whole rows (at least `minRows`), then what is left under them as
 * - a **band** of 8 … 23 px that the box runs into, where the next row fades out while rows remain below; or
 * - the panel's **padding** under the box, 4 … 7 px; or, when only 0 … 3 px are left, one row fewer and both: a band of
 *   20 … 23 px over the reference's 4 px of padding.
 * The band is always under a row's height (QA: Tree panel bottom in the compact window, where 0 … 3 px left made the band
 * 24 … 27 px: a whole row stood legible in it, read as the list's last row, and the keyboard's reveal did not count
 * it). `rows × 24 + band + pad` is `avail` unless `minRows` binds (then the panel is taller than its room, pad 4).
 */
export function treeRows(avail: number, minRows: number): { rows: number; band: number; pad: number } {
  const { row, pad, band } = TREE_FIT
  let rows = Math.floor(avail / row)
  let left = avail - rows * row
  if (left < pad) {
    rows -= 1
    left += row
  }
  if (rows < minRows) return { rows: minRows, band: 0, pad }
  if (left < band) return { rows, band: 0, pad: left }
  if (left < row) return { rows, band: left, pad: 0 }
  return { rows, band: left - pad, pad }
}

/** The tree's header (Dasha.tsx) and the `.dx-root` gap between the lanes panel and the tree (dashas.css). */
export const VIEW_FIT = { head: 28, gap: 8 } as const

/**
 * The tree's least height: its 28 px header, the two pinned rows and five rows of 24 (+ the panel's border and the
 * least padding under the last row). The tree shrinks to it (the prototype's `.dx-main` never scrolls; its tree does);
 * below it the content region scrolls. When the region itself is shorter (200 % zoom), the tree takes the region's
 * height (never less than its header, pins and a row: `TREE_FLOOR`), so the tree box fits the region whole: a row the
 * keyboard reaches is shown with the header and the pins.
 */
export const TREE_MIN = VIEW_FIT.head + 2 * TREE_FIT.row + 5 * TREE_FIT.row + 2 + TREE_FIT.pad
export const TREE_FLOOR = VIEW_FIT.head + 2 * TREE_FIT.row + TREE_FIT.row + 2 + TREE_FIT.pad

/**
 * The height the Bhāva River's card body may take (IN-river §11.3): what the region leaves the lanes panel above the
 * gap and TREE_MIN, less the panel's own chrome around the body (`lanes − body`, both as laid out), so the river's
 * opt-in rows never grow the view past the region (whose scroll bar took 11 px from the card and narrowed the river's
 * W); the card scrolls its drawing past it instead. The river keeps its drawing without a block whatever this gives.
 */
export function riverBodyRoom(region: number, lanes: number, body: number): number {
  return Math.floor(region - VIEW_FIT.gap - TREE_MIN - (lanes - body))
}

/**
 * The explorer's height in the content region (U4.md §2), from the region's height inside its padding and the lanes
 * panel's height, both as laid out (to the fraction of a pixel, never rounded first), and the tree panel's chrome (its
 * border, and a horizontal scroll bar when the tree scrolls sideways). The tree panel takes the whole pixels the lanes
 * and the gap leave in the region, so the view (the lanes, the gap and that panel) is never taller than the region and
 * less than a pixel short of it while the region holds the lanes and TREE_MIN: the region gets no scroll bar of its
 * own, and the tree's box is a whole number of pixels, its header and n whole rows over the band or the padding, never
 * a fraction of a pixel more (QA: under a two-line banner the region was 630.5 px, read as 631 by clientHeight, and
 * the view's 0.5 px past it gave the region a scroll bar beside the tree's; the lanes rounded up instead left the box
 * up to a pixel taller than its rows at 150 %, where the next row's top showed above the band). Under the whole rows
 * what is left is `treeRows`': a band where the next row fades out, or the panel's padding; never a row cut at its
 * bottom edge. When the region is shorter than the lanes and TREE_MIN the tree keeps TREE_MIN (or the region's height,
 * at least TREE_FLOOR) and the region scrolls.
 */
export function viewFit(region: number, lanes: number, chrome: number): { height: number; rows: number; band: number; pad: number } {
  const { head, gap } = VIEW_FIT
  const tree = Math.max(TREE_FLOOR, Math.min(TREE_MIN, Math.floor(region)), Math.floor(region - lanes - gap))
  const { rows, band, pad } = treeRows(tree - chrome - head, 3)
  return { height: lanes + gap + chrome + head + rows * TREE_FIT.row + band + pad, rows, band, pad }
}

// ---------------------------------------------------------------------------------------------------
// Lanes (DESIGN §5 Daśā explorer, §4.7 rules 1–7, 9, 11; prototype screens.js renderLanes)
// ---------------------------------------------------------------------------------------------------

/** Lane geometry of the reference: gutter 104, life lane 20 high, zoomed lanes 28, funnel 18, axis row 14. */
export const LANE = { L: 104, rightPad: 2, axis0: 12, life: 20, lane: 28, funnel: 18, axisRow: 14, bottom: 4 } as const

/**
 * Fonts of the lanes (§4.7 rule 6): key 600 10.5, date 400 10, tick 400 10, now 600 10, gutter 600 10.5 / 400 10. The
 * date and tick faces are raised from DESIGN's 9.5 to the 10 px floor (SCOPE I4: data text is never under 10 px; INT-R's
 * type-floor request), with dashas.css `.tl .seg-d` and `.tl .tick-t`, which draw what this measures.
 */
export const LANE_FONT = {
  key: { px: 10.5, w: 600 },
  date: { px: 10, w: 400 },
  tick: { px: 10, w: 400 },
  now: { px: 10, w: 600 },
  gutter: { px: 10.5, w: 600 },
  gutterSub: { px: 10, w: 400 },
} as const

export interface LaneSpec {
  /** The periods in this lane, in order (zero-length ones are skipped). */
  periods: readonly DashaPeriod[]
  /** The lane's time span: the whole tree for the life lane, the zoomed parent for the others. */
  t0: number
  t1: number
  /** Gutter label: `Life` / `Mahādaśā`, `Ve MD` / `Antardaśā`. */
  gutter: readonly [string, string]
  /**
   * The period this lane zooms into (drawn in the lane above, under its funnel) and the gutter's line 1 for it, given
   * the key form the lane above draws it with (its rung): `Me MD`, or a yoginī under her graha's key `Me · Bhadrikā MD`,
   * so the gutter names the period by the very key the reader sees above it. Without it, `gutter[0]` stands.
   */
  zoom?: { p: DashaPeriod; label: (drawn: string) => string }
  /**
   * The focused chain's period in this lane (one per lane: the inspector's period or its ancestor at this level), drawn
   * with the selection treatment (DESIGN §2.1 `--accent-wash` = selected, as the tree's selected row: the wash over the
   * surface, a 2 px accent bar on its bottom edge, its key in the accent), distinct from the current segment's outline
   * and now pin, so the lanes show which period the inspector discusses whatever runs now. None when nothing is focused.
   */
  selected?: DashaPeriod | null
}

export interface LanesInput {
  /** Drawing width (CSS px). */
  W: number
  now: number
  jdBirth: number
  /**
   * The birth's wall time in `zone` from the entered civil time (model/time.ts `birthWallParts`): a period that starts
   * at the birth (Cara) is dated by it and `birth yyyy` names its year (display §9.6.5 item 6; a midnight birth's UT1
   * read as UTC can fall on the previous date, even the previous year). Without it the JD is read as UTC.
   */
  birthWall?: WallParts
  zone: WallZone
  /** The life lane first (one-line labels), then each zoomed lane (key over `yyyy-mm`). */
  lanes: readonly LaneSpec[]
  /** Label forms of a period's key, longest first. */
  forms: (p: DashaPeriod) => readonly string[]
  /** The `<title>` of a segment label (`Sūrya AD · from 2012-02-25`): the date a key-only rung hides. */
  title: (p: DashaPeriod) => string
  /** The `<title>` of a pre-birth hatch. */
  preTitle: (p: DashaPeriod) => string
  /** `now 2026-12-07 10:48`, and the year text above the life lane's pin (both already in the display's numerals). */
  nowText: string
  nowYear: string
  /** The display's numerals for the dates, ticks and the birth year the drawing writes itself (display.format.numerals). */
  numerals?: Numerals
  measure: Measure
  /**
   * A text's ink above and below its baseline (px) in the face the drawing sets it in, where the drawing can read it
   * (DashaTimeline: canvas TextMetrics). Without it (unit tests) a text box is the em box's 0.78 above and 0.24 below.
   */
  ink?: Ink
  /**
   * The run mark's ink box [left, top, right, bottom] about its origin on the baseline (px; up is negative), `•` in the
   * key's face (600 10.5) as the drawing sets it (DashaTimeline: canvas TextMetrics; the bundled Inter's is
   * [1.00, −4.69, 4.28, −1.40] against an advance of 5.30). A dot's box is its ink: the strokes it must clear and the
   * chip it sits on are held against the dot as drawn, not its advance and em box (QA U4-f2: under the 5.30 px advance a
   * one-year Cara sign at 1280 had no room for its dot, and its run took in Mithuna's labelled segment). Without it the
   * dot's box is its advance over the em box, as any text's.
   */
  dotInk?: readonly [number, number, number, number]
  /**
   * A picked seed's shift of every boundary over its span (`seedShift`, R-K, W8; IN-river §8), null or absent for a
   * known time. A zoomed lane's line-2 date whose form at the shift's two ends differs is drawn in the Varies mark, as
   * the Bhāva River draws its lane labels' dates: greyed, a dotted rule (`seg-vy`) under the date alone; the lane's
   * two-line labels then stand LANE_VY_LIFT px higher, so the rule clears the lane's bottom edge.
   */
  shift?: readonly [number, number] | null
}

/**
 * How much higher a zoomed lane's two-line labels stand under a picked seed (`LanesInput.shift`): the date's rule, 0.5 px
 * under its box (the em box's 2.4 px under a 10 px baseline), would cover the lane's bottom stroke by 0.4 px; lifted,
 * it stands 1.6 px clear of it, and the key's box 1.3 px clear of the lane's top stroke.
 */
export const LANE_VY_LIFT = 2

/** A text's ink [above, below] its baseline in px, set at `px` px and weight `w`. */
export type Ink = (s: string, px: number, w: 400 | 500 | 600) => readonly [number, number]

/**
 * A text's box down the page, [above, below] its baseline (§4.7 rules 1, 3, 4): the em box's 0.78 above and 0.24 below
 * (a Latin key's cap and descender: `Pingala`), grown to the string's own ink where its face draws past that. The
 * Devanagari vowel signs do: in the bundled Noto Sans Devanagari at 10.5 px the `े` of `के` rises to 0.90 em and the `ू` of
 * `सू` hangs to 0.28 em (QA U4-q2: under a 0.24 em box the ū-hook ran out of its chip into the now pin's stem).
 */
export function textExtent(s: string, f: { px: number; w: 400 | 500 | 600 }, ink?: Ink): [number, number] {
  const e = ink?.(s, f.px, f.w)
  return [Math.max(f.px * 0.78, e?.[0] ?? 0), Math.max(f.px * 0.24, e?.[1] ?? 0)]
}

/**
 * The parts of a text's box its chip leaves uncovered (none when the chip holds it whole; the whole box without a chip):
 * what a stroke the chip is drawn over may still touch (§4.7 rule 3: the stem touches no text except a label on its
 * chip, so a chip cut short of its label's ink fails the audit rather than being excused by it).
 */
export function outsideChip(t: readonly [number, number, number, number], chip: readonly [number, number, number, number] | null): [number, number, number, number][] {
  if (!chip) return [[t[0], t[1], t[2], t[3]]]
  if (chip[2] <= t[0] || t[2] <= chip[0] || chip[3] <= t[1] || t[3] <= chip[1]) return [[t[0], t[1], t[2], t[3]]]
  const out: [number, number, number, number][] = []
  const y0 = Math.max(t[1], chip[1])
  const y1 = Math.min(t[3], chip[3])
  if (t[1] < chip[1]) out.push([t[0], t[1], t[2], chip[1]])
  if (chip[3] < t[3]) out.push([t[0], chip[3], t[2], t[3]])
  if (t[0] < chip[0]) out.push([t[0], y0, chip[0], y1])
  if (chip[2] < t[2]) out.push([chip[2], y0, t[2], y1])
  return out
}

export interface LaneTextPrim {
  cls: string
  x: number
  y: number
  text: string
  anchor?: 'middle'
}

export type LanePrim =
  | { k: 'rect'; cls: string; x: number; y: number; w: number; h: number; rx?: number; hatch?: boolean; title?: string }
  | { k: 'line'; cls: string; x1: number; y1: number; x2: number; y2: number }
  | { k: 'path'; cls: string; d: string }
  | { k: 'text'; t: LaneTextPrim }
  | { k: 'label'; title: string; rows: LaneTextPrim[] }

export interface LanesLayout {
  W: number
  H: number
  prims: LanePrim[]
  /** §4.7 audit failures (strokes through text, overlapping text, the pin on text); empty when the drawing is sound. */
  errors: string[]
  /** Segments drawn with their key alone (the date is in the label's title). */
  keyOnly: string[]
  /**
   * Segments of a lane of months drawn with their key over the year alone, the rung between `yyyy-mm` and the key alone
   * (`Sa›Su year only (room 37.3)`; the month is in the label's title).
   */
  yearOnly: string[]
  /**
   * Runs of adjacent segments each too narrow for its shortest key form, drawn as one mark at the run's start whose
   * `<title>` names every member (`Mangala›… +2: Mangala, Pingala`): `+n`, or `•` when `+n` has no room either (the
   * time bar's life-ribbon grammar, U1 §10). A run never takes in a segment that holds its own key (QA U4-f2).
   */
  marks: string[]
  /**
   * Runs too narrow even for the dot (`path (room r need n)`); each is an audit error (DESIGN §4.7 rule 7: a segment
   * that cannot fit even its key is an error), so a sound drawing has none.
   */
  unlabeled: string[]
  /** Labels drawn on a knock-out chip over the now pin's stem. */
  chips: number
  /** Now pins drawn (one per lane whose span holds now). */
  pins: number
  /** The periods drawn with the selection treatment (`Sa›Ma›Ju`), lane by lane. */
  selected: string[]
  /** Each lane's gutter, line 1 (`Life`, `Me · Bhadrikā MD`). */
  gutters: string[]
}

/** Liang–Barsky: does the segment (x1, y1)–(x2, y2) enter the box [x0, y0, x1, y1]? (prototype components.js segHitsBox) */
export function segHitsBox(x1: number, y1: number, x2: number, y2: number, b: readonly [number, number, number, number]): boolean {
  let t0 = 0
  let t1 = 1
  const dx = x2 - x1
  const dy = y2 - y1
  const checks: [number, number][] = [
    [-dx, x1 - b[0]],
    [dx, b[2] - x1],
    [-dy, y1 - b[1]],
    [dy, b[3] - y1],
  ]
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false
    } else {
      const r = q / p
      if (p < 0) {
        if (r > t1) return false
        if (r > t0) t0 = r
      } else {
        if (r < t0) return false
        if (r < t1) t1 = r
      }
    }
  }
  return t0 < t1 - 1e-6
}

/** JD of the wall-clock start of day `day` of month `m` (1–12) of `year` in `zone` (an axis tick: display precision). */
export function dayStartJd(year: number, m: number, day: number, zone: WallZone): number {
  const d = new Date(Date.UTC(2000, m - 1, day))
  d.setUTCFullYear(year)
  const wall = d.getTime()
  let utc = wall - zoneOffsetMs(zone, wall)
  utc = wall - zoneOffsetMs(zone, utc)
  return utc / 86_400_000 + 2440587.5
}

/** JD of the wall-clock start of month `m` (1–12) of `year` in `zone`. */
export function monthStartJd(year: number, m: number, zone: WallZone): number {
  return dayStartJd(year, m, 1, zone)
}

/** Tick steps in months, finest first. */
export const TICK_STEPS = [1, 2, 3, 6, 12, 24, 60, 120, 240, 600] as const
/** At most this many ticks across a lane, each at least `TICK_MIN_PX` apart (the reference: decades, 2 years, quarters). */
export const TICK_MAX = 14
export const TICK_MIN_PX = 50

/** The finest tick step (months) that keeps a lane of `spanDays` over `px` to ≤ 14 ticks at least 50 px apart. */
export function tickStep(spanDays: number, px: number): number {
  const months = spanDays / 30.436875
  for (const s of TICK_STEPS) if (months / s <= TICK_MAX && (px * s) / months >= TICK_MIN_PX) return s
  return 600
}

/**
 * Axis ticks strictly inside (t0, t1): month steps on calendar multiples (`yyyy-mm`: quarters are Jan, Apr, Jul, Oct),
 * one- and two-year steps from the first new year after t0 (the reference's 2009, 2011 … for an MD from 2008-10), five
 * years and more on multiples (decades).
 */
export function axisTicks(t0: number, t1: number, step: number, zone: WallZone): { jd: number; label: string }[] {
  const out: { jd: number; label: string }[] = []
  const s = wallPartsAt(t0, zone)
  const pad = (n: number): string => String(n).padStart(2, '0')
  const yyyy = (y: number): string => String(y).padStart(4, '0')
  if (step < 12) {
    let y = s.year
    let m = s.month
    for (let guard = 0; guard < 2000; guard++) {
      m += 1
      if (m > 12) {
        m = 1
        y += 1
      }
      if ((m - 1) % step !== 0) continue
      const jd = monthStartJd(y, m, zone)
      if (jd >= t1) break
      if (jd > t0) out.push({ jd, label: `${yyyy(y)}-${pad(m)}` })
    }
    return out
  }
  const ys = step / 12
  let y = ys <= 2 ? s.year + 1 : Math.ceil((s.year + 1) / ys) * ys
  for (let guard = 0; guard < 2000; guard++, y += ys) {
    const jd = monthStartJd(y, 1, zone)
    if (jd >= t1) break
    if (jd > t0) out.push({ jd, label: yyyy(y) })
  }
  return out
}

/**
 * A lane shorter than this (about four months) reads its time to the day: day ticks and `mm-dd` dates. Its periods
 * are days or weeks long (Yoginī's 10-day Maṅgalā in Maṅgalā, Viṃśottarī's 108-day Sūrya in Sūrya), so a month label
 * would repeat and a month tick would leave the lane with one tick or none.
 */
export const DAY_SPAN = 4 * 30.436875
/** Day tick steps, finest first: every day, every other day, five days, weeks (Mondays), half months (the 1st, the 15th). */
export const DAY_TICK_STEPS = [1, 2, 5, 7, 14] as const

/**
 * The finest day step (days) that keeps a lane of `spanDays` (under DAY_SPAN) over `px` to ≤ 14 ticks at least 50 px
 * apart; null for a longer lane, or one too narrow even for half months (it takes month ticks then).
 */
export function dayTickStep(spanDays: number, px: number): number | null {
  if (!(spanDays < DAY_SPAN) || !(spanDays > 0)) return null
  for (const s of DAY_TICK_STEPS) if (spanDays / s <= TICK_MAX && (px * s) / spanDays >= TICK_MIN_PX) return s
  return null
}

/**
 * `mm-dd` (ISO 8601's month-day): the year is the lane's, stated by the lanes above and in every label's title; the
 * first tick and the first label of a new year inside the lane carry it (`yyyy-mm-dd`, layoutLanes).
 */
const mmdd = (m: number, d: number): string => `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const yyyymmdd = (y: number, m: number, d: number): string => `${String(y).padStart(4, '0')}-${mmdd(m, d)}`

/** An axis tick: its instant and label; a day tick also its year and the label with the year (`2027-01-04`). */
export interface AxisTick {
  jd: number
  label: string
  year?: number
  full?: string
}

/**
 * Day ticks strictly inside (t0, t1) at wall-clock midnights, labelled `mm-dd`: every day (1), the odd days but the
 * 31st (2), the 1st 6th 11th 16th 21st 26th (5), Mondays (7), the 1st and the 15th (14). Each month's 1st carries a
 * tick at steps 2, 5 and 14, so a label never stands far from its month's start.
 */
export function dayTicks(t0: number, t1: number, step: number, zone: WallZone): AxisTick[] {
  const out: AxisTick[] = []
  const s = wallPartsAt(t0, zone)
  const on = (y: number, m: number, d: number): boolean => {
    if (step <= 1) return true
    if (step === 2) return d % 2 === 1 && d !== 31
    if (step === 5) return d <= 26 && d % 5 === 1
    if (step === 7) {
      const w = new Date(Date.UTC(2000, m - 1, d))
      w.setUTCFullYear(y)
      return w.getUTCDay() === 1
    }
    return d === 1 || d === 15
  }
  const cur = new Date(Date.UTC(2000, s.month - 1, s.day))
  cur.setUTCFullYear(s.year)
  for (let guard = 0; guard < 400; guard++, cur.setUTCDate(cur.getUTCDate() + 1)) {
    const y = cur.getUTCFullYear()
    const m = cur.getUTCMonth() + 1
    const d = cur.getUTCDate()
    const jd = dayStartJd(y, m, d, zone)
    if (jd >= t1) break
    if (jd > t0 && on(y, m, d)) out.push({ jd, label: mmdd(m, d), year: y, full: yyyymmdd(y, m, d) })
  }
  return out
}

/**
 * A lane's ticks: day ticks (`mm-dd`) for a lane under DAY_SPAN that has room for them, else month and year ticks.
 * In a lane whose labels read to the day (`how` `day` or `time`, laneDatePrecision), month and year ticks take the
 * labels' grammar too, `11-01`, `12-01`, `01-01` (with their year and full date, so the first of a new year can name it,
 * `2027-01-01`): a lane never stacks `yyyy-mm` ticks over `mm-dd` dates, where `03-12` under `2027-03` would read as
 * March 2012.
 */
export function laneTicks(t0: number, t1: number, px: number, zone: WallZone, how: LaneDates = 'month'): AxisTick[] {
  const ds = dayTickStep(t1 - t0, px)
  if (ds !== null) return dayTicks(t0, t1, ds, zone)
  const ticks = axisTicks(t0, t1, tickStep(t1 - t0, px), zone)
  if (how === 'month') return ticks
  return ticks.map((t) => {
    const w = wallPartsAt(t.jd, zone)
    return { jd: t.jd, label: mmdd(w.month, w.day), year: w.year, full: yyyymmdd(w.year, w.month, w.day) }
  })
}

export type LaneDates = 'month' | 'day' | 'time'

/**
 * How a zoomed lane dates its periods (line 2 of a label), the coarsest grammar that tells every start apart:
 * `month` (`yyyy-mm`, DESIGN §4.7 rule 6); `day` (`mm-dd`) when the lane is under DAY_SPAN or two of its periods start
 * in the same month; `time` (`mm-dd hh:mm`) when two start on the same day (Yoginī's pratyantardaśās of hours inside
 * a 10-day antardaśā). Never a label that says the same thing for two periods.
 */
export function laneDatePrecision(periods: readonly Pick<DashaPeriod, 'startJdUt' | 'endJdUt' | 'zeroLength'>[], t0: number, t1: number, zone: WallZone): LaneDates {
  const months = new Set<string>()
  const days = new Set<string>()
  let sameMonth = false
  for (const p of periods) {
    if (p.zeroLength || p.endJdUt <= p.startJdUt) continue
    const w = wallPartsAt(p.startJdUt, zone)
    const m = `${w.year}-${w.month}`
    const d = `${m}-${w.day}`
    if (days.has(d)) return 'time'
    if (months.has(m)) sameMonth = true
    months.add(m)
    days.add(d)
  }
  return sameMonth || t1 - t0 < DAY_SPAN ? 'day' : 'month'
}

type Box = [number, number, number, number]
/** A vertical stroke of class `cls` at x down a lane from y0 to y1: a run's own edge, which its wide dot's chip covers. */
type Edge = { x: number; cls: string; y0: number; y1: number }
/** Is the stroke one of these edges? */
const isEdge = (ln: { x1: number; y1: number; x2: number; y2: number; cls: string }, own: readonly Edge[]): boolean =>
  ln.x1 === ln.x2 && own.some((e) => e.x === ln.x1 && e.cls === ln.cls && Math.min(ln.y1, ln.y2) >= e.y0 && Math.max(ln.y1, ln.y2) <= e.y1)

/** The mark of a run of segments too narrow even for `+n` (the time bar's RIBBON_DOT). */
export const RUN_DOT = '•'
/** The least run width (beyond the dot) for a centred dot: 0.75 px each side past the audit's 0.5 px text pad. */
const DOT_CLEAR = 1.5
/**
 * The chip of a dot wider than its run, each side of its ink (px): the run's own edge strokes stop this far from the
 * dot, as the pin's stem does at a knock-out chip.
 */
const DOT_CHIP = 1
/**
 * The room a label's date row leaves before its segment's end (§4.7 rule 6 as amended, U4 §2 Lanes): 1.5 px after the
 * date's advance box, the key's 2 px less half a pixel. The date ends in a tabular figure whose own right side bearing
 * is at least 0.59 px at 10 px (Inter's `4`; 0.65 to 0.87 for the others, measured in Electron at opsz 14), so its ink
 * stays at least 2.09 px clear of the boundary, as the key's ink is with 2 px after its advance. With 2 px the 10 px
 * date (`2016-09`, 43.51 px) missed the Sūrya sub-period of every Viṃśottarī lane at 1440 (a twentieth of its parent: of
 * the 965 px lane 48.25, room 45.25 after a + 3) by a quarter of a pixel (QA U4-r3).
 */
const DATE_CLEAR = 1.5

/**
 * The lanes drawing: life lane, then each zoomed lane under a funnel from its parent's span, each with its axis above
 * it; segments labelled at their start (x = a + 3, §4.7 rules 3, 5), the ladder (key over `yyyy-mm`, or `mm-dd` in a
 * lane of days and weeks; in a lane of months the key over its year `yyyy` next, as the axis writes a year at that
 * zoom; then the key alone, centred, then the shorter key forms), a `+n` / `•` mark for each run of
 * segments too narrow for any key, the now pin in every lane that holds now, knock-out chips where its stem crosses a
 * label, and the audit (rule 1 strokes vs text, rule 4 text overlap, rule 3 pin vs text, rule 7 a segment with
 * neither a key nor a run mark).
 */
export function layoutLanes(inp: LanesInput): LanesLayout {
  const { W, now, measure } = inp
  const L = LANE.L
  const R = W - LANE.rightPad
  const prims: LanePrim[] = []
  /**
   * Every text's box; `ko` the now pin's knock-out chip it sits on, `hc` the chip that holds the whole label (over the
   * pre-birth hatch, or a dot wider than its run), if any; `own` the strokes that chip is drawn over (a dot's run edges).
   */
  const texts: (Box & { s: string; ko: Box | null; hc: Box | null; own: readonly Edge[] })[] = []
  /** The pre-birth hatches drawn (rule 1: their strokes may run through no text; a label over one sits on a chip). */
  const hatches: Box[] = []
  const lines: { x1: number; y1: number; x2: number; y2: number; cls: string }[] = []
  /**
   * Every chip drawn (hatch, knock-out and a wide dot's), as drawn: no stroke may run under one (it is painted over the
   * strokes) but its run's own edges under a wide dot's (`own`).
   */
  const chipBoxes: { b: Box; own: readonly Edge[] }[] = []
  const pins: { boxes: [Box, Box]; b: number }[] = []
  const keyOnly: string[] = []
  const yearOnly: string[] = []
  const marks: string[] = []
  const unlabeled: string[] = []
  const errors: string[] = []
  const digits = (t: string): string => toNumerals(t, inp.numerals ?? 'latin')
  /** A period's instant on the wall: the birth itself as entered (display §9.6.5 item 6, `instantWall`). */
  const birthAt: BirthAnchor | null = inp.birthWall ? { jdUt: inp.jdBirth, wall: inp.birthWall } : null
  const wallAt = (jd: number): WallParts => instantWall(jd, inp.zone, birthAt)
  let chips = 0
  const tw = (s: string, f: { px: number; w: 400 | 500 | 600 }): number => measure(s, f.px, f.w)
  /** The run mark's box about its origin: its ink where the drawing measured it (`dotInk`), else its advance over the em box. */
  const dotBox: readonly [number, number, number, number] =
    inp.dotInk ?? [0, -textExtent(RUN_DOT, LANE_FONT.key, inp.ink)[0], tw(RUN_DOT, LANE_FONT.key), textExtent(RUN_DOT, LANE_FONT.key, inp.ink)[1]]
  /** A start-anchored text's box at (x, baseline y): the run mark's `dotBox`, any other text's advance over textExtent. */
  const boxAt = (x: number, y: number, s: string, f: { px: number; w: 400 | 500 | 600 }): Box => {
    if (s === RUN_DOT && f.px === LANE_FONT.key.px && f.w === LANE_FONT.key.w) return [x + dotBox[0], y + dotBox[1], x + dotBox[2], y + dotBox[3]]
    const [up, down] = textExtent(s, f, inp.ink)
    return [x, y - up, x + tw(s, f), y + down]
  }
  const textBox = (x: number, y: number, s: string, f: { px: number; w: 400 | 500 | 600 }, anchor: 'start' | 'middle', ko: Box | null = null, hc: Box | null = null, own: readonly Edge[] = []): Box => {
    const b = boxAt(anchor === 'middle' ? x - tw(s, f) / 2 : x, y, s, f)
    texts.push(Object.assign([...b] as Box, { s, ko, hc, own }))
    return b
  }
  const text = (x: number, y: number, s: string, cls: string, f: { px: number; w: 400 | 500 | 600 }, anchor: 'start' | 'middle' = 'start'): void => {
    textBox(x, y, s, f, anchor)
    prims.push({ k: 'text', t: { cls, x: r1(x), y, text: s, anchor: anchor === 'middle' ? 'middle' : undefined } })
  }
  const line = (x1: number, y1: number, x2: number, y2: number, cls: string): void => {
    lines.push({ x1, y1, x2, y2, cls })
    prims.push({ k: 'line', cls, x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2) })
  }
  const gutters: string[] = []
  /** The gutter's two lines; each must end ≥ 4 px before the lane (its text never runs into the drawing). */
  const gutter = (y: number, a: string, b: string): void => {
    gutters.push(a)
    text(0, y, a, 'lane-l', LANE_FONT.gutter)
    text(0, y + 13, b, 'lane-s', LANE_FONT.gutterSub)
    for (const [t, f] of [[a, LANE_FONT.gutter], [b, LANE_FONT.gutterSub]] as const) if (tw(t, f) > L - 4) errors.push(`lanes: gutter “${t}” runs into the lane (${r1(tw(t, f))} of ${L - 4} px)`)
  }
  /** Line 2 of a label in the lane's grammar; `year` writes a day or time date with its year (`2027-01-12`). */
  const wallDate = (jd: number, how: LaneDates, year = false): string => {
    const w = wallAt(jd)
    const p2 = (x: number): string => String(x).padStart(2, '0')
    if (how === 'month') return digits(`${String(w.year).padStart(4, '0')}-${p2(w.month)}`)
    const d = year ? yyyymmdd(w.year, w.month, w.day) : mmdd(w.month, w.day)
    return digits(how === 'day' ? d : `${d} ${p2(w.hour)}:${p2(w.minute)}`)
  }

  interface Drawn {
    X: (jd: number) => number
    nx: number | null
    /** The key form the lane draws a period with (its rung's form): the zoomed lane's gutter names it so. */
    form: (p: DashaPeriod) => string
  }
  type Font = { px: number; w: 400 | 500 | 600 }
  interface Row {
    x: number
    y: number
    s: string
    f: Font
    cls: string
    /** A date a picked seed's shift moves (`LanesInput.shift`): drawn in the Varies mark, its rule under it. */
    vy?: boolean
  }
  /** A drawn segment (one period, ≥ 2 px) or a band of periods under 2 px, with its label rows once placed. */
  interface Item {
    ps: DashaPeriod[]
    a: number
    b: number
    seg: boolean
    straddles: boolean
    rows: Row[] | null
    onHatch: boolean
    /** Its label is the key alone in a two-line lane (reported once the label is known to be drawn). */
    keyOnly?: string
    /** Its label is the key over its year alone in a lane of months (reported as keyOnly is). */
    yearOnly?: string
  }
  /** The selection bars drawn (rule 1: no text may touch one). */
  const bars: Box[] = []
  const selected: string[] = []
  const selId = (spec: LaneSpec): string | null => (spec.selected ? periodId(spec.selected) : null)
  /** What is drawn as one fill: a labelled segment, a marked run (one band), a band of periods under 2 px, or a run left without a mark (an error). */
  interface Unit {
    items: Item[]
    rows: Row[] | null
    onHatch: boolean
    title: string
    kind: 'seg' | 'run' | 'dense' | 'bare'
    /**
     * A dot wider than its run: the chip it sits on (over the run's own edge strokes, `own`, and no other stroke or
     * text), in place of the run's interior as the box its chips are held to.
     */
    wide?: { inner: Box; own: Edge[] }
  }
  const union = (bs: readonly Box[]): Box => [Math.min(...bs.map((q) => q[0])), Math.min(...bs.map((q) => q[1])), Math.max(...bs.map((q) => q[2])), Math.max(...bs.map((q) => q[3]))]
  const meets = (p: Box, q: Box): boolean => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]
  /**
   * One lane (paint order: fills, hatch, boundaries, lane outline, current outline, pin, chips and labels). Each
   * segment is labelled at its start by the ladder (rule 7), every segment of the lane on one rung of its key forms
   * (the longest form each labelled segment can hold: a lane never mixes yoginīs' names and graha keys). A run of
   * adjacent segments that each cannot carry even their shortest key form is drawn as one band with one mark at its
   * start, `+n` (over the run's start date where it fits) or `•`, whose title names every member (the time bar's
   * life-ribbon grammar, U1 §10); a run too narrow even for the dot is an audit error. `how`: line 2's grammar
   * (laneDatePrecision); `years`: the years the lane's axis row states (its ticks that name one, `2027-01-01`), each at
   * its x.
   */
  const lane = (spec: LaneSpec, y: number, h: number, two: boolean, how: LaneDates = 'month', years: readonly { x: number; year: number }[] = []): Drawn => {
    const { t0, t1 } = spec
    const X = (jd: number): number => L + ((jd - t0) / (t1 - t0)) * (R - L)
    const inSpan = t0 <= now && now < t1
    const nx = inSpan ? Math.round(X(now)) : null
    const pin = nx === null ? null : nowPin(nx, y, y + h)
    const pinBoxes: [Box, Box] | null = nx === null || !pin ? null : [[nx - PIN.head / 2, y - PIN.over, nx + PIN.head / 2, y - PIN.over + PIN.headH], [pin.x0, y - PIN.over, pin.x1, y + h + PIN.over]]
    if (pinBoxes) pins.push({ boxes: pinBoxes, b: y + h + PIN.over })
    // Line 2 of a label: `yyyy-mm`, or `mm-dd` (`mm-dd hh:mm`) in a lane of days and weeks (hours): laneDatePrecision.
    const day: LaneDates = two ? how : 'month'
    const fills: LanePrim[] = []
    const over: LanePrim[] = []
    const labs: LanePrim[] = []
    const birthX = X(inp.jdBirth)
    // A day or time date (`mm-dd`) names no year. The year stands stated at x once the axis row names it at or before x
    // (a tick `2027-01-01`), or a label before x is dated in it; the lane's first year to start with. A label dated in a
    // later year than the one stated at its x writes it, `2027-01-12`, so `01-12` after `12-27` is never ambiguous; when
    // it has no room for the year it keeps the plain date (its title has the year), and the year counts as stated
    // there, so no later label takes it over.
    const stated: { x: number; year: number }[] = [{ x: -Infinity, year: wallAt(t0).year }, ...years]
    const statedAt = (x: number): number => Math.max(...stated.filter((s) => s.x <= x + 1e-6).map((s) => s.year))
    /**
     * Line 2 candidates for a period starting at jd, labelled at tx, longest first. A lane of months: `yyyy-mm`, then its
     * year `yyyy` (the ISO date at the precision the axis writes at that zoom; the title keeps the whole date). A lane of
     * days: with the year when it is due (then without it), else the plain date.
     */
    const datesOf = (jd: number, tx: number): string[] => {
      if (day === 'month') return [wallDate(jd, 'month'), digits(String(wallAt(jd).year).padStart(4, '0'))]
      return wallAt(jd).year > statedAt(tx) ? [wallDate(jd, day, true), wallDate(jd, day)] : [wallDate(jd, day)]
    }
    /**
     * Whether the date `datesOf(jd, tx)[i]` changes over a picked seed's span (`LanesInput.shift`): its form, in the same
     * grammar (with or without its year), at the shift's two ends differs (R-K, W8: marked where it varies, never where
     * it cannot).
     */
    const shift = inp.shift ?? null
    const dateVaries = (jd: number, tx: number, i: number): boolean => {
      if (!shift) return false
      const withYear = day !== 'month' && i === 0 && datesOf(jd, tx).length > 1
      const form = (t: number): string => (day === 'month' ? (i === 0 ? wallDate(t, 'month') : String(wallAt(t).year)) : wallDate(t, day, withYear))
      return form(jd + shift[0]) !== form(jd + shift[1])
    }
    // the two-line labels stand LANE_VY_LIFT higher under a picked seed, so a date's rule clears the lane's bottom edge
    const lift = shift && two ? LANE_VY_LIFT : 0
    /**
     * The ladder at tx (rule 7): `key` over the longest date that fits (the key 2 px clear of the segment's end, the
     * date DATE_CLEAR), then the key alone (centred on the lane), each key form in turn. A label of a lane of months
     * that keeps only its year is reported in `yearOnly`, one with the key alone in `keyOnly`.
     */
    const ladder = (keys: readonly string[], dates: readonly string[], cls: string, tx: number, end: number, path: string | null, varies: (i: number) => boolean): Row[] | null => {
      const room = end - tx
      for (const k of keys) {
        const kw = tw(k, LANE_FONT.key)
        const i = two ? dates.findIndex((d) => room >= Math.max(kw + 2, tw(d, LANE_FONT.date) + DATE_CLEAR)) : -1
        const date = dates[i]
        if (date !== undefined) {
          if (day === 'month' && i > 0 && path) yearOnly.push(`${path} year only (room ${r1(room)})`)
          const vy = varies(i)
          return [
            { x: tx, y: y + h / 2 - 1.5 - lift, s: k, f: LANE_FONT.key, cls },
            { x: tx, y: y + h / 2 + 10 - lift, s: date, f: LANE_FONT.date, cls: vy ? 'seg-d vy' : 'seg-d', ...(vy ? { vy } : {}) },
          ]
        }
        if (room >= kw + 2) {
          if (two && path) keyOnly.push(`${path} key only (room ${r1(room)})`)
          return [{ x: tx, y: y + h / 2 + 4, s: k, f: LANE_FONT.key, cls }]
        }
      }
      return null
    }
    /**
     * Label a segment or run: after the birth line when it straddles birth, else (or when that has no room) at a + 3. A
     * label that starts left of the birth line sits on the pre-birth hatch (a straddling period's fallback, and every
     * period wholly before birth), so it is drawn on a chip in its fill: no hatch stroke runs through its text (rule 1).
     */
    const labelAt = (first: Item, end: number, fit: (tx: number) => Row[] | null): { rows: Row[] | null; onHatch: boolean } => {
      const tx = first.straddles ? birthX + 3 : first.a + 3
      const rows = fit(tx)
      if (rows || !first.straddles) return { rows, onHatch: !!rows && tx < birthX }
      const hatched = fit(first.a + 3)
      return { rows: hatched, onHatch: !!hatched }
    }
    const sel = selId(spec)
    const isSel = (p: DashaPeriod): boolean => sel !== null && periodId(p) === sel
    const textCls = (ps: readonly DashaPeriod[], extra = ''): string =>
      `seg-t${extra}${ps.every((p) => p.endJdUt <= now) ? ' past' : ''}${ps.some((p) => isCurrentPeriod(p, now)) ? ' cur' : ''}${ps.some(isSel) ? ' sel' : ''}`

    // The segments (≥ 2 px) and bands of periods under 2 px (plan-redesign §3.3 LOD: no slivers).
    const items: Item[] = []
    for (const p of spec.periods) {
      if (p.zeroLength) continue
      const a = Math.max(X(p.startJdUt), L)
      const b = Math.min(X(p.endJdUt), R)
      if (b <= a) continue
      const prev = items[items.length - 1]
      if (b - a < 2) {
        if (prev && !prev.seg) {
          prev.b = b
          prev.ps.push(p)
        } else items.push({ ps: [p], a, b, seg: false, straddles: false, rows: null, onHatch: false })
        continue
      }
      items.push({ ps: [p], a, b, seg: true, straddles: p.startJdUt < inp.jdBirth && p.endJdUt > inp.jdBirth, rows: null, onHatch: false })
    }
    /** A run holds now when any of its periods does (its whole band is outlined then, so its mark meets no outline). */
    const holdsNow = (run: readonly Item[]): boolean => run.some((r) => r.ps.some((p) => isCurrentPeriod(p, now)))
    /**
     * The current outline's right stroke over [a, b) (the `cur-o` rect: x round(a) + 0.5, width round(b − a) − 1): the
     * pixel column it paints starts here. A current unit's room ends at it, not at b, so the key's 2 px and the date's
     * DATE_CLEAR are measured from the accent outline (QA U4/S4: a date 1.5 px from b ran into the outline's stroke).
     */
    const curEnd = (a: number, b: number): number => Math.round(a) + Math.max(1, Math.round(b - a) - 1)
    /** Where a segment's label room ends: its outline's inner edge when it is the current period, else its end. */
    const segEnd = (it: Item): number => (isCurrentPeriod(it.ps[0]!, now) ? curEnd(it.a, it.b) : it.b)
    // The lane's rung: the longest key form every segment that can carry one holds (from its start, its widest place);
    // a segment that holds none joins a run (pass 2). `Ju` beside `Bhrāmarī` and `Siddhā` would read as Guru's period.
    let rung = 0
    for (const it of items) {
      if (!it.seg) continue
      const forms = inp.forms(it.ps[0]!)
      const room = segEnd(it) - (it.a + 3)
      const best = forms.findIndex((k) => room >= tw(k, LANE_FONT.key) + 2)
      if (best > rung) rung = best
    }
    const keysOf = (p: DashaPeriod): string[] => {
      const forms = inp.forms(p)
      return [...new Set(forms.slice(Math.min(rung, forms.length - 1)))]
    }

    // Pass 1: each segment with its own label when its ladder has room. A period that straddles birth is labelled after
    // the birth line (its hatch stays clear); when the part after birth is too narrow, at its start, on a chip in its
    // fill over the hatch (a label marks where a period begins).
    for (const it of items) {
      if (!it.seg) continue
      const p = it.ps[0]!
      const had = keyOnly.length
      const hadYear = yearOnly.length
      let due = false
      const end = segEnd(it)
      const placed = labelAt(it, end, (tx) => {
        const dates = datesOf(p.startJdUt, tx)
        due = day !== 'month' && dates.length > 1
        return ladder(keysOf(p), dates, textCls([p]), tx, end, p.path.join('›'), (i) => dateVaries(p.startJdUt, tx, i))
      })
      if (keyOnly.length > had) it.keyOnly = keyOnly.splice(had).pop()
      if (yearOnly.length > hadYear) it.yearOnly = yearOnly.splice(hadYear).pop()
      // A dated label in a year not yet stated states it, with the year or (no room for it) without.
      if (due && placed.rows?.[1]) stated.push({ x: placed.rows[1].x, year: wallAt(p.startJdUt).year })
      it.rows = placed.rows
      it.onHatch = placed.onHatch
    }

    // Pass 2: what is drawn as one fill. A run of unlabelled items holding a segment becomes one band with a mark.
    /** The run mark's ink across, and its middle about its origin (`dotBox`). */
    const dotW = dotBox[2] - dotBox[0]
    const dotMid = (dotBox[0] + dotBox[2]) / 2
    /**
     * A unit's interior, the pixels no stroke paints: right of its start stroke (boundary, lane or current outline: one
     * column), left of the next boundary, its current outline's right stroke or the lane outline's, between the outline's
     * top and bottom.
     */
    const interior = (a: number, b: number, cur: boolean): Box => [Math.round(a) + 1, y + 1, cur ? curEnd(a, b) : Math.min(Math.round(b), R - 1), y + h - 1]
    /** A chip as drawn (its rect at 0.1 px, as r1 writes it, inside `inner`): the box the audit holds a label's text against. */
    const clampChip = (u: Box, inner: Box): Box => {
      const x0 = Math.max(r1(u[0]), inner[0])
      const y0 = Math.max(r1(u[1]), inner[1])
      const w = r1(Math.min(r1(u[2]), inner[2]) - x0)
      const hh = r1(Math.min(r1(u[3]), inner[3]) - y0)
      return [x0, y0, x0 + w, y0 + hh]
    }
    /**
     * A label's chips as drawn, inside `inner`: `hc` holding every row (`whole`: over the hatch, or a dot wider than its
     * run), `ko` over the now pin's stem, and which rows the stem crosses. Each row's chip box is its whole text box
     * (boxAt: ascenders, descenders and the Devanagari vowel signs included, so no stroke reaches a glyph; a dot's ink),
     * 1.5 px wider each side and 0.5 px taller each way. A two-line label's spans 3.8 … 26.8 of its 28 px lane (2.6 …
     * with a Devanagari key's upper vowel sign), inside the lane outline. The rows the stem would cross share one
     * knock-out chip, drawn over the stem (QA U4-q2: it held the cap height only, and the ū-hook of `सू` hung out of it
     * into the stem); it takes in the stem's whole width, so no sliver of a stem that grazes the label's edge runs beside
     * it (U4-f3, `सू` at 1366); never past the unit's own strokes (its boundary and its current outline stay whole).
     */
    const labelChips = (rows: readonly Row[], whole: boolean, inner: Box): { hc: Box | null; ko: Box | null; hit: boolean[] } => {
      // a marked date's box reaches its Varies rule's foot (the `seg-vy` line, 0.5 px under the date's box, 1 px
      // wide), so a chip under it holds the rule too
      const ink = rows.map((r): Box => {
        const b = boxAt(r.x, r.y, r.s, r.f)
        return [b[0] - 1.5, b[1] - 0.5, b[2] + 1.5, b[3] + (r.vy ? 1.5 : 0.5)]
      })
      const hc = whole ? clampChip(union(ink), inner) : null
      const hit = pin ? ink.map((bx) => pin.x1 + 1 > bx[0] && pin.x0 - 1 < bx[2]) : ink.map(() => false)
      const hits = ink.filter((_, k) => hit[k])
      if (!pin || !hits.length) return { hc, ko: null, hit }
      const u = union(hits)
      return { hc, ko: clampChip([Math.min(u[0], Math.max(pin.x0 - 0.5, inner[0])), u[1], Math.max(u[2], Math.min(pin.x1 + 0.5, inner[2])), u[3]], inner), hit }
    }
    /**
     * A run too narrow for its dot between its strokes (a one-year sign at a narrow width, QA U4-f2): the dot over the
     * run, its middle as near the run's as it goes, on a chip DOT_CHIP px past its ink each side. That chip is drawn over
     * the run's own edges (its boundaries; its current outline's sides when it holds now), as the knock-out chip is over
     * the pin's stem, and over no other stroke: inside the lane outline, clear of a neighbour's current outline, of the
     * labels either side (the one before is painted under it) and of the chips of the label after it (painted later, they
     * would hide the dot). Null when no place over the run has that room.
     */
    const wideDot = (k: number, j: number, lo: number, hi: number, cur: boolean, row: (tx: number) => Row[]): { rows: Row[]; wide: { inner: Box; own: Edge[] } } | null => {
      const first = items[k]!
      const last = items[j]!
      const prev = items[k - 1]
      const next = items[j + 1]
      const edge = (x: number, cls: string): Edge => ({ x, cls, y0: y, y1: y + h })
      const own: Edge[] = [edge(Math.round(first.a) + 0.5, 'seg-o'), edge(Math.round(last.b) + 0.5, 'seg-o')]
      if (cur) own.push(edge(Math.round(first.a) + 0.5, 'cur-o'), edge(curEnd(first.a, last.b) + 0.5, 'cur-o'))
      // The pixel columns of the strokes it must leave whole: the lane outline's sides; the neighbours' other boundaries
      // and, when one is current, its outline's sides (the one after's left side is in the run's end column).
      const cols: number[] = [L, R - 1]
      const segCur = (it: Item): boolean => it.seg && isCurrentPeriod(it.ps[0]!, now)
      if (prev) cols.push(Math.round(prev.a))
      if (next) cols.push(Math.round(next.b))
      for (const nb of [prev, next]) if (nb && segCur(nb)) cols.push(Math.round(nb.a), curEnd(nb.a, nb.b))
      const near = [prev, next].flatMap((nb) => (nb?.rows ?? []).map((r) => boxAt(r.x, r.y, r.s, r.f)))
      const later = next?.rows ? labelChips(next.rows, next.onHatch, interior(next.a, next.b, segCur(next))) : null
      const covers = [later?.hc, later?.ko].filter((c): c is Box => !!c)
      const fits = (c: number): { rows: Row[]; wide: { inner: Box; own: Edge[] } } | null => {
        const rows = row(c - dotMid)
        const ink = boxAt(rows[0]!.x, rows[0]!.y, RUN_DOT, LANE_FONT.key)
        const inner: Box = [Math.floor((ink[0] - DOT_CHIP) * 10) / 10, y + 1, Math.ceil((ink[2] + DOT_CHIP) * 10) / 10, y + h - 1]
        const chip = clampChip([ink[0] - 1.5, ink[1] - 0.5, ink[2] + 1.5, ink[3] + 0.5], inner)
        if (chip[0] < L + 1 || chip[2] > R - 1) return null
        if (cols.some((x) => chip[0] < x + 1 && x < chip[2])) return null
        if (near.some((t) => meets(chip, t))) return null
        const pad: Box = [ink[0] - 0.5, ink[1] - 0.5, ink[2] + 0.5, ink[3] + 0.5]
        if (covers.some((c) => meets(pad, c))) return null
        return { rows, wide: { inner, own } }
      }
      // From the middle between its strokes outward, while the dot's ink is over the run's span (a run at the lane's end
      // whose interior is a pixel wide: the dot over its start edge, its chip in the run's tone).
      const mid = (lo + hi) / 2
      const [c0, c1] = [first.a - dotW / 2, last.b + dotW / 2]
      for (let d = 0; d <= Math.max(mid - c0, c1 - mid) + 1e-9; d += 0.1)
        for (const c of d ? [mid - d, mid + d] : [mid]) {
          const got = c > c0 && c < c1 ? fits(c) : null
          if (got) return got
        }
      return null
    }
    /** A run as one band: `+n` (over the run's start date where it fits), else the dot on one line at the label's
     *  start, else the dot centred between the run's strokes (a lone 1-year Cara sign), else the dot wider than the run
     *  on its chip (wideDot); or the room it lacked. */
    const asRun = (k: number, j: number): Unit | { room: number } => {
      const run = items.slice(k, j + 1)
      const ps = run.flatMap((r) => r.ps)
      const first = run[0]!
      const last = run[run.length - 1]!.b
      // A run that holds now is outlined whole: its room ends at the outline's inner edge, its right stroke there.
      const cur = holdsNow(run)
      const end = cur ? curEnd(first.a, last) : last
      const cls = textCls(ps, ' mark')
      const dotRow = (tx: number): Row[] => [{ x: tx, y: y + h / 2 + 4, s: RUN_DOT, f: LANE_FONT.key, cls }]
      // `+n` says "n periods here": a run of one period is never `+1` (it reads as one more hidden), always the dot.
      const placed = labelAt(first, end, (tx) => (ps.length > 1 ? ladder([digits(`+${ps.length}`)], datesOf(ps[0]!.startJdUt, tx), cls, tx, end, null, (i) => dateVaries(ps[0]!.startJdUt, tx, i)) : null) ?? (end - tx >= dotBox[2] + 2 ? dotRow(tx) : null))
      // The strokes either side: the boundary at the run's start (or the birth line it straddles; the lane outline
      // for the first; the current outline's left stroke is in the same column), and the next boundary (never left of
      // `end`), the current outline's right stroke, or the lane outline.
      const lo = first.straddles ? birthX : Math.round(first.a) + 0.5
      const hi = Math.min(cur ? end + 0.5 : end, R - 0.5)
      const title = ps.map(inp.title).join('\n')
      const rows = placed.rows ?? (hi - lo >= dotW + DOT_CLEAR ? dotRow((lo + hi) / 2 - dotMid) : null)
      // A centred dot left of the birth line sits on the hatch: on a chip too.
      if (rows) return { items: run, rows, onHatch: placed.rows ? placed.onHatch : rows[0]!.x + dotBox[0] < birthX, title, kind: 'run' }
      const wide = wideDot(k, j, lo, hi, cur, dotRow)
      return wide ? { items: run, rows: wide.rows, onHatch: false, title, kind: 'run', wide: wide.wide } : { room: hi - lo }
    }
    const names = (run: readonly Item[]): string => run.flatMap((r) => r.ps.map((p) => p.path.join('›'))).join(', ')
    const units: Unit[] = []
    for (let k = 0; k < items.length; k++) {
      const it = items[k]!
      if (it.rows) {
        units.push({ items: [it], rows: it.rows, onHatch: it.onHatch, title: inp.title(it.ps[0]!), kind: 'seg' })
        continue
      }
      const s0 = k
      let j = k
      while (j + 1 < items.length && !items[j + 1]!.rows) j += 1
      const run = items.slice(s0, j + 1)
      k = j
      // A band of periods under 2 px between labelled segments keeps its own title (the LOD rule: no slivers).
      if (!run.some((r) => r.seg)) {
        const ps = run.flatMap((r) => r.ps)
        units.push({ items: run, rows: null, onHatch: false, title: `${digits(String(ps.length))} periods too short to draw apart`, kind: 'dense' })
        continue
      }
      // The run is the unlabelled items between two labelled segments and no more: a segment that holds its own key keeps
      // it (QA U4-f2: a one-year Cara sign too narrow for the dot's advance took Mithuna's labelled segment into `+2`).
      const got = asRun(s0, j)
      if ('room' in got) {
        const what = `${names(run)} (room ${r1(got.room)} need ${r1(dotW + DOT_CLEAR)})`
        unlabeled.push(what)
        errors.push(`lanes: unlabeled ${what}`)
        // Drawn as they are, each still named by its fill's title.
        for (const r of run) units.push({ items: [r], rows: null, onHatch: false, title: r.seg ? inp.title(r.ps[0]!) : `${digits(String(r.ps.length))} periods too short to draw apart`, kind: r.seg ? 'bare' : 'dense' })
        continue
      }
      units.push(got)
    }
    for (const u of units) {
      if (u.kind === 'run') {
        marks.push(`${u.rows![0]!.s}: ${names(u.items)}`)
        // Rule 7 as QA U4-f2 holds it: a run's mark stands for segments too narrow for their own key, never one that
        // holds its shortest key form (2 px clear of its end, from a + 3).
        for (const it of u.items) {
          if (!it.seg) continue
          const p = it.ps[0]!
          const room = segEnd(it) - (it.a + 3)
          const need = Math.min(...inp.forms(p).map((f) => tw(f, LANE_FONT.key))) + 2
          if (room >= need) errors.push(`lanes: the run mark “${u.rows![0]!.s}” takes in ${p.path.join('›')}, which holds its key (room ${r1(room)} ≥ ${r1(need)})`)
        }
      }
      // A key-only or year-only label (two-line lanes) is reported only when it is still drawn (not folded into a run).
      if (u.kind === 'seg' && u.items[0]!.keyOnly) keyOnly.push(u.items[0]!.keyOnly)
      if (u.kind === 'seg' && u.items[0]!.yearOnly) yearOnly.push(u.items[0]!.yearOnly)
    }

    /**
     * Draw a label's rows: a chip over the hatch when it sits there (or a dot wider than its run: `own`, the run's edges
     * it covers), a knock-out chip where the stem crosses it (labelChips). A chip on the selected period's span is in its
     * fill (the surface and the wash), so it never shows as a lighter box. `inner`: the unit's interior, the pixels no
     * stroke paints (inside its boundaries, its current outline and the lane outline), or a wide dot's chip; every chip
     * is clamped to it, so a chip, drawn after them, covers no stroke but `own`.
     */
    const place = (rows: Row[], fill: string, onHatch: boolean, title: string, selSpan: readonly [number, number] | null, inner: Box, own: readonly Edge[] | null): void => {
      const onSel = !!selSpan && rows[0]!.x >= selSpan[0] && rows[0]!.x < selSpan[1]
      const tag = own ? ' wide-ko' : ''
      const { hc, ko, hit } = labelChips(rows, onHatch || !!own, inner)
      for (const d of [hc, ko]) {
        if (!d) continue
        chipBoxes.push({ b: d, own: own ?? [] })
        labs.push({ k: 'rect', cls: `${onSel ? 'seg-sel' : fill}${tag} pin-ko`, x: d[0], y: d[1], w: r1(d[2] - d[0]), h: r1(d[3] - d[1]) })
        if (onSel) labs.push({ k: 'rect', cls: `sel-w${tag} pin-ko`, x: d[0], y: d[1], w: r1(d[2] - d[0]), h: r1(d[3] - d[1]) })
      }
      chips += hit.filter(Boolean).length
      labs.push({ k: 'label', title, rows: rows.map((r) => ({ cls: r.cls, x: r1(r.x), y: r.y, text: r.s })) })
      rows.forEach((r, k) => {
        const b = textBox(r.x, r.y, r.s, r.f, 'start', hit[k] ? ko : null, hc, own ?? [])
        // a marked date's Varies rule: 1 px dotted, 0.5 px under its box, under the date alone (the river's `br-vy`)
        if (r.vy) labs.push({ k: 'line', cls: 'seg-vy', x1: r1(b[0]), y1: r1(b[3] + 0.5), x2: r1(b[2]), y2: r1(b[3] + 0.5) })
      })
    }

    /** The selected period's own span in a unit (at least 2 px, centred on a narrower one), or null. */
    const selSpan = (u: Unit): [number, number] | null => {
      const p = u.items.flatMap((it) => it.ps).find(isSel)
      if (!p) return null
      const a = Math.max(X(p.startJdUt), L)
      const b = Math.min(X(p.endJdUt), R)
      if (b - a >= 2) return [a, b]
      const c = Math.min(Math.max((a + b) / 2, L + 1), R - 1)
      return [c - 1, c + 1]
    }

    // Pass 3: draw. Fills alternate over the drawn units (a band under 2 px keeps its own tone); every fill names what
    // it holds on hover (its title, labelled or not: §4.7 rule 7); a boundary at each unit's start but the first.
    let alt = -1
    for (const u of units) {
      const a = u.items[0]!.a
      const b = u.items[u.items.length - 1]!.b
      if (u.kind === 'dense') {
        fills.push({ k: 'rect', cls: 'seg-a seg-dense', x: r1(a), y, w: r1(Math.max(2, b - a)), h, title: u.title })
        const sd = selSpan(u)
        if (sd) {
          fills.push({ k: 'rect', cls: 'seg-sel', x: r1(sd[0]), y, w: r1(sd[1] - sd[0]), h, title: u.title })
          fills.push({ k: 'rect', cls: 'sel-w', x: r1(sd[0]), y, w: r1(sd[1] - sd[0]), h, title: u.title })
          const bar: Box = [sd[0], y + h - 1, sd[1], y + h + 1]
          bars.push(bar)
          over.push({ k: 'rect', cls: 'sel-bar', x: r1(bar[0]), y: bar[1], w: r1(bar[2] - bar[0]), h: 2 })
          selected.push(spec.selected!.path.join('›'))
        }
        continue
      }
      alt += 1
      const fill = alt % 2 ? 'seg-b' : 'seg-a'
      fills.push({ k: 'rect', cls: fill, x: r1(a), y, w: r1(b - a), h, title: u.title })
      // The selected period's own span (inside a band too): the surface and the accent wash over it, the selected row's
      // fill (DESIGN §2.1, its measured contrast), with a 2 px accent bar on its bottom edge (a shape, so colour is not
      // the only signal; the current segment's sign is its outline and the pin), drawn after the lane outline.
      const sp = selSpan(u)
      if (sp) {
        fills.push({ k: 'rect', cls: 'seg-sel', x: r1(sp[0]), y, w: r1(sp[1] - sp[0]), h, title: u.title })
        fills.push({ k: 'rect', cls: 'sel-w', x: r1(sp[0]), y, w: r1(sp[1] - sp[0]), h, title: u.title })
        const bar: Box = [sp[0], y + h - 1, sp[1], y + h + 1]
        bars.push(bar)
        over.push({ k: 'rect', cls: 'sel-bar', x: r1(bar[0]), y: bar[1], w: r1(bar[2] - bar[0]), h: 2 })
        selected.push(spec.selected!.path.join('›'))
      }
      for (const it of u.items) {
        const p = it.ps[0]!
        const preEnd = Math.min(it.b, birthX)
        if (it.seg && p.startJdUt < inp.jdBirth && preEnd > it.a) {
          fills.push({ k: 'rect', cls: 'pre', x: r1(it.a), y, w: r1(preEnd - it.a), h, hatch: true, title: inp.preTitle(p) })
          hatches.push([it.a, y, preEnd, y + h])
        }
      }
      if (alt > 0) {
        const bx = Math.round(a) + 0.5
        lines.push({ x1: bx, y1: y, x2: bx, y2: y + h, cls: 'seg-o' })
        fills.push({ k: 'line', cls: 'seg-o', x1: bx, y1: y, x2: bx, y2: y + h })
      }
      // The current-segment outline is drawn after the lane outline, so its top and bottom edges are whole (rule 5).
      // A run that holds now is outlined whole: around a member's own span inside it, the outline ran through the run's
      // mark and under its chip (QA U4/S4); the pin still says where in the band now is. Its four strokes join the
      // rule 1 audit.
      const cur = u.kind === 'run' ? holdsNow(u.items) : u.items[0]!.seg && isCurrentPeriod(u.items[0]!.ps[0]!, now)
      if (cur) {
        const ox = Math.round(a) + 0.5
        const ow = Math.max(1, Math.round(b - a) - 1)
        over.push({ k: 'rect', cls: 'cur-o', x: ox, y: y + 0.5, w: ow, h: h - 1, rx: 1 })
        lines.push({ x1: ox, y1: y, x2: ox, y2: y + h, cls: 'cur-o' }, { x1: ox + ow, y1: y, x2: ox + ow, y2: y + h, cls: 'cur-o' })
        lines.push({ x1: ox, y1: y + 0.5, x2: ox + ow, y2: y + 0.5, cls: 'cur-o' }, { x1: ox, y1: y + h - 0.5, x2: ox + ow, y2: y + h - 0.5, cls: 'cur-o' })
      }
      // The chips are held to the unit's interior, or to a wide dot's chip (over its run's own edges).
      if (u.rows) place(u.rows, fill, u.onHatch, u.title, sp, u.wide ? u.wide.inner : interior(a, b, cur), u.wide?.own ?? null)
    }
    prims.push(...fills)
    prims.push({ k: 'rect', cls: 'seg-o lane-o', x: L + 0.5, y: y + 0.5, w: R - L - 1, h: h - 1, rx: 1.5 })
    lines.push({ x1: L + 0.5, y1: y, x2: L + 0.5, y2: y + h, cls: 'lane-o' }, { x1: R - 0.5, y1: y, x2: R - 0.5, y2: y + h, cls: 'lane-o' })
    lines.push({ x1: L, y1: y + 0.5, x2: R, y2: y + 0.5, cls: 'lane-o' }, { x1: L, y1: y + h - 0.5, x2: R, y2: y + h - 0.5, cls: 'lane-o' })
    prims.push(...over)
    if (pin) prims.push({ k: 'path', cls: 'now-pin', d: pin.d })
    prims.push(...labs)
    const form = (p: DashaPeriod): string => keysOf(p)[0] ?? ''
    return { X, nx, form }
  }

  const clearOfHead = (nx: number | null, x: number, w: number): boolean => nx === null || Math.abs(x - nx) >= w / 2 + PIN.head / 2 + 3
  const [life, ...zoomed] = inp.lanes
  let y: number = LANE.axis0
  let H = 0
  if (life) {
    const yl = y + 6
    const first = lane(life, yl, LANE.life, false)
    // Life axis (baseline y): the now year over the pin, `birth yyyy` at its tick, decades clear of both.
    const reserved: [number, number][] = []
    let nowSpan: [number, number] | null = null
    if (first.nx !== null) {
      const w = tw(inp.nowYear, LANE_FONT.now)
      text(first.nx, y, inp.nowYear, 'now-t', LANE_FONT.now, 'middle')
      nowSpan = [first.nx - w / 2, first.nx + w / 2]
      reserved.push(nowSpan)
    }
    // `birth yyyy` at its tick, start-anchored; also when the first MD starts at birth (Cara), at the lane's left edge.
    // It is never dropped: where the now year stands there (a birth within a year or two of now, as an unknown time's
    // chart dated last year), it ends at its tick instead, else it shares the row with the now year 4 px before it (after
    // it, for a birth still to come), its tick still at the birth. It wins over the decade ticks, placed after it.
    if (inp.jdBirth >= life.t0 && inp.jdBirth < life.t1) {
      const bx = first.X(inp.jdBirth)
      const s = `birth ${digits(String(wallAt(inp.jdBirth).year))}`
      const w = tw(s, LANE_FONT.tick)
      line(Math.round(bx) + 0.5, y + 3.5, Math.round(bx) + 0.5, yl, 'birth')
      const clear = (x0: number): boolean => x0 >= 0 && x0 + w <= W && !reserved.some((r) => x0 + w > r[0] - 4 && x0 < r[1] + 4)
      const tries = [bx, bx - w]
      if (nowSpan && first.nx !== null) tries.push(bx <= first.nx ? Math.min(bx, nowSpan[0] - 4) - w : Math.max(bx, nowSpan[1] + 4))
      const x0 = tries.find(clear)
      if (x0 !== undefined) {
        text(x0, y, s, 'tick-t', LANE_FONT.tick)
        reserved.push([x0 - 2, x0 + w + 2])
      } else errors.push(`lanes: no room for “${s}”`)
    }
    const step = tickStep(life.t1 - life.t0, R - L)
    for (const t of axisTicks(life.t0, life.t1, step, inp.zone).map((q) => ({ ...q, label: digits(q.label) }))) {
      const x = first.X(t.jd)
      const w = tw(t.label, LANE_FONT.tick)
      if (reserved.some((r) => x + w / 2 > r[0] - 4 && x - w / 2 < r[1] + 4)) continue
      if (x - w / 2 < 0 || x + w / 2 > W) continue
      line(Math.round(x) + 0.5, y + 3.5, Math.round(x) + 0.5, yl, 'tick')
      text(x, y, t.label, 'tick-t', LANE_FONT.tick, 'middle')
    }
    gutter(y + 14, life.gutter[0], life.gutter[1])
    y = yl + LANE.life
    H = y + LANE.bottom
    let prev = first
    zoomed.forEach((spec, k) => {
      const deepest = k === zoomed.length - 1
      const y2 = y + LANE.funnel + LANE.axisRow
      // Funnel below the previous lane, into this lane's axis row (the zoomed parent's span to the full width).
      const xa = prev.X(spec.t0)
      const xb = prev.X(spec.t1)
      prims.push({ k: 'path', cls: 'zoom', d: `M${r1(xa)} ${y}L${L} ${y + LANE.funnel}H${R}L${r1(xb)} ${y}Z` })
      line(xa, y, L, y + LANE.funnel, 'zoom-l')
      line(xb, y, R, y + LANE.funnel, 'zoom-l')
      // Line 2's grammar for the lane's labels, and its axis row in the same grammar (laneTicks).
      const how = laneDatePrecision(spec.periods, spec.t0, spec.t1, inp.zone)
      const X = (jd: number): number => L + ((jd - spec.t0) / (spec.t1 - spec.t0)) * (R - L)
      const nx = spec.t0 <= now && now < spec.t1 ? Math.round(X(now)) : null
      let nowBox: [number, number] | null = null
      let nowAt: number | null = null
      if (deepest && nx !== null) {
        // The now label sits 1 px above the tick labels, so its box clears the pin head (rule 3).
        const nw = tw(inp.nowText, LANE_FONT.now)
        nowAt = Math.min(Math.max(nx, nw / 2), W - nw / 2)
        nowBox = [nowAt - nw / 2 - 6, nowAt + nw / 2 + 6]
      }
      // Month and year ticks, or day ticks (`mm-dd`) in a lane under about four months (laneTicks). A tick whose label
      // would come within 4 px of the one before is dropped (a short month end), never overprinted. The first tick in
      // `mm-dd` drawn in a year later than the lane's first carries the year (`2027-01-01`: a lane across new year), and
      // so states it for the labels at and after it.
      const ticks: { x: number; label: string; year: number | null }[] = []
      let right = -Infinity
      let tickYear = wallAt(spec.t0).year
      for (const t of laneTicks(spec.t0, spec.t1, R - L, inp.zone, how)) {
        const newYear = t.full !== undefined && t.year !== undefined && t.year > tickYear ? t.year : null
        const label = digits(newYear !== null && t.full !== undefined ? t.full : t.label)
        const x = X(t.jd)
        const w = tw(label, LANE_FONT.tick)
        if (!clearOfHead(nx, x, w)) continue
        if (nowBox && x + w / 2 > nowBox[0] && x - w / 2 < nowBox[1]) continue
        if (x - w / 2 < L || x + w / 2 > R || x - w / 2 < right + 4) continue
        ticks.push({ x, label, year: newYear })
        right = x + w / 2
        if (newYear !== null) tickYear = newYear
      }
      const drawn = lane(
        spec,
        y2,
        LANE.lane,
        true,
        how,
        ticks.flatMap((t) => (t.year === null ? [] : [{ x: t.x, year: t.year }])),
      )
      if (nowAt !== null) text(nowAt, y2 - 6, inp.nowText, 'now-t', LANE_FONT.now, 'middle')
      for (const t of ticks) {
        line(Math.round(t.x) + 0.5, y2 - 2, Math.round(t.x) + 0.5, y2, 'tick')
        text(t.x, y2 - 5, t.label, 'tick-t', LANE_FONT.tick, 'middle')
      }
      gutter(y2 + 11, spec.zoom ? spec.zoom.label(prev.form(spec.zoom.p)) : spec.gutter[0], spec.gutter[1])
      y = y2 + LANE.lane
      H = y + LANE.bottom
      prev = drawn
    })
  }

  // Audit (§4.7): no stroke crosses text; no two texts overlap; the pin's head touches no text and its stem only a
  // label on its chip; the tail stays inside the drawing (and, above, every segment carries a key or a run mark).
  // A wide dot's own run edges run under its chip, so only the parts of the dot that chip leaves uncovered (none) count.
  for (const ln of lines)
    for (const t of texts)
      if ((isEdge(ln, t.own) ? outsideChip(t, t.hc) : [t]).some((q) => segHitsBox(ln.x1, ln.y1, ln.x2, ln.y2, [q[0] - 0.5, q[1], q[2] + 0.5, q[3]]))) errors.push(`lanes: ${ln.cls} line crosses text “${t.s}”`)
  // A chip is painted after every stroke of its lane: one that reaches a stroke's pixels hides part of it (a boundary,
  // the current outline or the lane outline), but a wide dot's chip over its run's own edges. An axis-aligned 1 px
  // stroke paints the column (row) its centre is in.
  for (const { b: c, own } of chipBoxes)
    for (const ln of lines) {
      if (isEdge(ln, own)) continue
      const px: Box | null = ln.x1 === ln.x2 ? [ln.x1 - 0.5, Math.min(ln.y1, ln.y2), ln.x1 + 0.5, Math.max(ln.y1, ln.y2)] : ln.y1 === ln.y2 ? [Math.min(ln.x1, ln.x2), ln.y1 - 0.5, Math.max(ln.x1, ln.x2), ln.y1 + 0.5] : null
      const hit = px ? Math.min(c[2], px[2]) - Math.max(c[0], px[0]) > 1e-6 && Math.min(c[3], px[3]) - Math.max(c[1], px[1]) > 1e-6 : segHitsBox(ln.x1, ln.y1, ln.x2, ln.y2, c)
      if (hit) errors.push(`lanes: a chip covers the ${ln.cls} stroke at ${r1(ln.x1)}`)
    }
  // The pre-birth hatch is strokes too: a text over it must sit on its chip.
  for (const hb of hatches) for (const t of texts) if (outsideChip(t, t.hc).some((q) => q[0] < hb[2] && hb[0] < q[2] && q[1] < hb[3] && hb[1] < q[3])) errors.push(`lanes: the pre-birth hatch runs through text “${t.s}”`)
  // The selection bar is a stroke too (2 px on the lane's bottom edge): no text may touch it.
  for (const bb of bars) for (const t of texts) if (t[0] < bb[2] && bb[0] < t[2] && t[1] < bb[3] && bb[1] < t[3]) errors.push(`lanes: the selection bar touches text “${t.s}”`)
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i]!
      const b = texts[j]!
      if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) errors.push(`lanes: text overlap “${a.s}” / “${b.s}”`)
    }
  for (const pn of pins) {
    if (pn.b > H) errors.push('lanes: now pin runs past the drawing')
    // The head touches no text at all; the stem only the part of a label its knock-out chip covers.
    pn.boxes.forEach((bx, k) => {
      for (const t of texts) if (outsideChip(t, k === 1 ? t.ko : null).some((q) => bx[0] - 1 < q[2] && q[0] < bx[2] + 1 && bx[1] < q[3] && q[1] < bx[3])) errors.push(`lanes: now pin ${k ? 'stem' : 'head'} touches text “${t.s}”`)
    })
  }
  return { W, H, prims, errors, keyOnly, yearOnly, marks, unlabeled, chips, pins: pins.length, selected, gutters }
}

// ---------------------------------------------------------------------------------------------------
// The engine's daśā warnings in the user's words (DESIGN I2: no developer strings; IAST in displayed text)
// ---------------------------------------------------------------------------------------------------

/**
 * A warning under the lanes header: the sentence shown, and whether the rule is unverified (W6: the shared Unverified tag
 * after the sentence, the reason in its title). A note that words an engine warning carries that warning's code and
 * source (the view's own notes carry none).
 */
export interface DashaNote {
  text: string
  severity: ChartWarning['severity']
  unverified: boolean
  /** The Aṣṭottarī applicability that could not be decided (the view words its own note then, once). */
  undecided?: boolean
  /**
   * The words of the note the birth time leaves open (an unknown time, or ±U about a known one), `text.slice(start,
   * end)`: written in the shared Varies mark (W8, W16), `title` its title (whose value it is: the birth the periods
   * assume, W10; or why it varies within ±U).
   */
  open?: { start: number; end: number; title: string }
  /** The engine warning this note words: its code and spec source (the explorer's `data-code` / `data-src`). */
  code?: ChartWarning['code']
  source?: string
}

/** Why a daśā rule carries the Unverified tag (its title, W6): the engine flags it UNVERIFIED_RULE (dashas §8). */
export const UNVERIFIED_RULE_TITLE = 'Unverified: no source settles this rule'

/**
 * The sources of the engine's year-model warnings (dashas §1.2 true solar years, §1.2.2 calendar years; common.ts
 * `yearModelWarnings`): the rule for boundaries inside a year of the two non-linear year lengths (dashas §8 items 3, 15).
 */
const YEAR_RULE_SOURCES: ReadonlySet<string> = new Set(['dashas §1.2', 'dashas §1.2.2, §8 item 15'])

/**
 * The tree's unverified year rule as its note words it (the inspector's Derivation tags its year line with it, W6), or
 * null when the engine raised none (a linear year has no sub-year rule to verify). Lookups only: the engine's warning.
 */
export function yearRuleNote(tree: Pick<DashaTree, 'warnings'>, names: NoteNames): DashaNote | null {
  const w = tree.warnings.find((x) => x.code === 'UNVERIFIED_RULE' && YEAR_RULE_SOURCES.has(x.source))
  return w ? dashaWarningNote(w, names) : null
}

/**
 * A sentence split before its last word (`['… of that civil ', 'year.']`), so the Unverified tag after it travels with
 * that word and never starts a line of its own; a closing parenthetical travels whole (`['year · calendar years ',
 * '(birth anniversaries)']`: a line never breaks inside it before the tag). A one-word text is all last word.
 */
export function splitLastWord(text: string): [string, string] {
  const end = text.trimEnd()
  const open = end.endsWith(')') ? end.lastIndexOf('(') : -1
  const i = open === 0 || (open > 0 && /\s/.test(text[open - 1] ?? '')) ? open : text.search(/\S+\s*$/)
  return i <= 0 ? ['', text] : [text.slice(0, i), text.slice(i)]
}

/**
 * An Aṣṭottarī applicability rule (dashas §4.4) by its name, as a note under the lanes header writes it: the graha in
 * the label mode, as the tree beside it names it (`Rāhu from the Lagna lord` in English and IAST, `राहु from the Lagna lord` in
 * Devanagari; QA cohesion: the note wrote `Rāhu` over rows reading `Ra Rahu`). Empty for an unknown rule id.
 */
export function applicabilityRuleName(rule: string, names: Pick<NoteNames, 'point'>): string {
  switch (rule) {
    case 'rahuFromLagnaLord':
      return `${names.point('Ra')} from the Lagna lord`
    case 'pakshaDayNight':
      return 'Pakṣa + day/night'
    case 'always':
      return 'Always'
    default:
      return ''
  }
}

/**
 * The Aṣṭottarī applicability note under the lanes header (dashas §4.4), or null where there is none: a tree without
 * the flag (another system's) and the `always` rule. `rule` is the chart's setting, for a tree that does not name its
 * rule. On a known birth time the flag is a fact of the chart: `Aṣṭottarī applies to this chart under the rule “Rāhu
 * from the Lagna lord”.` While the birth time is unknown it is the flag of the birth the periods assume, and both
 * conditional rules read what the birth time moves (the Lagna and its lord's sign; the day or night of the birth and
 * its pakṣa: unknown-time UT-6.1 item 3, "Its applicability is itself indeterminate"), so on such a chart (`open`: the
 * birth's instant as the seed note writes it, and the Varies mark's title naming it, W10) the note says it depends on
 * the birth time and gives that birth's value in the shared Varies mark (W8, W16): `Whether Aṣṭottarī applies under
 * the rule “Rāhu from the Lagna lord” depends on the birth time; for a birth at 2025-10-08 12:00 it applies.` (QA w2r
 * U4: New Delhi 2025-10-08 read `applies to this chart` as a plain fact, though it does not apply from 00:10 to 04:48
 * or from 13:46 to 16:56 IST). An undecided flag (null: no day or night at the birth, or no pakṣa) is `undecided`, the
 * engine's own note saying it and why. A known time whose flag the engine reads otherwise within ±U (`open` with no
 * birth: the river's `useAshtottariSpread`, IN-river §11.3) keeps the known time's words and marks its value in the
 * shared Varies mark, `title` saying why, so the text does not change when those reads land. Lookups only (D24): the
 * engine's flag.
 */
export function ashtottariApplicabilityNote(tree: Pick<DashaTree, 'applicable' | 'applicabilityRule'>, rule: string, names: Pick<NoteNames, 'point'>, open: { birth?: string; title: string } | null): DashaNote | null {
  const id = tree.applicabilityRule ?? rule
  if (tree.applicable === undefined || id === 'always') return null
  const name = applicabilityRuleName(id, names)
  if (tree.applicable === null) return { text: `Whether Aṣṭottarī applies under the rule “${name}” cannot be decided for this chart; the periods are shown regardless.`, severity: 'info', unverified: false, undecided: true }
  if (!open?.birth) {
    const value = tree.applicable ? 'applies' : 'does not apply'
    const text = `Aṣṭottarī ${value} to this chart under the rule “${name}”${tree.applicable ? '.' : '; the periods are shown regardless.'}`
    const start = 'Aṣṭottarī '.length
    return { text, severity: 'info', unverified: false, ...(open ? { open: { start, end: start + value.length, title: open.title } } : {}) }
  }
  const head = `Whether Aṣṭottarī applies under the rule “${name}” depends on the birth time; for a birth at ${open.birth} it `
  const value = tree.applicable ? 'applies' : 'does not apply'
  return {
    text: `${head}${value}.${tree.applicable ? '' : ' The periods are shown regardless.'}`,
    severity: 'info',
    unverified: false,
    open: { start: head.length, end: head.length + value.length, title: open.title },
  }
}

/** The engine's ASCII terms in IAST, for a message the table below does not word itself. */
const IAST_TERMS: readonly [RegExp, string][] = [
  [/\bVimshottari\b/g, 'Viṃśottarī'],
  [/\bAshtottari\b/g, 'Aṣṭottarī'],
  [/\bYogini\b/g, 'Yoginī'],
  [/\bChara\b/g, 'Cara'],
  [/\bmahadasha\(s\)/g, 'mahādaśās'],
  [/\bmahadashas\b/g, 'mahādaśās'],
  [/\bmahadasha\b/g, 'mahādaśā'],
  [/\bantardasha\b/g, 'antardaśā'],
  [/\bdashas\b/g, 'daśās'],
  [/\bdasha\b/g, 'daśā'],
  [/\bpaksha\b/g, 'pakṣa'],
  [/\bnakshatra\b/g, 'nakṣatra'],
]

/** How a note names what it speaks of, in the label mode (names.ts `signName`, `pointName`). */
export interface NoteNames {
  sign: (s: number) => string
  point: (p: PointId) => string
}

/**
 * A daśā warning of the engine as the explorer shows it: worded here for the rules the engine names by code and source
 * (dashas §1.2, §2.6, §4.4, §5), else the engine's message with its terms in IAST; `(UNVERIFIED)` never shows in the
 * sentence (the view tags the note with the shared Unverified badge instead, W6). `names` names a sign index
 * (DASHA_ZERO_LENGTH carries it in `data`) and a graha in the label mode, as the tree beside the note names them
 * (`Rahu` in English, `Rāhu` in IAST).
 */
export function dashaWarningNote(w: Pick<ChartWarning, 'code' | 'severity' | 'message' | 'source' | 'data'>, names: NoteNames): DashaNote {
  const sign = names.sign
  const unverified = w.code === 'UNVERIFIED_RULE' || /UNVERIFIED/.test(w.message)
  const note = (text: string, extra: Partial<DashaNote> = {}): DashaNote => ({ text, severity: w.severity, unverified, code: w.code, source: w.source, ...extra })
  if (w.code === 'DASHA_ZERO_LENGTH' && typeof w.data?.sign === 'number') {
    const cycle = typeof w.data.cycle === 'number' ? w.data.cycle : 1
    return note(`Cara: the ${sign(w.data.sign)} mahādaśā of cycle ${cycle} has no years and is left out.`)
  }
  if (w.code === 'DASHA_RANGE_LIMITED') {
    const before = /(\d+) before 1800/.exec(w.message)?.[1]
    const after = /(\d+) after 2399/.exec(w.message)?.[1]
    const n = (k: string, when: string): string => `${k} ${k === '1' ? 'mahādaśā' : 'mahādaśās'} ${when}`
    const parts = [before ? n(before, 'before 1800') : '', after ? n(after, 'after 2399') : ''].filter(Boolean)
    if (parts.length) return note(`True solar years need the Sun’s place at every boundary: ${parts.join(' and ')} fall outside the ephemeris and are not shown. Choose another daśā year length for the whole timeline.`)
  }
  if (w.code === 'UNVERIFIED_RULE') {
    switch (w.source) {
      case 'dashas §2.6':
        return note('Viṃśottarī from the Lagna has no time-based balance; the Lagna’s place in its nakṣatra gives the balance.')
      case 'dashas §4.4':
        return note('Whether Aṣṭottarī applies under the rule “Pakṣa + day/night” cannot be decided: the pakṣa or the day or night of the birth is not known. The periods are shown regardless.', { undecided: true })
      case 'dashas §4.4, §8 item 9':
        return note('The rule “Pakṣa + day/night” rests on BPHS 46.23, which the translations attach to different daśās.')
      case 'dashas §1.2':
        return note('True solar years: boundaries inside a year divide the Sun’s motion in that year in proportion.')
      case 'dashas §1.2.2, §8 item 15':
        return note('Calendar years: whole years fall on the birth anniversary; boundaries inside a year are linear fractions of that civil year.')
      case 'dashas §5.3, §8 item 8':
        return note('Cara (BPHS variant): the co-lord strength and exaltation readings have no verified source.')
      case 'dashas §5.9':
        return note(`Cara: reversing the mahādaśā order when ${names.point('Ke')} is in the seed sign has no verified source.`)
      case 'dashas §5.5':
        return note('Cara: a second cycle that repeats the first cycle’s years has no verified source.')
    }
  }
  let text = w.message.replace(/\s*\(UNVERIFIED\)/g, '').replace(/\s*\bUNVERIFIED\b\.?/g, '').trim()
  for (const [re, to] of IAST_TERMS) text = text.replace(re, to)
  return note(text)
}

// ---------------------------------------------------------------------------------------------------
// The derivation's share line (DESIGN §5 Inspector · Period; a check of the engine's numbers, D24)
// ---------------------------------------------------------------------------------------------------

/** The engine's full Mahādaśā lengths in whole years, by key, and their sum over one cycle (read from the tree). */
export function mdYears(tree: DashaTree): { of: Map<string, number>; total: number } {
  const of = new Map<string, number>()
  for (const md of tree.periods) {
    const y = wholeYearsOf(md, tree.yearDays)
    const k = String(md.key)
    if (y !== null && !of.has(k)) of.set(k, y)
  }
  let total = 0
  for (const y of of.values()) total += y
  return { of, total }
}

/**
 * A span of days as the derivation prints it: `1034.89 d` from one day on, else its own clock pair (`6h 34m`, `42m
 * 37s`: display §9.6.1, as the inspector's Duration writes the same period, `ownDuration`), never `0.00 d`.
 */
export function derivationSpan(days: number, numerals: Numerals = 'latin'): string {
  return days >= 1 ? formatDays(days, 2, numerals) : formatClockDuration(days, numerals)
}

/**
 * The share line's operand, and the `= …` of the parent's step, which writes the same length. When the result is in
 * days, `derivationSpan` (the reference's `1034.89 d`, 16 of 120 years: `137.98 d`). When it is in clock units (a
 * child under one day), the parent's length to the second: `{H}h {MM}m {SS}s` under a day, `{D}d {H}h {MM}m {SS}s`
 * from one on (the leading unit unpadded, the others in two digits, as display §9.6.1's clock units and the
 * countdown's exact form write them), from the same elapsed seconds `S = floor((E + ε)·86400)` as the result. So the
 * equation as printed works out to its result within the truncation of the result's last unit, whatever the lord's
 * share (QA U4-q1: `12h 10m` × 7 of 120 years works out to 42m 35s, not the `42m 37s` printed; `8.70 d` × 10 of 120
 * can fall two minutes short of a result printed to the minute). The tree's column and the Duration row keep their
 * own forms.
 */
export function shareOperand(parentDays: number, childDays: number, numerals: Numerals = 'latin'): string {
  if (childDays >= 1) return derivationSpan(parentDays, numerals)
  const S = Math.max(0, Math.floor((parentDays + DURATION_EPSILON_DAYS) * 86_400))
  const D = Math.floor(S / 86_400)
  const H = Math.floor((S % 86_400) / 3600)
  const M = Math.floor((S % 3600) / 60)
  const p2 = (x: number): string => String(x).padStart(2, '0')
  const out = D > 0 ? `${D}d ${H}h ${p2(M)}m ${p2(S % 60)}s` : H > 0 ? `${H}h ${p2(M)}m ${p2(S % 60)}s` : M > 0 ? `${M}m ${p2(S % 60)}s` : `${S}s`
  return toNumerals(out, numerals)
}

/**
 * Whether a period's instants are written to the second where its length is written beside them (the inspector's
 * Starts / Ends over its Duration): under an hour, where display §9.6.1 writes the length in minutes and seconds
 * (`42m 37s`, `18s`), so the instants carry the unit the length ends in (`10:10:54 → 10:53:32`, `42m 37s`). From an hour
 * on the length is truncated to the minute (`12h 10m`) and the instants are written to the minute as everywhere else.
 * The same elapsed seconds as the length (`clockSeconds`). Each instant and the length are the engine's values, each
 * truncated on its own, so a difference taken from the printed figures can be one unit off (`10:53:32 − 10:10:54` is
 * 42m 38s beside `42m 37s`), as DESIGN's `2024-10-26 → 2027-08-27 = 1034.89 d` between dates already is.
 */
export function instantsToSecond(p: Pick<DashaPeriod, 'startJdUt' | 'endJdUt'>): boolean {
  return Math.max(0, Math.floor((p.endJdUt - p.startJdUt + DURATION_EPSILON_DAYS) * 86_400)) < 3600
}

/**
 * The unit a derivation step writes its length in (`stepLength`), so that its instants are written to it
 * (`stepInstants`): null when the length is in days or in years, months and days (`1034.89 d`, the operand of a share
 * line in days; `19y 0m 0d`); else the clock pair it is written in: `dh` (`1d 7h`, a period of a day or more among
 * siblings under a day, `fineUnit`), `hm` (`12h 10m`), `ms` (`42m 37s`) or `s` (`18s`), a period under a day reading
 * its own pair (`ownDuration`). QA cohesion: a Sūkṣmadaśā of `1d 7h` was written between dates alone
 * (`1973-04-22 → 1973-04-24 = 1d 7h`, two days on its face), because the instants followed the step's elapsed days and
 * the length its sibling group's pair.
 */
export function stepUnit(p: DashaPeriodSpan, yearDays: number, unit: FineUnit | null, shareChildDays: number | null): FineUnit | null {
  if (shareChildDays !== null && shareChildDays >= 1) return null
  if (!isSubDay(p, yearDays)) return unit
  const S = clockSeconds(p)
  return S >= 3600 ? 'hm' : S >= 60 ? 'ms' : 's'
}

/**
 * How a derivation step writes its two instants (U4.md §1), from the unit its length is written in (`stepUnit`): a
 * length in days or years by their dates (`2024-10-26 → 2027-08-27 = 1034.89 d`); a length in clock units with their
 * times, to the minute (`1973-04-22 22:21 → 1973-04-24 05:40 = 1d 7h`, `10:10 → 22:21 = 12h 10m`) or, when the length
 * reads seconds (`ms`, `s`), to the second (`10:10:54 → 10:53:32 = 42m 37s`), so a length never carries a unit its
 * instants lack (a date alone would read `1973-04-22 → 1973-04-22`, or two days beside `1d 7h`); and when both instants
 * fall on one date in the daśā zone, that date once: `1973-04-22 10:10 → 22:21`. Each instant and the length are the
 * engine's values, each truncated on its own, so a difference taken from the printed figures can be one unit off
 * (`22:21 − 10:10` is 12h 11m beside `12h 10m`), as DESIGN's `2024-10-26 → 2027-08-27 = 1034.89 d` between dates already
 * is (1035 days on the calendar). Writing the instants to the second would not close it: in the first Mahādaśā of the
 * e2e chart 50 of 130 sub-day steps would still differ by a second.
 */
export function stepInstants(unit: FineUnit | null, a: Pick<WallParts, 'year' | 'month' | 'day'>, b: Pick<WallParts, 'year' | 'month' | 'day'>): { start: 'date' | 'dateTime'; end: 'date' | 'dateTime' | 'time'; seconds: boolean } {
  if (unit === null) return { start: 'date', end: 'date', seconds: false }
  return { start: 'dateTime', end: a.year === b.year && a.month === b.month && a.day === b.day ? 'time' : 'dateTime', seconds: unit === 'ms' || unit === 's' }
}

/**
 * The `= …` of a derivation step that names its two instants: the period's own length (`ownDuration`), in the unit
 * `stepUnit` names, its instants written to that unit (`stepInstants`): `19y 0m 0d` between dates, `1d 7h` and `12h 10m`
 * between times to the minute, `42m 37s` between times to the second. The parent of a share line whose result is in
 * days writes the share line's operand (`shareChildDays` ≥ 1: `2024-10-26 → 2027-08-27 = 1034.89 d`, the `1034.89 d`
 * the share line multiplies, DESIGN §5 Inspector · Period). Under a share line in clock units it writes its own length
 * too: the share line keeps its operand to the second (`12h 10m 49s`, so that the share line works out as printed:
 * shareOperand), while the step above reads `10:10 → 22:21 = 12h 10m`. The instants and the length are each the
 * engine's value truncated on its own (`stepInstants`), so their printed difference can be one unit off. QA cohesion:
 * the step read `1973-04-22 10:10 → 22:21 = 12h 10m 49s`, instants to the minute beside a length to the second, and its
 * `= 12h 10m 49s` wrapped onto a line of its own.
 */
export function stepLength(p: DashaPeriodSpan, yearDays: number, unit: FineUnit | null, shareChildDays: number | null, numerals: Numerals = 'latin'): string {
  if (shareChildDays !== null && shareChildDays >= 1) return shareOperand(p.endJdUt - p.startJdUt, shareChildDays, numerals)
  return ownDuration(p, yearDays, unit, numerals)
}

/**
 * Whether a system subdivides a period in proportion to the lords' years (dashas §2.3 Viṃśottarī, §4.3 Aṣṭottarī,
 * §3 Yoginī under `yogini.subdivision = proportional`); Cara's antardaśās are equal twelfths (§5.6) and Yoginī's
 * `equal` subdivision eighths, so no share line is ever printed for them.
 */
export function proportionalRule(system: DashaSystem, settings: Pick<CalcSettings, 'dasha'>): boolean {
  if (system === 'vimshottari' || system === 'ashtottari') return true
  return system === 'yogini' && settings.dasha.yogini.subdivision === 'proportional'
}

/**
 * The share line's operands, `{ ly, total }` (the child's lord's years of the cycle's total), when the system's rule
 * is proportional, the year linear, and the engine's own MD lengths reproduce the engine's child to 1e-9 of its
 * parent: a check of the engine's numbers, never a computed date. Null otherwise.
 */
export function shareOf(tree: DashaTree, settings: Pick<CalcSettings, 'dasha'>, parent: DashaPeriod | null, child: DashaPeriod): { ly: number; total: number } | null {
  if (!parent || !proportionalRule(tree.system, settings) || dashaYearModel(tree.yearLength) !== 'linear') return null
  const { of, total } = mdYears(tree)
  const ly = of.get(String(child.key))
  if (ly === undefined || !(total > 0)) return null
  const py = parent.endYearsFromBirth - parent.startYearsFromBirth
  const cy = child.endYearsFromBirth - child.startYearsFromBirth
  if (!(py > 0) || Math.abs(cy / py - ly / total) > 1e-9) return null
  return { ly, total }
}

