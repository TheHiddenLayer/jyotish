/**
 * The varga set control's options (IN-strata §7): one value per tab, chosen by the Varga Strata card's control and the
 * Viṃśopaka bala table's alike, so both read the same. Each option is the set's full name, its count of vargas said
 * with it to a screen reader and shown in its title, in the Numerals setting's digits. The drawn name is hidden from
 * assistive technology and one visually hidden run says the name and the count together (`Ṣoḍaśavarga, 16 vargas`): a
 * hidden run of the count alone is out of flow, and the name computed with a space before its comma.
 */
import type { ReactNode } from 'react'
import type { VimshopakaScheme } from '@shared/types'
import { VIMSHOPAKA_SCHEMES } from '../../model/vargaView'

export function setOptions(num: (s: string) => string): { value: VimshopakaScheme; label: ReactNode; title: string }[] {
  return VIMSHOPAKA_SCHEMES.map((s) => ({
    value: s.id,
    label: (
      <>
        <span lang="sa-Latn" aria-hidden="true">
          {s.name}
        </span>
        <span className="visually-hidden">
          <span lang="sa-Latn">{s.name}</span>
          {num(`, ${s.count} vargas`)}
        </span>
      </>
    ),
    title: num(`${s.count} vargas`),
  }))
}
