/**
 * Compare: Aṣṭakūṭa matching of the tab's chart with a saved chart (plan-final §6 S3; docs/spec/redesign/S3.md). A route
 * like Settings, opened from ⌘K "Compare with…": the user says which role the tab's chart has (bride or groom, nothing
 * is computed before), chooses a partner from the library, and reads the traditional table first: each kūṭa, what it
 * reads from each partner, the guṇas, the maximum and the rule with its source; then the doṣas apart, with every
 * enabled exception, and each partner's natal Kuja doṣa reference by reference. No score bar, percentage, verdict or
 * interpretive prose: the total is the engine's sum, labelled partial while the engine says so, and the 18-guṇa
 * threshold is named as a convention.
 *
 * Every value is the engine's (D24): model/compare.ts only looks names up and formats. The match is shown only for the
 * two charts on screen (`sameMoment`), and a newer answer replaces an older one however late it comes (`useSwr`).
 */
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { toNumerals } from '@shared/format'
import type { CalcSettings, ChartResult, MatchResult } from '@shared/types'
import { errorText } from '../api'
import { DayWarnings, ErrorWell } from '../components/DayParts'
import { Icon } from '../components/Icon'
import { VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { Badge, Chevron, Keys, None, Segmented, SrText, Txt } from '../components/ui'
import {
  PANEL_NAMES,
  ROLE_WORDS,
  atWorkingMoment,
  birthLine,
  conventionChips,
  doshaNote,
  doshaRows,
  kootaRows,
  kujaHalf,
  matchAnnouncement,
  matchRequest,
  moonFacts,
  partnerOptions,
  pointsParts,
  sameMoment,
  thresholdText,
  UNDETERMINED_TITLE,
  unknownOf,
  unverified,
  vary,
  varyTitle,
  warningNotes,
  type Between,
  type ConventionChip,
  type DoshaRow,
  type DoshaState,
  type ExceptionState,
  type KootaRow,
  type KujaHalf,
  type KujaRefRow,
  type Name,
  type NotePart,
  type Part,
  type Role,
  type Vary,
} from '../model/compare'
import { openSavedChart } from '../model/openChart'
import { useDelayed, useSwr } from '../model/swr'
import type { ChartTab, OpenedChart } from '../shell/workspaceModel'
import { useWorkspace } from '../shell/workspace'
import { useApp } from '../state'

/** The role and partner chosen on a tab, kept for the session (never persisted, never a setting; S3 §2). */
const REMEMBERED = new Map<string, { role: Role | null; partnerId: string | null }>()

/** A stable number per object (a chart, a settings object), so a new chart or settings object re-runs the match. */
const OBJECT_IDS = new WeakMap<object, number>()
let objectSeq = 0
function objectId(o: object): number {
  let n = OBJECT_IDS.get(o)
  if (n === undefined) {
    objectSeq += 1
    n = objectSeq
    OBJECT_IDS.set(o, n)
  }
  return n
}

type Fetched =
  | { kind: 'ok'; role: Role; match: MatchResult; tabChart: ChartResult; partner: OpenedChart; calc: CalcSettings }
  | { kind: 'partner'; name: string; message: string }
  | { kind: 'match'; message: string }
  | { kind: 'moment' }

type Library = { status: 'loading' } | { status: 'ok' } | { status: 'error'; message: string }

/** A name in its script, the other script as its title (and, for a fact the birth time leaves open, why it is marked). */
function N({ n, open }: { n: Name; open?: boolean }): React.JSX.Element {
  return (
    <span lang={n.lang} title={open ? `${n.other}\n${VARIES_TITLE}` : n.other}>
      {n.text}
    </span>
  )
}

/**
 * Names and English words in a run; a name the unknown birth day changes (`Name.open`) marked where it stands, and so is
 * a word that says the day leaves a fact open (`OpenWord`: the Kuja basis's "undetermined", W16, with the title of an
 * undetermined fact). `marked`: the run
 * lies inside one mark already (an open Between cell), so each name only adds the reason to its title. A citation
 * (`Cite`) is drawn as every source is (`Source`), inside `.cmp-cite`.
 */
function Parts({ parts, marked = false }: { parts: readonly NotePart[]; marked?: boolean }): React.JSX.Element {
  return (
    <>
      {parts.map((p, i) =>
        typeof p === 'string' ? (
          <Txt key={i}>{p}</Txt>
        ) : 'cite' in p ? (
          <span key={i} className="cmp-cite">
            <Source text={p.text} />
          </span>
        ) : 'none' in p ? (
          <None key={i} title={p.title} />
        ) : 'word' in p ? (
          <Open key={i} on={!marked} title={UNDETERMINED_TITLE}>
            {p.text}
          </Open>
        ) : marked ? (
          <N key={i} n={p} open />
        ) : p.open ? (
          <Open key={i} on>
            <N n={p} open />
          </Open>
        ) : (
          <N key={i} n={p} />
        ),
      )}
    </>
  )
}

/**
 * The boxed figure of a Between cell (a count pair, "2/9"). Open (`on`: a count the day changes), the frame is the
 * shared varies mark on a framed code (`tag vy`, as the Yogas view's Flags and the Grahas table's state tags are marked;
 * rulings W16, W18), titled as every mark is: base.css's one rule for a marked tag or badge greys the figure (the
 * `aria-hidden` child, with its tabular figures: `.num`, which that rule never lifts, so the figure keeps the baseline of
 * the words beside it and of a certain box) and dots it inside the frame, which keeps its ring and fill. The view draws
 * no rule of its own inside it: its own, 1 px under the baseline, ran through the foot of the slash of "10/4" and "2/9"
 * (final-crops 1060). The figure is spoken from a visually hidden copy, and `said`: the box is the count's last mark (no
 * words after it), so it speaks ", varies with birth time" for the count.
 */
function CountBox({ on, said, children }: { on: boolean; said: boolean; children: string }): React.JSX.Element {
  if (!on) return <span className="cmp-nm num">{children}</span>
  return (
    <span className="cmp-nm tag vy" title={VARIES_TITLE}>
      <span aria-hidden="true" className="num">
        {children}
      </span>
      <span className="visually-hidden">{children}</span>
      {said && <SrText>{VARIES_SR}</SrText>}
    </span>
  )
}

/**
 * The Between cell grammar (the Daśā "Between the lords"): a boxed figure, then the words in text-3. A count the
 * unknown birth day changes (`Between.open`) is one open fact, marked whole (greyed, dotted, titled; ruling W8), as the
 * Daśā inspector marks a count with its name, and said so once, after its last part: the box is the marked frame
 * (`CountBox`) and the words beside it are a mark of their own (`Open`). Each mark holds only what it marks: base.css
 * draws an inline mark's rule as a background of the mark's own box, which runs under every box inside it and every
 * margin between its parts, so a mark around the box and its words drew a rule under the box's corners and across
 * the 6 px between box and words (and its `.vy *` rule put out the frame's own rule: QA finS3-f2-pre 58, 59).
 */
function BetweenCell({ b }: { b: Between | null }): React.JSX.Element | null {
  if (!b) return null
  const words = b.parts.length > 0
  return (
    <span className="cmp-bt" title={b.title ?? undefined}>
      {b.box && (
        <CountBox on={b.open} said={!words}>
          {b.box}
        </CountBox>
      )}
      {words && (
        <Open on={b.open}>
          <span className="t3">
            <Parts parts={b.parts} marked={b.open} />
          </span>
        </Open>
      )}
    </span>
  )
}

/**
 * A doṣa's Basis: the partners' classes and references are data, in the cell's text-2 as the Aṣṭakūṭa's Bride and
 * Groom cells write the same names; only Bhakūṭa's count keeps the Between grammar (the boxed figure, its term in
 * text-3). Halves that do not fit on one line break between the bride's and the groom's, then between tokens, never
 * inside a token ("Moon undetermined"). A half with no reference is the shared empty value ("— / Lagna, Venus"), and a
 * Kuja basis with none on either side is one (W15: `NoneValue`, no halves).
 */
function BasisCell({ b, halves }: { b: Between; halves: DoshaRow['halves'] }): React.JSX.Element {
  if (b.box) return <BetweenCell b={b} />
  if (!halves) return <Parts parts={b.parts} />
  return (
    <>
      {halves.map((h, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="cmp-bh">
            {h.map((tok, j) => (
              <Fragment key={j}>
                {j > 0 && ' '}
                <span className="nowrap">
                  <Parts parts={tok} />
                  {j < h.length - 1 ? ',' : i < halves.length - 1 ? ' /' : ''}
                </span>
              </Fragment>
            ))}
          </span>
        </Fragment>
      ))}
    </>
  )
}

/**
 * A value read at the working moment, in the shared varies mark (`Open`) only where the engine says the day changes it
 * (`Vary` `'changes'`: the unknown-time title), or where it did not say (`'may'`: its own title); plain for a value
 * that holds all day (rulings W14, W16; S3 §3.6, §3.7). It was a "varies" word tag after the value, a second grammar
 * beside the dotted names and counts of the same row.
 */
function Varies({ v, children }: { v: Vary; children: ReactNode }): React.JSX.Element {
  return (
    <Open on={v !== null} title={v === null ? undefined : varyTitle(v)}>
      {children}
    </Open>
  )
}

/** "undetermined" (the engine's null), in the shared varies mark with the title an undetermined fact has (W16). */
function Undetermined({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <Open on title={UNDETERMINED_TITLE}>
      {children}
    </Open>
  )
}

/** A citation's verse or page ("6.25–26", "p. 104", "pp. 99–100"): one unit, never broken across lines. */
const CITE_UNIT = /((?:pp?\. )?\d+(?:[.–]\d+)*)/

/** A source as text: its IAST words tagged, each verse or page kept on one line (a range read "99–" / "100)"). */
function Source({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {text.split(CITE_UNIT).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="nowrap">
            {part}
          </span>
        ) : (
          part && <Txt key={i}>{part}</Txt>
        ),
      )}
    </>
  )
}

