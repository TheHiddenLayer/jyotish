/**
 * The inspector's Period focus (DESIGN §5 Inspector · Period; the prototype's `dashaInspector`): the path with the
 * focused key in the accent, its level and lords, Starts / Ends / Duration / Remaining with the elapsed bar, the
 * derivation from the Mahādaśā down (each step tagged with its source), Between the lords from the engine's
 * relationships, the next changes, and the lords in the natal chart. Every number is the engine's (D24): dates,
 * durations, signs, nakṣatras, relationships, houses; the derivation's share line is printed only for a system whose
 * rule is proportional (dashas §2.3, §3, §4.3) and only when the engine's own period lengths reproduce the engine's
 * child exactly (a check, never a computed date). Rendered by the inspector's period branch (U3 / INT).
 *
 * The section's styles live in views/dashas.css, so its root carries `view-dashas` (css-scope.test.ts).
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { citedNumerals, elapsedFraction, formatCountdown, formatLeft, formatPercent, toNumerals } from '@shared/format'
import { dashaYearModel } from '@shared/settings/dasha'
import type { ChartResult, CompoundRelation, DashaPeriod, DashaSystem, DashaTree, DisplaySettings, PointId, SevenPlanetId } from '@shared/types'
import type { BirthAnchor } from '../model/dasha'
import { degMin, yearDaysText, yearLengthName } from '../model/format'
import { COUNT_NAMES, SYSTEM_LABEL, ancestorsOf, derivationSpan, fineUnit, instantsToSecond, isCurrentPeriod, nextChanges, ownDuration, periodId, phaseAt, periodLord, periodSource, periodTitleName, relationName, shareOf, shareOperand, sourceNote, stepInstants, stepLength, stepUnit, UNVERIFIED_RULE_TITLE, yearRuleNote, type FineUnit } from '../model/dasha'
import { LEVEL_NAMES, nakshatraName, nakshatraNameMode, pointAbbr, pointName, signAbbr, signName } from '../model/names'
import { atWorkingMoment, degMinOpen, seedLordName, seedMoon, seedSpan, treeSeed, type DashaCandidateRow, type SeedMoon, type SeedSpan } from '../model/dashaCandidates'
import { useApp, useNow } from '../state'
import { birthAnchor, BoundaryDate, boundaryVary, codeMode, ShiftedValue, type BoundaryVary, dashaClock, dashaDate, dashaDateTime, dashaWall, dashaZone, keyMode, periodChart, rulerKey, seedFixedTitle, seedMoonText, seedVariesTitle, UnverifiedTail, useDashaChildren } from './Dasha'
import { useWidth } from './DayScroll'
import { useFontsReady } from '../measure'
import { Icon } from './Icon'
import { VARIES_SR, VARIES_TITLE, cellVaries, ownedHouses, stateTagMayCome, stateTags, stateTagVaries } from './planetFacts'
import { StateTags } from './PlanetTable'
import { Nm, None, SrText, Txt } from './ui'
import { useRiverLinks, useRiverTab, type RiverLinkView } from '../instruments/river/data'
import { periodLink } from '../instruments/river/model'
import { lordRelation } from '@shared/astro/houseFrom'

const SEVEN = new Set<string>(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'])

/**
 * Whose birth the period's dates assume while the birth time is unknown (unknown-time UT-6, UX-011): the seed whose tree
 * the period is in and the birth its periods are computed for, in the words of the Daśā view's note (`Seed picked: …
 * These periods are for a birth at …`). The period stays in the tab's focus in every section while that note is the
 * Daśā view's alone, so the inspector says it itself (QA: a seed's dates read as the chart's in Overview). The
 * birth is the seed's instant on the chart's daśā clock (`row.at`, as the note writes it); a tree no seed gives (a
 * lagna seed's) reads its own birth with its anchor. Lookups only: the seed and the instant are the engine's.
 */
function SeedLine({ natal, chart, tree, row }: { natal: ChartResult; chart: ChartResult; tree: DashaTree; row: DashaCandidateRow | null }): React.JSX.Element {
  const { display, mode } = useApp()
  const zone = dashaZone(natal)
  const at = row ? dashaDateTime(row.at, zone, display) : dashaDateTime(tree.jdBirthUt, dashaZone(chart), display, false, birthAnchor(chart, tree, dashaZone(chart)))
  const working = row ? row.working : atWorkingMoment(natal, tree)
  return (
    <p className="ins-seed">
      <Icon name="warn" size={12} />
      {row ? (
        <span>
          Birth time unknown. Seed <Nm>{seedLordName(row, mode)}</Nm>: these periods are for a birth at <span className="num">{at}</span>, {working ? 'the working moment' : 'the middle of its span'}.
        </span>
      ) : (
        <span>
          Birth time unknown: these periods are for a birth at <span className="num">{at}</span>
          {working ? ', the working moment' : ''}.
        </span>
      )}
    </p>
  )
}

type PathForm = 'full' | 'wrap'

/** A path that runs past its box (the title row; any row of Next changes). */
const titleOver = (el: HTMLElement): boolean => el.scrollWidth > el.clientWidth + 0.5
const pathsOver = (el: HTMLElement): boolean => [...el.querySelectorAll<HTMLElement>('.dpath')].some(titleOver)

/**
 * How a path of keys is held, measured before paint: on one line; else it wraps between its keys (never inside one,
 * never past the inspector). Every key is written whole, in the form the tree and the subtitle name it: a yoginī path
 * reads `Bhadrikā › Maṅgalā › Siddhā`, never her graha's key beside another yoginī's name (`Me › Mo › Siddhā`; QA
 * cohesion: one yoginī period named three ways on one screen). A new path, another width or the fonts loading start
 * again from one line.
 */
function usePathFit(ref: React.RefObject<HTMLElement | null>, id: string, over: (el: HTMLElement) => boolean): PathForm {
  const width = useWidth(ref)
  const fonts = useFontsReady()
  const key = `${id}|${width}|${fonts}`
  const [fit, setFit] = useState<{ key: string; form: PathForm }>({ key: '', form: 'full' })
  const form: PathForm = fit.key === key ? fit.form : 'full'
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || form === 'wrap') return
    if (over(el)) setFit({ key, form: 'wrap' })
  }, [ref, key, form, over])
  return form
}

/**
 * `chart` is the tab's chart. The period's tree is that chart's, or, for an unknown birth time's picked seed, the
 * candidate birth's the explorer noted (`periodChart`): the Starts, Ends, the derivation and the next changes are that
 * tree's, its instants read with its birth (a period that starts at the birth reads the entered wall time, display
 * §9.6.5 item 6, as the tree beside it does). The lords' natal positions are the tab's chart's, the birth as entered, as
 * the tree's Lord natal column reads them (a fact the unknown birth time leaves open is marked so), except under a seed
 * away from the working moment: the seed holds the birth to its span, so Between the lords and Lords in the natal chart
 * read every lord at the seed's birth, one birth per card, and what the span fixes of the Moon is written as certain
 * (`seedMoon`; QA: seed Budha's inspector read the working moment's Moon in Aśvinī, which a Budha seed rules out, and
 * then its Ketu and Śukra in the working moment's houses beside the seed's Moon).
 */
