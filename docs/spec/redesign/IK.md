# IK: the instrument kit

Status: written by Wave 2A package IK (phase 2A-0, `docs/plan/INSTRUMENTS-PORT.md` §4) before the code it describes.
This file is the display-spec delta of the kit, additions A1–A8 of `docs/plan/INSTRUMENTS.md` §1.13 as built, for
INT to fold into `docs/plan/DESIGN.md` and `docs/spec/display.md` (2B). Where it differs from `display.md`, this file
wins for instrument surfaces. The prototypes under `docs/plan/design/prototype/instruments/` are design references
only; their recorded defects (INSTRUMENTS-PORT §9.2) are not carried over, and §15 below lists the ones the kit's
tests hold.

| What | File |
|---|---|
| F2 `sunTheta`, F3 `countTheta` (beside F1 `wheelTheta`) | `src/renderer/src/model/wheel.ts` |
| Frames F1–F6, the radial time frame, arcs (`circleArc`), captions, direction (I2) | `src/renderer/src/instruments/kit/frames.ts` |
| Engine series (cubic Hermite, unwrap, guards, window keys) | `instruments/kit/series.ts` |
| Scene model and builder | `instruments/kit/scene.ts` |
| Text widths (digit-normalised, fractional, font generations) | `instruments/kit/measure.ts` |
| Zodiac bezel, ring labels, leaders | `instruments/kit/ring.ts` |
| Lanes (DESIGN §4.7 with A1) | `instruments/kit/lanes.ts` |
| In-sign ruler (F6) | `instruments/kit/ruler.ts` |
| 1-D label packer | `instruments/kit/pack1d.ts` |
| `__verify.instruments` registry and scene audits (A7) | `instruments/kit/audit.ts` |
| Page checks on the drawn SVG (A7): the part of `kit/audit.ts`'s §4.1 duty that needs the DOM library | `instruments/ui/domAudit.ts` |
| Named checks (INSTRUMENTS §1.9) | `instruments/kit/checks.ts` |
| Motion verbs and the motion layer's contract (A2) | `instruments/kit/motion.ts` |
| Per-tab bus (A6, R-Q) | `instruments/kit/bus.ts` |
| Request cache, coalescing, idle prefetcher, the per-tab driver (R-R) | `instruments/kit/cache.ts` |
| Element keys (one Tab stop, roving focus, D29) | `instruments/kit/keys.ts` |
| Inspector sections registry | `instruments/kit/inspector.ts` |
| Angle, date and unknown-time formatting (R-K) | `instruments/kit/format.ts` |
| Card chrome, collapse (I1) | `instruments/ui/InstrumentCard.tsx` |
| Measured mount and the Scene's SVG | `instruments/ui/MeasuredMount.tsx` |
| Rule line, Withheld, PendingSeries, InstantChip, Copy as text | `instruments/ui/{RuleLine,Withheld,PendingSeries,InstantChip,CopyAsText}.tsx` |
| Header chip and status text | `instruments/ui/{InstrumentHeaderChips,InstrumentStatus}.tsx` |
| Kit classes (`.inst-*`) | `src/renderer/src/styles/instruments.css` |
| A2–A5 tokens | `styles/tokens.css`, `model/tokens.ts` |
| Unit tests, the kit demo mount (T-AUDIT) | `test/ui/instruments/kit/*.test.ts` (`demo.test.ts`; `mount.test.ts` mounts with React's client renderer on `fixtures/fakeDom.ts`, a small document of the test's own; `e2eHelpers.test.ts` drives the e2e helpers through a fake `ctx`, §16), `test/ui/tokens.test.ts`, `test/ui/css-scope.test.ts` |
| e2e helpers and loader | `test/e2e/lib/instruments.mjs`, `test/e2e/e2e.mjs` |

## 1. No astrology in the kit (D24)

The kit maps engine numbers to space (F1–F6), formats them, sorts and groups engine records, takes the min, max or sum
of engine numbers for display, and interpolates engine samples with cubic Hermite only where the engine gives value
and derivative per sample and declares `maxErrorDeg ≤ 0.01`. It computes no lord, count, aspect, dignity, kāraka,
yoga clause, tithi or karaṇa name, station, crossing or combustion state, and never extrapolates a longitude from a
speed. A count the F3 frame places is the engine's count; `countTheta` only places it.

## 2. Frames (INSTRUMENTS §1.2)

- **F1 Sky**: `wheelTheta(λ, orientation, direction, λ_As)` (unchanged). Caption `Sky · Meṣa top` (`aries-top`) or
  `Sky · Lagna east` (`lagna-left`).
- **F2 Sun-locked**: `sunTheta(e, direction)` = −90° − e anticlockwise, −90° + e clockwise, with e = the engine's
  elongation in [−180°, 180°). The Sun stands at the top. Caption `Sun at top`.
- **F3 Count-from**: `countTheta(k, direction)` = −90° − 30°·(k − 1) anticlockwise, −90° + 30°·(k − 1) clockwise;
  k = 1 is the reference, at the top. Captions `from Lagna`, `from Candra`.
- **Direction (I2)**: `resolveDirection(style, setting)`: an explicit `clockwise` or `anticlockwise` wins; `auto`
  (IC adds it to `display.wheel.direction`, IC.md §15.2) follows the chart style: South Indian clockwise, North and
  East Indian anticlockwise. F1, F2 and F3 all take the resolved direction.
- **F4 Time**: `timeX(f, t) = x₀ + W·(t − t₀)/(t₁ − t₀)`, t in JD UT; `timeXInv` is its exact inverse. Time-mapped
  geometry is written at full precision, 10 decimals (`rFull`): at a 120-year span over 1100 px a pixel is 39.85
  days, so the 8 decimals INSTRUMENTS-PORT §4.1 and §4.2 name would leave up to 17 ms; with 10, `timeXInv(rFull(timeX(t)))`
  is within 1 ms of t (0.2 ms at most). The plan's figure is amended by request (§14). Caption `Times <zone> UTC±hh:mm`
  (the DESIGN fact-chip grammar).
