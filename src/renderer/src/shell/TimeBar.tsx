/**
 * Time bar (DESIGN §5 Time bar, 48 high, always visible on a chart): the Viṃśottarī MD / AD / PD chain with elapsed
 * underlines, the life ribbon, the next-24-months change strip, the Now pill, and ← → buttons that select the previous
 * or next change and focus it in the inspector (SCOPE: no time cursor; nothing recomputes). Lookup over engine periods
 * only (D24): MD and AD come with the chart, PD from the engine's `expandDasha`.
 *
 * Before the first or after the last Mahādaśā the chain says so ("Daśās begin …" / "Daśās ended …", the tense the
 * 24-month strip and the Daśā view use for the same fact); the rest of the bar stays. For assistive technology the chain is a group whose levels read with their elapsed share, the ribbon
 * names the Mahādaśā sequence and the running one, and a step announces the period it selected.
 *
 * An unknown birth time (timeline.ts `barDashaState`: the engine lists `dashas.vimshottari` as indeterminate, as
 * Dashas.tsx reads it) states no daśā as fact: the tree the chart carries is the working moment's, whose lords and
 * dates the true time can change. The chain says the daśā depends on the birth time and, where the engine offers
 * seeds (the Daśā view's word: `2 Viṃśottarī seeds · pick one in Daśā`), opens the Daśā view's chooser on them; once
 * a seed is picked there it names that seed and its system instead (model/dashaCandidates `pickedSeedChain`'s words,
 * `${what} · ${go} in Daśā`; components/Dasha `usePickedSeedChain`, the store the view writes), so the bar never asks
 * for a pick the view has made, and its seed is never mistaken for a seed of the system the Daśā view shows; both strips
 * say the same in words, on the chain's two lines (`UNK_ROW`); the ← → buttons have nothing to step through and say
 * why.
 *
 * The bar is always Viṃśottarī, whichever system the Daśā view shows, so it says so where the levels' `MD / AD / PD`
 * would otherwise be ambiguous: the ribbon's caption beside the chain reads `Life · Viṃśottarī Mahādaśā`, and every
 * level's tooltip starts with the system. The lords are written as the charts write them (`Sa`, Devanagari `श` in the
 * Devanagari label script; model/names `pointAbbr`), and every date, year and time in the display's numerals.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ChartResult, DashaKey, DashaPeriod, PointId } from '@shared/types'
import { formatPercent, formatPeriodDuration, instantMs, toNumerals, type Numerals } from '@shared/format'
import { Icon } from '../components/Icon'
import { useDashaChildren, usePickedSeedChain, type SeedChain } from '../components/Dasha'
import { pickedSeedChain } from '../model/dashaCandidates'
import { elapsedFraction, hhmm, iastRuns, isoDate, isoMonth } from '../model/format'
import { langOf, pointAbbr, pointName } from '../model/names'
import { displayZone, msToJd, wallParts, zoneAbbr, zoneAt } from '../model/time'
import { measureText, useFontsReady } from '../measure'
import { useApp, useNow } from '../state'
import { Nm, Txt } from '../components/ui'
import { barDashaState, changesBetween, chainAt, clusterMarks, diamond, fitCaption, fitTicks, LAGNA_SEED_LINE, LAGNA_SEED_TITLE, layoutRibbon, LVLS, MK_SIZE, placeChangeLabels, placeYearLabels, r1, STACK_DX, stepChange, TB, UNK_ROW, type BarDashaState, type DashaChange } from './timeline'

const measure = (t: string, px: number, w: 400 | 500 | 600): number => measureText(t, px, w)

/** A strip's caption: the longest of `options` that fits the strip (timeline.ts `fitCaption`), its IAST words tagged. */
function Caption({ options, W, y = TB.cap }: { options: readonly string[]; W: number; y?: number }): React.JSX.Element {
  return (
    <text className="tick-t cap" x="0" y={y}>
      {iastRuns(fitCaption(options, W, measure)).map((r, i) =>
        r.sa ? (
          <tspan key={i} lang="sa-Latn">
            {r.text}
          </tspan>
        ) : (
          r.text
        ),
      )}
    </text>
  )
}

