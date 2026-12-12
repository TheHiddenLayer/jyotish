/**
 * The unknown-time daśā chooser (S4; docs/spec/unknown-time.md UT-6, NORTH-STAR UX-011: "1–3 candidate start lords with
 * spans. It draws no dasha bars until a candidate is chosen."). Lookups only (D24): the candidates, their spans and
 * first-mahādaśā bounds are the engine's (`chart.unknownTime`); a picked candidate's periods are the engine's tree of a
 * birth at one instant of its span (the chart itself when that instant is the working moment, else `computeChart` of
 * the same place, clock and settings at the middle of the span).
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { toNumerals, zoneOffsetMs, type Numerals } from '@shared/format'
import type { ChartInput, ChartResult, DashaSeedCandidate, DashaSystem, DashaTree, GrahaArc, PlanetId, SignIndex, YoginiName } from '@shared/types'
import { SYSTEM_LABEL, periodTitleName } from './dasha'
import { degMin } from './format'
import { YOGINI_PLANET, type LabelMode } from './names'
import { chartZone, jdToMs, wallParts, zoneAt, type ZoneTime } from './time'

/** One candidate as the chooser lists it. */
export interface DashaCandidateRow {
  /** Stable within the chart: system, seed lord and span start. */
  id: string
  c: DashaSeedCandidate
  /** The working moment falls in its span, so the chart's own tree (computed at that moment) is this candidate's. */
  working: boolean
  /**
   * The birth instant its periods are computed for: the working moment, else the middle of its span on a whole minute
   * of the chart's clock (a whole second when the minute would leave the span by less than a second).
   */
  at: number
}

/**
 * What the explorer shows for a system: its tree (`known`: the time is known, or the system's tree does not depend on
 * it), no tree (`unavailable`: its seed is the lagna, UT-6.1), or the candidates to choose from (`choose`).
 */
export type DashaCandidateState = { kind: 'known' } | { kind: 'unavailable'; reason: 'lagnaSeed' } | { kind: 'choose'; rows: DashaCandidateRow[] }

const SECOND = 1 / 86_400

export function candidateId(c: Pick<DashaSeedCandidate, 'system' | 'seedLord' | 'utWindow'>): string {
  return `${c.system}:${String(c.seedLord)}@${c.utWindow.start}`
}

/** The chooser's state for `system` (UT-6; UT-7.2 `indeterminate` `dashas.<system>`). */
export function dashaCandidateState(chart: Pick<ChartResult, 'unknownTime' | 'indeterminate' | 'input' | 'time'>, system: DashaSystem): DashaCandidateState {
  const ut = chart.unknownTime
  if (!ut || !(chart.indeterminate ?? []).includes(`dashas.${system}`)) return { kind: 'known' }
  if (ut.unavailable.some((u) => u.system === system)) return { kind: 'unavailable', reason: 'lagnaSeed' }
  const zone = chartZone(chart.input, chart.time)
  const rows = ut.dashaCandidates
    .filter((c) => c.system === system)
    .map((c): DashaCandidateRow => {
      const working = c.utWindow.start <= ut.workingJdUt && ut.workingJdUt < c.utWindow.end
      return { id: candidateId(c), c, working, at: working ? ut.workingJdUt : spanMiddle(c.utWindow.start, c.utWindow.end, zone) }
    })
  return { kind: 'choose', rows }
}

/**
 * The engine's key for an Aṣṭottarī applicability (dashas §4.4) the birth time leaves open (W14, requested of ENGINE:
 * listed only when the flag can differ over the birth day).
 */
export const ASHTOTTARI_APPLICABLE_KEY = 'dashas.ashtottari.applicable'

/**
 * Whether the Aṣṭottarī applicability is open on the tab's chart (unknown-time UT-6.1 item 3: "Its applicability is
 * itself indeterminate (UT-7.2 `dashas.ashtottari`)"): the engine's per-item key `ASHTOTTARI_APPLICABLE_KEY`, and until
 * the engine lists it, the tree's own `dashas.ashtottari`, which it lists on every unknown-time chart (unknownTime.ts
 * `alwaysKeys`). Lookups only (D24). A chart whose time is known lists neither.
 */
