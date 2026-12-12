/**
 * The page background `--bg-canvas` of each colour scheme (DESIGN.md §2.1), DOM-free, so that the main process can give
 * the window the scheme's colour before the renderer's first frame (D25, src/main/window.ts) without importing renderer
 * code. The values equal styles/tokens.css (`--bg-canvas: light-dark(<light>, <dark>)`) and model/tokens.ts
 * (`COLOR['bg-canvas']`); test/integration/main-window.test.ts pins all three together.
 */
export type CanvasScheme = 'light' | 'dark'

export const BG_CANVAS: Readonly<Record<CanvasScheme, string>> = { light: '#F2F4F8', dark: '#080B12' }
