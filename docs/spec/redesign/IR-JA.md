# IR-JA: kāraka order stability, the advancement range, the alternate schemes and the kāraka day (JA1 `karakaOrderStability`, JA2 `advancementRange`, JA3 `KarakasResult.alternates`, JA4 `karakaDay`)

Status: spec delta of Wave 2A package IR-JA (`docs/plan/INSTRUMENTS-PORT.md` §3.1, §5.3, §5.4, §6.3 S11;
`docs/plan/INSTRUMENTS.md` T1-07), written 2026-12-11 before any code. No unit spec section owns these four requests.
jaimini-misc §6 owns the chara kāraka rule and the kārakāṃśa, astro-core §1.4.3 owns the 1-ms grid, and unknown-time
UT-3 and UT-7.2 own the unknown-time window and the `karakas.*` keys. This file reads them and changes none of their
values, so the rules live here.

This file is the single source for:
- the TypeScript engine: `src/engine/karakaStability.ts` for JA1, JA2 and JA4, `src/engine/jaimini.ts` for JA3, and
  `src/engine/dumpExt/karakaStability.ts`;
- the independent oracle: `oracle/py/karaka_stability.py` for JA1, JA2, JA4 and the dump section, and
  `oracle/py/jaimini.py` for JA3.

Two programmers working only from this text must produce the same `karaka-stability-ext` dump (§8).

The contract is IC's and is not changed here: `docs/spec/redesign/IC.md` §3 rows 15–17 and the JA3 field row, §4 and
§5 (the types), §6 (the validators), §7 (the stubs), §13 (the dump key) and §14 lines 22–24 (the bench). INT folds
this file into `docs/ARCHITECTURE.md` ("Extension: karaka-stability-ext", §8 here), jaimini-misc §6 and unknown-time
§7.2 in 2B.

Labels, as in IR-BT and IR-DA:
- **[VERIFIED x]**: the cited text was read in this session at the place given.
- **[IMPL]**: an implementation choice where the sources are silent; §11 records the choice and its reason.
- **DISPUTED**: the sources or readings disagree; §11 records the **Decision**, its **Reason** and the **Other
  reading**.
- Vector provenance (§9):
  - **published**: a printed statement about a stated chart, or a published almanac's time of a stated event;
  - **text**: a published table of positions or advancements with the rule of jaimini-misc §6.1 applied;
  - **derived**: worked with SWE by the method of §9.0, with the working shown.
  - An entry that a published claim states is marked **[P]**.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-11) |
|---|---|---|
| JM | `docs/spec/jaimini-misc.md` | §6 (BPHS 32.1–17 and PVR §8.2, quoted [VERIFIED]), §6.1 (the algorithm, the three schemes, `tiePrecision`, Rāhu's `30 − d`, `KARAKA_TIE`), §6.2 (the kārakāṃśa, `vargaSign(λ, 'D9')` of the actual longitude, `ambiguous`), §13 T-CK and T-KK (CK-01 … CK-04, KK-06) |
| AC | `docs/spec/astro-core.md` | §1.4.3 (the grid `jd(k)`, "a change at k", the half-open window), §2.1 (the body longitudes, `core.positions.topocentric`, `core.nodes.type`) |
| UT | `docs/spec/unknown-time.md` | §1 UT-1 (the iṣṭakāla refusal), §3 (the window `[U0, U1)`; the skipped-date refusal, E15-V12; the repeated date), §4.1 (the no-noon refusal), §7.1(a) (the arcs, stations and the true-node survey), §7.1(d) (the state walk), §7.2 (the rows `karakas.<role>`, `karakas.karakamsha`, `karakas.<P>.advancement`, `karakas`, with their Chennai vectors), §12 (`unknown-ext`, the case window) |
| IC | `docs/spec/redesign/IC.md` | §3 rows 15–17 and the JA3 row, §4, §5, §6 (`windowSec` 1…7200; `uncertaintySec` 0…21600; `karakaDay` "needs an unknown birth time"), §7, §10 (BT6), §13 (`karaka-stability-ext`, "VA2, AV6 and JA4 are unknown-time records"), §14 lines 22–24 |
| PORT | `docs/plan/INSTRUMENTS-PORT.md` | §5.3 rows JA1–JA4 (the dual computations), §5.4 (≤ 150 ms), §6.3 S11 (R8: "birth ± 6 h"; the named exceptions JA1 200 ms, JA2 350 ms and JA4 200 ms; the golden JD 2416075.28631) |
| T1-07 | `docs/plan/INSTRUMENTS.md` T1-07 | the requests, the unknown-time states (R-K) and Tests: "the instant JD 2416075.28631 (verdict I13) shows the tie or near-tie exactly as the engine flags it" |
| BPHS | R. Santhanam, *Brihat Parasara Hora Sastra*, ch. 32 vv. 1–17, as quoted [VERIFIED] in JM §6 | ranking by degrees traversed in the sign; Rāhu "deduct his longitude … from 30"; the eight names; "both become the same Karak … a deficit of one Karak" |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, as quoted [VERIFIED] in JM §6 and §13 | §8.2 (eight kārakas, Rāhu from the end of his sign; on a tie "the next karakatwa will have no ruler"), §8.5 answer to Ex. 11 (CK-01), Table 14 (CK-03), §7.3.6 (the kārakāṃśa) |
| AM-MOON | astromitra.com, "Moon Transit / Moon Ingress Dates" for 1980 (`https://astromitra.com/transit/moon-ingress-dates/1980/`), read with a web fetch | the 13 rows whose ingress falls in March 1980 (Vi, 3 Mar 03:07, to Vi, 30 Mar 09:15) and the row of the 29 Feb Le ingress, which runs into March. The page states: "Times are in IST for New Delhi, in the sidereal zodiac (Lahiri)." Row "16 Mar 1980, 20:05": the Moon enters Pisces |
| AM-SAT | astromitra.com, "Saturn Ingress Dates" for 1980 (`https://astromitra.com/transit/saturn-ingress-dates/1980/`), read with a web fetch (again on 2026-12-11 in Port-C) | the table "Saturn Transit 1980 (Sidereal)", rows "Virgo \| 4 Nov 1979, 01:52 \| 15 Mar 1980, 04:23", "Leo R \| 15 Mar 1980, 04:23 \| 27 Jul 1980, 10:10" (R: "Enters While Retrograde") and "Virgo \| 27 Jul 1980, 10:10 \| 6 Oct 1982, 07:30": Saturn enters Vi, re-enters Le, enters Vi again and leaves it for Li at those times. The page states: "Times are in IST for New Delhi, in the sidereal zodiac (Lahiri)." Used only in §9.1 (JA1-P-01, the page's model) and §11 Q17, to identify the page's convention; slow-graha ingress times are not compared with SWE's |
| SWE | pyswisseph 2.10.03 with `resources/ephe`, Lahiri, mean node, geocentric, worked by the method of §9.0 from this text, JM, AC and UT only (no repository code) | the derived vectors of §9 |

Other pages were tried and not used. Drik Panchang's transit pages showed a robot check, which was not attempted.
vedicmarga.com answered HTTP 429.

What the sources say, in short:
- **The rule.** [VERIFIED JM §6.1, BPHS 32.3–8] Rank the participants by the degrees each has traversed in its sign,
  most first. Rāhu's degrees are counted from the end of his sign (`30 − d`). Equal degrees share one kāraka and leave
  the next name without a graha (BPHS 32.13–17, PVR §8.2).
- **The window quantities are app conventions.** No classical text defines a kāraka "event", a window, an
  advancement range or a kāraka day. As with astro-core §1.4.1, the windows are conventions and the classification
  they test, the kāraka assignment, is the classical one.
- **The kārakāṃśa.** [VERIFIED JM §6.2, PVR §7.3.6, BPHS 33.1] It is the navāṃśa sign of the Ātmakāraka, read from
  the graha's actual longitude (Rāhu included).
- **A published event time.** [VERIFIED AM-MOON, AM-SAT] The page prints 13 March 1980 Moon ingresses to the minute,
  and the 29 Feb ingress whose row runs into March. Its longitudes are SWE's sidereal longitudes plus the nutation in
  longitude Δψ: the apparent tropical longitude less the mean, nutation-free Lahiri ayanāṃśa. That model, with each
  instant truncated to the minute, gives the printed minute in all 14 Moon rows and in AM-SAT's four Saturn sign
  changes from 1979-11-04 to 1982-10-06, where Δψ runs from −8.8″ to −18.1″ (§9.1 JA1-P-01, the page's model; §11
  Q17). Rounding gives it in 8 of the 14 Moon rows and 1 of the 4 Saturn rows. A constant offset from SWE fits the
  Moon rows, under truncation or under rounding, but no constant fits the Saturn rows. The model is an inference from
  these 18 rows; the page does not state it. One of the ingresses, 16 Mar 1980 20:05 IST, falls in JA1-P-01's window:
  the tests compare SWE's instant with it at ±60 s, and the model's instant to the minute.

---

## 1. Conventions (normative)

- **The grid.**
  - JA1 and JA2 use AC §1.4.3's grid: `jd(k) = t₀ + k / 86400000` for an integer k in ms, the quotient first, then
    the sum (`jdAtMs`). `t₀` is `ChartResult.time.jdUt` of the request's chart, the resolved instant that
    `resolveChartTime(input, settings)` gives.
  - JA4 uses the window's own grid: `τ(k) = U0 + k / 86400000` for integer k ≥ 0, with `n = min{k : τ(k) ≥ U1}`.
    The grid instants of the window are `k = 0 … n − 1`.
  - A change "at k" means `c(k − 1) ≠ c(k)` (AC §1.4.3).
  - `epsMs = 1`, the grid step: every event and every change is bracketed by the two grid instants k − 1 and k.
- **Positions.** `λ_P(t)` is the sidereal longitude that the chart computed at instant t gives for graha P
  (`bodies.P.lon`; AC §2.1). It uses the configured ayanāṃśa, Rāhu by `core.nodes.type`, and topocentric positions
  at `input.place` iff `core.positions.topocentric`. Ketu never participates. The TypeScript seam is
  `siderealPosition(t, P, settings, geo)`, the call `bodyPositions` makes for `bodies.P.lon` and `bodies.P.speedLon`.
- **Speeds.** `speed_P(t)` is the rate of `λ_P`:
  - for every participant but Rāhu, the same call's longitude speed, `bodies.P.speedLon`;
  - for Rāhu, under either node type, the longitude speed of the same SE call made without `FLG_TOPOCTR`: the
    geocentric call, `siderealPosition(t, 'Ra', settings with core.positions.topocentric = false)`. Under geocentric
    positions this is `bodies.Ra.speedLon`. [IMPL; §11 Q23]

  The reason: with `FLG_TOPOCTR`, SE returns a node's geocentric longitude unchanged, bit for bit (both node types,
  2 000 random instants and observers, 2026-12-11), but a speed that is not the rate of that longitude. At Chennai on
  JD 2444313.552088737 the true node's geocentric speed is −0.0011877°/d, its `FLG_TOPOCTR` speed −0.0032407°/d, and
  the numeric rate of the returned longitude −0.0011878°/d. At the true node's first 12 stations from 2000-01-01, at
  Chennai, the `FLG_TOPOCTR` speed changes sign 2.35–2.45 h before the longitude turns, where the longitude differs
  from its extreme by up to 0.45″ (0.4499″ at the 2000-03-13 station; 0.446″ at §9.2 JA2-D-04's, 2000-03-02). The
  mean node's two speeds differ by up to 2.1e-6°/d in each of two sets of 3 000 random instants and observers
  (1800–2400, |lat| ≤ 66°; Port-C), and by up to 2.7e-6°/d in the IR-JA review's 3 000: these are sample maxima, not
  bounds. The difference varies like a jitter: in the review's sample one instant gives 2.12e-6°/d, and the same place
  at the JD rounded to 1e-5 gives 7.27e-7°/d. The chart's
  `bodies.Ra.speedLon` under topocentric positions is AC's (§13 item 9); IR-JA reads only Rāhu's longitude from it.

  Under topocentric positions every other participant's `speedLon` is SE's `FLG_TOPOCTR` speed. It differs from the
  rate of the returned longitude, a central difference of that longitude, by up to about 6e-5°/d, with a jitter of
  about ±1e-5°/d from one second to the next (pyswisseph 2.10.03, the IR-JA review and Port-C, 2026-12-11/12):
  - Venus at 4.2296°N 59.8125°E on JD 2451995.11494877 (2001-03-26 14:45:31.533 UTC): SE gives −0.6033249°/d, and the
    central difference −0.6033851°/d over ±30 s, a difference of +6.02e-5°/d (+5.89e-5 over ±60 s, +6.49e-5 over
    ±10 s);
  - at 0°N against a 60-s central difference: Mars −1.90e-5°/d at 86.75°E on JD 2452847.2, Mercury +1.78e-5°/d at
    70°W on JD 2450000.7, Venus +5.2e-6°/d at 0°E on JD 2451977.55;
  - the jitter: Mars at 0°N 87.2°E from 2003-07-26 20:40 UTC, its 1-s speeds less their 60-s mean, in 1e-6°/d: −8.4,
    +4.3, −8.6, +4.2, −8.7, +8.3, … The geocentric speed moves smoothly there, by −0.15e-6°/d per second;
  - per graha, the largest difference in 1 200 random instants within ±2 d of its first 8 stations from 2000-01-01 and
    random observers (|lat| ≤ 60°): Venus 4.8e-5, Mercury 3.9e-5, Mars 3.0e-5, Jupiter 3.0e-6 and Saturn 1.5e-6°/d,
    1–2 thousandths of each graha's diurnal term (the topocentric less the geocentric speed: at most 4.8e-2, 2.4e-2,
    3.4e-2, 3.4e-3 and 1.9e-3°/d in the same samples).

  IR-JA reads it unchanged; §2.3 states what follows.
- **Participants.** `parts(scheme)` = Su Mo Ma Me Ju Ve Sa, plus Ra under `eight` (JM §6.1; `karakaParticipants`).
  **CANON** = Su Mo Ma Me Ju Ve Sa Ra.
- **The sign and the advancement.**
  - `sign_P(t) = floor(norm(λ_P(t)) / 30)` and `d = norm(λ_P(t)) − 30·sign_P(t)` (the D1 sign and the degrees in
    it; `signIndex`, `degInSign`).
  - `adv_P(t) = d`, or `30 − d` for Ra (JM §6.1; `karakaAdvancement`). Rāhu at exactly 0° of a sign gives 30.
- **The key.** `key_P(t) = adv_P(t)` under `jaimini.karaka.tiePrecision = 'full'`, and `floor(adv_P(t) · 3600)`
  under `'arcsecond'` (JM §6.1; the multiplication in float64, then the floor). For Rāhu this reverses first and
  truncates second: `floor((30 − d) · 3600)`. A reading of BPHS 32 in whole seconds truncates first and reverses
  second, which gives 1″ more whenever d has a fractional second (**DISPUTED**, §11 Q21).
- **The slot** of a participant P at instant t: `slot_P(t) = #{Q ∈ parts : key_Q(t) > key_P(t)}`. This is exactly
  the slot that JM §6.1's group loop assigns:
  - the participants sorted by key, most first;
  - a group of equal keys shares one slot;
  - the next `|G| − 1` slots are vacant.

  `names(scheme)[slot]` is P's kāraka (`karakaNames`). A rank r is **vacant** at t when no participant has slot r.
- **The kāraka map** `M(t) = (slot_P(t))_{P ∈ parts}`. `M(t) ≠ M(t′)` iff the relation (>, = or <) between
  `key_P` and `key_Q` differs at t and t′ for some pair {P, Q}. Each map determines every pairwise relation (equal
  slots mean equal keys, and a smaller slot means a greater key), and each set of relations determines the map.
- **Rank order** at t, `order(t)`: the participants sorted by key, most first, with equal keys in CANON order.
- **A tie group** at t: a set of two or more participants with equal keys. It is written in CANON order.
- **The samples** of a grid range `[k0, k1]`: `k0 + j·600 000` for j = 0, 1, … while below `k1`, then `k1`.
- **A station bracket** of P is the grid step `(k_s, k_s + 1)` found between two consecutive samples a < b where
  `speed_P(a) > 0` and `speed_P(b) > 0` differ, with `speed_P` as defined above (Rāhu's the geocentric call's). `k_s`
  comes from this integer bisection:
  - start with `lo = a` and `hi = b`;
  - while `hi − lo > 1`, let `m = floor((lo + hi) / 2)`; set `lo = m` if `speed_P(m) > 0` equals `speed_P(a) > 0`,
    and `hi = m` otherwise;
  - then `k_s = lo`.

  This procedure is normative because near a station SE's speed and longitude are not smooth at the millisecond
  scale. Two correct searches can therefore return different brackets, and the values there differ by up to about
  1.2e-9° (§2.3, §3.3, §11 Q20). Under topocentric positions SE's speed can change sign many times near a slow turn
  (Speeds above; §2.3), so two correct searches can land seconds or minutes apart, and their values can differ by more
  (§3.2).
- **An equal-rate bracket** of a pair {P, Q}, P before Q in CANON, is found the same way, with `r_P − r_Q > 0` in
  place of `speed_P > 0`. Here `r` is the advancement's rate: `speed`, and `−speed` for Rāhu (whose advancement is
  `30 − d`; his `speed` is the geocentric call's, as above). Its left instant is written c, and the bracket is the grid
  step `(c, c + 1)`.
- Every result is a pure function of `(input, settings)` and the request's own fields. None of the requests writes
  anything, and none emits a warning.

---

## 2. JA1: kāraka order stability (`karakaOrderStability`)

### 2.1 Request and refusals

`karakaOrderStability(req: KarakaOrderStabilityRequest, opts: { signal?: CancelSignal } = {}): KarakaOrderStability`
(IC §4; validator IC §6: `windowSec` an integer 1…7200).

1. **Unknown time.** `input.timeKnown === false` is INVALID_INPUT (`TimeError('INVALID_INPUT')`), with message
   `karakaOrderStability: the birth time is unknown`. There is no recorded instant to centre a window on. The
   unknown-time state reads JA4 (§5). [IMPL; §11 Q10]
2. **The window.** A `windowSec` that is not an integer from 1 to 7200 is INVALID_INPUT, with message
   `karakaOrderStability: windowSec must be an integer from 1 to 7200`. This is the validator's bound,
   `LADDER_WINDOW_SEC_MAX` (`src/shared/types/ipc.ts`, shared with BT1), checked again by the engine for an in-process
   caller from the same constant (`MAX_WINDOW_SEC`). [IMPL]
3. **Raised unchanged:**
   - any error that the time resolution raises (`resolveChartTime`: an unresolved or ambiguous time, an iṣṭakāla
     refusal);
   - any error that a position raises (an instant outside the ephemeris).
4. **Cancellation.** `opts.signal` is checked before each participant and each pair of §2.3's search, and before each
   candidate evaluation. An aborted signal throws
   `TransitError('CANCELLED', 'Kāraka order stability was cancelled')` (IC §3 row 15's `<what>`).

### 2.2 The record (normative)

Let `W_ms = 1000 · windowSec` and `scheme = settings.jaimini.karaka.scheme`.

```
KarakaOrderStability = { windowSec, scheme, epsMs: 1, events }
events = [ event(k) : k ∈ C, M(jd(k − 1)) ≠ M(jd(k)) ]   ascending in k, no cap
         C = the candidates of §2.3's search over [−W_ms, W_ms], each with −W_ms < k ≤ W_ms
event(k) = {
  atMs: k, jdUt: jd(k),
  kind:   'wrap' if some P ∈ parts has sign_P(jd(k − 1)) ≠ sign_P(jd(k)), else 'cross',
  grahas: CANON-ordered set of
            { P : sign_P changes at k }
          ∪ { P, Q : neither sign changes at k, and the relation of key_P to key_Q changes at k },
  moves:  [ { graha: P, fromRank: slot_P(jd(k − 1)), toRank: slot_P(jd(k)) } : the slot changes ],
          in after order,
  tiesStarted: the tie groups present at k and not at k − 1 (as sets), in order of their slot at k,
  tiesEnded:   the tie groups present at k − 1 and not at k, in order of their slot at k − 1,
  before: order(jd(k − 1)), after: order(jd(k))
}
```

- **Every change of the map.** Wherever §2.3's assumptions hold, C contains every k in (−W, W] with
  `M(jd(k − 1)) ≠ M(jd(k))`, so the list is every change of the kāraka map. Where they do not, the list holds the
  changes that the normative search finds, and both implementations find the same ones (§2.3's bounded exceptions):
  - SE's millisecond structure can make M change and change back within a few ms [§11 Q22];
  - the true node's short reversals can hide a crossing inside one sample step;
  - under topocentric positions, a slow graha's diurnal loop (A1) or a non-Moon pair's (A2) can hide a crossing and
    its crossing back. [IMPL]
- **The rank is the 0-based slot**, which is the index into `karakaNames(scheme)`. Tied participants share a rank. A
  `fromRank` or `toRank` is never a vacant rank. [IMPL; §11 Q2]
- **The window** is AC §1.4.3's half-open `(−W, W]`: a change at `−W_ms` is not listed and one at `+W_ms` is. The
  state at k = 0 is the chart's:
  - `order(jd(0))` is the order of the chart's `karakas.assignments`;
  - `slot_P(jd(0))` is the index of P's kāraka in `karakaNames(scheme)`.
- **An event is a change of the kāraka map**, not of the order alone [IMPL; §11 Q3]:
  - a tie that starts or ends is an event even when `before` equals `after` as a list;
  - an order change always changes the map.
- **`kind`** is `'wrap'` when a participant changes D1 sign at the event. Its advancement then jumps between the two
  ends of 0…30, by about 30. Otherwise the kind is `'cross'`: two advancements pass each other, or a tie starts or
  ends. [IMPL; §11 Q4]
- **`grahas`** names the participants that the event is about [IMPL; §11 Q5]:
  - at a wrap, the graha that changes sign (its jump moves every rank it passes, and those grahas are not listed);
  - at a cross, the pair whose relation changed.

  Simultaneous changes are all listed.
- **No cap.** In `(−W, W]`, W ≤ 2 h, the list is short:
  - the Moon (11.7–15.4°/d geocentric, about 5.4–21.8°/d topocentric; §2.4 states the bounds and their working)
    moves at most 2.6° in 4 h (about 3.6° topocentric), so it passes each other participant at most once and wraps at
    most once;
  - the other participants move at most 0.4° each;
  - under `arcsecond` a crossing is at least two events, a tie start and a tie end. It is more when the slower
    graha's key steps while `|h| < 1″`, in either of two ways:
    - during the tie: that step ends the tie, and the faster graha's next step starts it again (§9.1 JA1-D-04: a tie
      of 292 ms; JA1-D-05: a re-tie 22 ms after the end);
    - after the faster graha's step has ended the tie, before its next step: the slower graha's step then starts the
      tie again (cross-check case R0031 under `arcsecond` and topocentric positions, the Sun and the Moon: a tie end at
      −3 047 467 and a re-tie at −3 047 235, 232 ms later; the IR-JA review, 2026-12-11).

    So a crossing with one such step is four events, and its middle gap can be far shorter than 1 s.

  The rule has no bound of its own. Over R8's ±6 h (§11 Q6) the Moon moves at most 7.7° (about 11° topocentric) and
  wraps at most once, so it passes each other participant at most twice, and the list stays short. The vectors of
  §9.1 have at most four events. [IMPL; §11 Q7]

### 2.3 The search (normative)

The search below gives the candidates C of §2.2. It is normative, as §1's station bracket is: SE's positions are not
monotonic at the millisecond scale wherever a graha is slow (below), and two searches that halve between different
instants can then find different changes. Both implementations run exactly this search over the grid range `[k0, k1]`
(JA1 `[−W_ms, W_ms]`, JA2 `[−U_ms, U_ms]`, JA4 `[0, n − 1]` on the τ grid), so they return the same candidates.

1. **Samples.** The samples S of `[k0, k1]` (§1).
2. **Halving.** For integers a < b and a function f of the grid instant, `H(f, a, b)` is:
   - empty when `f(a) = f(b)`;
   - `{b}` when `b − a = 1`;
   - otherwise `H(f, a, m) ∪ H(f, m, b)` with `m = floor((a + b) / 2)`.

   Where f is monotonic on `[a, b]` (or a one-to-one function of a monotonic quantity), `H(f, a, b)` is every k in
   `(a, b]` with `f(k − 1) ≠ f(k)`.
3. **Brackets.** Each participant's station brackets `(k_s, k_s + 1)` and each pair's equal-rate brackets
   `(c, c + 1)`, between consecutive samples (§1).
4. **A participant's changes.** P's bracket points are `B_P = S ∪ {k_s, k_s + 1 : P's station brackets}`. Over every
   two consecutive points x < y of `B_P`:
   - P's **wraps** `W_P` are the union of `H(sign_P, x, y)`;
   - for JA4, P's **D9 changes** `D_P` are the union of `H(part9_P, x, y)`, with
     `part9_P = 9 · sign_P + floor(d · 9 / 30)` (vargas §2's `partIndex` of the D1 degrees, clamped to 0…8). Its
     changes are those of the navāṃśa, whatever the D9 method maps them to.
5. **A pair's changes.** For each pair {P, Q}, P before Q in CANON:
   - its **cuts** are P's and Q's `k_s`, `w − 1` for each `w ∈ W_P ∪ W_Q`, and the pair's equal-rate `c`;
   - its **runs** are `[k0, k1]` cut at each junction `(c, c + 1)` of a cut c with `k0 ≤ c < k1`:
     `[k0, c₁], [c₁ + 1, c₂], …, [c_m + 1, k1]` for the distinct cuts in ascending order;
   - a run's **points** are its first instant, the samples strictly inside it, and its last instant;
   - under `full`, the pair's changes `R_PQ` are the union of `H(rel_PQ, x, y)` over every two consecutive points of
     each run, where `rel_PQ` is the relation (>, = or <) of `adv_P` to `adv_Q`;
   - under `arcsecond`, in each run:
     - the band index is `b(k) = 1` if `h(k) > 2″`, `−1` if `h(k) < −2″`, and 0 otherwise, with
       `h = adv_P − adv_Q` and 2″ the float64 `2 / 3600`;
     - its changes E are the union of `H(b, x, y)` over every two consecutive points of the run;
     - E cuts the run into sub-ranges `[lo, hi]`: from the run's first instant, or a change e ∈ E, to the instant
       before the next change, or to the run's last instant;
     - in each sub-range with `lo < hi` and `b(lo) = 0`, the steps of `key_P` and of `key_Q`, by H over every two
       consecutive points of: lo, the run's points strictly inside `(lo, hi)`, and hi;
     - `R_PQ` is E and those steps.
6. **Candidates.** C is the union, over every participant P, of `W_P`, `k_s + 1` of each station bracket and (JA4)
   `D_P`, and over every pair, of `R_PQ` and `c + 1` of each equal-rate bracket; only the k with `k0 < k ≤ k1` are
   kept. JA1 keeps each candidate where M differs at k − 1 and k (§2.2). JA4 keeps each candidate where the holders or
   the kārakāṃśa value differ (§5.2).

**Why the search finds every change** under the assumptions below:
- Between two consecutive points of `B_P`, P's longitude moves one way, so its D1 sign and navāṃśa change at most
  once at each boundary and H finds each change. A junction `(k_s, k_s + 1)` is a step of its own, and `k_s + 1` is a
  candidate.
- Between two consecutive points of a pair's run, `h` is continuous (no wrap: the wraps' junctions are cuts) and
  monotonic (no station and no equal-rate instant inside). So under `full` the relation runs through <, = and > in
  turn, and H finds each change. Under `arcsecond` the keys can be equal, or reverse, only while `|h| < 1″`, which lies
  inside the band; there the relation changes only where `key_P` or `key_Q` steps, and each step is found. While
  `|h| < 1″` the relation can alternate between `=` and `≠` at successive steps: §9.1 JA1-D-01 shows a tie that starts
  at one Moon step and ends at the next, JA1-D-04 a tie that the slower graha's step ends after 292 ms, and §2.2's
  R0031 a tie that the slower graha's step starts again 232 ms after the faster graha's step ended it.
- The junctions of the stations and the equal-rate brackets are candidates of their own, and so are the wraps.

**Completeness assumptions:**
- (A1) at most one station per participant per sample step;
- (A2) at most one equal-rate instant per pair per sample step.

The Moon's rate always exceeds every other participant's, so every Moon pair is monotonic over the whole window and
has no equal-rate bracket:
- the Moon's rate is at least about 11.7°/d geocentric, and about 5.4°/d topocentric (§2.4);
- the others' rates are at most about 2.3°/d for Mercury, and 0.053°/d for the mean node.

**Bounded exception:** the true node's short speed reversals (UT-7.1(a) survey: reversals under 30 s with
longitude jumps under 6e-5°) can break (A1). Each is a jump of SE's true node against its motion, inside a span of
about 17–18 s where its speed is positive (2000-01-18 17:24:03 UTC: a jump of 2.06e-5°, the speed up to +0.092°/d;
§9.2 JA2-D-06). Both of the speed's sign changes fall inside one sample step, so §1 finds no station bracket for it
unless a sample falls inside the span. A crossing hidden inside such a reversal is missed by both implementations
alike, and it is an accepted exception (UT-7.1(a) accepts the same exception for the arcs). Its effect on JA2's and
JA4's extremes is stated in §3.4.

**Bounded exception under topocentric positions:** the diurnal loops of a slow graha, which break (A1), and of a
non-Moon pair's h, which break (A2). The observer's parallax adds a daily oscillation, the diurnal term, to each
participant's rate: about ±0.036°/d for Mars at its 2003-07-29 station, and at most 4.8e-2, 2.4e-2, 3.4e-2, 3.4e-3 and
1.9e-3°/d for Venus, Mercury, Mars, Jupiter and Saturn within ±2 d of their first 8 stations from 2000-01-01 (§1
Speeds). Around a station the geocentric rate is smaller than that, so the topocentric longitude turns twice a day:
for about 3–5 d around a station of Mars, about 2 d around one of Venus, Jupiter or Saturn, and under a day around one
of Mercury (0.2–0.7 d, and none at all at some stations). The span is about 2A/|a|, with A the diurnal term and a the
geocentric acceleration at the station. Mercury's acceleration is by far the largest: 0.076–0.169°/d² at its first 4
stations from 2000-01-01, against 0.039–0.041 for Venus, 0.012–0.014 for Mars, 0.0033–0.0035 for Jupiter and
0.0018–0.0019°/d² for Saturn. Where a loop closes, its two turns can fall inside one sample step. That breaks (A1).
Measured with pyswisseph 2.10.03 at 0°N (the IR-JA review and Port-C, 2026-12-11/12):
- The span. At the first 8 stations of each graha from 2000-01-01, the time within ±8 d (0.02-d steps) where the
  geocentric rate is below the largest diurnal term over every 10° of longitude is 3.16–5.00 d for Mars, 2.06–2.36 d
  for Venus, 1.82–2.04 d for Jupiter, 1.84–2.02 d for Saturn and 0.20–0.66 d for Mercury. At the first 4 stations,
  the longest time over every 30° of longitude from the first to the last turn of the longitude (its 60-s difference,
  sampled every 600 s over ±6 d) is 3.67–4.62 d for Mars, 1.69–1.72 d for Venus, 1.67–1.69 d for Jupiter, 1.65–1.68 d
  for Saturn and 0–0.60 d for Mercury. At Mercury's station of JD 2451596.25 the longitude turns once at every one of
  those longitudes, so it makes no loop.
- Within ±4 d of Venus's 2001-03-09 01:06:21 UT station at 0°E, its `FLG_TOPOCTR` speed changes sign 5 times in
  samples 60 s or 10 s apart, and 13 to 25 times in samples 1 s apart; within ±4 d of Mars's 2003-07-29 07:30 UT
  station, 11, 11, and 47 to 63 times. The 1-s count depends on the grid's sub-second phase: the grids tried start at
  the station less 4 d, shifted by 0, 0.3, 0.5 and 0.7 s, and at the civil midnight before that (Venus 13, 23, 25, 19,
  19; Mars 49, 47, 59, 63, 63). The counts depend on the sampling step and its phase because of SE's speed error and
  its jitter (§1 Speeds).
- Mars on 2003-07-26 near 20:44 UTC, with the rate a 60-s central difference of the longitude: at 86.9°E a loop 10.2
  min long moves the longitude back by 3.8e-8°; at 86.75°E, 13.2 min and 8.4e-8° (the rate dips to −1.47e-5°/d); at
  86.5°E, 17.2 min and 1.84e-7° (−2.41e-5°/d); at 86.0°E, 4.51e-7° (−4.30e-5°/d); at 85.5°E, 7.87e-7° (−6.19e-5°/d).
  The loops shrink to nothing near 87.1°E.
- Near a shallow turn SE's speed changes sign repeatedly, over 10–17 min: at 86.75°E 264 times in 1-s samples, from
  205 s before 20:44 UTC to 31 s after it and from 607 s to 843 s after it. It can also change sign where the
  longitude does not turn: at 87.2°E the 60-s rate stays above +2.34e-6°/d, and SE's speed changes sign 316 times
  within ±1 h. Such a sign change gives an extra bracket, which is harmless: its instants are critical instants
  whose values lie on the graha's own path.
- SE's speed error can hide a loop: a loop whose rate dips below zero by less than the error there can show no sign
  change at all. The error reaches about 6e-5°/d (§1 Speeds).
- The same loops occur in the h of a non-Moon pair. The rate of h is the difference of the two rates, so it carries
  the difference of the two diurnal terms, and for days around each geocentric equal-rate instant of the pair h turns
  twice a day. Where such a loop closes, its two equal-rate instants can fall inside one sample step. That breaks
  (A2). At 0°E, within ±6 d of each geocentric equal-rate instant of 2000–2003 (60-s samples), SE's speed difference
  changes sign up to 11 times: Mars–Jupiter 11 times near JD 2452834, Mars–Saturn 9 times near JD 2452914 with sign
  changes as little as 4020 s apart, Mars–Mercury 5 times near JD 2452070 (5280 s apart).
- Mars–Saturn near 2003-10-05 21:13 UTC (JD 2452915.384), with the rate of h a 60-s central difference sampled every
  10 s over ±1 h: at 351°E the rate stays above +1.97e-5°/d; at 352°E it dips to −2.25e-5°/d in a loop of about 1000
  s, over which SE's speed difference changes sign 34 times; at 353°E the loop lasts 1710 s. Between 351° and 352°E
  the loop therefore closes through every length under 600 s. SE's speed difference, like a single speed, can also
  change sign where h does not turn; such an extra equal-rate bracket only adds a cut and a confirmed candidate, which
  is harmless.

What follows, for both implementations alike (they read the same SE values):
- A crossing inside a loop that a sample step or SE's speed error hides can be missed, and JA2's and JA4's extremes
  can miss its turning value by at most its excursion. A loop whose rate dips D below zero moves the longitude back by
  about (4/3)·D·√(2D/A)/ω, with A the diurnal term and ω ≈ 6.3 rad/d (Mars at 85.5°E, A = 0.036°/d: 7.7e-7° by the
  formula, 7.87e-7° measured). With D at most SE's error there, up to about 6e-5°/d and 1–2 thousandths of A (§1
  Speeds), that is under about 1e-6° (4e-3″).
  A loop that only a sample step hides lasts under 600 s, and moves the longitude back by under about 6e-8° (the
  formula with D = A·(ω · 300 s)²/2 and A at most 4.8e-2°/d).