/**
 * A strip that has nothing to draw says why in words (`none-t`): its caption, then the longest of `options` that fits
 * the strip, else the last. After the last Mahādaśā the two sit on the strips' own rows (the caption's, the axis's),
 * level with the other strip's; for an unknown birth time on the chain's two lines (`UNK_ROW`), so the bar reads as
 * two rows across all three columns.
 */
function Sentence({ caption, options, W, rows = { cap: TB.cap, text: TB.ay + 3.5 } }: { caption: readonly string[]; options: readonly string[]; W: number; rows?: { cap: number; text: number } }): React.JSX.Element {
  const text = options.find((t) => measure(t, 10, 400) <= W) ?? options[options.length - 1]!
  return (
    <>
      <Caption options={caption} W={W} y={rows.cap} />
      <text className="none-t" x="0" y={rows.text}>
        {iastRuns(text).map((r, i) =>
          r.sa ? (
            <tspan key={i} lang="sa-Latn">
              {r.text}
            </tspan>
          ) : (
            r.text
          ),
        )}
      </text>
    </>
  )
}

/** Width of a strip's drawing: its content box (padding 12 each side), re-read on resize (DESIGN §2.3 measured drawings). */
function useStripWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const read = (): void => setW(Math.max(0, Math.floor(el.clientWidth - 24)))
    read()
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(read)
    })
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])
  return [ref, w]
}

/** A Viṃśottarī lord's name for assistive technology (English: an aria-label cannot carry `lang`). */
const spoken = (k: DashaKey): string => (typeof k === 'number' ? String(k + 1) : pointName(k as PointId, 'en'))

/** The system the time bar follows (always Viṃśottarī: the chart's own tree), for its caption and tooltips. */
const SYSTEM = 'Viṃśottarī'

/** What the ← → buttons say, and announce, when the birth time is unknown (`barDashaState`). */
const UNKNOWN_STEP = 'No daśā change to step to: the daśā depends on the birth time, which is unknown'

/** The strips' sentences for an unknown birth time, longest first (the first that fits its strip is drawn). */
const UNKNOWN_RIBBON = ['Mahādaśās depend on the birth time', 'Depend on the birth time', 'Birth time unknown']
const UNKNOWN_CHANGES = ['Daśā changes depend on the birth time', 'Changes depend on the birth time', 'Birth time unknown']

/**
 * The picked seed's words (model/dashaCandidates `pickedSeedChain().what`, which names the seed's system: the bar is
 * always Viṃśottarī, while the Daśā view may show another system with a seed of its own, W10), written as the model
 * writes them, their IAST runs tagged, the seed's key where the words place it set apart as the view bar's Seed button
 * sets it (`cu-key`, in the key's own script: `के` in `sa-Deva`). One source for the words shown and the column's
 * sizing line (`data-lines`), so the bar never shows a line its column was not sized by.
 */
export function SeedWords({ seed }: { seed: Pick<SeedChain, 'what' | 'key' | 'keyMode'> }): React.JSX.Element {
  const at = seed.what.lastIndexOf(seed.key)
  if (at < 0) return <Txt>{seed.what}</Txt>
  return (
    <>
      <Txt>{seed.what.slice(0, at)}</Txt>
      <Nm mode={seed.keyMode} className="cu-key">
        {seed.key}
      </Nm>
      <Txt>{seed.what.slice(at + seed.key.length)}</Txt>
    </>
  )
}

/**
 * The chain for an unknown birth time: what it cannot say and why, and (when the engine offers seeds) the way to
 * them, the Daśā view's seed chooser; once a seed is picked there (`seed`), the seed whose periods the view draws.
 * The whole block is the button, 30 px high (36 in the compact tier).
 *
 * One width in both states (U4 owner note: at 1280 the column was 231 px with the invitation and 212 px once a seed
 * was picked, so the life ribbon, its caption and the 24-month strip jumped 19 px left on a pick): every second line
 * the chain can show for this chart, the invitation and the line of each seed (`seedKeys`, the candidates' keys as the
 * picked line writes them), goes in `data-lines`, which shell.css draws invisibly under the shown line at its heavier
 * weight, so the column is as wide as the widest of them whichever is shown. Generated content, so no text node, name
 * or reading order gains it.
 */
