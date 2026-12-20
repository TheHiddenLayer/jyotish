/**
 * A measured mount (INSTRUMENTS-PORT §4.1, §4.2; docs/spec/redesign/IK.md §4): reads its box (ResizeObserver, or the
 * fixed `width` and `height` it is given), lays the instrument out at that size and draws the Scene as SVG at exactly
 * that size (never CSS-scaled).
 *
 * The layout is in two steps: the base (`layout`, the scene at rest, memoised here on the layout function, the box and
 * the kit's fonts generation; the instrument memoises the function on its data, theme and settings) and the state
 * (`state`, the scene at the instrument's state laid over the base with `SceneBuilder.over`, memoised on the base and
 * the state function). The static layer, the texts and the hit targets are memoised children, so a change of state
 * writes the dynamic layer and what the state adds, and nothing else.
 *
 * Each scene is timed from its layout's start to its commit with the frame's style and layout done (`frameMs`); the
 * first is the mount's first paint instead (`firstPaintMs`: a message posted from the animation frame after its commit,
 * delivered once that frame has painted), timed from the mount's first render, or, when an `<Activity>` shows the
 * mount again, from the attach of its effects, and registered as the one or the other (`firstPaintFrom`). The audits (the Scene's, kit/audit.ts, and the page's, ./domAudit.ts, on the
 * drawing and the card it is in) never run inside a frame: once a scene has stood for AUDIT_QUIET_MS with no newer one
 * and motion is at rest, they run in an idle callback; until then, and while a motion frame or shift is on screen, the
 * registry entry is `pending`.
 *
 * Motion (kit/motion.ts) draws its in-between frames imperatively through the `motion` handle (kit/motion.ts
 * `MotionLayer`): into the `motion` layer, with the layers a frame stands in for hidden, and SHIFT's transform on the
 * shift group. `settle` commits the target and re-renders the mount in the same batch; that commit's layout effect puts
 * every layer back, so the DOM at rest is always the React render of the committed state (T-MOTION).
 */
import {
  createContext,
  createElement,
  Fragment,
  memo,
  useContext,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEventHandler,
  type ReactNode,
  type Ref,
  type SVGProps,
} from 'react'
import { auditScene, markPending, recordFirstPaint, recordFrame, registerInstrument, unregisterInstrument } from '../kit/audit'
import type { NoonScan } from '../kit/format'
import { useKitFonts } from '../kit/measure'
import { PAGE_CLOCK, type MotionLayer, type MotionMark, type MotionText, type ReplacedLayer, type Shift } from '../kit/motion'
import { hitRows, num, piecesD, sectorD, type HitTarget, type Mark, type Scene, type SceneText } from '../kit/scene'
import { domAudit } from './domAudit'

export interface Size {
  w: number
  h: number
}

/** A scene stands this long with no newer one before its audits run (a scrub is audited once, after it stops). */
export const AUDIT_QUIET_MS = 150
/** The idle callback's deadline: the audits run within this even on a page that is never idle. */
export const AUDIT_IDLE_TIMEOUT_MS = 500

/** The id of the spoken list of the card a mount is in (InstrumentCard provides it; the drawing's `aria-details`). */
export const SpokenListId = createContext<string | undefined>(undefined)

/**
 * The id of the card's spoken list, for a drawing the kit's mount does not draw (a host's own `<svg>`): its
 * `aria-details`, the drawing's long text alternative, which stays a list a screen reader reaches line by line. Never
 * its `aria-describedby`: the browser flattens a description and stops it after about a hundred nodes, so a list of
 * more than a few lines is cut short (IK.md §11); undefined outside a card.
 */
export function useSpokenListId(): string | undefined {
  return useContext(SpokenListId)
}

/** An element as the scene writes it: its tag and attributes (shared by the React render and the motion layer). */
interface El {
  tag: string
  attrs: Record<string, string>
  title?: string
}

function dataAttrs(d: Readonly<Record<string, string | number>> | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (d) for (const [k, v] of Object.entries(d)) out[`data-${k}`] = String(v)
  return out
}