- A crossing of a non-Moon pair inside a loop of h that a sample step or SE's speed error hides can be missed, in
  JA1's events and JA4's stretches: where the loop makes the pair's relation change three times (under `full`, h
  crosses 0 three times), H finds one of them, so the list misses a change and its reversal. The bound is h's
  excursion in the loop, by the same formula with A the amplitude of the difference of the two diurnal terms (at most
  their sum, under about 0.1°/d) and D the dip of h's rate below zero. A loop that only a sample step hides moves h
  back by under about 1.2e-7°. For a loop that SE's error hides, D is at most the sum of the two grahas' speed errors,
  up to about 1.2e-4°/d: where that is 1–2 thousandths of A, as for one graha, the excursion is under about 2e-6°;
  where the two diurnal terms nearly cancel, A is small, and the bound is the loop's whole excursion, at most 2D/ω
  (the exact excursion when D = A, its largest for a given D), under about 4e-5° (0.14″). JA2's extremes are each one
  participant's, and (A2) does not touch them.
- A turn that §1 brackets is bracketed where SE's speed changes sign, which can lie seconds from the turn of the
  longitude, so its extreme can miss the turn's value. At an ordinary diurnal turn the miss is about 1e-9–1.5e-9°
  (the IR-JA review, JA2 at U = 21 600 s, 0°N 0°E, the defaults with topocentric positions, ΔT pinned: case L2, t₀ =
  JD 2452849.7916626036, ΔT 0.0007469333525294239 d, Mars, bracket (4 454 657, 4 454 658), the turn at 4 463 450,
  8.8 s later, 1.05e-9° below the lower end; case L3, t₀ = JD 2451977.5416672626, ΔT 0.0007422745190171035 d, Venus,
  bracket (−20 406 551, −20 406 550), the turn at −20 398 461, 8.1 s later, 1.53e-9° below). Toward a tangency the
  bracket can lie minutes from the turn, and the miss grows toward the loop's excursion, under about 1e-6°.

The bounds on JA2's and JA4's extremes are far below any displayed precision, but up to about 800 times §3.3's 1.2e-9°
and above the tests' 1e-9 recompute tolerance. A pair's missed change and its reversal happen while the two
advancements lie within h's excursion of each other, under 0.14″ (under `arcsecond` the keys can be equal or reverse
only while |h| < 1″ in any case, §2.3 item 5). §10's recompute tests leave out the 1-s steps within ±60 s of each
bracket, which covers the offsets of seconds that L2 and L3 show; a tested chart with a near-tangent turn farther from
its bracket would fail them, and none of the tested charts has one. Geocentric positions, the default, are not
affected.

**SE's millisecond structure** [measured 2026-12-11 with pyswisseph 2.10.03 and `resources/ephe`, Lahiri, geocentric;
§11 Q22]:
- Each longitude SE returns moves smoothly and, at a fixed period, jumps by a small amount J. At the first stations
  after 2000-01-01: Venus −1.19e-9° every 1387 ms, Mars +6.06e-10° every 1140 ms, Mercury −5.78e-10° every 294 ms;
  at R0163's Mercury station (2038, §3.3), 6.05e-10° every 359 ms. Saturn and
  Jupiter show no jump above 2e-10° (their station gaps in §3.3 are under 5e-11°). The tropical longitude shows the
  same jumps, so they do not come from the ayanāṃśa.
