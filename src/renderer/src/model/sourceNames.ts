/**
 * The published works the app cites, named in full wherever a source is shown: Settings' Technical disclosure
 * (`settingsSearch.sourcesText`), the Vargas tiles' titles and the enlarged varga's Sources row (`vargaNames`). One
 * spelling per work: Sanskrit titles in IAST, an author's initials spaced (`P. V. R. Narasimha Rao`), a section as
 * "section", never `§`. The settings catalogue cites in short keys (`BPHS 6.12`, `PVR §4.3`, `SE-PRG 11.1`,
 * `WCAG 2.1.4`); `expandSource` names them.
 */

/** Bṛhat Parāśara Horā Śāstra (cited by chapter and verse, `6.12`). */
export const BPHS = 'Bṛhat Parāśara Horā Śāstra'

/** The author P. V. R. Narasimha Rao (his articles are cited by their printed titles). */
export const PVR = 'P. V. R. Narasimha Rao'

/** P. V. R. Narasimha Rao's textbook (cited by section, `6.2.9`). */
export const PVR_VA = `${PVR}, Vedic Astrology: An Integrated Approach`

export const SE_PRG = 'Swiss Ephemeris Programmer’s Documentation'
export const SE_GEN = 'Swiss Ephemeris General Documentation'
export const WCAG = 'Web Content Accessibility Guidelines (WCAG) 2.2'

/** The titles of the WCAG success criteria the app cites. */
export const WCAG_CRITERIA: Readonly<Record<string, string>> = {
  '2.1.4': 'Character Key Shortcuts',
}

/** `Bṛhat Parāśara Horā Śāstra 6.12`. */
export const bphs = (ref: string): string => `${BPHS} ${ref}`

/** `P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 6.2.9`. */
export const pvrVa = (section: string): string => `${PVR_VA}, section ${section}`

/** `Web Content Accessibility Guidelines (WCAG) 2.2, success criterion 2.1.4 Character Key Shortcuts`. */
export const wcag = (criterion: string): string => {
  const title = WCAG_CRITERIA[criterion]
  return `${WCAG}, success criterion ${criterion}${title ? ` ${title}` : ''}`
}

/** The short citation keys and the full names they stand for. */
const SOURCE_KEYS: readonly (readonly [RegExp, (ref: string) => string])[] = [
  [/^SE-PRG (\S+)$/, (s) => `${SE_PRG}, section ${s}`],
  [/^SE-GEN (\S+)$/, (s) => `${SE_GEN}, section ${s}`],
  [/^BPHS (\S+)$/, bphs],
  [/^PVR §(\S+)$/, pvrVa],
  [/^WCAG (\d+\.\d+\.\d+)$/, wcag],
]

/** One citation named in full when it is a short key (`BPHS 5.13`); null when it is not one. */
export function expandSource(cite: string): string | null {
  for (const [re, name] of SOURCE_KEYS) {
    const m = re.exec(cite)
    if (m?.[1] !== undefined) return name(m[1])
  }
  return null
}
