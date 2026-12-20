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
| Text widths (digit-normalised, fractional, font generations; the UI and the Devanagari family; a word space) | `instruments/kit/measure.ts` |
| The fit ladder's rule, with no DOM (a model the node program typechecks imports it) | `instruments/kit/fit.ts` |
| The page's globals and element methods that motion and keys read, typed by their shape | `instruments/kit/page.ts` |
| The rule line's data (`RuleTag`, `RuleLineProps`) and its fit ladder (`ruleLadder`), with no DOM or JSX | `instruments/kit/rule.ts` |
| A pending series' words (`pendingText`), with no DOM or JSX | `instruments/kit/pending.ts` |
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
| Rule line, Withheld, PendingSeries, InstantChip, Copy as text, key-cap button | `instruments/ui/{RuleLine,Withheld,PendingSeries,InstantChip,CopyAsText,CapButton}.tsx` |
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
  render of the committed state. A layer's marks are keyed by what they are, never by their place (`markKeys`): the
  mark's kind, class, data and frame value, and a key met again takes its occurrence; so a mark entering or leaving a
  layer (a period scrolled into view, a `]` press) leaves every other mark's node unwritten, where an index key gave
  each later node its neighbour's class, data and title (S18-layers-b2fix2/3: the river's rows-on scrub wrote 1,823
  nodes). Hit targets are transparent shapes of at least 24 × 24 px over thin marks (a thin mark
  gets a hit area, never a fatter mark). A target is a box, grown to 24 × 24 px about its mark (`hit`); its focus ring
  is the box's edge, or, for a target given its mark's closed outline (`hitOutlined`, e.g. a sector's `sectorD`), that
  outline: a `<path class="inst-hit-ring">` after the box, `aria-hidden`, with no pointer events, stroked while the
  box has keyboard focus (the box's own stroke then off). The box stays the hit area the audits read. A ring crosses
  no text of the drawing: its line, 2 px wider each way, meets no text's box but the target's own, which the ring
  holds whole (IN-karaka §12; T-A11Y's `focusSweep` reads it, §16). A text whose box lies exactly 2 px from the ring's
  line only touches the grown line and is clear (S9's question, wave 3), as a stroke that only touches a text's box is
  no crossing (§7): the sweep's test is strict. A target may carry a `title` (`titleHit(key,
  title)`; S15's request, wave 3): a pointer's words for it, drawn as the target `<rect>`'s `<title>` child (an SVG
  `title` attribute shows nothing), so a target laid over a text whose words a pointer reads (the Orrery's cell over its
  numeral and nakṣatra name, IN-orrery §5) still shows them. The `<title>` children a host's `hitProps` returns are
  kept where the scene gives the target no title, and a target titled both ways throws (review 1 of wave 4: the
  kit's child replaced the host's, and every kāraka change mark and strata cell lost its tooltip; a host titles its
  targets with `titleHit`). For assistive technology the `<title>` is the target's description (SVG-AAM: a title
  the name did not use, the name being the `aria-label`), heard after the name; where it repeats the label the kit
  sets an empty `aria-description`, so the name is heard once (the app's Chromium, Electron 45: name `AmK change`,
  description `AmK change` without it, none with it), and a host's own `aria-description` replaces it. The canvas layer of INSTRUMENTS §1.11 is not built: no
  instrument has been measured over 2,500 nodes.
- The `<svg>` is a `group` named by the instrument (`label`), with an optional `aria-roledescription`
  (`roleDescription`, e.g. `viṃśopaka strata`, T1-04), described by the card's spoken list (§11). The shift group is
  `aria-hidden`: its marks and texts are not read a second time, in scene order, before the hit targets; the hit
  targets (each with its `aria-label`) and the description carry every fact.
- **Grid.** A drawing whose targets are a table's cells (T1-05's Kakṣyā Field, 12 signs × rings) is mounted with
  `grid`: the `<svg>` is then a `grid` (still named, role-described and described as above), and its hit targets are
  grouped by their `row` (`hit` and `hitOutlined` take it; `HitTarget.row`) into one `<g role="row" data-row="<row>">`
  per row, the rows in the order of each one's first target in the scene and a row's targets in scene order (its
  columns: the layout lists a row's cells in column order). Each grouped target is a `gridcell`, whatever the
  instrument's `hitProps` give it; its outline ring (`hitOutlined`) follows it inside the row. A target with no row is
  drawn after the rows, outside every one, and the page checks report it (§7). Without `grid` the targets are flat in
  the hit layer, as before, and `row` is not read. The roving focus, the keys and each cell's name stay the
  instrument's (§11).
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
- `kitMeasure(text, size, weight, family)` measures in the UI family (`ui`, the default) or the Devanagari family
  (`deva`, `--font-deva`); the cache's key holds the family. An SVG text in Devanagari keeps its size (base.css
  `svg [lang='sa-Deva']`); an HTML run under `[lang='sa-Deva']` is set at `DEVA_EM` (1.1) times its text's size, which
  its caller passes.
- The probe is an SVG `<text>`, which drops a lone space and a space at either end of a text (`kitMeasure(' ')` is 0).
  `wordGap(size, weight, family)` is a word space's advance (`0 0` less `00`); the rule line's width of
  `Rule · <what>` adds it for the space that starts its second run.
- The fit ladder's rule (`fitLadder`: the first option whose fractional width is within the room to 1e-9 px, else −1)
  and `DEVA_EM` live in `kit/fit.ts`, which needs no DOM, so a model the node program typechecks imports them (S13's
  `yoga/model.ts` sizes its caption's Devanagari runs by it); `kit/measure.ts` re-exports both.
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
  partial set, and they are counted (`ringLabelsDropped`); an instrument that draws the bezel names a band left
  without its labels in its card's note, title, spoken list and Copy as text (SCOPE C21; no instrument of this pass
  draws the bezel). Names 18 px wide at 10 px fit the nakṣatra band from about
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
- **F6 ruler**: `ruler` draws 0–30° with ticks every 5° (labelled every 10° by default: `0°`, `10°`, `20°`, `30°`; or
  every 5° with `labelStep` 5, the Kāraka Ladder's axis, T1-07) and minor ticks at 1° where 1° ≥ 4 px; every tick and
  mark is registered for T-ANG.
- **pack1d** (prototypes 04, 07): labels on one axis keep their order, stand at least `gap` px apart, each as close to
  its anchor as the others allow (crowded runs centred on the mean of their anchors, clamped to the bounds); a label
  moved from its anchor gets a leader that ends 2 px short of its box. Labels that cannot fit in the bounds are
  left out from the end that is lowest priority and returned (`dropped`). A label left out is never dropped silently
  (SCOPE C21): the caller lists each in words in its card's note, and its title, spoken list and Copy as text name it,
  as T1-09's badges and T1-03's contacts are.
- **The note of what was left out** (`kit/leftOut.ts`; SCOPE C21, C64): one lead, `Not drawn for want of room`
  (`LEFT_LEAD`), and one fit ladder for every instrument's note (`leftOutRungs`): the words (`Not drawn for want of
  room: <a>; <b>`, `leftOutText`), `N not drawn for want of room`, `N not drawn`, and last `+N`, the compact rung, its
  figures in the display's numerals. A host joins the rungs to its own caption or note rungs as it lays its note out;
  whatever else gives way, `+N` stays drawn (`leftOutAt`: the first rung that fits, else `+N`, never none), so the
  note is never invisible; where even `+N` has no room beside the host's shortest rung, the host takes the room from
  its own words, never from `+N`. Wherever a shorter rung than the words stands, the note's title is the words
  (`leftOutText`), so a pointer reads what is left out; the spoken list and Copy as text name it too (C21).

## 7. Audits and checks (A7; INSTRUMENTS §1.3, §1.9)

- Every instrument registers `window.__verify.instruments[id]` beside `__chartVerify`:
  `{texts, strokes, overlaps, clipped, crossings, small, angleErrMax, timeErrMax, counts, frames, frameDefs, frameMs,
  frameCount, nodes, firstPaintMs, firstPaintFrom, firstPaintSeq, problems, pending, noon}`
  (`registerInstrument(id, audit, {nodes, problems, frames})`; `frameDefs` are the scene's frames by name, which the
  e2e's `valueOf` inverts on its own). `firstPaintFrom` says what the first paint was timed from: `mount` (a drawing
  laid out from its first render) or `show` (an `<Activity>` that showed a drawing again, timed from the show; null where
  the drawing does not say); `firstPaintSeq` counts the page's first paints, so a newer first paint is a larger number
  (review 2: a re-show timed as a cold mount; T-PERF, §16). `overlaps`, `clipped` and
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
    other undersized target's circle); in a grid drawing (§4), no hit target outside a row (`grid: <key> is in no
    row`); no ellipsis, in the drawing or the card around it (a literal U+2026 in any text,
    or a box whose `text-overflow: ellipsis` is shown). The card's HTML text outside the drawing (the title row,
    the note, the rule line, `Withheld`) is checked too: none under 10 px as rendered (each text at its own element's
    size), and no box that draws text cut: a box whose content overflows it across (`scrollWidth > clientWidth`) or
    down (`scrollHeight > clientHeight`) and whose subtree draws text clips it where its `overflow-x` (across) or
    `overflow-y` (down) is not `visible`. The cut is read on the box, never only on an
    element with text of its own: the rule line's `.inst-rl-what` clips the inline spans its rung is written in, and
    an inline box has no scroll width. Text inside `.visually-hidden` (the spoken list, the rule line's whole rule) is
    not drawn and is not checked for size or clipping, nor counted as a box's drawn text.
  - `+N` after a figure (SCOPE C86; `kit/audit.ts` `plusAfterFigure`, fed by `ui/domAudit.ts` with the drawn texts of
    the drawing and of the card's HTML): a drawn `+N` note (§6, `leftOutRungs`' last rung: `+` and whole digits, Latin
    or Devanagari, a word of its own) is a problem where the nearest drawn text before it on its line ends in a
    figure (Latin or Devanagari digits), its trailing spaces and `·` separators set aside, so `… 3 ⇄ 12 · +1` reads as
    no addend. The text before it is the same text's words before the `+N` where it has any (`12 · +1` fails, `lead
    there · +1` passes); else the nearest other drawn text whose last line ends at most 2 em (the `+N`'s size) left of
    where the `+N`'s text begins (or 0.5 px past it: two adjacent texts' boxes, rounded) and whose box holds the `+N`
    text's vertical middle (on the same line, so on its baseline). A `<text>` of the drawing is read at its box; an HTML text at the boxes of its first and last lines (a
    `Range` over it); a text with no box is not drawn and is not read, nor is text inside `.visually-hidden` or
    `[hidden]`. The host fixes its own ladder where the check fires: a rung that ends in a word, or `N not drawn`
    (C86); `+N` stands everywhere else (C64).
  - `frameMs`: the times of the last 600 frames (§4: each scene's script and layout, and each motion frame's, §8);
    the e2e takes the p95 of the frames of its scrub or its MORPH, and an empty sample fails, never reads as 0 ms.
    `frameCount`: the frames recorded since the entry was made, never capped. Once `frameMs` holds 600 its length no
    longer grows, so the e2e counts the frames of a span by `frameCount` (T-IDLE: none in 3 s) and takes a span's
    times as the last `frameCount` − (its count before) of `frameMs`, never by the list's length, and never by
    emptying the page's list. A span of more than 600 frames cannot be read whole and fails its check (T-PERF reads
    every frame of a scrub or a MORPH), never a p95 of part of it.
  - `noon`: under an unknown birth time, the instrument passes the kit's `noonScan(chart, angleFmt(display), script,
    mode)` to its mount (§9); the e2e's `noNoonValues` reads it here.
- **Checks** run on engine output before drawing and fail closed: the drawing is replaced by `Withheld` (`Instrument
  withheld: <the check's words with its numbers>. The table below is the engine's output.`), and the companion stays
  as it is. The closing sentence names the companion as it is: where the companion is one table, the host gives its
  place (`companionWhere`: `below`, `beside`, `above`) and the kit writes `The table <where> is the engine's output.`;
  for any other companion (charts, a card, a chart and a table) the host gives the whole sentence
  (`{ sentence: 'The three charts above are the engine's output.' }`), so no companion is called a table that is not
  one (S12's request: `The table above (the three charts) is …`). The type `WithheldCompanion` holds that rule:
  `'below' | 'beside' | 'above' | { sentence }`, so the typecheck refuses any other place (narrowed once S17 and S13
  passed their sentences; it took any string before). The sentence's words are tagged for their scripts (`ScriptTxt`,
  §11). The rule line's right side lists each check's label followed by a check icon, or a cross icon and the
  failure in its `title` (`SAV sum 337`, `7 BAV totals`), with `holds` or `fails` for a screen reader: the bundled
  faces have no Σ, ✓, ✗, → or ≤, so the rule line, the spoken list and Copy as text use none of them
  (`SAV sum 337: holds`). What a screen reader hears of a check (`text`, and `checkSaid`, its words without `holds`
  or `fails`) says its degrees in words, as DESIGN §6 asks of every spoken degree (`spokenAngles`: `Lagna within 0.01
  degrees: holds`; review 2: `Ke = Ra + 180°: holds` was heard as glyphs), and may name what the label abbreviates
  (`Ketu = Rāhu + 180 degrees` for `Ke = Ra + 180°`); the rule line hides the label's glyphs from it and sets these
  words beside them. A setting a check names in its words is named as the Settings catalogue words it, never by its
  code (review 2: `under bavVariant bphsLiteralText`): SAV's failure reads `expected 335 over 12 with Bhinnāṣṭakavarga
  tables set to BPHS literal text`. The kit's checks:

  | Check | Holds when |
  |---|---|
  | SAV | the sum over 12 signs = `ashtakavarga.expectedTotals.sav` |
  | BAV | each of the seven rows (Su, Mo, Ma, Me, Ju, Ve, Sa) is present in both the engine's `bav` and `expectedTotals.bav`, has 12 signs, and sums to its expected total (an empty or partial table fails) |
  | Kakṣyā | 96 slots per ring; marks per ring = that ring's BAV total |
  | Nakṣatra | 27 sectors, 108 pādas |
  | Karaṇa | 60 cells, 8 Viṣṭi |
  | Viṃśottarī | the MD years sum to 120 (within 1e-9) |
  | Viṃśopaka | the scheme's weights sum to 20 (within 1e-9); its label `weights sum to 20` (a failing sum written in its place) |
  | Nodes | Ketu = Rāhu + 180° within 1e-9° (heard `Ketu = Rāhu + 180 degrees`) |
  | Lagna | drawn angle within 0.01° of the frame's angle of `lagna.lon` |
  | Series | the engine's series is not refused (§3), and its declared `maxErrorDeg` is a size (a finite number, ≥ 0) and ≤ 0.01: `checkSeries` and `angleSeries`/`scalarSeries` hold one rule (`maxErrorOk`), so a negative or NaN figure fails the check as it is refused by the series |
  | Grid | every engine boundary on a fixed grid lies within 1e-6″ of a whole division (a grid point) of its grid (§9) |

  A check's figures are never a float's tail and never in exponent notation (`format.ts` `decimalText`, `sigText`):
  a sum that fails Viṃśottarī or Viṃśopaka is written to 10 decimals with trailing zeros dropped (`MD years
  119.9999999`: enough to show any miss over the 1e-9 the check allows, never `120` for a sum that fails), a Nodes
  failure in arc-seconds to 3 significant figures (`0.00000364″`, `2.84″`, `1230″`), and a Lagna failure in degrees
  to the fewest significant figures, from 3, that print it over the 0.01° allowed (`0.0200°`, `0.01004°`; review 1 of
  wave 3: `toFixed(4)` said a 0.01004° miss as `0.0100°`, the bound itself), or `more than 0.01°` within 1e-9° of the
  bound. All checks, `gridCheck` included, live in `checks.ts`.
- **Deferred (SCOPE C26): an audit of a stroke laid along another stroke of equal ink** (S11's request: a staircase
  drawn on a rule reads as one line). No precise method was found. Two registered strokes of one ink that share a
  run of pixels are often the design (a level line meeting a step top, a lane's outline on its boundary, a spoke
  under a ring), so a test of collinear overlap cannot tell the defect from the drawing without the instrument's
  intent, and a heuristic would fail drawings that are right or pass ones that are not. Until a precise method turns
  up, each view's e2e holds its known cases (the Kāraka Ladder's staircase, IN-karaka).

## 8. Motion (A2; INSTRUMENTS §1.6)

- Tokens: `--dur-shift: 320ms; --dur-morph: 480ms; --dur-explain: 480ms;` beside the four existing durations; both
  reduced-motion rules (the OS preference unless the setting says off, and the setting) set all seven to `0ms`.
- `kit/motion.ts` reads the duration and the easing from computed style when each tween starts, so the setting and the
  OS preference are one source. A 0 ms tween commits its final frame synchronously and draws no frame (not the frame at
  p = 1 either).
- **The motion layer** (`MotionLayer`, the handle `MeasuredMount` gives through its `motion` ref):
  - `draw(frame)`: an in-between frame, its marks and texts drawn into the `motion` `<g>`; the layers it stands in for
    (`replaces`, the dynamic layer by default; any of `static`, `dynamic`, `text`) and the texts it names (`hideTexts`,
    by id) are hidden while it is drawn. A text or a mark of a frame may carry an opacity in [0, 1] (a cross-fade, a
    MORPH's leaving column, a focus ring's fade);
  - `shift(t)`: SHIFT's one `<g>`: a translation (`{dx, dy}`) or a rotation (`{deg, cx, cy}`) of the drawing's shift
    group (its static, dynamic, motion and text layers; the hit targets and the overlay stay), `null` to remove it;
  - `settle(commit)`: the end of a tween. `commit` sets the target state (synchronously, never in a transition) and the
    mount re-renders itself in the same batch, so one React commit draws the target (or, when the state was already the
    target, nothing new); that commit's layout effect empties the motion layer, shows every layer and removes the shift
    transform, so the target's DOM and the cleared layer reach the screen in one frame and nothing between flashes. A
    `commit` may write an external store (`useSyncExternalStore`): React renders the store's sync-lane update and the
    mount's default-lane re-render pending with it in one pass (React 19 takes every pending lane of `SyncLane`,
    `InputContinuousLane` and `DefaultLane` together), so it is the same one commit;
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
  A scale SHIFT (C97's transform tween of the static layer alone, for the River's zoom) is 2B work (SCOPE C104): the
  kit's `scaleShiftTween`, `axisScale` and the motion layer's `scaleStatic`, built in wave 4, had no caller and are
  removed (no dead code); the River's zoom lays its scene out at each frame until then, and its rows-on misses are
  IN-river's known limit.
- Every tween is interruptible: a new target starts from the frame on screen. Its last frame is the target itself (not
  an interpolated value): the first frame at or past its duration draws the target (`draw(to)`: a verb's `frame(to)` on
  the motion layer, the shift to `to`, a cross-fade's new text at 1 and the old at 0, or a drawn state set to `to`, as
  the river's zoom sets its window), and the next frame commits it to React state, so the frame at p = 1 stands on screen for one frame before the commit, and the DOM after motion is
  the cold render. A frame at p = 1 that is not the cold render's picture is the jump the commit would make (T-MOTION
  compares the two, §16). `cancel` stops a tween where it is (the frame at p = 1 too) and settles with nothing
  committed: the motion layer is emptied, every layer shown, the shift transform removed and the audits scheduled again
  in that settle's commit, so the DOM is the render of the state as it was committed, never a frame left standing.
- The registry counts the tweens on the page (`window.__verify.motion`, `recordMotion` in kit/audit.ts): `running`, the
  tweens begun and neither committed nor cancelled; `final`, those whose frame at p = 1 is on screen, its commit due at
  the next frame. A 0 ms tween is counted in neither. The e2e reads them to shoot the frame at p = 1 (§16).
- Following now: at most once a minute, a re-sample without motion.

## 9. Formatting (DESIGN §2.2; R-K)

- Angles are truncated (`5°38′27″`) and negative values carry U+2212, through `planetFacts` `angleText` /
  `angleSpoken`, the views' own angle formatter (it follows the display's angle format and numerals, so an instrument
  and its companion print one form, T-EQ), re-exported by `kit/format.ts`; the kit adds no second formatter. The
  spoken form's digits are its rule's numerals as the printed form's are (`६ degrees २८ minutes`; SCOPE C173(a): until
  the fourth detail-QA fix pass `angleSpoken` wrote Latin digits under every setting, and the Orrery and the Kāraka
  Ladder converted its words themselves), so the noon scan's word forms in a Devanagari rule are the words the page
  says. Dates go through `model/time` and `model/format` directly: the instant chip's `fmtDateTime` in the display's
  date format (ISO by default) and zone, as the time bar beside it, and a lane's `yyyy-mm` by `isoMonth`; a wrapper
  would add nothing. Both differ from INSTRUMENTS-PORT §4.1's file list, which names `model/format.ts` for angles and a
  date wrapper; the amendment is requested (§14).
- **A check's figures** (§7): `decimalText(x, d)` writes at most d decimals with trailing zeros dropped and
  `sigText(x, n)` n significant figures, both with U+2212 for minus and never in exponent notation.
- **Grid boundaries** (R-D): a boundary of a fixed grid (sign 108,000″, nakṣatra 48,000″, pāda and navāṃśa 12,000″, a
  D-n part 108,000/n″ when that is whole) is written from integer arc-seconds (`gridBound`), never by splitting a float.
  `gridCheck` (`checks.ts`) holds every engine boundary on its grid, printed or not (an engine longitude more than
  1e-6″ from the nearest whole division of its grid, a multiple of the grid's step in arc-seconds, fails the `Grid`
  check).
- **Unknown birth time** (R-K): a graha's longitude (`lonShown`, `lonSpoken`) follows the Grahas table's one rule
  (PlanetTable `DayRange`, from `unknownTime.arcs` through `arcShown`): its day path (`Cn 16°28′ to Cn 28°23′` in
  text; a drawing joins the ends with the shared SVG arrow, and U+2192, which the bundled faces lack, goes only in a
  `title`) or, where it stations in the day, its range (`Le 9°05′–Le 9°12′`), each end in the sign it is shown in
  (`shownSign`), wherever the two ends print differently in the format given; one value only where they print alike
  (a graha that moves less over the day than the format shows: Saturn on 1980-01-10 at Chennai moves 0.4′ and reads
  `Vi 3°26′ to Vi 3°25′`, not its noon `Vi 3°26′`; a station day's `Vi 6°51′–Vi 6°51′` reads `Vi 6°51′`). No 1′ gate
  decides it. `lonSpoken` says what `lonShown` prints, in the chart's words (U2 §2, labels.ts `dayPathSpoken`): `from
  Karka 16 degrees 28 minutes to Karka 28 degrees 23 minutes over the birth day`, `between … and … over the birth
  day` where it stations. Its rule is the kit's printed one, not the chart's: the chart speaks a day path only from 1′
  of travel (`PATH_MIN_DEG`) and below that a degree with `(degree varies with birth time)`, while an instrument
  speaks two ends wherever it prints two, so what is heard of a card is what it shows (T-EQ within the card). The
  words are one (W17); the gate differs because the chart's spoken form follows the chart's drawing and the kit's
  follows its own text. No instrument calls `lonSpoken` yet; the Strands' spoken Moon range is to (§14). Its daily motion is never a longitude path and never the working moment's speed: it follows SCOPE C15's
  one rule, `planetFacts.cellVaries(chart, p, 'mot')`, read here and never decided again. Where that holds (every
  graha but the mean nodes, Jupiter and Saturn on the slowest day and a station day included) the motion prints
  `undetermined` (R-U, the shared form, `vargaView.UNDETERMINED` with its title, as the Grahas table's Motion / day);
  where it does not (the mean nodes under `core.nodes.type = 'mean'`) it prints as known (`motionText`). The kit writes
  no motion of its own: an instrument that prints one prints the table's cell. A graha that moves 1′ or more over the
  day (`dayArc`, a drawing's threshold, not the text's) is laid out by every kit primitive that places it as a range
  (two edges and the band between, or an arc), never a point.
  The Lagna and the lagnas computed from the time of birth (`specialLagnas`: Horā `HL`, Ghaṭī `GL`, Bhāva `BL`, Śrī
  `SL`, Prāṇapada `PP`) turn through the whole zodiac in a day and have no day path: their working-moment positions are
  never shown as known either. The scan holds their six position forms (`NOON_FORMS` without the motion), each under
  the point's code (`NoonPoint`: a graha, `As`, or one of these).
  **The distance from the Sun and a war's separation** (S17's request, wave 4 review 1, still open in wave 5: before
  U3's fix the Grahas table's C title printed `angleText(dignity.combustion.<P>.distanceDeg)` and its Yd title the
  war's `angleText(separationDeg)` under an unknown time, and the scan, which held neither figure, passed them). Each
  is a figure of the working moment: it moves with the two longitudes over the day, and the chart gives no day range
  of it (the Inspector's From Sun range is a request of its own). The scan holds each in its seconds form and in
  words (`FIGURE_FORMS`: `distance from the Sun D°MM′SS″` and `distance from the Sun words`, `war separation D°MM′SS″`
  and `war separation words`; the forms `angleText` and `angleSpoken` write with no unit given), in every angle rule
  the scan is built in, under the graha's code: the distance for every graha the engine gives one for but the Sun
  (its own distance is 0 all day, a known value), and each war's separation (`dignity.yuddha`) under both its
  grahas. The minute forms are not held. With no day range, the kit can neither remove a printed range's ends nor
  tell a minute that prints alike all day, and a minute figure near 0 reads as any such figure the page writes:
  Śukra stands 0°00′03″ from the Sun at the reference chart's working moment (Chennai, 23 August 1987, local noon),
  and its distance runs from 0°00′ to 0°08′ over that day (pyswisseph, hourly samples). A host that prints a minute
  form of either figure under an unknown time holds it in its own tests (the Inspector's Yuddha row:
  `test/ui/instruments/bhavesha.test.ts`, `U3 request, the Yuddha row`).
  `noonFindings(text, chart, f, script, mode)` scans a text (an instrument's spoken list, Copy as text, inspector rows)
  for the working moment's value of a graha in each format, `D°MM′`, `D°MM′SS″` and degrees and minutes in words, its
  longitude in sign or absolute and its signed motion (ten forms, `NOON_FORMS`), after removing the day paths and
  ranges the kit itself writes, in figures and in words; any finding fails T-STATE. A position form is scanned for
  every graha whose value in that form prints differently at the day's two extremes (`arc.lo`, `arc.hi`; the printed
  form is monotone between them), so the seconds forms of Jupiter and Saturn, which change over the reference chart's
  day though their minutes may not, are scanned, and a form that prints alike all day is a known value and is not. The
  four motion forms are scanned for every graha where `cellVaries(chart, p, 'mot')` holds, whatever its day path; the
  mean nodes' motion, printed as known, is not. An end is removed only where no digit follows it (an end is written to
  the minute, so `Vi 3°26′` inside `Vi 3°26′07″` is part of a seconds figure, which the scan still reads).
  `noonScan(chart, f, script, mode)` is the data of that scan, the forbidden values with their graha and form and the
  end texts removed first, in the display's angle rule `f` (`angleFmt(display)`: its rounding, seconds decimals and
  numerals), the sign abbreviations' script and the label mode. A caller that passes no format, script or mode gets the
  scan in every one of them (both numeral systems; truncated to 0, 1 or 2 decimals of the second, and rounded; both
  scripts; every label mode), so a scan is never built in one numeral system while the page writes another (Kakṣyā,
  Strands, the River and the Strata passed none, and a Devanagari `Mo २२°२५′` went unfound); the display's own rule is
  the exact scan, and every instrument is asked to pass it (§14). The instrument passes the scan to its mount
  (§7, the registry's `noon`) and the e2e's `noNoonValues` scans the page with it through its own `scanNoon`, which
  `format.test.ts` holds equal to `noonFindings` (a graha that moves 1′ to 2′ over the day, whose noon value often
  reads as an end of its own path, included). Under the unknown time `stateCoverage` scans every declared mode twice,
  in the display's numerals and again under Devanagari numerals (set through Settings, then put back), so an
  instrument's registered scan is held to the numerals the page writes. The second pass runs only once the stored
  numerals say Devanagari, a check of its own (review 2: a switch that did not take ran a second Latin pass under
  the Devanagari name), and the numerals are checked put back after it; the harness's `setNumerals` itself fails a
  check when the stored numerals are not the ones it set after 3 s. A value written with the shared varies mark is not shown as known (R-K,
  W14, W16): `noNoonValues` leaves out a `.vy` part that holds the varies words (`varies with birth time`, planetFacts
  `VARIES_SR`), as the inspector writes its values under an unknown time. It reads each element's text with the `title`
  and `aria-label` of it and of every element inside it (a hit target's label is spoken), and a finding names its
  scope and the innermost element that writes it.
  **Instants the birth time moves** (W8, R-K; review 2 of wave 3: the River printed each mahādaśā and antardaśā start
  to the month as known, `Ve 2011-10`, while each could move −56 d / +48 d over the picked seed's span, and the scan,
  which held no date, passed it). A date a host prints that an unknown birth time moves (a period's start) is the
  scan's second kind. The host gives each as a `NoonInstant`: `what` it is (`Ve mahādaśā start`, a daśā level in lower case: SCOPE C46), the working instant
  `at`, and the `earliest` and `latest` it can be over the span it names (W10: a picked seed's), all from the engine;
  and its own date format `print` (the River's `yyyy-mm`). `noonInstants(xs, print)` keeps each whose `earliest` and
  `latest` print differently (a date that prints alike at both ends is known to the precision shown, and is shown
  plain: W8), with its working form `print(at)` and the two forms the kit writes for its range: `instantRange`
  (`2011-08 – 2011-12`, the en dash spaced as the Daśās table spaces a seed's range: unspaced it reads into the
  dates' hyphens) and `instantRangeSaid` (`between 2011-08 and 2011-12`). The instrument registers them as the
  scan's `instants` (`{ ...noonScan(chart, …), instants: noonInstants(xs, print) }`; `noonScan` gives none).
  `scanInstants(text, scan)` removes the scan's ends and each instant's two range forms, then finds a working form that
  stands alone (no digit on either side) and is not followed by the spoken varies mark (`VARIES_SR`: `2011-10, varies
  with birth time`); in the page, a `.vy` part that holds the varies words is left out before it, as above (an SVG
  `<text class="vy">` whose `<title>` holds them included: the host draws its dotted rule). `noNoonValues` runs it
  over the same texts as the positions, with a check of its own wherever the scan holds an instant, and a finding
  names the instant and the element that writes it. A host that prints such a date without a mark therefore fails
  T-STATE once it registers the date; registering every date the birth time moves is the host's acceptance item (§14).
  The River registers its mahādaśā and antardaśā starts (`BhavaRiver.tsx`, S18's change of review 2 of wave 4, through
  `noonInstants`, which writes each range with `instantRange` and `instantRangeSaid`) and draws each one the span
  moves in the Varies mark, titled `Starts between <earliest> and <latest> …` (S18, §14). No other host prints a date
  the birth time moves.
  **Texts of the view instant** (S15's request, wave 3: under an unknown time the Orrery's readout of the Hora Lagna
  at the view instant printed `5°19′`, which the birth day's noon value also prints, and the scan read the coincidence
  as a noon value). `noonScanAt(scan, viewTexts)` sets aside the texts an instrument writes for the instant on screen,
  not for the birth chart (a readout of that instant, whole), as the scan's ends are set aside, so a value of the view
  instant that happens to print as a noon value is not found; the e2e reads them as ends and needs no change. An
  instrument names only texts it writes for the view instant, never a value of the birth chart.
  **Values of the page's instant** (SCOPE C166; detail-QA round 2, r2-9: the Transit companion's Jupiter `Le 2°44′`
  at the page clock's minute printed as the birth day's noon Lagna `Sc 2°44′` prints, and the scan failed every check
  of the day). Where the scan finds matches and the active tab follows now (the time bar draws no `.inst-instant`
  chip, §10), `noNoonValues` asks the engine (the bridge's `computeChart`, a UTC clock reading at each minute's start,
  the active chart's place, the stored settings) for every graha at each page-clock minute from the one before the
  scan began to the one it ended in; `instantTexts` writes those positions in the scan's six position forms under the
  display's angle rule and numerals, and a match that is one of them is set aside, each in a note naming the graha,
  the minute and the form. A lagna of the instant is not among them (it hangs on the host's place). Where the tab's
  instant is set, or the engine refuses, nothing is set aside and a note says why.

## 10. Selection, instant, tolerance and per-tab state (A6; R-Q)

- **Focus object**: `ChartTab.selection` and `ChartTab.period`, through the workspace's setters. The kit adds no second
  selection.
- **Bus** (`kit/bus.ts`, `useSyncExternalStore`), one state per chart tab (the tab id carried in `idPrefix`):
  `instant: JdUt | 'now'`, `trialOffsetMs` (only the Sandhi ladder writes it), `place` (the observer place picked in
  the Transits view, `setPlace`; null for none picked, where a view shows the display's home place, else the
  birthplace; an instrument that computes at the observer's place, the Kakṣyā Field's sky, follows it), `open`
  (instrument card states), and per instrument `{segment, x, reference, zoom, window, mode}`. Switching to another
  view or tab and back restores them; they never cross tabs; a new tab starts at the defaults (`instant: 'now'`,
  `trialOffsetMs: 0`, no place picked, nothing open, no per-instrument state); closing a tab drops its state. `toNow(tab)` is what `N` does.
- **The instant's span** (SCOPE C90): `setInstant` holds a tab's instant to the transit chart's span,
  [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT (`INSTANT_MIN`, `INSTANT_END`, from `CIVIL_DATE_MIN` and `_MAX`), so
  every writer is bound and every number a tab holds has a transit chart (C90's reason). The instant is read to the
  millisecond (`instantInRange`: `instantMs`, src/shared/format.ts, against `Date.UTC` of the two bounds), as
  `transitInput` dates the transit chart, never as the raw JD (IR-SU Request 23: the raw bound took the 12
  representable JDs less than 0.5 ms below 2399-12-01 00:00 UT, which read as that instant and whose chart is refused,
  and refused the 12 below 1800-02-01 00:00 UT, whose chart is served). `'now'` is always taken, whatever the clock.
  The bound's cost (the ends of a local day, the River's boundary steps, the Strands' gaps) is stated in IR-SU
  Request 14's *Cost*. A move outside it (or to NaN or ±∞) is refused: the instant stays, the listeners of
  `onInstantRefused` hear the tab, and it returns false. The status item (`InstrumentStatus`) announces
  `DATE_RANGE_MESSAGE` for each refusal, after the task that refused it, so the message is what the app's one live
  region says (250 ms, the last call winning) even where the writer announced words of its own in that task (review 1
  of wave 4: the River, the dial, the Strands and the Pañcāṅga view each announced the refused instant). A writer
  reads the return: on false it moves nothing (no window, no date, no focus) and says nothing of its own.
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
  steppers), `Copy as text` and `Collapse` at the far end, each button 24 × 24. **Every control in the head is 24
  high** (its segments, steppers, selects, fields and buttons; T-AUDIT reads each within 0.5 px, §16). A segmented
  control in the head is the prototype's `.ic-h .seg button` (review 2: it stood 1 px proud of the buttons at top and
  bottom): the app's control is 24 px options in a track with 2 px padding, and in the head the track's block padding
  is dropped, each option's 24 px hit target kept, and the raised plate of the option chosen drawn 2 px inside it, so
  it reads 2 + 20 + 2. A select in the head (the River's bhāva X) loses the app field's 28 px floor and its block
  padding: 1 + 22 + 1, its words on a 22 px line (review 1 of wave 3: it stood 2 px proud of the segmented control
  beside it); body = card − 76 (607 px at 683); gap 6;
  rule line 18 (400 10 px `--text-3`, baseline 13). **One title baseline** (SCOPE C58): the expanded card's title
  stands on the host cards' title baseline by construction: its line box starts `--inst-title-top` from the card's
  top (10 px, the host panels' top inset, by default; the card's 12 px top padding and 28 px row stay, C12) and takes
  the strut of the host's title through an empty inline box in the UI face (`--inst-title-strut` on
  `--inst-title-line`, 19/24 by default: the Aṣṭakavarga and Ṣaḍbala lead titles, 29 px in), the title's runs and the
  Devanagari gloss on its baseline. The note stands on that baseline too (S10's and S12's requests, wave 3: centred
  in the row, the note's `+1` stood 1 px below the title's baseline at 1280): its line box starts where the title's
  does and takes the same strut through an empty inline box, so its runs sit on the strut's baseline as the title's
  do. A host whose card titles stand otherwise (a 12 px inset, a 15/20 card title) sets
  the three properties on its view; the collapsed rail keeps C12's top and bottom. (Green-up review 1: the title
  stood 1.5 px below the Aṣṭakavarga lead beside it, IN-kakshya §12.) **Collapse** (I1) turns the card into a 48 px rail with its name,
  `Copy as text` and `Expand` set vertically in that order; the state is kept per surface and instrument in
  `localStorage` key
  `jyotish.ui.instrumentCollapsed.v1` (a map `<surface>/<id> → true`), so it survives a restart; the companion is
  never touched. Every mounted card of one surface and instrument shows the one state (a card in another chart tab
  follows a collapse at once; a state that storage refuses holds for the session); a host whose layout follows it reads
  it with `useCollapsed(surface, id)`, or hears a press through `onCollapsedChange(collapsed)`. The card carries
  `data-min-w` (the drawing's least width), which the e2e holds (T-TRAD).
- **Text runs in a flex box.** The title row, a tag and a check are flex boxes; `Txt` writes an IAST word as a span of
  its own, and a flex box drops the space at the edge of each run it lays out as an item. The card's title, each tag's
  words and each check's label are therefore one inline element inside their box, so `Kakṣyā Field` and `8 kārakas`
  keep their spaces.
- **Rule line** (`RuleLine`): `Rule · <what> · <source>` then the tags (a variant in force, a convention, a modern
  author's rule), an UNVERIFIED component as the shared Badge (W6), whose drawn word is `Unverified` on every rung,
  whatever the tag's words: the tag's `title` is the Badge's (else its words, where they are not `Unverified`), and
  its words are heard after the Badge (`Unverified: <its words>`, a visually hidden sibling); an unverified tag's
  `short` is not used (review 2 of the wave-3 pass: the kit drew the host's words in the Badge, `nodes`, a chip of a
  variant's box told from one by its ink alone). A Badge stands next to the words of what it qualifies, never directly
  after another author's tag (SCOPE C102; the kit is unchanged, the host orders its tags): drawn after the River's
  dashed `gocara aspects: K. N. Rao`, a Badge for the double transit read as K. N. Rao's aspects unverified, so the
  River draws it in its caption band beside `double transit` and its rule line no longer carries it. **A Badge whose
  subject is the rule's statement never stands on the rule line** (SCOPE C118, option (a), which answers the question
  verify 2 of the close-out wave put to the lead). The kit draws `Rule · <what> · <source>` as one box before every
  tag, and the ladder keeps a Badge drawn on every rung while it moves the other tags. So on every rung that draws the
  source, a tag's left neighbour is the citation, and a Badge there reads as the citation unverified (the Strands at
  1512, 1600 and 1728: `… BAV width split at 4 · Phaladīpikā 26 (gocara) [Unverified]`). On a rung that moves the
  source to the title, the Badge stands after whichever form of the statement the rung draws, and that form need not
  end in the Badge's subject (the Strands at 1366 and 1440: `… BAV width split at 4 [Unverified]`, heard `Unverified:
  BAV split at 4`). Such a Badge stands beside drawn words of its own, off the rule line: the River's in its caption
  band beside `double transit`, and the Kakṣyā's in its Śodhana hub beside `nodes count` (IN-kakshya §7, §15; with no
  trace, its top-left `nodes [Unverified]` row, C128). C118 moved the rest off the line (landed, §14): the Strands'
  split, Sāṛhe Sātī and Kaṇṭaka Badges (S14), and the Strata's three Viṃśopaka Badges under non-default settings (S9).
  A host therefore passes the rule line no unverified tag with words of its own (heard `Unverified: <words>`): those
  words are the Badge's subject, and the line draws them nowhere beside it. The one Badge the rule line still carries
  is heard with no words of its own and qualifies the host's tag drawn directly before it: the Kāraka scheme's Badge
  after its seven-kāraka scheme tag (`7 kārakas, no PiK` or `7 kārakas, MK/PK`), which stands beside that tag at 1280
  and 1440 (IN-karaka §3.1). **A wordless Badge goes with the tag it qualifies** (SCOPE C144): a rung that moves the
  tag drawn directly before it to the title moves the Badge with it (`kit/rule` `movedAt`), so that rung draws no
  Badge. Until C144 the ladder moved the tag and kept the Badge drawn, so the Badge stood after the `what` box and read
  as the citation unverified: the Kāraka Ladder under a seven-kāraka scheme at 1280 × 800 and 200 % zoom drew
  `Rule · Rank by degrees advanced in sign · Rāhu and Ketu excluded · BPHS 32.3–8 [Unverified]`, and a screen reader
  heard `Unverified` after the moved kārakāṃśa tag. **In the `what` box's title the moved Badge stands inside its
  tag's brackets** (SCOPE C154), after the tag's own title, as a further sentence: its title where that is in the
  shared grammar (`Unverified: <why>`), else `Unverified: <its title>`, else `Unverified`. A tag title with no closing
  full stop takes one before it, and a tag with no title of its own has the Badge's sentence alone in its brackets. So
  each moved tag has one bracketed title, and no `.;` occurs: `7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka;
  Rāhu not included. Unverified: BPHS 32.1–2 takes … by secondary sources only.)`. The moved tags are heard the same
  way, so the two are heard together (`in force: 7 kārakas, no PiK (… Rāhu not included. Unverified: BPHS 32.1–2
  takes …)`). Until C154 the Badge followed its tag after `; ` with its title bare, so the title's own `;` read as the
  separator between tags, and its full stop ran into that separator (`… by secondary sources only.; kārakāṃśa: …`;
  detail-QA round 1). C72's give-way order is unchanged,
  and that rung is today reached only by the Kāraka Ladder under a seven-kāraka scheme at 1280 × 800 and 200 % zoom.
  A Badge with words of its own, or one with no tag directly before it, is no tag that moves and stays drawn on every
  rung (W6, W8). Otherwise the kit is as C118 left it: it draws an unverified tag as the Badge, with the tag's
  words heard after it, and it draws no Badge inside the `what` box, before ` · <source>`. Then the checks on the
  right, each with its words in its `title`
  (`SAV sum 337: holds`, or the failure with its numbers). A tag may carry a short form (`short`; its full words are
  then its `title`). **A tag's kind is never told by colour alone** (review 1 of the wave-3 pass): a screen reader
  hears it in words before the tag's own (`in force: BAV BPHS`, `convention: Cara by lord and occupants`,
  `modern: gocara aspects: K. N. Rao`; the Badge's own word says an unverified tag's), from a visually hidden sibling
  of the chip (`kit/rule` `tagKindWords`; out of the flow, so it is no item of the line's layout and the chip's text
  stays its words); and a convention's or a modern tag's chip is drawn in a dashed ring, a variant's in a solid one,
  besides their fills. A **disputed** tag (kind `disputed`; S13's request of review 1 of wave 4: a reading the texts
  dispute, which the host names but does not apply) is drawn as a variant's chip is, so its drawn words say what it is
  (the host writes `disputed`, or words that start with it), and it is heard `disputed: <its words>`. A tag whose
  words are its kind's own words is heard once: `tagKindWords` gives no kind words for it, as for `rule in force`, so
  a tag `disputed` is heard `; disputed` and `tagSaid` gives `disputed` (tagged `variant`, it was heard `in force:
  disputed`, as though the dispute were the rule applied). The checks are heard after `checks:` (a hidden sibling
  likewise). **Every part is heard
  apart** (review 2 of the wave-3 pass: the citation, the tags and the checks were heard as one run, `BPHS 32.3–8 in
  force: 8 kārakas`, `holders tile the day holds`): a hidden `; ` starts each tag's kind in words (`; in force:`, `;`
  alone before a Badge) and `; checks:`; a check of the full line is heard as its words then `: holds` or `: fails`,
  the checks parted by `;`, as the folded and counted forms say them. Every word the line holds for a screen reader
  alone is `visually-hidden sr-text` (base.css `.sr-text`: left out of a mouse selection, so a copy holds what the line
  draws, not the rule twice; review 2 of the wave-3 pass). `tagSaid` gives a tag's words with its kind
  (`Unverified: <its words>` for an unverified one, `Unverified` alone for one whose words are the Badge's: the
  Kāraka scheme's), for an instrument's spoken list and Copy as text. Fit ladder
  (`ruleLadder`), in SCOPE C72's give-way order (the citation outranks the tags and the checks: the checks fold to a
  count, the tags shorten, the tags move to the title, the source moves to the title, the `what` shortens), never an
  ellipsis: (1) the full line; (2) the checks folded behind
  the first (`SAV sum 337 ✓ · 2 more ✓`, the rest in the fold's `title`; a failed check stands first and is never
  folded away, and the fold's icon is the cross if any of the rest fails); (3) the checks as their count (`3 checks ✓`,
  the cross if any fails; their words in its `title`); (4) the tags' short forms; (5) the tags moved to the title: none
  drawn, their words (with a tag's own `title`, in brackets) after the whole rule in the `what` box's `title`, save an
  `Unverified` Badge, which stays drawn (SCOPE W6, W8: an unverified rule is marked where its result is stated), unless
  it is wordless and goes with the tag before it (C144); (6)
  the source to the `title` (`Rule · <what>`), the tags drawn again in their words where they fit beside it, (7) in
  their short forms, (8) or moved to the title; (9–11) `what` in its short form, the tags again in their words, short,
  or moved; (12) `Rule` alone, the last resort where even the short `what` has no room, with the whole rule in its
  `title`. **Short forms as a list** (S14's request, wave 4): `whatShort` is one short form or an ordered list of them,
  widest first (the Strands' line under an unknown time: its full statement, its form without the scale, then `one
  width: birth time unknown`); each short form takes rungs 9–11 in its turn, in the list's order, before `Rule` alone,
  so the line steps down through every form before it gives up its words. A form equal to one before it adds no rung. **The tags move one at a time** (review 2 of the wave-3 pass: the Kakṣyā line at 1280 moved `BAV BPHS` and
  `empty = blank` together with 116 px spare, where `BAV BPHS` fit, so the variant in force went unnamed): before each
  rung that moves them all (5, 8, 11) come the rungs that move them from the last, the first `k` kept drawn in their
  short forms (`TagsForm` `{ kept: k }`, k from one less than the tags that move down to 1), so the first tag, the
  variant in force, is drawn longest; a Badge is no tag that moves of its own: a wordless one goes with the tag
  before it (C144), and any other stays drawn on each. This reads SCOPE C72's
  step 3 (`the tags move to the title`) as a step per tag, and the ladder as not cumulative (the tags are tried again
  beside the short `what` once the source is in the title): SCOPE C89 confirms both readings. Once the
  source is in the title no rung draws the citation, so the tags it outranked take the room it leaves (review 1: the Kakṣyā line at 1440 stood `Rule · <what>` and its checks with 225 px empty between,
  where both tags fit); the long `what` still outranks them (rung 8 comes before rung 9). Rungs 4 on keep the checks'
  count. A rung that would set the line as one before it is left out (no short tag: rungs 4, 7 and 10 go, a Badge's
  `short` counting for none; no tag: the tag rungs are one; one tag that moves: no rung moves one at a time; one check
  or none: rungs 2 and 3 are rung 1; no short `what`: rungs 9–11 go). The `what` box carries a `title` (the whole rule, then `; tags: ` and the moved tags' words where it holds them: a delimiter no
  source holds, which host steps read) on every rung that leaves out the source, the long `what` or a tag's words. A
  screen reader hears the rule in the box's first hidden span, `ruleSaid` alone (host steps read the source at its
  end), and the moved tags in a second, ` · ` and each with its kind in words (`movedTagsSaid`), never `tags:`.
  **The heard rule** (`whatSaid`; S10's and S11's requests of review 1 of wave 4): a host whose `what` is written in a
  shorthand the card says otherwise gives its heard form, `whatSaid`, which `ruleSaid` speaks in place of `what`
  (`Rule · <whatSaid> · <source>`, its angles still in words through `spokenAngles`). The Kakṣyā line draws `in the
  order Sa Ju Ma Su Ve Me Mo As`, and the full names are heard. The kāraka line draws `Rāhu counted 30° − d`, which
  `spokenAngles` alone hears as `30 degrees − d`; its rows and Show how say `30 degrees less d` (W17). The drawn `what`,
  its short forms and every title stay the drawn words; with no `whatSaid` the rule is heard as drawn
  (`ruleText`).
  (Review 2 set T1-06's order, the tags shortened first and the checks folded last, with a rung for the short `what`
  and the source; C72 replaced it: INSTRUMENTS T1-06's order is amended by the lead, §14.)
  **Layout** (instruments.css): the `what` box is as wide as its words (`flex: 0 1 auto`, `min-width: 0`, shrinking
  only below them), the tags follow it at the line's 6 px gap (every tag after the first, the Badge among them, 3 px
  further from the one before: `:is(.inst-tag, .inst-rl-badge) ~ :is(.inst-tag, .inst-rl-badge)`, the prototype's
  `.tag + .tag`, written with `~` since a tag's kind in words, a visually hidden sibling out of the flow, stands
  between two chips; the fit reads that margin with the tags' widths), and the checks stand at the line's right end
  (`margin-left: auto`: the line's free space lies before them), as the prototype's grow spacer set them. So the tags
  stand after `Rule · <what>`, or after `Rule` alone, never at the far end with empty room between (S15's item 16:
  `flex: 1 1 0` gave the free space to the `what` box). The free space is part of the room the fit reads: the checks'
  auto margin is not taken from it. Where the free space is gone, the checks stand 12 px from what is before them, as
  the prototype's spacer left them (its two 6 px gaps): the line's gap and the checks' own 6 px left padding
  (`.inst-rl-checks`), which is part of their width, so the fit counts it (S17-green-b2fix1, issue #22: the kit's one
  gap set a rule's last word 9 px from the first check, read as one phrase).
  **Figures and scripts**: the line's own figures, the fold's `N more` and the count's `N checks`, are written in the
  display's numerals through C23's one helper (`src/shared/format.ts` `citedNumerals`; INSTRUMENTS §1.10: they hold
  no citation, so it writes every digit); the instrument writes `what`, the source, the tags' and the checks' words in its own (a citation
  keeps its Latin digits, C23). Each run of the line's words is tagged for its script: a Devanagari run (letters, and
  the spaces and en dashes between them; Devanagari digits are numbers and stay plain) `lang="sa-Deva"`, which
  base.css sets in `--font-deva` at 1.1 em, and an IAST run `sa-Latn` (`Txt`), so a Devanagari name never stands on
  the line as an untagged run in the UI face (S13's request); the one component that tags them, `ui/ScriptTxt`, also
  sets the spoken list and the withheld sentence (§7), so a Devanagari graha name is tagged wherever the kit writes
  instrument words. `ruleWidth` measures each run as it is set: a Devanagari run in the Devanagari family at
  `DEVA_EM` × 10 px, the rest in the UI family (kit/measure, §5).
  **Inks and weights** (the prototype's `.ic-rule`): `Rule` 500 `--text-2`; the rest 400 `--text-3`; every dot on the
  line in `--text-4`: the dots of `Rule · <what> · <source>` (a `.inst-rl-dot` span each, the prototype's `.rl-dot`)
  and the dot between two checks. The dot between two checks is generated text (`.inst-rl-chk + .inst-rl-chk::before`)
  with an empty alternative (`content: '·' / ''`), so it is drawn but not in the accessibility tree; the checks'
  hidden `;` parts them for a screen reader (review 2 of wave 4: the kāraka line's checks were heard `ranks follow
  advancement : holds; · ties flagged : holds`). No generated text of the kit's stylesheet is heard: every `content`
  that draws a glyph gives it an empty alternative. The prototype sets its `.rl-dot` with 4 px margins and no word spaces; the kit keeps
  the word spaces around the dot, so the line's text, its copy and every step's reading of it stay `Rule · <what> ·
  <source>`, and `ruleWidth` measures it as its words (each side about 1.4 px narrower than the prototype's margin).
  A check's label, the fold's `N more` and the count's `N checks` are 500 `--text-2` (the prototype's `.rl-chk b`),
  the icon 400 `--text-3`. A tag is 600 10.5 px `--text-2` with the prototype's `.01em` tracking (`.tag`), on
  `--bg-sunken` inside a 1 px `--line-strong` ring; a convention or modern tag is transparent with `--text-3` ink (the
  prototype's `.tag.conv`) inside a 1 px dashed `--line-strong` ring (an outline inset 1 px, so the chip's size is the
  variant's), so a variant in force stands out from a convention by more than its fill. A tag's words carry no
  brackets: the chip is the bracket, and INSTRUMENTS' `[convention]`, `[modern]`, `[set <set>]` are notation for a tag,
  not its words; its kind is said by the kit (above), never written into its words (`Cara [convention]`); T-AUDIT
  fails a tag whose drawn words hold `[` or `]` anywhere (§16).
  **A citation is never drawn twice** (SCOPE C89; S13's `BPHS 36.3–4 [rule BPHS 36.3–4]`): a variant tag whose words
  equal the line's source (a setting's option named by the verse the rule cites) draws `rule in force` (`RULE_IN_FORCE`,
  `kit/rule` `ruleInForce`, applied by the line to every rung, the fit and the title), with no short form. Its title is
  the host's, which names the setting and the other option (`Rule in force: BPHS 36.3–4. Settings › Yogas and
  functional natures › Gajakesarī rule.`), else the source. It is heard as its words alone, `rule in force`, which say
  its kind. A variant tag whose words begin with the line's source and go on (SCOPE C108; S13's option `Raman, yoga 1
  (from the Moon only)` beside `· Raman, yoga 1`) draws the rest in brackets after those words, `rule in force (from
  the Moon only)`: the source must end where a word ends in the tag's words (a space or one of `,` `;` `:` `·` `(`
  follows it, so `BPHS 36.3–4` does not begin with the source `BPHS 36.3`), the separator after it is dropped, and a
  rest already in one pair of brackets keeps that pair alone (`(from the Moon only)`, never `((…))`); a rest that is
  only separators draws `rule in force`. Its title is the host's, which names the setting and its other value, else
  the tag's own words; it has no short form, and it is heard as drawn, with no kind words, its words saying its kind.
  A convention's or modern tag is never replaced, nor a variant tag whose words hold the source anywhere but at their
  start (`rule BPHS 36.3–4`). A host that writes the tag into its spoken list or Copy as text maps its tags through
  `ruleInForce` too, so one wording stands on every surface (W17).
  **The fit** sets the first rung whose `Rule · <what>` fits the room the line gives it (fractional px, §5). The room
  is read from the line as laid out with that rung's tags and checks: the line's content width less each tag's and
  check's width with its margins (the checks' auto left margin, the free space, excepted), the gaps between the
  line's items, and the `what` box's own margins, padding and border; never the `what` box's content width. The steps run in layout effects, before the paint, from rung 1:
  - whenever the rule, a tag, a check or the fonts change;
  - whenever the line is shown or attached to the document again (an `<Activity>` shown again; a chart tab's host,
    which is attached after its content's layout effects run), whatever rung it kept;
  - on a ResizeObserver report on the line or any of its items, unless the line's width and the room at the kept rung
    are both what they were when that rung was picked (so a report caused by the fit's own steps keeps the rung, and
    the steps never loop).
  Nothing is measured, and no rung is picked, while the line is not rendered (disconnected, or `getClientRects()`
  empty, as under `display: none` or in a detached chart tab): the rung on screen then stays, marked as picked in no
  layout, and the fit runs again from rung 1 when the observer reports the line rendered. A report delivers no
  synchronous re-render (no `flushSync`), so a fit never changes sizes inside the observer's own delivery. The fit reads
  geometry only, and a scheme or contrast change moves no size (tokens.css changes colours only), so light and dark
  pick the same rung at one width; T-AUDIT holds it on screen (§16).
  Tags and checks are keyed by their place in the line, never by their text or a check's name: two checks of one name
  (the strata's two `Unknown time` checks under an unknown birth time, the orrery's two `flags` checks in its Year
  scope) left React a duplicate key, so each step from the checks set whole to the fold kept one stale check in the
  DOM; after a few steps `Rule` stood in a 0 px box at the last rung. A screen reader hears the whole rule and every
  check with `holds` or `fails`, whatever the rung.
  **Pending checks** (SCOPE C76; built in wave 4): `pendingCheck(name, label)` (kit/checks) is a check whose numbers
  have not landed. It carries its final label, `pending: true` and `ok: true` (it neither holds nor fails, so nothing
  is withheld for it), and its words close `: computing` (`SAV sum 337: computing`; `checkState` gives `holds`,
  `fails` or `computing`). The line draws its label with the neutral hourglass in the check icon's place (class
  `pending`); a fold or a count takes the cross where any of its checks fails, else the hourglass where any is
  pending, else the tick. Every icon is 10 px, so a check that lands changes no width. The fit's inputs are each
  check's label and `ok`, so a line fitted with its checks pending keeps its rung when they land as holding. A check
  that lands failing starts the fit again, and the drawing is withheld anyway (§7). A host passes the checks it will
  run as pending from the first paint, never `[]` until they land. Its hosts: the strands' three checks (IN-strands §4,
  §5) and the Orrery's Day checks (S15: the chip went from 141 to 63 px on the cold switch).
- **Spoken list and Copy as text**: the card renders the instrument's spoken list itself, from its `spoken` lines (a
  visually hidden `<ul class="inst-spoken">`, one `<li>` a line, while the card is expanded), and the drawing points
  at it (`MeasuredMount` takes the list's id from the card); `CopyAsText` copies the same array, a line per
  item. Each line is written through `ScriptTxt`, so its IAST words are tagged `sa-Latn` and its Devanagari runs
  `sa-Deva`, as the rule line's are (a hit target's `aria-label` stays plain: A11Y-008). The list stays in the
  accessibility tree, reached as a list, a line at a time; the drawing points at it with `aria-details`
  (`MeasuredMount`, or a host's own drawing through `useSpokenListId()`, which gives the id), never with
  `aria-describedby`. Review 2: the list was `aria-hidden` and heard only as the drawing's description, and Chromium
  computes a description from about the first hundred nodes, so a list of more than about eight lines was cut
  without a sign (an Electron 45 probe: ten lines of three IAST runs each, 638 of 709 characters described; the
  River's 113 lines, 1552 of 16456). T-A11Y's equality holds by construction, and the e2e reads the list as the
  browser's accessibility tree holds it (`spokenInTree`, §16). After a press the button says `Copied` or `Could not
  copy` for 1.2 s (its `title`, its icon, and `data-state` `copied` or `failed`; `idle` otherwise; the 1.2 s are
  counted from the press, whose page-clock instant is kept with the state, in an effect of the press: a view an
  `<Activity>` hides within them waits, when shown again, only what is left of them, and goes idle at once where
  none is (S14 and S17, wave 3: shown again it said `Copied` for a full 1.2 s more); a second press starts them
  again), and the app's live region announces it (state.tsx `announce`: `Copied <name> as text`, `Could not copy <name>`; review 2: the result
  was silent to a screen reader). It writes with `navigator.clipboard.writeText`, which Chromium gates as the
  `clipboard-sanitized-write` permission. The request of §14 is applied (SCOPE ruling 16): the session's permission
  handlers (`src/main/security.ts` `restrictPermissions`, through `permissionGranted`) grant that one permission to
  the app's own main-frame page and deny every other, so Copy as text works in the app; `copyEqualsSpoken` (and
  `noNoonValues`, which reads Copy as text) assert the `copied` state.
- **Key-cap button** (`ui/CapButton.tsx`, instruments.css `.kcap-btn`; S14's and S18's requests of wave 3, adopted by both
  in wave 4, the River's local cap removed): one
  idiom for an instrument's step and zoom controls (the River's `[` `]`, `−` `+`, `⇧A` `A`; the Strands' Event `[`
  `]` and Window `−` `+`), a keycap that is a button. Its key is drawn in the cap (`<kbd>`, `aria-hidden`) and its
  action is its name and title (`Zoom in`); `aria-keyshortcuts` names the key only where single-key shortcuts are on
  (D29), in WAI-ARIA's key names: `+` is the attribute's delimiter, so the plus key is written `Plus` (alone, or after
  a modifier: `Shift+Plus`) whether the host passes `+` or `Plus`, as the keymap's `ariaKeys` writes it (review 2 of
  wave 4: the River's Zoom in wrote `+`, the Strands' `Plus`, for one control). The hit area is 24 × 24 with the 17 px cap centred in it; a pair's caps (`side` `l`, `r`) stand 2 px apart,
  their hit areas overlapping by 5 px; a cap of more than one character (`⇧A`) is `wide`, its area grown to hold it. A
  cap that cannot act here is `aria-disabled`, never `disabled`: drawn with its sunken fill gone and its key muted, its
  ring kept, and still operable, so its press says why it did not move, as its key does (IN-river §6). Hover fills
  the cap of one that can act; the focus ring is the cap's own (2 px `--accent` on the `kbd`, inside the 2 px between
  the caps). The rules are unscoped and weigh less than a view's own `.kcap-btn` rules (`.view-dashas` sets its caps
  against the hit area's inner edge and keeps that), so the views' copies (dashas.css, panchanga.css, transits.css)
  draw as they did.
- **Typed by shape** (`kit/page.ts`): the page's globals (`document`, `getComputedStyle`, `requestAnimationFrame`,
  `performance`) and the element methods the focus helpers call are typed by their shape and read from the global
  object when called, so `kit/motion.ts` and `kit/keys.ts` compile in the node program too (no DOM library), which
  reaches them through the instruments' model tests.
- **Keys** (`kit/keys.ts`): one Tab stop per instrument (roving `tabIndex`), arrows/Home/End move inside, handled keys
  call `preventDefault` and stop there (the shell ignores them), single-letter keys only with
  `display.ui.singleKeyShortcuts` on (D29); ←/→ move the instant only while an instrument has focus (I5). A key an
  element inside the instrument already handled (`defaultPrevented`, e.g. an Escape the chart used to clear its own
  selection) is left to it: `handleInstrumentKey` runs no binding for it (S13's request). The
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
  A series that mounts and finds its key already in the cache (an entry, or a request in flight, that it did not ask)
  records it once per mount in `window.__verify.viewHits` (the last 600: its label, the instant, and the instant its
  entry's request was sent), so the e2e can tell a cold switch from a warm one (§16).
- **The cold-start hook** (R-R; SCOPE C59; requested by IN-karaka §12 (3), IN-sandhi, IN-suryantara and S10): the
  cache registers `window.__verify.cache = { clear(tabId?), pausePrefetch(on), hold(key), fail(key) }` at load, beside the
  registry. `clear` empties the cache (of one tab, or all) of every entry no mounted series reads (a pinned entry
  stays, so a drawn series never falls back to pending) and returns the labels it kept; `pausePrefetch(true)` holds
  the prefetcher, its queue kept, and `pausePrefetch(false)` lets it issue the queue. `hold(key)` holds the answer of
  every request whose cache key or series label is `key`: the request is sent and answered as ever, but its entry stays
  pending (the view draws its pending state, and a view request held keeps the prefetcher waiting) until `hold(null)`
  lets every held answer go, each settling its entry in the order it was answered (an answer whose entry `clear` has
  dropped meanwhile settles nothing). A hold can only delay a landing, never hasten it, so a landing timed under it is
  an upper bound of the real one. `fail(key)` (SCOPE C172(d), C176) makes every request sent from then whose cache key
  starts with `key`, or whose series label is `key` (the key's prefix carries the tab and the settings hash, which a
  step cannot know; the label names one series, as `hold` does), settle as failed without being sent (its `run` is
  never called; the error names the hook), as a refused request does: a view request's entry is kept failed, a
  prefetch's leaves none, and an entry answered or in flight before is kept as it is; `fail(null)` ends every one
  (§16, the River's failed state). Beside it the kit registers
  `window.__verify.prepare(id, view, open, trialOffsetMs)`, which presets
  instrument `id`'s state in the active chart tab (`setView` on the tab's bus, §10: a segment, a mode, …) and, with
  `open`, the tab's open keys (`setOpen`, each key to its value: `{ 'river.rows.yogini': true }`, the River's opt-in
  rows; S18's request of wave 3, so a run can press the view's key with them on) and, with `trialOffsetMs`, the tab's
  trial offset (`setTrialOffset`, §10: `{ trialOffsetMs: 3600000 }` sets the Sandhi ladder's probe at `+1:00`; S12's
  request of wave 3, so a cold number-key run times BT6 first off t₀; a figure the bus refuses is a thrown RangeError
  and presets nothing) before the view first shows, and
  returns that tab's id (null when no chart tab is active; the active tab is the one `useInstrumentTabs` was last
  given). The e2e's `viewSwitch` and `coldMount` call them (§16); the app never does. The same hook's
  `prefetching()` returns the prefetches queued or running (a queue held by `pausePrefetch` or by C101's gate below
  counts), so a step waits for a prefetch to land on that count, never on a fixed sleep (S14's request of wave 3).
- The cache keeps 256 entries; past that the least recently used settled entry goes, but never one a mounted series
  reads (`useEngineRequests` pins its keys while mounted), so a drawn series never falls back to pending. An entry is
  used when it is asked and for as long as a mounted series reads it, so a key whose last reader lets it go (an
  unmount, or a series that moves to other keys) counts as used at that moment: `unpin` moves it to the recent end.
  Review 2 of wave 4: a key pinned through a long step kept its place from when it was first asked, so in a full cache
  it stood first in line once let go. The River's X = 10 series, read until the switch to X = 7, were the first
  entries the X = 7 requests evicted, and the return to X = 10 drew the gocara lanes and the double-transit bracket
  computing. It failed only in runs whose earlier steps had filled the cache.
- Each host view's module registers at load (`registerPrefetch(id, fn)`) a function from the tab's chart and bus state
  and the display's home place to its slow requests `{key, tabId, label, years, run(route)}` (`PrefetchContext`:
  `{tabId, chart, bus, home}`). The settings are the chart's own: `ChartResult.settings` holds the calculation settings
  the chart was computed under, which are all a request keys on (`settingsHash`), and a settings change recomputes the
  chart, so the functions run again. The one display setting a request may key on is the home place (`home`,
  `display.home.place`, null when none is set): an observer-place series under topocentric positions is computed at
  the place the view shows, the tab's picked place (`bus.place`, §10), else the home place, else the birthplace. The
  prefetcher calls every function when a chart opens in a tab, again when that tab's bus state changes, and again when
  the home place changes, and issues the new keys one at a time, at the lowest
  priority, only while no view request waits, through `run('prefetch')` (IC's prefetch route to engine host B, IC.md
  §8). `years` is required: the span the request covers, 0 for a request that spans no time; a request of 120 years or
  more, or whose span is not a size (not finite, or negative), is never prefetched, nor one of another tab. Calling a function again in
  the same tab replaces its queued requests. A view request goes before every queued prefetch; a prefetch already
  running finishes first.
- **No prefetch starts host B (SCOPE C101).** The prefetcher sends nothing until engine host B has answered a request
  the user caused in this window; until then it keeps its queue. The cache learns it from its own view requests that
  say `hostB: true` (the request's channel is `background` in IC's host table, IC.md §8: the transit ledger): the
  first one answered (`done`) opens the gate, and the queue goes once no view request waits. A view that asks host B
  outside the cache calls `ENGINE_CACHE.markHostB()` at the answer. A refused request opens nothing (it may never have
  reached host B). The gate stays open for the window's life. The cold budgets lose nothing by it: they are measured
  with the prefetcher paused (C59). Found by the lead's bench of 2026-12-14 (`scripts/bench-host.mjs:712`): opening
  the sample chart sent its prefetches (JA1, JA2, BT1, BT5, the pañcāṅga, GO4, AV1, SU1) to host B, which started it.
- `useEngineRequests(reqs)` asks a series' requests on the view route (any of its keys the cache does not hold, at
  mount and whenever the cache changes; a failed key once per mount) and returns their joint state (`jointOf`): pending, with the labels still
  waited on, while any is unresolved; failed, named, if any failed; done with every value otherwise. A series is never
  drawn in part.
- `useInstrumentTabs(tabIds, activeId, chart, home)` is the kit's per-window driver: it calls the prefetcher for the
  active tab's chart when it opens or is recomputed, when the tab's bus state changes and when the home place changes,
  once in the page's next idle period (`requestIdleCallback`, at most 1 s late) with the state then in force, so a
  burst of bus writes (the River's pan, wheel and SHIFT frames write its window each frame) runs the registered
  functions once, not once a write (S18's request); with no page (the node tests) it calls at once. It drops the bus states, cache entries and queued prefetches of tabs that have closed. `InstrumentStatus` calls
  it with the display's home place, because the status bar is
  mounted on every screen (INSTRUMENTS-PORT §3.3 gives the kit that mount and the header's, and no other), so a
  registered view never shown is prefetched too. With no module registered (2A-0) it issues nothing.

## 14. Requests to other packages (INSTRUMENTS-PORT §8)

- **Time bar owner**: bind `N` to the bus's `toNow` (I5) outside the views that bind it themselves. (`<InstantChip>` is
  mounted after the MD/AD/PD chain: `TimeBar` takes the tab's id, a targeted edit made by IK.)
- **S10 (Kakṣyā Field)**: compute the field's topocentric sky at `bus.place ?? home` (`transitPlace`), in the view and
  in its registered prefetch (`PrefetchContext.home`), so it follows the Transits view's picked place (§10, §13).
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
- **The green-up's requests** (the kit's side of each is built):
  - **S12 (Sandhi)**: `SandhiLadder.tsx` gives the three charts' sentence (`companionWhere={{ sentence: 'The three
    charts above are the engine's output.' }}`) and the Grahas table its place alone (`companionWhere="below"`), §7;
    its noon filter of the motion that holds all day goes, `noonScan` leaves it out (§9).
  - **S17 (Bhāveśa)**: `BhaveshaWeb.tsx` gives `{ sentence: 'The D1 chart and the Grahas table are the engine's
    output.' }` (§7) and drops its `motionHolds` noon filter (§9).
  - **S13 (Yoga)**: `views/Yogas.tsx` gives the Conditions card's sentence where the figure shows alone (`{ sentence:
    'The Conditions card is the engine's output.' }`, not `The table under Conditions`), §7; `yoga/model.ts`
    `instanceWords` drops its `onRuleLine` branch, as the rule line tags a Devanagari run itself (§11).
  - **S9 (Strata)**: `strata/layout.ts` lists the header keys `pack1d` leaves out (`keysDropped`) in words in the
    card's note, title, spoken list and Copy as text (SCOPE C21, §6).
  - **S18 (River)**: its own capture diagnostics may give way to the kit's (`captureFacts`, §16).
  - **`src/shared/format.ts` owner**: SCOPE C23's one numeral helper that leaves a citation in Latin digits, from the
    two built (`model/vargaView.ts` `citedFigures`, `river/model.ts` `citedNumerals`, their citation patterns
    joined); the rule line's counts, which hold no citation, then write through it with no change on screen. Landed:
    `citedNumerals`, its pattern naming Phaladīpikā and Sūrya Siddhānta with BPHS (the item below); the counts write
    through it (§11).
  - **S10 (Kakṣyā)**: `Kakshya.tsx` steps its rule form by the room the line gives
    (`roomOf(cardRef.current.querySelector('.inst-rule'))?.room` against `ruleWidth(RULE_SHORT)`), not the `what`
    box's width, which is its words' (§11); it writes the rule's source untouched (a citation keeps its Latin digits,
    C23: `n(av.kakshyaSource ?? …)` wrote `Phaladīpikā २३.१६–१९`); and passes `noonScan(chart, angleFmt(display),
    script, mode)` (§9).
  - **S11 (Kāraka)**: `karaka.mjs` reads the rule line's room through the lib's `ruleRoom` (its `spare`, the free room
    beside `Rule · <what>`), not the `what` box's right edge nor a copy of `roomOf` (§16).
  - **Strands, the River and the Strata** (`Strands.tsx`, `BhavaRiver.tsx`, `Strata.tsx`): pass `noonScan(chart,
    angleFmt(display), script, mode)`; with none the scan holds every format (§9), which is safe but not exact.
    `Strands.tsx` writes the Moon's range with `lonShown(chart, 'Mo', angleFmt(display), script)`, not `TRUNCATED`.
  - **Every step with a busy-host-B view switch** (`strata`, `karaka`, `kakshya`, `bhavesha`, `suryantara`,
    `sandhi`, `orrery`, `yoga`, `river`, `strands`): `busyHostB: () => hostBLoad(ctx, REF)`, which returns the
    requests the kit sends (§16); the old bodies fired requests the validator refused.
  - **S17 (Bhāveśa)**: `test/ui/instruments/bhavesha.test.ts`'s C15 case holds the old scan (`scansMotion(c, p)` equal to
    `dayArc(c, p) !== null`); under C15 the motion forms are scanned wherever `cellVaries(c, p, 'mot')` holds:
    `expect(scansMotion(c, p)).toBe(true)` for the seven grahas.
  - **The `WithheldCompanion` narrowing** (§7): landed. S17 (`withheldCompanion`) and S13 (`COMPANION`) pass whole
    sentences, `YogaFigures.tsx`'s `companionWhere` takes `WithheldCompanion`, and `kit/checks.ts` narrows the type to
    `'below' | 'beside' | 'above' | { readonly sentence: string }`.
  - **PlanetTable owner**: `DayRange` writes a station day's range whose ends print alike as its one value (`Vi 6°51′`,
    not `Vi 6°51′–Vi 6°51′`), as it already does for a path; the kit's `lonShown` writes it so (§9).
  - **S16 (Sūryāntara)**: the rule-line tags' words carry no brackets (`orb longitude`, `geocentric`, `kālāṃśa fell
    back`), §11; T-AUDIT now fails a tag whose words hold a bracket anywhere, `[` or `]` (review 1 of wave 3:
    `Cara [convention]` passed a test of the first letter).
  - **S9 (Strata)**: one form of the work's name on the rule line: the source `BPHS 7.17–27` with the tag `grading
    BPHS 7.26–27`, or the full title in both. Landed: `strata/layout.ts` `RULE_SOURCE = 'BPHS 7.17–27'`, as karaka's
    `BPHS 32.3–8`; and `strata.mjs` gives `busyHostB: () => hostBLoad(ctx, REF)`.
  - **The `src/shared/format.ts` owner**, with the item above: the joined citation pattern names every text the
    engine cites, Phaladīpikā and Sūrya Siddhānta among them (`KAKSHYA_SOURCE`, `src/engine/ashtakavarga.ts`), not
    BPHS alone: `citedFigures(KAKSHYA_SOURCE, 'devanagari')` wrote `Phaladīpikā २३.१६–१९; Sūrya Siddhānta १२.३१`.
  - **A step that launches an app of its own** (`panchanga.mjs`, `new-chart.mjs`, `shell.mjs` call `electron.launch`
    themselves, without `harness.mjs`): none compares pixels today; one that comes to passes the harness's
    `LAUNCH_SWITCHES` (§16) and reads its failures through `captureFacts`.
- **Review 2's requests** (the kit's side of each is built):
  - **INT (plan owner)**: amend INSTRUMENTS-PORT §4.11 and §4.12, which still say `noNoonValues` scans "a graha that
    moves 1′ or more over the day": the scan holds every graha's position forms wherever the day changes them, and its
    motion wherever `cellVaries(chart, p, 'mot')` holds (SCOPE C15; §9); 1′ is only the drawing's threshold (`dayArc`).
  - **INT (plan owner)**: amend INSTRUMENTS T1-01's accessibility (`aria-describedby` the limb list) and any
    instrument section that makes the spoken list a description: the list is reached by `aria-details` and stays in
    the tree as a list (§11: Chromium cuts a description after about a hundred nodes).
  - **Every step whose T-PERF cold mount is a re-show** (`karaka.mjs`'s `switchBack` at :1875 and :2002, which `perf`
    now fails as `the drawing shown again by an <Activity>`): `cold: () => coldMount(ctx, ID)`, or a step's own
    remount, as strata's `freshMount` (§16).
  - **Every step with its own wait for Copy as text at rest** (`copyIdle`: karaka.mjs:919, kakshya.mjs:646,
    suryantara.mjs:96, river.mjs:284, and their calls): drop it; `copyEqualsSpoken` waits for the button at rest itself.
  - **S11 (Kāraka)**: T-MOTION's hover wash (`kl-hov`) drawn through the tween and dropped at the commit, and kept in
    the last frame after `esc` where the cold render has none: the commit draws the washes the tween ends on (plan
    again, or drop the wash at once, when the shared hover changes in the tween). `frameStrip` now names the shared
    selection and hover at each capture in every failure (§16).
  - **S13 (Yoga)**: `YogaFigures.tsx:394` passes the first paint's origin, `recordFirstPaint(YOGA_ID, ms, from)` with
    `'mount'` or `'show'` as `MeasuredMount` records it (§7; with none, `perf` fails each cold mount as unsaid);
    `YogaFigures.tsx:599` gives the list's id to the chart as `aria-details`, not `aria-describedby` (with the
    `components/ChartView.tsx` owner: its `describedBy` at :177 and :1252 becomes `details`, `aria-details`);
    `yoga.mjs:1819-1847` reads the list through the lib's `spokenInTree` (every line reached, the list not
    `aria-hidden`), not the drawing's description; `views/Yogas.tsx:492` passes a sentence, as above.
  - **S15 (Orrery)**: `Orrery.tsx:1125` gives the dial's Tab stop `'aria-details': spokenId`, not `aria-describedby`;
    `orrery.mjs:1354-1358` checks `aria-details`.
  - **S17 (Bhāveśa)**: `BhaveshaWeb.tsx:748` points its drawing at the list with `aria-details` (not `describedBy`),
    and its own list at :766 drops `aria-hidden="true"`.
  - **S18 (River)**: `test/ui/instruments/river.test.ts:2712-2722` holds an old ladder: a rung is now `{ what, tags,
    checks }` (`tags`: `full`, `short` or `none`; `shortTags` is gone) in SCOPE C72's order (§11), so the river's rule
    keeps `Rules or occupies X · BPHS 26.2–5; ch. 52–60` (river/model.ts `RULE_SOURCE`) through the checks' fold and count, the tags short and the tags in
    the title, and loses the source only after them; read a rung by its words, not by its place; `river.mjs:597-639`
    (`wired`, `claimed`, the description's first 1552 characters taken as the whole) reads the list through
    `spokenInTree` and requires no description cut short.
  - **U2**: `model/labels.ts:728-733`'s comment says the chart's ends are those `lonSpoken` says: their words are,
    but the chart speaks a path only from `PATH_MIN_DEG` of travel and `lonSpoken` wherever its ends are said apart
    (§9).
- **Wave 3's requests** (SCOPE C47–C75; the kit's side of each is built):
  - **Every instrument step's view switch** (C59: cold is a first mount with the tab's cache empty and the prefetcher
    paused; no waivers): `cold` remounts through the lib's `freshTab(ctx, <chart>)` (the chart's tab closed and opened
    again, so no `<Activity>` keeps the view), never `openTab('Overview')`, which `viewSwitch` now fails as `warm (the
    drawing shown again by an <Activity>, no new mount)`; an instrument that reads no engine series declares `asks:
    false`; one whose state is a segment passes `prepare` (`{ segment: 'figure' }` for S13's Yoga). In this run:
    `strata.mjs` (S9), `karaka.mjs` (S11, its `switchOn` at :1919), `kakshya.mjs` (S10), `sandhi.mjs` (S12, BT1 and BT5
    held by `hold`), `river.mjs` (S18), `yoga.mjs` (S13), `bhavesha.mjs` (S17, `asks: false`). Karaka's T-PERF cold
    mount takes `coldMount` (the item of review 2 above).
  - **S9, S14, S12 and every instrument with a note of what is left out** (C64): the note's ladder is
    `kit/leftOut.ts` `leftOutRungs(left, num)` (the list in words, `N not drawn for want of room`, `N not drawn`, then
    `+N`, never dropped) picked by `leftOutAt`; its `title` and spoken words `leftOutText(left)`; `LEFT_LEAD` comes from
    the kit (S9 drops `strata/layout.ts` `LEFT_LEAD`, S14 `strands/model.ts`'s and `Strands.tsx` `leftRungs`, S12
    `sandhi/model.ts`'s, adding `+N` to `leftNoteRungs`).
  - **S15 (Orrery) and S18 (River)** (C72): their rule lines follow the kit's ladder as rebuilt (§11); a host test that
    names rungs by place or reads `shortTags` moves to `tags` and C72's order.
  - **S15, S16, S17 and every host whose card titles stand in a row with the kit's** (C58): a host whose title inset
    or face differs from the kit's sets `--inst-title-top`, `--inst-title-strut` and `--inst-title-line` on the host
    (§11: `transits.css` and `panchanga.css` title their cards 12 px down in 15/20 px, `jaimini.css` heads in 15/20 px);
    each lane rechecks its shots for one baseline.
  - **S13 (Yoga)**: `yoga/model.ts` imports `DEVA_EM` from `kit/fit.ts` (no DOM library needed) and drops its own copy
    with the test that held the two equal (S13-F18).
  - **S15 (Orrery) and S14 (Strands)** (items 95, 98, 99; SCOPE C76): the rule line refits when its tags and checks
    arrive after the first paint. C76 rules the kit's pending check state (§11), queued after IK's wave-3 pass: then
    each passes its check labels pending at the first paint (the strands' three, the Orrery's PA2 checks) and its tags
    with them, and the rung stands when they land. Until then, each passes its tags and checks together once they are
    all known, never holding the tags back alone.
  - **S18 (River)**: `river.mjs`'s `idleOffMinute` may call the kit's `idle` alone: `idle` keeps its watch clear of the
    minute tick itself (§16). Its window SHIFT, a tween drawn by re-render, is in `frameStrip`'s scope as it is (§8).
  - **Lead (`docs/plan/INSTRUMENTS.md` T1-06)**: the rule line's give-way order is C72's (§11), not T1-06's.
  - **Shell (`src/renderer/src/styles/controls.css`)**: `.segmented.small` 24 px tall overall, as `.btn.small` beside
    it (S15's item 94: 28 px beside Play's 24 in the Orrery's own head); the kit's card head already sets its
    segmented control 24 high (`.inst-h .segmented`).
  - **INT (`src/renderer/src/model/panchangaDay.ts`, not IK's)**: export `layoutDayScroll`'s time axis as
    `dayScrollX(out, t0, t1)` so `components/DayScroll.tsx`'s REVEAL rect reads the one formula (S15's item 97).
  - **S14 and S18** (items 65, 71): the shared `CapButton` and the unscoped `.kcap-btn` are built (wave 4, §11), as
    the lead ruled, with their adoption in the same round: S18 draws the River's caps with it in place of its local
    `CapButton` (BhavaRiver.tsx), and S14 the Strands' Event `[` `]` and Window `−` `+` (Strands.tsx `st-ev`,
    `StrandsZoom`) in place of `btn small`, each press of a cap that cannot act saying why. The views' copies of the
    shared rules (dashas.css, panchanga.css, transits.css) may then keep only their pair offsets.
  - **S9 (Strata) and S18 (River)** (§4: a ring crosses no text; T-A11Y's `focusSweep`, run IK-w3-r1): a cell's ring
    in the strata ends 1–2 px above the next row's sign labels (`Su:D2` ring 308–371 against `Le` 372–384 at 1280 ×
    720), and the river's `row-2` ring stands against its `±` and `20 d` labels on the left (ring from x 190, labels to
    189) and the `next … ±… d` line under it (ring to y 428, text from 430). Each sets its labels, or insets its
    targets, so a ring 2 px wider each way meets no text but its target's own.
- **Review 1 of wave 3's requests** (the kit's side of each is built):
  - **S17 (Bhāveśa)** (C81): `freshTab(ctx, name, { section })` is built (§16): the app opens the saved chart on that
    view alone through `window.__verify.openChart` (`kit/audit.ts` `registerOpenHook`, registered by
    `InstrumentStatus`), so `bhavesha.mjs`'s `freshTab(ctx, REF, { section: 'vargas' })` mounts the card afresh and
    its four `each run cold` checks run again.
  - **S10 (Kakṣyā)** (C72): `kakshya.mjs`'s S10-AV4 reads the rule's source from the `what` box's first hidden span
    (`ruleText` alone, the source at its end), or from the data, never by parsing the title, whose `; tags: ` part
    follows the source; `Kakshya.tsx` drops its own form stepping (from the `what` box's width) and passes `whatShort`
    with the rule, so the kit's ladder picks the form; at 1440 the line now sets `whatShort` with both tags in full and
    the checks' count (`ruleLine.test.ts`), so the step's reading of the line at 1440 changes with it.
  - **S11 (Kāraka)**, **S18 (River)** (C59): each cold path (`cold`, `coldSwitch`) remounts through `freshTab(ctx,
    <chart>)` or `freshTab(ctx, <chart>, { section })`, never `openTab('Overview')` or a segment switch that re-shows
    an `<Activity>`: `viewSwitch` now times nothing of a warm run (§16).
  - **S18 (River)**: `__verify.prepare` takes the tab's open keys (§13), and `viewSwitch` presets them from `opts.open`
    (§16): `river.mjs`'s `rowsSwitchWaits` gives way to the two switches it stands for, with `open: { [optOpenKey(sy)]:
    true }` for each opt-in row its state needs.
  - **S14 (Strands)**: `strands.mjs`'s `rest` (the line's items summed) leaves out a `.visually-hidden` child, as
    `ruleRoom` does: a tag's kind in words and the checks' `checks:` are out of the flow (§11).
  - **U2 (`test/ui/labels.test.ts`)**: the `.replace(/ over the day$/, ' over the birth day')` on `lonSpoken`'s words
    changes nothing (they end `over the birth day`): drop it.
  - **S14 (Strands)**: `Strands.tsx`'s `moonRangeSaid` (the spoken list's Moon range) speaks the range with the kit's
    `lonSpoken(chart, 'Mo', angleFmt(display), mode)`, its degrees in words (DESIGN §6), not `lonShown`'s °′ text;
    `lonSpoken` then has its first caller (§9).
- **Review 2 of wave 3's requests** (the kit's side of each is built):
  - **Lead (SCOPE C72)**: confirm that step 3, `the tags move to the title`, is a step per tag, the last first (§11):
    the ladder moves them one at a time before it moves them all, so the variant in force is drawn longest.
  - **S10 (Kakṣyā)**: the Unverified Badge's drawn word is `Unverified` (§11), so `kakshya.mjs` finds the nodes' Badge
    by its title (`nodes occupy` is the tag's words, now its title's subject and heard after the Badge), not by
    `badges` holding `nodes occupy` or `nodes` (`kakshya.mjs:1702`; the one failure of IK's run after the fix, which
    drew `BAV BPHS` at 1280 at rest and in raw BAV with `empty = blank` alone in the title). `kakshya.test.ts:2631`
    and `:2692` read the rule's hidden words as `<span class="visually-hidden sr-text">`. Superseded since: C102 and
    C118 took the nodes' Badge off the rule line, and the tag is now `nodes count`, a variant (the close-out wave's
    item below).
  - **S13 (Yoga)**: `yoga.mjs` `readRule` reads a check's spoken state from its last hidden part, now `: holds` or
    `: fails` with a `;` after each but the last (§11): the state is that part less the colon and the semicolon.
  - **S18 (River)**: landed. `river.test.ts`'s rule-line ladder expects the rungs that move the tags one at a time
    (`{ kept: k }`, §11) before each rung that moves them all, where more than one tag moves.
- **Wave 4's requests** (SCOPE C76, C86, C89, C90, C97, C101; the kit's side of each is built):
  - **S14 (Strands)**: `strands/requests.ts`'s ledger request carries `hostB: true` (§13, C101), and the Transits
    view's own ledger answers (`views/Transits.tsx`, outside the cache) call `ENGINE_CACHE.markHostB()`, so the
    prefetcher sends once the user's first view request has started host B; its three checks are passed as
    `pendingCheck` from the first paint (§11, C76), never `checks: []`; Event `[` `]` and Window `−` `+` are drawn
    with `CapButton` (§11), a press of a cap that cannot act saying why; the 1440 unknown-time line passes its short
    forms as a list (`whatShort`, §11); the first-pan check waits on `window.__verify.cache.prefetching()` (§13).
  - **S15 (Orrery)**: the Day's checks are passed as `pendingCheck` until they run (C76); the cells' targets give
    the numeral's and nakṣatra name's words with `titleHit` (§4); the Day readout at the view instant is set aside
    with `noonScanAt` (§9).
  - **S13 (Yoga)** (C89): a tag whose words equal the source is drawn `rule in force` by the kit; the spoken list and
    Copy as text map their tags through `ruleInForce`, so one wording is heard where one is drawn.
  - **S16, S18, S14 and the Pañcāṅga view's owner** (C90; §10): `setInstant` holds the view instant to
    [1800-02-01, 2399-12-01) UT and returns false for a refused move, which the status item announces
    (`DATE_RANGE_MESSAGE`); every writer reads the return and, on false, moves nothing (window, date, focus) and says
    nothing of its own: the dial's step, the River's boundary step, the Strands' clicks and keys (held to
    [`INSTANT_MIN`, `INSTANT_END`), not the engine's wider JD range) and the Transits view's control row, and the
    Pañcāṅga view's day step (the UT instant tested, not only the civil date: east of Greenwich 1800-02-01 starts
    before 00:00 UT). Landed by each (review 1 of wave 4 found the River, the dial, the Strands and the Pañcāṅga view
    announcing the refused instant).
  - **S18 (River)**: `CapButton` (§11) in place of `BhavaRiver.tsx`'s local one (landed); each mahādaśā and
    antardaśā start the birth time moves registered as the scan's `instants` (`noonInstants`, §9, which writes each
    range with `instantRange` and `instantRangeSaid`) and drawn in the Varies mark, its title the months it can fall
    between (landed in review 2 of wave 4, the River's step scanning with `instants: true`; before it the River
    printed `Ve 2011-10` plain beside its own pointer's `−56 d / +48 d`). The scale SHIFT for the zoom and boundary
    SHIFTs (C97) is 2B (SCOPE C104, §8): the kit's `scaleShiftTween`, `axisScale` and `scaleStatic` are removed.
  - **S9, S12, S17 and every host of a `+N` note** (C86): the kit's audit names a drawn `+N` after a figure on its
    line (§7); a host whose ladder sets one (the Sandhi trial's `Trial +4:12 · +1`) ends that rung in a word or with
    `N not drawn`.
  - **IKe (test/e2e/lib)**: landed. `viewSwitch` passes `opts.trialOffsetMs` to `__verify.prepare` (§13); the
    title-row e2e (`headNoteProblems`) holds the note's baseline to the title's within 0.5 px (§11, C58); `focusSweep`'s
    clearance is strict, a text exactly 2 px from the ring clear (§4). The C109 ink excuse in `standsWhereItStood` is the
    close-out wave's item below. §15 and §16 carry the rows and the rules.
- **Review 2 of wave 4's requests** (the kit's side of each is built):
  - **IKe (test/e2e/lib)**, its request of wave 4: `window.__verify.activeChart()` gives the chart's `jdUt` and
    `place` (`ChartFacts`, §16), so `stateHolds` can tell the second chart; built, with `verifyHooks.test.ts` holding
    the fixture's instant exactly. `window.__verify.openChart` takes its fourth argument, `subs` (§16), so
    `freshTab(ctx, name, { section, subs })` no longer throws.
  - **S10 (Kakṣyā)**: `Kakshya.tsx` passes `whatSaid` (§11) with the lords' full names, `in the order Saturn, Jupiter,
    Mars, Sun, Venus, Mercury, Moon, Lagna`, and builds the drawn order (`RULE_WHAT`, line 58) from the label mode's
    abbreviations, so under `labels=hi` the line draws the lords as the rings do (W17).
  - **S11 (Kāraka)**: `karaka/layout.ts` `ruleWhat` passes `whatSaid` with `Rāhu counted 30° less d` (§11), so the
    rule is heard as its rows and Show how say it, not `30 degrees − d`.
  - **S13 (Yoga)**: `ruleTags` passes kind `disputed` for the figure's disputed reading (§11), so it is heard
    `disputed`, never `in force: disputed`, and the spoken list and Copy as text say it through `tagSaid`.
  - **S18 (River)**: the River's Zoom in may keep `keys='+'`: the kit writes `Plus` (§11), as the Strands' cap does.
    The X = 10 entries it lets go at the switch to X = 7 are no longer the first a full cache evicts (§13); the step's
    first-frame check stands as it is. The R-K item of wave 4 has landed and its C97 item is 2B (above).
- **The close-out wave's** (SCOPE C102–C109, and C118 after it; IR-SU Request 23):
  - **S13 (Yoga)** (C108): `yoga/model.ts` `ruleTags` passes the Settings option's own words as the variant tag
    (`text: label`), never `rule ${label}` or its own `RULE_IN_FORCE`, so the kit's `ruleInForce` draws `rule in
    force` where they are the source and `rule in force (from the Moon only)` where they begin with it (§11); its spoken
    list and Copy as text map the tags through `ruleInForce` as now, and IN-yoga §3's open question is closed.
  - **IKe (test/e2e/lib)** (C109): `standsWhereItStood` and the page's `standing` read the circles, leaders and chips
    that land, and forgive the ink a stroke loses within their boxes grown by their ink-to-ink clearances and the
    stroke's half width (§16); landed (`instruments.mjs` `LEADER_CLEAR_PX` and `MARK_CLEAR_PX`, the landed inks grown
    in `standing`, `inkOf` in `switchRun`; `e2eHelpers.test.ts`'s two SCOPE C109 cases, §15).
  - **S10 (Kakṣyā)** (C102, C118): landed, and C118 confirms it. The nodes' Badge stood after the Śodhana rules tag,
    its words drawn nowhere on the card, so it read as `rules (3)` unverified at 1440 and as the Kakṣyā rule unverified
    at 1280 (§11). `kakshya/model.ts` `shodRuleTags` now pushes the nodes' setting as `nodes count`, the hub's wording
    (W17), a setting tag (kind `variant`, its title saying the choice is unverified), and no unverified tag, so the line
    draws no Badge on any rung. The Badge stands beside drawn words of its own: in the Śodhana hub beside `nodes count`
    where the nodes change a pair (layout `shodHub`), and in the top-left `nodes [Unverified]` row where no trace is
    given (layout `tlRows`, C128); IN-kakshya §7, §15. Until the close-out wave's fix after verify 2 the tag's words
    were `nodes occupy`. The request's second option (the statement and each short form ending in the tag's words, the
    Badge first) is withdrawn: on every rung that draws the source, the Badge would stand after the citation (§11).
  - **IKe (test/e2e/lib)** (C118; landed, run `IKe-w6-r1`): `auditInstrument` asserts, on every rung the audit reads,
    that no rule line carries a Badge whose subject is the statement (§11). For each `.inst-rl-badge` on the line: (1)
    it is heard with no words of its own, that is, no visually hidden `: <words>` sibling follows it, since a Badge
    heard `Unverified: <words>` has a subject the line draws nowhere beside it; and (2) its drawn left neighbour (a
    visually hidden item skipped) is a host's tag chip (`.inst-tag`), the tag it qualifies, never the `what` box (`.inst-rl-what`: the
    citation on every rung that draws the source, else a form of the statement) and never a modern author's tag
    (`.inst-tag-modern`, C102). A failure names the instrument, the width, the Badge's title and heard words, and its
    neighbour's drawn text. This supersedes the close-out wave's C102 request to IKe, which asked that the Badge's drawn
    left neighbour end in the words it is heard with: that test failed the Strands' long statement (`BAV width split
    at 4` before `Unverified: BAV split at 4`), a form IK's wave-5 report called right as built. C118 takes every Badge
    heard with words of its own off the line, so no ends-with test remains. `instruments.mjs` `ruleBadgeProblems` is
    read at each of the 24 readings (the six widths, in both themes at both ratios) and after the switch away and
    back; `badgeCheck` makes one check per size where a reading holds a Badge (a line with none is the no-Badge note,
    SCOPE C83). The `e2eHelpers.test.ts` C118 cases mount the kit's own RuleLine: the Strands', the Strata's, the
    Kakṣyā's and the River's old placements fail, a wordless Badge after the `what` box fails, the Kāraka form passes,
    and the moved lines carry none. With S14's and S9's moves landed, the lines of the Strands, the Strata, the
    Kakṣyā and the River carry no Badge at any reading (run `IKe-w6-r1`: no reading holds one, so no C118 check is
    made). The Kāraka's line under either seven-kāraka scheme draws its Badge after the scheme tag (`7 kārakas, no
    PiK` or `7 kārakas, MK/PK`; run `S11-w5-v0-r1`, log lines 560 and 574), the form the Kāraka case passes. The
    River step's own drawn-neighbour check stays.
  - **IK and S11 (Kāraka)** (C144; detail-QA round 1, jaimini-66): the check above could not fail the one rung that
    moves the scheme tag. `auditInstrument` reads the Kāraka Ladder under the default eight-kāraka scheme (no Badge),
    and the seven-kāraka states ran only at 1440 and 1280 at 100 %, so a probe at 1280 × 800 and 200 % found the Badge
    after the `what` box (`… · BPHS 32.3–8 [Unverified]`, heard after the moved kārakāṃśa tag) while every check
    passed. The kit now moves a wordless Badge with the tag drawn directly before it (§11; `kit/rule` `movedAt`), and
    `karaka.mjs` reads both seven-kāraka schemes at 1280 × 800 at 175 % and 200 % zoom: at 175 % the Badge stands
    after its scheme tag (`ruleBadgeProblems`), at 200 % the scheme tag is in the title, no Badge is drawn, and the
    title and the heard words give the tag and then the Badge's words. `ruleLine.test.ts` holds the ladder's side:
    narrowed from 1600 px to 200 px, the Kāraka line's Badge stands after its scheme tag or is not drawn, and never
    after the `what` box.
  - **S14 (Strands)** (C118; landed): the Strands' three Badges leave the rule line. `ruleTags` now returns one
    settings tag (kind `variant`), whose title names the unverified choices. The split, degree-window and Kaṇṭaka
    Badges stand at the note line's end beside their own words (`.st-ukey`, IN-strands §8; run `S14-w6-r1`, log lines
    556–568). Before the move, `strands/model.ts` `ruleTags` put the split's Badge (heard `Unverified: BAV split at
    4`) first on the line. Under the defaults it stood after `Phaladīpikā 26 (gocara)` at 1512, 1600 and 1728, where
    it read as the citation unverified, and after `BAV width split at 4` at 1366 and 1440 (§11; run `S14-w5-v1-r1`,
    log lines 743–748). The Badges for `Sāṛhe Sātī: degree window` and `Kaṇṭaka: from Lagna` were heard with words
    the line never drew.
  - **S9 (Strata)** (C118; landed, SCOPE C138): the three Viṃśopaka Badges under non-default settings (the weights in
    the chapter 6 order, `exalted, mūlatrikoṇa or own: full` and `special horā`, each once heard `Unverified: <its
    words>`) left the rule line. `strata/layout.ts` `settingTags` now passes each as a setting tag (kind `variant`,
    note `unverified`) titled `Unverified…`, so the rule line carries no Badge and no tag of kind `unverified`. Each
    Badge stands beside its own words in the Vargas view's rules note `.vg-rules`, directly above the card (IN-strata
    §5, "The rules note").
  - **S16, S14, S15, S18 and the Pañcāṅga view's owner** (IR-SU Request 23): none; `setInstant` now reads the instant
    to the millisecond (§10), so a writer that reads its return needs no change.
  - **S18 (River)** (C102, C104): the double transit's Badge stands in the caption band beside `double transit` and
    the rule line carries none (landed); IN-river's note of the kit's scale SHIFT (`scaleShiftTween`, `axisScale`,
    `scaleStatic`, 'not adopted') reads that C104 removed them and the scale SHIFT is 2B.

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
| A layer's marks keyed by their index, so a mark entering a layer rewrote every later node | S18-layers-b2fix2/3 (the river's rows-on scrub) | `mount.test.ts` (a mark put first: the later nodes kept and unwritten) |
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
| A flex box dropped the space at the edge of each `Txt` run: `KakṣyāField`, `KārakaLadder`, `8kārakas`, `[setṢoḍaśavarga]` | S9, S10, S11, S13 reports | `ruleLine.test.ts` (the title, a tag's and a check's words one inline element), `demo.test.ts` |
| The rule line fitted `what` alone: at 1280 the tags and checks left `Rule` and empty room, or cut the line; a check that held had no title | S10, S12 reports | `ruleLine.test.ts` (the ladder's order; each width keeps the first rung that fits; a failed check stands first; every check heard and titled) |
| `Rule` cut in a 0 px box (`21 px of text in 0 px`): checks keyed by name, so two checks of one name left a stale check in the line at each step to the fold | S9 (strata under an unknown time at 1280, 1366, 1440 × 800), S10 (kakṣyā at 1280), S15 (orrery's Year) reports | `ruleLine.test.ts` (the strata's unknown-time rule line walked through the reporters' widths and back: no stale node, `Rule · <what>` within its room, the rung a fresh mount picks) |
| A rung measured for another layout kept: measured while the line was detached (a chart tab's content runs its layout effects before its host is attached) or hidden, and never picked again at the same width | S11 (`BPHS 32.3–8` dropped with 195 to 239 px free at 1440 after Settings), S11-JA reports | `ruleLine.test.ts` (shown again in a detached host, hidden and shown, rule changed while hidden, a neighbour's width changed: each picks the rung a fresh mount picks; nothing measured while unrendered) |
| The seven-kāraka rule dropped its citation before its elaboration at 1280 | S11 report (about 350 px against 382.5) | `ruleLine.test.ts` (C72's order: the long `what` with the source, its tags short, then moved, keeps the citation before `whatShort`; the seven-kāraka rule's first four rungs) |
| An `Unverified` tag drawn as a plain chip, not the shared Badge (W6) | S11, S13 reports | `ruleLine.test.ts` (the Badge, with the tag's title) |
| `kitMeasure(' ')` is 0 (the SVG probe drops a lone space), so a width summed from words left out their spaces | S10, S11 reports | `measure.test.ts` (`wordGap`, and each family measured and cached apart) |
| The noon scan held the grahas only: the Lagna and the time lagnas, written at the working moment, were never found | S11 report | `format.test.ts` (each of the six, in each of its six forms, found by both scans) |
| The noon scan held no distance from the Sun and no war's separation: the Grahas table's C and Yd titles printed them at the working moment under an unknown time and passed | S17, wave 4 review 1 (still open in wave 5) | `format.test.ts` (every graha's distance but the Sun's and each war's separation under both its grahas, in the seconds form and in words; one of each planted in a title found by both scans, and under Devanagari numerals; Śukra's `0°00′` inside a day range no finding) |
| The drawing's marks and texts read in scene order before its hit targets | S9, S11 reports | `mount.test.ts` (shift group `aria-hidden`) |
| `kit/keys.ts` and `kit/motion.ts` failed the node typecheck (DOM names), which reaches them through the instruments' model tests | S12, S13, IR-DA reports | the node program's typecheck (`kit/page.ts`) |
| The hit targets flat and the drawing fixed as a `group`, so T1-05's `role="grid"` over signs × rings could not be built | S10 report (REQ 9/35/58), Port-C review 1 | `mount.test.ts` (a `grid` mount: the rows in scene order, each target a gridcell whatever `hitProps` give, an outline ring in its row, a target with no row reported by the page checks) |
| T-IDLE's pixel pair failed with nothing written and nothing said of the difference, so a raster pass could not be told from a repaint | found in review of the e2e helpers (Port-C review 1) | `e2eHelpers.test.ts` (`idle` on two captures that differ: the difference's box and elements in the check; the captures, an unsettled one's previous too, written and named) |
| The focus sweep blind to the kit's own outlined ring: every key on a `hitOutlined` target read `no ring` | found in review of the e2e helpers (Port-C review 1) | `e2eHelpers.test.ts` (`focusSweep` on an outlined target: its ring read; a ring left unstroked fails) |
| A tween never drew its frame at p = 1 (it committed at the first frame past its duration), and T-MOTION compared the committed scene, so a frame(1) unlike the cold render (a jump at the commit) went unseen; the `100` shot fell just short of p = 1 | S11-JA report | `motion.test.ts` (the frame at p = 1 is the target itself, drawn a frame before the commit; the registry's counts), `e2eHelpers.test.ts` (`frameStrip`: the `-p1` and `-end` shots, the frame at p = 1 compared with the cold render, a strip with no frame at p = 1 failed) |
| T-MOTION's last capture and the cold one could raster apart with one DOM (the compositor kept a raster from before) | S11-JA report | `e2eHelpers.test.ts` (`frameStrip`'s raster shots: a layer of its own for one capture, the style put back) |
| T-PERF's scrub pressed one key, so an instrument that redraws only on a row change could not be measured | S9 report | `e2eHelpers.test.ts` (`scrubKeys` pressed in turn) |
| The light and dark rule lines of one card could differ at one width, and no check compared them | S9-VA report | `e2eHelpers.test.ts` (`auditInstrument`: the rule line set alike in both themes at each width) |
| The prefetch context had no home place, so an observer-place series was prefetched at the birthplace | S10-AV report | `cache.test.ts` (`useInstrumentTabs` schedules with the home place, again when it changes) |
| A place picked in the Transits view stayed in the view, so an instrument computed at the observer's place could not follow it | S10-AV report | `bus.test.ts` (`setPlace` per tab), `cache.test.ts` (a picked place schedules the prefetch again) |
| `InstantChip` never mounted: the time bar never named the view instant (I5) | S10-AV report (`FAIL I5: the time bar names the view instant`) | `mounts.test.ts` (the time bar holds the chip after its chain while its tab's instant is not now) |
| GPU raster's one-level differences between two captures of an unchanged card (C16), and captures taken before they settled (C25) | IK green, items 10 and 13; strata T-IDLE | the harness's raster-status check (`rasterization` off, §16), `e2eHelpers.test.ts` (`settledShot`: a capture counts once two in a row are equal; an unsettled one fails with C25's diagnostics, `captureFacts`) |
| An empty gap between `Rule` and the tags (the `what` box took the free space), and `Rule` alone kept where `what` short fitted beside the checks' count | S15 item 16 | `ruleLine.test.ts` (the tags follow `Rule · <what>`, the free space is room; the count rung keeps the short rule) |
| The checks abutting the rule where the free space is gone (one 6 px gap, the prototype's spacer gave 12) | S17-green-b2fix1 (issue #22) | `ruleLine.test.ts` (`.inst-rl-checks` padding; the fit counts it: no rung's line overflows) |
| The fold's and the count's figures in Latin digits under Devanagari numerals | S12, S15 reports | `ruleLine.test.ts` (the fold and the count in the display's numerals) |
| A Devanagari run on the rule line, in the spoken list or in the withheld sentence left untagged in the UI face | S13 report, Port-C review 1 | `ruleLine.test.ts` (rule line, spoken line and withheld sentence: each Devanagari run `sa-Deva`) |
| The rule line's dots in two inks, and its check labels lighter than the prototype's | Port-C review 1 | `ruleLine.test.ts` (each dot `.inst-rl-dot` in `--text-4`, a check's label at 500, a tag's `.01em` tracking) |
| A key an element inside the instrument already handled run again by the instrument's binding | S13 report | `keys.test.ts` (`defaultPrevented` is left to the element) |
| A T-IDLE mutation unnamed, so a drawing that kept drawing could not be found | S16 report | `e2eHelpers.test.ts` (`idle`: each distinct change named with its count) |
| No per-instrument node budget below INSTRUMENTS §1.11's 2500 | S17 report | `e2eHelpers.test.ts` (`perf` with `opts.nodes`; a budget over 2500 fails) |
| The mean nodes' motion scanned as a noon value though it holds all day | S17 report, C15 | `format.test.ts` (the mean nodes' motion forms out of the scan, the true nodes' in) |
| Jupiter's and Saturn's motion never scanned (a 1′ gate instead of `cellVaries`), so a noon speed printed for them passed T-STATE; a station day's `−0°00′00″` written as known; the mean nodes' longitude path written as their motion | Port-C review 1 (blocker) | `format.test.ts` (the reference chart's Ju and Sa motion forms in the scan; Saturn's station on 2023-06-17; the motion as the table's cell, never a path) |
| A graha moving under 1′ written as its noon point where its ends print differently (the table writes the path), and its seconds forms never scanned | Port-C review 1 | `format.test.ts` (Saturn on 1980-01-10 `Vi 3°26′ to Vi 3°25′`, the kit and the table one form; the reference Ju and Sa seconds forms found, bare and after the sign) |
| A noon scan built in Latin digits on a page in Devanagari numerals (four instruments passed no format) | Port-C review 1 | `format.test.ts` (the display's scan and the scan with no format find `Mo २२°२५′`; the latter holds every format's), `e2eHelpers.test.ts` (`stateCoverage`'s Devanagari pass; a Latin-only scan fails it) |
| A companion that is not one table called `the table` | S12 report | `checks.test.ts` (the sentence companion); the type narrowed to `'below' \| 'beside' \| 'above' \| { sentence }` (§7) |
| The rung not stepping back up from 1280 to 1440 | S16, S17 reports | `ruleLine.test.ts` (widened from 1280 to 1440, the rung a fresh mount sets) |
| A rung kept from another layout after a switch away and back, caught by one host step only, which read 0 px of room | Port-C review 1 | `e2eHelpers.test.ts` (`auditInstrument`: the rule line set as before the switch; `ruleRoom` reads the free space as room) |
| The busy-host-B view switch passing with host B idle (every request refused by validation) | Port-C review 1 (blocker) | `e2eHelpers.test.ts` (`viewSwitch`: a load refused, none given, or all answered before the press each fail; the requests sent with `prefetch: true`). Review 2: a branch for requests given but not sent could not run (the kit sends what it is given before it reads the load), so it is gone, and host B's load is cleared before each run, so an earlier run's never stands for the next |
| The busy half's p95 passed under `(busy host B)` with host B idle (`karaka: … (busy host B), p95 32.0 ms`, no request sent), only its companion check failing | IK's own karaka run after the fix above | `e2eHelpers.test.ts` (`viewSwitch`: the timing check fails too, naming the presses host B was not busy at) |
| A rule-line tag drawn in brackets | Port-C review 1 | `e2eHelpers.test.ts` (`auditInstrument` fails a tag whose words start with `[`) |
| A tag's bracket inside its words (`Cara [convention]`) passing the test of the first letter; a tag's kind told by fill and ink alone | Port-C review 1 of wave 3 | `e2eHelpers.test.ts` (a bracket anywhere fails), `ruleLine.test.ts` (the kind said before each chip, the dashed ring of a convention), `demo.test.ts` |
| A select in the card's head at the app field's 28 px beside 24 px controls | Port-C review 1 of wave 3 (the River's bhāva X) | `demo.test.ts` (the head rule), `e2eHelpers.test.ts` (`headControlProblems` in every T-AUDIT reading) |
| A failed copy shown as the idle icon | Port-C review 1 of wave 3 | `mounts.test.ts` (the cross, in `--negative` without a hover) |
| A Lagna failure printed as the bound itself (`0.0100°` for 0.01004°) | Port-C review 1 of wave 3 | `checks.test.ts` (as few figures as show it over the bound) |
| An Overview-hosted card never mounted afresh (`freshTab` had no section) | Port-C review 1 of wave 3 (C81) | `e2eHelpers.test.ts` (`freshTab` with a section: a refusal the hook gives named, the view alone required), `verifyHooks.test.ts` (the app's hook: its refusals and its open) |
| A warm run's paint in the `(cold)` p95; a held run counting labels it did not hold; a wait for an instrument with no deadline | Port-C review 1 of wave 3; review 2 (the deadline held only by a stand-in for `switchRun`) | `e2eHelpers.test.ts` (`viewSwitch`; `switchRun` itself: 5 s of frames waited for the registry entry, then its error, and an entry made at 4.9 s waited for) |
| T-AUDIT's no-probe reason counted as a check (C83) | Port-C review 1 of wave 3 | `e2eHelpers.test.ts` (a log line, no check) |
| The Electron profile dir left in the temp dir by a run that threw, timed out or was stopped | the lead's request (2026-12-13) | `cleanup.test.ts` (an exit, a throw, SIGINT, SIGTERM; the app process killed) |
| ASCII spellings of the varga tables' names never audited (`Lakshmi`, `Poorna`) | Port-C review 1 of wave 3 | `e2eHelpers.test.ts` (ASCII_NAMES holds every pair of its rule, read from vargaNames.ts) |
| The spoken list `aria-hidden` and heard only as the drawing's description, which Chromium cuts after about a hundred nodes (kakṣyā's 19 lines, the River's 113 heard in part), and no check read what the browser exposes | Port-C review 2 (blocker), the axprobe under Electron 45 | `mount.test.ts`, `demo.test.ts` (the list in the tree, the drawing's `aria-details`, no `aria-describedby`), `ruleLine.test.ts` (a host's drawing through `useSpokenListId`), `e2eHelpers.test.ts` (`axLines` on nodes shaped as Chromium's; `cutDescription`; `copyEqualsSpoken` and `axTree` fail a list out of the tree and a description cut short) |
| The view switch timed warm under `(cold)`: no way to empty the cache or hold the prefetcher, and nothing checked a run was cold, so no named exception was ever pending and none was timed | Port-C review 2 (blockers) | `cache.test.ts` (`clear` keeps what a mounted series reads and names it; the prefetcher held and let go; a view hit recorded with the instant its entry was asked), `audit.test.ts` (`viewHits`), `e2eHelpers.test.ts` (`viewSwitch` holds the prefetcher and clears before each press; a series read from an entry asked before it fails as not cold, and its paint and its landings count in no figure; a named exception never pending in a cold run fails, no waiver, C59). Held for the kit; a host whose cold path re-shows an `<Activity>` still fails it until it remounts (§14: S11, S18) |
| T-PERF timing a re-show (`<Activity>`, 7.5 ms) as a cold mount | Port-C review 2 | `mount.test.ts` (the registry's `firstPaintFrom`, `show` on a re-show, and `firstPaintSeq`), `e2eHelpers.test.ts` (`perf` fails a re-show and a cold mount with no new first paint, and leaves them out of the figure) |
| The rule-line ladder dropping the source before it shortened the tags (the reverse of T1-06), with no rung keeping the source beside the short tags | Port-C review 2 (blocker), IN-river's request | `ruleLine.test.ts` (C72's order, which replaced T1-06's: the checks fold, the tags shorten, the tags move to the title, then the source, then `what` shortens; the source kept with the short tags) |
| Copy as text's result silent to a screen reader; a press within 1.2 s of another read the earlier press's state, and the live region's earlier words, as its answer | Port-C review 2 | `mounts.test.ts` (the copy and the refusal announced), `e2eHelpers.test.ts` (`copyEqualsSpoken` waits for the button at rest; a press that does nothing fails, the region's earlier words not heard as its own) |
| Copy as text said `Copied` for good when its view was hidden within 1.2 s of a press (the timer cleared with the hidden view's effects and never set again): the e2e's wait for the button at rest timed out in kakṣyā's and karaka's state coverage, after the noon scan's copy and the switch to Settings | IK's own run after the fix above | `mounts.test.ts` (hidden 0.5 s after a press and shown 5 s later: idle 1.2 s after the showing; a second press keeps it 1.2 s from itself) |
| A run with two areas of one named exception pending counted twice (`next point in 40 of 20`) | IK's own kakṣyā run; review 2 of wave 3 (no test gave a label twice) | `e2eHelpers.test.ts` (`switchRun` gives a series of two areas once; `viewSwitch` counts a run that gives a label twice once, and fails a late one once) |
| A check's spoken words with °′″ (`Ke = Ra + 180°: holds`), and a setting named by its code in a withheld sentence (`under bavVariant bphsLiteralText`) | Port-C review 2 | `checks.test.ts` (`checkSaid`, the Nodes words, SAV's tables in the catalogue's words), `ruleLine.test.ts` (the label's glyphs hidden, its words heard) |
| The Devanagari noon pass run in Latin when the switch did not take, and still reported as both numeral systems | Port-C review 2 | `e2eHelpers.test.ts` (`stateCoverage`: a switch that stays Latin fails a check and runs no Latin pass under the Devanagari name; the numerals checked put back) |
| A focus ring off the focused target, or left on an item focused before, read as the ring | IN-karaka §12 (4), Port-C review 2 | `e2eHelpers.test.ts` (`focusSweep`: a ring over the next item, and a second ring drawn, fail) |
| Copy as text read back from the system pasteboard, which concurrent e2e runs share: another run's list read as this card's | S14-green (failed in r2, r4, r5, r6) | `e2eHelpers.test.ts` (`copyEqualsSpoken`: the page's own write read, a copy written over the pasteboard after it passes; a page that wrote none fails) |
| A focus ring through a neighbour's label read as a ring on its target (the kāraka fold's grown targets through `Aq`) | S11-green-b2fix1 (IN-karaka §12) | `e2eHelpers.test.ts` (`focusSweep`: a text within 2 px of the ring's line fails, named; the target's own, held whole, and one 3 px off pass; a drawn ring read along its own outline) |
| A T-MOTION difference carried by the tab's shared hover reported as bare pixels | Port-C review 2 (karaka's hover wash) | `e2eHelpers.test.ts` (`frameStrip` names the shared selection and hover at each capture), `audit.test.ts` (`recordShared`) |
| Two tags 6 px apart where the prototype sets 9; a segmented control in the card's head 1 px proud of the buttons beside it | Port-C review 2 | `ruleLine.test.ts` (the 3 px margin read by the fit), the e2e shots |
| `ruleRoom`, the e2e's reader of the room, a copy of `roomOf` tested only against hand-written numbers | Port-C review 2 | `ruleLine.test.ts` (`ruleRoom` and `roomOf` on one rendered line at six widths) |
| T-MOTION's last frame failed against the cold render where React wrote the same attributes in another order (an update appends, a mount writes in prop order) | Port-C review 2 of wave 3 (blocker; karaka's labels) | `e2eHelpers.test.ts` (`canonicalMarkup`: attributes and style declarations sorted, a namespace written where it changes; a missing attribute still differs; `frameStrip` writes both serialisations where they differ) |
| A period's start printed as a known date under an unknown time, with no kind of value in the noon scan to catch it | Port-C review 2 of wave 3 | `format.test.ts` (`noonInstants`, `scanInstants`: a date whose ends print alike is no instant; the kit and the e2e find the same), `e2eHelpers.test.ts` (`noNoonValues` fails a date standing as known, passes its range and a marked one) |
| T-STATE audited labels=hi, the polar place and reduced motion without checking they took effect; `setMode` returned at the click | Port-C review 2 of wave 3 | `e2eHelpers.test.ts` (`stateHolds`: the stored labels and the Devanagari runs drawn, the active chart's unknown time and polar warning, the media query; a setter that did nothing fails; `setMode` waits for the stored labels, and its languages are the Settings' modes, `labelModePatch`) |
| The D60 aṃśa and saṃvatsara names never audited for an ASCII spelling (`Marutwan`, `Kshiteesa`) | Port-C review 2 of wave 3 | `e2eHelpers.test.ts` (ASCII_NAMES holds every pair, read from vargaNames.ts and names.ts) |
| The rule line heard as one run (`BPHS 32.3–8 in force: 8 kārakas`, `holders tile the day holds`), and its hidden words copied with a mouse selection | Port-C review 2 of wave 3 | `ruleLine.test.ts` (the line's words as the accessibility tree reads them at the full, folded and `Rule`-alone rungs; every hidden word `sr-text`), `demo.test.ts` |
| An Unverified Badge drawing the component's words (`nodes`), a variant's box told by its ink alone | Port-C review 2 of wave 3 | `ruleLine.test.ts` (`Unverified` on every rung, the tag's title or words its title, its words heard after it), `e2eHelpers.test.ts` (T-AUDIT fails a Badge that draws other words) |
| The tags moved to the title all at once, the variant in force unnamed with room for it (116 px spare at 1280) | Port-C review 2 of wave 3 | `ruleLine.test.ts` (the ladder moves them one at a time from the last; the line keeps the first where it fits and the last does not; the walks see the rung) |
| The T-AUDIT reading of the rule line ran the checks together (`ranks follow advancementties flagged`) | Port-C review 2 of wave 3 | `e2eHelpers.test.ts` (each check an item, parted by ` · `; two splits of the same letters differ) |
| The app's side of `__verify.openChart` untested, and answering from the tabs of the render that registered it | Port-C review 2 of wave 3 | `verifyHooks.test.ts` (each refusal in words, the tab on the view named, a refusal while the tab is open and an open once it is closed, the one hook registered at the mount, `activeChart`) |
| `standsWhereItStood` compared straight strokes by their pieces, so a line re-broken around a landed label, or a pending word gone, read as furniture moved | Port-C wave 3 (S14, S18; SCOPE C61, C76) | `e2eHelpers.test.ts` (strokes by their line, the stretches each inks; a stretch lost only under the landed texts' boxes, one gained only within a pending word's box) |
| A view switch whose clock crossed a minute read the app's minute redraw as movement at a landing | Port-C wave 3 (S18) | `e2eHelpers.test.ts` (`switchRun`'s `crossed`; `viewSwitch` makes the run again, at most twice) |
| Copy as text's state read after the press, so a slow page read `idle` for a copy made; the button's 1.2 s seen in the next shot, and in T-IDLE's watch | Port-C wave 3 (S10, S14) | `e2eHelpers.test.ts` (the state the press's own change set; back at rest within 5 s, a check; T-IDLE waits for it at rest) |
| `freshTab` could not open Strength on its Gati sub-view | Port-C wave 3 (S16) | `e2eHelpers.test.ts` (`freshTab`'s sub option: passed to the hook; refused without its section, and by a hook of two parameters, before any tab closes) |
| `freshTab`'s sub option opened Strength on Gati, but S16's key 5 reaches Strength from the Overview, so no tab opened on another view could preset it; the hook was looked for after Delete | Port-C review 1 of wave 4 | `e2eHelpers.test.ts` (`freshTab`'s subs option: the hook's fourth argument; a hook of three parameters, an empty or self-naming preset refused before any tab closes; a preset view's panel mounted fails; no hook closes nothing) |
| T-STATE read the Orrery's polar place from the chart's birthplace, never the view's own place | Port-C wave 3 (S15) | `e2eHelpers.test.ts` (`stateCoverage`'s `holds`, used in place of the kit's reading; a reading of nothing fails) |
| The focus sweep read the Sandhi probe's masked ring whole, through the text its mask hides | Port-C wave 3 (S12; SCOPE C93) | `e2eHelpers.test.ts` (the ring's line kept where the mask's rects draw it, in the ring's own coordinates; a mask with no rect, no ring) |
| A step read the settings it began on before the app's debounced save, so a recovery put back a value the app had left | Port-C wave 3 (the shell) | `e2eHelpers.test.ts` (`settledRead`: two reads 350 ms apart agree, longer than `DISPLAY_SAVE_IDLE_MS`) |
| The settled reads left 50 ms past the 300 ms save, which a loaded machine can miss | Port-C review 1 of wave 4 | `e2eHelpers.test.ts` (`savedSettings`: the app's flush, then one read; the settled reads only without the hook, said once in the log) |
| Checks that could not fail: a frame given no engine value, a focus sweep of no key, the bracket and Badge checks of a rule line with none | Port-C wave 3 (SCOPE C83) | `e2eHelpers.test.ts` (each fails, or is a note counted among no checks) |
| The Strands' first pan waited a fixed 6 s for the prefetch | Port-C wave 3 (S14) | `e2eHelpers.test.ts` (`prefetchLanded`: the count at 0 for 1.5 s, a late schedule waited for, a held queue failing after 30 s) |
| T-AUDIT at two widths and 2x only, against T-AUDIT's six widths at 2x and 1x | Port-C review 1 of wave 4 (I7) | `e2eHelpers.test.ts` (`auditInstrument`: DESIGN's six widths read from DESIGN.md, each at 2x and 1x through the override, cleared after it and on a throw; a reading with no scene laid out at its ratio fails, named) |
| T-STATE without the second chart, and with T-EQ and Copy as text = the spoken list held once, in the plain state | Port-C review 1 of wave 4 (I7) | `e2eHelpers.test.ts` (`stateCoverage`: five states, the second chart read at the fixture's instant and place; T-EQ and Copy as text in every mode × state) |
| The noon check named the companion and inspector, which the River's step never scanned; a host printing period starts with a scan that registered none passed | Port-C review 1 of wave 4 (S18) | `e2eHelpers.test.ts` (`noNoonValues`: the scopes named as given; `instants: true` fails an empty registration, in both passes; `stateCoverage`: the companion scanned and checked shown) |
| `standsWhereItStood` forgave ink lost under any text after the landing, one that stood throughout included; a series' area forgave ink on a knock-out's terms, 6 px past its edge | Port-C review 1 of wave 4 | `e2eHelpers.test.ts` (only a text of a new signature forgives; a still label's trimmed end and a caption's gap fail; an area to 0.01 px, 3 px past it fails) |
| The focus sweep checked the ring only: a tabindex left on the item before, or a target with no name, passed | Port-C review 1 of wave 4 | `e2eHelpers.test.ts` (`focusSweep`: one Tab stop, the focused target; a name from `aria-labelledby`, `aria-label` or its `<title>`, a blank one failing) |
| A frame with no tolerance, and a rule line not drawn in any theme, passed | Port-C review 1 of wave 4 | `e2eHelpers.test.ts` (`checkFrames` names the missing tolerance; `auditInstrument` fails a rule line not drawn, at each width and after the switch) |
| T-TRAD's companion and instrument in view where 1 px crossed the window, or where they lay under the time bar; a shot of a card holding the time bar's chrome | Port-C review 1 of wave 4 | `e2eHelpers.test.ts` (`visibleBox` clipped by the main area; T-TRAD's 24 px each way, the pixels shown named) |
| A view switch made again as the minute turned left no word in the log or the figure | Port-C review 1 of wave 4 | `e2eHelpers.test.ts` (`viewSwitch`: a note per attempt with the minute, the count in the p95 check) |
| Opening a chart started engine host B: the prefetcher sent its first `prefetch: true` request at the chart's first paint | the quiet bench, 2026-12-14 (SCOPE C101) | `cache.test.ts` (nothing sent before a view request marked `hostB` is answered, or `markHostB`; the app's prefetcher starts held; the hook's `prefetching()` counts the held queue) |
| A rule line fitted while its checks pended refitted when they landed (the Strands' Badge moved 217 px; the Orrery's Day chip 141 to 63 px) | S14, S15 wave 3 (SCOPE C76) | `checks.test.ts` (`pendingCheck`: heard `computing`), `ruleLine.test.ts` (at five widths the pending line keeps its rung, its items and its checks' width when they land; the hourglass then the tick; a fold's icon the cross where any fails) |
| A variant tag whose words were the source's drew the citation twice | SCOPE C89 | `ruleLine.test.ts` (`rule in force`, the setting and the other option in its title, heard alone) |
| A variant tag whose words began with the source and went on (`Raman, yoga 1 (from the Moon only)` beside `· Raman, yoga 1`) drew the citation twice | SCOPE C108 (S13) | `ruleLine.test.ts` (`rule in force (from the Moon only)`, the host's title else the tag's words, no short form at any width, heard as drawn; `BPHS 36.3–4` does not begin with `BPHS 36.3`; a convention, or a variant holding the source past its start, unchanged) |
| A view instant could be set outside the engine's dates, and a refused move said nothing | IR-SU wave 3 (SCOPE C90) | `bus.test.ts` (the bounds from CIVIL_DATE_MIN and MAX; a refusal heard, nothing written; the ends accepted), `mounts.test.ts` `a refused move of the view instant` (`InstrumentStatus` mounted: `DATE_RANGE_MESSAGE` is what the live region says, a writer's words in the same task never replacing it; the instant stays; an accepted move says nothing; an unmounted status item says nothing) |
| The view instant's bound compared the raw JD, so the 12 JDs less than 0.5 ms below 2399-12-01 00:00 UT, read as that instant, were taken with no transit chart, and the 12 below 1800-02-01 00:00 UT, whose chart is served, refused | IR-SU Request 23 (wave 4) | `bus.test.ts` (`instantInRange` and `setInstant` read to the millisecond: 2399-11-30 23:59:59.999, 1800-02-01 00:00:00.000 and JD 2378527.499999999 taken; 2399-12-01 00:00:00.000, JD 2597610.499999999, 1800-01-31 23:59:59.999, a day beyond either end, NaN and ±∞ refused, the record unchanged and no listener called) |
| Copy as text shown again by an `<Activity>` said `Copied` for a full 1.2 s more, or for good | S14 wave 1, S17 wave 3 | `mounts.test.ts` (hidden at 0.5 s and shown at 1.0 s: idle 0.2 s later; shown at 5.5 s: idle at once; a second press counts from itself) |
| A drawn `+N` after a figure read as an addend (`3 ⇄ 12 · +1`) | SCOPE C86 | `audit.test.ts` (`12 · +1` fails, `lead there · +1` passes; Devanagari figures; a `+N` text of its own read against the nearest text on its line within 2 em), `domAudit.test.ts` (in the card's HTML and in the drawing; a hidden or unboxed `+N` not read) |
| Three copies of the key-cap button idiom, and none the Strands could take | S14, S18 wave 3 (lead's ruling) | `mounts.test.ts` (`CapButton`: the key in the cap, the action its name; a cap that cannot act aria-disabled and still pressed; instruments.css's one idiom) |
| A rule line with one short form could not step down through a second (the Strands' unknown-time line at 1440) | S14 wave 3 | `ruleLine.test.ts` (`whatShort` as a list, widest first: each form's rungs in turn; one string the list of one; the drawn line steps through them) |
| The card's note stood 1 px below the title's baseline (centred in the row) | S10, S12 wave 3 (SCOPE C58) | `ruleLine.test.ts` (the note's line box from the title's top, on the title's strut) |
| A hit target over a text covered the text's hover title | S15 wave 3 | `mount.test.ts` (`titleHit`: the rect's `<title>` child, none without) |
| A readout of the view instant that printed as a noon value was found as one | S15 wave 3 | `format.test.ts` (`noonScanAt`: the readout set aside by both scans; the value elsewhere still found) |
| A cold number-key run could not start with the Sandhi probe off t₀, nor open Strength on Gati | S12, S16 wave 3 | `cache.test.ts` (`prepare`'s trial offset, in the tab alone; a refused figure presets nothing), `verifyHooks.test.ts` (`openChart`'s sub-view; one the view has not refused in words) |
| A host's own `<title>` passed through `hitProps` dropped by the kit's own child: every kāraka change mark and strata cell lost its tooltip | Port-C review 1 of wave 4 | `mount.test.ts` (the host's `<title>` kept where the scene gives the target none; a target titled both ways throws, naming it) |
| A target's title that repeats its label heard twice, as its name and again as its description | Port-C review 1 of wave 4 | `mount.test.ts` (an empty `aria-description` where the title is the label; a host's own description replaces it) |
| A date's range written with an unspaced en dash, read into the dates' hyphens; the kit's example of an instant named with its daśā level capitalised (C46) | Port-C review 1 of wave 4 | `format.test.ts` (`noonInstants`: `2011-08 – 2011-12` and `between 2011-08 and 2011-12`; the instants named `Ve mahādaśā start`, the level in lower case) |
| `window.__verify.activeChart()` gave no instant or place, so every second chart failed `the state holds` (`jdUt undefined, place null`) | Port-C review 2 of wave 4 (IKe's request of wave 4) | `verifyHooks.test.ts` (the reference chart's facts; the fixture's second chart at its instant exactly and its place, in the tab made active, and the first again) |
| `window.__verify.openChart` took three parameters, so `freshTab`'s `subs` always threw and no view reached from another could be preset | Port-C review 2 of wave 4 | `verifyHooks.test.ts` (four parameters; a preset of an unknown view, an unknown sub-view or the opened view refused in words before the library is read; Strength's sub-view preset with Strength not shown; a failed open presets nothing) |
| In a full cache a key read through a long step was the first evicted once let go: the River's return to X = 10 drew its gocara lanes and bracket computing | Port-C review 2 of wave 4 | `cache.test.ts` (a series that moves to other keys and back finds the keys it left; an unmounted series' entry goes only after 256 newer ones) |
| The dot between two checks heard (`: holds; · ties flagged`) | Port-C review 2 of wave 4 (IN-karaka) | `ruleLine.test.ts` (every generated glyph of instruments.css has an empty alternative; the separator's own rule) |
| The rule heard in its drawn shorthand: the Kakṣyā lords by their abbreviations, the kāraka count `30 degrees − d` against its rows' `less` | Port-C review 2 of wave 4 (IN-kakshya, IN-karaka) | `ruleLine.test.ts` (`whatSaid` heard in place of `what`, its angles in words; the drawn line and its title the host's `what`; none given, heard as drawn) |
| A disputed reading tagged `variant` heard `in force: disputed` | Port-C review 2 of wave 4 (IN-yoga) | `ruleLine.test.ts` (kind `disputed`: drawn as a variant's chip, heard `disputed` alone or before its other words, never after `in force:`) |
| §11 held that a rule-line Badge first among the tags stands beside the statement's last words on every rung; where the source is drawn it stands beside the citation (the Strands at 1512: `… · Phaladīpikā 26 (gocara) [Unverified]`) | Verify 2 of the close-out wave (SCOPE C102; C118 then took every Badge whose subject is the statement off the rule line) | `ruleLine.test.ts` (the Strands' Badge after the citation, the long statement, the short one, `Rule`, its heard words the neighbour's last only beside the short one; the Kāraka scheme's Badge after its tag while drawn, else not drawn: SCOPE C144) |
| The plus key written `+` in `aria-keyshortcuts`, the attribute's delimiter: the River's Zoom in said `+`, the Strands' `Plus` | Port-C review 2 of wave 4 | `mounts.test.ts` (`CapButton`: `Plus` for `+` or `Plus`, `Shift+Plus` for `Shift++`, other keys as given) |
| The strands' instant line, broken about a station letter's leader and circle and a BAV chip as they land, read as moved (`line.st-inst … 192.27–224.88, 347.97–388.58 no longer inked`): only landed texts forgave lost ink | S14 wave 4 (SCOPE C109) | `e2eHelpers.test.ts` (`standsWhereItStood`: a landed leader, circle and chip forgive within their ink-to-ink clearance and the line's half width; one that stood throughout, one off the line, a rect round no landed text, and a hairline past the clearance fail; `switchRun` reads each inked circle, rect and leader, never a transparent hit target) |
| A text compared by its raw anchor attribute, so a pin-anchored text the minute's tick moved 3e-4 px read as moved | S18 wave 4 | `e2eHelpers.test.ts` (`switchRun`: a text's anchor to 0.01 px, as a box mark's) |
| Standing signatures rounded to 0.01 px and compared as strings, a stroke's line keyed so too: a 6e-4 px drift across 12.635 read as moved, and a circle that stood throughout, drifting so, read as landed and forgave ink lost under it | Detail-QA round 1 (residue-77, dashas-35) | `e2eHelpers.test.ts` (`pairWithin` and `standsWhereItStood`: a text, a box mark, an ink and a line drifting 6e-4 px across a rounding edge stand, and the text and the circle forgive nothing; past 0.01 px, or turned 1e-3 rad, they moved; `switchRun` reads anchors and boxes to 1e-4 px) |
| `viewSwitch` gave `__verify.prepare` no trial offset, so the Sandhi step preset it itself in `cold()` | S12 wave 3, IK wave 4 (§13) | `e2eHelpers.test.ts` (`viewSwitch`'s `trialOffsetMs`, the hook's fourth argument, in every run; 0 is preset, none given passes none) |
| The card's note 1 px below the title's baseline had no kit check; only the Kakṣyā step held its title to the lead's | S10, S12 wave 3, IK wave 4 (SCOPE C58) | `e2eHelpers.test.ts` (`headNoteProblems` at every T-AUDIT reading: 1 px low and 0.75 px high fail, named by the note's drawn words; 0.5 px is level; each marker removed) |
| The focus sweep failed a text exactly 2 px from the ring, which §4 calls clear | S9 wave 3, IK wave 4 (§4) | `e2eHelpers.test.ts` (`focusSweep`: 2 px below and beside the ring pass; 1.9 px fails) |
| Words announced just before a Copy as text press could be spoken after the copy's, leaving it unheard (1 press in 13) | S17 wave 3, IK wave 4 | `e2eHelpers.test.ts` (`pressCopy` presses once the live region has stood quiet 300 ms; words in the first wait wait again; a region never quiet goes ahead after ten waits, and an unheard copy says so) |
| A rule-line Badge standing for the statement (the Strands' split after the citation: `… · Phaladīpikā 26 (gocara) [Unverified]`, heard `Unverified: BAV split at 4`) | Verify 2 of the close-out wave (SCOPE C118; §11, §14 IKe) | `e2eHelpers.test.ts` (`ruleBadgeProblems` on the kit's own RuleLine: the Strands', the Strata's, the Kakṣyā's and the River's old placements fail, and a wordless Badge after the `what` box; the Kāraka form passes; the moved lines carry none; `auditInstrument` fails at each width and after the switch away and back, naming the instrument and the width, and a line with no Badge records no check) |
| The Kāraka scheme's wordless Badge left drawn after the `what` box on the rung that moves its scheme tag (`… · BPHS 32.3–8 [Unverified]` at 1280 × 800 and 200 %, heard after the moved kārakāṃśa tag); the e2e never read a seven-kāraka scheme there | Detail-QA round 1 (jaimini-66; SCOPE C144) | `ruleLine.test.ts` (`rungTags`, `movedTagsText` and `movedTagsSaid`: the Badge moves with its host; the narrowing Kāraka line's Badge after its tag or not drawn), `karaka.mjs` (both seven-kāraka schemes at 1280 × 800 at 175 % and 200 %) |
| The moved wordless Badge's title written bare after its tag and `; ` (`… Rāhu not included.); Unverified: BPHS 32.1–2 takes … the Sun to Saturn; leaving out … by secondary sources only.; kārakāṃśa: …`): its own `;` read as the separator between tags and its full stop ran into it, in the title and the heard words | Detail-QA round 1 (G2 minors 3 and 4; SCOPE C154) | `ruleLine.test.ts` (`movedTagsText` and `movedTagsSaid`: the Badge's sentence inside its tag's brackets, after the tag's title, for a Badge title in the shared grammar, one not in it and none, and for a tag with no title and one with no closing full stop; no `.;`), `karaka.mjs` (`badgeWithScheme` at 1280 × 800 and 200 %: the title and the heard words hold the tag with the Badge's title in its brackets) |
| Copy as text waiting for a registry entry a banner card never makes (the wait timed out, or passed on another tab's mount of the same id) | S17 wave 5 (run S17-w5-r1) | `e2eHelpers.test.ts` (`copyEqualsSpoken` waits for the entry only where `cardHoldsDrawing` finds a drawing; a banner card is checked with a note; a card with a drawing still waits) |
| A value of the page's instant read as a noon value: the Transit companion's Jupiter `Le 2°44′` against the noon Lagna `Sc 2°44′` failed the scan for a whole day | Detail-QA round 2 (r2-9; SCOPE C166) | `e2eHelpers.test.ts` (`instantTexts` in the six forms, every angle rule, both numeral systems; `a match that is also a value of the page’s instant is set aside`: set aside where the tab follows now, each with a note; none where the instant is set or the engine refuses) |
| A step read what Copy as text wrote from the system pasteboard, which a concurrent run had written since (a FAIL in the Strata step) | Detail-QA round 2 (r2-3, r2-4, r2-18; SCOPE C167) | `e2eHelpers.test.ts` (`copyEqualsSpoken` returns `pressCopy`'s captured write: a copy written over the pasteboard after the press passes, a page that wrote none fails); the Strata, Sandhi Ladder and Bhāveśa steps read it, never the pasteboard |

## 16. The e2e helpers as built (INSTRUMENTS-PORT §4.12)

`e2eHelpers.test.ts` drives the helpers below through a fake `ctx` with the harness's surface, whose `setTheme` takes
only the theme ids the harness's does (read from `harness.mjs`). Every pass a helper asks of its step is required: a
step that leaves one out fails a check that names it, never skips the pass. A targeted run (`E2E_STEPS`) loads only the instrument
steps it names (`e2e.mjs`), so a step file mid-edit in another package (a `strands.mjs` that did not parse stopped
every targeted run for a time) stops no one else's run; a full run loads them all. A step that throws fails the run
there and stops it, and `finish` still runs (the report written, the app closed); the run's Electron profile dir
(`jyotish-e2e-*`) is removed on every way out of the process, a launch that fails, the process's exit, SIGINT,
SIGTERM and SIGHUP (a closed terminal) included, with the app's process killed if it still runs (`lib/cleanup.mjs`;
the lead's resource-leak request of 2026-12-13). The screenshots and the report stay, in a packaged run's scratch
folder too: they are what the run is for, and each shot's line names its file. A shot of an element (`ctx.shot` with a
locator) is the part of it the window shows (`visibleBox`, `lib/boxes.mjs`: its box clipped by the viewport and by
every ancestor that clips), so a card running past the main area's foot is shot without the time bar and status line
drawn over it; what is cut off is a note in the log (review 1 of wave 4: the karaka shot held the time bar's chrome).
A shot of several elements (`ctx.shot` with an array) is the box that holds what the window shows of each, 8 px round
it, cut to the region they show in (`visibleBox`'s `clip`: the viewport cut by every ancestor that clips), so it holds
no time bar or status line either (review 2 of wave 4: the karaka unknown-time shot of the card and its table did).
Each step reads the settings it puts back after a throw (`recover`) only once they are saved (`savedSettings`): where
the app flushes its pending display save on asking (`window.__verify.flushDisplay()`, resolved once the pending save,
or with none pending the save still in flight, is stored; `false` where there was neither, or where the save failed,
which the harness reads as no flush; the shell's `AppProvider` sets it
while mounted, in state.tsx's own structural type of `window.__verify`, so the kit registers nothing for it), one read
after the flush; else two reads 350 ms apart
(`SETTINGS_SETTLE_MS`, past state.tsx's 300 ms `DISPLAY_SAVE_IDLE_MS`) agree, at most 3 s, and the run's log says
once that it reads so (the shell's request: a display change made in the last 300 ms of the step before was read
unsaved, and a recovery put back a value the app had left; review 1 of wave 4: 50 ms of margin, under load, still
reads a late save unsaved).

- **T-ANG / T-TIME** (`readMarks`, `checkFrames`): every element that names a frame is read from its drawn geometry at
  the points §4 names (a path at every `M` and `L` vertex; a path drawn with arcs, a sector, is unread and fails, as in
  the kit). A circular frame's error is an angle: |wrap180(drawn θ − frame(v))| in degrees, F3 included (its count is
  read for the message only, in [0.5, 12.5)). An F5 point mark is checked on both axes against the engine's `{t, lon}`;
  an F5 path at every vertex, its instant read from x (within the frame's window) and its longitude from y against the
  engine's longitude at that instant (`lonAt`), with the F4 tolerance (1 s) and the angle tolerance. A frame given
  no engine value fails: a check of nothing cannot fail (SCOPE C83); so does one given no tolerance, a `tol` or
  `tolSec` that is not a finite number (review 1 of wave 4: an undefined tolerance compared false, and passed).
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
  at that size and returns its page, from which every later value is read, or remounts the card in place: the lib's
  `coldMount(ctx, id)` presses the card's Collapse, which unmounts its body, empties the cache of what no mounted
  series reads, and presses Expand; or a step's own remount). Each must be a mount: a first paint newer than the one
  before it (the registry's `firstPaintSeq`, waited for up to 10 s) that the drawing registers as a mount's
  (`firstPaintFrom: 'mount'`, §7). A drawing an `<Activity>` showed again, one that does not say, and a cold mount
  with no new first paint each fail a check that names them, and are left out of the figure (review 2: karaka's
  `switchBack`, a re-show, timed 7.5 ms against about 25 ms for a mount); scrub as the p95 frame time over 120 key
  presses (the step's `scrubKeys` pressed in turn, e.g. a step out and a step back so the scrub stays within the
  drawing's range, read after each run's cold mounts; or its one `scrubKey`), MORPH as the p95 frame time over the transition (each sample the frames recorded during it), each the
  median of 3 runs, and the drawing's node count, each checked against INSTRUMENTS §1.11:
  first paint ≤ 50 ms, a scrub or MORPH frame ≤ 8 ms, ≤ 2,500 nodes, or the instrument's own lower node budget where
  its spec sets one (`opts.nodes`, e.g. the Bhāveśa web's 300, IN-bhavesha; a budget over 2,500 fails a check that
  names it), with the 1-minute load average and the Electron process count beside. Each sample is the frames the span recorded, read by the registry's `frameCount` (the last
  `frameCount` − (the count before) of `frameMs`; the page's list is never emptied), and fails when it is empty or
  longer than the 600 `frameMs` keeps. (`viewSwitch`): at 1440 × 900 and 1280 × 900, 20 cold switches, and 20 more with load
  running on host B at the key press (`busyHostB`, required); each from the key press to the paint after the
  instrument's entry is made. The step's `busyHostB` gives the requests (`hostBLoad(ctx, chart)`: four trial charts of
  a saved chart at offsets of 1 s to 4 s, `sensitivity: false` as validation asks of a trial chart) and the kit sends
  them itself with `prefetch: true`, keeping each one's answer in the page (`sendHostB`); at the press it reads how
  many are still unanswered (`hostBAtPress`). A busy run fails unless host B is busy at the press: a request was
  given, none was refused (the refusal's code and message are named, before the press or after it), and at least one
  is still in flight when the key is pressed. (Before, each step fired four requests the validator refused at once,
  `a trial chart needs sensitivity: false`, and the check passed with host B idle: 640 refusals in one passing run.)
  The busy half's p95 is a busy-host-B figure only when host B was busy at every press: where it was not, its timing
  check fails too and says at how many presses host B was not busy, never a p95 under `(busy host B)` measured idle.
  Each run asserts p95 ≤ 150 ms; that every pending series at the paint is a named exception; that each
  named exception's series lands within its figure, timed from the first view request after the press
  (`__verify.viewRequests`); and that nothing moves when it lands: no `layout-shift` entry (each one named by its
  sources: the node, its box before and after), and every element of the drawing that stood before the landing stands
  where it stood (`standsWhereItStood`): a text at its anchor and any other mark at its box, read to 1e-4 px and paired
  before with after within 0.01 px (`STAND_TOL_PX`, `pairWithin`) (S18 wave 4: the minute's tick moved a pin-anchored
  text 3e-4 px, read as moved while the anchor was compared as its raw attribute; detail-QA round 1, residue-77:
  signatures rounded to 0.01 px and compared whole read a 6e-4 px drift across 12.635 as moved); a straight stroke (a
  `line`, or a `path` of straight pieces all on one line) by its line, never by its ink pieces or by the elements that
  draw them (SCOPE C61, C76): the strokes of one class on one line (unit vectors within 1e-4, `LINE_DIR_TOL`, offsets
  within 0.01 px) are read together as the stretches of the line they ink (each piece of a path its own stretch), so furniture drawn anew in more or fewer pieces about texts that land (the strands' year rules and the
  Moon staff, S14) is compared as the line it draws. A stretch inked before the landing and not after is the knock-out
  round a label that landed, and no move, where it meets the boxes of the texts that landed, grown by the widest
  clearance a stroke keeps from a text (2.5 px, IN-sandhi's probe), and lies within them save stretches shorter than
  the longest piece an instrument leaves undrawn (4 px, IN-sandhi's `STEM_MIN`) (R23: IN-sandhi's t₀ and the probe's
  stem broken round BT5's tick labels). A text landed where, after the landing, it has a signature (`text x y
  anchor`) no text had before it, counted as a multiset: a label that stood before and after forgives no ink lost
  under it (review 1 of wave 4: an end moved back under a still label read as standing). The circles, leaders and
  chips that land with a series forgive lost ink as the landed texts do (SCOPE C109, extending C61 and C76; S14: the
  strands' instant line, re-broken about a station's letter, its leader and its open circle as they land, read as
  moved): a stretch lost where it meets their boxes and lies within them, save stretches shorter than `PIECE_MIN_PX`,
  is no move. Each box is grown by the ink-to-ink clearance a stroke keeps from that mark (IN-strands §4) and by the
  broken stroke's own half width (its `stroke-width` as drawn): a circle's box (cx ± r, cy ± r) by half its stroke and
  1 px; a leader's piece (`.inst-leader`) by half its 1 px width and 2 px; a chip's rect (a knock-out chip drawn as a
  `rect` behind its text: the Strands' BAV chips, `st-chip`, the one host that draws them) by half its 1 px border and
  1 px. The page reads a chip as a `rect` that lands holding the centre of a text that lands, so no class is named in
  the kit, and a mark drawn with no ink (no stroke and no fill, as a transparent hit target) as none; half a stroke is
  its computed `stroke-width` in the drawing's units. Such a mark landed where, after the landing, its signature (its
  kind, class and box) is one no mark had before it, counted as a multiset, as texts are; a circle, leader or chip
  that stood before and after forgives nothing. A stretch inked after and
  not before is no move where it lies within the box of a series' area under `[data-pending]` that stood before the
  landing, to 0.01 px (`STAND_TOL_PX`) and with no gap, the area a hard box that needs no knock-out's clearance (§11:
  laid out at its final size, nothing drawn inside it until the series lands, so a rule the series' rows carry is
  inked in it then; the kāraka changes' column, whose axis runs exactly its width, IN-karaka; review 1 of wave 4: the
  knock-out's terms forgave ink 6 px past the area); or, on the knock-out's terms, within a scene's own pending words
  under `[data-pending]` (a `text` or `tspan`: the strands' `strands: computing` on the Moon staff, IN-strands §5),
  whose leaving is the named landing (C76). Any other stretch lost or gained has moved: an end trimmed to no text that
  landed, a stroke grown outside a series' area, one off its line. The pending words and areas are never compared themselves (an element under `[data-pending]` is the series'
  area). Any other mark by its box. A run in which the page's clock moved and turned a minute between the two
  readings, or in the 2 s before the first (`MINUTE_SLACK_MS`: the app's now moves at each minute, display §8.2,
  `NowProvider`'s tick 20 ms after it and the render after that), is made again once the page's clock stands 2 s past
  that turn, at most twice (`MINUTE_RERUNS`), and the attempt made again counts in no figure and no check: the minute
  moves the marks that show now (the river's now pin, its label, the age at it and the ±U key, S18), which is no
  landing. A clock that stands still (a step's frozen `Date`) turns no minute, and an attempt begun 2 s past the turn
  never reads that turn again (review 2 of wave 4: kakṣyā's clock, frozen on 12:00:00, read as turned in every run,
  and one real turn cost two attempts). Each attempt made again is a note in the run's log (the size, mode, run and
  attempt, and the minute the page's clock turned to), and the size and mode's p95 check says how many were made
  again, so a run whose switches were mostly made again does not read as a clean one (review 1 of wave 4); a run the
  minute turned in at every attempt fails, named.
  A run's pending labels are each read once (a label that several areas carry is one series, so the landing waits
  for each label, never for a count of areas), from the card on screen (the one whose box is rendered, never a hidden
  tab's card of the same id) and from the companion where the step names it (`opts.companion`, a selector whose
  `[data-pending]` cells are series of the switch too).
  Each run is cold, and checked so (R-R; SCOPE C59: cold means a first mount with the tab's request cache empty and the
  prefetcher paused; review 2: the `(cold)` runs timed a warm cache, so no named exception was ever pending and none
  was timed): before `opts.cold()` the kit holds the prefetcher, and after it empties the cache of every entry no
  mounted series reads, through the kit's cold-start hook (`window.__verify.cache`, §13; a page without `clear`,
  `pausePrefetch` and `hold`, or without `__verify.prepare`, fails a check); the prefetcher is let go and every hold
  released when the switch is done, even when it throws. `opts.cold()` makes the press a first mount: for a view an
  `<Activity>` keeps, the lib's remount helper `freshTab(ctx, chart)` closes the saved chart's tab and opens it again,
  a new tab at its defaults where no view has been shown and whose keys no entry holds. With `{ section }` (SCOPE C81:
  a card hosted on the Overview, or any view a step names) the app itself opens the saved chart on that view alone,
  through `window.__verify.openChart(name, section)` (`kit/audit.ts` `registerOpenHook`; `InstrumentStatus` registers
  the workspace's `open(chart, { section, sub })` once, at its mount, reading the workspace of the last commit through a
  ref, so a tab closed is closed to it at once), so the tab mounts that view and no Overview; the hook names why it
  opened none (an unknown section or chart, the library unread, the chart's tab still open), and `freshTab` then checks that one panel is
  shown, the section's, and that no Overview panel is mounted in the tab. The hook, and the arguments it takes (its
  `length`), are read before the chart's tab is closed: a hook missing, or one that cannot take what is asked, throws
  with the tab left open (review 1 of wave 4: the hook was looked for after Delete). With `{ section, sub }` (S16: Strength's
  Gati, a shell sub-view, not an instrument's segment) the hook's third argument presets that section's sub-view in the
  new tab before the view first shows (`window.__verify.openChart(name, section, sub)`, built in wave 4: the hook
  refuses, in words, a sub-view the section has not, `strength has no sub-view nowhere (strength, ashtakavarga,
  gati)`); a hook that takes no third argument cannot, and `freshTab` throws, naming it, rather than open the view on
  its default sub-view. A `sub`
  without a `section` is refused. With `{ section, subs }` (S16's key 5: Strength reached from the Overview opens on
  Gati) the hook's fourth argument presets other views' sub-views in the new tab (`subs`, a view → its sub-view,
  `window.__verify.openChart(name, section, sub, subs)`; requested of IK's `OpenHook` in wave 4 and built in review 2
  of wave 4, when the hook still took three parameters, so `freshTab` threw: the hook refuses, in words and before it
  opens anything, a view the view bar has not, a sub-view that view has not, and the section itself, whose sub-view is
  the third argument; it then opens the tab through the workspace's `open(chart, { section, sub })`, unchanged, and at
  the commit that adds the tab sets each preset through the workspace's own `sub` action, before the browser paints
  and before any other view of the tab can show), so a view first shown by the timed press shows its preset sub-view;
  `freshTab` then checks that no preset
  view's panel is mounted by the open (its first show would not be the press). A hook of fewer than four parameters
  cannot, and `freshTab` throws, naming it; `subs` empty, naming a sub-view not a non-empty string, given without a
  `section`, or naming the section itself (whose sub-view is `sub`) is refused. `opts.prepare` (an
  instrument's state, `{ segment: 'figure' }`), `opts.open` (the tab's open keys, `{ 'river.rows.yogini': true }`)
  and `opts.trialOffsetMs` (the tab's trial offset in ms, the hook's fourth argument, §13: `3600000` sets the Sandhi
  ladder's probe at `+1:00`; S12's request, wave 3) are preset through `__verify.prepare` after `opts.cold()` and before the
  press, so a segment-gated drawing is first mounted in its segment. A run is warm, and fails as such, where the
  drawing at the timed paint is one an `<Activity>` showed again (the registry's `firstPaintFrom`), where the view
  read a series from an entry asked before the press (`__verify.viewHits`, §13; one a series still on screen keeps is
  named), or where no view request preceded the timed paint (`__verify.viewRequests`), unless the step declares that
  the instrument reads no engine series (`opts.asks: false`: its first mount is then the cold switch, and a view
  request after the press fails the declaration). A warm run times nothing (review 1 of wave 3: its paint went into
  the `(cold)` p95): its paint is in no figure, its pending labels count in no run, and the p95 check fails while any
  run of the 20 is not cold, saying how many (`p95 not measured (no cold run)` where none is). Per mode and size, each
  named exception must be pending at the paint in at least one cold run, so its landing is timed (R-H), the runs it was
  pending in named. Where one was pending in none of the 20, the switch is run again for it, at most 3 times, its
  series held (`hold`) until the timed paint and let go then: those runs time its landing (an upper bound, §13) and its
  stillness, and stay out of the p95; a held run counts for the labels it held only, and only when cold, and a hold
  that no view request after the press asked for held nothing and fails, named. A held run reads its paint once every
  series it holds shows pending on screen (`switchRun`'s `held`: frame by frame after the registry entry, at most
  `landMs`; SCOPE C141), so a series the view asks only after another lands is held pending at that paint (the Expand
  switch's BT1 and BT5, asked from the landed chart, IN-sandhi §8); a run that holds nothing reads the paint after the
  registry entry as before. One still never pending fails, unmeasured. There are no waivers (C59: `opts.neverPending` is gone). A press that makes no registry entry for the
  instrument within 5 s fails, named, and is timed in no run (review 1 of wave 3: the wait had no deadline).
- **The prefetch landed** (`prefetchLanded(ctx, label)`; S14's request of wave 3: the Strands' first pan waited a
  fixed 6 s for the prefetch of its pan-out window): reads the kit's count of the prefetches queued or running
  (`window.__verify.cache.prefetching()`, §13) every 100 ms until it has stood at 0 for 1.5 s (`PREFETCH_QUIET_MS`,
  longer than the 1 s the prefetch driver's idle call may come late, `IDLE_LATE_MS` in `kit/cache.ts`, so a prefetch
  a state change has yet to schedule is waited for), at most 30 s (`PREFETCH_LAND_MS`), and records a check: a count
  never back at 0 fails, naming the count left and the most seen (a queue held by C101's gate counts, so a step whose
  view never started host B fails rather than wait for a prefetch that cannot come), and so does a page without the
  hook.
- **A forced failure** (`window.__verify.cache.fail(key)`, §13; SCOPE C172(d), C176): beside `hold`, which keeps answers
  pending, a step makes a series' requests fail, so a view's failed state is read in the app (its words
  `<label>: could not be computed`, its pending hatch gone, its note), never only in a unit test that cannot draw the
  measured scene. The step unmounts the view and empties the cache of what no mounted series reads (`clear`) before
  it sets the hook, since an entry answered before stays answered, and ends with `fail(null)` and the same
  `clear` after the view is unmounted again, so no later step reads a forced failure. A page without the hook fails a
  check that names it. river.mjs's failed-state step (IN-river §4) forces DA1 (`Link bodies`) and the double
  transit's GO3 (`Double transit`).
- **T-IDLE** (`idle`): waits for the instrument's audits, for no `[data-pending]` series in its card, for the card's
  Copy as text at rest (`data-state="idle"`, within 5 s: a press says `Copied` for 1.2 s, the answer to a press, not
  idle work; S10), then, in the
  test's own time, until the page's clock stands 2 to 40 s into its minute (`IDLE_IN_MINUTE_MS`: the app's now moves at
  each minute boundary, display §8.2, and a drawing that shows now redraws then, a change, not idle work; the river's
  step held its own watch so, S18-layers-b2fix1; a page clock that stands still ticks no minute), and for its audits
  again (the landing, or the minute, commits a new scene); then for 3 s nothing in the card mutates and no frame is recorded
  (the registry's `frameCount` does not move: `frameMs`'s length stops growing at 600, so it would read 0 frames under
  an instrument still drawing), 2 s in `document.getAnimations()` is empty, and two screenshots of the card 500 ms apart are byte-identical.
  A mutation is named in the check (S16's request): the distinct changes, at most 6, each the changed element's tag
  and classes (a text's parent element for `characterData`) with the attribute changed or `childList` or
  `characterData`, and how many times (`6 mutations, 0 frames: text.sy-lbl characterData ×4, g.sy-now childList ×2`).
  Each screenshot is a settled capture (`settledShot`: taken until two in a row are equal, at most 6 more), with the
  caret left as it is (`caret: 'initial'`: Playwright's caret hiding writes a style into the page, which is a
  mutation); a capture that never settles fails a check of its own (C25, below). Every capture is of the whole
  viewport, cut to the element's box in the page (`viewportShot`: the element scrolled into view, its box from its
  floor to its ceiling in device pixels, encoded again as a PNG), never Playwright's element capture, which rasters the
  clip again: S18's fix2 and fix3 runs showed consecutive element captures of an unchanged DOM alternating between two
  rasters while two viewport captures 500 ms apart were byte-identical. On a mismatch the check says where
  the pixels differ and the captures are written (below).
- **T-MOTION** (`frameStrip`): shots at 0, 25, 50, 75 and 100 % of the duration; then, a frame at a time (at most 8,
  `P1_FRAMES`), the last tween's frame at p = 1 (§8: `__verify.motion.final`, the kit's own count, so the frame is
  found whatever it draws: the motion layer, the shift group, or a drawn state such as the river's window), shot
  (`-p1`), serialised and captured, until no tween runs (a strip whose tween committed with no frame at p = 1 fails); then two frames past the commit, a shot (`-end`) and the last frame. A cold mount of
  the target state is compared with the last frame as their DOM (the card body `.inst-b`, serialised; a mismatch
  names the first difference) and as pixels, and with the frame at p = 1 as pixels (a difference is the jump the
  commit makes; its serialisation is written beside the captures, `-p1.xml`). At each capture the tab's shared
  selection and hover, as the card last saw them (`window.__verify.shared`, recorded by the card in a layout effect,
  `recordShared`; `sharedAt`), are noted, and every failure names them at each capture, so a difference the tab's
  state carries (review 2: karaka's hover wash, there through the tween and gone at the commit) is not reported as
  bare pixels. Each capture is a raster shot
  (`rasterShot`): the card's CSS animations finished, the body put in a compositor layer of its own for one throwaway
  capture and its style attribute put back as it was, then a settled capture, so two captures of one DOM are rastered
  alike; a capture that never settles (the last frame's, the cold render's, the frame at p = 1's) fails a check of its
  own (C25, below). No tolerance: the pixels are equal or the check fails.
- **A pixel mismatch** (T-IDLE, T-MOTION) is diagnosed in the check: `pixelDifference` decodes both PNGs in the page
  and says how many pixels differ, by how much at most in one channel (0 to 255), within which box of the capture (CSS
  px) and over which elements (the three smallest inside the captured element that meet the box), so a text rastered
  again (small differences at glyph edges) is told from a repaint (a caret, a mark drawn again: large ones over its
  box). Both captures, and before an unsettled one its previous capture, are written to `ctx.SHOTS` and named in the
  check, with each capture's `settled` (`writeCaptures`: `<time>-<id>-idle-a.png` and `-b.png`, or
  `<time>-<id>-<label>-last.png`, `-p1.png` and `-cold.png`; an unsettled capture's previous as `-<part>-before.png`).
- **Deterministic raster (SCOPE C16, C25).** The harness launches Electron with `--disable-gpu-rasterization`, on the
  source and the packaged branch alike: the page is rastered on the CPU, so two captures of a page that has not changed
  are byte-identical. Under GPU raster they were not: in IK-green-a3 two captures of the strata card, with no mutation
  and no frame between them, differed in 1534 pixels by up to 49/255, 1436 of them on one device row, the upper edge
  of a 1 px level line (`.st-lvl`, a horizontal stroke at a fractional device y) whose coverage ran in a smooth
  gradient along x in one capture and evenly in the next; no settle or tolerance turns that into a check of the
  product. After the launch the harness reads Electron's GPU feature status (`app.getGPUFeatureStatus()`, once
  `app.getGPUInfo('basic')` has resolved) and fails a check unless `rasterization` is off, so the flag is known to
  hold. `E2E_GPU_RASTER=1` launches without the flag, for the lead's perf figures on the packaged app with the GPU on
  (C16); the run then says that its pixel checks are not deterministic. The T-PERF budgets are the same either way.
  The harness also launches with `--force-color-profile=srgb` on both branches (IN-sandhi §10, S12's request of wave
  5), so a shot stores the page's own sRGB colours with no profile embedded. Before it, shots stored the display's
  Display P3 values with that profile embedded (`iCCP`), the accent `#0A64D8` as `#2c62d1` (run IK-w6-r1). These
  switches are `LAUNCH_SWITCHES` (harness.mjs, also `ctx.LAUNCH_SWITCHES`), which every instance is launched with:
  the harness's own and each one a step launches itself in a fresh profile (three in the new-chart step, two in the
  shell step, two in the Pañcāṅga step). Until the land pass those seven took neither switch, so in run IKe-w6-r1 the
  three shots of the new-chart step's own instances (33, 34 and 35) still carried `iCCP` and the P3 accent, and every
  other shot had no `iCCP` and the accent `#0a64d8`. A check fails unless the app's command line holds the switch
  (`app.commandLine.getSwitchValue`), and `ctx.shot` fails a shot that embeds a colour profile (an `iCCP` chunk before
  its first `IDAT`), whichever instance took it.
  On the CPU branch the harness also launches with `--disable-partial-raster` (SCOPE C181): a tile is rastered whole,
  never only its changed part. With partial raster the Orrery's last frame after the MORPH to Sun differed from its
  cold render by one level in 19 to 27 pixels along two ring arcs, its DOM the cold render's, in every run of
  2026-12-19; with the switch the two are byte-identical. A check fails unless the app's command line holds it
  (`app.commandLine.hasSwitch`).
  A pixel check counts a capture only once two consecutive captures of its element are byte-identical; a capture
  that never settles fails. Every failed pixel check, a mismatch or an unsettled capture, names C25's diagnostics
  (`captureFacts`): the device pixel ratio; the captured element's, the card's and the drawing's origins in CSS px
  with their device-pixel fractions; and the compositor layers that hold the captured element (its own layer, or the
  ancestor's it paints into) with Chromium's reasons for each, read from the CDP `LayerTree` by a watch begun before the
  captures (`layerWatch`), so the tree is the one they were taken in. A difference with an identical DOM is a defect
  until these explain it (a text antialias switch on layer promotion, a fractional offset); it is never retried away
  or tolerated.
- **Selectors** (`readMarks`, `checkFrames`, `countMarks`, `a11yTabStops`, `focusSweep`, `auditInstrument`, `tDir`,
  `viewSwitch`): the
  drawing defaults to `svg.inst-svg` (`DRAWING`); an instrument drawn in another `<svg>` passes `drawing`. The focus
  sweep reads the focused element's own outline or stroke (2 px or more, visible); for an outlined target
  (`hitOutlined`, §4), whose box draws no ring of its own, the `.inst-hit-ring` that follows it; or, with `ring`, a ring
  element inside the card (stroked 2 px or more, visible, over the focused element's box). The ring stands on the
  focused target (IN-karaka §12 (4), review 2): the centre of the ring's box inside the target's box and the target's
  centre inside the ring's, so a ring offset by half the target or drawn over another item fails; and no other ring in
  the card is drawn, so a ring left on an item focused before fails. The test is of centres, not of a fixed outset: a
  ring's own shape may stand well off its target's box (kakṣyā's sector ring round its inscribed target box,
  Sūryāntara's capsule), and that shape is the instrument's. A ring the element masks (`mask="url(#id)"`, a `<mask>`
  of `userSpaceOnUse` units: the Sandhi probe's cap over its head, IN-sandhi §4) is read where the mask draws it: the
  points of its line inside the mask's region and inside one of its `<rect>`s, mapped by the element's
  `getScreenCTM()`. A mask with no rect draws no ring, and the target fails as one with no ring (SCOPE C93: the probe
  always has a ring; T-A11Y is unchanged). The ring is judged by what it draws, never by a declared form. At each key
  the focused target is also the drawing's one Tab stop (`tabindex="0"` on it alone among the drawing's elements: the
  roving index moved with the focus, none left on the item focused before) and has an accessible name (the text of
  its `aria-labelledby` targets, else its `aria-label`, else its own `<title>`, not blank), each failure named with
  the key (review 1 of wave 4). Each key is seen to act (review 2 of wave 4: a key that did nothing passed, and under
  T-STATE's states the sweep is the only key check): it moves the focus (another element, `data-hit` or accessible
  name focused than before it) or has the drawing draw anew (the registry's `frameCount` moved: the river's window,
  the strands' pan, the Sandhi probe); a key the step lists to stay (`{ key: 'Home', stay: true }` at the first item)
  leaves the focus where it was. Which item a key reaches, as its instrument's spec says, is the step's own check.
- **T-TRAD** (`traditionManifest`): at 1280 × 800 and 1440 × 900, the companion's regions by role and accessible name,
  its column headers, its checked segment, its width and visibility, captured before the port and asserted equal
  after; and at both sizes the companion and the instrument each standing in the viewport: its visible box (its box
  clipped by the viewport and every clipping ancestor, so a part under the time bar, past the main area's foot, is not
  seen) at least 24 px across and down (`IN_VIEW_MIN_PX`, a table row; review 1 of wave 4: a box crossing the window
  by 1 px, or lying under the time bar inside it, passed), the pixels shown named; and the companion's first content
  (its title or first line of words: the first element, in the page's order, that writes words of its own and is
  drawn, or the element the step names, `content`; `tradContent`) lying whole inside its visible box, so padding alone
  never passes (review 2 of wave 4: 28 px of the Chart form's section stood in view while its title was cut 6 px by
  the time bar). Where a ruling gives up the companion's fold (`fold: { ruling, sizes }`, SCOPE C57: the Kakṣyā
  Chart form under the field card at both sizes) and the companion does not stand in view at rest, the log notes it
  at rest under that ruling, and the companion must stand in view once its first content is scrolled into view as a
  reader would (`scrollIntoView`, nearest; the scroll put back after), the pixels scrolled named: a fold given up is
  recorded and still reached, never a silent pass. Beside the record, per size, whether the companion's first body row
  lies wholly inside its visible box at rest (its box clipped by the viewport and every clipping ancestor;
  `firstRowInView`), checked at both sizes where the step asks (`firstRow`).
- **T-LINK** (`linkBothWays`): a hover on either side marks its counterpart and selects nothing; a click on the
  instrument and Enter on the companion, and the reverse, each select the key in both views and show it in the
  inspector.
- **T-AUDIT** (`auditInstrument`): at DESIGN's six widths (1280, 1366, 1440, 1512, 1600 and 1728 × 900,
  `AUDIT_WIDTHS`; DESIGN's width coverage) each at 2x and at 1x (`AUDIT_DPRS`; INSTRUMENTS §1.14 T-AUDIT, ruling I7;
  review 1 of wave 4: two widths at 2x only), in light and dark, set by the harness's theme ids (`parchment-light`,
  `parchment-dark`; each set on the window at 1440 × 900; the theme the step began in is put back). Each width and
  ratio is a CDP device-metrics override on the page (`Emulation.setDeviceMetricsOverride`, cleared after the pass and
  when a reading throws), the page waited for at that size and ratio (`innerWidth`, `innerHeight`,
  `devicePixelRatio`); the kit audits each scene it commits, never a ratio change alone, so the first reading at each
  ratio waits for a scene laid out there (the registry's `frameCount` moved; each pass begins at 1280 from another
  width), and a reading not so fails, named, never a 2x audit read under the 1x name. T-PERF keeps 1440 and 1280
  (`PERF_WIDTHS`). At each width the rule line is drawn and set alike in every theme at both ratios (`ruleLineSet`:
  each item's drawn words, a visually hidden item left out; §11's fit is the line's geometry only; a line not drawn
  fails, never reads as alike), and, in the first theme at 2x, no tag's drawn words holding `[` or `]` anywhere (§11;
  review 1 of wave 3: a test of the first letter passed `Cara [convention]`), and each Unverified Badge drawing
  `Unverified` (a line with no tag, or no Badge, is a note in the log, no check: SCOPE C83); and, at every reading of
  the line (each width in both themes at both ratios, and after the switch away and back), no Badge on it standing for
  the rule's statement (SCOPE C118, §11; `ruleBadgeProblems`): each heard with no words of its own, its drawn left
  neighbour a host's tag chip, never the `what` box, a modern author's tag or another Badge; a check at each size where
  a reading holds a Badge, naming each Badge's title, heard words and neighbour; after a switch to another view and back (`away`, `back`, required), audited again and its
  rule line set as it was before the switch at the same size (1280 × 900; none drawn fails), so a rung kept from another layout fails in
  every instrument's step, not only in the one host step that once looked for it; and at the reduced heights 1280 × 720, 1280 × 800, 1366 × 768 and 1440 × 800, where
  the card is audited, walked by T-A11Y (one Tab stop, then the focus sweep over the step's `keys`, required) and
  dragged by its probe (`drag`, audited again after it; an instrument with no probe names why in `noProbe`, which the
  log prints as a note and counts among no checks, SCOPE C83). Each reading (`auditOnce`) is the registry's problems
  (the page checks of §7 included), its `angleErrMax` within 0.01° and `timeErrMax` within 1 s (§7: every mark that
  names a frame, the ones no `checkFrames` lists included), every control the card's head shows 24 px high within
  0.5 px (`headControlProblems`: a button, a select, a field, a segmented track and its options; §11), the head's note
  on the title's baseline within 0.5 px (`headNoteProblems`, §11, SCOPE C58: each baseline read where its first drawn
  text stands, a zero-size inline block put just before it and removed at once; a visually hidden or `[hidden]` text
  is not drawn; S10's and S12's request of wave 3, the `+1` 1 px below the title) and, outside
  the card, the kit's own chrome (the instant chip, the trial chip and status item, where drawn), read by
  `pageTextProblems` under §7's rules: none under 10 px, no ellipsis, no box that draws text cut, across or down.
