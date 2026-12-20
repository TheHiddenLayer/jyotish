/**
 * The Varga Strata card (INSTRUMENTS T1-04; docs/spec/redesign/IN-strata.md): the Vargas view's third layout. The
 * engine's Viṃśopaka contributions for one varga set (a Viṃśopaka scheme) as strata (strata/layout.ts) in the kit's
 * card and measured mount, the set control in the title row (a MORPH between sets), one Tab stop over the cells
 * (strata/keys.ts), and the links: a cell's graha is the tab's focus object and the app's hovered graha, shared with
 * the Viṃśopaka bala table below. The set (one per tab, the table's too) and the cell cursor are kept per tab
 * (kit/bus.ts, R-Q). A failed check withholds the drawing.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type SVGProps } from 'react'
import type { ChartResult, PlanetId, VargaKey, VimshopakaScheme } from '@shared/types'
import { angleFmt } from '../../components/planetFacts'
import { Segmented } from '../../components/ui'
import { useApp, useSelection } from '../../state'
import { instrumentView, setView, useInstrumentView, type InstrumentView } from '../kit/bus'
import { firstFailure } from '../kit/checks'
import { noonScan } from '../kit/format'
import { handleInstrumentKey } from '../kit/keys'
import { leftOutAt, leftOutText } from '../kit/leftOut'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { layerTween, lerp, type MotionLayer, type Tween } from '../kit/motion'
import { piecesD, type HitTarget, type Scene } from '../kit/scene'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount, type Size } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import { strataKeys, type Cell } from './keys'
import { setOptions } from './setControl'
import { drawingName, focusRing, frameWords, isScheme, layoutStrata, leftNoteRungs, leftWords, morphColumns, morphFrame, restFrame, RULE_SOURCE, rowName, spokenLines, STRATA_ID, strataData, strataState, type StrataData, type StrataState } from './layout'
import './inspector'

/**
 * The card's least width: the card the app gives at 1280 × 800, the inspector docked and the canvas's scroll bar taken
 * (body 897 px, S = 705, and its 16 px sides; IN-strata §1).
 */
export const STRATA_MIN_W = 929

/**
 * The cursor's cell from its stored key (`Ju:D9`): the graha's row and the varga's column, else the first of each. While
 * the drawing does not hold focus, the row is the focus graha's where it is a scored row (T1-04: graha row = focus
 * object), so the Tab stop is on it; the caller passes no focus graha while a cell holds focus, so the keys act from
 * the cell focus reached (IN-strata §7).
 */
function cellOf(d: StrataData, ref: string | undefined, focus: PlanetId | null): Cell {
  const [g, v] = (ref ?? '').split(':')
  const f = focus === null ? -1 : d.rows.findIndex((x) => x.graha === focus)
  return { r: f >= 0 ? f : Math.max(0, d.rows.findIndex((x) => x.graha === g)), c: Math.max(0, d.columns.findIndex((x) => x.varga === v)) }
}

const keyOf = (d: StrataData, at: Cell): string => `${d.rows[at.r]?.graha ?? ''}:${d.columns[at.c]?.varga ?? ''}`

export interface StrataProps {
  chart: ChartResult
  /** The chart tab (`tab-<n>`) the view is in, for the per-tab state; null outside a tab. */
  tabId: string | null
  /** Opens a varga enlarged (the Grid's dialog). */
  onOpen: (v: VargaKey) => void
  /**
   * The card body's width as the mount measures it, each time it changes: the view's note keys the dotted same-sign
   * outline where some set draws one at that width (IN-strata §4, The view's note).
   */
  onBodyWidth?: (w: number) => void
}