/** Rule · source: the rule in text-2, the source in text-3 with its fuller citation as the title. */
function RuleCell({ label, source, sourceFull, variant }: { label: string; source: string; sourceFull: string; variant?: boolean }): React.JSX.Element {
  return variant ? (
    <span className="t3" title={sourceFull}>
      variant (source: <Source text={source} />)
    </span>
  ) : (
    <>
      <Txt>{label}</Txt>
      <span className="t3">
        {' · '}
        <span title={sourceFull}>
          <Source text={source} />
        </span>
      </span>
    </>
  )
}

/**
 * A panel title: the IAST name with its quiet Devanagari gloss in every label mode, the title grammar of every other
 * view (Jaimini's `PanelHead`, Strength, Yogas, the Daśā lanes: "Cara kāraka चरकारक", "Ṣaḍbala षड्बल"); the label
 * mode changes the data in the panel, never its title.
 */
function Title({ id, dual }: { id: string; dual: { iast: string; devanagari: string } }): React.JSX.Element {
  return (
    <h2 id={id}>
      <span lang="sa-Latn">{dual.iast}</span>
      {/* A space the eye does not see parts the name from its gloss in the accessible name ("Aṣṭakūṭa अष्टकूट"). */}
      <span className="visually-hidden"> </span>
      <span className="deva-gloss" lang="sa-Deva">
        {dual.devanagari}
      </span>
    </h2>
  )
}