function UnknownChain({ state, seed, seedKeys, numerals, num, onOpen }: { state: Extract<BarDashaState, { kind: 'unknownTime' }>; seed: SeedChain | null; seedKeys: readonly string[]; numerals: Numerals; num: (s: string) => string; onOpen: () => void }): React.JSX.Element {
  const n = state.candidates
  const head = <span className="cu-1"><Txt>Daśā depends on the birth time</Txt></span>
  if (n === 0) {
    const why = state.lagnaSeed ? LAGNA_SEED_LINE : 'Birth time unknown'
    return (
      <div className="lvl chain-unk" title={state.lagnaSeed ? LAGNA_SEED_TITLE : undefined}>
        {head}
        <span className="cu-2"><Txt>{why}</Txt></span>
      </div>
    )
  }
  // The Daśā view's word for them (its chooser: "the Moon gives 2 seeds. Pick one", "Seed lord", "Viṃśottarī seeds"),
  // and its verb: one seed is picked as it is ("Pick it"), several by choosing one.
  const what = `${num(String(n))} Viṃśottarī ${n === 1 ? 'seed' : 'seeds'}`
  const pick = n === 1 ? 'pick it' : 'pick one'
  // Every second line this chart's chain can show, as text: the invitation, then each seed's once picked (the words of
  // model/dashaCandidates `pickedSeedChain`, as the picked line below writes them).
  const lines = [
    `${what} · ${pick} in Daśā`,
    ...seedKeys.map((key) => {
      const w = pickedSeedChain({ key, name: key, of: n, at: '', working: false }, numerals)
      return `${w.what} · ${w.go} in Daśā`
    }),
  ].join('\n')
  // A seed picked in the Daśā view: the bar names it and its system in the model's words (`what`, the same words as its
  // line in `lines`, so the line shown is one the column is sized by), its key set as the view bar's Seed button sets it.
  if (seed)
    return (
      <button type="button" className="lvl chain-unk" onClick={onOpen} title={seed.title} data-lines={lines}>
        {head}
        <span className="cu-2">
          <SeedWords seed={seed} /> · <span className="cu-go">{seed.go} in <Txt>Daśā</Txt></span>
        </span>
      </button>
    )
  const title =
    n === 1
      ? 'Birth time unknown: the Moon gives one Viṃśottarī seed all day, but how much of its first Mahādaśā is left at birth depends on the time. Open the Daśā view to pick it.'
      : `Birth time unknown: the Moon gives ${num(String(n))} Viṃśottarī seeds over the birth date, one per nakṣatra it passes through. Open the Daśā view to pick one.`
  return (
    <button type="button" className="lvl chain-unk" onClick={onOpen} title={title} data-lines={lines}>
      {head}
      <span className="cu-2">
        <Txt>{what}</Txt> · <span className="cu-go">{pick} in <Txt>Daśā</Txt></span>
      </span>
    </button>
  )
}

/** A lord's key in the label script (`Sa`, `श`), and the `lang` its text takes (Devanagari `sa-Deva`). */
function useKeyText(): { keyText: (k: DashaKey) => string; keyLang: string | undefined; num: (s: string) => string; numerals: Numerals } {
  const { display } = useApp()
  const numerals = display.format.numerals
  const num = (x: string): string => toNumerals(x, numerals)
  const keyText = (k: DashaKey): string => (typeof k === 'number' ? num(String(k + 1)) : pointAbbr(k as PointId, display))
  return { keyText, keyLang: display.labels.script === 'hi' ? langOf('hi') : undefined, num, numerals }
}

