# Jyotish renderer redesign blueprint

Scope: the Electron + React 19 + TypeScript app in this worktree, as it is today. The pure TS engine runs in main. The 13 invoke-only IPC channels are in `src/shared/api.ts`. The renderer builds view models only.

The North Star (docs/NORTH-STAR.md) is the visual and UX target. Its WASM, worker, multi-tab and time-cursor architecture is **not** assumed here. Those items are in the Later list (§8).

Ground rules for every package:
- Keep the e2e geometry contract: viewBox 400, polygons, `data-*` hooks.
- Keep the engine untouched unless a package explicitly owns a main-process file.
- Every colour comes from tokens. No raw hex in TSX or CSS outside `model/tokens.ts` and `styles/tokens.css`.
- Data changes (varga, style, chart, theme) are instant, with 0 ms animation.

---------------------------------------------------------------------------------------------------

## 1. Design tokens

### 1.1 Source of truth and delivery

- **`src/renderer/src/model/tokens.ts`** is the single table, keyed by palette name, with the semantic token names below.
  - `cssVarName('textPrimary')` returns `--text-primary`.
  - The palette names stay `'parchment-light' | 'parchment-dark' | 'hc-light' | 'hc-dark'`, and the theme enum stays `system | parchment-light | parchment-dark | hc-light | hc-dark`, so no settings migration is needed.
  - Only the user-facing labels change: System, Light, Dark, High contrast light, High contrast dark.
- **`styles/tokens.css`** holds `:root` fallback values equal to the Light palette, so first paint is correct before JS runs.
  - A vitest checks that tokens.css equals tokens.ts for Light.
- **`theme.ts`** applies the palette synchronously.
  - `applyTheme(name)` sets the vars on `documentElement`, sets `color-scheme: light|dark`, and sets `data-theme`.
  - It is called from `main.tsx` **before** `createRoot().render()`.
  - The palette name comes from the URL query `?theme=<palette>` that main passes in `loadFile`/`loadURL`. Main resolves it from saved display settings plus `nativeTheme.shouldUseDarkColors` and `nativeTheme.shouldUseHighContrastColors`.
  - Later changes use `useLayoutEffect`, not `useEffect`, so there is no flash.
- **`system` resolution** also honours `matchMedia('(prefers-contrast: more)')`: Light becomes hc-light and Dark becomes hc-dark.
- **Legacy aliases.** For one release, `tokens.css` keeps the old `--c-*` names as aliases so per-view CSS keeps compiling while packages migrate. U2–U8 must remove every `--c-*` use in the files they own. U9 deletes the aliases.

  | Old | New |
  |---|---|
  | `--c-bg` | `var(--bg-canvas)` |
  | `--c-surface` | `var(--bg-surface)` |
  | `--c-ink` | `var(--text-primary)` |
  | `--c-inkMuted` | `var(--text-secondary)` |
  | `--c-line` | `var(--chart-line)` |
  | `--c-accent` | `var(--accent)` |
  | `--c-signNum` | `var(--text-tertiary)` |
  | `--c-exalt` | `var(--positive)` |
  | `--c-debil` | `var(--negative)` |
  | `--c-retro` | `var(--text-secondary)` |
  | `--c-combust` | `var(--caution)` |
  | `--c-select` | `var(--accent)` |
  | `--c-transit` | `var(--text-secondary)` |
  | `--c-hl` | `var(--bg-hover)` |
  | `--c-lagnaFill` | `var(--bg-sunken)` |

### 1.2 Palettes (warm neutral; no parchment tint)

The contrast ratio is in parentheses, measured against `--bg-surface` unless stated otherwise. Every text token was also checked on canvas, sunken, hover and selected.