/**
 * A fact of a card's Moon line that the unknown birth time leaves open (S3 §3.3): the working chart's value, greyed over
 * a dotted underline, titled and said so: the grammar of a single fact on every other screen (the Grahas table's cells,
 * the chart header's caption, the Daśā inspector's lords), so grey is never the only signal and each open fact is
 * marked where it stands, not one tag for the line. The same mark draws every value of the tables the day changes (a
 * guṇa figure, the total, a doṣa or exception state: `Varies`) and every "undetermined" the view writes (ruling W16, as
 * the inspector's Kuja and Flags lines draw theirs: `Undetermined`, with its own title): a doṣa or exception state, a
 * Kuja In the set or Cancelled cell ("cancellation undetermined"), a Kuja basis reference's (`Parts`, `OpenWord`), a
 * cancellation line's. `title`: the unknown-time title unless the caller gives the fact's own.
 */
function Open({ on, title = VARIES_TITLE, children }: { on: boolean; title?: string; children: ReactNode }): React.JSX.Element {
  if (!on) return <>{children}</>
  return (
    <span className="vy" title={title}>
      {children}
      <SrText>{VARIES_SR}</SrText>
    </span>
  )
}

export function Compare({ tab, onBack, backLabel }: { tab: ChartTab; onBack: () => void; backLabel: string }): React.JSX.Element {
  const { api, display, announce } = useApp()
  const { state, dispatch } = useWorkspace()
  const numerals = display.format.numerals
  const name = tab.chart.input.name
  const titleId = useId()

  // Focus on mount goes to Back, as on Settings.
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    back.current?.focus()
  }, [])

  // ----- the library: refreshed on mount and on Try again; the palette's list follows -----
  const [lib, setLib] = useState<Library>({ status: 'loading' })
  const [libTry, setLibTry] = useState(0)
  useEffect(() => {
    let alive = true
    api.listCharts().then(
      (r) => {
        if (!alive) return
        if (r.ok) {
          dispatch({ t: 'library', list: r.value })
          setLib({ status: 'ok' })
        } else setLib({ status: 'error', message: r.error.message })
      },
      (e: unknown) => alive && setLib({ status: 'error', message: errorText(e) }),
    )
    return () => {
      alive = false
    }
  }, [api, dispatch, libTry])
  const retryLibrary = useCallback(() => {
    setLib({ status: 'loading' })
    setLibTry((n) => n + 1)
  }, [])

  // ----- the choice: role and partner, remembered per tab for the session -----
  const [role, setRole] = useState<Role | null>(() => REMEMBERED.get(tab.id)?.role ?? null)
  const [partnerId, setPartnerId] = useState<string | null>(() => REMEMBERED.get(tab.id)?.partnerId ?? null)
  const options = useMemo(() => partnerOptions(state.library, tab.savedId, display), [state.library, tab.savedId, display])
  const listed = partnerId !== null && options.some((o) => o.id === partnerId)
  // A partner the reloaded library no longer has is unchosen; nothing is computed for an id the library does not list.
  const partner = listed ? partnerId : null
  const gone = lib.status === 'ok' && partnerId !== null && !listed
  useEffect(() => {
    REMEMBERED.set(tab.id, { role, partnerId: gone ? null : partnerId })
  }, [tab.id, role, partnerId, gone])
  const chooseRole = useCallback((r: Role) => setRole(r), [])

  // ----- the match: one fetch opens the partner (when it or the settings changed) and computes -----
  const opened = useRef<{ id: string; calc: CalcSettings; o: OpenedChart } | null>(null)
  const key = role && partner ? `${role}|${partner}|${tab.id}|${objectId(tab.chart)}|${objectId(tab.calc)}` : null
  const swr = useSwr<Fetched>(key, async () => {
    const r = role
    const pid = partner
    const t = tab
    if (!r || !pid) return { kind: 'match', message: 'no partner chosen' }
    let p = opened.current
    if (!p || p.id !== pid || p.calc !== t.calc) {
      try {
        p = { id: pid, calc: t.calc, o: await openSavedChart(api, pid, t.calc) }
      } catch (e) {
        return { kind: 'partner', name: state.library.find((s) => s.id === pid)?.name ?? 'The partner chart', message: errorText(e) }
      }
      opened.current = p
    }
    let match: MatchResult
    try {
      const res = await api.computeMatch(matchRequest(t, p.o, r, t.calc))
      if (!res.ok) return { kind: 'match', message: res.error.message }
      match = res.value
    } catch (e) {
      return { kind: 'match', message: errorText(e) }
    }
    const bride = r === 'bride' ? t.chart : p.o.chart
    const groom = r === 'bride' ? p.o.chart : t.chart
    if (!sameMoment(match, bride, groom)) return { kind: 'moment' }
    return { kind: 'ok', role: r, match, tabChart: t.chart, partner: p.o, calc: t.calc }
  })
  const answered = swr.value && swr.valueKey === swr.key && key !== null ? swr.value : null
  const lastOk = key !== null && swr.value?.kind === 'ok' ? swr.value : null
  const slow = useDelayed(swr.pending && lastOk ? swr.key : null, 150)
  const libSlow = useDelayed(lib.status === 'loading' && !partner ? 'lib' : null, 150)

  // A completed computation is announced once (a role change took effect); an error speaks through its alert.
  const said = useRef<Fetched | null>(null)
  useEffect(() => {
    if (answered?.kind !== 'ok' || said.current === answered) return
    said.current = answered
    announce(matchAnnouncement(answered.match, numerals, atWorkingMoment(answered.tabChart, answered.partner.chart)))
  }, [answered, announce, numerals])

  // ----- the content under the setup -----
  let body: ReactNode
  const tryMatch = swr.retry
  if (lib.status === 'error')
    body = (
      <ErrorWell onRetry={retryLibrary}>
        The chart library could not be read ({lib.message}). Try again.
      </ErrorWell>
    )
  else if (key === null) {
    if (lib.status === 'loading' && !partner) body = libSlow ? <Well>Loading the library…</Well> : <div className="cmp-wait" />
    else if (lib.status === 'ok' && options.length === 0)
      body = (
        <Well icon>
          No other saved chart to compare with. A chart made with <Keys chord="mod+n" spoken /> is saved to the library; then choose Compare with… again.
        </Well>
      )
    else
      body = (
        <Well>
          {[role ? null : `Choose whether ${name} is the bride or the groom.`, partner ? null : 'Choose a partner chart.'].filter(Boolean).join(' ')}
        </Well>
      )
  } else if (swr.error && !swr.pending) body = <MatchFailed message={swr.error} onRetry={tryMatch} />
  else if (answered && answered.kind === 'partner')
    body = (
      <ErrorWell onRetry={tryMatch}>
        {answered.name} could not be opened ({answered.message}). Try again, or choose another partner.
      </ErrorWell>
    )
  else if (answered && answered.kind === 'match') body = <MatchFailed message={answered.message} onRetry={tryMatch} />
  else if (answered && answered.kind === 'moment')
    body = <ErrorWell onRetry={tryMatch}>The match was computed for another birth moment than the charts on screen, so it is not shown. Try again.</ErrorWell>
  else if (lastOk) body = <Results f={lastOk} stale={slow} busy={swr.pending} />
  else
    body = (
      <div role="status">
        <Well>Computing the match…</Well>
      </div>
    )

  const selectDisabled = lib.status === 'error' || (lib.status === 'loading' && options.length === 0)
  return (
    <section className="view-compare" aria-labelledby={titleId}>
      <div className="cmp-h">
        <button ref={back} type="button" className="btn small back" onClick={onBack} aria-keyshortcuts="Escape" title={backLabel}>
          <Icon name="arrowl" size={12} />
          <span className="back-t">{backLabel}</span>
        </button>
        <h1 id={titleId} className="route-title">
          Compare
        </h1>
      </div>
      <div className="cmp-setup">
        <span className="cmp-role-l" aria-hidden="true">
          <b>{name}</b> is the
        </span>
        <Segmented<Role | 'none'>
          small
          label={`${name} is the`}
          value={role ?? 'none'}
          options={(['bride', 'groom'] as const).map((r) => ({ value: r, label: ROLE_WORDS[r].word, title: ROLE_WORDS[r].title }))}
          onChange={(v) => v !== 'none' && chooseRole(v)}
        />
        <label className="cmp-pl" htmlFor="cmp-partner">
          Partner
        </label>
        <select id="cmp-partner" value={partner ?? ''} disabled={selectDisabled} onChange={(e) => setPartnerId(e.target.value || null)}>
          <option value="" disabled>
            {lib.status === 'loading' && options.length === 0 ? 'Loading the library…' : 'Choose a saved chart…'}
          </option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.text}
            </option>
          ))}
        </select>
        <span className="h-note cmp-note">Both charts are computed with the current settings.</span>
      </div>
      {body}
    </section>
  )
}