export function PeriodInspector({ chart: natal, p }: { chart: ChartResult; p: DashaPeriod }): React.JSX.Element {
  const { api, display, mode } = useApp()
  const now = useNow()
  const chart = useMemo(() => periodChart(p, natal), [p, natal])
  // The tab's Bhāva River (its Daśā lanes on Bhāva; the tab found through its chart, river/data `useRiverTab`): the
  // Link rows say what the river draws for each level (T-EQ): a Viṃśottarī period's, and an opt-in system's whose rows
  // the river shows (ruling C45); with no river drawn in the tab, or another system's period, none
  const riverTab = useRiverTab(natal)
  const riverAll = useRiverLinks(api, chart, natal, riverTab, display)
  const riverLinks = riverAll && (p.system === 'vimshottari' || (riverAll.opt.shown as readonly string[]).includes(p.system)) ? riverAll : null
  const tree = chart.dashas[p.system]
  // An unknown birth time: the seed whose tree this is, said under the subtitle in every section (`SeedLine`).
  const seed = useMemo(() => treeSeed(natal, p.system, tree), [natal, p.system, tree])
  // What that seed fixes of the Moon (its sign and nakṣatra over the seed's span), for Between the lords and the lords'
  // natal positions (W10: the pick is followed wherever the Moon is stated).
  const seedRow = seed?.row ?? null
  const moon = useMemo(() => (seedRow ? seedMoon(natal, seedRow) : null), [natal, seedRow])
  // What can still vary once that seed is picked: the engine's keys and arcs over its span (unknown-time UT-6.4, W14), by
  // which Between the lords and Lords in the natal chart mark their facts (a fact the span fixes is plain, the seed named).
  const span = useMemo(() => (seedRow ? seedSpan(natal, seedRow) : null), [natal, seedRow])
  const zone = dashaZone(chart)
  // Every boundary of that seed's tree moves with the birth over its span: its dates are marked Varies (`boundaryVary`).
  const vary = useMemo(() => boundaryVary(seedRow, tree, zone, display, mode), [seedRow, tree, zone, display, mode])
  const { childrenOf, load } = useDashaChildren(chart)
  const chain = useMemo(() => ancestorsOf(tree.periods, p, childrenOf), [tree, p, childrenOf])
  const birth = useMemo(() => birthAnchor(chart, tree, dashaZone(chart)), [chart, tree])
  // An ancestor's children may not be loaded yet (a period focused from elsewhere): load them, then the chain is whole.
  const deepest = chain[chain.length - 1]
  useEffect(() => {
    if (chain.length < p.level && deepest && !childrenOf(deepest)) void load(deepest)
  }, [chain.length, p.level, deepest, childrenOf, load])
  const sys = p.system
  const key = (k: DashaPeriod['key']): string => rulerKey(sys, k, display)
  const lvl = LEVEL_NAMES[p.level - 1]
  const running = isCurrentPeriod(p, now)
  const f = elapsedFraction(now, p.startJdUt, p.endJdUt)
  const numerals = display.format.numerals
  // Every countdown of the explorer is formatCountdown's, as Home's (display §9.6.3: `in 41 d`, `in 3y 10m` from a year on).
  const ends = p.endJdUt > now ? formatCountdown(now, p.endJdUt, zone, { yearsMonths: true, numerals }) : null
  const starts = p.startJdUt > now ? formatCountdown(now, p.startJdUt, zone, { yearsMonths: true, numerals }) : null
  const left = running ? formatLeft(now, p.endJdUt, zone, numerals) : null
  // Under a picked seed every boundary moves by the seed's shift (`vary`): what is worked out from them (the countdowns,
  // the share elapsed and its bar, Remaining, whether it runs now) is marked where the shift's two ends change it (R-K, W8)
  const countdownAt = (jd: number) => (d: number): string => formatCountdown(now, jd + d, zone, { yearsMonths: true, numerals }).text
  const shareAt = (d: number): string => `${formatPercent(elapsedFraction(now, p.startJdUt + d, p.endJdUt + d) ?? 0, 0, numerals)} elapsed`
  const leftAt = (d: number): string => formatLeft(now, p.endJdUt + d, zone, numerals) ?? 'none'
  const phases = vary ? ([phaseAt(p, now, vary.shift[0]), phaseAt(p, now, vary.shift[1])] as const) : null
  const phaseVaries = !!phases && phases[0] !== phases[1]
  const shareVaries = !!vary && shareAt(vary.shift[0]) !== shareAt(vary.shift[1])
  // A period under an hour writes its Duration to the second (`42m 37s`), so its Starts and Ends carry their seconds
  // too (`10:10:54`, `10:53:32`); from an hour on all three read to the minute (instantsToSecond; QA cohesion: `Starts
  // 10:10 Ends 10:53 Duration 42m 37s` mixed the two). Each is the engine's value truncated on its own, so the printed
  // Ends less Starts can be one unit off the Duration (42m 38s here).
  const toSecond = instantsToSecond(p)
  // Each length here is written on its own (ownDuration), not in a column: a period under a day reads its own clock
  // pair (`42m 37s`, as its derivation's share line writes it), never its tree row's padded group pair (`0h 42m`); a
  // period of a day or more reads as its row (`19y 0m 0d`, or `1d 7h` among sub-day siblings: its group's pair, from
  // fineUnit). Each step of the derivation (MD … this period) likewise. Never the loaded state of other branches or of
  // the period's own children.
  const units: (FineUnit | null)[] = chain.map((c, i) => fineUnit(i === 0 ? tree.periods : (childrenOf(chain[i - 1]!) ?? [c]), tree.yearDays))
  const unit = chain.length === p.level ? units[p.level - 1]! : fineUnit(p.level === 1 ? tree.periods : [p], tree.yearDays)
  const ancestors = chain.slice(0, -1).reverse()
  // The path's keys, each whole (a yoginī path of names wraps between them when the row cannot hold it on one line).
  const full = p.path.map(key)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const fit = usePathFit(titleRef, `${periodId(p)}|${full.join('|')}`, titleOver)
  return (
    <div className="view-dashas dx-ins">
      <section className="ins-sec">
        {/* Each ancestor carries its `›` after it and NOW stays with the focused key, so a wrapped path breaks only
            between keys, no line starts with `›`, and NOW ends the last line. */}
        <h2 className={`ins-title ptitle${fit === 'wrap' ? ' wrap' : ''}`} ref={titleRef}>
          <span className="pp">
            {full.map((k, i) =>
              i < full.length - 1 ? (
                <span key={i} data-k={k}>
                  <Nm mode={keyMode(sys, p.path[i]!, display, mode)}>{k}</Nm>
                  <span className="sepk" aria-hidden="true">
                    ›
                  </span>
                </span>
              ) : (
                <span key={i} className="pend">
                  <span className="acc" data-k={k}>
                    <Nm mode={keyMode(sys, p.path[i]!, display, mode)}>{k}</Nm>
                  </span>
                  {running &&
                    (phaseVaries ? (
                      // whether it runs now changes over the seed's span: the tag's word in the Varies mark, an inline
                      // mark inside the tag's flex item, so its rule is the shared one
                      <span className="nowtag">
                        <span>
                          <span className="vy" title={vary!.derived(phases![0], phases![1], 'this period')}>
                            NOW
                            <SrText>{VARIES_SR}</SrText>
                          </span>
                        </span>
                      </span>
                    ) : (
                      <span className="nowtag">NOW</span>
                    ))}
                </span>
              ),
            )}
          </span>
        </h2>
        {/* A line breaks only between words of the sentence: each name stays whole (`Siddhā (Śukra)`), a ` / ` binds to
            the name before it (the next line never starts with `/`), and `· Yoginī` stays with the last name. */}
        <p className="ins-sub">
          <Txt>{lvl?.long ?? `Level ${p.level}`}</Txt> of{' '}
          <span className="nw">
            <Nm>{periodTitleName(p, mode)}</Nm>
            {ancestors.length === 0 && <SystemTail sys={sys} />}
          </span>
          {ancestors.length > 0 && (
            <>
              {' in '}
              {ancestors.map((a, i) => (
                <Fragment key={i}>
                  {i > 0 && ' '}
                  <span className="nw">
                    <Nm>{periodTitleName(a, mode)}</Nm>
                    {i < ancestors.length - 1 ? '\u00a0/' : <SystemTail sys={sys} />}
                  </span>
                </Fragment>
              ))}
            </>
          )}
        </p>
        {seed && <SeedLine natal={natal} chart={chart} tree={tree} row={seed.row} />}
        <dl className="ins-kv">
          <dt>Starts</dt>
          <dd>
            <span className="num">
              <BoundaryDate jd={p.startJdUt} text={dashaDateTime(p.startJdUt, zone, display, toSecond, birth)} vary={vary} />
            </span>
            {starts && <ShiftedValue text={starts.text} at={countdownAt(p.startJdUt)} vary={vary} className="t3 num" title={starts.exact} />}
          </dd>
          <dt>Ends</dt>
          <dd>
            <span className="num">
              <BoundaryDate jd={p.endJdUt} text={dashaDateTime(p.endJdUt, zone, display, toSecond, birth)} vary={vary} />
            </span>
            {ends && running && <ShiftedValue text={ends.text} at={countdownAt(p.endJdUt)} vary={vary} className="t3 num cd" title={ends.exact} />}
          </dd>
          <dt>Duration</dt>
          <dd>
            <span className="num">{ownDuration(p, tree.yearDays, unit, numerals)}</span>
            {running && f !== null && <ShiftedValue text={`${formatPercent(f, 0, numerals)} elapsed`} at={shareAt} vary={vary} className="t3 num" />}
          </dd>
          {left && (
            <>
              <dt>Remaining</dt>
              <dd>
                <ShiftedValue text={left} at={leftAt} vary={vary} className="num" />
                <span className="t3">on the calendar</span>
              </dd>
            </>
          )}
        </dl>
        {running && f !== null && (
          // the share's bar dotted and greyed where the share varies over the seed's span (its pattern, never its colour alone)
          <div
            className={shareVaries ? 'mbar vy-bar' : 'mbar'}
            role="img"
            aria-label={`${formatPercent(f, 0, numerals)} elapsed${shareVaries ? VARIES_SR : ''}`}
            title={shareVaries ? vary!.derived(shareAt(vary!.shift[0]), shareAt(vary!.shift[1])) : undefined}
          >
            <i style={{ width: `${Math.round(f * 1000) / 10}%` }} />
          </div>
        )}
      </section>
      {riverLinks && chain.length === p.level && <RiverLinkRows link={riverLinks} chain={chain} />}
      {chain.length === p.level && <Derivation chart={chart} tree={tree} chain={chain} units={units} birth={birth} vary={vary} />}
      {chain.length === p.level && <BetweenLords chart={natal} birth={chart} moon={moon} span={span} system={sys} chain={chain} />}
      <NextChanges chart={chart} tree={tree} birth={birth} vary={vary} />
      {chain.length === p.level && <NatalLords chart={natal} birth={chart} moon={moon} span={span} tree={tree} chain={chain} />}
    </div>
  )
}