/** The element of a mark (frame-named marks carry `data-frame`, so a page check knows which inverse reads them). */
export function markEl(m: Mark): El {
  const base: Record<string, string> = { class: m.cls, ...dataAttrs(m.data), ...(m.frame ? { 'data-frame': m.frame.name } : {}) }
  const el = (tag: string, attrs: Record<string, string>): El => (m.title === undefined ? { tag, attrs: { ...base, ...attrs } } : { tag, attrs: { ...base, ...attrs }, title: m.title })
  switch (m.t) {
    case 'line':
      return el('line', { x1: num(m.p0[0]), y1: num(m.p0[1]), x2: num(m.p1[0]), y2: num(m.p1[1]) })
    case 'path':
      return el('path', { d: piecesD(m.pieces, m.closed) })
    case 'sector':
      return el('path', { d: sectorD(m.cx, m.cy, m.r0, m.r1, m.a0, m.a1) })
    case 'circle':
      return el('circle', { cx: num(m.cx), cy: num(m.cy), r: num(m.r) })
    case 'rect':
      return el('rect', { x: num(m.x), y: num(m.y), width: num(m.w), height: num(m.h) })
    case 'pin':
      return el('path', { d: m.d })
  }
}

/** React's names for the attributes the scene writes. */
function reactProps(attrs: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(attrs)) out[k === 'class' ? 'className' : k] = v
  return out
}

function MarkNode({ m }: { m: Mark }): React.JSX.Element {
  const e = markEl(m)
  return createElement(e.tag, reactProps(e.attrs), e.title === undefined ? null : <title>{e.title}</title>)
}

/**
 * The React keys of a layer's marks (IK.md §4): what each mark is, never its place. A mark's kind, class, data and frame
 * value name it, and a name met again is keyed by its occurrence (`2 rect …`; a first key starts with the kind, a
 * letter, so no two collide). A mark entering or leaving the layer (a period scrolled into view, a `]` press) leaves
 * every other mark's node unwritten; keyed by index, each later node took its neighbour's class, data and title.
 */
export function markKeys(marks: readonly Mark[]): string[] {
  const seen = new Map<string, number>()
  return marks.map((m) => {
    let k = `${m.t} ${m.cls}`
    if (m.data) for (const [name, v] of Object.entries(m.data)) k += ` ${name}=${v}`
    if (m.frame) k += ` @${m.frame.name}${'v' in m.frame ? `=${m.frame.v}` : ''}`
    const n = (seen.get(k) ?? 0) + 1
    seen.set(k, n)
    return n === 1 ? k : `${n} ${k}`
  })
}

function Layer({ name, marks }: { name: string; marks: readonly Mark[] }): React.JSX.Element {
  const keys = markKeys(marks)
  return (
    <g data-layer={name}>
      {marks.map((m, i) => (
        <MarkNode key={keys[i]} m={m} />
      ))}
    </g>
  )
}

/** The static layer: re-rendered only when the base gives it a new array. */
const StaticLayer = memo(Layer)

/** A text as drawn: font longhands inline (so the rendered advance is the one measured), its advance in `data-w`. */
export function TextNode({ t }: { t: SceneText }): React.JSX.Element {
  return (
    <text
      x={num(t.x)}
      y={num(t.y)}
      className={t.cls}
      textAnchor={t.anchor}
      style={{ fontSize: `${t.size}px`, fontWeight: t.weight }}
      data-w={num(t.w)}
      lang={t.lang}
      {...dataAttrs(t.data)}
    >
      {t.text}
      {t.title !== undefined && <title>{t.title}</title>}
    </text>
  )
}

/** A text re-rendered only when it is a new object (a base's texts are kept as they are under a change of state). */
const SceneTextNode = memo(TextNode)

export interface SceneSvgProps {
  scene: Scene
  label: string
  /** What the drawing is, for a screen reader (`aria-roledescription`, e.g. `viṃśopaka strata`). */
  roleDescription?: string
  /** The accessible description's element: a short description, never the spoken list (IK.md §11). */
  describedBy?: string
  /** The element of the drawing's long text alternative (`aria-details`): the card's spoken list. */
  details?: string
  /** Props of each hit target (the instrument's roving focus, clicks, labels). */
  hitProps?: (h: HitTarget) => SVGProps<SVGRectElement>
  /** The drawing is a grid (IK.md §4): `role="grid"`, its hit targets grouped into rows by their `row`, each a `gridcell`. */
  grid?: boolean
  /** Drawn over everything (a focus ring the instrument places). */
  overlay?: ReactNode
  svgRef?: Ref<SVGSVGElement>
  shiftRef?: Ref<SVGGElement>
  motionRef?: Ref<SVGGElement>
  onKeyDown?: KeyboardEventHandler<SVGSVGElement>
}

