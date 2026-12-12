# Instruments: a vision for seeing Jyotiṣa

Status: **vision** (first-principles, written in isolation from the current implementation). The design workflow turns
it into `docs/plan/INSTRUMENTS.md` (authoritative) and prototypes under `docs/plan/design/prototype/instruments/`.

## 0. The promise

Jyotiṣa is geometry before it is data. Every quantity a Jyotiṣī works with is one of three kinds:

- an **angle on one circle**: a longitude, or a difference between longitudes;
- a **division of that circle**: 2, 3, 4, 9, 12, 27, 108 and the vargas;
- a **cycle in time**: the day, the lunar month, the year, Jupiter's 12 years, Saturn's 30, the 120-year Viṃśottarī.

Tables flatten all three. A list cuts the circle open, so Pisces and Aries end up at opposite ends of the page. A grid of
virūpas hides the shape of a strength profile. A daśā list hides that a life is a stretched copy of the Moon's place
in the sky.

**This app's value is the presentation layer.** The engine computes. We make the computation *seen*.

### Two non-negotiables

1. **Tradition is first-class.** The North, South and East Indian charts, the classical tables (sphuṭa, bhāva,
   ṣaḍbala, aṣṭakavarga grids drawn as rāśi charts) and the classical chakras keep their full fidelity and their
   rightful place.
   - Instruments are *additional* lenses beside them, never replacements.
   - An instrument never contradicts a traditional rendering. Where both show one fact, they show the same value, and
     selecting it in one lights it in the other.
2. **Accuracy is paramount.**
   - Every mark is an engine value mapped by an exact geometric rule. Angle equals longitude, and arc length equals
     duration.
   - No instrument invents astrology in the renderer (D24). Derived facts such as ārūḍhas, kārakas and yogas come from
     the engine; the renderer only maps them to space.
   - Every geometric claim made in the UI is verified, for example "D9 is the 9th harmonic". A beautiful falsehood
     is the worst possible bug.

## 1. The questions a Jyotiṣī asks (the instruments answer these)

| # | Question | Where tables fail |
|---|---|---|
| Q1 | Where is everything, and how dignified is it? | dignity is a distance on the circle, not a word |
| Q2 | Who controls whom? | dispositor chains are graphs, and need 9 lookups to trace |
| Q3 | Who sees whom? | aspects are chords; a 9×12 matrix hides the symmetry |
| Q4 | What patterns are present, and *why*? | a yoga list says "present", not which shape made it so |
| Q5 | When will it happen? | daśā lists and transit tables are separate; their overlap is the prediction |
| Q6 | What is the quality of this day and this moment? | five pañcāṅga names hide one Sun–Moon geometry |
| Q7 | How much can I trust this chart? | birth-time fragility is invisible in a single snapshot |
| Q8 | How does a planet hold up across the divisions? | 16 varga tables, read one by one |
| Q9 | Jaimini: rank, image and intervention | kārakas, ārūḍhas and argalā are geometric rules hidden in counts |

## 2. The grammar (what makes every instrument feel like one family)

**G1. One sky frame.** Every circular instrument shares one frame and one ring kit. The frame is the user's choice
(a display setting, the same for every instrument):

- **Lagna east:** Lagna on the left, longitude increasing anticlockwise. This is the sky as seen facing south.
- **Aries top:** fixed signs, matching the South Indian habit.

The ring kit is the sign ring, the nakṣatra ring, the pāda/navāṃśa ring, the house wedges and the graha ring, with
the same radii ratios, hairlines and label packer everywhere. Learn one instrument and you can read them all.

**G2. Identity.** A graha always carries its abbreviation or glyph. Colour is never the only channel.
- A restrained **traditional graha palette** (Parāśara's colours: Sun copper-red, Moon pearl, Mars red, Mercury
  dūrvā-green, Jupiter gold, Venus variegated white, Saturn deep blue-black, Rāhu smoke, Ketu brindle) is a candidate
  secondary channel.
- It applies only to instruments where one graha must be traced across rings or time.
- It must meet contrast in both themes and stay subordinate to the one accent (selection, now) and to saffron
  (Lagna). Decided in review.

**G3. Semantic colour.**
- One diverging dignity scale: exalted → mūlatrikoṇa → own → friend → neutral → enemy → debilitated. Its glyph
  shapes are kept.
- Past is a fade plus the word "past". Now is the accent pin. Kāla periods are hatched.
- No decorative gradients. The only gradients allowed are physical: the Moon's phase disc, and day against night.

**G4. Motion carries meaning, or does not happen.** There are three verbs:

| Verb | What it does | Timing |
|---|---|---|
| **Scrub** | Time is a continuous parameter under the user's hand. | 60 fps, direct manipulation, no easing lag |
| **Morph** | A change of lens (D1 → D9, wheel → ribbon, circle → fold). Object constancy: every graha travels its own path, so the eye follows it. | 320–640 ms; `--ease-standard`; interruptible |
| **Reveal** | Focus and selection. | `--dur-fast` / `--dur-base` |

- No ambient or idle animation, and no spinning for its own sake.
- With reduced motion, every morph becomes an instant state change, and scrubbing still works.

**G5. Three reading depths.**
- **Glance:** the shape tells the story in three seconds.
- **Focus:** hover or select gives exact values in the inspector, truncated (I2), with the rule and variant named.
- **Proof:** the traditional chart or table, one keystroke away and linked.

**G6. Global selection.** Select Saturn anywhere and it is lit everywhere: chart, table, instrument, time bar.
Hovering a daśā period lights its lord's placement, lordships and aspects.

**G7. Explain the rule, not the verdict.**
- Every instrument names its rule in one line, with the variant, for example "Rāśi dṛṣṭi (Jaimini): movable ↔
  fixed except the adjacent sign; dual ↔ dual".
- Where tradition disagrees, the variant chip says which school is drawn.

**G8. Quiet ink.**
- Hairlines, generous negative space and tabular numerals.
- Labels never overlap, never clip, and no stroke crosses text: the same audits as the charts.
- Glow is reserved for selection and now.

**G9. Performance is part of the aesthetic.**
- SVG for structure. Canvas (WebGL only if needed) for dense animated fields.
- Time series are precomputed off the main thread and streamed.
- Budgets: first paint ≤ 50 ms per instrument; frame ≤ 8 ms during scrub and morph; no layout thrash.

## 3. Catalogue (first draft: the workflow expands, refutes and selects)

Each entry lists:
- its traditional companion (which it complements, never replaces);
- its geometry;
- the motion;
- what *pops out*;
- the data the engine must provide;
- the accuracy traps to check.

### I1. Pañcāṅga orrery: the five limbs are one geometry
- **Companion:** the pañcāṅga table (tithi, vāra, nakṣatra, yoga, karaṇa, with end times).
- **Geometry:** a sidereal dial with two hands, Sun and Moon.
  - The wedge between them (Moon − Sun) is the elongation, ticked every 12° (tithi) and 6° (karaṇa). The Moon's phase
    disc sits at its tip.
  - A third, phantom hand at Sun + Moon reads the 27 yogas on an outer ring.
  - The Moon hand reads the 27 nakṣatras on an inner ring.
- **Motion:** scrub from sunrise to the next sunrise. Each hand sweeps an arc; every boundary an arc crosses is a limb
  ending, at exactly the table's end time.
- **Pops out:**
  - why tithis end at odd hours;
  - a **kṣaya** tithi: a whole 12° cell inside one sunrise-to-sunrise sweep;
  - a **vṛddhi** tithi: no boundary crossed;
  - why yoga and nakṣatra change at different times.
- **Data:** Sun and Moon longitudes at sunrise, the next sunrise and now; limb end times.
- **Traps:** the yoga hand is (Sun + Moon) mod 360 in the sidereal frame; karaṇa has fixed and movable cycles (the 4
  fixed karaṇas sit at the end of the cycle); the Moon's phase disc is drawn by elongation, not by date.

### I2. Day dial: the day is a horizon, not a list
- **Companion:** the horā, choghaḍiyā and muhūrta tables, and the Rāhu kāla line.
- **Geometry:** a 24-hour ring from sunrise (east, left).
  - The day arc and night arc are drawn at their true, unequal lengths.
  - Concentric rings: horā lords (Chaldean order from the vāra lord), choghaḍiyā, the 30 muhūrtas (abhijit marked),
    the kāla periods (Rāhu, Yamagaṇḍa, Gulika) hatched, Brahma muhūrta.
  - The **rising rāśi ring** shows which sign is on the eastern horizon at every moment.
- **Motion:** a now hand. Scrub to any time, then jump to the next good muhūrta.
- **Pops out:**
  - signs of short and long ascension: the unequal rising durations at this latitude;
  - how long the day really is;
  - where today's windows cluster.
- **Data:** sunrise, sunset and next sunrise; each period's bounds; the times the ascendant crosses each sign.
- **Traps:** horā convention (equal hours, or 1/12 of day and night); choghaḍiyā day and night start lords; polar
  fallback.