export function TimeBar({ chart, selected, onSelect, onOpenDashas }: { chart: ChartResult; selected: DashaPeriod | null; onSelect: (p: DashaPeriod) => void; onOpenDashas: () => void }): React.JSX.Element {
  const { display, announce } = useApp()
  const now = useNow()
  const tree = chart.dashas.vimshottari
  const { childrenOf, load, version } = useDashaChildren(chart)
  const zone = displayZone(chart.input, chart.time, display)
  const { keyText, keyLang, num, numerals } = useKeyText()
  // An unknown birth time: the tree is the working moment's, never shown as the native's (barDashaState).
  const dasha = barDashaState(chart)
  const unknown = dasha.kind === 'unknownTime'
  // The Viṃśottarī seed picked in the Daśā view (one store for the view, the bar and the inspector), and every seed's
  // key as the picked line writes it (the Daśā view's `rulerKey`: a Viṃśottarī lord's chart abbreviation).
  const seed = usePickedSeedChain(chart)
  const seedKeys = (chart.unknownTime?.dashaCandidates ?? []).filter((c) => c.system === 'vimshottari').map((c) => keyText(c.seedLord as DashaKey))

  // The running chain; PD from the engine for the running AD (and the ADs in the next 24 months).
  const chain = useMemo(() => {
    void version
    return unknown ? [] : chainAt(tree.periods, now, childrenOf)
  }, [unknown, tree, now, childrenOf, version])
  const end24 = useMemo(() => {
    const w = wallParts(now, zone)
    return now + (Date.UTC(w.year + 2, w.month - 1, w.day) - Date.UTC(w.year, w.month - 1, w.day)) / 86_400_000
  }, [now, zone])
  useEffect(() => {
    if (unknown) return
    for (const md of tree.periods) {
      if (md.endJdUt <= now || md.startJdUt > end24) continue
      for (const ad of childrenOf(md) ?? []) if (ad.endJdUt > now && ad.startJdUt <= end24 && !childrenOf(ad)) void load(ad)
    }
  }, [unknown, tree, now, end24, childrenOf, load])

  // Every change the bar can step through (MD, AD, and PD where loaded), sorted.
  const allChanges = useMemo(() => {
    void version
    const first = tree.periods[0]
    const last = tree.periods[tree.periods.length - 1]
    return !unknown && first && last ? changesBetween(tree.periods, first.startJdUt - 1, last.endJdUt, childrenOf) : []
  }, [unknown, tree, childrenOf, version])

  const step = (dir: -1 | 1): void => {
    if (unknown) {
      announce(UNKNOWN_STEP)
      return
    }
    const from = selected ? selected.startJdUt : now
    const c = stepChange(allChanges, from, dir)
    if (!c) {
      announce(dir < 0 ? 'No earlier daśā change' : 'No later daśā change')
      return
    }
    onSelect(c.period)
    const p = c.period
    announce(`${LVLS[p.level - 1] ?? `Level ${p.level}`} ${p.path.map(spoken).join(', ')}: ${isoDate(wallParts(p.startJdUt, zone))} to ${isoDate(wallParts(p.endJdUt, zone))}`)
  }
  const nowWall = wallParts(now, zone)
  // The zone in force now: a birthplace clock (SCOPE rulings 9 and 11, astro-core §4.4 LM-10 "Display of other dates")
  // is read through its segment at this instant, today the chart's IANA zone.
  const nowZone = zoneAt(zone, instantMs(now))
  const zoneText = nowZone.kind === 'iana' ? nowZone.zone : nowZone.label
  // The zone's short name in English for the place's country (the chart's zone or the birthplace's clock) or the user's
  // region (system zone).
  const region = (zone.kind === 'iana' && zone.zone === chart.input.place.tz) || zone.kind === 'clock' ? chart.input.place.countryCode : new Intl.Locale(navigator.language).region
  const abbr = zoneAbbr(now, zone, region, null)
  const first = tree.periods[0]
  const last = tree.periods[tree.periods.length - 1]
  return (
    <section className="timebar" aria-label="Time bar">
      <div className="chain" role="group" aria-label="Running Viṃśottarī periods">
        {dasha.kind === 'unknownTime' ? (
          <UnknownChain state={dasha} seed={seed} seedKeys={seedKeys} numerals={numerals} num={num} onOpen={onOpenDashas} />
        ) : chain.length ? (
          chain.map((p, i) => <Level key={i} lk={LVLS[i]!} p={p} now={now} zone={zone} yearDays={tree.yearDays} keyText={keyText} keyLang={keyLang} num={num} numerals={numerals} />)
        ) : first && last ? (
          <div className="lvl chain-none">
            <span>
              {/* The chain is empty only outside the tree: before its first MD (a future start) or after its last. */}
              <span lang="sa-Latn">Daśās</span> {now < first.startJdUt ? 'begin' : 'ended'}{' '}
              <b className="num">{num(isoDate(wallParts(now < first.startJdUt ? first.startJdUt : last.endJdUt, zone)))}</b>
            </span>
          </div>
        ) : null}
      </div>
      <LifeRibbon chart={chart} now={now} unknown={unknown} />
      <Changes24 chart={chart} now={now} end={end24} selected={selected} version={version} unknown={unknown} />
      <div className="cursor-pill" title={`Now, in ${zoneText}`}>
        <span className="nowdot" aria-hidden="true" />
        <b>Now</b>{' '}
        {/* One run, as the reference reads it (`2026-12-07 10:48 IST`): the zone's short name is spaced like the date
            and the time, not by the pill's flex gap (the space before it is for the text only: a flex item gap draws). */}
        <span className="num">{`${num(`${isoDate(nowWall)} ${hhmm(nowWall)}`)}${abbr ? ` ${abbr}` : ''}`}</span>
      </div>
      <div className="tb-nav">
        {/* With an unknown birth time there is no change to step to: each button says why (a disabled button would
            show no tooltip) and announces it. */}
        <button type="button" aria-label="Previous daśā change" aria-disabled={unknown || undefined} title={unknown ? UNKNOWN_STEP : 'Previous daśā change'} onClick={() => step(-1)}>
          <Icon name="arrowl" size={12} />
        </button>
        <button type="button" aria-label="Next daśā change" aria-disabled={unknown || undefined} title={unknown ? UNKNOWN_STEP : 'Next daśā change'} onClick={() => step(1)}>
          <Icon name="arrowr" size={12} />
        </button>
      </div>
    </section>
  )
}