- Wherever `|speed|` is below J per ms (about 0.10°/d for Venus, 0.052°/d for Mars and 0.050°/d for Mercury), a jump
  against the motion
  steps the longitude back for a few ms. Venus one day before its 2001-03 station (+0.0406°/d) steps back 7 times in
  10 s at 1-ms steps; three days before it (+0.1197°/d), never. So this lasts for days around each station of these
  three grahas, not only at the station, where in addition the speed's sign flickers within tens of ms (§3.3).
- A boundary crossed while it lasts can be crossed back and crossed again within a few ms: a D1 sign, a navāṃśa, an
  arcsecond key, or another slow participant's advancement. M then changes three times or more within a few ms, and H
  finds an odd number of those changes that depends on the points it halves between. The points above are fixed, so
  both implementations find the same ones; a change and its reversal within those few ms that H does not reach are not
  listed. This is another accepted exception to "every change" (§2.2).
- No instance was found: none of 13 slow D1 ingresses of these grahas from 1800 to 2400, and none of 175 arcsecond
  steps of Venus near a station, steps back across its boundary (the IR-JA review's scans, 2026-12-11).

### 2.4 Edge cases

| Case | Behaviour |
|---|---|
| Unknown birth time | Refused (§2.1). The unknown-time ladder reads JA4. |
| Polar birthplace (no sunrise, no Lagna) | Computed. JA1 reads no Lagna, sunrise or house. Tested at Tromsø. |
| DST or a clock change inside ±W | `atMs` counts elapsed UT1 ms from t₀, so a clock change is invisible to the record. The renderer labels events with BT5 `wallAt` (IR-BT §4). |
| Leap second inside ±W | Not special: the grid is UT1-elapsed (AC §1.4.3). |
| A station | Not an event. Near a station a participant can cross another and cross back. Each crossing at least 1 ms apart from the other is its own event. A tangency without a crossing is no event under `full`, and can be a tie start and a tie end under `arcsecond`. For days around a station of Venus, Mars or Mercury, SE's millisecond structure can make a boundary crossing step back within a few ms; §2.3's search fixes which of those changes are listed. |
| Retrograde re-entry | The exit and the re-entry are two `'wrap'` events. Example: the bench chart (1980-03-15). Saturn, retrograde at 0.079°/d, is at Vi 0.0012° (advancement 0.0012466) at the start of the 2-h window, k = −7 200 000, and re-enters Le at k = −5 840 710 (§9.1 JA1-D-01). Its exit from Le into Vi, while direct, lies before the window. |
| A sign boundary | A wrap. The participant's advancement jumps by about 30, and every rank it passes moves. |
| A nakṣatra or pāda boundary | Not an event. The kāraka rule reads the sign and degrees only (JM §6.1). |
| Rāhu at exactly 0° of a sign | `adv = 30`, the maximum (JM §6.1). Under `full`, a tie with a graha at exactly 30 cannot happen (`degInSign < 30`). |
| An exact tie under `full` | Requires bit-equal advancements, which a moving pair practically never holds. If it occurs, its start and its end are listed as events where they fall. |
| A tie present at k = 0 | A state, not an event. The chart's `KARAKA_TIE` warning reports it. Events list where it started or ends inside the window. |
| `core.nodes.type = 'true'` | Supported. Rāhu's stations are bracketed by his geocentric speed (§1 Speeds). His short reversals are §2.3's bounded exception. |
| Topocentric positions | Supported. Rāhu's longitude is unchanged by them, and his speed is the geocentric call's (§1 Speeds). The diurnal parallax moves the Moon's rate by up to about ±6.4°/d: the horizontal parallax, at most about 1.03° (at perigee), times the rate at which the observer's line of sight to the Moon turns. That rate is the Moon's hour-angle rate, 360.99°/d less the Moon's 11–18°/d of right ascension (about 6.0–6.1 rad/d), raised by up to about 2% where the observer is up to one Earth radius nearer the Moon: at most about 6.2 rad/d, and 1.03° × 6.2 ≈ 6.4°/d. Over the supported dates the geocentric rate lies between 11.76 and 15.40°/d (SWE, 1800–2400 at 0.1-d steps), so the topocentric rate lies between about 5.4 and 21.8°/d, and the Moon moves at most about 3.6° in 4 h. The measured slow end lies well inside, because the slowest geocentric rates come near apogee, where the parallax is about 0.91°: at 0°N within ±1 d of 2016-10-06, the largest diurnal term is 5.63°/d where the parallax is 0.907° (6.21 rad/d), and within ±1 d of the 2016-11-14 11:27 UT perigee 6.23°/d where it is 1.022° (6.09 rad/d) (SWE, every 5° of longitude and 0.004-d steps; Port-C, 2026-12-12). Around a station a slow graha's topocentric longitude turns twice a day, for about 3–5 d for Mars, about 2 d for Venus, Jupiter and Saturn, and under a day for Mercury (none at some of its stations), and a non-Moon pair's h turns twice a day around its equal-rate instants; either can hide a turn from §1 (§2.3 bounded exception under topocentric positions). Measured (SWE, 2026-12-11): 6.19 to 21.53°/d and at most 3.575° in 4.03 h, around the 8 fastest and 8 slowest geocentric epochs of 1800–2400, at latitudes −30° to 30° in 10° steps, every 5° of longitude and 0.004-d steps; 6.330 and 21.340°/d at 0°N 100°E in 2016 (2016-10-06 09:13 and 2016-11-15 06:00 UT). An earlier sample (1980 at 0.01-d steps, Chennai and 0°N 0°E) gave 6.4 to 21.1°/d, which other years exceed. The bound stays above every other participant's rate, so Moon pairs stay monotonic. |
| Ephemeris range | The accepted civil dates (1800-02-01 … 2399-11-30, astro-core §1.3) lie about 31 d inside the usable range of the files, so ±2 h never leaves it. An instant outside raises the position error unchanged. |

---

## 3. JA2: the advancement range (`advancementRange`)

### 3.1 Request and refusals

`advancementRange(req: AdvancementRangeRequest, opts: { signal?: CancelSignal } = {}): AdvancementRange` (IC §4;
validator IC §6: `uncertaintySec` an integer 0…21600).

1. **Unknown time.** INVALID_INPUT, with message `advancementRange: the birth time is unknown`. [IMPL; §11 Q10]
2. **The bound.** A `uncertaintySec` that is not an integer from 0 to 21600 is INVALID_INPUT, with message
   `advancementRange: uncertaintySec must be an integer from 0 to 21600`. This is the validator's bound (IC §6: the
   largest birth-time uncertainty U, astro-core §1.4.2), checked again by the engine for an in-process caller
   (`MAX_UNCERTAINTY_SEC`), which reads the validator's constant, `UNCERTAINTY_SEC_MAX` (`src/shared/types/ipc.ts`,
   exported by IC; §13 item 10). [IMPL]
3. **Raised unchanged:** the time-resolution and position errors, as in §2.1 item 3.
4. **Cancellation.** `TransitError('CANCELLED', 'The advancement range was cancelled')`, checked before each
   participant.

### 3.2 The record (normative)

Let `U_ms = 1000 · uncertaintySec`. The grid instants of the closed window are `K = {k : −U_ms ≤ k ≤ U_ms}`.

```
AdvancementRange = { uncertaintySec, byPlanet }
byPlanet[P], for each P ∈ parts(scheme) (Ketu never; Rāhu only under 'eight'):
  ends      = [ adv_P(jd(−U_ms)), adv_P(jd(U_ms)) ]
  pieces    = K cut before each wrap w ∈ W_P of §2.3's search over [−U_ms, U_ms]:
              [−U_ms, w₁ − 1], [w₁, w₂ − 1], …, [w_m, U_ms]
  piece i  -> [ min, max ] of adv_P(jd(k)) over its critical instants: its first and last k, k = 0 if the
              piece holds it, and every instant of a station bracket of P (§1, on the samples of
              [−U_ms, U_ms]) that lies in the piece
  intervals = the union of the pieces' intervals, written as sorted, disjoint closed intervals:
              sort by lo, then merge an interval into the previous one when its lo ≤ the previous hi
  wraps     = (number of pieces > 1)
```

- **The pieces.** Where §2.3's assumptions hold, the pieces are the maximal runs of consecutive k ∈ K with constant
  `sign_P(jd(k))`.
- **The critical instants.** Between them the graha moves one way, so their extremes are the piece's extremes. For
  Rāhu this holds because his station brackets use his geocentric speed, the rate of his longitude (§1 Speeds; §9.2
  JA2-D-04). The exceptions:
  - SE's millisecond structure near a station (§2.3, §3.3). There the extreme over every grid instant would follow
    that structure rather than the graha's motion, and it can lie up to about 1.2e-9° beyond the station bracket's
    value. The critical instants give both implementations one exact value: at a station inside the window that is
    the bracket's value, bit for bit (§9.2 JA2-D-03), unless k = 0 lies beyond it (below).
  - The true node's short reversals, which §1 does not bracket (§2.3 bounded exception; §3.4).
  - Under topocentric positions, a slow graha's diurnal turns (§2.3 bounded exception under topocentric positions;
    §3.4). §1's bracket there reads SE's `FLG_TOPOCTR` speed, which differs from the longitude's rate by up to about
    6e-5°/d (§1 Speeds), so a bracketed turn can lie seconds from the turn of the longitude. The extreme then misses
    the turn's value by about 1e-9–1.5e-9° at an ordinary diurnal turn (L2: Mars, 1.05e-9° at 8.8 s; L3: Venus,
    1.53e-9° at 8.1 s), and by more toward a tangency, up to the loop's excursion. A loop that a sample step or SE's
    speed error hides is missed by at most its excursion. Both are under about 1e-6°.
- **k = 0 is a critical instant** [IMPL; §11 Q24]. Near a station, the chart's own instant can lie on another tooth
  of SE's sawtooth, beyond the station bracket's value by up to about 1.2e-9° (§9.2 JA2-D-05: up to 4.2e-10° below
  the lower end that the other critical instants give). With k = 0 among the critical instants, its piece's interval
  holds it by construction.
- `ends` are the advancements at the window's two ends, in time order, not sorted. A retrograde graha's `ends`
  decrease. Rāhu's increase under the mean node: his d decreases, and his advancement is `30 − d`.
- **`wraps`** is true iff the participant changes D1 sign inside the window. Its range then splits across the 0…30
  ends, for example the Moon `[[0.00000014, 0.0550], [29.843, 29.99999997]]` (§9.2 JA2-P-01).
- **U = 0.** One instant: `intervals = [[a, a]]`, `ends = [a, a]`, `wraps = false`, with `a` the chart's
  advancement.
- **Relation to the chart.** The chart's `karakas.assignments[i].advancement` of P is `adv_P(jd(0))`, a critical
  instant's value, so it lies in one of P's intervals by construction.
- **Ranks are not part of JA2.** The ranks that vary within ±U are JA1's events with `|atMs| ≤ U_ms`. S11 reads JA1
  for them and JA2 for the washes.

### 3.3 The computation

Per participant:
1. The samples of `[−U_ms, U_ms]` (§1), and P's station brackets (§1).
2. P's wraps `W_P` (§2.3 item 4) cut the grid into pieces.
3. Each piece's extremes are those of its critical instants (§3.2): its first and last k, k = 0 in the piece that holds
   it, and P's station bracket instants in it.
4. Merge as in §3.2.

The same assumptions and the same accepted exceptions as §2.3 apply.

**Why the station bracket is normative.** Near a station, SE's positions are not smooth at the millisecond scale.
The arbiter measured this on 2026-12-11 with pyswisseph 2.10.03 and `resources/ephe` (Lahiri, geocentric); the
TypeScript engine reads the same values, as the cross-check's exact `bodies` leaves show:
- **The longitude** has a sawtooth. At Mercury's station in cross-check case R0163 (JA4 window, about k = 31 778 200),
  it falls by about 1.7e-12° per ms, and every 359 ms it jumps back by 6.05e-10°. The tropical longitude shows the
  same sawtooth, so it does not come from the ayanāṃśa.
- **The speed** changes sign several times between k = 31 778 253 and 31 778 274, by noise of about 1e-8°/d.
- **The two searches.** An integer bisection there returns `k_s = 31 778 265`. 40 continuous halvings return
  31 778 275.73, so `floor` gives 31 778 275. The values at these two brackets differ by 1.7e-11°. That was the
  largest advancement difference between the two implementations in the 500-case cross-check before §1 fixed the
  procedure.
- **The gap.** At the first stations from 2000-01-01, the advancement at either side of any grid step within ±200 ms
  of the station where the speed changes sign (each such step is a bracket that some correct search returns) differs
  from the extreme of a dense 1-ms scan over ±30 s by at most:

  | Graha | Stations | Gap at most |
  |---|---|---|
  | Venus | 10 | 1.14e-9° (2007-09-08) |
  | Mars | 8 | 6.7e-10° |
  | Mercury | 12 | 5.8e-10° |
  | Jupiter | 6 | 4.1e-11° |
  | Saturn | 6 | 1.6e-11° |
  | the true node (reversals) | 6 | 1.7e-13° |

  The bound is about one sawtooth jump J (§2.3): about 1.2e-9° for Venus. Each gap is a few millionths of an
  arcsecond, far below any displayed precision. Even so, two searches that land on different teeth of the sawtooth
  could differ by more than the cross-check's 1e-9 tolerance. §1 therefore fixes one search, and a test that
  recomputes an extreme near a station uses §1's bracket, never a dense scan there (§10).

### 3.4 Edge cases

| Case | Behaviour |
|---|---|
| Unknown time | Refused (§3.1). JA4 gives the day's ranges per holder. |
| A station inside ±U | The extreme is the station bracket's value, bit for bit (§1, §3.2; §9.2 JA2-D-03). The range then lies on one side of the end values. |
| Retrograde re-entry (out of a sign and back) | Three pieces, two of them in the same sign. Their intervals merge, and `wraps = true`. |
| A wrap exactly at ±U | The piece at the end holds one instant. Its `[a, a]` interval is listed. |
| Rāhu under the true node | His stations are stations, bracketed by his geocentric speed (§1 Speeds; §9.2 JA2-D-04). His short reversals (UT-7.1(a)) are not: both of a reversal's speed sign changes fall inside one sample step, about 17–18 s apart, so §1 finds no bracket unless a sample falls inside it (§2.3 bounded exception). Inside a piece the reversal steps the advancement back by its jump (under 6e-5°, UT-7.1(a); 2.06e-5° in 2000-01). An extreme is missed only when a reversal falls within the time Rāhu takes to move by the jump of a piece end: for a jump of 2.06e-5°, about 35 s at his mean rate of 0.053°/d and about 160 s at 0.011°/d (JA2-D-06's rate). It is then missed by at most the jump. Example: §9.2 JA2-D-06, a jump 11.7 s before the window's end, where `hi` lies 1.91e-5° below the grid's maximum. The same holds for JA4's stretches. |
| A diurnal loop under topocentric positions | For about 3–5 d around a station of Mars, about 2 d around one of Venus, Jupiter or Saturn, and under a day around one of Mercury (0.2–0.7 d at 0°N, none at some stations), the topocentric longitude turns twice a day (§2.3 bounded exception under topocentric positions). §1 brackets a turn where SE's `FLG_TOPOCTR` speed changes sign. That speed differs from the longitude's rate by up to about 6e-5°/d (§1 Speeds), so a bracketed turn can lie seconds from the longitude's turn, and the extreme there misses the turn's value: by about 1e-9–1.5e-9° at an ordinary diurnal turn (§2.3: L2, Mars, 1.05e-9° at 8.8 s; L3, Venus, 1.53e-9° at 8.1 s), above §3.3's 1.2e-9°, and by more toward a tangency, up to the loop's excursion. SE's speed can also change sign where the longitude does not turn; that extra bracket is harmless. A loop whose two turns fall inside one sample step, or whose rate dips below zero by less than SE's speed error so that the speed shows no sign change, is not bracketed: an extreme at its turn is then missed by at most its excursion. Every such miss is under about 1e-6° (4e-3″). The same holds for JA4's stretches. |
| Polar, DST, leap second | As §2.4: no Lagna is read, and the grid is UT1-elapsed. |
| A nakṣatra boundary | Not a cut. Only the D1 sign cuts a piece. |

---

## 4. JA3: the alternate schemes (`KarakasResult.alternates`)

### 4.1 Rule (normative)

For a chart with a known birth time:

```
alternates = [ { scheme: s, assignments: karakasFromAdvancement(adv over parts(s), s, tiePrecision).assignments }
               : s in ('eight', 'sevenNoPitri', 'sevenMatruPutraSame'), s ≠ the configured scheme ]
```

- The order is the settings enum's order (`src/shared/settings/jaimini.ts`), without the configured scheme, so there
  are always two entries.
- The inputs are the chart's own longitudes `bodies.P.lon`, the same `jaimini.karaka.tiePrecision`, and the same node
  type and frame.
- `assignments` follows JM §6.1 exactly, as `KarakasResult.assignments` does:
  - one entry per participant, in slot order (tied participants in CANON order);
  - the vacant names in place, each as `{ karaka, planet: null, advancement: null }`;
  - each advancement the participant's `adv` (Rāhu `30 − d`).
- **No warnings and no kārakāṃśa.** An alternate emits no `KARAKA_TIE`, because the configured scheme's warnings are
  the chart's (JM §6.1). It carries no kārakāṃśa, because the field type has none.
- **Equal to a full recompute.** For every s, `alternates[s].assignments` equals `computeChart(input, settings with
  jaimini.karaka.scheme := s).karakas.assignments`, entry for entry (PORT §5.3 JA3). No other part of the chart reads
  the scheme.

### 4.2 Where the field is set

- **Set only for a known birth time.** It is absent on every chart with `input.timeKnown === false`.
  [IMPL; §11 Q10] Two reasons:
  - Under an unknown time, the chart's `karakas` is the working instant's. UT-7.2 lists `karakas.<role>` only for
    the configured scheme's roles, so an alternate would print a noon ranking that no key marks as varying (R-K).
  - For example, configured `sevenNoPitri` can hold all day while Rāhu crosses a graha, and that crossing changes the
    `eight` alternate.
- **The wiring is INT's.** `computeKarakas` (`jaimini.ts`) cannot know whether the time is unknown, and its caller
  `src/engine/chart.ts` belongs to INT (PORT §3.3). IR-JA adds the pure function `karakaAlternates(lons, settings)`
  to `jaimini.ts`. INT sets the field for a known time (§13 item 1, applied in Port-C): chart.ts:331,
  `if (input.timeKnown !== false) karakas.alternates = karakaAlternates(lons, settings)`, right after
  `computeKarakas`, with `karakaAlternates` in the `./jaimini` import (chart.ts:69).
- **The dump section** computes the alternates directly through `karakaAlternates` from the case chart's `bodies`
  (§8), which equals the chart's field for the dump's known-time cases.

### 4.3 Edge cases

| Case | Behaviour |
|---|---|
| A tie in an alternate | Listed as JM §6.1 lists it: the shared name on each tied participant, and the next names vacant. Example: §9.3 JA3-D-01, Sun and Venus sharing AK in all three schemes. |
| Rāhu at exactly 0° of a sign | 30 in the `eight` alternate (CK-04, §9.3 JA3-D-02). He is absent from the seven-graha alternates. |
| `sevenMatruPutraSame` | Its fourth name is `MK/PK` (JM §6.1). Its `PiK` is the fifth name. |
| Unknown time | Absent (§4.2). |
| An iṣṭakāla | A known time (UT-1): present. |

---

## 5. JA4: the kāraka day (`karakaDay`)

### 5.1 Request and refusals

`karakaDay(req: KarakaDayRequest, opts: { signal?: CancelSignal } = {}): KarakaDay` (IC §4; validator IC §6).