/**
 * Link to X (the Bhāva River's companion rows, T1-02): each level of the chain to the pratyantardaśā, its lord and the
 * river's words for its link (`rules`, `with L10`, `L8 from 10`), the sentence in the title and for a screen reader.
 */
function RiverLinkRows({ link, chain }: { link: RiverLinkView; chain: readonly DashaPeriod[] }): React.JSX.Element {
  const { display } = useApp()
  const numerals = display.format.numerals
  // a citation in the river's sentence keeps Latin digits (C23)
  const n = (s: string): string => citedNumerals(s, numerals)
  return (
    <section className="ins-sec" data-sec="river-link">
      <h3 className="ins-h3">
        {n(`Link to ${link.x}`)}
        <span className="grow" />
        <span className="h-note">{`from ${link.ref === 'lagna' ? 'Lagna' : 'Candra'} · Bhāva River`}</span>
      </h3>
      <dl className="ins-kv">
        {/* the levels the river draws: Viṃśottarī's three, an opt-in system's MD and AD (IN-river §11.3) */}
        {chain.slice(0, chain[0]?.system === 'vimshottari' ? 3 : 2).map((c) => {
          const k = rulerKey(c.system, c.key, display)
          const l = link.house ? periodLink(link.house, link.x, c, link.jdBirth, link.open, link.opt.facts, link.at) : null
          // the title adds a disputed rail's reading in words (C31)
          const title = l ? n(`${k} ${l.say}${l.reading ? `. ${l.reading}` : ''}`) : undefined
          return (
            <Fragment key={periodId(c)}>
              <dt>{`${LEVEL_NAMES[c.level - 1]?.short ?? ''} ${k}`}</dt>
              <dd data-link={l?.text}>
                {!link.house ? (
                  // DA1 on its way, or refused (C165: never said as running)
                  <span className="t3">{link.failed ? 'could not be computed' : 'computing'}</span>
                ) : l && l.open && link.unsure ? (
                  // a link the birth time can change (the river draws it dotted, `linkOpen`): the shared Varies mark (W16, R-K)
                  <span className="vy" title={`${title}; drawn dotted: ${n(link.unsure)}`}>
                    {/* an empty value is `—`, `none` spoken only (W15) */}
                    {l.text === '—' ? (
                      <>
                        <span aria-hidden="true">—</span>
                        <SrText>none</SrText>
                      </>
                    ) : (
                      n(l.text)
                    )}
                    {l.qual && <span className="lk-q" data-qual={l.qual} aria-hidden="true" />}
                    <SrText>{VARIES_SR}</SrText>
                  </span>
                ) : !l || l.text === '—' ? (
                  <None title={l ? n(`${k} ${l.say}`) : undefined} />
                ) : (
                  <span className={l.text === 'before birth' ? 't3' : undefined} title={title}>
                    {n(l.text)}
                    {l.qual && <span className="lk-q" data-qual={l.qual} aria-hidden="true" />}
                  </span>
                )}
                {l && l.text !== '—' && <SrText>{n(`, ${k} ${l.say}`)}</SrText>}
              </dd>
            </Fragment>
          )
        })}
      </dl>
    </section>
  )
}