function Level(props: {
  lk: string
  p: DashaPeriod
  now: number
  zone: ReturnType<typeof displayZone>
  yearDays: number
  keyText: (k: DashaKey) => string
  keyLang: string | undefined
  num: (s: string) => string
  numerals: Numerals
}): React.JSX.Element {
  const { lk, p, now, zone, num } = props
  const f = elapsedFraction(p.startJdUt, p.endJdUt, now)
  // truncated, as the Daśā view and the inspector write a share (display §9.6.4): a period is never shown further on
  // than it is
  const pct = formatPercent(f)
  const key = props.keyText(p.key)
  const title = `${SYSTEM} ${lk} ${key}: ${num(`${isoDate(wallParts(p.startJdUt, zone))} – ${isoDate(wallParts(p.endJdUt, zone))}`)} · ${formatPeriodDuration(p.endJdUt - p.startJdUt, props.yearDays, props.numerals)} · ${num(pct)} elapsed`
  return (
    <div className="lvl" title={title}>
      <div className="row">
        <span className="lk">{lk}</span>
        <span className="lord" lang={props.keyLang}>
          {key}
        </span>
        <span className="until">
          until <b className="num">{num(isoDate(wallParts(p.endJdUt, zone)))}</b>
        </span>
      </div>
      <span className="visually-hidden">, {pct} elapsed</span>
      <div className="el" aria-hidden="true">
        <i style={{ width: `${r1(f * 100)}%` }} />
      </div>
    </div>
  )
}

function Strip({ className, label, children }: { className: string; label: string; children: (w: number) => ReactNode }): React.JSX.Element {
  const [ref, w] = useStripWidth()
  return (
    <div className={className} ref={ref} role="img" aria-label={label}>
      {w > 0 && (
        <svg className="tl" width={w} height={47} viewBox={`0 0 ${w} 47`} aria-hidden="true">
          {children(w)}
        </svg>
      )}
    </div>
  )
}