/**
 * The Scene as SVG: the shift group (static, dynamic, the motion layer, empty at rest, and texts), hit targets, then the
 * overlay. The shift group is hidden from assistive technology: the drawing is named, has the spoken list as its
 * details, and is reached through its hit targets, so its marks and texts are not read a second time, in scene order
 * (IK.md §11). A
 * grid drawing's targets are its cells, grouped into its rows (IK.md §4).
 */
export function SceneSvg({ scene, label, roleDescription, describedBy, details, hitProps, grid = false, overlay, svgRef, shiftRef, motionRef, onKeyDown }: SceneSvgProps): React.JSX.Element {
  const target = (h: HitTarget): React.JSX.Element => {
    // the host's children (a `<title>` it passes itself) are kept where the scene gives the target no title; a target
    // titled both ways is a host's error, never resolved by dropping one (IK.md §4; review 1 of wave 4: the kit's child
    // replaced the host's, and every kāraka change mark and strata cell lost its tooltip)
    const { children: own, ...props } = hitProps?.(h) ?? {}
    if (h.title !== undefined && own !== undefined && own !== null && own !== false) throw new Error(`SceneSvg: hit target ${h.key} is titled twice (titleHit and its hitProps' children)`)
    return (
      <Fragment key={h.key}>
        <rect
          className={h.outline === undefined ? 'inst-hit' : 'inst-hit inst-hit-o'}
          data-hit={h.key}
          x={num(h.box.x0)}
          y={num(h.box.y0)}
          width={num(h.box.x1 - h.box.x0)}
          height={num(h.box.y1 - h.box.y0)}
          aria-label={h.label}
          // a title that repeats the label is not its description a second time (IK.md §4): the host's own description wins
          {...(h.title === h.label ? { 'aria-description': '' } : {})}
          {...dataAttrs(h.data)}
          {...props}
          {...(grid && h.row !== undefined ? { role: 'gridcell' } : {})}
        >
          {h.title !== undefined ? <title>{h.title}</title> : own}
        </rect>
        {h.outline !== undefined && <path className="inst-hit-ring" d={h.outline} aria-hidden="true" />}
      </Fragment>
    )
  }
  const cells = grid ? hitRows(scene.hit) : null
  return (
    <svg
      ref={svgRef}
      className="inst-svg"
      width={num(scene.w)}
      height={num(scene.h)}
      viewBox={`0 0 ${num(scene.w)} ${num(scene.h)}`}
      role={grid ? 'grid' : 'group'}
      aria-label={label}
      aria-roledescription={roleDescription}
      aria-describedby={describedBy}
      aria-details={details}
      onKeyDown={onKeyDown}
    >
      <g data-layer="shift" ref={shiftRef} aria-hidden="true">
        <StaticLayer name="static" marks={scene.static} />
        <Layer name="dynamic" marks={scene.dynamic} />
        <g data-layer="motion" ref={motionRef} />
        <g data-layer="text">
          {scene.text.map((t) => (
            <SceneTextNode key={t.id} t={t} />
          ))}
        </g>
      </g>
      <g data-layer="hit">
        {cells
          ? [
              ...cells.rows.map(([row, hs]) => (
                <g key={`row ${row}`} role="row" data-row={row}>
                  {hs.map(target)}
                </g>
              )),
              ...cells.loose.map(target),
            ]
          : scene.hit.map(target)}
      </g>
      {overlay}
    </svg>
  )
}

const SVG_NS = 'http://www.w3.org/2000/svg'

/** A mark of a motion frame as a node, with its `<title>` as the React render writes it, and its opacity where a MORPH fades it. */
function markNode(m: MotionMark): Element {
  const e = markEl(m)
  const node = document.createElementNS(SVG_NS, e.tag)
  for (const [k, v] of Object.entries(e.attrs)) node.setAttribute(k, v)
  if (m.opacity !== undefined) node.setAttribute('opacity', num(m.opacity))
  if (e.title !== undefined) {
    const title = document.createElementNS(SVG_NS, 'title')
    title.textContent = e.title
    node.appendChild(title)
  }
  return node
}

