# Architecture

## Layers

```
src/engine/      pure TypeScript calculation engine (Node-only: uses sweph). No Electron, no DOM.
src/shared/      types shared by main, preload, renderer (types + pure helpers only, no sweph)
src/main/        Electron main process: owns engine, IPC handlers, chart file storage, place search
src/preload/     contextBridge exposing a typed `window.jyotish` API (invoke-only)
src/renderer/    React UI (no Node access). Imports only from @shared and its own files.
test/            vitest suites (engine unit/rule tests, integration)
oracle/          independent Python implementation (written from docs/spec only) + cross-check harness
docs/spec/       authoritative rule specs with citations
```

## Engine module ownership (one owner per file during parallel build)

| File | Contents | Depends on |
|---|---|---|
| `src/shared/types.ts` | `ChartInput`, `CalcSettings`, `ChartResult` and every sub-result type | — |
| `src/shared/constants.ts` | planets, signs, nakshatras (names IAST/Devanagari/English), lords, Vimshottari order | — |
| `src/engine/settings.ts` | `DEFAULT_SETTINGS`, settings validation | shared |
| `src/engine/time.ts` | local civil time -> UT (IANA via luxon, LMT, manual offset), ambiguity/gap detection, JD helpers | luxon |
| `src/engine/ephemeris.ts` | sweph init + wrapper: sidereal positions, ayanamsa, ascendant/houses, rise/set, root finding helpers | sweph |
| `src/engine/math.ts` | angle normalisation, sign/nakshatra indexing with exact boundary rules, root finding | — |
| `src/engine/vargas.ts` | all divisional charts | math |
| `src/engine/dignity.ts` | relationships, dignities, graha drishti, combustion, graha yuddha, avasthas | math, constants |
| `src/engine/jaimini.ts` | chara karakas, arudhas, rasi drishti, special lagnas, upagrahas | ephemeris, math |
| `src/engine/dasha/*.ts` | vimshottari, yogini, ashtottari, chara | math |
| `src/engine/panchanga.ts` | tithi, nakshatra, yoga, karana, vara, masa, samvatsara, kalams, hora, transitions | ephemeris |
| `src/engine/ashtakavarga.ts` | BAV, SAV, prastara, shodhana, pinda | math |
| `src/engine/shadbala.ts` | shadbala, bhava bala, ishta/kashta | vargas, dignity, ephemeris |
| `src/engine/chart.ts` | `computeChart(input, settings): ChartResult` composing all modules | all |
| `src/engine/dump.ts` | `canonicalDump(result)` -> cross-check JSON (format below) | chart |

## Cross-check canonical dump (shared contract between TS engine and Python oracle)

Input case (JSON): `{ "id": str, "jd_ut": float, "lat": float, "lon": float, "alt": float, "tz_offset_hours": float }`
(time zone already resolved — the oracle does not do tz lookup; tz is tested separately).

Output (JSON object, all longitudes sidereal degrees [0,360), default settings):
```
ayanamsa: float
bodies: { Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke: { lon, lat, speed, retro: bool } }, As: { lon }
vargas: { "D1"|"D2"|...: { Su..Ke, As: sign_index 0..11 } }
nakshatra: { Su..Ke, As: { index 0..26, pada 1..4 } }
vimshottari: [ { lord, start_jd, end_jd, sub: [ { lord, start_jd, end_jd } ] } ]   (2 levels in dump; 5 levels tested separately)
panchanga: { sunrise_jd, sunset_jd, next_sunrise_jd, vara 0..6, tithi 1..30, tithi_end_jd, nakshatra 0..26, nakshatra_end_jd, yoga 0..26, yoga_end_jd, karana 0..59, karana_end_jd }
ashtakavarga: { bav: { Su..Sa: [12 ints] }, sav: [12 ints] }
shadbala: { Su..Sa: { sthana, dig, kala, cheshta, naisargika, drik, total_rupas } }
karakas: { AK, AmK, BK, MK, PiK, GK, DK }   (planet codes)
arudhas: { A1..A12: sign_index }
special_lagnas: { hora, ghati, bhava: lon }
upagrahas: { gulika, mandi, dhuma, vyatipata, parivesha, indrachapa, upaketu: lon }
```
Tolerances: longitudes 1e-6° between implementations sharing SE; JD times 1e-5 day (~1 s); shadbala 0.01 virupa; integers exact.
