/**
 * Renderer-side typing for the preload bridge. The contract lives in src/shared/api.ts (which also augments
 * `Window`); this file re-states it for tooling that resolves preload typings directly.
 */
import type { JyotishApi } from '../shared/api'

declare global {
  interface Window {
    jyotish: JyotishApi
  }
}

export {}