- **F5 Time × longitude**: x per F4; `lonY(f, λ) = y_ref − k·wrap(λ − λ_ref)`, wrap into [−180°, 180°), longitude
  increasing upward; `lonYInv` returns the longitude in [0°, 360°). A strand crossing the wrap seam (λ_ref ± 180°) is
  split there: `lonStrand` returns separate pieces ending and starting on the seam, never a vertical jump segment. A
  piece never repeats a point (a sample that lies on the seam is the piece's end or start once) and a piece of one
  point is dropped. Caption `Longitude ↑ · centred on <reference>`. A mark in F5 stands for an instant as well as a
  longitude and names both (`FrameTag.t`); the audits read its x back through F4's inverse and its y through `lonYInv`
  (T-TIME and T-ANG, each on its own axis). A strand's path names the instant and longitude of every vertex
  (`lonStrandPath`, piece for piece; a seam point stands at the instant the drawn step meets the seam, at the seam's
  longitude).
- **F6 In-sign ruler**: `rulerX(f, d) = x₀ + P·d/30`, d in [0°, 30°). Caption `0–30° in sign`.
- **Radial time** (the Orrery's Year spiral, T1-01): `radialR(f, t) = r₀ + (r₁ − r₀)·(t − t₀)/(t₁ − t₀)` and its
  inverse, at the same precision; the angle of a mark on it is F1's. It is a frame for T-TIME (radius back
  to the instant within 1 s), not a seventh angular frame.
- **Arcs**: `circleArc(f, lo, hi)` gives the SVG angles of an arc of values swept the way the frame turns, from the
  arc's length, not from its two ends: F2 places a value by its elongation, which wraps at the anti-Sun point, so the
  Moon's day arc on the day of a full Moon is one band, not the rest of the circle.
- Any non-unit scale is printed on its axis (`1 px = 0.71°`, `±15 min`); `scaleText` writes it.

## 3. Engine series (INSTRUMENTS §1.12, INSTRUMENTS-PORT §4.4)

- Input: uniform patches `{t0, stepDays, n, value[], rate[]}` (IC's `LonPatch` and `ElongPatch` map onto it field for
  field: `lon`/`speed`, `e`/`eRate`) and the series' `maxErrorDeg`.
- A series with `maxErrorDeg > 0.01` is refused (`Withheld`, check `Series`), as is a pair of samples whose
  `|rate|·step ≥ 180°` (the nearest-difference unwrap would be ambiguous). A declared error that is negative or not a
  number, and a sample whose instant, step, value or rate is not a finite number, are refused too (a malformed
  series), so no NaN is ever drawn.
- Angles interpolate by cubic Hermite on the unwrapped pair (the end value taken by the nearest difference from the
  start), the result wrapped into [0°, 360°); scalars by the same Hermite without the wrap.
- No extrapolation: an instant outside every patch, or one that is not a finite number, reads `null`, and the caller
  draws nothing there.
- The range of an angle over a closed window `[S, E]` (`angleRange`, IR-SKY §3.9, request R12): the candidates are the
  interpolated values at S and at E, at every sample instant strictly inside `(S, E)`, and at every interior extremum
  of a cubic piece strictly inside `(S, E)` (the real roots `s` in `(0, 1)` of `H′(s) = A·s² + B·s + C`, with
  `A = 6(ya − yb) + 3h(va + vb)`, `B = 6(yb − ya) − 2h(2va + vb)`, `C = h·va`, `yb` unwrapped from `ya`; when `A = 0`
  the root is `−C/B`, none when `B = 0` too). In time order they are unwrapped from `wrap180` of the value at S, each
  by the nearest difference from the one before; the range is `[min − maxErrorDeg, max + maxErrorDeg]`, in unwrapped
  degrees (`hi − lo < 360` while the window turns less than a circle). It is null when the series is refused (the rules
  above), when S or E is not a finite number or S > E, or when some instant of `[S, E]` lies outside every patch.
  `absRange` gives the range of `|wrap180(x)|` over such an arc: least 0 when the arc holds a multiple of 360°, else
  the smaller of `|wrap180(lo)|` and `|wrap180(hi)|`; greatest 180 when it holds an odd multiple of 180°, else the
  larger of the two. The kit computes no astrology here: what the angle is (an elongation, T1-10) is the caller's.
- Fetch window: the visible window plus one window on each side (`fetchWindow`). Series are cached in the kit's request
  cache under `seriesKey(tabId, settingsHash, body, window)`; `settingsHash` is FNV-1a over the settings' canonical
  JSON (keys sorted).

## 4. Scene and rendering (INSTRUMENTS-PORT §4.2)

- A layout is a pure function `(engineData, box, state) → Scene`. A Scene holds four layers, `static`, `dynamic`, `hit`
  and `text`, its size, its frames and its counts (per kind, for T-COUNT). A mark that has no text of its own (a
  fill-only lane segment, A1) carries its `<title>` on the mark.
- Every stroke is registered with its geometry: lines, polylines, multi-segment paths (one `d` with one `M` per piece)
  and stroked sector outlines (arcs flattened to ≤ 1 px chords for the audits, drawn as true arcs). A sector of a
  whole turn is drawn as a full ring (or disc): two half arcs out and two back in, so its fill has its hole and no
  radial seam, and its registered outline is its two circles. Every text is registered with its measured advance and
  its box: Inter's em box, ascent 0.969 em and descent 0.242 em about the baseline. Coordinates are written with up to
  10 decimals (§2).
- A mark that names a frame is read where it is drawn: a line at its end farther from a circular frame's centre (its
  first end in the other frames), a dot at its centre, a rect at its corner, and a path at every vertex, against the
  path's one value (a spoke broken round labels) or, where its vertices stand for different values (an F5 strand),
  against each vertex's own (`FrameTag.path`, piece for piece). A sector names no point and is never read (§7).
- **Base and state.** An instrument lays its drawing out in two steps, so the static layer is memoised on (data, box,
  theme, settings): `layout(box, fonts)` gives the scene at rest for its data, theme and settings (the instrument
  memoises that function on them), and the optional `state(base)` builds the scene at the instrument's state over that
  base with `SceneBuilder.over(base)`, which keeps the base's static layer (the same array), its texts and its hit
  targets (the same objects) and adds dynamic marks, texts and hit targets only (a static mark added over a base
  throws). `MeasuredMount` memoises the base on (layout function, box, fonts generation) and the scene on (base,
  state function), so a change of state (a scrub, a view instant) lays out and renders the dynamic part only: the
  static `<g>`, the base's texts and its hit targets are not written.
- React renders the Scene as one `<svg class="inst-svg">` (`MeasuredMount`): a group `<g data-layer="shift">` holding
  the layers `static`, `dynamic`, `motion` and `text` in that order, then the `hit` layer and the overlay. Motion draws
  its in-between frames imperatively into the `motion` `<g>` (the layers a frame stands in for hidden meanwhile, §8;
  a mark of a frame is written as the React render writes it, its `<title>` included);
  at rest the motion layer is empty, no layer is hidden and the shift group has no transform, so the DOM at rest is the
  render of the committed state. Hit targets are transparent shapes of at least 24 × 24 px over thin marks (a thin mark
  gets a hit area, never a fatter mark). The canvas layer of INSTRUMENTS §1.11 is not built: no instrument has been
  measured over 2,500 nodes.
- `MeasuredMount` reads its box with a `ResizeObserver` and lays out at that width (never CSS-scaled); a host whose
  card is a fixed size passes `width` and `height` and is drawn at once.
- **Timing and audits.** Each scene is timed from the start of its layout to its commit with the frame's style and
  layout done (a layout effect reads the drawing's box, which the paint would do anyway): that is the frame's script
  and layout (INSTRUMENTS §1.11), recorded in `frameMs`. The first scene of a mount is its first paint instead: the
  time from the mount's first render to the paint after its commit, recorded in `firstPaintMs` before any audit runs.
  A mount that an `<Activity>` hides and shows again (a view switched away and back: React tears its effects down,
  removing its entry, and attaches them again with its state kept) records a new first paint, timed from the attach
  that shows it, never from its first render; a teardown before any paint was recorded (StrictMode's rehearsal at
  mount, or a view left within a frame) leaves the time torn down out, so the first paint still counts from the first
  render.
  The paint is taken after the frame is drawn, not inside it: the animation frame after the commit posts a message
  (`MessageChannel`), which is delivered once that frame's style, layout and paint are done. The audits (the scene's
  and the page's, §7) never run inside a frame: once a scene has stood for 150 ms with no newer one, they run in an
  idle callback (a scrub runs them once, after it stops). They never audit a frame of motion: while a tween's frame or
  shift is on screen they do not run, and the tween's settle (or its cancel's, §8) schedules them again. From a
  scene's commit, or a motion frame or shift drawn, to the next audits the registry entry is `pending`, and the e2e
  reads an entry only when it is not.

## 5. Text (DESIGN §2.2, INSTRUMENTS §1.10)

- `kitMeasure` measures as `measure.ts` does (an off-screen SVG `<text>` in the UI family, tabular figures, read by
  `getComputedTextLength`) with every Latin digit read as `0` (tabular digits share one advance, so a time or angle that
  changes each frame hits the cache). Widths are fractional pixels: every fit function (`fitLadder`: caption, rule
  line, chips) compares the fractional width with the fractional room, the same figures the `clipped` audit uses, so
  a text the fit accepts never clips.
- The kit keeps its own probe and width cache, keyed by its own fonts generation. The generation turns on every
  `loadingdone`, and when `document.fonts.ready` resolves if the faces were still loading when the kit began to watch
  (`document.fonts.status` `loading`; with them loaded nothing has changed, so a first mount is not laid out twice
  inside its first paint), and `useKitFonts()` re-renders the mounts and rule lines then: `measure.ts` drops its cache once, after its preload, so a face loaded later (Noto Sans
  Devanagari 500 is not in that preload) would keep the fallback face's widths there (a request to its owner, §14).
  The kit begins to watch at its first measure, before the probe reads a width, not when the first `useKitFonts()`
  subscribes: a mount subscribes after its first render has measured, and a face that finished loading between the two
  (its `loadingdone` fired and `ready` settled before anything listened) would leave the cache on the fallback face's
  widths. A turn between a render and its subscription re-renders it (`useSyncExternalStore` reads the generation
  again when it subscribes).
  Without a DOM the kit measures by `measure.ts`'s fallback rule (model/layout `testMeasure`), and the kit's unit
  tests lay out with `testTextWidth`, the same rule.