function Well({ children, icon }: { children: ReactNode; icon?: boolean }): React.JSX.Element {
  return (
    <div className="empty-well">
      {icon && <Icon name="info" size={14} />}
      <p>{children}</p>
    </div>
  )
}

function MatchFailed({ message, onRetry }: { message: string; onRetry: () => void }): React.JSX.Element {
  return <ErrorWell onRetry={onRetry}>The match could not be computed ({message}). Try again, or choose another partner.</ErrorWell>
}

// ---------------------------------------------------------------------------------------------------
// The result
// ---------------------------------------------------------------------------------------------------

interface Model {
  koota: KootaRow[]
  dosha: DoshaRow[]
  kuja: Record<Role, KujaHalf>
  chips: ConventionChip[]
}

/** What a reading failure names: the kūṭa or rule this version cannot show. */
function unreadableWhat(e: unknown): string {
  const m = e instanceof Error ? /unreadable (\w+) basis|no copy for ([\w-]+)|kūṭa (\w+)/.exec(e.message) : null
  const k = m?.[1] ?? m?.[3]
  const NAMES: Record<string, string> = { varna: 'Varṇa', vashya: 'Vaśya', tara: 'Tārā', yoni: 'Yoni', grahaMaitri: 'Grahamaitrī', gana: 'Gaṇa', bhakoot: 'Bhakūṭa', nadi: 'Nāḍī', kuja: 'Kuja doṣa' }
  if (k && NAMES[k]) return `the ${NAMES[k]} basis`
  return 'a rule this version does not know'
}