export function ashtottariApplicabilityOpen(chart: Pick<ChartResult, 'indeterminate'>): boolean {
  const k = chart.indeterminate ?? []
  return k.includes(ASHTOTTARI_APPLICABLE_KEY) || k.includes('dashas.ashtottari')
}

/** The middle of [s, e) on a whole minute of the clock `zone`, else on a whole second, kept a second inside the span. */
export function spanMiddle(s: number, e: number, zone: ReturnType<typeof chartZone>): number {
  const mid = (s + e) / 2
  const w = wallParts(mid, zone)
  const toMinute = mid - (w.second / 60 / 1440)
  if (toMinute >= s + SECOND && toMinute < e - SECOND) return toMinute
  return mid - (w.second - Math.floor(w.second)) * SECOND
}

/**
 * The known-time input of a birth at `at` on the chart's own clock (its zone, LMT or fixed offset; the birthplace
 * clock of an LMT era): the wall time `at` reads there, to the whole second, with its offset as the choice for a
 * clock time that occurs twice. The place, the time mode and every other field are the chart's; the iṣṭakāla and a
 * pinned resolution belong to the entered birth and are left out.
 */
export function candidateInput(chart: { input: ChartInput; time: ZoneTime }, at: number): ChartInput {
  const zone = chartZone(chart.input, chart.time)
  const w = wallParts(at, zone)
  const plain = zoneAt(zone, jdToMs(at))
  const offsetMinutes = plain.kind === 'iana' ? zoneOffsetMs({ kind: 'iana', zone: plain.zone }, jdToMs(at)) / 60_000 : plain.offsetMinutes
  const input: ChartInput = {
    ...chart.input,
    timeKnown: true,
    timeMode: chart.input.timeMode === 'ishtakala' ? 'zone' : chart.input.timeMode,
    dateTime: { year: w.year, month: w.month, day: w.day, hour: w.hour, minute: w.minute, second: Math.floor(w.second) },
    offsetChoice: chart.input.timeMode === 'zone' || chart.input.timeMode === 'ishtakala' ? { offsetMinutes } : null,
  }
  delete input.ishtakala
  delete input.pinnedResolution
  return input
}

/**
 * Whether a candidate's computed tree is the candidate's: its birth within 2 s of `at` (the engine's UT1 against the
 * clock time's UTC, display §9.6.0, and the whole second) and its first mahādaśā (the one running at birth) the
 * candidate's seed lord.
 */
export function candidateTreeHolds(tree: Pick<DashaTree, 'jdBirthUt' | 'periods'>, row: Pick<DashaCandidateRow, 'c' | 'at'>): boolean {
  if (Math.abs(tree.jdBirthUt - row.at) > 2 * SECOND) return false
  const md1 = tree.periods.find((p) => !p.zeroLength && p.startJdUt <= tree.jdBirthUt && tree.jdBirthUt < p.endJdUt)
  return md1 !== undefined && md1.key === row.c.seedLord
}

/** The graha born of a seed's yoginī (names.ts, BPHS 46.195–199), as the engine's period `planet` gives it; else undefined. */
export function seedPlanet(row: Pick<DashaCandidateRow, 'c'>): PlanetId | undefined {
  // One of the nine, as the engine's period `planet` is.
  return row.c.system === 'yogini' ? (YOGINI_PLANET[row.c.seedLord as YoginiName] as PlanetId) : undefined
}

/** A seed's lord in words, as a title names a period (`Rāhu`, `Guru` without its alias; a yoginī with the graha born of her, `Piṅgalā (Sūrya)`). */
export function seedLordName(row: Pick<DashaCandidateRow, 'c'>, mode: LabelMode): string {
  return periodTitleName({ system: row.c.system, key: row.c.seedLord, planet: seedPlanet(row) }, mode)
}

/**
 * Whose birth a tree of `system` assumes, for a reader away from the explorer (the period inspector in any section):
 * null when the chart's birth time is known, or the system's tree does not depend on it (`dashaCandidateState`
 * `known`); else `{ row }`, the seed whose tree it is (`candidateTreeHolds`: the chart's own tree is the working
 * moment's seed's, a candidate birth's tree its seed's), or `{ row: null }` for a tree no seed gives (a lagna seed's,
 * which the explorer never draws), whose dates still assume a birth at the tree's own instant. Read from the tree, not
 * from the pick: a period stays in focus after the pick changes (a section switch, the time bar), and its dates are
 * still its own tree's.
 */