- Instrument text is never under 10 px; a lane date is 10 px inside instruments (I4 raises DESIGN's 9.5).

## 6. Ring, lanes, ruler and the 1-D packer

- **Zodiac bezel** (every F1 circle): sign band 0.868–1.000 R_b, nakṣatra band 0.711–0.868 R_b, pāda ticks
  0.711–0.742 R_b at every 3°20′ that is not a nakṣatra boundary (81 ticks; with the 27 nakṣatra spokes, 108
  divisions). Fills alternate `--chart-fill` and `--seg-b`; outer and inner circles and sign spokes 1 px
  `--chart-frame`; nakṣatra spokes and pāda ticks 1 px `--chart-line`. Sign abbreviations 500 10 px at mid-band
  (the Lagna's sign 600 `--lagna`), nakṣatra short names (`nakRingLabel`) 400 10 px at mid-band. Sizes of text are
  CSS px and do not scale with R_b. A band's labels are drawn only when every one of them fits: its advance and 2 px
  within its sector's chord at mid-band, and its upright box (which reaches furthest across the band at the
  diagonals) inside the band 1 px clear of both circles. Otherwise the band is drawn without labels, never with a
  partial set, and they are counted (`ringLabelsDropped`). Names 18 px wide at 10 px fit the nakṣatra band from about
  R_b = 151 (the band is 0.157 R_b deep); an instrument that wants them sizes its wheel so. The bezel's own counts
  are `signs: 12`, `naks: 27`, `padas: 108`. Each sign label names its sign (`data-sign`, 0 for Meṣa) and its frame
  (`data-circle`), from which T-DIR reads the way the frame turns (§16); a circular frame drawn without the bezel tags
  at least two of its sign labels the same way.
- **Ring labels** (`placeRingLabels`): `spreadRingLabels` with `ringMinSep(px, r) = 2·asin((px + 4)/(2r))` degrees,
  where px is the widest label's box diagonal (its advance by its 12.11 px em box): the boxes stand upright, so two
  neighbours clear each other in every direction round the ring only at a diagonal's distance. A moved label is joined
  to its true point by an elbow leader: from the true point on the tick circle along that circle to the label's angle
  (outside the ring of labels, so it passes no other label), then in towards the label, ending exactly 2 px from its
  box (the first point of the route within 2 px of the box, found on the distance to the box, not on the box grown by
  2 px, whose square corners are 2.83 px away). The spread is taken in the frame's own angles (`circleTheta`), so the
  labels of any circular frame are placed, an F3 count's as well as an F1 or F2 longitude's; a label's `shown` value
  is the frame's value at the angle it is drawn at (`circleValueAt`).
- **Leaders and graha labels** (kit classes): `SceneBuilder.leader(layer, points)` draws a leader (ring or `pack1d`)
  as `.inst-leader`, 1 px `--chart-line`, no fill; a graha's label is `.inst-g`, `--text-1` (its weight and size are the
  text's own longhands, 600 10 px on a ring).
- **A graha on a ring** (`grahaTick`, R-K): one tick at its longitude, or, when it moves 1′ or more over the day of an
  unknown birth time, the band between its day arc's edges (`circleArc`) and an edge tick at each end, never a tick at
  the working moment. The F6 ruler's `rulerMark` does the same within the sign.
- **Layers**: `grahaTick`, `rulerMark` and `drawLane` (its fills, boundaries, outline and midline) draw into the layer
  they are given, `static` by default; a mark that moves with the instrument's state (a graha at the view instant, a
  trial range) is drawn `dynamic` over a base (§4), where a static mark would throw. The now pin and the knock-out
  chips are dynamic in every case.
- **Lanes (A1)**: DESIGN §4.7 unchanged (now pin: 2 px stem, 7 × 3 head overhanging 3 px; knock-out chips; labels at
  x = a + 3; key 600 10.5 over `yyyy-mm` 400 10, the two em boxes 1 px apart and centred in the lane (a lane under
  30 px sets the key alone); never an ellipsis; the pin and its chips are the time bar's own, `nowPin` and
  `pinChipBox` from `shell/timeline.ts`, sized by its `PIN`, never by a literal), with the two-rung
  ladder extended by **A1**. The pin is registered for the audits by its drawn outline, head and stem
  (`SceneBuilder.pin(layer, d, stem, head)`: the stem `PIN.stem` wide from `PIN.over` above the lane to `PIN.over` below
  it, the head `PIN.head` wide and `PIN.headH` tall at its top), the polygon its path draws, so a text that meets the
  head crosses it as one that meets the stem does:
  1. rung 1: key over date, where the segment holds `max(key, date) + 2` px after its 3 px lead;
  2. rung 2: the key alone, centred on the lane, where it holds `key + 2`;
  3. **rung 3**: fill only, no text; the segment's `<title>` names it (`Sūrya AD · from 2012-02-25`) and the lane
     lists it in `keyOnly`/`fillOnly`;
  4. **midline**: a lane whose median segment is under 2 px is drawn as a 1 px `--chart-line` midline with the text
     `below resolution · zoom in` (never a stipple, which would read as the dotted "conditional" texture). Where the
     lane is too short for those words after their 3 px lead and 2 px tail, it says `below resolution`; where even
     that does not fit, the midline is drawn alone and its `<title>` carries the words.
  **Hysteresis**: once a lane is on the midline it returns to segments only when its median reaches 3 px, and a
  segment on a lower rung returns to a higher one only with 1 px to spare, so a scrub at the threshold does not
  flicker between forms.
  **The window**: a lane draws only what lies in its time frame's window [t₀, t₁]. A segment is clipped to it (its
  fill from max(a, x(t₀)) to min(b, x(t₁))); its label stands 3 px after the visible start, and its rung, the median
  and the hysteresis read the visible width; a segment wholly outside the window is not drawn; a boundary is drawn only
  inside the window. A lane with no segment in its window draws its outline and, where now is in the window, the
  now pin, with no words (it is empty, not below resolution).