/** The instrument card a drawing is in (`[data-inst]`), or null for a mount outside a card. */
function cardOf(el: Element): Element | null {
  let e = el.parentElement
  while (e && e.getAttribute('data-inst') === null) e = e.parentElement
  return e
}

/** A text of a motion frame as a node: the longhands TextNode writes, and its opacity where a cross-fade gives one. */
function textNode(t: MotionText): Element {
  const node = document.createElementNS(SVG_NS, 'text')
  node.setAttribute('x', num(t.x))
  node.setAttribute('y', num(t.y))
  node.setAttribute('class', t.cls)
  node.setAttribute('text-anchor', t.anchor)
  node.setAttribute('style', `font-size:${t.size}px;font-weight:${t.weight}`)
  if (t.lang !== undefined) node.setAttribute('lang', t.lang)
  if (t.opacity !== undefined) node.setAttribute('opacity', num(t.opacity))
  node.textContent = t.text
  return node
}

/** SHIFT's transform as an attribute. */
function transformOf(t: Shift): string {
  return 'dx' in t ? `translate(${num(t.dx)} ${num(t.dy)})` : `rotate(${num(t.deg)} ${num(t.cx)} ${num(t.cy)})`
}

const REPLACEABLE: readonly ReplacedLayer[] = ['static', 'dynamic', 'text']

export interface MeasuredMountProps {
  /** The registry key (`window.__verify.instruments[id]`). */
  id: string
  /** The drawing's accessible name. */
  label: string
  /** What the drawing is, for a screen reader (`aria-roledescription`). */
  roleDescription?: string
  /** A short accessible description's element (none by default); the card's spoken list is the drawing's details (IK.md §11). */
  describedBy?: string
  /** A fixed size (no observer): a probe at a known width, the kit's own tests. */
  width?: number
  height?: number
  /** The scene at rest at a size and fonts generation (memoise the function on the data, the theme and the settings). */
  layout: (box: Size, fonts: number) => Scene
  /** The scene at the instrument's state over its base (`SceneBuilder.over`); memoise the function on the state. */
  state?: (base: Scene) => Scene
  hitProps?: (h: HitTarget) => SVGProps<SVGRectElement>
  /** The drawing is a grid of its hit targets' rows (IK.md §4; `SceneSvg`'s `grid`). */
  grid?: boolean
  overlay?: (scene: Scene) => ReactNode
  onKeyDown?: KeyboardEventHandler<SVGSVGElement>
  motion?: Ref<MotionLayer>
  /** Called with the audits, with the drawn `<svg>` (an instrument's own page checks). */
  onPaint?: (svg: SVGSVGElement, scene: Scene) => void
  /** Under an unknown birth time, the kit's noon scan (kit/format.ts `noonScan`), registered for the e2e (IK.md §7). */
  noon?: NoonScan | null
}