export function treeSeed(natal: Pick<ChartResult, 'unknownTime' | 'indeterminate' | 'input' | 'time'>, system: DashaSystem, tree: Pick<DashaTree, 'jdBirthUt' | 'periods'>): { row: DashaCandidateRow | null } | null {
  const st = dashaCandidateState(natal, system)
  if (st.kind === 'known') return null
  return { row: st.kind === 'choose' ? (st.rows.find((r) => candidateTreeHolds(tree, r)) ?? null) : null }
}

/**
 * What a seed fixes of the Moon (W10; W8 read the other way): over the day of an unknown birth time the Moon may change
 * sign and nakṣatra, but a seed holds it to its own span, so a Moon fact the day leaves open is certain under the seed
 * when the engine's spans give it one value over that span. Lookups only (D24): `sign` is the value of the one
 * `unknownTime.moonSigns` span that holds the seed's `utWindow`, null when the window meets two (an Aṣṭottarī group, or
 * a nakṣatra, that crosses a sign: Kṛttikā runs from Meṣa into Vṛṣabha); `nakshatra` is the seed's own (`c.nakshatras`:
 * one for Viṃśottarī and Yoginī), null for an Aṣṭottarī group of several.
 */
export interface SeedMoon {
  row: DashaCandidateRow
  sign: SignIndex | null
  nakshatra: number | null
}

/**
 * The engine's root tolerance (panchanga §9.1, 0.01 s): the sign spans and the seeds' nakṣatra spans are found by
 * separate searches, so the one crossing that ends a sign and a nakṣatra (0° Meṣa, Siṃha, Dhanus) can stand that far
 * apart in the two lists. An overlap no longer than that is the searches' disagreement, not a span the Moon holds.
 */
const ROOT_TOLERANCE = 0.01 / 86_400

export function seedMoon(natal: Pick<ChartResult, 'unknownTime'>, row: DashaCandidateRow): SeedMoon {
  const { start, end } = row.c.utWindow
  const signs = (natal.unknownTime?.moonSigns ?? []).filter((m) => Math.min(m.end, end) - Math.max(m.start, start) > ROOT_TOLERANCE)
  return { row, sign: signs.length === 1 ? signs[0]!.value : null, nakshatra: row.c.nakshatras.length === 1 ? row.c.nakshatras[0]! : null }
}

/**
 * What can still vary once a seed is picked (unknown-time UT-6.4, W14): the engine's keys and graha arcs over the seed's
 * span, `c.indeterminate` and `c.arcs`, which the chart's candidates carry (null for a candidate without them: the
 * renderer mock's, `unknownTimeAlternatives`'). `facts` is the shape the shared tests read (planetFacts `cellVaries`,
 * `stateTagVaries`): the span's keys in place of the day's, the tab's chart's record beside them (those tests read only
 * that the time is unknown), so a fact under a seed is marked by the same test as over the day, read on the span. A fact
 * the span leaves out is the same at every birth time it allows. Lookups only (D24).
 *
 * New Delhi 2025-10-08 (E15-V02), seed Budha, 00:00–01:28:12 IST: the engine leaves out `bodies.Mo.sign`,
 * `bodies.Mo.nakshatra` and `vargas.vargottama.D9.Mo` (the Moon in Revatī's last pāda, Mīna in D1 and in D9, all along:
 * pyswisseph 359.08° at 00:00, 359.54° at 00:44, 359.999° at 01:28) and keeps `lagna` and `houses` (the Lagna from
 * Mithuna 27°52′ into Karka); Ketu (mean node) reads 142.4654° to 142.4621° (`Le 22°27′` at both ends).
 */
export interface SeedSpan {
  row: DashaCandidateRow
  facts: Pick<ChartResult, 'indeterminate' | 'unknownTime' | 'karakas'>
  arcs: Record<PlanetId, GrahaArc>
}