### I3. Daśā wheel ⇄ life ribbon: a life is the Moon's place, stretched
- **Companion:** the Viṃśottarī tree and timeline.
- **Geometry:** the 120-year wheel.
  - Nine sectors in sequence from Ketu, each sized by its years: 7, 20, 6, 10, 7, 18, 16, 19, 17.
  - Inner rings repeat the same proportions for antar- and pratyantar-daśās, each rotated to start from its own lord.
    It is self-similar.
  - A birth needle at the cycle position the Moon's nakṣatra fraction gives; a now needle; the life's arc lit from
    birth to a horizon.
- **Motion:**
  - *Seed morph:* the 27 equal nakṣatra sectors (three rounds of nine lords) stretch into the year-weighted daśā
    sectors. The Moon's point rides along to become the birth needle.
  - *Unroll:* the wheel unrolls into the linear ribbon, the traditional timeline.
- **Pops out:**
  - why the birth balance is what it is;
  - which mahādaśās a life will never reach;
  - the fractal rhythm of sub-periods.
- **Data:** the daśā tree with exact bounds (engine), and the Moon's nakṣatra fraction.
- **Traps:**
  - year length convention (`yearDays`);
  - the sector angle is proportional to years, but the needle position must equal the engine's elapsed fraction
    exactly;
  - antardaśā order starts from the MD lord.

### I4. Life spiral: transits over a lifetime
- **Companion:** the transit ledger, Sade Sati intervals, the gochara table.
- **Geometry:** polar coordinates.
  - Angle is sidereal longitude, in the shared frame. Radius is age, from birth near the centre (with a fixed inner
    radius so childhood is not crushed) to the horizon at the rim.
  - Each slow graha (Saturn, Jupiter, Rāhu/Ketu, optionally Mars) is one continuous curve. Retrograde stations show as
    hooks.
  - Natal points are radial spokes (Moon, Lagna, each graha).
  - The **Sade Sati wedge** is the fixed 90° sector of the 12th, 1st and 2nd signs from the natal Moon.
  - Mahādaśā bands tint the concentric annuli faintly.
- **Motion:** scrub age; the now ring travels outward. A morph unrolls the spiral into a graphic ephemeris (x is time,
  y is longitude) for precise reading.
- **Pops out:**
  - every Saturn and Jupiter return: the curve crossing its own natal spoke;
  - each Sade Sati: Saturn's curve inside the wedge, about three in a life;
  - **double transits:** Jupiter and Saturn both reaching the same house in the same year;
  - which transits fall inside which daśā.
- **Data:** daily (or finer, near stations) longitudes for about 100 years; station times; Sade Sati intervals; daśā
  bounds.
- **Traps:**
  - sidereal frame drift: apply ayanāṃśa per sample, not once;
  - node type (mean or true);
  - "reaching a house" must follow the selected aspect rules if aspects count.

### I5. Bindu field: aṣṭakavarga as light
- **Companion:** the eight bhinnāṣṭakavarga grids and the sarvāṣṭakavarga drawn as rāśi charts (traditional layout,
  first-class).
- **Geometry:** twelve sign sectors.
  - Eight concentric contributor rings, from outside in: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna. This
    is the **kakṣyā order**, so each ring is also a kakṣyā band.
  - A cell is lit when that contributor gave a bindu.
  - The SAV total is a petal outside the ring (an area-true rose), against a threshold ring of 28 (and 4 for a single
    BAV).
- **Motion:** pick a transiting graha. It glides through the 96-cell kakṣyā ring (12 × 8, 3°45′ each) across time. A
  cell lights when that kakṣyā's lord gave a bindu in the graha's BAV.
- **Pops out:**
  - strong and weak sectors at a glance;
  - *when within* a long transit the support arrives: the 3°45′ windows.
- **Data:** BAV for each graha, SAV, reductions (when enabled), and transit samples.
- **Traps:**
  - kakṣyā order and lords;
  - totals before and after śodhana are labelled;
  - Lagna's contribution conventions.

### I6. Dispositor flow: who controls the chart
- **Companion:** the lordship and dispositor table.
- **Geometry:** inside the wheel, each graha sends a curved arrow to the lord of the sign it occupies.
  - Chains converge on a **final dispositor**, a graha in its own sign that every chain reaches, or close into
    **parivartana** loops (mutual exchange).
  - An alternate layer uses nakṣatra lords: the star-lord graph.
- **Motion:** select a graha to trace its chain; the arrows animate along the path once.
- **Pops out:**
  - the power centre of the chart;
  - exchanges;
  - planets that "report to" a weak or debilitated lord.
- **Data:** sign lords under the selected co-lordship rule (Rāhu and Ketu, Scorpio and Aquarius variants); the
  final-dispositor analysis (engine).
- **Traps:** variant rules for nodes; there may be no single final dispositor (show "none", never force one).