export function Strata({ chart, tabId, onOpen, onBodyWidth }: StrataProps): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, hover, select, setHover } = useSelection()
  const view = useInstrumentView(tabId, STRATA_ID)
  const stored: VimshopakaScheme = isScheme(view.mode) ? view.mode : 'shodasavarga'
  const write = useCallback(
    (patch: { mode?: string; reference?: string }) => {
      if (tabId !== null) setView(tabId, STRATA_ID, patch)
    },
    [tabId],
  )
  // The set a MORPH reached, committed as card state with its settle so that one render draws the set's cold scene and
  // empties the motion layer; that render's layout effect writes it to the tab's bus before the frame is painted
  // (IN-strata §6: a bus write from the frame renders apart from the settle). It stands for the bus record it was
  // reached over (`over`), so the bus's next record, this write's or anyone's, supersedes it.
  const [reached, setReached] = useState<{ set: VimshopakaScheme; over: InstrumentView } | null>(null)
  const pending = reached !== null && reached.over === view ? reached.set : null
  const scheme = pending ?? stored
  useLayoutEffect(() => {
    if (pending !== null) write({ mode: pending })
  }, [pending, write])
  // the set a MORPH is going to, from its start: the set control shows it checked, and a click on it again (or on any
  // other set, the one being left included) is a new choice (IN-strata §6); it stands for the bus record it started
  // over, so a set written by the table's control supersedes it
  const [toward, setToward] = useState<{ set: VimshopakaScheme; over: InstrumentView } | null>(null)
  const target = toward !== null && toward.over === view ? toward.set : null
  const d = useMemo(() => strataData(chart, scheme, display, mode), [chart, scheme, display, mode])
  const failed = firstFailure(d.checks)
  const focus = selection?.kind === 'graha' ? (selection.code as PlanetId) : null
  // a cell of the drawing holds focus: the cursor is that cell (focus wrote it to `reference`), whichever graha is
  // selected, so Space, Enter and the arrows act from the cell announced (S9 green-up review 2: with another graha
  // selected they acted from its row)
  const [focusIn, setFocusIn] = useState(false)
  const at = cellOf(d, view.reference, focusIn ? null : focus)
  const cursor = keyOf(d, at)
  const linked = hover?.kind === 'graha' ? (hover.code as PlanetId) : null
  // the hovered cell's column, washed while its graha is the hovered one
  const [hoverAt, setHoverAt] = useState<VargaKey | null>(null)
  const hoverCol = linked ? hoverAt : null
  const st: StrataState = useMemo(() => ({ focus, linked, hoverCol }), [focus, linked, hoverCol])
  // the state on screen, for a MORPH's last frame (drawn from the tween, after the render that set it)
  const stNow = useRef(st)
  useLayoutEffect(() => {
    stNow.current = st
  }, [st])
  // what the painted drawing left out for want of room, in words (SCOPE C21), for the data it was laid out from: a
  // drawing of other data (a set change, before its paint) lists none rather than another drawing's
  const [painted, setPainted] = useState<{ d: StrataData; left: readonly string[] }>({ d, left: [] })
  const left = painted.d === d && !failed ? painted.left : []
  const card = useRef<HTMLDivElement>(null)
  const motion = useRef<MotionLayer>(null)
  const box = useRef<Size | null>(null)
  // the MORPH under way and the set it goes to
  const morph = useRef<{ tween: Tween<number>; to: VimshopakaScheme } | null>(null)
  // A set written to the bus by anything but the MORPH (the table's control) cancels a MORPH under way. So does hiding
  // the card (its view or tab put in <Activity mode="hidden">, which runs these cleanups) or unmounting it; then nothing
  // else wrote the bus, and the set chosen is written at once, as under reduced motion (IN-strata §6).
  useLayoutEffect(
    () => () => {
      const m = morph.current
      if (m === null) return
      m.tween.cancel()
      morph.current = null
      setToward(null)
      const now = instrumentView(tabId, STRATA_ID).mode
      if ((isScheme(now) ? now : 'shodasavarga') === stored) write({ mode: m.to })
    },
    [stored, tabId, write],
  )
  // the display's angle format, so the scan holds the one format the app writes (IK.md §9)
  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script, mode), [chart, display, mode])

  const layout = useCallback((b: Size): Scene => layoutStrata(d, b, kitMeasure), [d])
  const state = useCallback((base: Scene): Scene => strataState(base, d, st, kitMeasure), [d, st])

  const graha = (h: HitTarget): PlanetId => h.data?.graha as PlanetId
  const choose = (p: PlanetId): void => {
    if (focus !== p) select({ kind: 'graha', code: p })
  }
  const focusCell = (key: string): void => {
    card.current?.querySelector<SVGElement>(`[data-hit="${key}"]`)?.focus()
  }
  // the cursor cell's focus ring on its pitch, its column 1 px in, its sides stopped short of the cell's same-sign ring
  // (IN-strata §7, `focusRing`): one path, which vargas.css strokes while a cell has keyboard focus (a focused cell is
  // the cursor)
  const ring = (scene: Scene): ReactNode => {
    const h = scene.hit.find((x) => x.key === cursor)
    const f = h ? focusRing(scene, h) : null
    return f && <path className="st-ring" d={piecesD(f.pieces, f.closed)} aria-hidden="true" />
  }
  // each cell's row name (score, grade and band) as its description, so ↑ ↓ over the grahas say each one's score
  const rowNames = useMemo(() => new Map(d.rows.map((r) => [r.graha, d.figs(rowName(d, r))])), [d])
  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    const p = graha(h)
    return {
      // (the cell's name is its target's title in the scene, strata/layout: IN-strata §4a, §7)
      tabIndex: h.key === cursor ? 0 : -1,
      'aria-description': rowNames.get(p),
      ...(p === linked ? { 'data-linked': '' } : {}),
      ...(p === focus ? { 'data-selected': '' } : {}),
      // the stored key, not the cursor drawn from it: the cursor stands on the focus graha's row while no cell holds
      // focus, and the key must name this cell once one does
      onClick: () => {
        if (h.key !== view.reference) write({ reference: h.key })
        choose(p)
      },
      // focus moves the cursor only: Tab through the drawing leaves the focus object as it is (the Matrix's cells too)
      onFocus: () => {
        setFocusIn(true)
        if (h.key !== view.reference) write({ reference: h.key })
      },
      onBlur: () => setFocusIn(false),
      onMouseEnter: () => {
        setHoverAt(h.data?.varga as VargaKey)
        setHover({ kind: 'graha', code: p })
      },
      onMouseLeave: () => {
        setHoverAt(null)
        setHover(null)
      },
    }
  }
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    const row = d.rows[at.r]
    const col = d.columns[at.c]
    if (!row || !col) return
    handleInstrumentKey(
      e,
      strataKeys({
        at,
        rows: d.rows.length,
        cols: d.columns.length,
        // the cursor's own moves select its row's graha (T1-04: the focus object follows the row)
        move: (to) => {
          focusCell(keyOf(d, to))
          const g = d.rows[to.r]?.graha
          if (g) choose(g)
        },
        open: () => {
          choose(row.graha)
          onOpen(col.varga)
        },
        select: () => choose(row.graha),
      }),
      display.ui.singleKeyShortcuts,
    )
  }

  // A set change: a MORPH from the set on screen to the new one over --dur-morph (IN-strata §6), committed as the per-tab
  // mode at its end; at once where nothing is drawn yet, where a check fails on either side, or under reduced motion
  // (the tween's 0 ms). A change during a MORPH cancels it: back to the set being left, the strata stand on it at
  // once; to a third set, a MORPH starts again from the set last committed.
  const changeScheme = (next: VimshopakaScheme): void => {
    if (next === (target ?? scheme)) return
    morph.current?.tween.cancel()
    morph.current = null
    setToward(null)
    if (next === scheme) return
    const layer = motion.current
    const b = box.current
    const to = strataData(chart, next, display, mode)
    if (!layer || !b || failed || firstFailure(to.checks)) {
      write({ mode: next })
      return
    }
    const from = strataState(layoutStrata(d, b, kitMeasure), d, st, kitMeasure)
    const cols = morphColumns(d.columns, to.columns)
    // under reduced motion (0 ms) the tween commits before it returns: no MORPH is then under way
    let done = false
    const tween = layerTween({
      verb: 'morph',
      from: 0,
      to: 1,
      interp: lerp,
      // at p = 1 the reached set's cold scene under the state on screen: the commit's picture (ruling C24)
      frame: (p) => (p >= 1 ? restFrame(strataState(layoutStrata(to, b, kitMeasure), to, stNow.current, kitMeasure)) : morphFrame(from, d, to, cols, p)),
      commit: () => {
        done = true
        morph.current = null
        setToward(null)
        setReached({ set: next, over: instrumentView(tabId, STRATA_ID) })
      },
      layer,
      ...(card.current ? { el: card.current } : {}),
    })
    if (!done) {
      morph.current = { tween, to: next }
      setToward({ set: next, over: view })
    }
  }

  // the rule line and the checks in the Numerals setting's digits, the varga keys as written (`StrataData.figs`); a
  // tag's words are held together by no-break spaces (strata/layout `tagWords`)
  const checks = d.checks.map((c) => ({ ...c, label: d.figs(c.label), text: d.figs(c.text), withheldText: d.figs(c.withheldText) }))
  const withheld = firstFailure(checks)
  // the frame: under an unknown time the area is the day's lowest points, not the score (IN-strata §4, §5)
  const frame = frameWords(d)
  // what the drawing left out for want of room, in words (the kit's `leftOutText`, SCOPE C21, C64); null for nothing
  const lost = leftOutText(left)
  // the body's width for the view's note, read from the mount's own box as the mount reads it (its observer fires in the
  // same frame, so the note and the drawing at a width change in one render; IN-strata §4)
  const mounted = !withheld
  useLayoutEffect(() => {
    const el = card.current?.querySelector<HTMLElement>('.inst-mount')
    if (!onBodyWidth || !el) return
    const ro = new ResizeObserver((entries) => {
      const w = entries[entries.length - 1]?.contentRect.width
      if (w !== undefined && w > 0) onBodyWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [onBodyWidth, mounted])
  return (
    <div ref={card} className="st-host">
      <InstrumentCard
        id={STRATA_ID}
        surface="vargas"
        title="Varga Strata"
        deva="वर्ग"
        note={lost === null ? d.figs(frame.caption) : <LeftNote caption={d.figs(frame.caption)} left={left} full={d.figs(lost)} figs={d.figs} />}
        controls={<Segmented<VimshopakaScheme> label="Varga set" small value={target ?? scheme} onChange={changeScheme} options={setOptions(d.figs)} />}
        spoken={spokenLines(d, left)}
        rule={{
          what: d.figs(frame.what),
          whatShort: d.figs(frame.whatShort),
          source: d.figs(RULE_SOURCE),
          tags: d.tags.map((t) => ({ text: d.figs(t.text), kind: t.kind, ...(t.title ? { title: d.figs(t.title) } : {}) })),
          checks,
        }}
        minW={STRATA_MIN_W}
      >
        {withheld ? (
          <Withheld check={withheld} companionWhere="below" />
        ) : (
          <MeasuredMount
            id={STRATA_ID}
            label={lost === null ? drawingName(d) : `${drawingName(d)}. ${d.figs(lost)}`}
            roleDescription="viṃśopaka strata"
            layout={layout}
            state={state}
            hitProps={hitProps}
            overlay={ring}
            onKeyDown={onKeyDown}
            motion={motion}
            noon={noon}
            onPaint={(_, scene) => {
              box.current = { w: scene.w, h: scene.h }
              const l = leftWords(scene)
              setPainted((v) => (v.d === d && v.left.length === l.length && v.left.every((x, i) => x === l[i]) ? v : { d, left: l }))
            }}
          />
        )}
      </InstrumentCard>
    </div>
  )
}

/**
 * The card's note where the drawing left something out for want of room (IN-strata §5; SCOPE C21; the caption alone
 * otherwise): the caption, then what was left out, as a fit ladder over the title row's free room (the note's own width
 * and the spacer's after it; IK.md §5) of strata/layout `leftNoteRungs`, read by the kit's `leftOutAt`, so its last rung
 * (`+12`, SCOPE C64) stands also where none fits and what was left out is never invisible. The full words (`full`) are
 * the note's title wherever a shorter form stands, and they stay in the drawing's name, the spoken list and Copy as text.
 * The two are drawn `LEFT_GAP` apart and read as two sentences: a visually hidden `. ` stands between them, so a screen
 * reader and a copy of the note never run the caption into the count (`area = points32 not drawn`; S9 wave 4 review 1).
 */
export function LeftNote({ caption, left, full, figs }: { caption: string; left: readonly string[]; full: string; figs: (s: string) => string }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  // a face that arrives re-renders the note, and the widths are measured again in the new generation
  useKitFonts()
  const [room, setRoom] = useState<{ w: number; size: number } | null>(null)
  useLayoutEffect(() => {
    const note = ref.current?.closest<HTMLElement>('.inst-note')
    const spacer = note?.nextElementSibling
    if (!note) return
    const read = (): void => {
      const w = note.getBoundingClientRect().width + (spacer?.classList.contains('inst-grow') ? spacer.getBoundingClientRect().width : 0)
      const size = parseFloat(getComputedStyle(note).fontSize) || 12
      setRoom((r) => (r !== null && r.w === w && r.size === size ? r : { w, size }))
    }
    const ro = new ResizeObserver(read)
    ro.observe(note)
    if (spacer) ro.observe(spacer)
    read()
    return () => ro.disconnect()
  }, [])
  const rungs = leftNoteRungs(caption, left, figs)
  const width = (k: string): number => {
    const r = rungs[Number(k)]!
    return kitMeasure(r.caption, room!.size, 400) + LEFT_GAP + kitMeasure(r.left, room!.size, 400)
  }
  // before the room is read, and where nothing fits, the last (the words in its title)
  const r = rungs[room === null ? rungs.length - 1 : leftOutAt(rungs.map((_, k) => String(k)), room.w, width)]!
  return (
    <span ref={ref} title={r.left === full ? undefined : `${r.caption === caption ? '' : `${caption}. `}${full}`}>
      {r.caption}
      <span className="visually-hidden">. </span>
      {r.said === undefined ? (
        <span className="st-leftout">{r.left}</span>
      ) : (
        <span className="st-leftout">
          <span aria-hidden="true">{r.left}</span>
          <span className="visually-hidden">{r.said}</span>
        </span>
      )}
    </span>
  )
}

/** The gap between the caption and the list of what was left out (vargas.css `.st-leftout`). */
const LEFT_GAP = 12