- **T-STATE** (`noNoonValues`, `stateCoverage`): every view, segment and mode a package declares, under each of
  the second chart (`COVERED_STATES`; test/fixtures/instrument-states.json `secondChart`, IC.md §16, ruling I7),
  `labels=hi`, an unknown time, a polar place and reduced motion (all five required; review 1 of wave 4: the second
  chart was covered by no step), is checked to be in that state, audited (`auditInstrument`), held to T-EQ (`o.eq(mode,
  state)`: the step's own comparison of the instrument with its companion, required, which must record at least one
  check each time it runs) and to Copy as text = the spoken list (`copyEqualsSpoken`), each in every mode × state
  (review 1 of wave 4: once per step, in its plain state), measured (`perf`) and, under the unknown time, scanned for
  noon values (`noNoonValues`) over the step's scopes, its companion (`o.companion`, a selector, required; the
  companion is added to the scopes where the step left it out) and the inspector at a focus (`o.focus`, an async
  function that gives the inspector a focus, a graha or a cell selected, required: run before each pass, after which
  the inspector, `aside.inspector`, added to the scopes, must show a focus, its Clear button drawn, with rows in its
  body, since INSTRUMENTS.md T-STATE scans the inspector's rows; review 2 of wave 4: under the unknown time the steps
  scanned its empty panel), each scope finding a shown element or the check naming it (review 2 of wave 4: a scope
  that found nothing was named as scanned and clean), and Copy as text where the press wrote a text (a failed copy is
  the copy check's failure, never a throw), in the display's numerals
  and again under Devanagari numerals (`ctx.setNumerals`, the harness's: Settings → Numerals as a user sets it,
  waited for in the stored settings, then put back), where the registered scan must hold values in Devanagari digits
  (§9: a scan built in Latin digits would find nothing on the page), with a check per mode and state that it ran with
  no failure; the state is restored even when a helper throws. The Devanagari pass runs only once the stored numerals
  say Devanagari, a check of its own, and the numerals are checked put back after it; `ctx.setNumerals` fails a check
  when the stored numerals are not the ones it set after 3 s (review 2: a switch that did not take ran a Latin pass
  under the Devanagari name). Each check of the scan names the scopes scanned, as given, and Copy as text (review 1
  of wave 4: the River's check named its companion and inspector, and scanned neither). Where the step says its host
  prints dates the birth time moves (`o.instants: true`; the River's MD and AD starts), the scan must register them
  (`noon.instants`, §9), in both passes, or fails: an unregistered date is never scanned (review 1 of wave 4).
  Each mode × state's check is worded by what ran (`held to T-EQ (n checks)`, or `no T-EQ (none given)`; under the
  unknown time, whether the companion and the inspector at a focus were scanned), and fails where T-EQ was not given
  or recorded no check, or the unknown time's scan had no companion or no inspector focus (review 2 of wave 4: every
  state's line said `held to T-EQ` where none ran).
  The state is checked to hold after the state's setter and the mode's entry, before the audit (`stateHolds`; review
  2 of wave 3: the River's step reported coverage `under labels=hi, unknown time, polar place, reduced motion` with
  nothing to show that any had taken, and the harness's `setMode` returned at the click): under the second chart the
  active tab's chart is at the fixture's instant (`jdUt`, the engine's, exactly) and place (latitude and longitude),
  read through `window.__verify.activeChart()`, whose facts (`ChartFacts`) carry the chart's `jdUt` (the engine's
  `chart.time.jdUt`, as computed) and `place` (`{ lat, lon }` of `chart.input.place`, as entered) (IKe's request of
  wave 4, built in review 2 of wave 4: the facts held the unknown time and the polar warning alone, so every step that
  set the second chart failed `the state holds`, `jdUt undefined, place null`; a chart read without them fails, naming
  what was read); under `labels=hi` the stored
  labels are Devanagari and the card's body draws a Devanagari letter (a digit is the numerals', not the labels'); under
  the unknown time the active tab's chart has the engine's unknown-time record, and under the polar place the engine's
  `SUNRISE_POLAR` warning (a Vedic-day event missing, astro-core §6.4), each read through
  `window.__verify.activeChart()` (`kit/audit.ts` `registerChartHook`, registered by `InstrumentStatus` with the
  active tab's chart: lookups, no astrology); under reduced motion the page matches `(prefers-reduced-motion:
  reduce)`. A package whose view reads a state of its own (S15: the Pañcāṅga Orrery computes its view's place, never
  the chart's birthplace, so its polar place is that place's) passes its reading (`o.holds`, a state's name → an async
  function giving `{ ok, read }`), which is used for that state in place of the kit's (a reading of nothing fails); a
  state of the package's own outside `COVERED_STATES` (the River's `numerals=devanagari`, `increase contrast`) needs
  its reading there, and without one fails, never reads as covered (review 2 of wave 4). A state that does not hold
  fails a check naming what was read, and with it the mode × state's summary.
  The harness's `ctx.setMode` waits for the label language in the stored settings, as `setNumerals` does (the view
  bar's option names, `LABEL_LANGUAGES`, each with the settings model/names.ts `labelModePatch` writes), and fails a
  check when they never say it.
- **The rule line's room** (`ruleRoom`, a page function: `page.evaluate(ruleRoom, sel)`): the room the line gives
  `Rule · <what>` as the kit's fit reads it (`roomOf`, §11), the width of `Rule · <what>` as drawn, and the room left
  beside it (the free space before the checks). Since §11's layout the `what` box is as wide as its words, so its own
  right edge says nothing of the room (karaka.mjs read 0 px to spare on all 14 of its checks); a host step reads the
  room through this one reader, never a copy of `roomOf`'s arithmetic. `ruleLine.test.ts` holds the reader equal to
  `roomOf` on one rendered line at six widths (review 2: it was tested only against hand-written numbers).
- **Body widths depend on the shell.** A step's check of a card body's width (S9's `at 1440 the card's body is 1057 px
  wide`) holds only while the page itself does not overflow: with eight chart tabs open at 1440 × 900 the window once
  gained its own scroll bars and the bodies read 1046 / 886 px; the shell's `.app { overflow: clip }` (shell.css) ended
  that, and the step's order was never the cause.
- **T-A11Y** (`copyEqualsSpoken`, `axTree`): once the instrument has settled (`settled`; S14: the list read as a
  scene committed), where the card on screen holds a drawing (`cardHoldsDrawing`, read after the fonts and two
  frames: a rendered `.inst-mount` or `[aria-details]` element in it); a card with none, an empty or banner state,
  makes no registry entry, so none is waited for and a note says so (S17's request of wave 5: run S17-w5-r1 timed out
  on its banner). Copy as text is pressed once the button is at rest (`data-state="idle"`,
  so a press within 1.2 s of another never reads the earlier one's answer; review 2) and the app's live region has
  taken no words for 300 ms (`ANNOUNCE_QUIET_MS`: state.tsx's `announce` speaks 250 ms after its last call, and a frame
  later, so words asked just before the press are spoken before it, never after the copy's, which left 1 press in 13
  unheard, S17; watched from then, at most ten waits, and a copy then unheard says the region never stood quiet); the button reaches `copied`, read
  as the first change of its `data-state` after the press, recorded in the page by an observer begun before it (never
  a later read of the attribute, which a slow page reads back at rest: S14-green); then back at rest within 5 s, a
  check of its own (§11's 1.2 s), so the step's next shot or T-IDLE sees the button as it rests; the
  app's live region, watched from before the press, takes `Copied <name> as text` after it (words left in it before
  are not heard as this press's); and the text the page wrote holds the spoken list line for line (a difference names
  its first line, spoken and copied): the page's own
  `navigator.clipboard.writeText` argument, the write passed on as it was (`copied` says the clipboard took it), never
  the system pasteboard read back, which every e2e run on the machine shares (S14-green: the Strands check read the
  Kāraka card's list, written by a run beside it). Both helpers then read the
  list as the browser's accessibility tree holds it (`spokenInTree`, over CDP: `DOM.querySelector` for the card's
  `.inst-spoken`, `Accessibility.getFullAXTree`): `axLines` gives each list item's static texts joined (through the
  ignored spans a tagged run makes, never its marker), null for a list not in the tree (hidden or `aria-hidden`), and
  every DOM line must be reached, in order; and no element of the card described by `aria-describedby` may have its
  computed description cut short (`Accessibility.getPartialAXTree`; `cutDescription`: a strict prefix of its targets'
  words, spaces aside). `axTree` returns the card's `ariaSnapshot` for IQ's VoiceOver comparison as before (review 2:
  the snapshot shows no description, so the check alone could not see the cut).
