/**
 * Opening a saved chart (data model: SavedChartFile, src/shared/types.ts). The app shows every chart with the current
 * calculation settings, so a saved chart is recomputed. Two differences from the file must be surfaced, never
 * silently replaced: a settings snapshot other than the settings in use, and a re-resolution of the birth time
 * (offset, offset source or instant) other than the resolution recorded at save time (e.g. newer tzdata, another
 * lmtPolicy).
 */
import type { CalcSettings, ChartResult, ChartWarning, SavedChartFile } from '@shared/types'

/** Dotted paths of the leaves whose values differ between two settings objects (arrays compared as wholes). */
export function settingsDiff(a: unknown, b: unknown, path = ''): string[] {
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
  if (isObj(a) && isObj(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
    return keys.flatMap((k) => settingsDiff(a[k], b[k], path ? `${path}.${k}` : k))
  }
  return JSON.stringify(a) === JSON.stringify(b) ? [] : [path || '(root)']
}

const show = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v))

function leaf(o: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((x, k) => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>)[k] : undefined), o)
}

/** Warnings comparing a saved chart file with the chart recomputed from it under `settings`. */
export function savedChartWarnings(file: Pick<SavedChartFile, 'settings' | 'resolved'>, chart: ChartResult, settings: CalcSettings): ChartWarning[] {
  const out: ChartWarning[] = []
  const diff = settingsDiff(file.settings, settings)
  if (diff.length > 0) {
    const listed = diff.slice(0, 6).map((p) => `${p}: ${show(leaf(file.settings, p))} → ${show(leaf(settings, p))}`)
    out.push({
      code: 'SAVED_SETTINGS_DIFFER',
      severity: 'warning',
      message: `This chart was saved with other calculation settings and is shown with the current ones (${listed.join('; ')}${diff.length > 6 ? `; and ${diff.length - 6} more` : ''}).`,
      source: 'SavedChartFile.settings',
      data: { differingKeys: diff.length },
    })
  }
  const r = file.resolved
  const t = chart.time
  const jdShiftS = (t.jdUt - r.jdUt) * 86400
  if (r.offsetMinutes !== t.offsetMinutes || r.offsetSource !== t.offsetSource || Math.abs(jdShiftS) > 1e-3) {
    out.push({
      code: 'SAVED_RESOLUTION_DIFFERS',
      severity: 'warning',
      message: `The birth time now resolves differently from when the chart was saved: offset ${show(r.offsetMinutes)} min (${show(r.offsetSource)}, tzdata ${r.tzdataVersion}) → ${show(t.offsetMinutes)} min (${show(t.offsetSource)}, tzdata ${t.tzdataVersion}); the instant moves by ${Math.trunc(jdShiftS * 1000) / 1000} s.`,
      source: 'astro-core §4.1 step 5',
      data: { savedJdUt: r.jdUt, jdUt: t.jdUt },
    })
  }
  return out
}

/** The chart with the saved-file comparison warnings first. */
export function withSavedWarnings(chart: ChartResult, file: Pick<SavedChartFile, 'settings' | 'resolved'> | null, settings: CalcSettings): ChartResult {
  if (file === null) return chart
  const extra = savedChartWarnings(file, chart, settings)
  return extra.length === 0 ? chart : { ...chart, warnings: [...extra, ...chart.warnings] }
}