export function seedSpan(natal: Pick<ChartResult, 'unknownTime' | 'karakas'>, row: DashaCandidateRow): SeedSpan | null {
  const { indeterminate, arcs } = row.c
  if (!natal.unknownTime || indeterminate === undefined || arcs === undefined) return null
  return { row, facts: { indeterminate, unknownTime: natal.unknownTime, karakas: natal.karakas }, arcs }
}

/**
 * Whether a graha's in-sign degree as `degMin` writes it (`22°27′`, truncated) can read otherwise over one of the
 * engine's arcs (UT-8 `lo` … `hi`: the day's, or a seed's span's, UT-6.4): its two ends written so, each with its sign,
 * and compared (W14: presentation only, as model/labels `degreeVaries` does for the chart's degrees). Truncation keeps
 * the order, so ends that read alike hold every longitude between them. Open without an arc. Ketu on New Delhi
 * 2025-10-08: 142.4654° to 142.4621° over seed Budha's span, `22°27′` at both ends, certain; over the day (to
 * 142.4124°, `22°24′`) open.
 */
export function degMinOpen(arc: Pick<GrahaArc, 'lo' | 'hi'> | undefined): boolean {
  if (!arc || arc.hi - arc.lo >= 30) return true
  const shown = (lon: number): string => {
    const x = ((lon % 360) + 360) % 360
    const sign = Math.floor(x / 30)
    return `${sign} ${degMin(x - sign * 30)}`
  }
  return shown(arc.lo) !== shown(arc.hi)
}

/**
 * Whether the Moon's nakṣatra at the birth a picked seed's periods assume (the Daśā view's Seed chip) can be another at
 * another birth time the seed allows (W16): the seed's span holds more than one nakṣatra (an Aṣṭottarī group: Revatī,
 * Aśvinī and Bharaṇī all day on New Delhi 2025-10-08). A Viṃśottarī or Yoginī seed is one nakṣatra's span, which fixes
 * it, and so does a group whose span the Moon spends in one of its nakṣatras. The engine's candidate, a lookup (D24);
 * false without a seed or for another system's.
 */
export function seedNakshatraOpen(row: Pick<DashaCandidateRow, 'c'> | null, system: DashaSystem): boolean {
  return row !== null && row.c.system === system && new Set(row.c.nakshatras).size > 1
}

/**
 * The first mahādaśā's end over a seed's span (unknown-time UT-6.3, `md1EndEarliest` … `md1EndLatest`), each end as
 * `date` writes it (the daśā date, components/Dasha `dashaDate`), and whether the two read otherwise (`open`): the
 * chooser's column and the Daśā view's note write the range (`ends between 2025-10-08 and 2026-12-09`) when open and
 * the one date when not. Null where the engine leaves a bound undefined (dashas R1). A lookup and a comparison of two
 * formatted engine values (W14), no daśā arithmetic (D24).
 */
export interface SeedMd1Ends {
  earliest: string
  latest: string
  open: boolean
}

export function seedMd1Ends(row: Pick<DashaCandidateRow, 'c'>, date: (jdUt: number) => string): SeedMd1Ends | null {
  const { md1EndEarliest: lo, md1EndLatest: hi } = row.c
  if (lo === null || hi === null) return null
  const earliest = date(lo)
  const latest = date(hi)
  return { earliest, latest, open: earliest !== latest }
}

/**
 * Whether the Daśā view's elapsed share (the Seed chip) and Birth balance can read otherwise at another birth a picked
 * seed allows (W8, W14; QA w2r finU4-q1): both are the tree's, at the one birth its periods assume, and over the seed's
 * span the share rises and the balance falls strictly with the birth (unknown-time §6.3 "Monotonicity": the first
 * mahādaśā's end falls strictly over a segment). The engine gives the range of the one number they move, the first
 * mahādaśā's end (`seedMd1Ends`), which the note beneath the chips writes; the chips are marked exactly when that range
 * is one (the note's `ends between … and …`), and plain when its two ends read one date (the note's `ends on …`). With
 * a bound undefined (dashas R1) a span of any length moves them, so they are marked. False without a seed, or for
 * another system's seed.
 *
 * New Delhi 2025-10-08 (E15-V02): seed Budha [00:00, 01:28:12.94) ends between 2025-10-08 and 2026-12-09 (the share
 * from 93.10 % to 100 %, the balance from 1y 2m to 0d), the Aṣṭottarī seed Rāhu (all day) between 2028-08-05 and
 * 2031-12-23: both open. The chips' own two ends are not in the engine's record (requested of ENGINE: the share, the
 * balance and the sensitivity at the span's ends); until they are, the first mahādaśā's two dates decide. They can
 * differ from the chips' only on a span of minutes at the day's edge (the slowest case, a 1-year Maṅgalā seed, moves
 * its first mahādaśā's end at least 0.18 d per minute of birth), where a span holds the Moon for so short a time that
 * the dates and the chips may each straddle a boundary the other does not.
 */