/** The subtitle's last words, ` · Yoginī`: the system (an Aṣṭottarī path reads like a Viṃśottarī one, and the focus stays when the view changes). */
function SystemTail({ sys }: { sys: DashaSystem }): React.JSX.Element {
  return (
    <>
      {'\u00a0·\u00a0'}
      <span className="sys" lang="sa-Latn">
        {SYSTEM_LABEL[sys]}
      </span>
    </>
  )
}

function Derivation({ chart, tree, chain, units, birth, vary }: { chart: ChartResult; tree: DashaTree; chain: readonly DashaPeriod[]; units: readonly (FineUnit | null)[]; birth: BirthAnchor; vary: BoundaryVary | null }): React.JSX.Element {
  const { display, mode } = useApp()
  const zone = dashaZone(chart)
  const sys = tree.system
  const linear = dashaYearModel(tree.yearLength) === 'linear'
  const numerals = display.format.numerals
  const n = (x: number | string): string => toNumerals(String(x), numerals)
  const focused = chain[chain.length - 1]!
  const parent = chain.length > 1 ? chain[chain.length - 2]! : null
  // The share line: child = parent × lord's years / cycle years (proportional systems only, checked against the engine).
  const share = useMemo(() => shareOf(tree, chart.settings, parent, focused), [tree, chart.settings, parent, focused])
  // The parent's length as the share line multiplies it: to the second when the result is in clock units, so the
  // equation works out as printed (shareOperand). The parent's own step writes it only when it is in days (stepLength).
  const focusedDays = focused.endJdUt - focused.startJdUt
  const operand = parent ? shareOperand(parent.endJdUt - parent.startJdUt, focusedDays, numerals) : ''
  const yearLine = linear ? `year ${n(yearDaysText(tree.yearDays))} d · ${yearLengthName(tree.yearLength)}` : `year · ${yearLengthName(tree.yearLength)}`
  // The year's rule for boundaries inside a year, when the engine flags it unverified (true solar and calendar years,
  // dashas §1.2, §1.2.2): the year line carries the shared Unverified tag, its rule and the reason in the title (W6).
  const yearRule = yearRuleNote(tree, { sign: (s) => signName(s, mode), point: (id) => pointName(id, mode) })
  const year = (
    <div className="eq note">
      {yearRule ? <UnverifiedTail statement={yearLine} text={(s) => <Txt>{s}</Txt>} title={`${yearRule.text} ${UNVERIFIED_RULE_TITLE}.`} /> : <Txt>{yearLine}</Txt>}
    </div>
  )
  return (
    <section className="ins-sec">
      <h3 className="ins-h3">
        Derivation
        <span className="grow" />
        <span className="h-note">{sourceNote(tree)}</span>
      </h3>
      <ol className="why">
        {chain.map((c, i) => {
          const src = periodSource(tree, c)
          const days = c.endJdUt - c.startJdUt
          const isParentOfShare = share !== null && i === chain.length - 2
          const isShare = share !== null && i === chain.length - 1
          // A step's key, and its parent's, in the language it is written in (a Devanagari `शु`, a yoginī's IAST name),
          // as the title and Next changes write them (keyMode; DESIGN I8).
          const ck = <Nm mode={keyMode(sys, c.key, display, mode)}>{rulerKey(sys, c.key, display)}</Nm>
          const pk = i > 0 ? chain[i - 1]! : null
          // A step whose length is in clock units (`1d 7h`, `12h 10m`, `42m 37s`: stepUnit) reads its instants with the
          // time (dates alone would read `1973-04-22 → 1973-04-24 = 1d 7h`), to the second when the length reads seconds,
          // and its date once when both fall on it (`1973-04-22 10:10 → 22:21`, stepInstants). The instants and the
          // length are each the engine's value truncated on its own, so their printed difference can be one unit off,
          // as DESIGN's `2024-10-26 → 2027-08-27 = 1034.89 d` is.
          const shareDays = isParentOfShare ? focusedDays : null
          // A step that starts at the birth (Cara's MD 1, AD 1, PD 1) reads the entered wall time (`birth`), as its row does.
          const forms = stepInstants(stepUnit(c, tree.yearDays, units[i] ?? null, shareDays), dashaWall(c.startJdUt, zone, birth), dashaWall(c.endJdUt, zone, birth))
          // each instant a boundary of the tree, in the Varies mark under a picked seed (`boundaryVary`)
          const when = (jd: number, form: 'date' | 'dateTime' | 'time'): React.JSX.Element => (
            <BoundaryDate jd={jd} text={form === 'date' ? dashaDate(jd, zone, display, birth) : form === 'time' ? dashaClock(jd, zone, display, forms.seconds, birth) : dashaDateTime(jd, zone, display, forms.seconds, birth)} vary={vary} />
          )
          return (
            <li key={i} className="why-step">
              <span className="n num">{n(i + 1)}</span>
              <div>
                <div className="q">
                  <Txt>{LEVEL_NAMES[c.level - 1]?.long ?? `Level ${c.level}`}</Txt> <b>{ck}</b>
                  {pk && (
                    <>
                      {' in '}
                      <Nm mode={keyMode(sys, pk.key, display, mode)}>{rulerKey(sys, pk.key, display)}</Nm>
                    </>
                  )}{' '}
                  <span className={`src${src === 'derived' ? ' d' : ''}`}>{src}</span>
                </div>
                {isShare && parent ? (
                  <>
                    <div className="eq num">
                      <EqTerms
                        terms={[
                          operand,
                          <>
                            <span className="op">×</span>
                            {n(share.ly)}/{n(share.total)}
                          </>,
                          <>
                            <span className="op">=</span>
                            <span className="res">{derivationSpan(days, numerals)}</span>
                          </>,
                        ]}
                      />
                    </div>
                    {/* `AD length × 18 of 120 years for Ra`: no English possessive on the key, which may be Devanagari (`शु`). */}
                    <div className="eq note">
                      {LEVEL_NAMES[parent.level - 1]?.short} length × {n(share.ly)} of {n(share.total)} years for {ck}
                    </div>
                    {year}
                  </>
                ) : (
                  <div className="eq num">
                    <InstantsEq
                      date={forms.end === 'time' ? when(c.startJdUt, 'date') : null}
                      start={forms.end === 'time' ? when(c.startJdUt, 'time') : when(c.startJdUt, forms.start)}
                      end={when(c.endJdUt, forms.end)}
                      length={stepLength(c, tree.yearDays, units[i] ?? null, shareDays, numerals)}
                    />
                  </div>
                )}
                {!share && i === chain.length - 1 && year}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/**
 * An equation as its terms (`.tm`, each unbroken): an operand with the operator before it, the result with its `=`.
 * The line may break only between terms (a `<wbr>` each), so in a narrow inspector it wraps whole terms, never ends on
 * an operator, never splits `12h 10m`, and never runs past the inspector (Overview's `EqTerms`, the same grammar).
 */
function EqTerms({ terms }: { terms: readonly React.ReactNode[] }): React.JSX.Element {
  return (
    <>
      {terms.map((t, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          <span className="tm">{t}</span>
        </Fragment>
      ))}
    </>
  )
}

/**
 * A step that names its instants and its length, `start → end = length` (each the engine's value truncated on its own:
 * stepInstants). The end instant and the length never part: the line may
 * break only where a date ends, after the date both instants share (`1973-04-22` / `10:10 → 22:21 = 12h 10m`, `date`)
 * or after the start instant (`1973-04-22 22:10` / `→ 1973-04-23 10:21 = 12h 10m`), so a step too wide for the
 * inspector never leaves its `= length` alone on a line (QA cohesion: `= 12h 10m 49s` wrapped by itself). The shared
 * date and the start time are one word apart, as they read in one instant (`1973-04-22 10:10`).
 */
function InstantsEq({ date, start, end, length }: { date: React.ReactNode; start: React.ReactNode; end: React.ReactNode; length: string }): React.JSX.Element {
  const rest = (
    <>
      <Icon name="arrowr" size={11} className="op-ico" />
      <SrText> to </SrText>
      {end}
      <span className="op">=</span>
      <span className="res">{length}</span>
    </>
  )
  if (date === null) return <EqTerms terms={[start, rest]} />
  return (
    <>
      <span className="tm w">{date}</span>{' '}
      <span className="tm">
        <span>{start}</span>
        {rest}
      </span>
    </>
  )
}

/**
 * n/m and the engine's natural and compound relationships of consecutive lords, with their star lords (DESIGN §5).
 * `chart` is the tab's chart, whose unknown-time facts decide what is open over the day; `birth` the chart whose tree
 * the period is in (a seed's birth, or `chart`), where every pair is read under a seed; `moon` what the seed fixes of the
 * Moon (null for a known birth time); `span` what the seed's span still leaves open (the engine's keys over it, UT-6.4;
 * null without a seed or for a candidate without them).
 */
function BetweenLords({ chart, birth, moon, span, system, chain }: { chart: ChartResult; birth: ChartResult; moon: SeedMoon | null; span: SeedSpan | null; system: DashaSystem; chain: readonly DashaPeriod[] }): React.JSX.Element | null {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  if (system === 'chara') return null
  const pairs: [PointId, PointId][] = []
  for (let i = 0; i + 1 < chain.length; i++) {
    const a = periodLord(system, chain[i]!)
    const b = periodLord(system, chain[i + 1]!)
    if (a && b && a !== 'both' && b !== 'both' && a !== b) pairs.push([a, b])
  }
  if (!pairs.length) return null
  // An unknown birth time (unknown-time UT-7): a count or a compound relationship over a sign the time leaves open, or a
  // star lord of an open nakṣatra, is the working chart's value and is marked so (Varies); the natural one is a table.
  // The compound is the natural relationship and the temporal one, which is the count of the two D1 signs (jaimini-misc
  // §3.2–3.3; engine dignity.ts `computeRelationships`), so it is open exactly when the count is: never for a pair whose
  // signs the day leaves alone (W8; it was marked whenever any graha changed sign that day, the whole `dignity` key).
  // Under a seed every pair is read at its birth (`birth`, the engine's chart at the seed's instant, inside its span),
  // never at the working moment, which a seed away from it leaves out: the Moon's sign and nakṣatra, and every other
  // lord's sign beside it, so a count and its compound stay one reading of the same signs and the card reads one birth,
  // as Lords in the natal chart does (QA w2r U4-q1). What the seed's span fixes (`seedMoon`: its one sign, its one
  // nakṣatra, the engine's spans) is written as certain, the seed in its title (W10; QA: seed Budha's pairs read the
  // working moment's `Mo in Aśvinī (Ke)`, counted from Meṣa, marked Varies). Under the working seed `birth` is `chart`.
  // W14 (QA w2r U4 r3q): what is open under a seed is what the engine leaves open over its span (`span`, UT-6.4), every
  // lord's sign and nakṣatra alike, not only the Moon's; for a candidate without the span's keys, the Moon's one sign and
  // nakṣatra over the span (`seedMoon`) and the day's keys for the rest.
  const at = moon !== null && birth !== chart ? birth : chart
  const signOf = (c: ChartResult, id: PointId): number => (id === 'As' ? c.lagna.sign : c.bodies[id].sign)
  const moonSignFixed = moon !== null && moon.sign !== null && birth.bodies.Mo.sign === moon.sign
  const moonNakFixed = moon !== null && moon.nakshatra !== null && birth.bodies.Mo.nakshatra.index === moon.nakshatra
  const signOpen = (id: PointId): boolean => (span ? cellVaries(span.facts, id, 'rasi') : moon && id === 'Mo' ? !moonSignFixed : cellVaries(chart, id, 'rasi'))
  const nakOpen = (id: PointId): boolean => (span ? cellVaries(span.facts, id, 'lord') : moon && id === 'Mo' ? !moonNakFixed : cellVaries(chart, id, 'lord'))
  // The words of a mark: an open value read from a seed's birth says whose it is (seedVariesTitle); one the seed fixes,
  // that the day leaves open, names the seed: the Moon's alone with its nakṣatras and sign (seedMoonText), any other
  // lord's with the span (seedFixedTitle).
  const openTitle = moon !== null && at !== chart ? seedVariesTitle(moon.row, chart, display) : undefined
  const moonTitle = moon ? seedMoonText(moon, chart, display, mode) : undefined
  const spanTitle = span ? seedFixedTitle(span.row, chart, display, mode) : undefined
  const fixedFor = (ids: readonly PointId[], col: 'rasi' | 'lord'): string | undefined => {
    const dayOpen = ids.filter((id) => cellVaries(chart, id, col))
    if (!dayOpen.length) return undefined
    return dayOpen.every((id) => id === 'Mo') ? moonTitle : spanTitle
  }
  // The nakṣatra in the user's name style (names.ts nakshatraName), as the explorer's Seed chip and every other
  // nakṣatra on the screen write it (one spelling per screen).
  // A graha's code in its language (`गु` is Sanskrit in Devanagari: tagged, in its face and size; DESIGN I8), as the
  // title, the derivation and Next changes write their keys.
  const cm = codeMode(display)
  const k = (id: PointId): React.JSX.Element => <Nm mode={cm}>{pointAbbr(id, display)}</Nm>
  const nak = (id: PointId): { name: string; lord: React.JSX.Element } => {
    const n = id === 'As' ? at.lagna.nakshatra : at.bodies[id].nakshatra
    return { name: nakshatraName(n.index, display), lord: k(n.lord) }
  }
  // A star lord's mark: open (its source's words), or certain under the seed where the day leaves it open.
  const starMark = (id: PointId): Mark => (nakOpen(id) ? { on: true, title: openTitle } : { on: false, fixed: fixedFor([id], 'lord') })
  const nakMode = nakshatraNameMode(display)
  const arrow = <Icon name="arrowr" size={10} className="op-ico" />
  // A relation by the dignity table's name for it in the label mode (`Śatru`, `शत्रु`, `Enemy`; model/dasha.ts
  // relationName), as the Dignity column writes it, with the English in its title when the name is Sanskrit.
  const relWord = (r: CompoundRelation): React.JSX.Element => {
    const w = relationName(r, mode)
    return (
      <span data-rel={r}>
        <Nm mode={mode} title={mode === 'en' ? undefined : w.english}>
          {w.text}
        </Nm>
      </span>
    )
  }
  return (
    <section className="ins-sec">
      <h3 className="ins-h3">
        Between the lords
        <span className="grow" />
        <span className="h-note">n/m = b from a / a from b</span>
      </h3>
      {pairs.map(([a, b], i) => {
        const [sa, sb] = [signOf(at, a), signOf(at, b)]
        // DA4 (IR-SKY §5.1): b counted from a, a counted from b, the one implementation the river's strip reads
        const { bFromA: n, aFromB: m } = lordRelation(sa, sb)
        const both = SEVEN.has(a) && SEVEN.has(b)
        const nrel = chart.dignity.relationships.natural
        const crel = at.dignity.relationships.compound
        const nat = both ? [nrel[a as SevenPlanetId]?.[b as SevenPlanetId], nrel[b as SevenPlanetId]?.[a as SevenPlanetId]] : null
        const cmp = both ? [crel[a as SevenPlanetId]?.[b as SevenPlanetId], crel[b as SevenPlanetId]?.[a as SevenPlanetId]] : null
        // The count and the compound, one reading of the same two signs: open when either sign is, else certain (under
        // a seed whose span fixes a sign the day leaves open, with the seed in the title).
        const pairMark: Mark = signOpen(a) || signOpen(b) ? { on: true, title: openTitle } : { on: false, fixed: fixedFor([a, b], 'rasi') }
        const na = nak(a)
        const nb = nak(b)
        return (
          <div key={i} className="pair">
            <div className="pr-h">
              <b>{k(b)}</b> from <b>{k(a)}</b>
              <Varies {...pairMark}>
                <span className="num pr-nm">{toNumerals(`${n}/${m}`, numerals)}</span>
                <span className="t3">
                  <Txt>{COUNT_NAMES[n] ?? ''}</Txt>
                </span>
              </Varies>
            </div>
            {nat && nat[0] && nat[1] && (
              <div className="pr-r">
                <span className="t3">natural</span>
                <Halves
                  a={
                    <>
                      {k(a)}
                      {arrow}
                      {k(b)} {relWord(nat[0])}
                    </>
                  }
                  b={
                    <>
                      {k(b)}
                      {arrow}
                      {k(a)} {relWord(nat[1])}
                    </>
                  }
                />
              </div>
            )}
            {cmp && cmp[0] && cmp[1] && (
              <div className="pr-r">
                <span className="t3">compound</span>
                <Halves
                  mark={pairMark}
                  a={
                    <>
                      {k(a)}
                      {arrow}
                      {k(b)} {relWord(cmp[0])}
                    </>
                  }
                  b={
                    <>
                      {k(b)}
                      {arrow}
                      {k(a)} {relWord(cmp[1])}
                    </>
                  }
                />
              </div>
            )}
            <div className="pr-r">
              <span className="t3">star lords</span>
              <Halves
                a={
                  <Varies {...starMark(a)}>
                    {k(a)} in <Nm mode={nakMode}>{na.name}</Nm> ({na.lord})
                  </Varies>
                }
                b={
                  <Varies {...starMark(b)}>
                    {k(b)} in <Nm mode={nakMode}>{nb.name}</Nm> ({nb.lord})
                  </Varies>
                }
              />
            </div>
          </div>
        )
      })}
    </section>
  )
}

/**
 * A Between-the-lords value of two halves (`Sa in Uttara Phalguni (Su)` and `Ma in Magha (Ke)`; `Ve→Me Mitra` and
 * `Me→Ve Mitra`): on one line apart by ` · ` (the reference), else one under the other. Each half is unbroken (a
 * nakṣatra never leaves its lord on a line by itself) and carries its ` · ` before it (`.hv > .nw::before`); the list
 * starts that wide left of the value's column, which clips at its left edge, so the dot of a half that starts a line is
 * never drawn: no line ends on a dot or starts with one (QA: star lords, which wrapped as `(Su) ·` | `Ma in Magha (Ke)`).
 */
function Halves({ a, b, mark = { on: false } }: { a: React.ReactNode; b: React.ReactNode; mark?: Mark }): React.JSX.Element {
  return (
    <span className="halves">
      <span className="hv">
        <span className="nw">
          <Varies {...mark}>{a}</Varies>
        </span>{' '}
        <span className="nw">
          <Varies {...mark}>{b}</Varies>
        </span>
      </span>
    </span>
  )
}

/**
 * How a natal fact reads while the birth time is unknown: `on`, open (unknown-time UT-7); `title`, whose value an open
 * fact is when it is not the working chart's (a seed's birth: `seedVariesTitle`); `fixed`, why a fact the day leaves
 * open is certain here (a seed that fixes it: `seedMoonText`).
 */
interface Mark {
  on: boolean
  title?: string
  fixed?: string
}

/**
 * A natal fact the unknown birth time leaves open (unknown-time UT-7; the Overview's grammar, planetFacts `VARIES_*`):
 * the working chart's value (or the one `title` names), greyed over a dotted underline (so grey is never the only
 * signal), titled and said so. A fact certain under a seed though the day leaves it open is plain, `fixed` its title.
 */
function Varies({ on, title, fixed, children }: Mark & { children: React.ReactNode }): React.JSX.Element {
  if (!on) return fixed ? <span className="fx" title={fixed}>{children}</span> : <>{children}</>
  return (
    <span className="vy" title={title ?? VARIES_TITLE}>
      {children}
      <SrText>{VARIES_SR}</SrText>
    </span>
  )
}

/**
 * How a natal fact is marked (W14): by what the seed's span leaves open where the engine gives it (`span`, UT-6.4), else
 * by the day (`day`, UT-7); `title` an open mark's words. A fact the day leaves open and the span fixes is plain, `fixed`
 * its title (the seed named).
 */
function factMark(day: boolean, span: boolean | null, title: string | undefined, fixed: string | undefined): Mark {
  if (span === null) return { on: day, title }
  return span ? { on: true, title } : { on: false, fixed: day ? fixed : undefined }
}

/**
 * The next four changes from now in this system (an MD start is one change, DESIGN §5), over MD, AD and PD. Every AD
 * the four changes could fall in has its PDs loaded from the engine first (`nextChanges` names the parent it still
 * needs), so a PD change inside an AD nobody has opened is never skipped for a later AD start; until the list is
 * whole (or when a load fails) the section is not shown.
 */
function NextChanges({ chart, tree, birth, vary }: { chart: ChartResult; tree: DashaTree; birth: BirthAnchor; vary: BoundaryVary | null }): React.JSX.Element | null {
  const { display, mode } = useApp()
  const now = useNow()
  const zone = dashaZone(chart)
  const { childrenOf, load, version } = useDashaChildren(chart)
  const { list, need } = useMemo(() => {
    void version
    return nextChanges(tree.periods, now, tree.maxLevels, childrenOf)
  }, [tree, now, childrenOf, version])
  useEffect(() => {
    if (need) void load(need)
  }, [need, load])
  // Every row's path on one line beside its date and countdown, its keys whole as the title's (`Bhadrikā › Maṅgalā ›
  // Siddhā`); when one row cannot hold its path, every row's path wraps between keys (all rows alike).
  const listRef = useRef<HTMLDivElement>(null)
  const paths = list.map((c) => c.period.path.map((k) => rulerKey(tree.system, k, display)))
  const fit = usePathFit(listRef, paths.map((ks) => ks.join('|')).join(','), pathsOver)
  if (need || !list.length) return null
  return (
    <section className="ins-sec">
      <h3 className="ins-h3">
        Next changes
        <span className="grow" />
        <span className="h-note">from today</span>
      </h3>
      <div className={`nx-list${fit === 'wrap' ? ' wrap' : ''}`} ref={listRef}>
        {list.map((c, j) => {
          const cd = formatCountdown(now, c.jd, zone, { yearsMonths: true, numerals: display.format.numerals })
          // a picked seed's boundary moves with the birth: its countdown is marked where the seed's shift changes it (R-K)
          const cdAt = (d: number): string => formatCountdown(now, c.jd + d, zone, { yearsMonths: true, numerals: display.format.numerals }).text
          const ks = paths[j]!
          return (
            <div key={c.jd} className="nx-r">
              <span className="tag">{LEVEL_NAMES[c.level - 1]?.short ?? `L${c.level}`}</span>
              <span className="dpath">
                {ks.map((k, i) =>
                  i === ks.length - 1 ? (
                    <b key={i}>
                      <Nm mode={keyMode(tree.system, c.period.path[i]!, display, mode)}>{k}</Nm>
                    </b>
                  ) : (
                    <span key={i}>
                      <span className="t3">
                        <Nm mode={keyMode(tree.system, c.period.path[i]!, display, mode)}>{k}</Nm>
                      </span>
                      <span className="pth" aria-hidden="true">
                        ›
                      </span>
                    </span>
                  ),
                )}
              </span>
              <span className="num">
                <BoundaryDate jd={c.jd} text={dashaDate(c.jd, zone, display, birth)} vary={vary} />
              </span>
              <ShiftedValue text={cd.text} at={cdAt} vary={vary} className="t3 num" title={cd.exact} />
            </div>
          )
        })}
      </div>
    </section>
  )
}

/**
 * The Grahas table's words for a State cell that may gain a tag at another birth time (PlanetTable `STATE_MAY_TITLE`,
 * `STATE_MAY_SR`), so Lords in the natal chart says what the table says (dasha-s4.test.ts renders both and compares).
 * Copies until PlanetTable exports its own (requested of U3: one declaration, in planetFacts beside `VARIES_*`). A row
 * has no State header to say whose words they are, so it always says `a state not shown`, never the bare `, varies with
 * birth time` of the table's empty cell, which after a marked houses owned would read as a second mark on them.
 */
const STATE_MAY_TITLE = 'The birth time is unknown: at another birth time this graha may carry a state tag it does not carry here.'
const STATE_MAY_SR = ', a state not shown varies with birth time'

/** `STATE_MAY_TITLE` for a row read at a seed's birth, that birth named as `seedVariesTitle` names it (W10). */
function seedStateMayTitle(row: Pick<DashaCandidateRow, 'at'>, natal: ChartResult, display: DisplaySettings): string {
  return `The birth time is unknown: at another birth time this graha may carry a state tag it does not carry for a birth at ${dashaDateTime(row.at, dashaZone(natal), display)}, the birth these periods assume.`
}

/**
 * Lords in the natal chart (DESIGN §5 Inspector · Period, "Lords in natal"; the prototype's `lordRow`): for each
 * level of the focused chain its lord's natal sign and degree, house, the houses it owns and its state tags, all read
 * from the engine (positions, `houses.houseOf`, whole-sign cusps; planetFacts `ownedHouses`, `stateTags`). A yoginī's
 * lord is the engine's `planet`; a Cara sign's the lord its years were counted to (`chara.lordUsed`; none when both
 * co-lords sit in it). `chart` is the tab's chart; under a seed away from the working moment (`moon`, `birth` not
 * `chart`) every row is the seed's birth's (`birth`), each lord's sign, degree, bhāva, houses owned and state, as
 * Between the lords reads its pairs: one birth per card, so no row's houses come from a moment the pick has ruled out
 * (QA w2r #8: seed Budha read the Moon `Pi 29°32′ · H5 owns 8` with no Vg, Mīna's place from the working moment's
 * Dhanus Lagna beside the seed's Moon, whose Karka Lagna makes Mīna the 9th and whose last pāda of Revatī is
 * vargottama; QA w2r U4-q1: with the Moon's row fixed, `Ke Le · H9` and `Ve Le · H9 owns 6, 11` still read the working
 * moment's Dhanus Lagna beside `Mo Pi · H9 owns 1`, Leo and Pisces in one house, where Budha's span, 00:00–01:28,
 * makes Leo the 3rd and then the 2nd). Under the working seed `birth` is the chart itself.
 *
 * Under a seed each fact is marked by what the engine leaves open over the seed's span (`span`: its keys and arcs,
 * unknown-time UT-6.4, W14), not over the day: a fact certain over the span is plain, its title naming the seed (`.fx`).
 * QA w2r U4 r3q: seed Budha (New Delhi 2025-10-08, 00:00–01:28:12) drew Candra's Vg open, though the Moon is in Mīna in
 * D1 and D9 all along the span, and marked Ketu's `22°27′`, which holds over it (142.4654° to 142.4621°).
 */
function NatalLords({ chart, birth, moon, span, tree, chain }: { chart: ChartResult; birth: ChartResult; moon: SeedMoon | null; span: SeedSpan | null; tree: DashaTree; chain: readonly DashaPeriod[] }): React.JSX.Element | null {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const cm = codeMode(display)
  const rows = chain.flatMap((c) => {
    const lord = periodLord(tree.system, c, (s) => tree.chara?.lordUsed[s])
    return lord && lord !== 'both' && lord !== 'As' ? [{ c, lord }] : []
  })
  if (!rows.length) return null
  // Under a seed every row is the seed's birth's, every fact of it: the working moment may lie outside the seed's span
  // (QA: seed Budha, the Moon in Revatī in Mīna, read the working moment's Meṣa), and so may its Lagna, which places
  // every lord in its bhāva and gives it its houses (QA w2r U4-q1: Ke and Ve in H9 under the working moment's Dhanus
  // Lagna beside the seed's Moon in H9 under its Karka Lagna). Under the working seed `birth` is `chart`.
  const src = moon !== null && birth !== chart ? birth : chart
  // An open fact read from the seed's birth says whose value it is (`seedVariesTitle`); the working chart's, VARIES_TITLE.
  const openTitle = moon !== null && src !== chart ? seedVariesTitle(moon.row, chart, display) : undefined
  // A fact the day leaves open and the seed's span fixes names the seed: the Moon's sign with its nakṣatras
  // (`seedMoonText`), any other fact with the span (`seedFixedTitle`).
  const spanTitle = span ? seedFixedTitle(span.row, chart, display, mode) : undefined
  // A state tag the row does not show that another birth time may bring: the table's words, the seed's birth named in
  // them where the row is that birth's (as `openTitle` names it for an open fact).
  const mayTitle = moon !== null && src !== chart ? seedStateMayTitle(moon.row, chart, display) : STATE_MAY_TITLE
  const ut = chart.unknownTime
  return (
    <section className="ins-sec">
      <h3 className="ins-h3">
        Lords in the natal chart
        <span className="grow" />
        <span className="h-note">D1</span>
      </h3>
      {rows.map(({ c, lord }) => {
        const b = src.bodies[lord]
        const owns = ownedHouses(src, lord)
        const tags = stateTags(src, lord, display)
        const lvl = LEVEL_NAMES[c.level - 1]
        // An unknown birth time: the sign, the bhāva, the houses owned and each state tag as the engine leaves them open
        // (cellVaries and stateTagVaries, the Grahas table's own tests), the degree where its text can change (its arc's
        // two ends as the row writes them, `degMinOpen`, W14); over the seed's span under a seed (`span`, UT-6.4), else
        // over the day. Each fact is marked by its own test (W8, W14: a sign the day leaves alone is never marked for its
        // degree's sake, a tag certain all day never for an open one beside it). For a candidate without the span's keys,
        // the Moon's sign by its one sign over the span (`seedMoon`) and the rest by the day.
        const vy = (col: 'rasi' | 'bhava' | 'owns'): boolean => cellVaries(chart, lord, col)
        const mark = (col: 'rasi' | 'bhava' | 'owns', fixed = spanTitle): Mark => factMark(vy(col), span ? cellVaries(span.facts, lord, col) : null, openTitle, fixed)
        const signMark: Mark =
          span !== null || moon === null || lord !== 'Mo'
            ? mark('rasi', lord === 'Mo' && moon ? seedMoonText(moon, chart, display, mode) : spanTitle)
            : moon.sign !== null && b.sign === moon.sign
              ? { on: false, fixed: vy('rasi') ? seedMoonText(moon, chart, display, mode) : undefined }
              : { on: true, title: openTitle }
        const degMark = factMark(ut !== undefined && degMinOpen(ut.arcs[lord]), span ? degMinOpen(span.arcs[lord]) : null, openTitle, spanTitle)
        const mayCome = stateTagMayCome(span ? span.facts : chart, lord, tags.map((t) => t.key))
        return (
          <div key={c.level} className="lord-r vy-line">
            <span className="tag" title={lvl?.long}>
              {lvl?.short ?? `L${c.level}`}
            </span>
            <b>
              <Nm mode={cm}>{pointAbbr(lord, display)}</Nm>
            </b>
            <span className="num">
              <Varies {...signMark}>
                <Nm mode={cm}>{signAbbr(b.sign, script)}</Nm>
              </Varies>{' '}
              <Varies {...degMark}>{toNumerals(degMin(b.degInSign), numerals)}</Varies>
              {' · '}
              <Varies {...mark('bhava')}>
                {toNumerals(`H${src.houses.houseOf[lord]}`, numerals)}
              </Varies>
            </span>
            {/* The houses owned in the row's smaller type (`.ow`) on the row's own line (`.t3`, the position's size), so
                its baseline and its varies rule are the position's (W18: one line, one rule depth). */}
            <span className="t3">
              <span className="ow">
                owns{' '}
                <Varies {...mark('owns')}>
                  {/* Rāhu's and Ketu's houses owned: the nodes own no sign here (W15: `—`, spoken "none"). */}
                  {owns.length ? toNumerals(owns.join(', '), numerals) : <None />}
                </Varies>
              </span>
            </span>
            {/* Each tag says whether the birth time decides it (`.tag.vy`, the Overview's State cell grammar), its own
                title the mark's words, so the pointer reads them where it rests: a tag certain all day keeps its ink.
                Under a seed the tags are the seed's birth's, so an open one names that birth as the row's other marks
                do (`openTitle`, W10; QA w2r U4-r3q: the open Vg said "the working chart's value" beside them). Under a seed
                a tag is open only where the engine leaves it open over the span (W14: Candra's Vg under seed Budha). */}
            {/* A tag it does not show may come at another birth time (`stateTagMayCome`, by the same keys, over the seed's
                span under a seed): the Grahas table's State cell's words in the state's title and to a screen reader
                (QA w2r reqU4-q1: Candra under seed Ketu showed no Vg and said nothing, though the Moon is vargottama
                from 01:28 to 06:47:53 IST). */}
            <span className="rt" title={mayCome ? mayTitle : undefined}>
              <StateTags chart={src} p={lord} tags={tags} script={script} varies={(k) => stateTagVaries(span ? span.facts : chart, lord, k)} variesTitle={openTitle} />
              {mayCome && <SrText>{STATE_MAY_SR}</SrText>}
            </span>
          </div>
        )
      })}
    </section>
  )
}