/** The box of an element as the observer reports it (fractional CSS px), while `on`. */
function useObservedBox(on: boolean): [Ref<HTMLDivElement>, Size | null] {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<Size | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!on || !el) return
    const ro = new ResizeObserver((entries) => {
      const r = entries[entries.length - 1]?.contentRect
      if (!r) return
      setBox((b) => (b && b.w === r.width && b.h === r.height ? b : { w: r.width, h: r.height }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [on])
  return [ref, box]
}

/** A laid-out scene with the clock's time at the start of its layout (measurement only: never part of the drawing). */
interface Stamped {
  scene: Scene
  at: number
}

interface MountState {
  lastBase: Stamped | null
  painted: boolean
  /** The page-clock time the next first paint is timed from: the mount's first render, or the attach that showed it again. */
  since: number
  /** The page-clock time the mount's effects were torn down, until they attach again. */
  tornAt: number | null
  /** The first paint since `since` is recorded. */
  recorded: boolean
  /** What the next first paint is: the mount's, or the drawing's shown again by an `<Activity>` (timed from the attach). */
  from: 'mount' | 'show'
  /** A motion frame or shift is on screen (the audits wait for rest). */
  moving: boolean
  /** A tween's settle is waiting for its commit. */
  settling: boolean
  /** Texts a motion frame hides. */
  hidden: Element[]
  quiet: ReturnType<typeof setTimeout> | null
  idle: number | null
  paint: number | null
  /** The port the first paint's message arrives on, until it does. */
  hop: MessagePort | null
}

/** Lays out under the page clock, keeping the time it started. */
function stamped(lay: () => Scene): Stamped {
  const at = PAGE_CLOCK.now()
  return { scene: lay(), at }
}

export function MeasuredMount(p: MeasuredMountProps): React.JSX.Element {
  const fixed = p.width !== undefined && p.height !== undefined
  const [ref, observed] = useObservedBox(!fixed)
  const fonts = useKitFonts()
  const spokenId = useSpokenListId()
  // The mount's first render: its first paint is timed from here (until a teardown, below).
  const [t0] = useState(() => PAGE_CLOCK.now())
  const { layout, state, id, onPaint, noon = null } = p
  const bw = fixed ? p.width : observed?.w
  const bh = fixed ? p.height : observed?.h
  const base = useMemo(() => (bw !== undefined && bh !== undefined && bw > 0 && bh > 0 ? stamped(() => layout({ w: bw, h: bh }, fonts)) : null), [layout, bw, bh, fonts])
  const current = useMemo(() => (base && state ? { ...stamped(() => state(base.scene)), base } : base ? { ...base, base } : null), [base, state])
  const scene = current?.scene ?? null
  const svg = useRef<SVGSVGElement>(null)
  const shiftG = useRef<SVGGElement>(null)
  const motionG = useRef<SVGGElement>(null)
  // The committed scene, for the motion handle (a ref: never read during render).
  const live = useRef<Scene | null>(null)
  // The mount's own state between commits: the base last committed, whether the first paint is scheduled and from when
  // it is timed, motion's state, and the timers it holds (one object, so a cleanup reads the one the effect saw).
  const m = useRef<MountState>({ lastBase: null, painted: false, since: t0, tornAt: null, recorded: false, from: 'mount', moving: false, settling: false, hidden: [], quiet: null, idle: null, paint: null, hop: null })
  const [settleTick, resettle] = useReducer((n: number) => n + 1, 0)

  useLayoutEffect(() => {
    live.current = scene
  })

  // The effects attach (before the commit's below, which schedules the first paint). React tears a mount's effects
  // down and attaches them again while keeping its state: an <Activity> hidden and shown again (a view switched away
  // and back), and StrictMode's rehearsal at mount. After a teardown that followed a recorded first paint, the next
  // first paint is timed from this attach (the first render is long past); after one before it (the rehearsal), the
  // time torn down is left out, so the first paint still counts from the first render.
  useLayoutEffect(() => {
    const st = m.current
    if (st.tornAt !== null) {
      const now = PAGE_CLOCK.now()
      st.since = st.recorded ? now : st.since + (now - st.tornAt)
      if (st.recorded) st.from = 'show'
      st.tornAt = null
      st.recorded = false
    }
    return () => {
      st.tornAt = PAGE_CLOCK.now()
    }
  }, [id])

  // Audits of the drawing at rest: while motion is on screen they wait, and the tween's settle schedules them again.
  const runAudits = useEffectEvent((): void => {
    m.current.idle = null
    const el = svg.current
    if (!el || !scene || m.current.moving) return
    registerInstrument(id, auditScene(scene), { nodes: el.querySelectorAll('*').length + 1, problems: domAudit(el, cardOf(el)), frames: scene.frames, noon })
    onPaint?.(el, scene)
  })
  const scheduleAudits = useEffectEvent((): void => {
    const t = m.current
    if (t.quiet !== null) clearTimeout(t.quiet)
    if (t.idle !== null) cancelIdleCallback(t.idle)
    t.idle = null
    t.quiet = setTimeout(() => {
      t.quiet = null
      t.idle = requestIdleCallback(() => runAudits(), { timeout: AUDIT_IDLE_TIMEOUT_MS })
    }, AUDIT_QUIET_MS)
  })

  // Each scene's commit: its time (script and layout, the layout read here as the paint would), then its audits later.
  useLayoutEffect(() => {
    const el = svg.current
    if (!current || !el) return
    el.getBoundingClientRect()
    const end = PAGE_CLOCK.now()
    const st = m.current
    const start = st.lastBase === current.base ? current.at : current.base.at
    st.lastBase = current.base
    markPending(id)
    if (!st.painted) {
      st.painted = true
      st.paint = requestAnimationFrame(() => {
        st.paint = null
        // an animation frame runs before its paint: a message posted from it is delivered after the paint
        const ch = new MessageChannel()
        st.hop = ch.port1
        ch.port1.onmessage = () => {
          ch.port1.close()
          st.hop = null
          recordFirstPaint(id, PAGE_CLOCK.now() - st.since, st.from)
          st.recorded = true
        }
        ch.port2.postMessage(null)
      })
    } else recordFrame(id, end - start)
    scheduleAudits()
  }, [current, id])

  // A tween's settle: the commit that drew its target (or nothing new) puts every layer back in the same frame.
  const clearMotion = useEffectEvent((): void => {
    const root = shiftG.current
    motionG.current?.replaceChildren()
    if (root) {
      root.removeAttribute('transform')
      for (const name of REPLACEABLE) root.querySelector(`[data-layer="${name}"]`)?.removeAttribute('visibility')
    }
    for (const t of m.current.hidden) t.removeAttribute('visibility')
    m.current.hidden = []
    m.current.moving = false
  })
  useLayoutEffect(() => {
    if (!m.current.settling) return
    m.current.settling = false
    clearMotion()
    scheduleAudits()
  }, [settleTick])

  useImperativeHandle(
    p.motion,
    (): MotionLayer => ({
      draw(frame) {
        const root = shiftG.current
        const g = motionG.current
        const s = live.current
        if (!root || !g || !s) return
        m.current.moving = true
        // what is on screen is not the drawing the last audits read: pending until the settle's audits run
        markPending(id)
        const replaces = frame.replaces ?? ['dynamic']
        for (const name of REPLACEABLE) {
          const layer = root.querySelector(`[data-layer="${name}"]`)
          if (replaces.includes(name)) layer?.setAttribute('visibility', 'hidden')
          else layer?.removeAttribute('visibility')
        }
        const textLayer = root.querySelector('[data-layer="text"]')
        const hide = (frame.hideTexts ?? []).flatMap((tid) => {
          const i = s.text.findIndex((t) => t.id === tid)
          const node = i >= 0 ? textLayer?.children[i] : undefined
          return node ? [node] : []
        })
        for (const t of m.current.hidden) if (!hide.includes(t)) t.removeAttribute('visibility')
        for (const t of hide) t.setAttribute('visibility', 'hidden')
        m.current.hidden = hide
        g.replaceChildren(...(frame.marks ?? []).map(markNode), ...(frame.texts ?? []).map(textNode))
        root.getBoundingClientRect()
      },
      shift(t) {
        const root = shiftG.current
        if (!root) return
        if (t === null) root.removeAttribute('transform')
        else {
          m.current.moving = true
          markPending(id)
          root.setAttribute('transform', transformOf(t))
        }
        root.getBoundingClientRect()
      },
      settle(commit) {
        m.current.settling = true
        commit()
        resettle()
      },
      frame(ms) {
        recordFrame(id, ms)
      },
    }),
    [id],
  )

  // Unmount (or a new id): the timers stop and the entry goes; a remount of the same mount (StrictMode) starts afresh.
  useEffect(() => {
    const st = m.current
    return () => {
      if (st.quiet !== null) clearTimeout(st.quiet)
      if (st.idle !== null) cancelIdleCallback(st.idle)
      if (st.paint !== null) cancelAnimationFrame(st.paint)
      st.hop?.close()
      Object.assign(st, { quiet: null, idle: null, paint: null, hop: null, painted: false, lastBase: null })
      unregisterInstrument(id)
    }
  }, [id])
  return (
    <div ref={ref} className="inst-mount">
      {scene && (
        <SceneSvg
          scene={scene}
          label={p.label}
          roleDescription={p.roleDescription}
          describedBy={p.describedBy}
          details={spokenId}
          hitProps={p.hitProps}
          grid={p.grid}
          overlay={p.overlay?.(scene)}
          svgRef={svg}
          shiftRef={shiftG}
          motionRef={motionG}
          onKeyDown={p.onKeyDown}
        />
      )}
    </div>
  )
}