function Results({ f, stale, busy }: { f: Extract<Fetched, { kind: 'ok' }>; stale: boolean; busy: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  const charts: Record<Role, ChartResult> = f.role === 'bride' ? { bride: f.tabChart, groom: f.partner.chart } : { bride: f.partner.chart, groom: f.tabChart }
  const wm = atWorkingMoment(charts.bride, charts.groom)
  const model = useMemo((): Model | { error: string } => {
    try {
      const u = unknownOf(charts.bride, charts.groom)
      return {
        // Only what the engine says the day changes is tagged or marked (ruling W8; compatibility §5.2.1).
        koota: kootaRows(f.match, mode, display, u),
        dosha: doshaRows(f.match, f.calc, mode, display, u),
        kuja: {
          bride: kujaHalf(f.match.kuja.bride, charts.bride, f.calc, mode, numerals),
          groom: kujaHalf(f.match.kuja.groom, charts.groom, f.calc, mode, numerals),
        },
        chips: conventionChips(f.calc, mode, numerals),
      }
    } catch (e) {
      return { error: unreadableWhat(e) }
    }
  }, [f, mode, display, numerals, charts.bride, charts.groom])
  if ('error' in model)
    return <ErrorWell>This version cannot show part of the match ({model.error}), so none of it is shown. Each chart can still be read in its own tab.</ErrorWell>
  return (
    <div className={`cmp-results${stale ? ' stale' : ''}`} aria-busy={busy}>
      <div className="cmp-pair">
        {(['bride', 'groom'] as const).map((r) => (
          <PartnerCard key={r} role={r} chart={charts[r]} own={f.role === r} profile={f.match.profiles[r]} />
        ))}
      </div>
      <DayWarnings notes={warningNotes(f.match.warnings, numerals)} />
      <Conventions chips={model.chips} />
      <Ashtakoota rows={model.koota} match={f.match} wm={wm} />
      <Doshas rows={model.dosha} />
      <Kuja halves={model.kuja} charts={charts} />
    </div>
  )
}

function PartnerCard({ role, chart, own, profile }: { role: Role; chart: ChartResult; own: boolean; profile: MatchResult['profiles']['bride'] }): React.JSX.Element {
  const { display, mode } = useApp()
  const hid = useId()
  const nid = useId()
  const birth = birthLine(chart, display)
  const m = moonFacts(profile, mode, display, chart.input.timeKnown === false)
  const v = m.varies
  return (
    <section className="panel cmp-card" aria-labelledby={`${hid} ${nid}`}>
      <div className="cmp-head">
        <h2 id={hid} title={ROLE_WORDS[role].title}>
          {ROLE_WORDS[role].word}
        </h2>
        <span id={nid} className="cmp-name">
          {chart.input.name}
        </span>
        {own && <span className="tag">this chart</span>}
        <span className="h-note num" title={birth.zoneId ?? undefined}>
          {birth.text}
        </span>
      </div>
      <p className="factline">
        <span className="f">
          Moon{' '}
          <span className="sg">
            {v.sign ? (
              <Open on>
                <N n={m.sign} open /> <span className="num">{m.deg}</span>
              </Open>
            ) : (
              <>
                <N n={m.sign} />{' '}
                <Open on={v.deg}>
                  <span className="num">{m.deg}</span>
                </Open>
              </>
            )}
          </span>
        </span>
        <span className="f sg">
          {v.nakshatra ? (
            <Open on>
              <N n={m.nakshatra} open /> <span className="num">{m.pada}</span>
            </Open>
          ) : (
            <>
              <N n={m.nakshatra} />{' '}
              <Open on={v.pada}>
                <span className="num">{m.pada}</span>
              </Open>
            </>
          )}
        </span>
        <span className="f">
          <Txt>Navāṃśa</Txt>{' '}
          <span className="sg">
            <Open on={v.navamsa}>
              <N n={m.navamsa} open={v.navamsa} />
            </Open>
          </span>
        </span>
        <span className="f" title="Sign lord (rāśīśa) and navāṃśa lord (aṃśeśa), which the doṣa exceptions read">
          Lords{' '}
          <span className="sg">
            <Open on={v.signLord}>
              <N n={m.signLord} open={v.signLord} />
            </Open>
            ,{' '}
            <Open on={v.navamsaLord}>
              <N n={m.navamsaLord} open={v.navamsaLord} />
            </Open>
          </span>
        </span>
      </p>
      <DayWarnings notes={warningNotes(chart.warnings, display.format.numerals)} />
    </section>
  )
}

/** The conventions in force as disclosure chips (Strength's strip, S3 §3.5); one open at a time. */
function Conventions({ chips }: { chips: readonly ConventionChip[] }): React.JSX.Element {
  const [open, setOpen] = useState<string | null>(null)
  const detailId = useId()
  const cur = chips.find((c) => c.key === open) ?? null
  const plain = (parts: readonly Part[]): string => parts.map((p) => (typeof p === 'string' ? p : p.text)).join('')
  return (
    <div className="cmp-convs">
      <ul className="cmp-conv" aria-label="Conventions in force">
        {chips.map((c) => (
          <li key={c.key}>
            <button type="button" className="cv" aria-expanded={open === c.key} aria-controls={detailId} onClick={() => setOpen(open === c.key ? null : c.key)}>
              <span className="k">
                <Txt>{c.k}</Txt>
              </span>
              <b>
                <Parts parts={c.v} />
              </b>
              {c.sources.length > 0 && <Badge kind="disputed">Disputed</Badge>}
              <Chevron dir={open === c.key ? 'up' : 'down'} size={10} />
            </button>
          </li>
        ))}
      </ul>
      <div id={detailId} className="cmp-conv-detail" role="region" aria-label={cur ? `${cur.k}: ${plain(cur.v)}` : 'Convention details'} hidden={cur === null}>
        {cur && (
          <>
            <p>
              <Parts parts={cur.full} />
            </p>
            {cur.sources.length > 0 && (
              <>
                <p className="src-h">Sources disagree:</p>
                <ul>
                  {cur.sources.map((x) => (
                    <li key={x}>
                      <Txt>{x}</Txt>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Points({ p }: { p: { whole: string; half: boolean } }): React.JSX.Element {
  return (
    <span className="num">
      {p.whole}
      <span className="frac">{p.half ? '½' : ''}</span>
    </span>
  )
}

function Ashtakoota({ rows, match, wm }: { rows: readonly KootaRow[]; match: MatchResult; wm: boolean }): React.JSX.Element {
  const { display } = useApp()
  const numerals = display.format.numerals
  const hid = useId()
  const num = (x: number): string => toNumerals(String(x), numerals)
  const total = vary(match.totalVaries, wm)
  return (
    <section className="panel cmp-kt" aria-labelledby={hid}>
      <div className="cmp-head">
        <Title id={hid} dual={PANEL_NAMES.ashtakoota} />
        <span className="h-note">
          <Txt>Guṇas from each partner’s Moon; the eight kūṭas of Muhūrta Cintāmaṇi 6.21</Txt>
        </span>
      </div>
      <table className="ptable">
        <caption className="visually-hidden">Aṣṭakūṭa: guṇas by kūṭa</caption>
        <colgroup>
          <col className="c-k" />
          <col className="c-p" />
          <col className="c-p" />
          <col className="c-b" />
          <col className="c-g" />
          <col className="c-m" />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              <Txt>Kūṭa</Txt>
            </th>
            <th scope="col">Bride</th>
            <th scope="col">Groom</th>
            <th scope="col" title="a/b: counted from the bride’s to the groom’s, and back; for the lords, how the bride’s lord regards the groom’s, and back">
              Between
            </th>
            <th scope="col" className="r">
              <Txt>Guṇas</Txt>
            </th>
            <th scope="col" className="r">
              Max
            </th>
            <th scope="col">Rule · source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row" className="t1">
                <N n={r.label} />
              </th>
              {([r.bride, r.groom] as const).map((n, i) => {
                const on = i === 0 ? r.open.bride : r.open.groom
                return (
                  <td key={i}>
                    {n && (
                      <Open on={on}>
                        <N n={n} open={on} />
                      </Open>
                    )}
                  </td>
                )
              })}
              <td>
                <BetweenCell b={r.between} />
              </td>
              <td className="r g">
                <Varies v={r.varies}>
                  <Points p={r.points} />
                </Varies>
              </td>
              <td className="r t3 num">{r.max}</td>
              <td>
                <RuleCell {...r.rule} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td />
            <td />
            <td />
            <td className="r tot">
              <Varies v={total}>
                <Points p={pointsParts(match.total, numerals)} />
              </Varies>
            </td>
            <td className="r t3 num">{num(match.max)}</td>
            <td>
              {match.partial && <Badge kind="unverified">Partial</Badge>}
              <span className="cmp-th num">{thresholdText(match, numerals, wm)}</span>
            </td>
          </tr>
        </tfoot>
      </table>
      <p className="cmp-foot">
        {match.partial && (
          <Source text="Partial: the vaśya, yoni and gaṇa tables and the nāḍī and bhakūṭa exception lists are not yet verified against printed sources; the yoni grades other than the seven enemy pairs of Muhūrta Cintāmaṇi 6.26 come from software tables. " />
        )}
        <Source text="Threshold: the Pītāmbarā on Muhūrta Cintāmaṇi 6.38; Basistha Tiwari, Analysis of Marriage through Astrology, p. 147." />
      </p>
    </section>
  )
}

/**
 * A doṣa or exception state: the word is the signal, never the colour. "undetermined" (the engine's null: some moments
 * of the unknown birth day give one answer and others the other) and a state the day changes (`v`, the engine's
 * `varies`) are the shared varies mark, as on every surface (ruling W16; `Undetermined`, `Varies`).
 */
function StateWord({ s, v }: { s: DoshaState | ExceptionState; v: Vary }): React.JSX.Element {
  if (s === 'undetermined') return <Undetermined>undetermined</Undetermined>
  // A state the day changes (`v`) is its word in the mark, inside the word's box (`.st-on` is an inline flex box, which
  // a mark around it would not underline); the check icon greys with it (compare.css `.st-on:has(> .vy)`).
  const word = <Varies v={v}>{s}</Varies>
  if (s === 'present') return <b className="st-on">{word}</b>
  if (s === 'applies')
    return (
      <b className="st-on">
        <Icon name="check" size={12} />
        {word}
      </b>
    )
  return <span className="t3">{word}</span>
}

/** The Doṣa panel (S3 §3.7); exported for the unit test's static render of its rows. */
export function Doshas({ rows }: { rows: readonly DoshaRow[] }): React.JSX.Element {
  const hid = useId()
  const flag = unverified('matching.doshas.nadiExceptions', 'matching.doshas.bhakootExceptions', 'matching.doshas.ganaExceptions')
  return (
    <section className="panel cmp-ds" aria-labelledby={hid}>
      <div className="cmp-head">
        <Title id={hid} dual={PANEL_NAMES.dosha} />
        <span className="h-note">
          <Txt>{doshaNote(rows)}</Txt>
        </span>
        {flag && <Badge kind="unverified">Unverified</Badge>}
      </div>
      <table className="ptable">
        <caption className="visually-hidden">Doṣas and their exceptions</caption>
        <colgroup>
          <col className="c-d" />
          <col className="c-db" />
          <col className="c-s" />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              <Txt>Doṣa</Txt>
            </th>
            <th scope="col" title="The bride’s, then the groom’s">
              Basis
            </th>
            <th scope="col">State</th>
            <th scope="col">Rule · source</th>
          </tr>
        </thead>
        <tbody>
          {rows.flatMap((r) => [
            <tr key={r.ruleId} className="dosha">
              <th scope="row" className="t1">
                <N n={r.name} />
              </th>
              <td className="basis">
                <BasisCell b={r.basis} halves={r.halves} />
              </td>
              <td>
                <StateWord s={r.state} v={r.varies} />
              </td>
              <td>
                <RuleCell {...r.rule} />
              </td>
            </tr>,
            ...r.exceptions.map((e) => (
              <tr key={`${r.ruleId}-${e.ruleId}`} className="exc">
                <td colSpan={2}>
                  <Txt>{e.label}</Txt>
                </td>
                <td>
                  <StateWord s={e.state} v={e.varies} />
                </td>
                <td>
                  <RuleCell label={e.label} source={e.source} sourceFull={e.sourceFull} variant />
                </td>
              </tr>
            )),
            // The condition every listed exception shares (Bhakūṭa: the nāḍīs differ), under them: a rule, not an outcome.
            ...(r.note
              ? [
                  <tr key={`${r.ruleId}-note`} className="note">
                    <td colSpan={4}>
                      <Source text={r.note} />
                    </td>
                  </tr>,
                ]
              : []),
            ...(r.moreOff
              ? [
                  <tr key={`${r.ruleId}-off`} className="off">
                    <td colSpan={4}>{r.moreOff}</td>
                  </tr>,
                ]
              : []),
          ])}
        </tbody>
      </table>
    </section>
  )
}

function Kuja({ halves, charts }: { halves: Record<Role, KujaHalf>; charts: Record<Role, ChartResult> }): React.JSX.Element {
  const hid = useId()
  const h = halves.bride
  return (
    <section className="panel cmp-kj" aria-labelledby={hid}>
      <div className="cmp-head">
        <Title id={hid} dual={PANEL_NAMES.kuja} />
        <span className="h-note num">
          <Txt>{`Houses ${h.houses} from each reference, counted ${h.basis === 'chalit' ? 'in the bhāva calita' : 'in whole signs'}`}</Txt>
        </span>
        {unverified('matching.kuja.cancellations') && <Badge kind="unverified">Unverified</Badge>}
      </div>
      <div className="cmp-pair cmp-kpair">
        {(['bride', 'groom'] as const).map((r) => (
          <KujaHalfView key={r} role={r} half={halves[r]} chart={charts[r]} />
        ))}
      </div>
    </section>
  )
}

function KujaHalfView({ role, half, chart }: { role: Role; half: KujaHalf; chart: ChartResult }): React.JSX.Element {
  const hid = useId()
  return (
    <section className="cmp-kh" aria-labelledby={hid}>
      <h3 id={hid}>
        <span title={ROLE_WORDS[role].title}>{ROLE_WORDS[role].word}</span> <span className="cmp-name">{chart.input.name}</span>
      </h3>
      <table className="ptable">
        <caption className="visually-hidden">Kuja doṣa of {chart.input.name}</caption>
        <colgroup>
          <col className="c-f" />
          <col className="c-mi" />
          <col className="c-is" />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">From</th>
            <th scope="col">Mars in</th>
            <th scope="col">In the set</th>
            <th scope="col">Cancelled</th>
          </tr>
        </thead>
        <tbody>
          {half.rows.map((r) => (
            <tr key={r.ref}>
              <th scope="row" className="t1">
                <N n={r.from} />
              </th>
              {r.unavailable ? (
                <td colSpan={2} className="t2">
                  not assessed (birth time unknown)
                </td>
              ) : (
                <>
                  {/* the day's houses in words ("11th or 12th"): no moment of the day changes them, so never marked (W14) */}
                  <td className="num">{r.marsIn}</td>
                  <td>
                    <YesNo v={r.inSet} />
                  </td>
                </>
              )}
              <td>{r.cancelled === null ? <None title="Not in the set, so there is nothing to cancel" /> : <YesNo v={r.cancelled} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4>Cancellations checked</h4>
      <ul className="cmp-rules">
        {half.noneEnabled && <li className="t3">No cancellation is enabled in Settings.</li>}
        {half.lines.map((l) => (
          <li key={l.ruleId}>
            <span className="t1">
              <Txt>{l.label}</Txt>
            </span>
            {' — '}
            {l.outcome.kind === 'cancels' ? (
              <b className="st-on">
                cancels it from <Parts parts={l.outcome.refs} />
              </b>
            ) : (
              <span className="t3">
                {l.outcome.kind === 'nothing' ? <Txt>no Kuja doṣa to cancel</Txt> : l.outcome.kind === 'no' ? 'does not apply' : <Undetermined>undetermined</Undetermined>}
              </span>
            )}
            <span className="t3" title={l.sourceFull}>
              {' · variant (source: '}
              <Source text={l.source} />)
            </span>
          </li>
        ))}
        {half.moreOff && <li className="t3">{half.moreOff}</li>}
      </ul>
    </section>
  )
}

/** A Kuja In the set or Cancelled cell; "undetermined" and "cancellation undetermined" in the shared varies mark (W16). */
function YesNo({ v }: { v: KujaRefRow['inSet'] | NonNullable<KujaRefRow['cancelled']> }): React.JSX.Element {
  if (v === 'yes' || v === 'yes, whatever the house') return <b className="st-on">{v}</b>
  if (v === 'no') return <span className="t3">no</span>
  return <Undetermined>{v}</Undetermined>
}
