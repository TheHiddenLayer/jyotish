/**
 * Location of the bundled data (Swiss Ephemeris files, place database), in development and when packaged.
 * - Development (`electron-vite dev` / `preview`): `<project>/resources` (app.getAppPath() is the project root).
 * - Packaged: the files must be outside the asar archive, because sweph opens them with native file I/O. The expected
 *   layout is electron-builder `extraResources: [{ from: "resources", to: "resources" }]`, i.e.
 *   `<process.resourcesPath>/resources`; `<process.resourcesPath>` itself is accepted too.
 * Pure Node (paths passed in), unit-tested in test/integration/main-resources.test.ts.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** Files that must exist in `<resources>/ephe` (astro-core §1.1: 1800–2400 CE planet, moon, asteroid files). */
export const EPHE_FILES = ['sepl_18.se1', 'semo_18.se1', 'seas_18.se1'] as const

export function resourceCandidates(opts: { isPackaged: boolean; appPath: string; resourcesPath: string }): string[] {
  return opts.isPackaged
    ? [join(opts.resourcesPath, 'resources'), opts.resourcesPath, join(opts.appPath, 'resources')]
    : [join(opts.appPath, 'resources')]
}

/** First candidate holding all ephemeris files and the place database; throws with every path tried. */
export function findResourcesDir(candidates: readonly string[], exists: (p: string) => boolean = existsSync): string {
  for (const dir of candidates) {
    if (EPHE_FILES.every((f) => exists(join(dir, 'ephe', f))) && exists(join(dir, 'geo', 'places.json'))) return dir
  }
  throw new Error(`Jyotish data files not found. Looked for ephe/${EPHE_FILES.join(', ephe/')} and geo/places.json in: ${candidates.join(' | ')}`)
}