### I7. Aspect web and rāśi dṛṣṭi star
- **Companion:** the aspect tables (graha dṛṣṭi, optionally with virūpa strengths) and the Jaimini rāśi dṛṣṭi table.
- **Geometry:**
  - Chords on the shared wheel. Full aspects are solid; special aspects carry Mars, Jupiter or Saturn's mark. Mutual
    aspects are doubled.
  - Benefic and malefic are told apart by stroke style, not colour alone.
  - The rāśi dṛṣṭi layer draws Jaimini's fixed pattern: movable signs aspect fixed signs except the adjacent one; fixed
    signs aspect movable signs except the adjacent one; dual signs aspect each other. It forms a symmetric star on the
    12-gon, and grahas carry it with them.
- **Motion:** filter by graha; morph between graha and rāśi dṛṣṭi.
- **Pops out:**
  - who is under scrutiny from many sides;
  - mutual-aspect pairs;
  - the hidden symmetry of rāśi dṛṣṭi.
- **Data:** the aspect lists under the selected rules (engine).
- **Traps:** whole-sign versus degree-based aspects; Rāhu and Ketu aspect variants; partial aspects in virūpas.

### I8. Varga lens: one planet, sixteen mirrors
- **Companion:** the sixteen varga charts in the user's chart style, and the vimśopaka table.
- **Geometry:** a single wheel. A lens selector D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45,
  D60 moves each graha to its sign in that varga.
  - **Harmonic vargas** (where the varga sign equals ⌊n·λ / 30°⌋ mod 12 for every λ) can show the exact multiplication
    as a continuous wind.
  - Every other varga must move **sign to sign by its actual rule**, never by a fake harmonic.
    *Verified against the oracle (`oracle/py/vargas.py`, default rules, 72,000 longitudes):* D7, D9, D16, D20 and
    D27 are exact harmonics. D2, D3, D4, D10, D12, D24, D30, D40, D45 and D60 are not. (The first draft of this
    vision wrongly listed D7 as non-harmonic; the check caught it. That is the standard every claim meets.)
  - A **dignity strip** per graha (16 cells on the diverging dignity scale) summarises the profile; vargottama grahas
    stay still across the lens.
- **Motion:** the lens morph; a scrub across vargas.
- **Pops out:** consistency or fragility of a graha across divisions; vargottama; the vimśopaka story without
  reading 16 tables.
- **Data:** all varga placements and dignities (engine).
- **Traps:**
  - the D30 unequal parts;
  - D2 Parāśara hora (Sun and Moon only) versus the cyclic variant;
  - the scheme variant chip.

### I9. Strength signatures: ṣaḍbala as shape
- **Companion:** the ṣaḍbala table in virūpas and rūpas, and bhāva bala.
- **Geometry:** one glyph per graha, with six petals: sthāna, dig, kāla, ceṣṭā, naisargika and dṛk.
  - Each petal's **area** is proportional to virūpas, so its radius goes with the square root.
  - A dashed circle marks the classical required minimum, so the glyph reads as above or below the line.
  - Iṣṭa and kaṣṭa are a light/shadow pair.
- **Motion:** morph a single graha's glyph into a stacked bar, the traditional total.
- **Pops out:** *why* a graha is strong (positional or temporal or motional), not just whether.
- **Data:** the components and required minima (engine).
- **Traps:**
  - dṛk bala can be **negative**: the petal must draw inward, explicitly;
  - Rāhu and Ketu have no ṣaḍbala (absent, not zero);
  - the minimum per graha.

### I10. Jaimini trio: fold, mirror, balance
- **Kāraka fold.**
  - The zodiac winds twelve-fold into a single 30° arc; every graha lands at its degree within its sign.
  - Their order *is* the chara kāraka ranking (AK at the top). Rāhu's degree is mirrored (30° − d) in the 8-kāraka
    scheme, and the mirror flip is shown.
  - Near-ties glow as a sensitivity warning.
- **Ārūḍha mirror.**
  - Ārūḍha is the house's image in the mirror of its lord: draw the arc from the house to its lord, then the same arc
    again to the pada.
  - The exceptions (the pada falling in the house itself, or in the 7th from it, so the 10th from there is taken)
    appear as a visible deflection with the rule named.
- **Argalā balance.**
  - From a reference sign, the argalā sources (2nd, 4th, 11th, and 5th secondary) and their virodha mirrors (12th,
    10th, 3rd, 9th) are symmetric pairs about the sign's axis, drawn as a balance with counts.