function LifeRibbon({ chart, now, unknown }: { chart: ChartResult; now: number; unknown: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const { keyText, keyLang, num } = useKeyText()
  useFontsReady()
  const tree = chart.dashas.vimshottari
  const zone = displayZone(chart.input, chart.time, display)
  // A segment's tooltip names the lord in full, in the current label mode (`Jupiter MD`, `Guru MD`, `गुरु MD`).
  const tip = (p: DashaPeriod): string =>
    `${typeof p.key === 'number' ? num(String(p.key + 1)) : pointName(p.key as PointId, mode)} MD · ${num(`${isoDate(wallParts(p.startJdUt, zone))} – ${isoDate(wallParts(p.endJdUt, zone))}`)}`
  const first = tree.periods[0]
  const last = tree.periods[tree.periods.length - 1]
  const running = tree.periods.find((p) => p.startJdUt <= now && now < p.endJdUt)
  const label = unknown
    ? `Life, ${SYSTEM} Mahādaśās: they depend on the birth time, which is unknown`
    : first && last
      ? `Life, ${SYSTEM} Mahādaśās from ${wallParts(first.startJdUt, zone).year} to ${wallParts(last.endJdUt, zone).year}: ${tree.periods.map(
          (p) => `${spoken(p.key)}${p === running ? ' (running)' : ''}`,
        ).join(', ')}`
      : 'Mahādaśās'
  return (
    <Strip className="tb-ribbon" label={label}>
      {(W) => {
        if (unknown) return <Sentence caption={[`Life · ${SYSTEM} Mahādaśā`, `${SYSTEM} Mahādaśā`, 'Mahādaśā']} options={UNKNOWN_RIBBON} W={W} rows={UNK_ROW} />
        const L = layoutRibbon(tree.periods, tree.jdBirthUt, now, W, keyText, measure)
        if (!L || !last) return null
        const y0 = TB.top
        const h = TB.h
        const pid = `pre-${chart.time.jdUt}`.replace('.', '-')
        return (
          <>
            <defs>
              <pattern id={pid} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="4" className="hatch" />
              </pattern>
            </defs>
            <Caption options={[`Life · ${SYSTEM} Mahādaśā`, `${SYSTEM} Mahādaśā`, 'Mahādaśā']} W={W} />
            {L.segs.map((s, i) => (
              <g key={i}>
                <rect className={s.fill} x={r1(s.a)} y={y0} width={r1(s.b - s.a)} height={h}>
                  <title>{tip(s.p)}</title>
                </rect>
                <line className="seg-o" x1={Math.round(s.a) + 0.5} x2={Math.round(s.a) + 0.5} y1={y0} y2={y0 + h} />
              </g>
            ))}
            {L.pre && <rect x={r1(L.pre[0])} y={y0} width={r1(L.pre[1] - L.pre[0])} height={h} fill={`url(#${pid})`} />}
            <rect className="seg-o" x="0.5" y={y0 + 0.5} width={W - 1} height={h - 1} rx="1.5" />
            {L.cur && <rect className="cur-o" x={L.cur.x} y={y0 + 0.5} width={L.cur.w} height={h - 1} rx="1.5" />}
            <line className="birth" x1={L.birthX} x2={L.birthX} y1={TB.l0} y2={TB.l1} />
            {L.pin && <path className="now-pin" d={L.pin.d} />}
            {L.segs.map((s, i) =>
              s.labelled ? (
                <g key={i}>
                  {s.chip && <rect className={`${s.fill} pin-ko`} x={r1(s.chip[0])} y={r1(s.chip[1])} width={r1(s.chip[2] - s.chip[0])} height={r1(s.chip[3] - s.chip[1])} />}
                  <text className={`seg-t${s.past ? ' past' : ''}${s.cur ? ' cur' : ''}`} x={r1(s.tx)} y={TB.mid + 3.5} style={{ fontSize: `${L.fs}px` }} lang={keyLang}>
                    <title>{tip(s.p)}</title>
                    {keyText(s.p.key)}
                  </text>
                </g>
              ) : null,
            )}
            {L.marks.map((m) => (
              <g key={`m${m.tx}`} className="seg-more">
                {m.chip && <rect className={`${m.fill} pin-ko`} x={r1(m.chip[0])} y={r1(m.chip[1])} width={r1(m.chip[2] - m.chip[0])} height={r1(m.chip[3] - m.chip[1])} />}
                <text className="seg-t" x={r1(m.tx)} y={TB.mid + 3.5} style={{ fontSize: `${L.fs}px` }}>
                  <title>{m.members.map(tip).join('\n')}</title>
                  {num(m.text)}
                </text>
              </g>
            ))}
            {placeYearLabels(L.birthX, L.nowX, W, { birth: wallParts(tree.jdBirthUt, zone).year, now: wallParts(now, zone).year, end: wallParts(last.endJdUt, zone).year }, measure, (y) => num(String(y))).map((y) => (
              <text key={y.text + y.anchor} className={y.now ? 'now-t' : 'tick-t'} x={y.x} y={TB.lab} textAnchor={y.anchor}>
                {y.text}
              </text>
            ))}
          </>
        )
      }}
    </Strip>
  )
}

function Changes24(props: { chart: ChartResult; now: number; end: number; selected: DashaPeriod | null; version: number; unknown: boolean }): React.JSX.Element {
  const { chart, now, end, selected } = props
  const { display } = useApp()
  const { keyText, keyLang, num } = useKeyText()
  useFontsReady()
  const tree = chart.dashas.vimshottari
  const { childrenOf } = useDashaChildren(chart)
  const zone = displayZone(chart.input, chart.time, display)
  const unknown = props.unknown
  const events = useMemo(() => {
    void props.version
    return unknown ? [] : changesBetween(tree.periods, now, end, childrenOf)
  }, [unknown, tree, now, end, childrenOf, props.version])
  const title = (e: DashaChange): string => `${SYSTEM} ${e.lvl} ${e.path.map(keyText).join(' › ')} · ${num(isoDate(wallParts(e.jd, zone)))}`
  // After the last Mahādaśā (a chart born long ago) the strip has nothing to step through: it says why in words, in
  // place of an empty axis (q3 U4-0), the longest sentence that fits the strip.
  const last = tree.periods[tree.periods.length - 1]
  const endedOn = !unknown && last && now >= last.endJdUt ? num(isoDate(wallParts(last.endJdUt, zone))) : null
  const ended = endedOn === null ? [] : [`No daśā changes: the ${SYSTEM} daśās ended ${endedOn}`, `No changes: the daśās ended ${endedOn}`, `Daśās ended ${endedOn}`]
  const caption = [`Next ${num('24')} months · changes`, `Next ${num('24')} months`, `${num('24')} months`]
  const said = unknown ? 'they depend on the birth time, which is unknown' : events.length ? events.map(title).join('; ') : endedOn !== null ? `none, the ${SYSTEM} daśās ended ${endedOn}` : 'none'
  return (
    <Strip className="tb-events" label={`Daśā changes in the next 24 months: ${said}`}>
      {(W) => {
        if (unknown) return <Sentence caption={caption} options={UNKNOWN_CHANGES} W={W} rows={UNK_ROW} />
        if (endedOn !== null && events.length === 0) return <Sentence caption={caption} options={ended} W={W} />
        const X = (jd: number): number => 9 + ((jd - now) / (end - now)) * (W - 15)
        const ay = TB.ay
        const cls = clusterMarks(events, X)
        const { labels } = placeChangeLabels(cls, W, keyText, measure)
        const w0 = wallParts(now, zone)
        const all: { x: number; text: string }[] = []
        for (let k = 6; k < 24; k += 6) {
          const ms = Date.UTC(w0.year, w0.month - 1 + k, 1)
          const jd = msToJd(ms) - (chart.time.offsetMinutes ?? 0) / 1440
          const d = new Date(ms)
          all.push({ x: Math.round(X(jd)) + 0.5, text: num(isoMonth({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 })) })
        }
        const ticks = fitTicks(all, W, measure)
        return (
          <>
            <Caption options={caption} W={W} />
            <line className="axis" x1="0" x2={W} y1={ay + 0.5} y2={ay + 0.5} />
            {ticks.map((t) => (
              <g key={t.text}>
                <line className="tick" x1={t.x} x2={t.x} y1={ay - 2} y2={ay + 3} />
                <text className="tick-t" x={t.x} y={TB.lab} textAnchor="middle">
                  {t.text}
                </text>
              </g>
            ))}
            {cls.map((cl, i) => {
              const s = MK_SIZE[cl.top.lvl]
              const sel = selected !== null && cl.items.some((e) => e.period.startJdUt === selected.startJdUt && e.period.level === selected.level)
              return (
                <g key={i} className={`mkg${sel ? ' sel' : ''}`}>
                  <title>{cl.items.map(title).join('\n')}</title>
                  {cl.items.length > 1 && <path className="mk-stack" d={diamond(cl.x + STACK_DX, ay, s)} />}
                  <path className={`ev ${cl.top.lvl.toLowerCase()}`} d={diamond(cl.x, ay, s)} />
                </g>
              )
            })}
            {labels.map((l, i) => (
              <text key={i} className="ev-t" x={r1(l.x)} y={TB.evLab}>
                <tspan className="b" lang={keyLang}>
                  {l.key}
                </tspan>{' '}
                {l.lvl}
              </text>
            ))}
            <path className="now-c" d={`M0 ${ay - 4}l4 4-4 4z`} />
          </>
        )
      }}
    </Strip>
  )
}