export function seedBalanceOpen(row: Pick<DashaCandidateRow, 'c'> | null, system: DashaSystem, date: (jdUt: number) => string): boolean {
  if (row === null || row.c.system !== system) return false
  const ends = seedMd1Ends(row, date)
  return ends === null ? row.c.utWindow.end > row.c.utWindow.start : ends.open
}

/** Whether `tree`'s birth is the unknown-time chart's working moment (within the 2 s `candidateTreeHolds` allows). */
export function atWorkingMoment(natal: Pick<ChartResult, 'unknownTime'>, tree: Pick<DashaTree, 'jdBirthUt'>): boolean {
  const ut = natal.unknownTime
  return ut !== undefined && Math.abs(tree.jdBirthUt - ut.workingJdUt) <= 2 * SECOND
}

// ---------------------------------------------------------------------------------------------------
// The picked seed (UX-011), one store for every reader: the Daśā view, the time bar's chain, the inspector's hint
// ---------------------------------------------------------------------------------------------------

/**
 * The seed picked per chart and system: module state, so a view switch keeps it, and an external store, so what the
 * Daśā view shows can be said elsewhere (the time bar's chain, the inspector's empty state). Keyed by the chart's daśā
 * trees (`chart.dashas`), as the explorer's cache of lazy children is: ⌘S and a file read back give the tab a new chart
 * object around the very same trees and candidates, and the pick stays; a recomputed chart has new trees, perhaps other
 * candidates, and its chooser starts again.
 */
const picks = new WeakMap<object, Map<DashaSystem, string>>()
const pickSubs = new Set<() => void>()
let pickGen = 0

function subscribePicks(f: () => void): () => void {
  pickSubs.add(f)
  return () => void pickSubs.delete(f)
}

const pickVersion = (): number => pickGen

/** The id of the seed picked for `system` (a `DashaCandidateRow.id`), or null. */
export function pickedSeed(chart: Pick<ChartResult, 'dashas'>, system: DashaSystem): string | null {
  return picks.get(chart.dashas)?.get(system) ?? null
}

/** Pick a seed for `system` (null: back to the chooser). */
export function pickSeed(chart: Pick<ChartResult, 'dashas'>, system: DashaSystem, id: string | null): void {
  const m = picks.get(chart.dashas) ?? new Map<DashaSystem, string>()
  picks.set(chart.dashas, m)
  if ((m.get(system) ?? null) === id) return
  if (id === null) m.delete(system)
  else m.set(system, id)
  pickGen += 1
  for (const f of pickSubs) f()
}

/**
 * What the Daśā view shows for a chart and system (`dashaCandidateState`), and the seed picked when it shows a seed's
 * tree: `row` null while the chooser shows (`choose` with nothing picked, or `unavailable`) and for a known time.
 */
export interface DashaSeedView {
  state: DashaCandidateState
  row: DashaCandidateRow | null
  /** Pick a seed (null: back to the chooser). */
  pick: (id: string | null) => void
}

export function useDashaSeed(chart: Pick<ChartResult, 'dashas' | 'unknownTime' | 'indeterminate' | 'input' | 'time'>, system: DashaSystem): DashaSeedView {
  const v = useSyncExternalStore(subscribePicks, pickVersion, pickVersion)
  const state = useMemo(() => dashaCandidateState(chart, system), [chart, system])
  const id = useMemo(() => {
    void v
    return pickedSeed(chart, system)
  }, [chart, system, v])
  const row = state.kind === 'choose' ? (state.rows.find((r) => r.id === id) ?? null) : null
  const pick = useCallback((x: string | null) => pickSeed(chart, system, x), [chart, system])
  return { state, row, pick }
}