- **Data:** kārakas, padas and argalā from the engine, including variants and tie candidates.
- **Traps:** 7 versus 8 kārakas; reverse counting for some argalā cases; the strength rule for the dual lords of
  Scorpio and Aquarius.

### I11. Sensitivity comb: how fragile is this chart?
- **Companion:** the birth data and the rectification notes.
- **Geometry:** a horizontal comb ±N minutes around the birth instant, one row per fact (D1, D9, D10, D12 and D60
  Lagna; Moon nakṣatra and pāda; kāraka order; daśā start).
  - Each row is segmented where the fact changes. The stated birth-time accuracy is a band.
- **Motion:** scrub the birth time; the charts beside it update live (a preview, never saved silently).
- **Pops out:** "your D9 Lagna is safe for ±6 min; D60 changes in 41 s"; the margin is visible as width.
- **Data:** change times inside the window (engine sensitivity).

### I12. Yoga figures: the shape that makes the yoga
- **Companion:** the yoga list with conditions and cancellations.
- **Geometry:** for a yoga that is present, draw its *condition* on the wheel. Examples:
  - the kendra square from the Moon, with Jupiter on a vertex (Gajakesarī);
  - the lagna kendra cross, with the dignity mark (Mahāpuruṣa);
  - the dusthāna positions (Viparīta).
  A cancellation (bhaṅga) is a broken stroke with its reason.
- **Pops out:** *why* a yoga holds, and how close an absent one came.
- **Data:** each yoga's matched conditions and rule variant (engine).

### I13. The 108 mesh: where the sun's zodiac meets the moon's
- **Companion:** the nakṣatra table.
- **Geometry:** a 12-tooth sign ring and a 27-tooth nakṣatra ring that mesh at 108 pādas.
  - Every pāda (3°20′) is exactly one navāṃśa.
  - Colour each pāda by its navāṃśa sign's element.
- **Motion:** sweep the Moon; both readouts tick together.
- **Pops out:** why a nakṣatra pāda fixes the navāṃśa; the element rhythm of the 108.

### I14. Bhāva overlay (chalit)
- **Companion:** the bhāva table and the chalit chart.
- **Geometry:** unequal bhāva wedges (the selected system) laid over the equal signs.
  - A graha whose bhāva differs from its rāśi house carries a small shift arrow.
- **Pops out:** which grahas change houses and by how much; the sandhi (junction) zones.

### I15. Matching: two moons, one wheel (for Compare)
- **Companion:** the aṣṭakūṭa table, which is first-class.
- **Geometry:** both Moons on one 27-ring.
  - The tāra count appears as a 9-step ring from each.
  - Bhakūṭa is the sign distance drawn as a chord (2/12, 5/9 and 6/8 flagged).
  - Nāḍī's zig-zag pattern (ādi, madhya, antya) is laid over the 27.
- **Pops out:** why a kūṭa scores what it does.

## 4. Surface pairing (tradition first, instrument beside it)

| Surface | Traditional (first-class) | Instrument(s) |
|---|---|---|
| Overview | chart (N/S/E), graha table | aspect web, dispositor flow, bhāva overlay (layers on the wheel) |
| Vargas | 16 varga charts, vimśopaka | varga lens, dignity strips |
| Daśā | tree, timeline | daśā wheel ⇄ ribbon |
| Transit | gochara wheel, ledger | life spiral, kakṣyā glide |
| Pañcāṅga / Today | pañcāṅga table, period lists | orrery, day dial |
| Strength / AV | ṣaḍbala table, AV grids as rāśi charts | strength signatures, bindu field |
| Jaimini | kāraka, pada and argalā tables | fold, mirror, balance |
| Yogas | yoga list with conditions | yoga figures |
| Intake | birth fields | sensitivity comb |
| Compare | aṣṭakūṭa table | two moons |

## 5. Bar for "done" (nothing vibecoded)

- **Geometry tests:** every instrument has a unit test asserting rendered angle = engine longitude (≤ 0.01°) and arc
  = duration (≤ 1 s) for its marks. Any count shown equals the engine's count.
- **Rules named:** each instrument's rule line names its source (BPHS chapter, Jaimini sūtra or the engine spec
  section). A Jyotiṣa reviewer signs off that nothing contradicts the traditional rendering.
- **Three-second read:** a reviewer shown only the instrument (no legend) states the intended insight. If they
  cannot, the instrument fails.
- **Same craft as the charts:** same tokens, type scale, hairlines and audits (no overlap, clipping, wrapping or
  stroke over text), in light and dark, at 1440 and 1280.
- **Motion check:** every morph is captured as a frame strip. Every graha's path is continuous and identity is kept.
  Reduced motion works.
- **Performance:** first paint and frame budgets measured, not assumed.
