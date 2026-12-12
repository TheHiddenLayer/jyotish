/**
 * Inspector sections contributed by instruments (INSTRUMENTS-PORT §4.1; docs/spec/redesign/IK.md §11). A host view's
 * module registers its sections at load; the Inspector (S1's hook, a request) renders, below its own body, the sections
 * that apply to the focus and the tab, in `order`. A section's body follows the Inspector's list grammar and reads only
 * engine output (D24).
 */
import type { ComponentType } from 'react'
import type { ChartResult, DashaPeriod } from '@shared/types'
import type { Selection } from '../../model/interaction'
import type { SectionId } from '../../shell/viewRegistry'

export interface InspectorSectionProps {
  chart: ChartResult
  tabId: string
  section: SectionId
  selection: Selection
  period: DashaPeriod | null
}

export interface InspectorSection {
  /** Unique: `<instrument id>.<section>`. */
  id: string
  /** The section's h2. */
  title: string
  /** Position among the instrument sections (ascending; ties keep registration order). */
  order: number
  applies: (p: InspectorSectionProps) => boolean
  Body: ComponentType<InspectorSectionProps>
}

const sections = new Map<string, InspectorSection>()

/** Registers a section (at module load; a second registration of an id replaces the first). */
export function registerInspectorSection(s: InspectorSection): void {
  sections.set(s.id, s)
}

/** The sections that apply, in order. */
export function inspectorSections(p: InspectorSectionProps): InspectorSection[] {
  return [...sections.values()].filter((s) => s.applies(p)).sort((a, b) => a.order - b.order)
}