| Token | Light | Dark | HC light | HC dark |
|---|---|---|---|---|
| `--bg-canvas` | #F6F4EF | #111110 | #FFFFFF | #000000 |
| `--bg-surface` | #FFFFFF | #191816 | #FFFFFF | #000000 |
| `--bg-sunken` | #F3F0EA | #0D0D0C | #F0F0F0 | #0A0A0A |
| `--bg-raised` | #FFFFFF | #201F1C | #FFFFFF | #000000 |
| `--bg-overlay` | #FFFFFF | #262420 | #FFFFFF | #000000 |
| `--bg-hover` | rgb(40 32 20 / .05) | rgb(255 248 235 / .06) | rgb(0 0 0 / .08) | rgb(255 255 255 / .12) |
| `--bg-active` | rgb(40 32 20 / .09) | rgb(255 248 235 / .10) | rgb(0 0 0 / .14) | rgb(255 255 255 / .18) |
| `--bg-selected` (= accent-subtle) | #EDF1FD | #1E2440 | #E0E8FF | #14204A |
| `--border-subtle` | #EEEAE3 (1.20) | #242320 (1.13) | #767676 (4.54) | #8A8A8A (6.08) |
| `--border-default` | #E1DCD2 (1.37) | #2F2D29 (1.29) | #595959 (7.00) | #A6A6A6 (8.63) |
| `--border-strong` | #C8C0B2 (1.80) | #423F39 (1.69) | #000000 | #FFFFFF |
| `--border-control` (non-text, ≥3:1) | #8C8477 (3.70) | #77716A (3.68) | #000000 | #FFFFFF |
| `--text-primary` | #1C1A17 (17.36) | #EDEAE4 (14.78) | #000000 (21) | #FFFFFF (21) |
| `--text-secondary` | #57514A (7.83) | #AFA89E (7.53) | #1F1F1F (16.5) | #EBEBEB (17.6) |
| `--text-tertiary` | #6F685E (5.50; 4.84 on sunken) | #8F897F (5.11) | #333333 (12.6) | #D6D6D6 (14.5) |
| `--text-disabled` (exempt) | #ACA59A | #5E5952 | #767676 | #8A8A8A |
| `--accent` | #2F4FD8 (6.50) | #7C93FF (6.32) | #0030B8 (9.93) | #9DB0FF (10.09) |
| `--accent-hover` | #2843C0 (7.91) | #93A6FF (7.72) | #00268F | #B5C3FF |
| `--accent-pressed` | #2239A6 (9.53) | #AAB8FF | #001E70 | #CCD6FF |
| `--on-accent` | #FFFFFF | #0D0D0C (8.46 on hover accent) | #FFFFFF | #000000 |
| `--lagna` | #B4500B (5.13; 4.67 on canvas) | #F59E54 (8.37) | #8A3200 (8.28) | #FFB066 (11.65) |
| `--positive` / `--positive-bg` | #1F7A4D / #E8F5EE | #4CC38A / #13291F | #00561F / #E3F4E9 | #7CF0A8 / #0A2A18 |
| `--negative` / `--negative-bg` | #B42318 / #FDECEA | #FF7A6B / #33171A | #9B0010 / #FCE6E8 | #FF9A90 / #3A0D10 |
| `--caution` / `--caution-bg` | #855D00 (5.89; 5.32 on bg) / #FBF3DC | #D9B44A (8.94; 7.54) / #2E2612 | #5C3D00 / #FFF4CC | #FFD966 / #262000 |
| `--chart-fill` | = surface | = surface | #FFFFFF | #000000 |
| `--chart-line` (non-text) | #8C8477 (3.70) | #6F6A62 (3.31) | #000000 | #FFFFFF |
| `--chart-frame` | #4E483F (9.04) | #AFA89E (7.53) | #000000 | #FFFFFF |
| `--chart-hatch` | text-tertiary at 35% (= #CDCAC7) | text-tertiary at 35% (= #42403B) | #000000 at 50% | #FFFFFF at 50% |
| `--focus-ring` | = accent | = accent | = accent | = accent |

**State distinctness (ΔE76).** Hover vs selected is 6.9 (light), 21.2 (dark), 12.2 (HC light) and 29.9 (HC dark). States never share a visual:

| State | Visual |
|---|---|
| Hover | `--bg-hover` |
| Selected | `--bg-selected` plus a 1px inner `--accent` stroke (rows: `inset 2px 0 var(--accent)`) |
| Aspected | 45° hatch only, never an accent fill |
| Current daśā | 1px accent outline plus a "Now" label, no fill |
| Focus | 2px accent outline with 2px offset; inset contexts use −2px; SVG uses a 2px inner ring clipped to the house |

**Data-ink ramp.** Steps 1–8 are `--text-primary` at alpha 1:.10, 2:.18, 3:.28, 4:.40, 5:.52, 6:.64, 7:.78, 8:.90, as `--ink-1` … `--ink-8`.
- Light composites: #E8E8E8, #D6D6D5, #BFBFBE, #A4A3A2, #898886, #6E6C6B (5.22), #4E4C4A (8.55), #33312E (12.97).
- Dark composites: #2E2D2B, #3F3E3B, #545350, #6E6C68, #878581 (4.82), #A19E9A (6.65), #BEBCB7, #D8D5CF.
- Text on the ramp uses step ≥6 only. Steps 1–5 are fills.
- Bars, AV values and SAV bands use the ramp, never accent, red or green.

**Colour budget per screen.** One accent (selection, focus, current, primary button), plus `--lagna`, plus positive and negative on Exalted/Debilitated text only (always with the word). Transit overlay ink is `--text-secondary`. The old teal, purple and orange token colours are removed.

**Tests (U1).** `test/ui/tokens.test.ts` is rewritten to check:
- Text tokens ≥4.5:1 (HC ≥7:1) on canvas, surface, sunken, the hover composite and selected.
- Non-text tokens (border-control, chart-line, focus-ring) ≥3:1 on surface and canvas.
- ΔE76(hover, selected) ≥ 5.
- tokens.css fallbacks equal Light.

### 1.3 Typography (offline, bundled)

- **Packages.**
  - Add the devDependency `@fontsource-variable/inter` (5.x, subsets latin and latin-ext; OFL).
  - Keep `@fontsource/noto-sans` at weights 400, 500 and 600, with the latin, latin-ext and **devanagari** subsets. It is the Devanagari face and the per-glyph fallback for IAST glyphs Inter may lack (ṝ U+1E5D, ḹ U+1E39).
  - Remove `@fontsource/noto-serif` and `@fontsource/noto-serif-devanagari`, their imports in `main.tsx`, and the `--font-head`/serif usage.
- **Stacks.**
  - `--font-ui: "Inter Variable", "Noto Sans", system-ui, sans-serif`
  - `--font-deva: "Noto Sans", "Inter Variable", sans-serif`, applied via `:lang(hi), :lang(sa)` when the script is Devanagari.
  - There is no monospace face. Numbers use `font-variant-numeric: tabular-nums` (`.num`, tables, degrees, times).
  - Body features: `font-feature-settings: "cv05" 1, "cv08" 1` (tailed l, serifed I, which disambiguate Il1).
- **Scale** (size/line-height px, token `--text-*`). Weights are 400, 500 and 600 only; never 700.

  | Token | Size | Use |
  |---|---|---|
  | 2xs | 10/12 | chart secondary tokens at XS |
  | xs | 11/14 | table headers (500, tertiary), tags, status bar |
  | sm | 12/16 | captions, secondary text, view-bar controls |
  | md | 13/18 | body and table cells (default) |
  | lg | 15/20 | panel titles (600) |
  | xl | 17/22 | dialog titles (600) |
  | 2xl | 20/26 | chart name in header identity row (600); Settings page title |
  | 3xl | 24/30 | empty-state hero only |

- **Tracking.** xs and 2xs +0.01em; md 0; lg −0.005em; xl −0.01em; 2xl and 3xl −0.015em.
- **IAST** gets `lang="sa-Latn"`. Devanagari gets `lang="hi"` (labels) or `lang="sa"` (Sanskrit terms). The `Nm` component sets it.
- **Measurement.** `measure.ts` uses the canvas font string `${weight} ${size}px "Inter Variable", "Noto Sans"`.
  - It caches width per (text, weight) measured at 100px and scales linearly.
  - Tabular degree strings are measured as count × width('0') plus the glyph widths of the non-digits.
  - `useFontsReady` awaits `document.fonts.load('600 13px "Inter Variable"')` and Noto Sans Devanagari.

### 1.4 Spacing, radii, elevation, z, motion, breakpoints

- **Spacing:**
  - `--space-px` 1, `--space-0-5` 2, `--space-1` 4, `--space-1-5` 6, `--space-2` 8, `--space-3` 12, `--space-4` 16, `--space-5` 20, `--space-6` 24, `--space-8` 32, `--space-10` 40, `--space-12` 48, `--space-16` 64.
  - Legacy `--s1..--s6` alias the nearest values until U9.
- **Density.** `ui.density` is comfortable or compact (`data-density` on `.app`):

  | Metric | Comfortable | Compact |
  |---|---|---|
  | Chart header | 64 (28+36) | 56 (24+32) |
  | Status bar | 24 | 22 |
  | Panel header | 36 | 32 |
  | Panel padding / gutter | 16 / 12 | 12 / 8 |
  | Controls mini / default / large | 22 / 28 / 32 | 20 / 24 / 28 |
  | Table row | 28 | 24 |
  | Library | 248 | 224 |
  | Inspector | 320 | 288 |

  Toolbar is 52 in both.
- **Radii:** xs 3 (chips, tags, State tags), sm 5 (buttons, inputs, segmented), md 8 (panels, cards, toasts), lg 12 (popovers, menus, ⌘K palette), xl 16 (modal dialogs), full 9999. Chart frames 0.
- **Elevation** (never animate box-shadow):
  - Light: e1 `0 0 0 1px var(--border-subtle)`; e2 `0 0 0 1px rgb(20 18 14/.08), 0 1px 2px rgb(20 18 14/.06), 0 2px 8px rgb(20 18 14/.06)`; e3 `0 0 0 1px rgb(20 18 14/.08), 0 4px 12px rgb(20 18 14/.08), 0 12px 32px rgb(20 18 14/.10)`; e4 `0 0 0 1px rgb(20 18 14/.08), 0 8px 24px rgb(20 18 14/.12), 0 24px 64px rgb(20 18 14/.16)`.
  - Dark: e2 `inset 0 1px 0 rgb(255 255 255/.04), 0 0 0 1px rgb(255 255 255/.06), 0 2px 8px rgb(0 0 0/.40)` on raised; e3 `inset 0 1px 0 rgb(255 255 255/.05), 0 0 0 1px rgb(255 255 255/.08), 0 12px 32px rgb(0 0 0/.50)` on overlay; e4 is e3 plus `0 24px 64px rgb(0 0 0/.60)`.
  - HC: borders only (`0 0 0 2px var(--border-strong)`), no shadows.
  - Usage: panels e1; menus, popovers and tooltips e2; ⌘K palette and toasts e3; modal dialogs e4.
- **Z-index:** base 0, sticky 10, dropdown 100, popover 200, modal 300, toast 400, tooltip 500.
- **Motion.**
  - Easings: `--ease-standard` cubic-bezier(0.2,0,0,1); `--ease-enter` (0.16,1,0.3,1); `--ease-exit` (0.4,0,1,1).
  - Durations: `--dur-quick` 80 (hover, press colour); `--dur-fast` 120 (tooltip, menu, popover in); `--dur-base` 180 (library and inspector slide, panel collapse); `--dur-slow` 240 (modal). Exit takes 0.66× the enter time.
  - Animate opacity and transform only. No press-scale and no bounce.
  - Tooltips appear after 400 ms, then instantly for 800 ms after one closes.
  - Data changes take 0 ms. A changed fact after an edit gets a 300 ms background flash.
  - Under `prefers-reduced-motion`, everything goes to 0 except opacity fades, which are capped at 80 ms.
  - No spinner under 300 ms. A skeleton appears only after 150 ms.
- **Breakpoints** (viewport CSS px, so they also apply at 200% zoom):
  - **≥1280:** library docked and inspector docked when open; Overview has 2 chart slots plus a facts column.
  - **900–1279:** library docked (collapsible) and inspector as an overlay.
  - **<900:** library becomes an overlay drawer (never silently hidden, unlike today's 760px rule); single column.

---------------------------------------------------------------------------------------------------

## 2. App shell

### 2.1 Regions

The window keeps 1440×920 with a minimum of 1100×720. Main changes:
- `titleBarStyle: 'hiddenInset'`, `show: false` then `ready-to-show`, and `backgroundColor` set to the resolved `--bg-canvas`.
- A custom application Menu built from roles (appMenu, editMenu, viewMenu, windowMenu). It has **no reload or forceReload in packaged builds**; DevTools appear in dev only.
- No custom menu commands, so the preload stays invoke-only. App commands live in the renderer keymap and ⌘K.

```
┌─ toolbar 52 (drag region; controls no-drag) ─────────────────────────────────────────────────────────────┐
│ ● ● ●  [☰]  │        [ ⌕ Search charts, views, commands…            ⌘K ]        │   [?] Help  [⚙] Settings │
├─ library 248 ────────┬─ chart header 64 ────────────────────────────────────────────────┬─ inspector 320 ─┤
│ [⌕ Filter charts ⌘L] │ E2E Chennai 1980                      Sat 15 Mar 1980 06:45:00   │ (⌥⌘I, optional)  │
│ [+ New chart    ⌘N]  │  IST +05:30 · Chennai 13°05′N 80°17′E · [Edit ⌘E] · ● Saved      │ Ju  Jupiter      │
│                      ├────────────────────────────────────────────────────────────────── │ Leo 12°04′07″    │
│ RECENT               │ Overview Vargas Daśās Pañcāṅga Aṣṭakavarga Strength Jaimini Transits │ Magha 4 · Ke    │
│ ● E2E Chennai 1980   │                        ⟨N S E⟩ ⟨English IAST देवनागरी⟩ [Slot ▾] │ House 9 → 10     │
│   Asha 1992          ├─ canvas (only this scrolls; .workspace) ──────────────────────── │ Owns 5, 8        │
│   Sample (unsaved)   │                                                                   │ Exalted          │
│                      │                                                                   │ Aspects 1, 3, 5  │
│ ⚠ 1 chart unreadable │                                                                   │ D9 Cn ↑          │
├──────────────────────┴───────────────────────────────────────────────────────────────────┴─────────────────┤
│ ● Saved · Lahiri (Chitrapakṣa) 23°38′41″ · True node · Whole sign · Vimśottarī 365.2564 d     12 ms · ⓘ │
└─ status bar 24 ─────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Toolbar:**
  - Traffic-light inset of 78px.
  - Library toggle (☰, aria-label "Library", ⌃⌘S).
  - A centred ⌘K field, 360px wide. It is a button that opens the palette, placeholder in `--text-tertiary`, with a `kbd` hint.
  - On the right, Help (aria-label "Help", accessible name starting "Help") and Settings (aria-label "Settings", ⌘,).
  - The theme, style and language controls move out of the toolbar.
- **Library** (`nav.sidebar` > `ul.chart-list` > `li[.active]` > `.chart-item` > `.ci-name` + `.ci-meta`):
  - The class names are a frozen e2e contract.
  - Filter field at the top (U7), then a "New chart" button with accessible name exactly "New chart".
  - Rows 40px: name 13/500 and meta 11/400 tertiary (date · place). Active row uses the selected visual.
  - There is an unreadable-files notice (U7).
  - Resizable 200–360 is Later. Fixed 248/224.
- **Chart header** (`.chart-header` > `.chart-name` + `.chart-meta`, a frozen contract):
  - Identity row: name in 2xl/600; then weekday, date and time with seconds, zone abbreviation and offset, place and DMS; "Edit birth data" (accessible name exactly "Edit birth data"; visible label "Edit" plus ⌘E kbd); save state chip.
  - LMT and fixed-offset charts show a `LMT` or `Fixed +05:30` tag.
  - Warnings collapse into a ⚠ n button opening a popover. Today's `<details>` moves here.
- **View bar (36):**
  - `Tabs label="Workspace"` with the exact labels Overview, Vargas, Daśās, Pañcāṅga, Aṣṭakavarga, Strength, Jaimini, Transits. **Settings is no longer a workspace tab.**
  - Tab weight is constant 500. Selected is `--text-primary` with a 2px accent indicator; unselected is `--text-secondary`. No bold shift.
  - Right side: `Segmented` "Chart style" (North, South, East radios) and "Label language" (English, IAST, देवनागरी), both frozen names, then a view slot for per-view controls rendered by the active view through `useViewBarSlot()`.
- **Canvas.** `main#main.workspace` is the only scroll container, with padding 16 (12 compact). The document never scrolls; the e2e checks this.
- **Inspector (U3 content).** Docked at ≥1280, an overlay otherwise. Toggled by ⌥⌘I and a view-bar button. It follows the selection store.
- **Status bar** (`.status-bar`), text xs:
  - Save state ("Saved", "Unsaved changes", "Sample chart — not saved").
  - Profile chip with human labels from `model/format.ts`: ayanamsa name and value, node type, house system, daśā year. **Raw enum strings are never shown.**
  - Compute ms.
  - ⓘ opens a popover with app, Swiss Ephemeris, tzdata, Electron and Node versions, plus the ephemeris path.
- **Settings page.** Opened by the toolbar Settings button or ⌘,. It replaces the header and canvas with the Settings view: a "← Back to chart" link, and Esc returns.
- **Birth form.** Mounted in the canvas, replacing the chart, as today.
- **Toasts.** Bottom-right, e3, radius md, 10 s for undo-able actions and 5 s otherwise, in an `aria-live="polite"` region.

### 2.2 Shell-level behaviour fixes (U1)

- **Boot.** When the last chart fails to load, show a toast "Couldn't open ‘X’: reason. Showing the sample chart.", set the status to "Sample chart — not saved", and record nothing silently.
- **Dirty guard.** `useDirtyGuard(isDirty, label)` lives in state.tsx. Before ⌘N, ⌘1–9, a library click, ⌘, or opening the palette's "open chart", the shell asks "Discard changes to ‘X’?" (Discard / Keep editing). BirthForm registers for it (U7).
- **Keep-alive views.** Views no longer unmount on tab change. Visited views are wrapped in React 19 `<Activity mode={active ? 'visible' : 'hidden'}>`, which keeps Dasha expansion, Panchanga date and Transits state.
- **Focus management.**
  - Tab switch moves focus to the tabpanel heading, not body.
  - Dialog close restores focus to the opener.
  - Dialog open focuses the first focusable element, or the title for Help.
  - Esc in a dialog closes only that dialog (stopPropagation) and never also clears the chart selection.
- **Live region.** `announce()` clears and re-sets on the next rAF, so a repeated identical message is spoken again. The 250 ms debounce stays.
- **NowProvider.** Ticks on minute boundaries and pauses while `document.hidden`.

---------------------------------------------------------------------------------------------------

## 3. Per-screen redesign

The shared table style:
- No zebra striping. 1px `--border-subtle` row dividers.
- Sticky 28px header at xs/500 `--text-tertiary`. Numbers right-aligned and tabular.
- Selected row uses `inset 2px 0 var(--accent)` plus `--bg-selected`.
- `.data-table` is **not** flipped globally. New anatomy is opt-in via `.data-table.t2` to avoid regressions in unowned views.

### 3.1 Overview (U3)

```
┌ canvas ───────────────────────────────────────────────────────────────────────────────────────┐
│ ┌ D1 Rāśi ─────────────┐  ┌ D9 Navāṃśa  [Slot ▾ D9│Chandra│Dn] ┐  ┌ Key facts 312 ──────────┐ │
│ │                      │  │                      │  │ Lagna  Le 12°04′  lord Su in 9│ │
│ │   chart (M/L class)  │  │   chart              │  │ Moon   Ta 3 · Rohiṇī 2 (Mo)  │ │
│ │                      │  │                      │  │ Daśā   Ju › Sa › Me  Now      │ │
│ └ Lagna Le 12°04′ · lord Su in 9 · Moon Ta 3 ┘  └ caption ┘  │ Sunrise 06:12 (hinduGeometric │ │
│                                                              │  label: "Hindu geometric") │ │
│                                                              │ Tithi, vāra, nakṣatra, yoga,│ │
│                                                              │ karaṇa (birth pañcāṅga)     │ │
│                                                              └────────────────────────────┘ │
│ ┌ Grahas ─────────────────────────────────────────────────────────────────────────────────┐ │
│ │ Graha Rāśi Longitude Nakṣatra   Pada Lord House Owns Dignity  Karaka State D9          │ │
│ │ As    Le   12°04′07″ Maghā      4    Ke   1     —    —        —      —     Cn          │ │
│ │ Su …                                                                    (10 rows)     │ │
│ └──────────────────────────────────────────────────────────────────────────────────────────┘ │
│ ▸ Warnings (n) — moved to header popover; Overview keeps none                                   │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Grid.** `grid-template-columns: minmax(0,1fr) minmax(0,1fr) 312px` at ≥1280 content width. Below that, two columns: charts on top, facts below.
- **Chart side.** `clamp(324px, min(colWidth, 100dvh − 452px), 444px)` quantized to multiples of 12. At 1440×920 with the library open, both charts are ≥324 (class M), and in compact density the whole Grahas table is above the fold.
- **Slot 2** picker (`display.ui.overviewSlot2`): `'D9'` (default), `'moon'` (Chandra lagna: D1 rotated with Moon's sign as house 1, via the ChartView prop `reference="moon"`), or any varga. Keys: `v` then digits, `[` and `]` (registered through `useViewCommands`).
- **Planet table** (`table.planets`, frozen; `tr [data-graha]`; **td[0] keeps the English sign name** in English mode):
  - Columns and widths per the North Star: Graha 72, Rāśi 60, Longitude 88 (aligned on °), Nakṣatra 136, Pada 32, Lord 40, House 48 (`9 → 10` when the chalit bhava from `houses.chalit.bhavaOf` differs), Owns 48, Dignity 100 (colour only on Exalted/Debilitated, always with the word), Karaka 44, State 72 (R C Yd Vg Gd tags, 11/600 on `--bg-sunken`), D9 40.
  - The row order stays canonical, with a divider before Ra/Ke.
  - The **repetition** is removed: no per-row sign lord plus nakshatra lord plus the name twice.
  - Row hover sets the hover store, so the graha lights up in every chart.
  - The table `min-width` is the sum of the columns. The table never overflows; `.table-wrap` scrolls horizontally if it must.
- **Facts column (PanchangaBlock compact).**
  - The sunrise definition shows its human label ("Hindu geometric (disc centre, no refraction)") right next to the sunrise time. The default stays hinduGeometric.
  - "undefined (no sunrise)" becomes "— no sunrise at this latitude".
  - The ayanamsa shows the human name and value.
- **Remove dev strings.** No "§", no raw `LAHIRI`, no "Chart A (display §13.3)" titles. Citations move to code comments or `title` text that names a source in human form ("BPHS 7.26").

### 3.2 Vargas (U8)

- **Grid.** `repeat(auto-fill, minmax(296px, 1fr))`, gap 12. At 1440 with the library open there are 3 columns of about 376px, so every thumbnail is ≥ size class S and no chart text renders under 9 CSS px.
- **Tile.** The chart has no SVG title duplication. The single caption row (`.tile-foot`) holds the button `Enlarge D9` (aria-label kept exactly `Enlarge ${vargaTitle(k)}`; visible text "D9 Navāṃśa") plus badges.
  - Badges: experimental and unverified (`.badge-unverified`, frozen; only D5 D6 D8 D11 D81 D108 D144).
  - **Raw `method` ids are removed** from tiles.
- **Tile rendering.** `content-visibility: auto; contain-intrinsic-size: 296px 330px`, so off-screen tiles skip layout.
- **Enlarged dialog** (wide):
  - The chart at L/XL.
  - "Method: Parāśara standard" via `VARGA_METHOD_LABEL` in vargaNames.ts.
  - A per-varga graha table: sign, dignity in that varga (via `markersFor`), and vargottama.
  - For **D60**, a ṣaṣṭyaṃśa column (number 1–60, BPHS name, benefic/malefic) from a static name table in vargaNames.ts.
  - `[` and `]` step to the previous or next varga.
- **Viṃśopaka panel.** Title "Viṃśopaka bala" (frozen text) plus "out of 20".
  - Bars are 0–20 with ticks at 5, 10 and 15, on the ink ramp (never red or green).
  - Grades use human words.
  - "Contributions" uses a `t2` table. The scheme Segmented stays.

### 3.3 Daśās (U4)

```
┌ view bar slot: Daśā system [Vimśottarī | Yoginī | Aṣṭottarī | Cara (Jaimini)]  As of [2026-12-07] [Now] ┐
│ Year 365.2564 d (sidereal) · times IST +05:30 · birth-time sensitivity ±1 min ≈ ±2.9 d                  │
├ Timeline ───────────────────────────────────────────────────────────────────────────────────────────────┤
│ axis   1980        2000        2020   │Now     2040        2060        2080                            │
│ MD  Mo │ Ma │   Ra        │     Ju · 2016-05 ……   │ Sa …                                              │
│ AD                         ‖ Ju │ Sa │ Me ‖                                                           │
│ PD                             (only if median segment ≥ 6 px)                                         │
├ Running: Ju MD › Sa AD › Me PD — ends 14 Mar 2027 (97 d left)          [Now] outline, accent text 600  ┤
├ treegrid: Period · Start · End · Duration · Age at start ─────────────────────────────────────────────── ┤
```

- **Re-expand every 30 s.** Fixed: the auto-expansion of the current path runs only when (chart id, system, current-path ids at the as-of date) change, never on each `now` tick. Manual collapse is respected until the chart or system changes.
- **As-of date.** `<input type="date">` plus "Now" (`n`) and go-to-date (`g` focuses the input). The current path, the "Now" outline and "ends … (n d left)" use the as-of instant. It is local view state, kept by the Activity keep-alive.
- **Durations** use the adaptive formatter `fmtDuration` from `model/format.ts`: ≥1y "12y 4m", ≥1mo "4m 12d", ≥1d "12d 6h", <1d "6h 12m". Never "0y 0m 0d".
- **Seed sensitivity.** The header shows "±1 min birth time ≈ ±N d". N is computed in the renderer from the Moon's speed: Δdays ≈ (speed°/day ÷ 1440) / (13°20′) × total period of the first lord × year length. For non-nakshatra systems (Cara) it shows "depends on lagna/sign, not Moon".
- **Timeline (SVG, LOD).**
  - Rows: axis 24 (11/500), MD 28 (12/600), AD 24 (11/600), PD 20 (11/500).
  - A level renders only if its median visible segment is ≥6px. Segments under 2px merge into one `--ink-2` "dense" band, so there are no slivers.
  - Labels: ≥24px `Ju`, ≥96px `Ju · 2027-03`, ≥200px full name and range.
  - Fills alternate surface and sunken with a 1px subtle separator and radius 2.
  - The current chain gets a 1px accent outline and a "Now" label. The now line is 1px accent with a 6px caret. The single accent is used nowhere else.
  - Ticks use the first of {100y, 50y, 20y, 10y, 5y, 1y, 6mo, 3mo, 1mo} giving ≥64px spacing.
  - The timeline is `role="img"` with an aria-label summary. The treegrid is the accessible alternative. Segments are not tab stops.
- **Treegrid** (frozen: `role=treegrid`, `tr[aria-level][aria-expanded]`, `button.twisty`, level 5 present):
  - Twisty hit area 24×24.
  - Keys: ←/→ collapse/expand or parent/child, ↑/↓ rows, Home is the birth row, Enter zooms the timeline to the row.
  - Rows MD 28, others 24.
  - Virtualize only above 400 visible rows. The golden path stays under that.
- **"Daśā system" tablist.** Keep the name and the tab labels Vimśottarī, Yoginī, Aṣṭottarī and Cara (Jaimini). Use `Tabs variant="sub"` (U1 component).

### 3.4 Pañcāṅga (U5)

```
┌ [‹ Prev] [ 2026-12-07 ] [Next ›] [Today]   Place [Home: Bengaluru ▾]   times in IST +05:30 ┐
├ Five limbs ─────────────────────────────────────┬ Sun & Moon ───────────────────────────────┤
│ Tithi    Śukla Ṣaṣṭhī   until 14:22 → Saptamī   │ Sunrise 06:31  Sunset 17:54 (Hindu geom.) │
│          ⚑ kṣaya tithi today                     │ Moonrise 11:02 Moonset 23:40              │
│ Vāra     Monday (Somavāra)                       │ Next sunrise 06:32                         │
│ Nakṣatra Śravaṇa until 09:10 → Dhaniṣṭhā         ├ Kālams ───────────────────────────────────┤
│ Yoga     …                                       │ Rāhu 07:56–09:21  Yama …  Gulika …         │
│ Karaṇa   …                                       │ Abhijit 11:50–12:35                        │
│ Māsa     Mārgaśīrṣa (adhika) · kṣaya follows     ├ Horā (24) compact grid ───────────────────┤
```

- **Place default** order: `display.home.place` (new setting, U1 schema) if set, else the birth place. "Set as home" is a link beside the picker (`PlaceSearch` from U7, used read-only).
- **Date and place persist** across tab switches (Activity) and across sessions (sessionStorage key `jyotish.ui.panchanga.v1`). Keys: `,` and `.` step a day (Shift ×7), `n` today, `g` date.
- **Flags.** `kshaya`, `adhika` and `kshayaFollows` are shown as text tags (caution tone, words always). Items the engine provides but the view omits today are added.
- **Sunrise definition.** Human label, never the raw enum. `p.ayanamsaMode` gets its human label.
- **Stale-while-revalidate.** While `dayPanchanga` is in flight, the previous day stays visible at 60% opacity with an inline "Updating…" only after 150 ms.

### 3.5 Transits (U5)

- **Header.** Date-time input plus "Now", observer place (defaults to home place, then birth place), and the zone label.
- **Chart.** D1 with the transit overlay (ChartView `transit` prop, rendered by U2):
  - Natal tokens on top and transit tokens below a 1px dashed `--border-default` separator.
  - Transit tokens are weight 500 `--text-secondary` with a 4px hollow-ring prefix. No teal.
- **Overlay is never dropped on recompute.** The view keeps the last transit `ChartResult` until the new one resolves (stale-while-revalidate) and ignores out-of-order responses with a request sequence number.
- **Gochara table.** Columns: graha, transit sign and degree, house from Lagna, house from Moon, **BAV** (the natal bindus of that planet in the transit sign), **SAV** (sign), **kakṣyā** (which 3°45′ kakṣyā, its lord, and whether that lord contributed a bindu, from `ashtakavarga.prastara`), R/C state.
  - These are renderer lookups over natal data, not new astrology.
- **Nakṣatra wheel** (moved to U5):
  - One tab stop with roving focus.
  - Label collision handling: `spreadRingLabels` with a minimum separation scaled to the font, plus leader lines when the separation exceeds 4°.
  - Ring text at ≥10px.

### 3.6 Aṣṭakavarga (U6)

- **BAV grid** per the North Star:
  - Rows Su…Sa, a 2px rule, then SAV.
  - Columns are 12 signs, or houses from Lagna via a Segmented toggle (signs/houses), then Σ.
  - Cells 34×28 (24 compact). Values 13/500 tabular on the ink ramp: the value maps to a background step 1–5 with text in primary.
  - The Lagna column has a 2px `--lagna` top bar.
- **Σ integrity.** The totals 48, 49, 39, 54, 56, 52, 39 and 337 show the value plus a check symbol (an SVG symbol, not ✓). A mismatch shows `--negative` plus a warning symbol and the tooltip "Expected 48: data integrity error".
- **SAV chart form.** Uses ChartView. Its contract is frozen: `g.av-numbers text.av-num`, `svg > title` starting "SAV". Bands A/B/C are shown with the ink ramp and a legend, not colours.
- **Prastara drill-down.** Click a BAV row to get an 8×12 dot matrix: filled 5px dots in `--text-primary`, absent as rings in `--border-control`, with kakṣyā lords as row labels.

### 3.7 Strength (U6)

- **Shadbala bars** per North Star §6.11.4:
  - Row 28. Columns: graha, stacked bar, total rūpas, required, ratio (`1.14×`), rank.
  - Segments (Sthāna, Dig, Kāla, Ceṣṭā, Naisargika, Dṛk) use ink steps 8, 6, 4, 3, 2, 1, with 1px border-control outlines, a 2px surface gap and a legend.
  - Negative Dṛk is a hatched deduction drawn leftward from the stack end.
  - Domain is `[min(0, Σneg), ceil(max(Σpos, required))]`.
  - Required minimum is a 1×14 `--text-primary` tick.
  - Ratio ≥1 shows primary plus a check symbol; <1 shows negative text. Bars are never red or green.
- **Rank** by ratio (1–7), with ties shown as "=3".
- **Conventions strip.** One line of chips: required minimums source, whether Ra/Ke are included, the Dṛk convention, and the Bhāva bala system. Taken from the CalcSettings snapshot.
- **Profiles.** A segmented control for the strength components shown (the summary is the default). It is visibility only; numbers never change.
- **Bhāva bala** uses the same bar anatomy.

### 3.8 Jaimini (U6)

- **Karakas table.** Key column AK…DK in human form ("AK · Ātmakāraka"). The scheme is stated (7 or 8).
  - A vacant role reads "— (none in 7-kāraka scheme)", not blank.
  - Ties are shown with a "tie" tag where the engine reports them. If it doesn't, ties go to Later.
- **Kārakāṃśa.** The AK's D9 sign is shown as a fact row and marked in a D9 mini-chart via the ChartView selection API.
- **Arūḍhas and special lagnas** tables.
  - Sunrise elapsed reads "1 h 12 min after sunrise (3.0 ghaṭī)", or "— no sunrise".
  - No raw "undefined".
- The **charts** keep `figure.chart` for the e2e `verifyCharts`.

### 3.9 Settings (U8)

```
┌ ← Back to chart                          Settings                     [⌕ Find a setting] ┐
├ Settings section (vertical tablist) ┬ Display ───────────────────────────────────────────┤
│ Appearance                          │ Chart degrees      [None ▾]            ● modified ↺ │
│ Display                             │   Show degrees next to each graha in charts.        │
│ Names & formats                     │ Marker order       …                                │
│ Calculation: Core                   │ ▸ Technical: display.labels.chartDegrees            │
│ Calculation: Daśā                   │                                                     │
│ Calculation: Pañcāṅga …             │ Disputed settings carry a "Disputed" chip + source  │
└─────────────────────────────────────┴─────────────────────────────────────────────────────┘
```

- **Tablist name** is "Settings section" (frozen) and includes a "Display" tab (frozen). Appearance holds theme, density, chart style, label language and orientation aids.
- **Each item** shows:
  - The human label and a one-line help.
  - The control.
  - A "modified" dot plus a reset-to-default button.
  - A `Disputed` chip with its source.
  - The key path and spec cite, but only inside a collapsed "Technical" disclosure. They are never in the main label.
- **Find a setting** filters across sections, with match highlighting.
- **maxAgeYears.** The UI maximum becomes **250**, matching the engine (`num(1, 250, true)`). Today it is 360, which allows values that fail with INVALID_SETTINGS.
- **Enum options** for ayanamsa, node, house system and sunrise come from `model/format.ts` labels, so the status bar, header and Settings never disagree.

### 3.10 Birth form (U7)

- **Fields.** The ids are frozen: `#bf-name`, `#bf-place-input`, `#bf-tz`, `#bf-lat`, `#bf-lon`, `#bf-date`, `#bf-time`. So are the buttons "Compute chart" and "Cancel", the `Keep …` button, and the DST dialogs (`This local time occurred twice` / `did not exist`, `.choice-list button`, `button.choice`).
- **Layout.** Two columns at ≥900px: identity and time on the left, place and zone on the right. Labels sit above inputs, inputs are 28px, and the echo line under each field is sm tertiary.
- **Date** accepts `1980-03-15`, `15 Mar 1980`, `15/03/1980` and `03/15/1980`. Slashed forms are ambiguous, so they are resolved by a `format.dateOrder` setting and echoed with the weekday: "Saturday, 15 March 1980".
- **Time** accepts `06:45`, `06:45:00`, `6:45 am`, `6.45 pm` and `06:45:00.5` (fractional seconds pass through if `validate.ts` allows them, otherwise an explicit message). It echoes "06:45:00 IST (+05:30)".
- **Latitude and longitude** accept decimal or DMS (`13°05′N`, `13 5 N`, `80 17 E`), with a sign-from-hemisphere echo.
- **Zone, offset and LMT.** The fixed-offset prefill comes from the zone's offset **at the entered date**, not a constant +05:30. LMT shows a tag plus the computed LMT offset.
- **Place typeahead.**
  - Fix stale Enter: Enter picks the active option **only if it belongs to the current query's results**. While a search is pending, Enter waits for it.
  - Arrow navigation.
  - The result row shows name, admin and country, the zone, and the population tier.
- **Dirty state.** The form registers with `useDirtyGuard`.
- **Edit flow.** Editing a saved chart shows "Update ‘X’" vs "Save as new chart" on compute. No silent overwrite and no unsaved orphan id.
- **India historical offsets.** Dialog copy names the offset sources (e.g. "IST +05:30" vs "wartime +06:30") in plain words.

### 3.11 New surfaces in scope

- **⌘K command palette (U1).**
  - A dialog with aria-label "Command palette", 640 wide, top 15vh, radius lg, e3.
  - It contains a `combobox` input plus a `listbox`. Rows are 32px; up to 9 are visible.
  - Groups: Charts (library fuzzy by name, place, date), Views (8), Commands (New chart, Edit birth data, Save, Delete chart with confirmation, Help, Keyboard shortcuts), Display (Chart style N/S/E, Label language, Theme: System/Light/Dark/HC light/HC dark, Density, Degrees on chart), plus view-registered commands (`useViewCommands`).
  - Shortcuts are right-aligned `kbd`. Matching uses fuzzy subsequence with a word-start bonus and `useDeferredValue` filtering.
- **Shortcuts overlay (`?`, U1).** Generated from the `keymap.ts` table, grouped by scope.
- **Inspector (U3)** per §2.1. Sections:
  - Summary.
  - Classical facts: lordships, dignity, nakṣatra and lord chain, house rāśi→chalit, aspects given and received from `dignity`/aspects data, avasthās, kāraka, D9.
  - With no selection: Lagna, Lagna lord, Moon, and the running daśā.
  - "Copy facts" copies plain text.

---------------------------------------------------------------------------------------------------

## 4. Chart rendering spec (U2)

**Coordinates.** Keep `viewBox="0 0 400 400"` with the frame at 10..390. All of these stay valid unchanged: `model/geometry.ts`, the e2e polygons NORTH/SOUTH/EAST, the NORTH_NUM anchors with ±0.6 tolerance, and the South lagna slash `[x, y+22, x+22, y]` exact to 1e-6.

**Size layer.**
- A `ResizeObserver` on `figure.chart` gives the CSS side `s`. The container is quantized to `s = 12·floor((min(w,h)−16)/12)`.
- `k = 400/s` converts user units per CSS px. Font tokens are specified in CSS px and converted: `fUser = fCss·k`.
- Size classes by `s`:

  | Class | s | Abbreviation | Degree | Sign number | Minimum font | Markers |
  |---|---|---|---|---|---|---|
  | XS | <216 | 10/600 | hidden | 9/500 | 9 CSS px (10 at DPR 1) | R |
  | S | 216–323 | 11/600 | tooltip only | 9/500 | 9 CSS px (10 at DPR 1) | R C |
  | M | 324–443 | 12/600 | `14°` 10/400 | 10/500 | 10 | R C ↑ ↓ |
  | L | 444–599 | 13/600 | `14°22′` 11/400 | 11/500 | 10 | R C ↑ ↓ |
  | XL | ≥600 | 14/600 | `14°22′` 12/400 | 12/500 | 11 | R C ↑ ↓ |

  - The degree column obeys `labels.chartDegrees` (default stays `'none'`). When set, the class rule caps the precision.
  - The packer (`layout.ts`) gets `fontMax`/`fontMin` in user units derived from the class, replacing the constants 13 and 9.
  - The overflow badge (`g.badge-btn`) stays the fallback.
- **Before the first measurement** (SSR or a hidden tab), assume class M.

**Strokes and snapping.**
- One `<path class="lines-ortho">` holds all orthogonal internal lines, with `shape-rendering: crispEdges`.
- One `<path class="lines-diag">` holds the North diagonals and East corner diagonals, with `geometricPrecision`.
- `<rect class="frame">` uses `--chart-frame`. All lines use `--chart-line`, 1 CSS px, `vector-effect: non-scaling-stroke`.
- **Dimension-aware snapping**, applied only to ortho lines and the frame (never to polygons, the slash, or e2e-checked anchors):
  - `scale = s·dpr/400` device px per user unit.
  - For an odd device width: `u' = (floor(u·scale)+0.5)/scale`. For an even width: `u' = round(u·scale)/scale`.
  - Re-snap on a DPR change via `matchMedia('(resolution: Xdppx)')`.

**Text.**
- No `dominant-baseline`. **The `x`/`y` attributes keep their semantic anchors** (the label left edge and vertical centre for `text.lbl-text`, the sign-number anchor, the AV-number centre). The baseline is applied with a numeric `dy = snap(cy + 0.364·F) − cy` in user units.
  - This keeps the e2e geometry readers valid.
- `g.lbl` also gets `data-cx`, `data-cy` and `data-w` (user units). The e2e prefers them (U2 updates `lib/charts.mjs`).
- **Token anatomy:** `Abbr [markers] U+2009 degree`.
  - Abbr: weight 600, `--text-primary`. "As" uses `--lagna`.
  - Markers are superscript at 0.68em, weight 600, `--text-secondary`, with an absolute raise `dy = −0.42·0.68·F` and the matching reset.
  - The marker **order** is fixed: R, then C. Exalted/debilitated are `↑`/`↓` drawn as an SVG `<use href="#sym-up">`, **not text**, because the e2e bans ↑↓℞ as glyphs.
  - Degree: 0.85em, weight 400, `--text-secondary`, tabular.
- **Secondary points** (Md, Gk, HL, GL, AL, A2…, UL): weight 500, `--text-tertiary`, 0.85×.
- **Transit tokens:** weight 500, `--text-secondary`, with a 4px hollow-ring prefix.
- **Cell order:** As first, then by ascending longitude (the `order` setting keeps its canonical option).

**Layer order:**
1. Cell fills (state).
2. Aspect hatch.
3. Lines and frame.
4. Lagna marks.
5. Sign/house numbers (`--text-tertiary`).
6. Tokens.
7. Lagna-lord underline and Chandra ring.
8. Focus ring.

**Orientation aids** (new display keys, default on):
- Lagna-lord token: 2px `--lagna` underline. In vargas, it is the varga lagna's lord.
- Chandra ring: a hollow 1px `--text-secondary` circle, r = 3 CSS px, at the top-left inset of the Moon's cell label region.
- Caption (`figcaption`, sm `--text-secondary`), e.g. `Lagna Le 12°04′ · lord Su in 9 · Moon Ta 3`. Shown at M and above, hidden on Vargas thumbnails.

**Styles.**
- **North:** fixed houses with sign numerals; house 1 has a 1px inner `--lagna` stroke; no fill.
- **South:** the fixed sign grid plus the lagna slash `line.lagna-mark` (exact coordinates unchanged), in `--lagna` 1.5px. The centre block holds the caption at L/XL.
- **East:** **no lagna fill** (it collided with hover and highlight). The lagna cell gets a 1px inner `--lagna` stroke. The centre cell holds the caption at 0.85×.

**States** (the old `--c-hl` collisions are removed):
- Hover: `--bg-hover` fill.
- Selected: `--bg-selected` plus a 1px inner accent stroke, done with a clipPath.
- Aspected by the selected graha: a 45° hatch `<pattern>` (1px `--chart-hatch` lines at 6px pitch) plus a small aspect glyph in the cell corner.
- Focus-visible on a house or label: a 2px inner accent ring clipped to the house. Labels get a 2px ring around their box.
- The current halo and arrow effects are removed.

**Interaction and performance.**
- Every child node has `pointer-events: none`. One delegated pointer listener on `<svg>` hit-tests in JS: token boxes first, then point-in-polygon.
- `rect.hit` elements remain for the e2e (width = label width + 4) but are inert.
- Hover writes to the U1 hover store (`useSyncExternalStore`) and sets `data-hover-sign` / `data-hover-point` on the `<svg>`. CSS rules paint the states, so **hover causes zero React commits**.
- Keyboard: one tab stop per chart. ←/→ move between houses in bhava order, ↑/↓ between grahas, Enter/Space select (`aria-pressed`), Esc clears.
- `aria-label` per house: "House 9, Aries: Jupiter 12 degrees 4 minutes, retrograde".

**Frozen DOM contract:**
- `figure.chart.chart-{north|south|east}[data-varga][data-chart-id]`
- `g.lbl[data-kind="natal"][data-point]` > `text.lbl-text` (x, y) + `rect.hit`
- `text.sign-num` (x, y anchors)
- `line.lagna-mark` (South)
- `g.badge-btn`
- `g.av-numbers text.av-num`
- `svg > title` (AV form starts with "SAV")
- `figure.chart svg` exists

**ChartView prop contract** (U1 adds stubs, U2 implements):
- `reference?: 'lagna' | 'moon'` (Chandra lagna: rotate so the Moon's sign is house 1 / the lagna marker).
- `caption?: boolean`
- `highlightSigns?: readonly number[]` (used for kārakāṃśa)
- The existing props keep their meaning: `title`, `subtitle`, `footer`, `compact` (now means "thumbnail: no caption, degrees off"), and `transit`.

---------------------------------------------------------------------------------------------------

## 5. Keyboard map

The single table is `src/renderer/src/shell/keymap.ts`. A vitest fails on a duplicate binding within a scope. Plain letters are inert while a text field, select or contenteditable has focus.

| Scope | Key | Action | Owner |
|---|---|---|---|
| Global | ⌘K | Command palette | U1 |
| | ⌘N | New chart (dirty guard) | U1 |
| | ⌘E | Edit birth data | U1 |
| | ⌘S | Save chart, or "Update / Save as new" when editing | U1 / U7 |
| | ⌘, | Settings | U1 |
| | ⌘1–⌘8 | Workspace views (dirty guard). Reassigned to chart tabs when tabs land (Later). | U1 |
| | ⌥⌘I | Inspector toggle | U1 |
| | ⌃⌘S | Library toggle | U1 |
| | ⌘L | Focus library filter | U1 / U7 |
| | ⌘D | Density toggle | U1 |
| | ? | Shortcuts overlay | U1 |
| | Esc | Close the topmost layer; else clear the chart selection | U1 |
| Chart (no text focus) | 1–8 | Workspace views | U1 |
| | s | Cycle chart style N→S→E | U1 |
| | d | Degrees on chart (none ↔ deg) | U1 |
| | v + digits (↵ or 600 ms) / [ / ] | Varga in slot 2 (Overview) or the enlarged varga (Vargas) | U3 / U8 |
| | ← → / ↑ ↓ / ↵ Space / Esc | House roving / graha focus / select / clear | U2 |
| Daśās | n / g | As-of now / focus the as-of date | U4 |
| | ← → ↑ ↓ / Home / ↵ | Treegrid navigation / birth row / zoom timeline to row | U4 |
| Pañcāṅga | , / . (⇧ ×7) / n / g | Previous / next day / today / date | U5 |
| Transits | , / . (⇧ ×7) / n | Step a day / now | U5 |
| Aṣṭakavarga | b | Toggle signs/houses columns | U6 |
| Palette / menus | ↑ ↓ / ↵ / Esc / ⌘↵ | Move / run / close / run and keep open | U1 |

The menu has no reload: ⌘R does nothing in packaged builds. ⌘W keeps the windowMenu close role.

---------------------------------------------------------------------------------------------------

## 6. Renderer performance techniques

| # | Technique | Package | Budget / measurement |
|---|---|---|---|
| P1 | Keep-alive visited views with React 19 `<Activity>`; wrap tab switches in `startTransition` | U1 | Revisited tab paint ≤100 ms; first visit ≤250 ms (`performance.mark('tab:<id>')` in TabContent, logged by the e2e shell step, asserted ≤500 ms on CI) |
| P2 | Hover and selection external store (`useSyncExternalStore`, per-chart selector) plus CSS `data-hover-*` attributes on `<svg>` | U1 store, U2 consumer | Hover = 0 React commits; ≤1 frame |
| P3 | Layout cache: `WeakMap<ChartResult, Map<key, LayoutResult>>`, keyed by style · varga · size class · label mode · order · fonts-ready epoch | U2 | Style switch on Overview ≤150 ms; Vargas re-layout ≤300 ms |
| P4 | measureText at 100px plus linear scale, `Map` cache, tabular digits computed | U2 | ≤1 canvas call per distinct string |
| P5 | Varga tiles `content-visibility: auto` plus `contain-intrinsic-size`; enlarged chart rendered only while the dialog is open | U8 | Vargas first paint ≤300 ms |
| P6 | `memo` on PlanetTable rows, treegrid rows and AV cells, with stable props (no inline objects); view models via `useMemo` keyed on chart identity and the display slice | all | — |
| P7 | NowProvider ticks on minute boundaries and pauses when hidden; Dasha auto-expand not tied to the tick | U1 / U4 | No periodic commits in hidden tabs |
| P8 | Transits and Pañcāṅga stale-while-revalidate with request sequence numbers; no blank state on recompute | U5 | — |
| P9 | `setDisplay` updates state immediately and persists through `saveSettings` after 300 ms idle (coalesced patch) | U1 | One IPC per burst |
| P10 | Startup: `show:false` + `ready-to-show`; theme background from main; synchronous `applyTheme`; charts lay out after `useFontsReady` with a skeleton (never wrong metrics) | U1 / U2 | No light flash in dark; first chart ≤1.5 s |
| P11 | CSS: `contain: layout paint` on panels; no `backdrop-filter`; transitions on opacity and transform only | U1 | — |
| P12 | Dasha timeline LOD and merged slivers; treegrid windowing above 400 rows | U4 | Expanding to level 5 ≤100 ms |
| P13 | Palette filtering uses `useDeferredValue`; library list `memo` | U1 / U7 | Typing stays at 60 fps |

---------------------------------------------------------------------------------------------------

## 7. Work packages

### 7.0 Process

1. **U1** lands alone (serial).
2. **U2–U8** then run in parallel, seven agents in separate worktrees.
3. **U9** integrates (serial, small).

**Ownership.** After U1, each file below has exactly **one** owner. A package may **import** any file but **edit** only files it owns plus new files under its own prefixes. Changes needed in another package's file go into `docs/spec/redesign/<Ux>-requests.md` for U9.

**Shared-file freeze.** These files are frozen after U1; only U9 may touch them:
- src/shared/constants.ts
- src/engine/settings.ts
- src/renderer/src/state.tsx
- src/renderer/src/components/ui.tsx
- src/renderer/src/model/format.ts
- src/renderer/src/model/names.ts
- src/renderer/src/model/time.ts
- src/renderer/src/theme.ts
- src/renderer/src/model/tokens.ts
- src/renderer/src/styles/{index,tokens,base,shell,controls,tables}.css
- src/renderer/src/shell/*
- test/e2e/e2e.mjs
- test/e2e/lib/harness.mjs
- test/e2e/lib/fonts.mjs
- docs/spec/display.md

`src/shared/types.ts` is the exception: during the parallel phase **U7 alone** may make additive edits to `ChartSummary` in it.

**Spec docs.** Each package writes its display-spec delta to `docs/spec/redesign/<Ux>.md`. U9 folds them into display.md.

**Verification for every package:**
- `npm run typecheck && npm run lint && npx vitest run`
- `E2E_SHOTS_DIR=$TMPDIR/e2e-<Ux> npm run e2e` (U1 adds this env override). Packages must not write `docs/screenshots/`; only U9 refreshes them.
- E2E PASSED with 0 failures and 0 console errors.

**Helpers U1 adds for every package:**
- `verifyNoDevStrings(ctx)` in harness: the visible text of the current view has no `§`, `LAHIRI`, `undefined`, `NaN` or `[object`.
- `verifyNoOverflow(ctx)` (kept).

### U1 — Design system, shell, contracts (lands first; one agent)

**Owns (edit):**
- `src/renderer/src/App.tsx` (reduced to providers plus `<AppShell/>`)
- New `src/renderer/src/shell/`: AppShell.tsx, Toolbar.tsx, ChartHeader.tsx (moved from Overview.tsx), ViewBar.tsx, StatusBar.tsx, CommandPalette.tsx, ShortcutsSheet.tsx, HelpDialog.tsx, ChartStyleDialog.tsx, commands.ts, keymap.ts, TabContent.tsx (Activity keep-alive), SettingsRoute.tsx
- **Stubs handed to later owners:** shell/Library.tsx (to U7) and components/Inspector.tsx (to U3)
- `state.tsx`: hover store, `useDirtyGuard`, `useViewCommands`, `useViewBarSlot`, announce fix, minute NowProvider, coalesced `setDisplay`
- `theme.ts`, `model/tokens.ts`, `main.tsx`, `measure.ts` (font string, cache API), `components/ui.tsx`
  - New or updated components: Button, IconButton, Kbd, Tooltip, Popover, `Tabs variant="sub"`, Dialog focus/Esc fixes, Deg (spoken aria-label), Nm `lang`, Skeleton, Toast
- `components/ErrorBoundary.tsx`
- New `model/format.ts`: `ayanamsaLabel`, `nodeLabel`, `houseSystemLabel`, `sunriseLabel`, `fmtDuration`, `fmtDegree` (thin spaces, tabular); `model/names.ts`; `model/time.ts`
- `styles.css` split into `styles/index.css` (imports in fixed order), `tokens.css`, `base.css`, `shell.css`, `controls.css`, `tables.css`
- **Mechanical moves** (no restyling) of existing rules into per-package files, which U1 creates and hands over:
  - `styles/chart.css` (U2)
  - `styles/views/overview.css` (U3)
  - `views/dashas.css` (U4)
  - `views/panchanga.css` and `views/transits.css` (U5)
  - `views/ashtakavarga.css`, `views/strength.css` and `views/jaimini.css` (U6)
  - `views/birthform.css` and `views/library.css` (U7)
  - `views/vargas.css` and `views/settings.css` (U8)
  - Each view root gets a class (`.view-overview`, …) and every rule in a `views/*.css` file is scoped under it.
- `src/main/index.ts`: hiddenInset, ready-to-show, theme background plus `?theme=` query, role-based Menu without reload
- `src/shared/types.ts`, `src/shared/constants.ts`, `src/engine/settings.ts`: the new DisplaySettings keys and schema
- `src/renderer/src/mock/*` (if the shell needs it)
- `package.json`: add `@fontsource-variable/inter`; remove `@fontsource/noto-serif*`; update the lockfile
- `test/ui/tokens.test.ts`; new `test/ui/keymap.test.ts`, `test/ui/format.test.ts`, `test/ui/css-scope.test.ts`
- `test/e2e/*` refactor (below)
- `docs/spec/display.md` §3 and §11

**New DisplaySettings keys** (all defaulted, so `upgradeDisplaySettings` fills them; `schemaVersion` stays 1):
- `ui: { density: 'comfortable'|'compact' = 'comfortable'; libraryOpen = true; inspectorOpen = false; overviewSlot2: VargaKey|'moon' = 'D9' }`
- `chartAids: { lagnaLordUnderline = true; moonRing = true; caption = true }`
- `home: { place: { name: string; lat: number; lon: number; zone: string } | null = null }`, with a validator for the shape
- `format.dateOrder: 'dmy'|'mdy' = 'dmy'`

Minimal settingsMeta entries for the new keys go in so Settings shows them. U8 polishes them later.

**e2e refactor (behaviour-preserving first, then shell changes).**
- `test/e2e/e2e.mjs` becomes the driver: launch, a step list in today's order, and the report.
- `lib/harness.mjs`: check, fail, shot, step, openTab, setStyle, setMode, setTheme, `E2E_SHOTS_DIR`, verifyNoOverflow, verifyNoDevStrings.
- `lib/fonts.mjs`: verifyFonts. The regex becomes `/^"?(Noto |Inter)/`; NOT_IN_CMAP is kept.
- `lib/charts.mjs` (to U2): NORTH, SOUTH, EAST, NORTH_NUM, verifyCharts, verifySavChart, verifyTable.
- `steps/*.mjs`, each exporting `run(ctx)`:
  - boot, help, shell (U1)
  - new-chart, library, dst (U7)
  - overview (U3)
  - vargas, settings (U8)
  - dashas (U4)
  - panchanga, transits (U5)
  - ashtakavarga, strength, jaimini (U6)
- First commit: pure split with an identical check count. Then U1's changes:
  - **setTheme** drives ⌘K ("Theme: Light" / "Theme: Dark") instead of `.theme-pick select`.
  - **The dark-theme check** asserts body bg `rgb(17, 17, 16)` (was ≠ rgb(246,239,223)), and the light check asserts `rgb(246, 244, 239)`.
  - **Settings** opens via the toolbar button "Settings" instead of `openTab('Settings')`; the step still waits on `.tab-panel` inside the settings route.
  - **New `steps/shell.mjs`:**
    - ⌘K opens the palette; typing "Vargas" then ↵ switches the view.
    - `?` opens the shortcuts sheet and Esc closes it.
    - Focus returns to the opener.
    - At a 880px viewport the library is reachable through ☰.
    - Dark-theme cold boot has no light flash: reload with theme dark set, then screenshot the first frame, comparing `document.body` bg at `DOMContentLoaded`.
    - Logs tab-switch timings.

**Acceptance:**
1. Every existing e2e check passes, with the same count plus the new shell checks; 0 console errors.
2. No `--c-*` var is used in U1-owned files. Legacy aliases exist for the others.
3. Tokens tests pass for all four palettes as in §1.2.
4. Dark cold start shows no light frame, and the window background equals the canvas.
5. Hover store, dirty guard, `useViewCommands`, `useViewBarSlot` and the ChartView prop stubs (`reference`, `caption`, `highlightSigns`, accepted and passed through) exist and are typed.
6. ⌘R does not reload in a packaged build (`npm run e2e:packaged` smoke: press Meta+R, the chart header remains).
7. The keymap test passes (no duplicates).
8. The CSS scope test passes.
9. App.tsx is ≤120 lines.

### U2 — Chart renderer

**Owns:**
- `components/ChartView.tsx`
- `model/geometry.ts`, `model/layout.ts`, `model/labels.ts`, `model/interaction.ts`
- `styles/chart.css`
- New `model/chartScene.ts` (size classes, snapping, baselines, hit-test) and `components/chartSymbols.tsx` (SVG symbol defs: up, down, check, warn, aspect)
- `test/ui/geometry.test.ts`, `layout.test.ts`, `interaction.test.ts`; new `test/ui/chartScene.test.ts`
- `test/e2e/lib/charts.mjs`
- `docs/spec/redesign/U2.md`

**Deliver:** all of §4.

**e2e:**
- `lib/charts.mjs` reads `data-cx`, `data-cy` and `data-w` when present, falling back to `x`, `y` and `rect.hit`.
- Add a check that every rendered `text` in `figure.chart` has a computed font size ≥9 CSS px (`getBoundingClientRect`-based, via `getComputedStyle` × CTM).
- Add a check that no `[dominant-baseline]` attribute exists.
- Polygons, NORTH_NUM and the slash expectations are unchanged.

**Acceptance:**
1. verifyCharts and verifySavChart pass for N, S and E in English, IAST and Devanagari, on Overview, Vargas, Jaimini, Transits and AV.
2. Minimum rendered chart font ≥9 CSS px (≥10 at DPR 1 for S and above).
3. One crisp ortho path plus one diagonal path per chart; non-scaling 1px strokes.
4. Hover causes 0 React commits (unit test with a React Profiler `onRender` counter in jsdom).
5. The size-class table is unit-tested (`chartScene.test.ts`), and snapping is unit-tested for DPR 1 and 2.
6. Markers render as SVG symbols, and the R/C order is fixed.
7. East has no lagna fill.
8. No `--c-*` in owned files.

### U3 — Overview, planet table, birth pañcāṅga block, inspector

**Owns:**
- `views/Overview.tsx`
- `components/PlanetTable.tsx` (keep the `useLongitudeFormatter` export signature: Jaimini and Transits import it)
- `components/PanchangaBlock.tsx` (keep the `panchangaTimeFormatter` export: Panchanga imports it)
- `components/Inspector.tsx`
- `styles/views/overview.css`
- `test/e2e/steps/overview.mjs`
- New `test/ui/planetTable.test.ts`
- `docs/spec/redesign/U3.md`

**Deliver:** §3.1 and the Inspector from §3.11.

**e2e (steps/overview.mjs):**
- Keep the verifyTable contract (`table.planets tbody tr [data-graha]`, td[0] contains the English sign).
- Add: with the inspector closed at 1440×920 in compact density, the last Grahas row bottom ≤ the `.workspace` client bottom (no fold).
- Add: slot picker → "Chandra" renders `figure.chart[data-chart-id="ov-moon"]` whose house-1 sign equals the engine Moon sign.
- Add: clicking the Ju row then ⌥⌘I makes the inspector show "Jupiter".
- `verifyNoDevStrings('overview')`.

**Acceptance:**
1. Chalit `→` appears exactly for bodies whose `houses.chalit.bhavaOf` differs from the rāśi house (unit test).
2. Column widths per §3.1.
3. Colour appears only on Exalted/Debilitated.
4. Sunrise human label shown.
5. No "§" or raw enums.

### U4 — Daśās

**Owns:**
- `views/Dashas.tsx`, `components/Dasha.tsx` (keep the `CurrentDasha` export used by Overview, props unchanged; `dashaZone` export kept)
- `model/dasha.ts`
- `styles/views/dashas.css`
- New `components/DashaTimeline.tsx` (optional split)
- New `test/ui/dasha.test.ts`
- `test/e2e/steps/dashas.mjs`
- `docs/spec/redesign/U4.md`

**Deliver:** §3.3.

**e2e:**
- Keep the treegrid drill to level 5 and the system tabs.
- Add: after a manual collapse of the auto-expanded current MD, wait 31 s (or call the exposed `window.__now.tick()` test hook from U1's NowProvider in dev/e2e mode) and assert it stays collapsed.
- Add: set the as-of date to 2000-01-01 and assert the "Running" line changes and contains no "0y 0m 0d".
- Add: no timeline segment rect narrower than 2 CSS px.

**Acceptance:**
1. Re-expand bug fixed (unit test on the expansion reducer).
2. `fmtDuration` used everywhere.
3. LOD thresholds unit-tested.
4. Sensitivity line present for Vimśottarī, Yoginī and Aṣṭottarī.
5. Single accent use.
6. Twisty hit area ≥24px.

### U5 — Pañcāṅga, Transits, Nakṣatra wheel

**Owns:**
- `views/Panchanga.tsx`, `views/Transits.tsx`
- `components/NakshatraWheel.tsx`, `model/wheel.ts`
- `styles/views/panchanga.css`, `styles/views/transits.css`
- New `model/gochara.ts` (BAV, SAV and kakṣyā lookups over natal data)
- `test/ui/wheel.test.ts`; new `test/ui/gochara.test.ts`
- `test/e2e/steps/panchanga.mjs`, `test/e2e/steps/transits.mjs`
- `docs/spec/redesign/U5.md`

**Deliver:** §3.4 and §3.5. Uses `display.home.place` (U1) and `PlaceSearch` (U7, import only; its props are frozen).

**e2e:**
- Keep "tab rendered content" and verifyCharts on Transits.
- Add for Pañcāṅga: press `.` and assert the date advanced by 1; switch tabs and come back, and the date is preserved; the text contains no "hinduGeometric" or "undefined".
- Add for Transits: change the date and assert that while pending, transit `g.lbl[data-kind="transit"]` count stays > 0; after resolve, the count is 9 (or the configured count); the gochara table has BAV/SAV columns whose SAV sum over the 12 signs is 337 (sanity).

**Acceptance:**
1. Stale-while-revalidate with sequence guard (unit test of the reducer).
2. Kakṣyā lookup unit-tested against a hand-checked fixture.
3. Wheel: one tab stop; no overlapping labels at 400px (`spreadRingLabels` test).
4. Flags shown as words.

### U6 — Aṣṭakavarga, Strength, Jaimini

**Owns:**
- `views/Ashtakavarga.tsx`, `views/Strength.tsx`, `views/Jaimini.tsx`
- `model/ashtakavarga.ts` (its exports are imported by ChartView: `savBand`, `SAV_BAND_LEGEND` and the existing names stay)
- `styles/views/{ashtakavarga,strength,jaimini}.css`
- New `components/StrengthBar.tsx`, `components/AvGrid.tsx`
- New `test/ui/strength.test.ts`, `test/ui/avgrid.test.ts`
- `test/e2e/steps/{ashtakavarga,strength,jaimini}.mjs`
- `docs/spec/redesign/U6.md`

**Deliver:** §3.6–§3.8.

**e2e:**
- Keep verifySavChart for N, S and E, and verifyCharts on Jaimini.
- Add: the AV Σ column shows the integrity check symbol for all 7 rows plus SAV 337.
- Add: Strength rows have 7 required ticks and ratio text; no element in the strength bars uses `--positive`/`--negative` fill (computed style check).
- Add: Jaimini has no empty karaka cell (vacant text present) and no "undefined".

**Acceptance:**
1. Bar domain and negative-hatch math unit-tested.
2. Bars never red or green.
3. Kārakāṃśa shown.
4. Ink ramp only.
5. No `--c-*`.

### U7 — Birth form, place search, library, chart storage integrity

**Owns:**
- `views/BirthForm.tsx`, `components/PlaceSearch.tsx` (its exported props and `placeLabel` stay stable)
- `model/birthInput.ts`, `model/saved.ts`, `model/sample.ts`
- `shell/Library.tsx` (handed over from U1)
- `styles/views/{birthform,library}.css`
- `src/main/storage.ts`, `src/main/handlers.ts`, `src/main/validate.ts` (only if fractional seconds need it)
- `src/shared/types.ts` (**additive `ChartSummary` change only**: `unreadable?: { file: string; reason: string }` rows, or a sibling list)
- `src/renderer/src/mock/*` (keep mock listCharts in sync)
- `test/ui/birthInput.test.ts`; `test/integration/main-handlers.test.ts` additions
- `test/e2e/steps/{new-chart,library,dst}.mjs`
- `docs/spec/redesign/U7.md`; README Keychain note goes via the U9 request file

**Deliver:**
- §3.10.
- Library filter.
- An unreadable-files notice ("1 saved chart can't be decrypted — Keychain key missing or changed") instead of a silently empty library.
- Saved charts that need time re-resolution open with a visible warning, not blank.
- Notes shown in the library row and meta line if `ChartInput` carries them.

**e2e:**
- Keep all frozen ids, buttons and dialog texts.
- Add: type "Chen", press Enter immediately while the search is pending, and assert the chosen place is Chennai (stale-Enter fix).
- Add: `#bf-time` "6:45 am" is accepted and echoes 06:45:00.
- Add: date echo contains "Saturday".
- Add: edit a field then press ⌘N, and the "Discard changes" dialog appears.
- Add: write a corrupt envelope into `userData/charts` before reload and assert the library shows the unreadable notice.

**Acceptance:**
1. Parsing table unit tests for date, time, DMS and am/pm.
2. Fixed-offset prefill is date-correct (test with a non-India zone in DST).
3. No silent overwrite on edit.
4. Unreadable files surfaced, with no crash.

### U8 — Settings and Vargas

**Owns:**
- `views/Settings.tsx`, `model/settingsMeta.ts`
- `views/Vargas.tsx`, `model/vargaNames.ts` (`VARGA_METHOD_LABEL`, D60 names)
- `styles/views/{settings,vargas}.css`
- `test/ui/settings.test.ts`; new `test/ui/vargaNames.test.ts`
- `test/e2e/steps/{settings,vargas}.mjs`
- `docs/spec/redesign/U8.md`

**Deliver:** §3.2 and §3.9.

**e2e:**
- Keep the unverified-badge set, "Enlarge D9", "Viṃśopaka bala", and the "Settings section" → "Display" tab.
- Add: no `.varga-tile` text contains a raw method id (regex `/^[a-z]+[A-Z]\w+$/` on tile text).
- Add: the enlarged D60 shows 60-name ṣaṣṭyaṃśa cells for 9 grahas.
- Add: Settings search "degrees" filters to ≤5 items; no visible text matches `/\b[a-z]+\.[a-z]+\.[a-zA-Z.]+\b/` (key paths) outside open "Technical" disclosures.
- Add: the maxAge input max = 250.

**Acceptance:**
1. Every Calc and Display item has a human label and help.
2. The settings tests still pass (coverage of every CalcSettings leaf).
3. Thumbnails ≥296px wide at 1440.
4. No duplicated tile title.

### U9 — Integration (serial, after U2–U8; one agent, small)

- Fold `docs/spec/redesign/*.md` into `docs/spec/display.md` §3, §5–§12.
- Apply `*-requests.md` items that touch frozen files.
- Delete the legacy `--c-*` and `--s*` aliases once `rg -- '--c-'` returns nothing in `src/`.
- Run the full `npm run e2e`, which refreshes `docs/screenshots/`.
- Update README: screenshots and the Keychain note.
- `npm run dist:mac` smoke.

**Acceptance:** all green, and screenshots regenerated.

### 7.1 Ownership matrix (parallel phase)

| File or glob | Owner |
|---|---|
| shell/*, App.tsx, state.tsx, ui.tsx, theme.ts, tokens.ts, format.ts, names.ts, time.ts, measure.ts, styles/{index,tokens,base,shell,controls,tables}.css, main/index.ts, constants.ts, engine/settings.ts, e2e.mjs, lib/harness.mjs, lib/fonts.mjs, steps/{boot,help,shell}.mjs, display.md | frozen (U1, then U9) |
| ChartView, geometry, layout, labels, interaction, chartScene, chartSymbols, chart.css, lib/charts.mjs | U2 |
| Overview, PlanetTable, PanchangaBlock, Inspector, overview.css, steps/overview | U3 |
| Dashas, Dasha, DashaTimeline, model/dasha, dashas.css, steps/dashas | U4 |
| Panchanga, Transits, NakshatraWheel, wheel, gochara, panchanga.css, transits.css, steps/{panchanga,transits} | U5 |
| Ashtakavarga, Strength, Jaimini, model/ashtakavarga, StrengthBar, AvGrid, their css, steps/{ashtakavarga,strength,jaimini} | U6 |
| BirthForm, PlaceSearch, birthInput, saved, sample, shell/Library, birthform.css, library.css, main/{storage,handlers,validate}, shared/types.ts (ChartSummary only), shared/api.ts, mock/*, steps/{new-chart,library,dst} | U7 |
| Settings, settingsMeta, Vargas, vargaNames, settings.css, vargas.css, steps/{settings,vargas} | U8 |

**Cross-package imports that must stay signature-stable:**
- `useLongitudeFormatter` and `panchangaTimeFormatter` (U3)
- `CurrentDasha` and `dashaZone` (U4)
- `PlaceSearch` and `placeLabel` (U7)
- `savBand` and the other `model/ashtakavarga` exports (U6)
- ChartView props (U2)

---------------------------------------------------------------------------------------------------

## 8. Later (out of this pass)

1. **Multi-document tabs**: chart, compare and event tabs, ⌘T/⌘W/⌘⇧T, ⌘1–9 reassigned, Home/Today, Restore last session.
2. **Time cursor and time bar**: scrubber, Now/Birth anchors, cursor place, ledger, ⌘[ / ⌘] navigation history, data undo (⌘Z).
3. **Engine features**: Yogas screen (rules, conditions, near-misses), Kuja doṣa, Aṣṭakūṭa compare, Indu lagna, Yogi/Avayogi, Bhṛgu bindu, Argalā, kāraka tie reporting (if not exposed), Varṣaphal, ishtakāla input, Julian-calendar input, unknown birth time and rectification lab.
4. **Export and sharing**: report builder (⌘P), PDF export (⌘⇧E), copy chart as SVG/PNG (⌘⇧C), print stylesheet (North Star §6.12).
5. **Library**: notes editor, tags, collections, trash (30 days), saved-file version history (schemaVersion 2), place aliases in the GeoNames build (Bombay → Mumbai), resizable sidebar and inspector.
6. **Main → renderer menu command channel**, the full app menu with custom items, and presentation mode (⌥⌘P).
7. **Charts**: canvas Dasha timeline with pan and zoom, 6th dasha level, Research density columns (speed, latitude, absolute λ, compound relation), lenses, explain mode (⌥), provenance popover (17-digit doubles), chart wall layouts 2×2 and 3×2, nakṣatra-pada at XL.
8. **Tooling**: Learning mode and glossary, perf HUD (⌃⌥⌘P), CI duplicate-keymap test across future scopes, visual-regression diffing of screenshots.
