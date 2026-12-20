/** Settings catalogue unit `yogas`: `yogas.*` (yogas and functional natures, plan E10; D7, D8). W1 owners E10a/E10b. */
import { en, fx, type SettingMeta } from './meta'

export const ITEMS: readonly SettingMeta[] = [
  fx(
    'yogas.catalog',
    'Yoga catalogue',
    'yogas §3.2, §5.4',
    'The yogas checked, and the rule of each. Nabhāsa yogas are not included. Two rules have no classical verse and are marked unverified on the yogas they affect: the Dhana pair table, and nīcabhaṅga by exchange with the dispositor.',
  ),
  en(
    'yogas.gajakesari',
    'Gajakesarī rule',
    'yogas §3.4',
    'BPHS 36.3–4: Jupiter in a kendra from the Lagna or the Moon, joined or aspected by a benefic, and not debilitated, combust or in an inimical sign. B. V. Raman, Three Hundred Important Combinations, yoga 1: Jupiter in a kendra from the Moon only.',
    [
      ['bphs-36.3', 'BPHS 36.3–4'],
      ['moon-kendra', 'Raman, yoga 1 (from the Moon only)'],
    ],
    {
      disputed: {
        sources: [
          'BPHS 36.3–4: kendra from the Lagna or the Moon, joined or aspected by a benefic, not debilitated, combust or in an inimical sign',
          'B. V. Raman, Three Hundred Important Combinations, yoga 1; Phaladīpikā 6.14 (Kesarī): Jupiter in a kendra from the Moon only',
        ],
      },
    },
  ),
  en(
    'yogas.kemadruma',
    'Kemadruma rule',
    'yogas §3.6',
    'BPHS 37.11–13: no planet other than the Sun with the Moon or in the 2nd or 12th from it, and none other than the Moon in a kendra from the Lagna. Bṛhat Jātaka 13.3: no planet other than the Sun in the 2nd or 12th from the Moon. Rāhu and Ketu never count.',
    [
      ['bphs-37.11', 'BPHS 37.11–13'],
      ['bj-13.3', 'Bṛhat Jātaka 13.3'],
    ],
    {
      disputed: {
        sources: [
          'BPHS 37.11–13 (Sanskrit; P. V. R. Narasimha Rao reads it the same way): the Moon’s sign, 2nd and 12th empty, and the kendras from the Lagna empty',
          'Bṛhat Jātaka 13.3; B. V. Raman, Three Hundred Important Combinations, yoga 5: the 2nd and 12th from the Moon empty',
        ],
      },
    },
  ),
  // Read by the engine (functional.ts `functionalFor`: the verdict and its ref, functional §2.5); the option labels are
  // the words the Yogas view's Functional natures head names the basis with (redesign S2 §5.1).
  en(
    'yogas.functional.basis',
    'Functional natures',
    'functional §2.5',
    'Where each graha’s functional nature for the Lagna comes from: the per-Lagna table of BPHS 34.19–44, or the general lordship rules of BPHS 34.2–14. A graha the table does not grade is derived under both, and the flags, the derivation and its conflicts with the table do not change.',
    [
      ['bphs34-table', 'BPHS ch. 34 table'],
      ['derived', 'Derived from lordship'],
    ],
  ),
]