1. **A known time.** `input.timeKnown !== false` is INVALID_INPUT (`TimeError('INVALID_INPUT')`), with message
   `karakaDay needs an unknown birth time`. This is the validator's message, which the validator prefixes with
   `request.input: `; the engine checks it again for an in-process caller.
2. **The window.** Every refusal that `computeChart(input, settings)` raises before its first position for an
   unknown-time input is raised unchanged, with the same error and message:
   - an iṣṭakāla with `timeKnown: false` (UT-1; astro-core IK-7 step 6);
   - a date the clocks skipped (UT-3, E15-V12), or one that did not reach noon (UT-4.1); both come from `unknownDay`.

   The full chart is not computed (about 127 ms, IR-BT §13): the window is `unknownDay(input, settings)`'s `[U0, U1)`,
   which is `unknownTime.window` of that chart (UT-3).
3. **Cancellation.** `TransitError('CANCELLED', 'The kāraka day was cancelled')`, checked before each participant and
   each pair of §2.3's search, and before each candidate evaluation.

### 5.2 The record (normative)

On the window's grid (§1: `τ(k)`, k = 0 … n − 1), let `H_r(k) = {P ∈ parts : slot_P(τ(k)) = r}`, the holders of
rank r. `AK(k) = H_0(k)` is never empty.

```
KarakaDay = { scheme, window: { start: U0, end: U1 }, ranks, karakamsha, epsMs: 1,
              source: 'jaimini-misc §6.1, §6.2; IR-JA §5' }
changes   = the candidates k of §2.3's search over [0, n − 1] on the τ grid (D_P included) where
            (H_r(k − 1))_r ≠ (H_r(k))_r or value(k − 1) ≠ value(k)
ranks[r], for r = 0 … len(names) − 1 in scheme order:
  { karaka: names[r], stretches }
  runs      = [0, n) cut at each k ∈ changes with H_r(k − 1) ≠ H_r(k): [0, c₁), [c₁, c₂), …, [c_m, n)
  run [a, b) with holders H = H_r(a):
     start = τ(a)   (U0 when a = 0)
     end   = τ(b)   (U1 when b = n)
     H empty: one stretch { planet: null, start, end, advancement: null }
     else:    one stretch per P ∈ H, in CANON order:
              { planet: P, start, end, advancement: { lo: min, hi: max of adv_P(τ(k)) over the critical
                instants of [a, b − 1] } }
  critical instants of [a, b − 1] for P: a and b − 1; both sides k − 1 and k of each wrap k ∈ W_P (§2.3) with
              a < k ≤ b − 1; and every instant of a station bracket of P (§1, on the samples of [0, n − 1]) in
              [a, b − 1]
karakamsha:
  value(k)  = [ (P, vargaSign(λ_P(τ(k)), 'D9', settings)) ] if |AK(k)| = 1,
              else [ (P, null) : P ∈ AK(k), CANON order ]
  runs      = [0, n) cut at each k ∈ changes with value(k − 1) ≠ value(k)
  run [a, b) with value V = value(a): one entry per (P, s) in V:
              { start: τ(a) or U0, end: τ(b) or U1, atmakaraka: P, d9Sign: s }
```

- **The runs.** Where §2.3's assumptions hold, the changes are every k with a change of the holders or of the
  kārakāṃśa, so a rank's runs are the maximal runs of constant `H_r`, and the kārakāṃśa's runs those of constant
  `value`. A run takes its holders, or its value, at its first instant.

- **The stretches tile the window.** For each rank, the distinct `[start, end)` intervals of its stretches are
  consecutive and cover `[U0, U1)` (IC §5). Tied holders repeat one interval, and a vacant run is one stretch with
  `planet: null`.
- **The advancement range** is the holder's advancement over its own stretch: `KarakaAssignment`'s advancement,
  Rāhu `30 − d` (IC §5 comment). It is the actual value, not the key, under `arcsecond` too. The critical instants
  are §3.2's, without k = 0 (JA4 has no chart instant), and with the D1 sign changes inside the stretch added. They
  give the extremes over every grid instant of the stretch, except near a station, where the station bracket fixes
  one value, bit for bit (§3.3; §9.4 JA4-D-04), at the true node's short reversals (§3.4), and under topocentric
  positions at a slow graha's diurnal turns (§3.4). Rāhu's station
  brackets use his geocentric speed (§1 Speeds; §9.4 JA4-D-05).