- **Hatch** (`SceneBuilder.hatch(layer, box, avoid)`, INSTRUMENTS §1.5's 45° texture: avoid, veto, doṣa, outside life): 1 px
  strokes at 45° every 5 px (the charts' period), clipped to the box and broken 1.5 px clear of each box in `avoid`
  (the texts it lies under), drawn as one registered path `.inst-hatch` in `--hatch`. Inside an instrument `--hatch` is
  `--chart-num` (§12), so the strokes are 3:1 or more on every ground the kit draws.
- **F6 ruler**: `ruler` draws 0–30° with ticks every 5° (labelled every 10°: `0°`, `10°`, `20°`, `30°`) and minor ticks
  at 1° where 1° ≥ 4 px; every tick and mark is registered for T-ANG.
- **pack1d** (prototypes 04, 07): labels on one axis keep their order, stand at least `gap` px apart, each as close to
  its anchor as the others allow (crowded runs centred on the mean of their anchors, clamped to the bounds); a label
  moved from its anchor gets a leader that ends 2 px short of its box. Labels that cannot fit in the bounds are
  dropped from the end that is lowest priority and reported.

## 7. Audits and checks (A7; INSTRUMENTS §1.3, §1.9)

- Every instrument registers `window.__verify.instruments[id]` beside `__chartVerify`:
  `{texts, strokes, overlaps, clipped, crossings, small, angleErrMax, timeErrMax, counts, frames, frameDefs, frameMs,
  frameCount, nodes, firstPaintMs, problems, pending, noon}` (`registerInstrument(id, audit, {nodes, problems, frames})`;
  `frameDefs` are the scene's frames by name, which the e2e's `valueOf` inverts on its own). `overlaps`, `clipped` and
  `crossings` must be 0, `small` (texts under 10 px) 0. An entry is made at its scene's commit with `pending: true`
  and the problem `not audited yet`, so an entry read before its audits never passes (§4).
  - overlap: two text boxes less than 1 px apart;
  - clipped: a text box outside the region it belongs to (the drawing's box, or its own region);
  - crossing: a registered stroke that crosses a text box (Liang–Barsky, as `labelStrokes`). There is one exception,
    the now pin's stem under a text's knock-out chip (DESIGN §4.7 rule 3; the pin is registered `beneathChips`). A
    leader or a tick needs none: a leader ends 2 px short of its label and a spoke or tick is broken round the labels
    it would cross;
  - `angleErrMax` / `timeErrMax`: the largest error of a mark that names its frame, read back from the drawn geometry by
    the frame's own inverse at every point §4 names (fail closed: a mark that names a frame its reader cannot read, or
    that reads as NaN, or that names a frame the scene does not register, counts as a failure; so does an F5 mark that
    does not name its instant, and a path whose vertex values do not match its pieces one for one); `timeErrMax` in
    seconds. An F5 mark adds its longitude error to `angleErrMax` and its time error to `timeErrMax`, and its frame's
    reading keeps both (`errMax` in degrees, `timeErrMax` in seconds). The readings fail closed against INSTRUMENTS
    §1.14's bounds, per frame by what it reads (`ANGLE_TOLERANCE_DEG`, `TIME_TOLERANCE_SEC`; INSTRUMENTS-PORT names no
    other for any built-in frame: its per-instrument figures, `0.01°·P/30` px on F6 and `0.01°·k` on F5, are this
    degree in the frame's pixels): an angle more than **0.01°** from its value (F1, F2, F3 as an angle, F5's longitude,
    F6's in-sign degree) or an instant more than **1 s** from its own (F4, radial time, F5's x) is a problem naming the
    frame, the mark and its error, so a mark drawn off the value it registers fails the audit (`auditPasses`), a tick
    or boundary no step lists in its `checkFrames` included. `auditPasses` also holds `angleErrMax` ≤ 0.01° and
    `timeErrMax` ≤ 1 s, and so does the e2e's `auditOnce` on the registry;
  - DOM checks (`ui/domAudit.ts`, the part of the audits that needs the DOM library; `kit/audit.ts` needs none; run
    with the scene's audits, §4): the rendered advance of each text equals its registered width within 0.25 px;
    `tnum` on every digit node; no text rendered under 10 px; no `font` shorthand; no pointer target under 24 × 24 px
    unless it meets the WCAG 2.5.8 spacing exception (a 24 px circle centred on its box meets no other target and no
    other undersized target's circle); no ellipsis, in the drawing or the card around it (a literal U+2026 in any text,
    or a box whose `text-overflow: ellipsis` is shown). The card's HTML text outside the drawing (the title row,
    the note, the rule line, `Withheld`) is checked too: none under 10 px as rendered (each text at its own element's
    size), and no box that draws text cut: a box whose content overflows it across (`scrollWidth > clientWidth`) or
    down (`scrollHeight > clientHeight`) and whose subtree draws text clips it where its `overflow-x` (across) or
    `overflow-y` (down) is not `visible`. The cut is read on the box, never only on an
    element with text of its own: the rule line's `.inst-rl-what` clips the inline spans its rung is written in, and
    an inline box has no scroll width. Text inside `.visually-hidden` (the spoken list, the rule line's whole rule) is
    not drawn and is not checked for size or clipping, nor counted as a box's drawn text.
  - `frameMs`: the times of the last 600 frames (§4: each scene's script and layout, and each motion frame's, §8);
    the e2e takes the p95 of the frames of its scrub or its MORPH, and an empty sample fails, never reads as 0 ms.
    `frameCount`: the frames recorded since the entry was made, never capped. Once `frameMs` holds 600 its length no
    longer grows, so the e2e counts the frames of a span by `frameCount` (T-IDLE: none in 3 s) and takes a span's
    times as the last `frameCount` − (its count before) of `frameMs`, never by the list's length, and never by
    emptying the page's list. A span of more than 600 frames cannot be read whole and fails its check (T-PERF reads
    every frame of a scrub or a MORPH), never a p95 of part of it.
  - `noon`: under an unknown birth time, the instrument passes the kit's `noonScan(chart)` to its mount (§9); the e2e's
    `noNoonValues` reads it here.
- **Checks** run on engine output before drawing and fail closed: the drawing is replaced by `Withheld` (`Instrument
  withheld: <the check's words with its numbers>. The table below is the engine's output.`), and the companion stays
  as it is. The rule line's right side lists each check's label followed by a check icon, or a cross icon and the
  failure in its `title` (`SAV sum 337`, `7 BAV totals`), with `holds` or `fails` for a screen reader: the bundled
  faces have no Σ, ✓, ✗, → or ≤, so the rule line, the spoken list and Copy as text use none of them
  (`SAV sum 337: holds`). The kit's checks:

  | Check | Holds when |
  |---|---|
  | SAV | the sum over 12 signs = `ashtakavarga.expectedTotals.sav` |
  | BAV | each of the seven rows (Su, Mo, Ma, Me, Ju, Ve, Sa) is present in both the engine's `bav` and `expectedTotals.bav`, has 12 signs, and sums to its expected total (an empty or partial table fails) |
  | Kakṣyā | 96 slots per ring; marks per ring = that ring's BAV total |
  | Nakṣatra | 27 sectors, 108 pādas |
  | Karaṇa | 60 cells, 8 Viṣṭi |
  | Viṃśottarī | the MD years sum to 120 (within 1e-9) |
  | Viṃśopaka | the scheme's weights sum to 20 (within 1e-9) |
  | Nodes | Ketu = Rāhu + 180° within 1e-9° |
  | Lagna | drawn angle within 0.01° of the frame's angle of `lagna.lon` |
  | Series | the engine's series is not refused (§3), and its declared `maxErrorDeg` is a size (a finite number, ≥ 0) and ≤ 0.01: `checkSeries` and `angleSeries`/`scalarSeries` hold one rule (`maxErrorOk`), so a negative or NaN figure fails the check as it is refused by the series |
  | Grid | every engine boundary on a fixed grid lies within 1e-6″ of a whole division (a grid point) of its grid (§9) |

  A check's figures are never a float's tail and never in exponent notation (`format.ts` `decimalText`, `sigText`):
  a sum that fails Viṃśottarī or Viṃśopaka is written to 10 decimals with trailing zeros dropped (`MD years
  119.9999999`: enough to show any miss over the 1e-9 the check allows, never `120` for a sum that fails), and a Nodes
  failure in arc-seconds to 3 significant figures (`0.00000364″`, `2.84″`, `1230″`). All checks, `gridCheck`
  included, live in `checks.ts`.

## 8. Motion (A2; INSTRUMENTS §1.6)

- Tokens: `--dur-shift: 320ms; --dur-morph: 480ms; --dur-explain: 480ms;` beside the four existing durations; both
  reduced-motion rules (the OS preference unless the setting says off, and the setting) set all seven to `0ms`.
- `kit/motion.ts` reads the duration and the easing from computed style when each tween starts, so the setting and the
  OS preference are one source. A 0 ms tween commits its final frame synchronously and draws no intermediate frame.
- **The motion layer** (`MotionLayer`, the handle `MeasuredMount` gives through its `motion` ref):
  - `draw(frame)`: an in-between frame, its marks and texts drawn into the `motion` `<g>`; the layers it stands in for
    (`replaces`, the dynamic layer by default; any of `static`, `dynamic`, `text`) and the texts it names (`hideTexts`,
    by id) are hidden while it is drawn. A text of a frame may carry an opacity;
  - `shift(t)`: SHIFT's one `<g>`: a translation (`{dx, dy}`) or a rotation (`{deg, cx, cy}`) of the drawing's shift
    group (its static, dynamic, motion and text layers; the hit targets and the overlay stay), `null` to remove it;
  - `settle(commit)`: the end of a tween. `commit` sets the target state (synchronously, never in a transition) and the
    mount re-renders itself in the same batch, so one React commit draws the target (or, when the state was already the
    target, nothing new); that commit's layout effect empties the motion layer, shows every layer and removes the shift
    transform, so the target's DOM and the cleared layer reach the screen in one frame and nothing between flashes;
  - `frame(ms)`: one motion frame's time, into `frameMs`. Each `draw` and `shift` ends with the frame's layout done, so
    a tween's frame time is script and layout, as a scene's is.
- The verbs over it: `layerTween` (MORPH and DERIVE: each frame the instrument's `frame(state)` drawn with `draw`, the
  target committed with `settle`, each frame timed); `shiftTween` (SHIFT: the shift group's transform from none to the
  target's, then the new reference committed with `settle` and laid out by React, so the transform is gone at rest);
  `crossFade` (a label that changes value: after the commit that changes it, the old text fades out and the new one in
  over `--dur-fast`, both drawn in the motion layer with the new text's own node hidden meanwhile; nothing under
  reduced motion). MORPH interpolates along exact paths (angles along the shorter arc, never a chord); a discontinuous
  value (a sign, a count, a rank, a mirror of direction) snaps at the half-way point. REVEAL is CSS opacity only
  (`.inst-rv`: `--dur-fast` in with `--ease-enter`, `--dur-quick` out with `--ease-exit`). DERIVE steps are
  user-advanced, each ≤ `--dur-explain`; with 0 ms they are discrete. A MORPH whose labels cross-fade ends `--dur-fast`
  after its tween (the frame strip of T-MOTION runs to that end).
- Every tween is interruptible: a new target starts from the frame on screen. At the end the target itself (not an
  interpolated value) is committed to React state, so the DOM after motion is the cold render. `cancel` stops a tween
  where it is and settles with nothing committed: the motion layer is emptied, every layer shown, the shift transform
  removed and the audits scheduled again in that settle's commit, so the DOM is the render of the state as it was
  committed, never a frame left standing.
- Following now: at most once a minute, a re-sample without motion.

## 9. Formatting (DESIGN §2.2; R-K)

- Angles are truncated (`5°38′27″`) and negative values carry U+2212, through `planetFacts` `angleText` /
  `angleSpoken`, the views' own angle formatter (it follows the display's angle format and numerals, so an instrument
  and its companion print one form, T-EQ), re-exported by `kit/format.ts`; the kit adds no second formatter. Dates go
  through `model/time` and `model/format` directly: the instant chip's `fmtDateTime` in the display's date format
  (ISO by default) and zone, as the time bar beside it, and a lane's `yyyy-mm` by `isoMonth`; a wrapper would add
  nothing. Both differ from INSTRUMENTS-PORT §4.1's file list, which names `model/format.ts` for angles and a date
  wrapper; the amendment is requested (§14).
- **A check's figures** (§7): `decimalText(x, d)` writes at most d decimals with trailing zeros dropped and
  `sigText(x, n)` n significant figures, both with U+2212 for minus and never in exponent notation.
- **Grid boundaries** (R-D): a boundary of a fixed grid (sign 108,000″, nakṣatra 48,000″, pāda and navāṃśa 12,000″, a
  D-n part 108,000/n″ when that is whole) is written from integer arc-seconds (`gridBound`), never by splitting a float.
  `gridCheck` (`checks.ts`) holds every engine boundary on its grid, printed or not (an engine longitude more than
  1e-6″ from the nearest whole division of its grid, a multiple of the grid's step in arc-seconds, fails the `Grid`
  check).
- **Unknown birth time** (R-K): a graha's longitude is its day path (`Cn 16°28′ to Cn 28°23′` in text; a drawing joins
  the ends with the shared SVG arrow, and U+2192, which the bundled faces lack, goes only in a `title`) or, where it
  stations in the day, its range (`Le 9°05′–Le 9°12′`) from `unknownTime.arcs` (`arcShown`, the Grahas table's form),
  each end in the sign it is shown in (`shownSign`); its motion is the same day path with the words `over the day`.
  Never one value. A graha that moves 1′ or more over the day is laid
  out by every kit primitive that places it as a range (two edges and the band between, or an arc), never a point.
  `noonFindings(text, chart)` scans a text (an instrument's spoken list, Copy as text, inspector rows) for the working
  moment's value of such a graha in each format, `D°MM′`, `D°MM′SS″` and degrees and minutes in words, its longitude
  in sign or absolute and its signed motion (ten forms, `NOON_FORMS`), after removing the day paths and ranges the kit
  itself writes, in figures and in words; any finding fails T-STATE. `noonScan(chart)` is the data of that scan, the
  forbidden values with their graha and form and the end texts removed first; the instrument passes it to its mount
  (§7, the registry's `noon`) and the e2e's `noNoonValues` scans the page with it through its own `scanNoon`, which
  `format.test.ts` holds equal to `noonFindings` (a graha that moves 1′ to 2′ over the day, whose noon value often
  reads as an end of its own path, included).

## 10. Selection, instant, tolerance and per-tab state (A6; R-Q)

- **Focus object**: `ChartTab.selection` and `ChartTab.period`, through the workspace's setters. The kit adds no second
  selection.
- **Bus** (`kit/bus.ts`, `useSyncExternalStore`), one state per chart tab (the tab id carried in `idPrefix`):
  `instant: JdUt | 'now'`, `trialOffsetMs` (only the Sandhi ladder writes it), `open` (instrument card states), and per
  instrument `{segment, x, reference, zoom, window, mode}`. Switching to another view or tab and back restores them;
  they never cross tabs; a new tab starts at the defaults (`instant: 'now'`, `trialOffsetMs: 0`, nothing open, no
  per-instrument state); closing a tab drops its state. `toNow(tab)` is what `N` does.
- **Focus restore**: after a bus event the kit puts focus back on an instrument's target only when focus was inside
  that instrument before the event; focus elsewhere (the body included) is never taken.
- **Instant chip** (`InstantChip`, for the time bar, I5): when the tab's instant is not now, `at 2027-03-16 07:35 ·
  Now N` in the chart's display zone (the `N` cap only with single-key shortcuts on, D29); the `Now` button returns to
  now. Nothing is drawn while the instant is now. Instrument headers carry only event steppers, never this chip.
- **Header chip and status** (`InstrumentHeaderChips` in the chart header's chip row, `InstrumentStatus` in the status
  bar): both render nothing while the tab's bus has no trial offset. With a trial offset Δ they read `Trial +4:12`
  (chip) and `Trial +4:12 · not the recorded time` (status), in `--caution`; Δ is written `±m:ss`, with `.mmm` when
  it is not whole seconds, U+2212 for minus. Δ is held as the engine takes it (IC.md §10.1): `setTrialOffset` keeps
  `Math.trunc` of the figure, a whole number of milliseconds, and refuses (throws a `RangeError`, the bus left as it
  was) a figure that is not finite or whose size is over `TRIAL_OFFSET_MAX_MS` (6 h), which no trial chart can be
  computed at. A figure under 1 ms in size is 0 (−0 included): no trial, so neither text is drawn. So a held trial is
  never written `+0:00` or `−0:00`: its smallest form is `±0:00.001`, and `offsetText` takes its sign from the whole
  milliseconds it writes, never `−` before a figure that reads 0. Both texts are part of their bar's fit content, so the bar measures again
  when they change. The status item is drawn first and never gives way (it is not in `dropOrder`): the bar's other
  items give way to it.
- **Tolerance**: U = `ChartResult.sensitivity.uncertaintySec`, read-only everywhere but the Sandhi ladder.

## 11. Card chrome, keys, accessibility (I1, I5, I6)

- **Card** (`InstrumentCard`): `--bg-surface`, 1 px `--line`, 16 px sides, 12 px top and bottom; title row 28 in
  INSTRUMENTS §1.3's order: the IAST title 600 13 px `--text-1` with its Devanagari 400 12 px `lang="sa-Deva"` in
  `--font-deva` where traditional, an optional note, then on the right the instrument's controls (segments, event
  steppers), `Copy as text` and `Collapse` at the far end, each button 24 × 24; body = card − 76 (607 px at 683); gap 6;
  rule line 18 (400 10 px `--text-3`, baseline 13). **Collapse** (I1) turns the card into a 48 px rail with its name,
  `Copy as text` and `Expand` set vertically in that order; the state is kept per surface and instrument in
  `localStorage` key
  `jyotish.ui.instrumentCollapsed.v1` (a map `<surface>/<id> → true`), so it survives a restart; the companion is
  never touched. The card carries `data-min-w` (the drawing's least width), which the e2e holds (T-TRAD).
- **Rule line** (`RuleLine`): `Rule · <what> · <source>` then the variant tags (`[convention]`, `[modern]`,
  `[unverified]` with the component in `title`), the checks on the right. Fit ladder: full text, then the source
  dropped to its `title`, then `what` cut to its short form, then `Rule` alone with the whole rule in its `title`;
  never an ellipsis; measured fractionally (§5) against the room the line's flexible part is given.
- **Spoken list and Copy as text**: the card renders the instrument's spoken list itself, from its `spoken` lines (a
  visually hidden `<ul class="inst-spoken">`, one `<li>` a line, while the card is expanded), and the drawing is
  described by it (`MeasuredMount` takes the list's id from the card); `CopyAsText` copies the same array, a line per
  item. T-A11Y's equality holds by construction, and the e2e's `copyEqualsSpoken` reads the list it renders. After a
  press the button says `Copied` or `Could not copy` for 1.2 s (its `title`, its icon, and `data-state` `copied` or
  `failed`; `idle` otherwise). It writes with `navigator.clipboard.writeText`, which Chromium gates as the
  `clipboard-sanitized-write` permission. The request of §14 is applied (SCOPE ruling 16): the session's permission
  handlers (`src/main/security.ts` `restrictPermissions`, through `permissionGranted`) grant that one permission to
  the app's own main-frame page and deny every other, so Copy as text works in the app; `copyEqualsSpoken` (and
  `noNoonValues`, which reads Copy as text) assert the `copied` state.
- **Keys** (`kit/keys.ts`): one Tab stop per instrument (roving `tabIndex`), arrows/Home/End move inside, handled keys
  call `preventDefault` and stop there (the shell ignores them), single-letter keys only with
  `display.ui.singleKeyShortcuts` on (D29); ←/→ move the instant only while an instrument has focus (I5). The
  bindings are element bindings in the keymap scope `instrument` (S2 adds the rows, §12).
- **Pending series** (`PendingSeries`, R-R): a series that waits on a slow request holds its area at its final size,
  draws nothing inside it (no spinner) and sets `<series>: computing` in the readout (or caption) and the spoken list.
  A series that reads two requests stays pending until both resolve; the other series paint meanwhile.
- **Increase Contrast** (I6): inside `.inst-svg`, `--line-faint` steps to `--chart-frame`, `--seg-b` bands to
  `--seg-a`, and the caution wash to an 18 % `--caution` tint; `--link-tint` steps to `--link-solid` everywhere. The
  hatch needs no step of its own: inside an instrument it is `--chart-num` at every contrast (§12), which DESIGN's
  Increase Contrast already raises to `--text-2`.

## 12. Colour tokens (A3–A5)

| Token | Value | Figures (WCAG 2.x) |
|---|---|---|
| `--link-solid` (A3) | `light-dark(#434D61, #A9B3C7)` | 7.50 / 8.00:1 light on `--seg-a` / `--seg-b`; 8.48 / 8.88:1 dark |
| `--link-tint` (A4) | `light-dark(#B9C2D2, #3A4560)` | fill 1.58–1.96:1 against the lane: the tier is carried by a 1 px `--link-solid` top rule |
| `--strata-fill` (A5) | `light-dark(#DDE3EC, #1A2234)` | `--text-1` 13.89 / 13.17:1, `--text-3` 4.61 / 4.94:1; step edge 1.5 px `--chart-frame` 7.47 / 5.61:1 (not `--chart-line`, 2.52 / 2.67:1) |
| `--hatch` inside `.inst-svg` | `var(--chart-num)` | as 1 px strokes, light 5.60 / 4.95 / 5.28:1 on `--chart-fill` / `--seg-a` / `--seg-b`, dark 5.94 / 5.54 / 5.80:1; under Increase Contrast light 13.97 / 12.34 / 12.34:1, dark 13.35 / 12.46 / 12.46:1 |

`tokens.test.ts` asserts these figures to two decimals. DESIGN's `--hatch` (a 40 % ink, 1.95:1 light and 2.56:1 dark
on `--chart-fill`, the prototype `#k-hatch`'s figure) stays the charts' own; inside an instrument the hatch is the
chart numerals' ink, which no instrument uses for anything else (INSTRUMENTS §1.5 gives it no meaning there), so the
texture, not a hue, carries "avoid", and it reads at 3:1 or more by default on every ground the kit draws (the line
ink, 3.25:1 on `--chart-fill`, is 2.87:1 on a light `--seg-a` lane).

## 13. Request cache and the idle prefetcher (R-R)

- One cache per window (`ENGINE_CACHE`, a `RequestCache`, and its `PREFETCHER`): one in-flight request per key; a view
  request for a key in flight (a view's or the prefetcher's) waits for that one, never sends a second. Keys carry the
  tab id, so nothing crosses tabs. A run that throws before it returns is a failed request, never a view left waiting.
  A view request that fails is kept as a failed entry (the series reads failed, named, and is not asked again while it
  stays mounted, so a refused request is not sent on every render); a series that reads it asks it again once when it
  mounts, so a remount or a return to the view retries a transient failure. A prefetch that fails is not kept (a
  prefetch may be cancelled or time out on host B, ruling 10), so the view that needs the key asks for it on its own
  route.
- Each view request the cache sends (not one it answers from an entry or joins in flight) is recorded with its
  page-clock instant and series label in `window.__verify.viewRequests` (the last 600), beside the instruments'
  registry: the e2e's `viewSwitch` times a named exception's series from the view's first request (INSTRUMENTS §1.11).
- The cache keeps 256 entries; past that the least recently used settled entry goes, but never one a mounted series
  reads (`useEngineRequests` pins its keys while mounted), so a drawn series never falls back to pending.
- Each host view's module registers at load (`registerPrefetch(id, fn)`) a function from the tab's chart and bus state
  to its slow requests `{key, tabId, label, years, run(route)}`. The settings are the chart's own: `ChartResult.settings`
  holds the calculation settings the chart was computed under, which are all a request keys on (`settingsHash`), and a
  settings change recomputes the chart, so the functions run again. The prefetcher calls every function when a chart
  opens in a tab and again when that tab's bus state changes, and issues the new keys one at a time, at the lowest
  priority, only while no view request waits, through `run('prefetch')` (IC's prefetch route to engine host B, IC.md
  §8). `years` is required: the span the request covers, 0 for a request that spans no time; a request of 120 years or
  more, or whose span is not a size (not finite, or negative), is never prefetched, nor one of another tab. Calling a function again in
  the same tab replaces its queued requests. A view request goes before every queued prefetch; a prefetch already
  running finishes first.
- `useEngineRequests(reqs)` asks a series' requests on the view route (any of its keys the cache does not hold, at
  mount and whenever the cache changes; a failed key once per mount) and returns their joint state (`jointOf`): pending, with the labels still
  waited on, while any is unresolved; failed, named, if any failed; done with every value otherwise. A series is never
  drawn in part.
- `useInstrumentTabs(tabIds, activeId, chart)` is the kit's per-window driver: it calls the prefetcher for the active
  tab's chart when it opens or is recomputed and when the tab's bus state changes, and it drops the bus states, cache
  entries and queued prefetches of tabs that have closed. `InstrumentStatus` calls it, because the status bar is
  mounted on every screen (INSTRUMENTS-PORT §3.3 gives the kit that mount and the header's, and no other), so a
  registered view never shown is prefetched too. With no module registered (2A-0) it issues nothing.

## 14. Requests to other packages (INSTRUMENTS-PORT §8)

- **Time bar owner**: mount `<InstantChip>` beside the MD/AD/PD chain and bind `N` to the bus's `toNow` (I5).
- **IC**: `display.wheel.direction` gains `'auto'` (the default) so `resolveDirection` can follow the style (I2); the
  prefetch route (a request option or channel that sends a kit prefetch to engine host B, §5.1), which the registered
  `run('prefetch')` functions call; `src/shared/types/instruments.ts` (§5.2), whose patches map onto §3's input.
- **S1**: one hook in `components/Inspector.tsx` that renders the sections registered in `kit/inspector.ts`.
- **S2**: keymap scope `instrument` with each instrument's element rows.
- **S12 / INT**: ratify the header chip of §10 (the trial chip) or name another bus-driven chip.
- **INT**: fold this file, A1–A8, into DESIGN and `display.md` (the instrument hatch ink of §12 included).
- **INT (plan owner)**: amend INSTRUMENTS-PORT §4.1 (`kit/scene.ts`), §4.2 and §4.11 (frames) from 8 decimals to 10
  for time-mapped geometry (§2: 8 leave up to 17 ms at a 120-year span over 1100 px, over the kit's 1 ms).
- **`measure.ts` owner (U1 / INT)**: drop the width cache on `document.fonts` `loadingdone` as well as after the preload
  (§5); the kit does not depend on it.
- **`components/Icon.tsx` owner**: a `copy` glyph for Copy as text (the kit uses `note` meanwhile).
- **`src/main/security.ts` owner (E2, through INT)**, applied by the lead (SCOPE ruling 16): Copy as text (§11) writes
  with `navigator.clipboard.writeText`, which Chromium asks as the `clipboard-sanitized-write` permission. The
  session's request and check handlers (`restrictPermissions`, which replaced `denyAllPermissions`) now grant that one
  permission to the app's own main-frame page (`permissionGranted`: the requesting URL passes the app's
  `isTrustedUrl`) and deny every other, with its test beside the handlers' own (NORTH-STAR SEC-005). Copy as text
  works in the app, and `copyEqualsSpoken` and `noNoonValues` can reach `copied`.
- **INT (plan owner)**: amend INSTRUMENTS-PORT §4.1's file list as built: `kit/measure.ts` measures as `measure.ts`
  does with its own probe and width cache, keyed by its own fonts generation (§5), until `measure.ts` drops its cache on
  `loadingdone` (the request above), when it can wrap it; `kit/format.ts` wraps `planetFacts` `angleText` /
  `angleSpoken` (the views' own angle formatter) rather than `model/format.ts`, and dates go through `model/time` and
  `model/format` directly with no wrapper (§9); add `ui/domAudit.ts`, the page checks that need the DOM library (§7),
  so that `kit/audit.ts` needs none; `gridCheck` is a check (`kit/checks.ts`).

## 15. Defects the kit's tests hold (INSTRUMENTS-PORT §9.2, §4.11, and the kit demo)

The kit demo's data (`demo.test.ts`: its graha longitudes, the Moon's day arc, the daśā lords, years and instants) are
format-only fixtures under ruling I3: hand-set values that exercise the kit's layout, frames and audits, never an
engine value, a golden or a spec example. Tests that check a value against the engine take it from the reference
chart's dump or compute it (`ring.test.ts` reads `unknownTime.arcs` from the reference chart).

| Defect | Where it was | Held by |
|---|---|---|
| One noon value for a graha that moves over an unknown birth day | prototype `grahaTable`, companion speech (critic P1-1) | `format.test.ts` (all ten forms planted, for every moving graha; the e2e's scan equal to the kit's), `ring.test.ts` (`grahaTick` ranges from the reference chart's own `unknownTime.arcs`) |
| A frame's own check standing in for reading the drawn geometry | prototype kit, round 3 | `audit.test.ts` (F1–F6 and radial time read per frame; unread, NaN and unregistered fail), `demo.test.ts` (the rendered markup read through the e2e's own inverse) |
| A fit in whole pixels accepting a caption that then clips | 09 `fitCaption` (1390 and 1394 px) | `measure.test.ts` |
| Widths kept from a fallback face after a late font arrives | the kit's own measure, as `measure.ts` drops its cache once | `measure.test.ts` (generation on `ready` and each `loadingdone`, the cache dropped, a mount laid out again) |
| A hatch too faint to see | 01 `#k-hatch` | `tokens.test.ts` (the kit's hatch ink at default contrast on every kit ground), `lanes.test.ts` (`hatch`: 45°, 5 px period, clipped, clear of text) |
| A scrub and a MORPH timed by nothing (an empty sample read as 0 ms) | found in review of the kit | `mount.test.ts` (each scene and motion frame recorded), `instruments.mjs` (an empty sample fails) |
| First paint timed with the audits inside it; audits forcing layout in every scrub frame | found in review of the kit | `mount.test.ts` |
| The static layer re-rendered on every state change | found in review of the kit | `mount.test.ts` (no write under the static `<g>`) |
| A failed prefetch, or an evicted entry, leaving a view on `computing` for ever | found in review of the kit | `cache.test.ts` |
| A lane drawn and labelled outside its window | found in review of the kit | `lanes.test.ts`, `demo.test.ts` (a zoomed window) |
| Focus taken from `<body>` after a bus event | `restoreFocus` (05, 07 worked round it) | `keys.test.ts` |
| A grid boundary one unit low caught only when printed | critic P3-6 | `checks.test.ts` (`gridCheck` on every boundary) |
| Σ, ✓, ✗, → in text the bundled faces cannot draw | prototype rule lines and paths | `checks.test.ts` (every label and sentence inside Inter's ranges) |
| Ring labels spread by their advance only, so upright boxes met at the diagonals; leaders run along the label ring through neighbours | found by the kit demo | `ring.test.ts` (drawn stellium: no overlap, no crossing), `demo.test.ts` |
| Bezel labels crossing their band's circles at the diagonals | found by the kit demo | `ring.test.ts` (whole bands or none, boxes 1 px inside) |
| A lane's key and date em boxes 0.23 px into each other | found by the lanes test | `lanes.test.ts` |
| An F2 day band past opposition drawn round the rest of the circle | found in review of `grahaTick` | `ring.test.ts` (`circleArc`) |
| Copy as text refused by the app's permission handler, so every press failed | found in review of the kit (fix round 2) | `mounts.test.ts` (the `copied` and `failed` states), `instruments.mjs` `copyEqualsSpoken` (asserts `copied` in the app); the request in §14, applied (SCOPE ruling 16) |
| F5 read on its longitude axis only, a path at its first point only: a strand drawn a day late, or with a wrong interior vertex, passed | found in review of the kit | `audit.test.ts` (a planted late strand and a planted wrong vertex fail, in the kit's reading and in the e2e's `frameProblems`, which reads every vertex of the kit's `piecesD`; an F5 mark without its instant is unread), `frames.test.ts` (`lonStrandPath`) |
| The e2e read F3 as a count: a mark at k = 1 read 12.99999, and an error in counts was compared with a tolerance in degrees | found in review of the e2e helpers | `audit.test.ts` (the e2e's `readingError` against the kit's angle error, at the k = 1 seam and 0.2° off) |
| Ring labels of an F3 frame spread as if their counts were longitudes | found in review of `placeRingLabels` | `ring.test.ts` (F3 labels at their count's angle, leaders short) |
| A cancelled tween left its frame drawn, a layer hidden, and the audits stopped; an entry read as audited while a motion frame was on screen | found in review of `motion.ts` | `motion.test.ts` (cancel settles with nothing committed), `mount.test.ts` (pending while motion is on screen; after a cancel the DOM is the cold render and the entry is audited) |
| A failed view request never asked again, so one transient error withheld the series for the tab's life | found in review of `cache.ts` | `cache.test.ts` (fail, unmount, remount: asked again once) |
| First paint read inside the frame, before its paint | found in review of `MeasuredMount` | `mount.test.ts` (recorded only once the message after the frame is delivered) |
| An extra fonts generation, and a second layout, inside every first paint | found in review of `measure.ts` | `measure.test.ts` (fonts loaded at the first mount: no turn on `ready`) |
| An empty BAV holding; a check's figures with a float's tail or in exponent notation | found in review of `checks.ts` | `checks.test.ts` |
| No ellipsis check anywhere, and HTML text never checked for size or clipping | found in review of the audits | `domAudit.test.ts` |
| The card's Collapse at the left of its title row | found in review of `InstrumentCard` | `demo.test.ts` (the title row's order) |
| The card's Devanagari name set without a family, so in the UI face's fallback | found in review of `instruments.css` | `demo.test.ts` (every sized rule spells its four longhands; `.inst-deva` in `--font-deva`) |
| `grahaTick`, `rulerMark` and `drawLane` drawable only into the static layer, so a state mark could not use them | found in review of the kit | `ring.test.ts`, `lanes.test.ts` (each drawn over a base, dynamic) |
| A motion frame's mark written without its `<title>` | found in review of `MeasuredMount` | `mount.test.ts` |
| T-PERF's view switch with no p95 verdict, no check that a pending series is a named exception landing within its figure, and none that nothing moves when it lands | found in review of the e2e helpers | `instruments.mjs` `viewSwitch` (in each instrument step), `audit.test.ts` (`standsWhereItStood`; the registry's `viewRequests`) |
| T-IDLE watched before the last series landed, with no animation or pixel check | found in review of the e2e helpers | `instruments.mjs` `idle` (in each instrument step) |
| T-TRAD and T-LINK thinner than INSTRUMENTS §1.14: no regions or headers, no viewport check, no selection or inspector, hover never checked to select nothing | found in review of the e2e helpers | `instruments.mjs` `traditionManifest`, `linkBothWays` (in each instrument step) |
| The kit's chrome outside the card (the instant chip, the trial chip, the status item) never audited | found in review of the e2e helpers | `domAudit.test.ts` (`pageTextProblems`, which `auditInstrument` runs in the page) |
| A clipping box with no text of its own never checked: the rule line's `.inst-rl-what` cut its rung unseen, and the trial chip and status item likewise; the test's card was hand-written with the text in the box | found in review of the audits | `domAudit.test.ts` (the card rendered by `InstrumentCard` and `RuleLine`, `.inst-rl-what` narrower than its rung; the chips as they render; `domAudit` and `pageTextProblems` equal on the card) |
| T-AUDIT's themes named `light` and `dark`, which the harness's `setTheme` refuses: the first audit threw | found in review of the e2e helpers | `e2eHelpers.test.ts` (`THEMES` against the harness's own ids; `auditInstrument` driven with a `setTheme` that refuses any other) |
| A first paint after a view switch away and back timed from the mount's first render (an `<Activity>` keeps the state), so it read tens of seconds | found in review of `MeasuredMount` | `mount.test.ts` (hidden and shown under `<Activity>`: timed from the showing; hidden before its first paint: the time hidden left out; StrictMode: from the first render) |
| The switch away and back, the run with host B busy, the T-A11Y walk and the probe drag at the reduced heights each skipped without a word when a step left them out | found in review of the e2e helpers | `e2eHelpers.test.ts` (each required: a failing check names what the step left out; no probe is a named waiver) |
| `stateCoverage` a bare loop: no state required, nothing audited, measured or checked | found in review of the e2e helpers | `e2eHelpers.test.ts` (the four states required; each mode × state audited, measured, scanned under the unknown time, a check each) |
| `perf` waiting on the window it began in after each cold mount opened a new one | found in review of the e2e helpers | `e2eHelpers.test.ts` (every read from the page the cold mount returns) |
| No T-DIR helper: a wheel that turned against the chart style passed, since the e2e inverts each frame with its own registered direction | found in review of the e2e helpers | `e2eHelpers.test.ts` (`signTurn` on the kit's bezel; `tDir` fails an instrument that ignores the override, and one drawn against the direction it registers) |
| T-ANG and T-TIME measured but never failed: a tick 5° off and a boundary a day off passed the kit's audit and the e2e's `auditOnce` | found in review of the kit (2A-0 residue) | `audit.test.ts` (per frame: 0.01° and 1 s fail just over, pass at the bound; an F5 strand an hour late fails), `e2eHelpers.test.ts` (`auditOnce` fails on the registry's `angleErrMax` and `timeErrMax`) |
| The e2e counted frames by `frameMs`'s length, which stops at 600: T-IDLE read 0 frames under a drawing instrument | found in review of the e2e helpers (2A-0 residue) | `audit.test.ts` (`frameCount` past the window), `e2eHelpers.test.ts` (`idle` on a full window fails on the frames drawn; `perf`'s samples by the count) |
| `checkSeries` held a negative or NaN declared error that the series refuses | found in review of `checks.ts` (2A-0 residue) | `checks.test.ts` (−1, NaN, ∞ and 0.011 fail; 0 and 0.01 hold, as `angleSeries`) |
| The now pin registered by its stem alone (x ± 1), so a text that met its 7 px head crossed nothing; its overhang a literal 3 | found in review of `lanes.ts` (2A-0 residue) | `lanes.test.ts` (the registered outline is the drawn path, vertex for vertex; a text at the head crosses it) |
| A face that finished loading between a mount's first render and its subscription kept the fallback widths | found in review of `measure.ts` (2A-0 residue) | `measure.test.ts` (`loadingdone`, and `ready`, before any subscriber: the cache dropped, the generation turned) |
| A sub-millisecond trial offset read `Trial −0:00`, and a NaN one `Trial +NaN:NaN` | found in review of the bus (2A-0 residue) | `bus.test.ts` (whole ms kept; under 1 ms is no trial; NaN, ±∞ and over 6 h refused), `format.test.ts` (`offsetText` never `−0:00`) |
| Text cut down by its box (overflow hidden on a short box) never reported: the clip check read the width only | found in review of `domAudit.ts` (2A-0 residue) | `domAudit.test.ts` (`cardProblems` and `pageTextProblems`, both axes) |
| `Prefetcher.queued` and `current`, getters only the tests read | found in review of `cache.ts` (2A-0 residue) | `cache.test.ts` (the order and the one-at-a-time rule read from the requests started) |

## 16. The e2e helpers as built (INSTRUMENTS-PORT §4.12)

`e2eHelpers.test.ts` drives the helpers below through a fake `ctx` with the harness's surface, whose `setTheme` takes
only the theme ids the harness's does (read from `harness.mjs`). Every pass a helper asks of its step is required: a
step that leaves one out fails a check that names it, never skips the pass.

- **T-ANG / T-TIME** (`readMarks`, `checkFrames`): every element that names a frame is read from its drawn geometry at
  the points §4 names (a path at every `M` and `L` vertex; a path drawn with arcs, a sector, is unread and fails, as in
  the kit). A circular frame's error is an angle: |wrap180(drawn θ − frame(v))| in degrees, F3 included (its count is
  read for the message only, in [0.5, 12.5)). An F5 point mark is checked on both axes against the engine's `{t, lon}`;
  an F5 path at every vertex, its instant read from x (within the frame's window) and its longitude from y against the
  engine's longitude at that instant (`lonAt`), with the F4 tolerance (1 s) and the angle tolerance.
- **T-DIR** (`tDir`, `signTurn`): under five cases, North, South and East Indian with `display.wheel.direction` on
  `auto`, then North with `clockwise` and South with `anticlockwise` (each override against its style), set as a user
  sets them (the chart style by `ctx.setStyle`, the direction through Settings) and waited for in the stored settings,
  every circular frame the instrument registers turns on screen as I2 says: clockwise beside South Indian, anticlockwise
  beside North and East Indian, the override winning. The turn is read from the drawn angles of the frame's sign labels
  (`data-sign`, `data-circle`, §6) about its centre, each label at the centre of its rendered box: for each pair of
  labels next to each other in sign order, the angle from the earlier sign to the later is positive (SVG's y-down axes)
  where the frame turns clockwise; opposite signs are skipped, and two labels, a pair drawn within 1°, or pairs that
  disagree read nothing and fail. The direction a frame registers is read only to know that the drawing is the case's
  (the audits done, every circular frame registered in the case's direction), never as the turn; and each case turns
  the other way from the one before it, so a drawing not yet redrawn never reads as the next case's. The style and
  direction the step began with are put back.
- **T-PERF** (`perf`): at 1440 and 1280, first paint as the p95 of 20 cold mounts (`cold({ w, h })` opens a new window
  at that size and returns its page, from which every later value is read), scrub as the p95 frame time over 120 key
  presses, MORPH as the p95 frame time over the transition (each sample the frames recorded during it), each the
  median of 3 runs, and the drawing's node count, each checked against INSTRUMENTS §1.11:
  first paint ≤ 50 ms, a scrub or MORPH frame ≤ 8 ms, ≤ 2,500 nodes, with the 1-minute load average and the Electron
  process count beside. Each sample is the frames the span recorded, read by the registry's `frameCount` (the last
  `frameCount` − (the count before) of `frameMs`; the page's list is never emptied), and fails when it is empty or
  longer than the 600 `frameMs` keeps. (`viewSwitch`): at 1440 × 900 and 1280 × 900, 20 cold switches, and 20 more with another view's
  prefetch running on host B (`busyHostB`, required); each from the key press to the paint after the instrument's
  entry is made. Each run asserts p95 ≤ 150 ms; that every pending series at the paint is a named exception; that each
  named exception's series lands within its figure, timed from the first view request after the press
  (`__verify.viewRequests`); and that nothing moves when it lands: no `layout-shift` entry, and every element of the
  drawing that stood before the landing (texts at their anchor, marks by their box) stands where it stood.
- **T-IDLE** (`idle`): waits for the instrument's audits, for no `[data-pending]` series in its card, and for its
  audits again (the landing commits a new scene); then for 3 s nothing in the card mutates and no frame is recorded
  (the registry's `frameCount` does not move: `frameMs`'s length stops growing at 600, so it would read 0 frames under
  an instrument still drawing), 2 s in `document.getAnimations()` is empty, and two screenshots of the card 500 ms apart are byte-identical.
- **T-TRAD** (`traditionManifest`): at 1280 × 800 and 1440 × 900, the companion's regions by role and accessible name,
  its column headers, its checked segment, its width and visibility, captured before the port and asserted equal
  after; and at both sizes the companion and the instrument each in the viewport.
- **T-LINK** (`linkBothWays`): a hover on either side marks its counterpart and selects nothing; a click on the
  instrument and Enter on the companion, and the reverse, each select the key in both views and show it in the
  inspector.
- **T-AUDIT** (`auditInstrument`): at 1440 and 1280 in light and dark, set by the harness's theme ids
  (`parchment-light`, `parchment-dark`; the theme the step began in is put back); after a switch to another view and
  back (`away`, `back`, required); and at the reduced heights 1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800, where
  the card is audited, walked by T-A11Y (one Tab stop, then the focus sweep over the step's `keys`, required) and
  dragged by its probe (`drag`, audited again after it; an instrument with no probe names why in `noProbe`, a named
  waiver). Each reading (`auditOnce`) is the registry's problems (the page checks of §7 included), its `angleErrMax`
  within 0.01° and `timeErrMax` within 1 s (§7: every mark that names a frame, the ones no `checkFrames` lists
  included) and, outside the card, the kit's own chrome (the instant chip, the trial chip and status item, where
  drawn), read by `pageTextProblems` under §7's rules: none under 10 px, no ellipsis, no box that draws text cut,
  across or down.
- **T-STATE** (`noNoonValues`, `stateCoverage`): every view, segment and mode a package declares, under each of
  `labels=hi`, an unknown time, a polar place and reduced motion (all four required), is audited (`auditInstrument`),
  measured (`perf`) and, under the unknown time, scanned for noon values (`noNoonValues`), with a check per mode and
  state that it ran with no failure; the state is restored even when a helper throws.
- **T-A11Y** (`copyEqualsSpoken`): the clipboard holds the spoken list line for line, and the button reached
  `copied`.