/**
 * The inspector's empty state while the Daśā view shows no tree (unknown birth time: the chooser, or a system whose seed
 * is the lagna), in place of "Select a period in the tree…", whose tree, lanes and keys are not drawn then; null when
 * the view shows a tree. Runs as planetFacts `HintRun`: chrome, or a Sanskrit word in IAST.
 */
export function dashaChooserHint(view: Pick<DashaSeedView, 'state' | 'row'>): readonly (string | { readonly sa: string })[] | null {
  if (view.state.kind === 'unavailable') return ['While the birth time is unknown this system has no periods to draw. Choose another ', { sa: 'daśā' }, ' system in the view bar.']
  if (view.state.kind === 'choose' && view.row === null) return ['Pick a seed to draw its periods; then select a period in the tree.']
  return null
}

/** The system the Daśā view shows for its sub-view id (the tab's `sub.dashas`): the one it names, else Viṃśottarī. */
export function dashaViewSystem(sub: string | undefined): DashaSystem {
  return (Object.keys(SYSTEM_LABEL) as DashaSystem[]).find((s) => s === sub) ?? 'vimshottari'
}

/**
 * The inspector's empty state over the Daśā view of `chart` showing sub-view `sub` (the tab's `sub.dashas`): the
 * chooser's hint (`dashaChooserHint`) while the view shows no tree, else null (the section's own hint stands). A hook,
 * so it follows the pick; call it whatever the section, and use it only when the section is the Daśā view.
 */
export function useDashaViewHint(chart: Pick<ChartResult, 'dashas' | 'unknownTime' | 'indeterminate' | 'input' | 'time'>, sub: string | undefined): readonly (string | { readonly sa: string })[] | null {
  return dashaChooserHint(useDashaSeed(chart, dashaViewSystem(sub)))
}

/**
 * The time bar's chain for an unknown birth time once a Viṃśottarī seed is picked (the shell's `UnknownChain`): its
 * second line names the seed the Daśā view draws, in place of the invitation to pick one (`3 Viṃśottarī seeds · pick
 * one in Daśā`), and its title says whose periods they are. `key` is the seed lord's key as the view bar's Seed button
 * writes it (`Me`), `name` its name (`seedLordName`), `of` the number of Viṃśottarī seeds, `at` the birth its periods
 * assume as the Daśā view's note writes it (`dashaDateTime(row.at, dashaZone(chart), display)`), `working` the row's.
 * The line reads `${what} · ${go} in Daśā`: `Viṃśottarī seed Me · periods in Daśā`, the invitation's words with the
 * seed in place of the count. `what` names the seed's system (W10): the bar is always Viṃśottarī, while the Daśā view
 * beside it may show another system with a seed of its own (`Seed रा` in Aṣṭottarī), so a bare `Seed Me picked` left two
 * seeds on one screen and nothing saying whose each was. The key ends `what`, a run of its own that the bar sets apart
 * (TimeBar `SeedWords`). The bar takes it formatted for the display, following the pick, from components/Dasha
 * `usePickedSeedChain` (`seedChain`).
 */
export function pickedSeedChain(p: { key: string; name: string; of: number; at: string; working: boolean }, numerals: Numerals): { what: string; go: string; title: string } {
  const sys = SYSTEM_LABEL.vimshottari
  const which = p.of > 1 ? `, one of ${toNumerals(String(p.of), numerals)} ${sys} seeds,` : `, the one ${sys} seed of the day,`
  const then = p.of > 1 ? 'Open the Daśā view to read its periods or to pick another seed.' : 'Open the Daśā view to read its periods.'
  return {
    what: `${sys} seed ${p.key}`,
    go: 'periods',
    title: `Birth time unknown: the Daśā view draws seed ${p.name}${which} for a birth at ${p.at}, ${p.working ? 'the working moment' : 'the middle of its span'}. ${then}`,
  }
}