- **The kārakāṃśa** is JM §6.2's at each grid instant, with these choices:
  - D9 is `vargaSign` (vargas §2: the multiply-first `floor(d·9/30)`), and never the nakṣatra pāda (§5.4);
  - on an AK tie, `d9Sign` is null for each tied graha (IC §5, the `KarakaDay.karakamsha` comment: "one entry per
    AK-group member; d9Sign null on an AK tie") [VERIFIED IC; §11 Q12];
  - a run continues while the same AK group holds, whatever the members' D9 signs do during a tie.
- **Consistency with the unknown-time keys** (UT-7.2; §10 tests it):
  - Under `full`:
    - a rank has more than one distinct interval iff `karakas.<role>` is listed;
    - `karakamsha` has more than one run iff `karakas.karakamsha` is listed;
    - so where a key is not listed, the rank has one holder all day (PORT §5.3 JA4's golden, §9.4).
  - Under `arcsecond`, UT-7.2 is conservative. It also lists a piece whose midpoint holds a pair within 1″. So only
    "more than one interval ⟹ listed" holds.
  - Exceptions, which are detected and must be zero on the tested days:
    - (i) a change in `(τ(n − 1), U1)`, the last sub-millisecond, which UT's continuous walk can see and the grid
      cannot;
    - (ii) a relation that changes and changes back within 1 ms at an equal-rate tangency, which the grid can miss;
    - (iii) a double crossing inside one of UT-7.1(d)'s sampling steps at an equal-rate tangency, which UT's walk can
      miss and the grid sees.

### 5.3 The computation

§2.3's search runs on the τ grid over `[0, n − 1]`, with each participant's D9 changes `D_P` (the 3°20′ boundaries)
among the candidates. At each candidate, evaluate `(H_r)_r` and `value` at k − 1 and k. The changes are the
candidates where either differs. A rank's runs are cut at the changes where its holders differ, and the kārakāṃśa's at
those where `value` differs (§5.2).

The advancement extremes of a stretch are those of its critical instants (§5.2):
- the holder's values at the stretch's first and last grid instants;
- the values at the ends of each D1 piece inside the stretch;
- the values at each station bracket inside it (§1).

The 600-s samples over a day are 145 per participant.

The assumptions and the accepted exceptions of §2.3 apply.

### 5.4 Edge cases

| Case | Behaviour |
|---|---|
| A known time | Refused (§5.1). |
| DST: a 23-h or 25-h civil day; a repeated or skipped date | The window is UT-3's `[U0, U1)`, of whatever length, on the UT grid. A skipped date is refused (UT-3, E15-V12). A repeated date (UT-3: Pacific/Apia 1892-07-04) gives a window of about 48 h, and `n` grows with it. |
| Polar birthplace | Computed. The window is clock-based (UT-3). The UT-4 anchor's `noSunrise` fallback does not affect it. Tested at Tromsø. |
| A station inside the day | The holder's range takes the station bracket's value, bit for bit (§5.2; §9.4 JA4-D-04). |
| Retrograde re-entry | Each sign change moves ranks. A graha can hold a rank, lose it and hold it again: two stretches (§9.4 JA4-D-02, Saturn's AK). |
| A nakṣatra boundary | Not a change. |
| A pāda / navāṃśa boundary of the AK | Changes the kārakāṃśa only (§9.4 JA4-D-03, the Moon at Cn 23°20′ and 26°40′). The D9 sign is `vargaSign`'s. At a double within an ulp of a boundary it can differ from the pāda's index (PORT I11, λ = 46.666666666666664). JA4 follows `vargaSign` only, so the kārakāṃśa always agrees with the D9 chart. |
| An AK tie (`arcsecond`, or an exact `full` tie) | One kārakāṃśa entry per tied graha, `d9Sign: null` (IC §5). |
| Rāhu as AK | The D9 is from his actual longitude (JM §6.2), never from `30 − d`. |
| Leap second | Not special. |

---

## 6. Output (exact strings)

JA1, JA2 and JA4 return numbers, PlanetIds, KarakaCodes and the IC types. JA3 returns KarakaCodes and PlanetIds. The
only other strings are:
- `KarakaSwapEvent.kind`: `'cross'` or `'wrap'` (§2.2);
- `KarakaDay.source`: `'jaimini-misc §6.1, §6.2; IR-JA §5'`;
- the refusal messages:
  - `karakaOrderStability: the birth time is unknown`;
  - `karakaOrderStability: windowSec must be an integer from 1 to 7200`;
  - `advancementRange: the birth time is unknown`;
  - `advancementRange: uncertaintySec must be an integer from 0 to 21600`;
  - `karakaDay needs an unknown birth time`;
- the cancellations (IC §3's `<what>`):
  - `Kāraka order stability was cancelled`;
  - `The advancement range was cancelled`;
  - `The kāraka day was cancelled`.

The renderer's words (S11) are S11's. Nothing in the renderer computes any of this (D24).

---

## 7. The seams and their cost

Names are fixed in the code step. The planned shape:

- **`src/engine/karakaStability.ts`:**
  - One search, shared: `karakaSearch(track, kFrom, kTo, withD9, check)` runs §2.3 over the grid range
    `[kFrom, kTo]` and returns the candidates, each participant's station brackets and its wraps. The track is
    `new KarakaTrack(parts, sky, tiePrecision)`, where `sky(i, k)` gives participant i's longitude and speed at grid
    instant k: the requests pass the positions on the grid `k ↦ base + k / 86400000`, and the tests also pass
    constructed skies (§10 item 1). Each candidate is confirmed by the states at k − 1 and k. JA1 runs it on t₀'s
    grid, JA2 per participant, and JA4 on U0's grid with the D9 parts.
  - JA1: `karakaOrderStability(req, opts)` resolves t₀ (`resolveChartTime`) and builds §2.2 from the walk, through
    `orderStabilityAt(t₀, geo, settings, wMs, signal)`.
  - JA2: `advancementRange(req, opts)`, through `advancementRangeAt(t₀, geo, settings, uMs, signal)`.
  - JA4: `karakaDay(req, opts)` takes the window from `unknownDay` and calls `karakaDayOver(U0, U1, geo, settings,
    signal)`. The dump calls the same function with `caseWindow`'s `U0` and `U1` (UT-12).
  - The positions come from `siderealPosition` only (§1): one call per participant and instant, and under topocentric
    positions a second, geocentric call for Rāhu's speed (§1 Speeds). There is no `computeChart`, no sensitivity pass
    and no house.
- **`src/engine/jaimini.ts`:** `karakaAlternates(lons, settings)` (§4.1). It is a pure function of the longitudes,
  built on `karakaParticipants`, `karakaAdvancement` and `karakasFromAdvancement`. `charaKarakas`, `computeKarakas`
  and `karakaTieWarnings` are unchanged.
- **`src/engine/dumpExt/karakaStability.ts`:** `karakaStabilityExtDump` (§8). It replaces
  `DumpKarakaStabilityExt = Record<string, never>` with the section's type.
- **Oracle:**
  - `oracle/py/karaka_stability.py` (new): `order_stability(t0, geo, s, w_ms)`, `advancement_range(t0, geo, s,
    u_ms)`, `karaka_day(U0, U1, geo, s)` and `karaka_stability_ext(case)`. They use the oracle's own positions
    (`astro.body_position(jd, P, topo, node)` per graha and instant, with the case's pinned ΔT; Rāhu's speed from the
    same call with `topo = None`, §1 Speeds), its own D9 (`vargas.py`) and `jaimini.py`'s `karaka_advancement`.
  - The module implements §2.3's normative search, with its fixed points, §1's station and equal-rate brackets, and
    §3.2's and §5.2's critical instants.
  - `VARIANTS = {"karaka-stability-ext": [the leaves of §8's sweep]}`.
  - `oracle/py/jaimini.py` gains `karaka_alternates(lons, scheme, tie_precision)`.
  - The oracle reads nothing from the TypeScript side.
- **Cost of the dump.** Each case runs one JA1 walk at W = 7200 s, eight JA2 participants at U = 21 600 s, one JA4
  day and two alternates. The engine estimate is under 50 ms per case (§12). Most of the oracle's time is in the JA4
  day: 145 samples × 8 participants plus a few hundred bisection evaluations per day, each a set of `calc_ut` calls.

---

## 8. Cross-check section (the ARCHITECTURE text): `karaka-stability-ext`

The section is the optional top-level key `"karaka-stability-ext"` of each case object in the canonical dump (IC §13).
It uses the case's input, ΔT fixing and settings.
- TypeScript: `src/engine/dumpExt/karakaStability.ts` `karakaStabilityExtDump`.
- Python: `oracle/py/karaka_stability.py` `karaka_stability_ext(case)`, registered in `dump_registry.EXTERNAL` as
  `("karaka_stability", "karaka_stability_ext")`.

```
"karaka-stability-ext": {
  "alternates": [ [scheme, [ [karaka, planet | null, advancement | null], … ] ], … ],          // JA3, §4.1
  "order_stability": {                                                                          // JA1, W = 7200 s
    "window_sec": 7200, "eps_ms": 1,
    "events": [ [at_ms, kind, grahas, [ [graha, from_rank, to_rank], … ], ties_started, ties_ended, before, after ], … ] },
  "advancement_range": {                                                                        // JA2, U = 21600 s
    "uncertainty_sec": 21600,
    "by_planet": [ [planet, [ [lo, hi], … ], [end_minus, end_plus], wraps ], … ] },
  "karaka_day": {                                                                               // JA4, UT-12's window
    "window_start_jd": U0, "window_end_jd": U1, "window_ms": n, "eps_ms": 1, "source": str,
    "ranks": [ [karaka, [ [planet | null, start_ms, end_ms, lo | null, hi | null], … ] ], … ],
    "karakamsha": [ [start_ms, end_ms, atmakaraka, d9_sign | null], … ] }
}
```

- **Order.**
  - Keys in exactly this order.
  - `alternates` in enum order, without the configured scheme, and each scheme's assignments in §4.1's order.
  - Events ascending.
  - `by_planet` over the configured participants, in CANON order.
  - Ranks in scheme order, with stretches in time order (tied holders in CANON order).
  - The kārakāṃśa runs in time order.
- **Fields.**
  - `ties_started` / `ties_ended` are lists of CANON-ordered PlanetId lists.
  - `start_ms` / `end_ms` are the run bounds `a` and `b` on the τ grid, with `end_ms = n` for the last run.
  - `τ(a)` is not dumped: both sides compute it as `U0 + a / 86400000` from `window_start_jd` and `a`.
  - JA1's `jdUt` is not dumped either, for the same reason (`jd(at_ms)`).
- **The windows.**
  - JA1 and JA2 are centred on the case's instant: `t₀ = jd_ut` of the case, with W and U the validators' maxima.
    The dump case has a known time.
  - JA4's window is `unknown-ext`'s (UT-12; IC §13): `x = jd_ut + 0.5 + o/24`, `JDN = floor(x)`,
    `U0 = JDN − 0.5 − o/24`, `U1 = U0 + 1`, with the case's fixed offset `o` and the case's place.
- **Comparison.**
  - Integers (`at_ms`, ranks, `start_ms`, `end_ms`, `window_ms`, D9 signs), strings, booleans and `null` are
    compared exactly.
  - `window_start_jd` and `window_end_jd` are compared at compare.py's `_jd` tolerance (1e-5 d). They are the same
    expression on both sides.
  - Every other number is an advancement, compared at compare.py's 1e-9 float default. The section has no
    `TOLERANCE` hook.
  - Both sides evaluate the same SE values (the pinned-ΔT contract, as for `sensitivity-ext`) and run the same
    search (§2.3), so they return the same integers, even where SE's millisecond structure makes a quantity step
    back. A 1-ms difference is reported, never absorbed.
  - The advancements are read at the same critical instants (§3.2, §5.2; the station bracket of §1), so they are the
    same doubles. The 1e-9 tolerance is not needed to absorb a difference.
  - The 1e-9 tolerance cannot enforce §1's station bracket. At R0163 a dense scan's minimum lies on another tooth of
    SE's sawtooth, 4.1e-10° below the bracket's value (§9.2 JA2-D-03), inside the tolerance. Exact comparisons
    enforce it: the bracket values of JA2-D-03, JA2-D-04, JA4-D-04 and JA4-D-05, and JA2-D-05's lower ends (§10 items
    1, 3, 4 and 5; the oracle's `test_dump_section_station_brackets` on R0163's section).
- **Not dumped.**
  - JA1's and JA2's unknown-time refusals and JA4's known-time refusal: the dump cases have known times, so the
    refusals are unit-tested only.
  - The labels on the birthplace clock (BT5's, IR-BT §9).
- **Variant sweep.** IR-JA's own new file `oracle/variants/karakaStability.json`, with
  `sections: ["karaka-stability-ext"]` and these patches:
  - `jaimini.karaka.scheme = 'sevenNoPitri'`;
  - `jaimini.karaka.scheme = 'sevenMatruPutraSame'` with `jaimini.karaka.tiePrecision = 'arcsecond'`;
  - `jaimini.karaka.tiePrecision = 'arcsecond'`;
  - `jaimini.karaka.tiePrecision = 'arcsecond'` with `core.positions.topocentric = true` (ties that the slower key
    ends, §2.3 item 5, appear in 3 of 100 sweep cases under it, against 1 of 100 under the geocentric `arcsecond`
    patch; counting also the ties that the slower key starts again after the faster key ended them (§2.2), 5 of 100
    under it; the IR-JA oracle's sweep and the IR-JA review, 2026-12-11);
  - `core.nodes.type = 'true'`;
  - `core.positions.topocentric = true`;
  - `core.nodes.type = 'true'` with `core.positions.topocentric = true` (Rāhu's geocentric speed, §1 Speeds; the
    sweep's only patch where the true node's stations and the observer meet);
  - `core.ayanamsa.mode = 'RAMAN'`.

  `karaka_stability.py`'s `VARIANTS["karaka-stability-ext"]` declares exactly these five leaves
  (`jaimini.karaka.scheme`, `jaimini.karaka.tiePrecision`, `core.nodes.type`, `core.positions.topocentric`,
  `core.ayanamsa.mode`). An undeclared leaf nulls the section, as for every extension.
- **Section keys** (ruling 16; IC §13 "omitted until landed"): `['alternates', 'order_stability',
  'advancement_range', 'karaka_day']`. This is the row of `ORACLE_EXT_SECTION_KEYS` in
  `test/integration/dump.test.ts` and `SECTION_KEYS` in `oracle/tests/test_karaka_stability.py`.

---

## 9. External vectors (`test/fixtures/external/IR-JA.json`, written in the code step)

Every derived value below is worked with SWE by the method of §9.0, from §1–§5, JM, AC and UT only (no repository
code).
- Ms values are on the request's grid.
- IST labels are informative: the instant's UTC (`swe.jdut1_to_utc`) plus 5:30, to the ms. The integers are
  normative.
- Advancements are printed as full doubles where a test compares them bit for bit, and otherwise to 9 decimals.
  Rounding there is at most 5e-10, and the tests compare at 1e-9.

### 9.0 Method of the derived values

- **The library.** pyswisseph 2.10.03, `swe.set_ephe_path(resources/ephe)`, `swe.set_sid_mode(SIDM_LAHIRI)`,
  `calc_ut` with `FLG_SWIEPH | FLG_SIDEREAL | FLG_SPEED`. Rāhu is `MEAN_NODE`, positions geocentric, except where a
  vector states the true node (`TRUE_NODE`) or topocentric positions (`swe.set_topo(lon, lat, alt)` and
  `FLG_TOPOCTR`). Rāhu's speed is always read from the call without `FLG_TOPOCTR` (§1 Speeds).
- **Signs and advancements** as in §1: `norm`, then `floor(x / 30)`, then `d = x − 30·s`; Rāhu `30 − d`.
- **The instants.** `t₀` is `swe.utc_to_jd(the IST civil time − 5:30, GREG)[1]` (UT1; the app's default
  `core.time.jdConversion = 'utcToJd'`).
- **ΔT.**
  - For 1980, 1987 and 2000, pyswisseph's default ΔT equals the app's (`scripts/deltat.mjs`) to the double.
  - For 1902 the app's value was set: `swe.set_delta_t_userdef(2.2296212859065617e-05)`. pyswisseph's own value
    differs by 8 ms and moves JD 2416075.28631's events by +8 and +7 ms.
  - The vectors given at an instant with a stated ΔT (JA1-D-04, D-05 and D-06, and JA2-D-03, JA2-D-05 and JA4-D-04 at
    cross-check case R0163) set that ΔT with `swe.set_delta_t_userdef`; the tests set the same value with
    `withUserDeltaT`. Each such vector is a statement about the instant under that ΔT.
    - JA1-D-04's ΔT and the cross-check cases' pinned values (JA1-D-06 at R0033; R0163) are the app's own ΔT at the
      instant, as the cross-check pins a case's ΔT.
    - JA1-D-05's ΔT, −4.0604364629588235e-05 d, is pyswisseph 2.10.03's model value. The app's own at that instant is
      −4.0408398322000116e-05 d, 17 ms larger, so a chart of that instant in the app gives other ms (§9.1
      JA1-D-05).
- **The windows.** JA4's U0 and U1 are UT-3's window for Chennai (13.0878, 80.2785, `Asia/Kolkata`, `zone`):
  `swe.utc_to_jd` of D 00:00 IST and of D+1 00:00 IST (UT1). For 1987-08-23 they equal the unknown-time window of
  `test/fixtures/instrument-states.json` bit for bit.
- **Events.** For JA1-D-01, D-02, D-03, P-01 and JA4-D-01, D-02, D-03, M is evaluated at 1-s samples over the
  window. Each pair of consecutive samples that differ is bisected on the integer grid, repeatedly until the
  sub-range's ends agree, so every change inside it is found. Each change satisfies `M(k − 1) ≠ M(k)`. For JA1-D-04,
  D-05 and D-06, M is evaluated at every ms of the stated 20-s range.
- **Completeness check.** At 60-s samples over each window of those seven vectors, no participant's speed changes
  sign and no pair's rate difference changes sign. So every pair's `h` is monotonic over each window, and the 1-s scan
  misses no crossing.
- **Arcsecond ties.** In those vectors each Moon pair's arcsecond tie lasts at least 1.5 s, and M evaluated at every
  ms over each tie and 3 s either side changes only at the tie's start and end. So the 1-s scan finds every
  arcsecond tie there. This holds for those vectors only: a tie can be far shorter than 1 s, or start again within
  much less than 1 s of its end, where the slower graha's key steps while the advancements differ by less than 1″:
  during the tie (JA1-D-04, D-05), or after the faster graha's step has ended it (§2.2: R0031, a re-tie 232 ms after
  the end).
- **JA2 and JA4 extremes** are read at the pieces' and stretches' end instants (and, for JA2, at k = 0) where the
  window holds no station. At a station (JA2-D-03, JA2-D-04, JA2-D-05, JA4-D-04, JA4-D-05) they are also read at §1's
  station bracket, found from §1's samples of the window. Those of JA2-D-04, JA2-D-06 and JA4-D-05 are compared with a
  1-s scan of the window as well.

### 9.1 JA1

**JA1-D-01 (derived; the bench natal chart, IC §14).**
- Input: Chennai 1980-03-15 06:45:00 IST, `zone`, the defaults; `t₀ = 2444313.552088737`.
- The order at t₀ (`eight`, `full`):

  | Rank | Graha | Advancement |
  |---|---|---|
  | AK | Sa | 29.994643 |
  | AmK | Ra | 25.603532 |
  | BK | Ve | 15.630033 |
  | MK | Me | 14.887994 |
  | PiK | Ju | 9.284669 |
  | PK | Mo | 6.468828 |
  | GK | Ma | 5.467192 |
  | DK | Su | 1.035347 |

  Saturn is in Le, retrograde.
- `windowSec = 7200`, `full`: two events.
  1. `atMs −5 840 710` (05:07:39.290 IST): `kind 'wrap'`, `grahas [Sa]`. Saturn moves from Vi back into Le.
     - Its advancement goes from `6.633911198150599e-10` at k − 1 (λ 150.0000000006634) to `29.999999999740936`
       at k.
     - `before [Ra, Ve, Me, Ju, Ma, Mo, Su, Sa]`, `after [Sa, Ra, Ve, Me, Ju, Ma, Mo, Su]`.
     - `moves` in after order: Sa 7 to 0, Ra 0 to 1, Ve 1 to 2, Me 2 to 3, Ju 3 to 4, Ma 4 to 5, Mo 5 to 6,
       Su 6 to 7.
     - No ties.
  2. `atMs −5 685 830` (05:10:14.170 IST): `kind 'cross'`, `grahas [Mo, Ma]`.
     - `before [Sa, Ra, Ve, Me, Ju, Ma, Mo, Su]`, `after [Sa, Ra, Ve, Me, Ju, Mo, Ma, Su]`.
     - `moves` Mo 6 to 5, Ma 5 to 6.
- `windowSec = 3600` (bench line 22): no events. Both changes lie before −3 600 000.
- `tiePrecision = 'arcsecond'`, `windowSec = 7200`: three events.
  1. `−5 840 710`: the same wrap.
  2. `−5 687 280` (05:10:12.720 IST): `'cross'`, `grahas [Mo, Ma]`. Mo's and Ma's keys are both 19748. Mo moves
     6 to 5; Ma stays at 5; GK is vacant; Su stays at 7. `tiesStarted [[Mo, Ma]]`, and `after [Sa, Ra, Ve, Me, Ju,
     Mo, Ma, Su]`.
  3. `−5 685 672` (05:10:14.328 IST): `'cross'`, `grahas [Mo, Ma]`. Ma moves 5 to 6, and `tiesEnded [[Mo, Ma]]`.

**JA1-D-02 (derived; the golden instant of PORT §6.3 S11 and T1-07).**
- `t₀ = 2416075.28631` (1902-11-21 18:52:17.184 UTC), with ΔT as §9.0. It is computed on the seam with t₀ directly:
  a `ChartInput` time is whole seconds.
- The order at t₀:

  | Rank | Graha | Sign | Advancement |
  |---|---|---|---|
  | AK | Ra | Li | 29.199416577 (key 105117″) |
  | AmK | Mo | Cn | 29.180909699 (key 105051″) |
  | BK | Me | | 24.462009358 |
  | MK | Ma | | 23.526048866 |
  | PiK | Ju | | 18.548205475 |
  | PK | Su | | 6.035474067 |
  | GK | Ve | | 4.237596074 |
  | DK | Sa | | 1.182336592 |

- **No tie** at the instant under either precision. The margin is 66″, so the chart emits no `KARAKA_TIE`. This is a
  near-tie (§11 Q16).
- `windowSec = 7200`, `full`:
  1. `+115 841`: `'cross'`, `grahas [Mo, Ra]`. The Moon passes Rāhu: AK goes from Ra to Mo, with moves Mo 1 to 0
     and Ra 0 to 1.
  2. `+5 111 443`: `'wrap'`, `grahas [Mo]`. The Moon enters Le, and
     `after [Ra, Me, Ma, Ju, Su, Ve, Sa, Mo]`.
- `arcsecond`:
  1. `+115 572`: a tie start, `tiesStarted [[Mo, Ra]]`, with Mo 1 to 0 and AmK vacant. A chart in this span has an
     AK tie: a `KARAKA_TIE` of severity `warning`, and an ambiguous kārakāṃśa.
  2. `+117 304`: the tie end, with Ra 0 to 1.
  3. `+5 111 443`: the wrap.

**JA1-P-01 (published wrap time; the positions are derived).**
- Input: Chennai 1980-03-16 20:00:00 IST, `zone`; `t₀ = 2444315.1041720277`.
- The order at t₀:

  | Graha | Advancement |
  |---|---|
  | Mo | 29.949063038 |
  | Sa | 29.87173434 |
  | Ra | 25.685779677 |
  | Ve | 17.331280075 |
  | Me | 14.282665336 |
  | Ju | 9.10911315 |
  | Ma | 5.04245459 |
  | Su | 2.581545174 |

- `windowSec = 600`, `full`:
  1. `−435 902` (19:52:44.098 IST): `'cross'`, `grahas [Mo, Sa]`. AK goes from Sa to Mo, with moves Mo 1 to 0 and
     Sa 0 to 1.
     - The Moon's advancement goes from `29.87213339234927` to `29.8721335698541`, past Saturn's
       `29.87213353579287`.
  2. `+288 617` (20:04:48.617 IST): `'wrap'`, `grahas [Mo]`. The Moon enters Pi.
     - `after [Sa, Ra, Ve, Me, Ju, Ma, Su, Mo]`.
     - `moves` Sa 1 to 0, Ra 2 to 1, Ve 3 to 2, Me 4 to 3, Ju 5 to 4, Ma 6 to 5, Su 7 to 6, Mo 0 to 7.
     - The Moon's advancement goes from `29.99999997409418` to `1.4451143215410411e-07`.
     - **[P]** AM-MOON: "16 Mar 1980, 20:05" IST. The test asserts that the wrap's instant lies within ±60 s of
       20:05:00 IST: the page prints the minute, and SWE's instant is 11.4 s before it.
     - **The page against SWE.** The page lists 13 ingresses in March 1980, and the 29 Feb ingress whose row runs
       into March. For each, SWE's instant below is the first ms in the new sign (the event's k, on a grid of whole UTC
       ms; the Pisces row is this vector's `+288 617`):

       | Sign entered | AM-MOON (IST) | SWE, first ms in the sign (IST) | AM-MOON − SWE | Moon °/d |
       |---|---|---|---|---|
       | Le | 29 Feb 14:28 | 29 Feb 14:28:30.327 | −30.327 s | 11.965 |
       | Vi | 3 Mar 03:07 | 3 Mar 03:07:03.416 | −3.416 s | 11.816 |
       | Li | 5 Mar 15:57 | 5 Mar 15:56:55.443 | +4.557 s | 11.899 |
       | Sc | 8 Mar 03:39 | 8 Mar 03:39:01.061 | −1.061 s | 12.279 |
       | Sg | 10 Mar 12:45 | 10 Mar 12:45:18.906 | −18.906 s | 12.997 |
       | Cp | 12 Mar 18:16 | 12 Mar 18:16:27.313 | −27.313 s | 13.937 |
       | Aq | 14 Mar 20:19 | 14 Mar 20:18:54.745 | +5.255 s | 14.805 |
       | Pi | 16 Mar 20:05 | 16 Mar 20:04:48.617 | +11.383 s | 15.249 |
       | Ar | 18 Mar 19:26 | 18 Mar 19:25:56.790 | +3.210 s | 15.051 |
       | Ta | 20 Mar 20:25 | 20 Mar 20:24:48.566 | +11.434 s | 14.280 |
       | Ge | 23 Mar 00:42 | 23 Mar 00:42:28.475 | −28.475 s | 13.263 |
       | Cn | 25 Mar 08:58 | 25 Mar 08:58:02.288 | −2.288 s | 12.395 |
       | Le | 27 Mar 20:23 | 27 Mar 20:23:38.247 | −38.247 s | 11.910 |
       | Vi | 30 Mar 09:15 | 30 Mar 09:15:34.749 | −34.749 s | 11.802 |

       - Rounding SWE's instant to the nearest minute gives the page's minute in 11 rows, and one minute more in
         three (29 Feb Le, 27 Mar Le, 30 Mar Vi).
       - A constant δ fits all 14 rows under truncation, `truncate_to_minute(SWE + δ)`, for any δ from 11.434 s (the
         Ta row) to 21.753 s (the 27 Mar Le row). It fits under rounding as well, `round_to_minute(SWE + δ′)`, for
         any δ′ from −18.566 s (11.434 − 30) to −8.247 s (−38.247 + 30). The Moon rows alone decide neither between
         the two nor whether the offset is constant.
       - Working: SWE as §9.0. For each row, the grid's base is the page's minute (`swe.utc_to_jd` of it, less
         5:30); the first k with the new sign is found by integer bisection over ±600 000 ms; the Moon's rate is
         SWE's speed there. The bounds intersect, over the 14 rows, `AM-MOON − SWE ≤ δ < AM-MOON − SWE + 60 s`
         under truncation and `AM-MOON − SWE − 30 s ≤ δ′ < AM-MOON − SWE + 30 s` under rounding.
       The geocentric Moon's ingress does not depend on the place; the table's New Delhi fixes only the zone.
     - **The page's model** (AM-MOON and AM-SAT; an inference from their 18 rows, which the pages do not state). The
       page's longitude of a graha is `λ_SWE + Δψ`, with SWE's sidereal longitude `λ_SWE` and the nutation in
       longitude `Δψ = get_ayanamsa_ex_ut(t, FLG_SWIEPH) − get_ayanamsa_ex_ut(t, FLG_SWIEPH | FLG_NONUT)` (the true
       less the mean Lahiri ayanāṃśa). That is the apparent tropical longitude less the mean ayanāṃśa. Each printed
       time is the model's first ms in the new sign, truncated to the minute. Δψ is negative here, so the page's
       longitudes are smaller than SWE's and its ingresses later.
       - Working: as above, with `floor(norm(λ_SWE + Δψ) / 30)` for the sign; Saturn's grid search spans ±600 000 ms
         for the model and ±4 h for SWE.
       - The Moon rows: the model's first ms in the new sign, in table order from Le (29 Feb) to Vi (30 Mar), is
         46 198, 20 049, 12 656, 18 180, 35 124, 42 305, 8 897, 2 699, 11 514, 4 354, 45 448, 20 362, 57 268 and
         54 549 ms after the printed minute. All 14 lie in `[0, 60 000)`, so truncation gives every printed minute;
         rounding gives 8 (the six at 35–58 s round up). Δψ runs from −7.91″ (29 Feb) to −9.74″ (30 Mar). The
         Pisces ingress falls at +2 699 ms, 20:05:02.699 IST.
       - AM-SAT's Saturn rows:

         | Sign entered | AM-SAT (IST) | SWE, first ms in the sign (IST) | The model, ms after the printed minute | `λ_SWE` − the boundary over the printed minute | −Δψ at the minute | Saturn °/d |
         |---|---|---|---|---|---|---|
         | Vi | 4 Nov 1979 01:52 | 4 Nov 1979 01:16:01.234 | 53 936 | 8.833″ to 9.078″ | 9.053″ | +0.0982 |
         | Le (R) | 15 Mar 1980 04:23 | 15 Mar 1980 05:07:39.290 | 28 069 | 8.846″ to 8.648″ | 8.753″ | −0.0792 |
         | Vi | 27 Jul 1980 10:10 | 27 Jul 1980 09:29:22.264 | 44 775 | 9.629″ to 9.866″ | 9.806″ | +0.0948 |
         | Li | 6 Oct 1982 07:30 | 6 Oct 1982 06:30:17.538 | 30 921 | 17.926″ to 18.227″ | 18.081″ | +0.1201 |

         In each printed minute `λ_SWE` − the boundary passes −Δψ, so the model's longitude reaches the boundary in
         that minute, 36 to 60 min from SWE's instant. The Le (R) row's SWE instant is JA1-D-01's wrap at
         −5 840 710. No constant offset fits: the Le (R) row needs 8.648″ to 8.846″ and the 27 Jul row 9.629″ to
         9.866″. Truncation gives all four printed minutes, rounding only the Le (R) row's.
- `arcsecond`, `windowSec = 600`:
  1. A tie Mo = Sa from `−436 973` (19:52:43.027 IST) to `−435 399` (19:52:44.601 IST).
     - Start: Mo 1 to 0, `tiesStarted [[Mo, Sa]]`. AmK is vacant, and this is an AK tie.
     - End: Sa 0 to 1, `tiesEnded [[Mo, Sa]]`.
  2. The wrap at `+288 617`.

**JA1-D-03 (derived; the reference chart).**
- Input: Chennai 13.0878, 80.2785, 1987-08-23 04:52 IST; `t₀ = 2447030.473605839`
  (`test/fixtures/instrument-states.json`).
- `windowSec = 7200`, `full`: one event, `+5 090 154` (06:16:50.154 IST): `'cross'`, `grahas [Mo, Ra]`. AmK goes from
  Ra to Mo, with moves Mo 2 to 1 and Ra 1 to 2.

**JA1-D-04 (derived; a tie of 292 ms under `arcsecond`).**
- `t₀ = 2509958.2172581367` (2159-12-06 17:12:51.103 UTC), lat 7.681086303441944, lon 58.075590913920365, alt 0;
  ΔT set to 0.0014899769251695374 d; `eight`, `arcsecond`, mean node, geocentric. Computed on the seam with t₀.
- M evaluated at every ms of `[+4 290 000, +4 310 000]` changes four times, all `'cross'` with `grahas [Mo, Ve]`, as
  the Moon passes Venus:
  1. `+4 297 371`: the Moon's key reaches Venus's, 51512″. Mo 4 to 3, `tiesStarted [[Mo, Ve]]` (MK shared, PiK
     vacant).
  2. `+4 297 663`, 292 ms later: Venus's key steps to 51513″. Mo 3 to 4, `tiesEnded [[Mo, Ve]]`.
  3. `+4 299 280`: the Moon's key reaches 51513″. Mo 4 to 3, `tiesStarted [[Mo, Ve]]`.
  4. `+4 301 188`: the Moon's key steps to 51514″. Ve 3 to 4, `tiesEnded [[Mo, Ve]]`.
- A 1-s scan sees the tie at +4 297 371 … +4 297 663 at no sample, so it finds neither of the first two events.

**JA1-D-05 (derived; a re-tie 22 ms after the end, under the true node and topocentric positions).**
- `t₀ = 2408052.061445854` (1880-12-02 13:28:28.922 UTC), lat 23.340446593025874, lon −20.376016252105416, alt 0;
  ΔT set to −4.0604364629588235e-05 d; `eight`, `arcsecond`, `core.nodes.type = 'true'`, topocentric. Computed on
  the seam with t₀.
- The ΔT is pyswisseph 2.10.03's model value at t₀, pinned. The app's own is −4.0408398322000116e-05 d, 17 ms
  larger (§9.0). Under the app's own ΔT the four events fall at −6 928 493, −6 926 166, −6 926 152 and −6 923 811:
  the vector holds only with the stated ΔT.
- M evaluated at every ms of `[−6 935 000, −6 915 000]` changes four times, all `'cross'` with `grahas [Mo, Ve]`:
  1. `−6 928 467`: the Moon's key reaches Venus's, 86796″. Mo 2 to 1, `tiesStarted [[Mo, Ve]]` (AmK shared, BK
     vacant).
  2. `−6 926 149`: Venus's key steps to 86797″. Mo 1 to 2, `tiesEnded [[Mo, Ve]]`.
  3. `−6 926 127`, 22 ms later: the Moon's key reaches 86797″. Mo 2 to 1, `tiesStarted [[Mo, Ve]]`.
  4. `−6 923 786`: the Moon's key steps to 86798″. Ve 1 to 2, `tiesEnded [[Mo, Ve]]`.

**JA1-D-06 (derived; a tie of 76 ms under `arcsecond` and topocentric positions: cross-check case R0033).**
- Case R0033 of `oracle/gen_cases.py 500 cases.json --seed 4242`: `t₀ = 2481318.723652882` (2081-07-08 05:22:03.609
  UTC), lat 52.477809074967794, lon 41.94721434816529, alt 0; ΔT set to 0.0009927964549781526 d (the case's pinned
  value, the app's own); `eight`, `arcsecond`, mean node, topocentric. Computed on the seam with t₀.
- At −4 150 000 the order is Su, Ve, Mo, Me, Ra, Ma, Ju, Sa (slots 0 to 7). The Moon (14.94°/d) closes on Venus
  (1.14°/d) at 12°08′46″ of their signs: the Moon's key steps about every 1.6 s, Venus's about every 21.1 s.
  - Venus's key steps (§9.0, bisected to the ms): to 43725″ at −4 185 990, then at −4 164 902, −4 143 813,
    −4 122 724, −4 101 635 and −4 080 546 (to 43730″), 21 088 or 21 089 ms apart. 1″ at 1.1380°/d takes 21.09 s.
  - The Moon's key steps between −4 150 000 and −4 130 000: 1 606 or 1 607 ms apart, from −4 148 708 (to 43723″) to
    −4 131 034 (to 43734″).
- M evaluated at every ms of `[−4 150 000, −4 130 000]` changes four times, all `'cross'` with `grahas [Mo, Ve]`:
  1. `−4 143 889` (04:12:59.720 UTC): the Moon's key steps from 43725″ to 43726″, Venus's. Mo 2 to 1, `tiesStarted
     [[Mo, Ve]]` (AmK shared, BK vacant).
  2. `−4 143 813` (04:12:59.796 UTC), 76 ms later: Venus's key steps to 43727″. Mo 1 to 2, `tiesEnded [[Mo, Ve]]`.
  3. `−4 142 282` (04:13:01.327 UTC): the Moon's key reaches 43727″. Mo 2 to 1, `tiesStarted [[Mo, Ve]]`.
  4. `−4 140 675` (04:13:02.934 UTC): the Moon's key steps to 43728″. Ve 1 to 2, `tiesEnded [[Mo, Ve]]`.
- The first tie starts and ends between two samples of a 0.5-s or 1-s scan, whose maps are equal there, so such a
  scan finds only the last two changes.

### 9.2 JA2

**JA2-P-01 (the cut follows the published time of JA1-P-01; the values are derived).** JA1-P-01's chart,
`uncertaintySec = 600`:
- Moon:
  - `intervals [[1.4451143215410411e-07, 0.05495602887833684], [29.843173653443216, 29.99999997409418]]`;
  - `ends [29.843173653443216, 0.05495602887833684]`;
  - `wraps true`, cut at `+288 617`. **[P]** AM-MOON's 20:05 lies inside ±10 min.
- Saturn (retrograde): `intervals [[29.87118487144346, 29.872283814777262]]`,
  `ends [29.872283814777262, 29.87118487144346]`, `wraps false`.
- Every other participant: one interval and `wraps false`.

**JA2-D-01 (derived; the bench natal chart).**
- `uncertaintySec = 300` (bench line 23): every participant has one interval and `wraps false`.
  - Mo `[6.41692769, 6.520731301]`.
  - Sa `[29.994368329, 29.994918584]`, with `ends [29.994918584, 29.994368329]` (retrograde: the ends decrease).
- `uncertaintySec = 21600`:
  - Saturn:
    - `intervals [[6.633911198150599e-10, 0.014453632126816274], [29.97483553660274, 29.999999999740936]]`;
    - `ends [0.014453632126816274, 29.97483553660274]`;
    - `wraps true`, cut at `−5 840 710` (JA1-D-01).
  - Mo `[[2.74166435, 10.214903911]]`.
  - Ra `[[25.590283622, 25.616779638]]`.

**JA2-D-02 (derived; the reference chart, `uncertaintySec = 300`).** Each participant has one interval and
`wraps false`:

| Graha | Interval |
|---|---|
| Su | [5.637540147, 5.644232994] |
| Mo | [18.839602844, 18.922212362] |
| Ma | [6.406433217, 6.410851124] |
| Me | [8.415283378, 8.428833717] |
| Ju | [6.03032529, 6.030397647] (retrograde) |
| Ve | [5.556026432, 5.564625624] |
| Sa | [20.859745891, 20.859786208] |
| Ra | [19.578527897, 19.578895897] |

**JA2-D-03 (derived; a Mercury station inside ±U: §1's bracket, bit for bit).**
- Cross-check case R0163: `t₀ = 2465649.8735357085`, lat 56.52435802991505, lon −0.7709408978145973, alt 0, UTC
  offset 0; ΔT set to 0.000837406315828946 d (the case's pinned value); the defaults. Computed on the seam with t₀.
- `uncertaintySec = 21600`. The samples of `[−21 600 000, 21 600 000]` put Mercury's speed `≤ 0` at −600 000 and
  `> 0` at 0, and §1's integer bisection between them gives `k_s = −495 215`:
  - `adv(−495 215) = 12.656950242858287` (speed −7.5e-9°/d);
  - `adv(−495 214) = 12.656950242856553` (speed +1.4e-8°/d).
- Mercury (in Cn all window, `wraps false`): `intervals [[12.656950242856553, 12.660781734588]]`, the lower end the
  bracket's `adv(k_s + 1)` exactly; `ends [12.660426997389948, 12.660781734588]`.
- For comparison only: a dense 1-ms scan over `k_s ± 30 s` reaches 12.65695024244448, 4.1e-10° lower, on another
  tooth of SE's sawtooth (§3.3).

**JA2-D-04 (derived; a true-node station under topocentric positions: Rāhu's geocentric speed, §1 Speeds).**
- Chennai (13.0878, 80.2785, elevation 6 m), `t₀ = 2451606.32` (2000-03-02 19:40:47.694 UTC), `core.nodes.type =
  'true'`, topocentric, the other defaults; pyswisseph's ΔT equals the app's here (0.0007393339365166457 d).
  Computed on the seam with t₀.
- `uncertaintySec = 21600`. On the samples of `[−21 600 000, 21 600 000]`, Rāhu's geocentric speed is `> 0` at
  −600 000 and `≤ 0` at 0, and §1's integer bisection between them gives `k_s = −39 267`:
  - `adv(−39 267) = 20.61063410561779` (geocentric speed +2.6e-10°/d);
  - `adv(−39 266) = 20.610634105617734` (−3.6e-10°/d).
- Rāhu (in one sign all window, `wraps false`): `intervals [[20.610634105617734, 20.611462224560725]]`, the lower end
  the bracket's `adv(k_s + 1)` exactly; `ends [20.61141012285752, 20.611462224560725]`; `adv(0) =
  20.610634108270105`.
- A 1-s scan of the window reaches its minimum, 20.610634105617805, at −39 000, and its maximum at +U: the interval
  matches it at 1e-9.
- The rule this vector tests: with Rāhu's `FLG_TOPOCTR` speed, the samples bracket a sign change at
  `(−8 576 597, −8 576 596)`, 2.4 h before the turn, where the advancement is 20.61075803451915, 0.446″ above the
  scan's minimum. With k = 0 a critical instant (§3.2, Q24), the lower end would then be `adv(0) =
  20.610634108270105`, 2.65e-9° (9.5e-6″) above the scan's minimum, still beyond 1e-9.

**JA2-D-05 (derived; k = 0 near a station, on another tooth: §3.2's critical instant).**
- R0163's place and pinned ΔT (JA2-D-03), with `t₁ = 2465649.867802734`, the double `jd(−495 329)` on R0163's grid
  (2038-08-14 08:49:38.156 UTC), as the chart's instant; the defaults. Computed on the seam with t₁.
- The chart's Mercury advancement is `adv(0) = 12.65695024244448` (speed −1.5e-7°/d), the dense minimum of JA2-D-03.
  The station bracket on t₁'s grid is `(114, 115)` for every U below but 10 s, where it is `(110, 111)` (the speed's
  sign flickers there, §3.3).
- Mercury's interval for each U (`wraps false`; the lower end `adv(0)` exactly):

  | U (s) | Interval | Without k = 0, the lower end would be |
  |---|---|---|
  | 1 | [12.65695024244448, 12.656950242930094] | 12.656950242580976 |
  | 10 | [12.65695024244448, 12.65695024376042] | 12.656950242863246 |
  | 60 | [12.65695024244448, 12.656950271057283] | 12.656950242856553 |
  | 600 | [12.65695024244448, 12.656953060773347] | 12.656950242856553 |
  | 3600 | [12.65695024244448, 12.657051721941073] | 12.656950242856553 |

  Without k = 0 the chart's own advancement would lie 1.4e-10° to 4.2e-10° below every interval.

**JA2-D-06 (derived; a true-node reversal 11.7 s before the window's end: §2.3's bounded exception).**
- `t₀ = 2451562.218` (2000-01-18 17:13:54.859 UTC), `core.nodes.type = 'true'`, geocentric, the other defaults;
  pyswisseph's ΔT equals the app's here (0.0007389246822813975 d). Computed on the seam with t₀.
- `uncertaintySec = 620`: the samples are −620 000, −20 000, 580 000 and 620 000, and Rāhu's speed is negative at
  each (about −0.011°/d). At every ms of `[590 000, 620 000]` it is positive only from 599 666 to 616 945 (its sign
  changes at 599 666 and 616 946), inside the step (580 000, 620 000), so §1 finds no bracket.
- At 608 306 Rāhu's advancement drops by 2.0582190600748618e-05°: SE's true node jumps against its motion.
- Rāhu: `intervals [[20.15487364855251, 20.15501163636391]]`, the window's ends; `wraps false`. The grid's maximum
  is 20.155030750672594 at 608 305, 1.91e-5° above `hi`: the accepted exception of §2.3 and §3.4.

### 9.3 JA3

**JA3-P-01 (text; JM T-CK CK-01, [PUB-PVR §8.5, answer to Ex. 11]).**
- Input: SU 9Sg36, MO 15Le29, MA 13Ar40, ME 21Sc00, JU 2Aq06, VE 17Sg42, SA 9Sc41, RA 14Ge30 (adv 15°30′).
- The three schemes:

  | Scheme | Assignments |
  |---|---|
  | `eight` | ME AK, VE AmK, RA BK, MO MK, MA PiK, SA PK, SU GK, JU DK **[P]** |
  | `sevenNoPitri` | ME AK, VE AmK, MO BK, MA MK, SA PK, SU GK, JU DK (CK-02) |
  | `sevenMatruPutraSame` | ME AK, VE AmK, MO BK, MA MK/PK, SA PiK, SU GK, JU DK |

- With the configured scheme `sevenNoPitri`, `alternates = [eight (PVR's published answer), sevenMatruPutraSame]`.

**JA3-P-02 (text; CK-03, [PUB-PVR Table 14], advancements only).**
- Input: RA 28°17′, ME 25°18′, MO 20°28′, VE 17°21′, MA 13°51′, SU 12°47′, JU 5°40′, SA 2°28′.
- `eight` is PVR's published answer **[P]**: RA AK, ME AmK, MO BK, VE MK, MA PiK, SU PK, JU GK, SA DK.
- The seven-graha schemes drop Rāhu:
  - `sevenNoPitri`: ME AK, MO AmK, VE BK, MA MK, SU PK, JU GK, SA DK;
  - `sevenMatruPutraSame`: ME AK, MO AmK, VE BK, MA MK/PK, SU PiK, JU GK, SA DK.
- Configured `sevenMatruPutraSame` gives `[eight, sevenNoPitri]`.

**JA3-D-01 (derived from the rule; JM KK-06's constructed tie).**
- Input: SU 25.5, MO 200, MA 10, ME 52, JU 130.25, VE 115.5, SA 245, RA 345.
- `eight`, as nine entries:

  | Karaka | Graha | Advancement |
  |---|---|---|
  | AK | SU | 25.5 |
  | AK | VE | 25.5 |
  | AmK | null | null |
  | BK | ME | 22 |
  | MK | MO | 20 |
  | PiK | RA | 15 |
  | PK | JU | 10.25 |
  | GK | MA | 10 |
  | DK | SA | 5 |

- `sevenNoPitri`: SU and VE share AK; AmK is vacant; ME BK, MO MK, JU PK, MA GK, SA DK.
- `sevenMatruPutraSame`: SU and VE share AK; AmK is vacant; ME BK, MO MK/PK, JU PiK, MA GK, SA DK.
- The advancements are exact in binary, so the tie holds under `full`. Configured `eight` gives the two seven-graha
  alternates, and the alternates add no `KARAKA_TIE`: the chart keeps KK-06's single warning.

**JA3-D-02 (derived from the rule; JM CK-04's input, two ties and Rāhu at 0°).**
- Input: SU 10.5, MO 40.5, MA 75.0, ME 100.0, JU 130.25, VE 200.1, SA 250.0, RA 330.0.
- `eight` is CK-04's [SCRIPT] answer: RA AK (adv 30), VE AmK, MA BK, SU and MO share MK, PiK vacant, JU PK, ME and SA
  share GK, DK vacant.
- `sevenNoPitri`: VE AK, MA AmK, SU and MO share BK, MK vacant, JU PK, ME and SA share GK, DK vacant.
- `sevenMatruPutraSame`: VE AK, MA AmK, SU and MO share BK, MK/PK vacant, JU PiK, ME and SA share GK, DK vacant.

### 9.4 JA4 (derived; Chennai with an unknown time, `eight`, `full` unless stated)

Stretches are written `planet [start_ms, end_ms) lo–hi`, with ms on the τ grid. D9 signs are indexed 0 = Ar.

**JA4-D-01: 1980-03-15.**
- `U0 = 2444313.270838745`, `U1 = 2444314.2708387175`, `n = 86 399 998`; no station.
- Changes:

  | k | IST | Change |
  |---|---|---|
  | 18 459 290 | 05:07:39.291 | Saturn's wrap: every rank shifts, and AK goes from Ra to Sa |
  | 18 614 169 | 05:10:14.170 | PK Ma to Mo, GK Mo to Ma |
  | 40 422 954 | 11:13:42.955 | PiK Ju to Mo, PK Mo to Ju |
  | 71 329 111 | 19:48:49.113 | MK Me to Mo, PiK Mo to Me |
  | 81 080 120 | 22:31:20.122 | BK Ve to Mo, MK Mo to Ve |

- Stretches:

  | Rank | Stretches |
  |---|---|
  | AK | Ra [0, 18459290) 25.588627622–25.599949326; Sa [18459290, 86399998) 29.937704328–`29.99999999911367` |
  | AmK | Ve [0, 18459290) 15.3207409–15.555719553; Ra [18459290, 86399998) 25.599949327–25.641619652 |
  | BK | Me [0, 18459290) 14.920148268–15.024917788; Ve [18459290, 81080120) 15.555719566–16.351533013; Mo [81080120, 86399998) 16.351533106–17.282843087 |
  | MK | Ju [0, 18459290) 9.292411703–9.316932419; Me [18459290, 71329111) 14.646638788–14.920148263; Mo [71329111, 81080120) 14.646638848–16.351532937; Ve [81080120, 86399998) 16.351533025–16.419045368 |
  | PiK | Ma [0, 18459290) 5.486313836–5.54708337; Ju [18459290, 40422954) 9.263337579–9.292411702; Mo [40422954, 71329111) 9.263337656–14.646638673; Me [71329111, 86399998) 14.575923992–14.646638783 |
  | PK | Mo [0, 18459290) 2.277189094–5.459047727; Ma [18459290, 18614169) 5.485806112–5.486313833; Mo [18614169, 40422954) 5.485806135–9.263337481; Ju [40422954, 86399998) 9.202839547–9.263337578 |
  | GK | Su [0, 18459290) 0.755029023–0.967973536; Mo [18459290, 18614169) 5.459047901–5.485805961; Ma [18614169, 86399998) 5.267065764–5.485806109 |
  | DK | Sa [0, 18459290) `3.61524143954739e-11`–0.016930026; Su [18459290, 86399998) 0.967973547–1.751529425 |

- `karakamsha`: Ra 1 (Ta) [0, 18459290); Sa 8 (Sg) [18459290, 86399998). This matches UT-7.2's own vector for the day.
- UT-7.2 therefore lists `karakas.<role>` for every role and `karakas.karakamsha`.
- **Under `arcsecond`.** The changes are 18 459 290 and the following ties, each lasting about 1.6 s. During each
  tie, the tied rank has one stretch per tied graha, and the next rank has one vacant stretch:

  | Tie | Start (IST) | End (IST) | Rank vacant during the tie |
  |---|---|---|---|
  | Mo = Ma at PK | 18 612 719 (05:10:12.720) | 18 614 327 (05:10:14.328) | GK |
  | Mo = Ju at PiK | 40 422 930 (11:13:42.931) | 40 424 529 (11:13:44.530) | PK |
  | Mo = Me at MK | 71 327 681 (19:48:47.683) | 71 329 271 (19:48:49.273) | PiK |
  | Mo = Ve at BK | 81 079 296 (22:31:19.298) | 81 080 884 (22:31:20.886) | MK |

  For example, PK over [18612719, 18614327) is Mo 5.485555614–5.485833259 and Ma 5.485805594–5.485810862, and GK is
  `null` over the same interval.

**JA4-D-02: 1980-03-16 (PORT §5.3 JA4's golden day).**
- `U0 = 2444314.2708387175`, `U1 = 2444315.27083869`, `n = 86 399 998`; no station.
- Changes:

  | k | IST | Change |
  |---|---|---|
  | 47 739 730 | 13:15:39.731 | AmK Ra to Mo, BK Mo to Ra |
  | 71 564 096 | 19:52:44.098 | AK Sa to Mo, AmK Mo to Sa; the kārakāṃśa goes from Sa Sg to Mo Ge |
  | 72 288 615 | 20:04:48.617 | the Moon's wrap: every rank shifts, and the kārakāṃśa returns to Sa Sg |

  The last row is **[P]** AM-MOON's 20:05, within ±60 s.
- Stretches:

  | Rank | Stretches |
  |---|---|
  | AK | Sa [0, 71564096) 29.872133536–29.937704328; Mo [71564096, 72288615) 29.87213357–`29.99999997409418`; Sa [72288615, 86399998) 29.858548576–29.87147003 |
  | AmK | Ra [0, 47739730) 25.641619652–25.670900037; Mo [47739730, 71564096) 25.670900042–29.872133392; Sa [71564096, 72288615) 29.871470031–29.872133535; Ra [72288615, 86399998) 25.685956696–25.694611682 |
  | BK | Mo [0, 47739730) 17.2828432–25.670899865; Ra [47739730, 72288615) 25.670900037–25.685956695; Ve [72288615, 86399998) 17.334931207–17.513391021 |
  | MK | Ve [0, 72288615) 16.419045376–17.334931195; Me [72288615, 86399998) 14.232860696–14.281638177 |
  | PiK | Me [0, 72288615) 14.281638181–14.575923989; Ju [72288615, 86399998) 9.090519733–9.108739982 |
  | PK | Ju [0, 72288615) 9.108739983–9.202839547; Ma [72288615, 86399998) 4.99850511–5.041570508 |
  | GK | Ma [0, 72288615) 5.041570511–5.267065762; Su [72288615, 86399998) 2.584871594–2.747503117 |
  | DK | Su [0, 72288615) 1.751529433–2.584871583; Mo [72288615, 86399998) `1.4451143215410411e-07`–2.491303177 |

- `karakamsha`: Sa 8 [0, 71564096); Mo 2 (Ge) [71564096, 72288615); Sa 8 [72288615, 86399998).
- Every rank changes hands, so no rank has one holder all day, and UT-7.2 lists every `karakas.<role>`.

**JA4-D-03: 1987-08-23 (the reference chart's place and date, with an unknown time).**
- `U0 = 2447030.2708280645`, `U1 = 2447031.2708280482`, `n = 86 399 999`; no station (Jupiter is retrograde all
  day).
- Changes:

  | k | IST | Change |
  |---|---|---|
  | 22 610 153 | 06:16:50.153 | AmK Ra to Mo, BK Mo to Ra |
  | 31 893 835 | 08:51:33.836 | AK Sa to Mo, AmK Mo to Sa; the kārakāṃśa goes from Sa Cp to Mo Cp |
  | 42 877 365 | 11:54:37.366 | GK Su to Ve, DK Ve to Su |
  | 49 827 173 | 13:50:27.174 | the kārakāṃśa only: Mo Cp to Mo Aq (Cn 23°20′) |
  | 50 024 811 | 13:53:44.812 | PK Ju to Ve, GK Ve to Ju |
  | 52 035 509 | 14:27:15.510 | GK Ju to Su, DK Su to Ju |
  | 73 969 161 | 20:32:49.162 | the kārakāṃśa only: Mo Aq to Mo Pi (Cn 26°40′) |

- **MK and PiK hold all day:** Me [0, 86399999) 8.025991612–9.97139978 and Ma [0, 86399999) 6.279640307–6.915833265.
  So `karakas.MK` and `karakas.PiK` are not listed, and every other role and `karakas.karakamsha` is.
- Stretches:

  | Rank | Stretches |
  |---|---|
  | AK | Sa [0, 31893835) 20.858622341–20.860754462; Mo [31893835, 86399999) 20.860754591–28.385320542 |
  | AmK | Ra [0, 22610153) 19.567966292–19.581833858; Mo [22610153, 31893835) 19.581833867–20.860754453; Sa [31893835, 86399999) 20.860754462–20.864913014 |
  | BK | Mo [0, 22610153) 16.469846895–19.581833728; Ra [22610153, 86399999) 19.581833859–19.620958315 |
  | PK | Ju [0, 50024811) 6.026204476–6.032405458; Ve [50024811, 86399999) 6.026204482–6.547601971 |
  | GK | Su [0, 42877365) 5.445464047–5.923759597; Ve [42877365, 50024811) 5.923759608–6.026204469; Ju [50024811, 52035509) 6.025931759–6.026204476; Su [52035509, 86399999) 6.02593176–6.409358347 |
  | DK | Ve [0, 42877365) 5.309235409–5.923759594; Su [42877365, 52035509) 5.923759608–6.025931749; Ju [52035509, 86399999) 6.020990406–6.025931759 |

- `karakamsha`: Sa 9 (Cp) [0, 31893835); Mo 9 (Cp) [31893835, 49827173); Mo 10 (Aq) [49827173, 73969161); Mo 11 (Pi)
  [73969161, 86399999).
- The day's first change is JA1-D-03's event. The two grids differ by a fraction of a ms, so the labels read
  06:16:50.153 (the τ grid) and 06:16:50.154 (t₀'s grid).

**JA4-D-04 (derived; R0163's Mercury station on the τ grid: §1's bracket, bit for bit).**
- Cross-check case R0163 as JA2-D-03, with the dump's window (§8, UT-12; UTC offset 0): `U0 = 2465649.5`,
  `U1 = 2465650.5`, `n = 86 400 000`.
- The samples of `[0, n − 1]` put Mercury's speed `≤ 0` at 31 200 000 and `> 0` at 31 800 000, and §1's integer
  bisection gives `k_s = 31 778 265` (§3.3's bracket):
  - `adv(31 778 265) = 12.65695024286697` (speed −3.0e-10°/d);
  - `adv(31 778 266) = 12.656950242865264` (speed +7.3e-9°/d).
- Mercury is in Cn all day. The `lo` of the stretch of Mercury's that contains `k_s` is `12.656950242865264`, the
  bracket's `adv(k_s + 1)`, exactly.
- For comparison only: a dense 1-ms scan over `k_s ± 30 s` reaches 12.65695024244485, 4.2e-10° lower. The bracket on
  t₀'s grid (JA2-D-03) lies on another tooth, about 5 ms later in time, and its value differs by 8.7e-12°.

**JA4-D-05 (derived; JA2-D-04's true-node station on the τ grid of an unknown-time day).**
- Chennai (elevation 6 m), 2000-03-03 with an unknown time, `zone`; `eight`, `full`, `core.nodes.type = 'true'`,
  topocentric. `U0 = 2451606.27083687`, `U1 = 2451607.2708368613`, `n = 86 400 000`.
- Rāhu's slot is 2 (BK) over `[0, 82 691 171)` and 3 (MK) over `[82 691 171, 86 400 000)` (a 1-s scan of his slot,
  each change bisected to the ms).
- On the samples of `[0, n − 1]`, Rāhu's geocentric speed is `> 0` at 4 200 000 and `≤ 0` at 4 800 000, and §1's
  integer bisection gives `k_s = 4 208 427`:
  - `adv(4 208 427) = 20.610634105617734` (geocentric speed +8.1e-10°/d);
  - `adv(4 208 428) = 20.610634105617635` (−3.3e-11°/d).
- Rāhu's stretches: BK `[0, 82691171) 20.610634105617635–20.622225946210634`, the lower end the bracket's
  `adv(k_s + 1)` exactly; MK `[82691171, 86400000) 20.622225946518853–20.623392400389307`.
- A 1-s scan of the BK stretch reaches 20.61063410561802 and 20.622225946210634: the range matches it at 1e-9. With
  Rāhu's `FLG_TOPOCTR` speed the lower end would be 20.610664398414087, 0.109″ above the scan's minimum.

---

## 10. Tests

1. **`test/jaimini/karakaStability.test.ts`** (JA1, JA2):
   - **The vectors.**
     - JA1-D-01, D-02 (on the seam with t₀), P-01 and D-03, field by field under both tie precisions. The
       published wrap of P-01 within ±60 s of 20:05:00 IST, and the derived ms exactly.
     - The page's 14 rows (§9.1): on the grid of each printed minute, the first ms in the new sign is the table's,
       the Moon's speed matches at 5e-4°/d, the δ range is [11.434, 21.753) s, and rounding matches 11 rows.
     - JA1-D-04, D-05 and D-06 on the seam with t₀: the events in the stated range, field by field, and M recomputed
       at every ms of the range changes exactly there. JA1-D-05: the app's own ΔT differs from the pinned one by
       17 ms, and moves the events to §9.1's other ms. JA1-D-06: a 0.5-s and a 1-s scan find only the last two;
       Venus's six key steps and the Moon's twelve, to the ms.
     - The page's rounding fit: δ′ from −18.566 s to −8.247 s (§9.1).
     - The page's model (§9.1 JA1-P-01): for each of the 14 Moon rows and AM-SAT's 4 Saturn rows, the model's first
       ms in the new sign exactly, inside `[0, 60 000)`, and rounding right in 8 and 1 of them. For the Saturn rows,
       SWE's first ms in the sign exactly, and `λ_SWE` − the boundary at the minute's two ends and −Δψ at 5e-4″, with
       −Δψ between the two ends.
     - JA2-P-01, D-01 and D-02 at 1e-9. JA2-D-03: `k_s` and the interval's lower end exactly (`toBe`).
     - JA2-D-04: `k_s` and the lower end exactly, the interval against the 1-s scan at 1e-9, and the
       `FLG_TOPOCTR` bracket 2.4 h early. JA2-D-05: for each U, the lower end is `adv(0)` and the chart's own
       advancement, exactly. JA2-D-06: no Rāhu bracket, the drop at 608 306, and `hi` 1.91e-5° below the grid's
       maximum.
     - The Moon's topocentric rate at §2.4's two 2016 instants lies inside 5.4–21.8°/d and outside 6.4–21.1°/d.
   - **The search (§2.3).** `karakaSearch` on a constructed sky (stated longitudes and speeds per grid instant):
     - a participant whose sign changes three times within 4 ms gives the same wraps alone, beside a participant with
       a station in the same sample step, and beside a pair with an equal-rate bracket there; those wraps are H over
       its own bracket points, computed in the test;
     - the arcsecond band and key steps of a pair whose slower key steps during the tie give §2.3's four candidates.
   - **PORT §5.3 JA1's dual computation.** At every event, BT6 trial charts at `trialOffsetMs = atMs − 1` and
     `atMs` give `karakas.assignments` whose slots are `fromRank` and `toRank`, and whose order is `before` and
     `after`. A trial chart's `jdUt` is `jd(k)` exactly (IC §10).
     - `M(jd(0))` is the chart's assignments.
     - `kind`, `grahas`, `moves` and the tie lists are rebuilt from the two charts.
   - **Rāhu's speed (§1 Speeds).** Under topocentric positions, Rāhu's longitude equals the geocentric call's bit
     for bit under both node types (200 random instants and observers each). At the bench instant (Chennai, the true
     node) the geocentric call's speed is the numeric rate of that longitude, and the `FLG_TOPOCTR` call's is not.
     JA2-D-04 and JA4-D-05 show that the engine's brackets use the geocentric speed.
   - **Completeness.** On the reference chart, the bench chart, JA1-D-04, D-05, D-06 and 50 seeded charts (|lat| ≤
     66°, both node types, topocentric on 10), at W ∈ {600, 3600, 7200} s:
     - M is constant between consecutive events at 1-s samples;
     - M is constant at each pair's equal-rate instant ± 1 ms and at each station ± 1 ms;
     - M is constant at each key step of each pair inside the 2″ band ± 1 ms, found between the 1-s samples, so a tie
       shorter than 1 s is seen (JA1-D-04's 292 ms, D-05's 22-ms gap).
   - **PORT §5.3 JA2's ends.** `ends` equal recomputations at ±U (trial charts at `trialOffsetMs = −1000·uncertaintySec`
     and `+1000·uncertaintySec`).
     - Each interval set equals the min and max of recomputations at 1-s steps, at every cut ± 1 ms, at k = 0 and at
       every station bracket, merged by §3.2's rule. The test finds each station bracket by §1's integer bisection
       on §1's samples (Rāhu's on his geocentric speed), and leaves out the 1-s steps within ±60 s of it (SE's
       sawtooth there can exceed the bracket's value by up to about 1.2e-9°, §3.3; under topocentric positions a
       bracketed diurnal turn can lie seconds from the longitude's turn, which then lies about 1e-9–1.5e-9° beyond
       the bracket's value, §2.3). An extreme at a bracket instant or at k = 0 is compared exactly; the others at
       1e-9.
     - The same on charts near true-node stations under topocentric positions: JA2-D-04's three instants (a station
       inside ±6 h of each) and 6 seeded charts, each within ±U/2 of a true-node station found from seeded dates.
     - At U = 0, the record is `[[a, a]]`.
     - Under `sevenNoPitri` and `sevenMatruPutraSame`, there is no Ra entry.
   - **Refusals and cancellation:**
     - unknown time: both requests refused, with §6's messages;
     - the bounds: `windowSec` 0, 7201 and 1.5; `uncertaintySec` −1, 21601 and 0.5;
     - a cancelled signal aborts with §6's message;
     - the signal's read points (§2.1 item 4, §3.1 item 4): over ±1 s of the reference chart, which holds no
       candidate, JA1 reads it 8 + 28 times (each participant and each pair of the search), and JA2 8 times;
     - computed at Tromsø (polar).
2. **`test/jaimini/karakaAlternates.test.ts`** (JA3):
   - JA3-P-01, P-02, D-01 and D-02 for each configured scheme.
   - PORT §5.3 JA3: on 50 seeded charts under both tie precisions and both node types, each alternate equals
     `computeChart` with the scheme replaced, entry for entry.
   - Each alternate holds KK-06's tie of JA3-D-01, and `karakaAlternates` returns `{ scheme, assignments }` only.
   - Through `computeChart` (chart.ts sets the field, §4.2): under each configured scheme, present and equal to
     `karakaAlternates` of the chart's longitudes for a known time (the reference chart) and for an iṣṭakāla on its
     date; absent for `timeKnown: false`. `chart.warnings` the same with and without the field: on JA1-P-01's input
     under `arcsecond` with `trialOffsetMs: −436 000`, inside §9.1's Mo = Sa tie `[−436 973, −435 399)`, the chart
     holds exactly one `KARAKA_TIE`, equal to the warnings `computeKarakas` gives on the chart's longitudes, while each
     alternate holds the tie (Mo and Sa share AK). `karakaAlternates` takes no warning list, so the warning claim is
     testable only through a chart; JA3-D-01 has no chart input, so the test uses JA1-P-01's.
3. **`test/jaimini/karakaDay.test.ts`** (JA4):
   - **The vectors.** JA4-D-01 (both precisions), D-02 and D-03, field by field, with the ms exact and the
     advancements at 1e-9. JA4-D-04: `k_s` and Mercury's stretch's `lo` exactly (`toBe`). JA4-D-05: `k_s`, Rāhu's
     stretches, the BK stretch's `lo` exactly and its range against the 1-s scan at 1e-9, and the dual computation.
   - **PORT §5.3 JA4's dual computation.** Over `unknownTime.window` of the unknown-time chart:
     - `window` equals it;
     - the holders and change instants match a recomputation either side of each change (± 1 ms);
     - each advancement range equals the extremes of a recomputation at 30-s steps, at every change ± 1 ms and at
       every station bracket, found and compared as in item 1's JA2 recomputation;
     - each rank's distinct intervals tile `[U0, U1)`;
     - every kārakāṃśa run's `d9Sign` equals `vargaSign(λ, 'D9')` at its start and end − 1 ms (null on an AK tie).
   - **Consistency with the UT keys** (§5.2). Under `full`:
     - "one holder all day ⟺ `karakas.<role>` not listed" and "one kārakāṃśa run ⟺ `karakas.karakamsha` not
       listed", on JA4-D-01, D-02 (every role listed: PORT's golden) and D-03 (MK and PiK not listed);
     - the same on 50 seeded days, with exceptions (i)–(iii) detected and required to be zero.

     Under `arcsecond`: "more than one interval ⟹ listed".
   - **Refusals:**
     - a known time;
     - `timeKnown: true` with `timeMode: 'ishtakala'`;
     - `timeKnown: false` with `timeMode: 'ishtakala'` (the IK-7 step 6 message);
     - a skipped date (Pacific/Apia 2011-12-30, UT-3 E15-V12).
   - **Edge days:**
     - America/New_York 2024-03-10 (23 h) and 2024-11-03 (25 h);
     - Tromsø on a polar-night date;
     - a cancelled signal.
4. **Oracle:** `oracle/tests/test_karaka_stability.py`.
   - Every §9 vector, through `order_stability`, `advancement_range`, `karaka_day` and `jaimini.karaka_alternates`;
     the bracket values of JA2-D-03, JA2-D-04, JA4-D-04 and JA4-D-05, and JA2-D-05's lower ends, with `==`.
   - JA1-P-01's page model (the 14 Moon and 4 Saturn rows) and JA1-D-06's key steps, as item 1 states them.
   - §8's section keys (`SECTION_KEYS`).
   - The variant file's leaves equal `VARIANTS["karaka-stability-ext"]`, and an undeclared leaf nulls the section.
5. **The dump section** (`test/jaimini/karakaStability.dump.test.ts`, IC §13: each IR's own tests assert that its key
   is present). On built-in cases (the defaults, `arcsecond`, `sevenNoPitri`, the true node with topocentric
   positions, a BT6 trial offset, and case R0163 with its pinned ΔT and Mercury's station), through `dumpCases`:
   - the key is present and not null in every case, with §8's keys in order at every level;
   - `alternates` equals `karakaAlternates` of the case chart's `bodies`;
   - `order_stability` equals `orderStabilityAt(t₀, W = 7200 s)`, `advancement_range` equals
     `advancementRangeAt(t₀, U = 21 600 s)`, and `karaka_day` equals `karakaDayOver` over the case window (§8).
6. **The cross-check:** 500 cases with 0 mismatches for `karaka-stability-ext`, and the variant sweep of §8.
7. **On landing** (ruling 16): `test/integration/dump.test.ts`'s row `'karaka-stability-ext': ['alternates',
   'order_stability', 'advancement_range', 'karaka_day']`.
8. **Cost** (§12): the three bench lines.

---

## 11. Decisions

| Q | Question | Sources | Label | Decision |
|---|---|---|---|---|
| Q1 | Continuous instants or the 1-ms grid? | AC §1.4.3; IC §10 (BT6 `trialOffsetMs` in ms); PORT §5.3 ("± epsMs") | [IMPL] | The grid, normatively. Every event and change is an integer ms whose two sides a BT6 trial chart recomputes exactly, and both implementations return the same integers from the same SE values. `epsMs = 1`. |
| Q2 | What is a "rank"? | IC §5 (`fromRank`, `toRank`); JM §6.1 (the slot) | [IMPL] | The 0-based slot, `#{Q : key_Q > key_P}`: the index into `karakaNames(scheme)`. Tied grahas share it. **Other reading:** the 1-based position in `order`. Rejected, because it gives tied grahas different ranks and loses the vacancy. |
| Q3 | Is an event a change of the order or of the kāraka map? | IC §5 (`tiesStarted`, `tiesEnded`); JM §6.1 (ties change the assignments) | [IMPL] | Of the map. A tie start or end changes the assignments and the `KARAKA_TIE` warning, though not always the CANON-tied order list. **Other reading:** order changes only. Rejected, because it would hide the ties the engine flags. |
| Q4 | `kind` | IC §5 (`'cross' \| 'wrap'`); T1-07 | [IMPL] | `'wrap'` iff a participant changes D1 sign at the event (its advancement jumps by about 30). Otherwise `'cross'`, ties included. |
| Q5 | `grahas` | IC §5 | [IMPL] | The sign-changing participants, plus the pairs whose relation changed without a sign change, in CANON order. A wrap names one graha, not the seven it passes. |
| Q6 | JA1's window bound | SCOPE "Instrument rulings" (R8 stands as recorded); PORT §6.3 S11 and §9 R8 ("birth ± 6 h"); IC §6 (`windowSec` 1…7200, `LADDER_WINDOW_SEC_MAX` at `src/shared/types/ipc.ts:35`, shared with BT1 and read for JA1 at `src/main/validate/engine.ts:508`; `wallAt` ±7 200 000 ms); the frozen prototype `gen_07-karaka-ladder.py` (`wMs` 21 600 000) | **open, referred** | **The conflict.** R8 is a ratified owner ruling: S11's time line spans the birth ± 6 h, with JA1's swap diamonds on it. IC's contract stops JA1 at ±2 h, so S11 cannot draw R8's line beyond ±2 h. IR-JA cannot decide against the ruling, and cannot change IC's validator. **What IR-JA holds:** the rule of §2.2 has no bound of its own, and its list stays short over ±6 h (§2.2 "No cap"). The engine and the dump follow IC's 7200 until IC moves it. **Referred** to IC and S11 (§13 item 3): JA1 takes its own bound of 21 600 s, with `wallAt`'s range widened to ±21 600 000 ms for S11's labels. When IC changes the validator, IR-JA changes in one landing, on both sides: §2.1 item 2's bound and message, `MAX_WINDOW_SEC` (which the engine sets from IC's constant and the dump unit reads for `window_sec`, §8) and the tests. |
| Q7 | A cap on JA1's events | IC §5 (no null in the type) | [IMPL] | None. The list is bounded by the Moon's single pass per participant within ±2 h (§2.2). |
| Q8 | JA2's participants | IC §5 (`Partial<Record<PlanetId, …>>`); JM §6.1 | [IMPL] | The configured scheme's participants. Never Ketu, and Rāhu only under `eight`. |
| Q9 | JA2 across a wrap | IC §5 (`wraps`, `intervals[]`) | [IMPL] | One interval per D1 piece, merged. `wraps` means more than one piece. A single `[min, max]` across a wrap would span almost all of 0…30. |
| Q10 | The requests under an unknown time | UT-3, UT-7.2; SCOPE R-K (no noon values); IC §6 (`karakaDay` needs an unknown time) | [IMPL] | JA1 and JA2 refuse (no t₀). JA3 is absent, because no key marks an alternate's roles as varying (§4.2). JA4 exists only then. |
| Q11 | JA3's order and content | IC §5 | [IMPL] | Enum order without the configured scheme, the same longitudes and tie precision, no warnings and no kārakāṃśa. |
| Q12 | JA4's kārakāṃśa on an AK tie | IC §5 (the `KarakaDay.karakamsha` comment: `d9Sign: number \| null }[] // one entry per AK-group member; d9Sign null on an AK tie`); JM §6.2 (`candidates`, `ambiguous`) | [VERIFIED IC] | One entry per tied graha, each with `d9Sign: null`. The run continues while the AK group holds. |
| Q13 | JA4's stretches on a tie | IC §5 (`planet: PlanetId \| null`; "each rank's stretches tile the window") | [IMPL] | One stretch per tied holder over the same interval, and the vacant rank as one `null` stretch. "Tile" is read over the distinct intervals. |
| Q14 | JA4's window and cost | IC §5 ("= unknownTime.window"); UT-3 | [VERIFIED IC] | `unknownDay`'s `[U0, U1)`, with computeChart's pre-position refusals. The full unknown-time chart (about 127 ms) is not computed. |
| Q15 | `epsMs` | IC §5; PORT §5.3 | [IMPL] | 1: each event is bracketed by k − 1 and k. |
| Q16 | The golden JD 2416075.28631: "the tie" | PORT §6.3 S11 ("shows the tie exactly as flagged"); T1-07 ("the tie or near-tie exactly as the engine flags it") | **DISPUTED** | **Decision:** a near-tie. At the instant the Moon trails Rāhu by 66″, and no `KARAKA_TIE` is flagged under either precision. JA1 shows the AK change at +115 841 ms (`full`) and a 1.7-s AK tie at [+115 572, +117 304) (`arcsecond`) (§9.1 JA1-D-02). **Reason:** T1-07's wording allows it, and the derivation shows it. **Other reading:** an exact tie at the instant, which the positions contradict. S11's test asserts no tie mark at t₀ and the event at +115 841 ms (§13 item 6). |
| Q17 | Slow-graha ingress times from almanacs as vectors | AM-SAT's four Saturn sign changes, 1979-11-04 to 1982-10-06 (15 Mar 1980 04:23 against SWE's 05:07:39.290 IST); AM-MOON (§9.1) | [IMPL] | **Not compared with SWE for a slow graha.** The pages' longitudes are SWE's plus the nutation in longitude Δψ (the apparent tropical longitude less the mean Lahiri ayanāṃśa), and their times are truncated to the minute: that model gives every printed minute of AM-SAT's four rows and AM-MOON's 14 (§9.1 JA1-P-01, the page's model). Δψ drifts, from −8.8″ to −18.1″ over the Saturn rows, so the pages do not fit a constant ayanāṃśa offset. A slow graha moves through Δψ in 36 to 60 min (Saturn here), the Moon (11.8–15.2°/d) in 14 to 20 s. So a slow graha's almanac ingress tests the almanac's nutation convention, not this rule. The Moon's ingress is compared with SWE's at ±60 s, and the page's model is asserted to the minute for both grahas. |
| Q18 | Rāhu at exactly 0° | JM §6.1 | inherited | `adv = 30`, the maximum. |
| Q19 | The D9 for the kārakāṃśa | JM §6.2; vargas §2; PORT I11 | inherited | `vargaSign(λ_actual, 'D9')`, never the pāda index. |
| Q20 | The advancement extreme at a station (JA2, JA4) | the arbiter's measurements of §3.3; the 500-case cross-check (R0163 and 20 other leaves differed by up to 1.7e-11) | [IMPL] | **Decision:** the extremes are those of the critical instants (§3.2, §5.2). At a station these are the two instants of the station bracket, found by §1's integer bisection of the speed's sign. **Reason:** near a station SE's longitude has a sub-millisecond sawtooth and its speed's sign flickers. So an extreme over every grid instant follows SE's structure rather than the graha's motion, and it lies up to about 1.2e-9° (Venus: 1.14e-9° measured at ten stations, §3.3) beyond the bracket's value. Two searches found brackets 10 ms apart. With the bisection fixed, both implementations return the same doubles. Under topocentric positions the bracket reads SE's `FLG_TOPOCTR` speed, which differs from the longitude's rate by up to about 6e-5°/d (§1 Speeds), so a bracketed diurnal turn can lie seconds from the longitude's turn, and the extreme misses the turn's value by about 1e-9–1.5e-9° at an ordinary diurnal turn (§2.3: L2 1.05e-9°, L3 1.53e-9°), and by up to the loop's excursion, under about 1e-6°, toward a tangency (§3.2, §3.4). The rule is unchanged: both implementations still return the same doubles. **Other reading:** the minimum and maximum over every grid instant. Rejected: it needs a dense scan of tens of thousands of positions at each station, outside §12's budgets, to resolve a structure of a few millionths of an arcsecond that belongs to the ephemeris and not to the graha. |
| Q21 | Rāhu's arcsecond key: reverse, then truncate, or truncate, then reverse? | JM §6.1 (`floor((30 − d) · 3600)`); BPHS 32.3–8, as quoted [VERIFIED] in JM §6 ("deduct his longitude … from 30"); the frozen prototype `gen_07` (`ra_alt`: "an engine request: name the convention as a variant") | **DISPUTED** | **Decision:** JM §6.1's order, reverse then truncate: `floor((30 − d) · 3600) = 108000 − ceil(d · 3600)`. **Reason:** JM owns the key, and IR-JA reads it unchanged. **Other reading:** the DMS practice of BPHS 32.3–8 reads Rāhu's position in whole seconds and then subtracts it from 30°: `108000 − floor(d · 3600)`, 1″ more whenever d has a fractional second. It moves JA1's and JA4's arcsecond events that involve Rāhu. At the golden instant's tie (§9.1 JA1-D-02) Rāhu's d is 2881.845″: the key is 105118″ (29°11′58″), and 105119″ (29°11′59″) under the other reading, which moves the Mo–Ra tie from [+115 572, +117 304) to [+117 304, +119 036) (SWE as §9.0, every ms). Referred to the JM owner to name the convention and offer the other as a variant (§13 item 8). |
| Q22 | Changes that SE's millisecond structure makes step back | §2.3 (the sawtooth and its extent: wherever `|speed|` is below J per ms, for days around each station of Venus, Mars and Mercury); the IR-JA review (2026-12-11), which found that the two implementations cut their searches at different points | [IMPL] | **Decision:** §2.3's search is normative, with its points fixed: each participant's quantities halve between its own bracket points, each pair's between the points of its own runs. Both implementations find the same changes, and a change with its reversal within a few ms that the search does not reach is not listed (§2.2). **Reason:** the alternative, every change at every ms, would need a dense scan wherever a slow graha meets a boundary, outside §12's budgets, for structure that belongs to the ephemeris. No instance was found in the review's scans. **Other reading:** collapse a change that reverts within a stated number of ms into one event; it still needs every change found first, so it does not remove the dependence on the search. |
| Q23 | Rāhu's speed under topocentric positions | §1 Speeds (SE's `FLG_TOPOCTR` node speed against the numeric rate of the longitude it returns); §9.2 JA2-D-04, §9.4 JA4-D-05; the IR-JA review (2026-12-11) | [IMPL] | **Decision:** Rāhu's speed, for the station and equal-rate brackets, is the speed of the same SE call without `FLG_TOPOCTR`, under both node types. **Reason:** SE returns the node's geocentric longitude unchanged under `FLG_TOPOCTR`, but a speed that is not its rate; a true-node station bracketed by that speed lies about 2.4 h before the longitude turns, so the extreme of JA2 and JA4 misses it by up to 0.45″, five orders of magnitude above §3.3's bound. Both implementations read the same SE values, so the cross-check cannot see it. **Other reading:** the chart's `bodies.Ra.speedLon`. Rejected while it is not the rate of `bodies.Ra.lon`; §13 item 9 asks AC to compute the node without `FLG_TOPOCTR`, after which the two readings agree. |
| Q24 | Is the chart's own instant a critical instant of JA2? | §3.2 ("Relation to the chart"); §3.3 (SE's sawtooth); §9.2 JA2-D-05; the IR-JA review (2026-12-11) | [IMPL] | **Decision:** yes: k = 0 is a critical instant of the piece that holds it. **Reason:** near a station the chart's advancement can lie on another tooth of SE's sawtooth, up to about 1.2e-9° beyond the station bracket's value, and a consumer that looks for the interval holding the chart's advancement (S11's wash) must find one. **Other reading:** keep the bracket's value and state the sawtooth exception with its 1.2e-9° bound. Rejected: it leaves the chart outside its own range. |

---

## 12. Bench budget

IC §14, host A (`scripts/bench-host.mjs` lines 689–691), p95, judged on landing. All three lines run on the bench
natal chart (Chennai 1980-03-15 06:45 IST, `zone`, the defaults):

| Line | Request | Budget |
|---|---|---|
| 22 | JA1 `karakaOrderStability`, `windowSec` 3600 | ≤ 150 ms |
| 23 | JA2 `advancementRange`, `uncertaintySec` 300 | ≤ 150 ms |
| 24 | JA4 `karakaDay`, the natal input with `timeKnown: false` | ≤ 150 ms |

The estimates use about 4 µs per `calc_ut` (AC §1.4.11):
- **JA1:**
  - the time resolution, under 1 ms;
  - 13 samples × 8 participants (104 calls), under 0.5 ms;
  - the bisections: none of the bench window's ±1 h holds an event (§9.1 JA1-D-01); each pair relation is checked
    at its sub-interval ends;
  - in total a few ms.
- **JA2:** 2 samples plus 2 ends per participant, about 1 ms.
- **JA4:**
  - `unknownDay` (a time resolution and the UT-4 anchor), a few ms;
  - 145 samples × 8 participants (1 160 calls, about 5 ms);
  - the bisections for about 5 changes, the Moon's 4 D9 parts and the other participants' few, each about 27
    halvings of 1–8 calls;
  - in total 10–50 ms.
- **JA3:** a field. Two `karakasFromAdvancement` calls on eight numbers, well under 0.01 ms. It is recorded on landing
  as the (unmeasurable) change of the chart's time.
- **S11** (PORT §6.3), recorded on landing and judged by S11:
  - JA1's time line and swap diamonds, 200 ms;
  - JA2's washes after JA1, 350 ms;
  - JA4's day ladder, 200 ms.

  The engine part of each is lines 22–24.

---

## 13. Requests (files IR-JA does not own)

1. **The alternates on the chart** (`src/engine/chart.ts`, INT; ratified as ruling 16's hub edits are). **Applied by
   INT in Port-C** (chart.ts:331; IC §18 item 17):
   - after `const karakas = computeKarakas(lons, settings, warnings)`,
     `if (input.timeKnown !== false) karakas.alternates = karakaAlternates(lons, settings)`;
   - `karakaAlternates` in the `./jaimini` import (chart.ts:69).

   IR-JA's `computeChart` tests of §10 item 2 are in `test/jaimini/karakaAlternates.test.ts` (Port-C).
2. **Type comments** (INT; IC §5 row). **Applied by INT in Port-C** (IC §18 item 17; `src/shared/types/jaimini.ts:129-132`,
   `src/shared/types/instruments.ts:251-278`, `src/shared/api.ts:306`):
   - `src/shared/types/jaimini.ts:129`: replace "(IR-JA; absent until it lands, IC §5)" with "JA3 (IR-JA §4): the
     assignments under each other scheme, in enum order, from the same longitudes and tie precision; set only for a
     known birth time".
   - `src/shared/types/instruments.ts`, the JA1 types:
     - `fromRank` / `toRank`: "0-based slot: the index into karakaNames(scheme); tied grahas share it (IR-JA §2.2)";
     - `kind`: "'wrap' iff a participant changes D1 sign at atMs";
     - `grahas`: "the sign-changers and the pairs whose relation changed, CANON order";
     - `tiesStarted` / `tiesEnded`: "CANON-ordered groups, in slot order";
     - `events`: "every change of the kāraka map in (−W, W] that IR-JA §2.3's search finds, no cap".
   - `src/shared/types/instruments.ts`, the JA4 types:
     - `KarakaDayStretch`: "one per tied holder over the same interval; null on a vacant rank";
     - `karakamsha`: "one entry per AK-group member; d9Sign null on an AK tie".
   - `src/shared/api.ts:306`: "where the chara kāraka assignment changes (ties included) within ±`windowSec`".
3. **JA1's bound against R8** (`docs/spec/redesign/IC.md` §6, `src/shared/types/ipc.ts` and
   `src/main/validate/engine.ts`; IC, with S11; §11 Q6).
   - R8, a ratified owner ruling, draws S11's time line over the birth ± 6 h with JA1's diamonds on it. IC's
     validator stops JA1 at 7 200 s: `LADDER_WINDOW_SEC_MAX` (`src/shared/types/ipc.ts:35`), shared with BT1 and read
     by `karakaOrderStabilityRequest` at `engine.ts:508`. `wallAtRequest`, which S11 needs for the diamonds' clock
     labels, also stops at ±7 200 000 ms (IC §6).
   - The request: in IC §6 and `ipc.ts`, give JA1 its own bound of 21 600 s (an exported constant in `ipc.ts` beside
     `LADDER_WINDOW_SEC_MAX`, read at `engine.ts:508`), and widen `wallAt`'s `ms` range to ±21 600 000. BT1's bound is
     unchanged.
   - IR-JA then changes, in one landing on both sides: §2.1 item 2's bound and message, `MAX_WINDOW_SEC` in
     `karakaStability.ts` (set from IC's constant; the dump's `window_sec`, §8, reads it), the oracle's
     `WINDOW_SEC_MAX` and the tests. §2.2's rule needs no change (§2.2 "No cap" covers ±6 h).
   - Until IC rules, S11 cannot meet R8 beyond ±2 h: that is S11's to report against R8, not IR-JA's to decide.
4. **IC's contracts test, with IR-JA's landing** (`test/integration/instrument-contracts.test.ts`; IC / INT).
   Applied by IC in Port-C: the file asserts `ok: true` with the engine entry's value for all eighteen channels,
   `karakaOrderStability`, `advancementRange` and `karakaDay` included (through `createHandlers`, `CHANNEL_HANDLERS`
   and the hosts), and keeps NOT_IMPLEMENTED for the browser-preview mock only. The same request as IR-BT §14 item 1.
5. **The section-key row** (ruling 16; IR-JA's own edit at landing). **Applied in Port-C:**
   `test/integration/dump.test.ts`'s row reads
   `'karaka-stability-ext': ['alternates', 'order_stability', 'advancement_range', 'karaka_day']`. Its oracle twin is
   `SECTION_KEYS` in IR-JA's new `oracle/tests/test_karaka_stability.py`.
6. **S11's golden** (`docs/plan/INSTRUMENTS-PORT.md` §6.3; S11): "Golden: JD 2416075.28631 shows the tie exactly as
   flagged" becomes "shows the near-tie as the engine flags it: no tie mark at t₀ (Moon 66″ behind Rāhu), and the AK
   swap diamond at +115 841 ms" (§11 Q16; T1-07's own wording already allows it).
7. **Spec folds** (INT, 2B):
   - jaimini-misc §6 gains a §6.3 pointer to JA1–JA4 and the slot definition of §1;
   - unknown-time §7.2's `karakas.*` rows gain "JA4 (IR-JA §5) gives the holders, change instants and ranges; under
     `full` a role is listed iff its rank has more than one stretch";
   - ARCHITECTURE gains "Extension: karaka-stability-ext" from §8.
8. **Rāhu's arcsecond key convention** (`docs/spec/jaimini-misc.md` §6.1, line 348, and its engine and oracle code;
   the JM owner; §11 Q21). Name the convention of `floor((30 − d) · 3600)` (reverse, then truncate) in JM §6.1, record
   the other reading (truncate d to whole seconds, then reverse: `108000 − floor(d · 3600)`, BPHS 32.3–8's DMS
   practice), and offer it as a variant of `jaimini.karaka.tiePrecision = 'arcsecond'`. IR-JA reads the key unchanged
   (§1), so a variant needs no change here beyond its sweep leaf.
9. **Rāhu's speed under topocentric positions** (`src/engine/ephemeris.ts:458`, `siderealPositionNoSetup`, and
   `oracle/py/astro.py:441-446`, `body_position`; AC; §1 Speeds, §11 Q23).
   - Both call SE for the node with `FLG_TOPOCTR` when `core.positions.topocentric` is set. SE then returns the
     node's geocentric longitude, bit for bit, with a speed that is not that longitude's rate (§1 Speeds). So
     `bodies.Ra.speedLon` and `bodies.Ke.speedLon` are not the nodes' rates under topocentric positions, and under
     `nodes.alwaysRetrograde = false` a retrograde flag read from them can be wrong for about 2.4 h at each true-node
     station.
   - The request: compute Rāhu (and so Ketu) without `FLG_TOPOCTR`, on both sides, with a test that the speed is the
     numeric rate of the longitude.
   - IR-JA's rule is unchanged by it: §1's geocentric speed is then `bodies.Ra.speedLon`, and the second call of §7
     can go.
10. **JA2's bound as a shared constant** (`src/shared/types/ipc.ts` and `src/main/validate/engine.ts`; IC).
    - JA2's bound, 21 600 s, is written twice: `UNCERTAINTY_SEC_MAX` in `src/main/validate/engine.ts`, which is not
      exported (it bounds `uncertaintySec` for `dashaBoundaryEnvelopeRequest` and `advancementRangeRequest`), and
      `MAX_UNCERTAINTY_SEC` in `src/engine/karakaStability.ts`, which the dump's `uncertainty_sec` reads (§8). If IC
      moves the bound, the two can drift apart.
    - The request: export `UNCERTAINTY_SEC_MAX = 21_600` (the largest birth-time uncertainty U in seconds, astro-core
      §1.4.2; IC §6) from `src/shared/types/ipc.ts`, beside `LADDER_WINDOW_SEC_MAX`, and have the validator import it
      in place of its private constant.
    - IR-JA then sets `MAX_UNCERTAINTY_SEC = UNCERTAINTY_SEC_MAX` and names the shared constant in §3.1 item 2, as
      §2.1 item 2 does for the window. The bound, the message and the oracle are unchanged.
    - Status (Port-C, 2026-12-13): both halves landed. IC exports the constant and the validator imports it; INT, for
      IR-JA, set `MAX_UNCERTAINTY_SEC = UNCERTAINTY_SEC_MAX` in `src/engine/karakaStability.ts` and named it in §3.1
      item 2.
