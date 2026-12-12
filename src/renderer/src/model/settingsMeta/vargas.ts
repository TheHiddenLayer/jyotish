/** Settings catalogue unit `vargas`: `vargas.*` (vargas §3–§8). W1 owner E7a. */
import type { VargaKey } from '@shared/types'
import { methodInfo, SAPTAVARGA_WEIGHTS_NAMES } from '../vargaNames'
import { bo, ea, en, fx, VARGA_OPTIONS, vargaOptionGroups, type SettingMeta } from './meta'

/**
 * A varga method's option: its name and its rule in words from model/vargaNames, the words of the Vargas tiles' titles
 * and the enlarged varga's Method row, so the chosen method's note says what it does (QA f2: “Narasimha Rao
 * even-reverse” and “Suprajarama” came with no word on what they do). `flag` opens the note where the spec marks the
 * method (Unverified, experimental); `after` closes it (where its one source stands).
 */
function methodOption(v: VargaKey, id: string, opts: { flag?: string; after?: string } = {}): [string, string, string] {
  const m = methodInfo(v, id)
  return [id, m.name, [opts.flag === undefined ? '' : `${opts.flag}.`, m.rule, opts.after ?? ''].filter((x) => x !== '').join(' ')]
}

export const ITEMS: readonly SettingMeta[] = [
  en('vargas.d2.method', 'D2 Horā method', 'vargas §3.1', 'Which sign each half of a sign goes to: Parāśara’s horā (the Sun’s Leo or the Moon’s Cancer), or a cyclic or tabled scheme.', [
    methodOption('D2', 'parashara'),
    methodOption('D2', 'parivritti'),
    methodOption('D2', 'pvrEvenReverse'),
    methodOption('D2', 'kashinatha', { flag: 'Unverified: Jupiter’s day sign (Pisces)' }),
    methodOption('D2', 'suprajarama', { after: 'Its one source is a table in a blog post (August 2005).' }),
  ]),
  en('vargas.d3.method', 'D3 Drekkāṇa method', 'vargas §3.2', 'Somanātha’s method is unverified, and offered only while experimental vargas are on.', [
    methodOption('D3', 'parashara'),
    methodOption('D3', 'jagannatha'),
    methodOption('D3', 'parivritti'),
    methodOption('D3', 'somanatha', { flag: 'Unverified, experimental' }),
  ]),
  // No D1: the engine never charts D1 by parivṛtti (vargas §3.3; a one-part D1 is the sign itself), so a D1 box would change
  // nothing (QA f2). The vargottama list leaves it out too. The override replaces whatever method a varga otherwise uses
  // (engine vargaMethod: it wins for every key but D1), which is no BPHS rule for the Other vargas (D5 … D150, "not in
  // BPHS ch. 6") nor for a varga whose method the user changed (D2 Kāśīnātha, D108 d12ThenD9 …): Wave 2A close.
  ea('vargas.parivrittiOverride', 'Parivṛtti override', 'vargas §3.3', 'Chart the vargas ticked here by the parivṛtti (cyclic) method, which counts every part of the zodiac in turn from Aries, instead of by the method each would otherwise use.', VARGA_OPTIONS.filter((v) => v !== 'D1'), { unverified: true, optionGroups: vargaOptionGroups(['D1']) }),
  en('vargas.d60.countFrom', 'D60 counted from', 'vargas §3.6', 'Whether the sixty parts of a sign are counted from the sign itself or from Aries.', [['sign', 'The sign'], ['aries', 'Aries']]),
  en('vargas.d108.method', 'D108 method', 'vargas §4', 'How the 108 parts of a sign are found.', [methodOption('D108', 'd9ThenD12'), methodOption('D108', 'd12ThenD9'), methodOption('D108', 'parivritti')], { unverified: true }),
  en('vargas.d144.method', 'D144 method', 'vargas §4', 'How the 144 parts of a sign are found.', [methodOption('D144', 'd12ThenD12'), methodOption('D144', 'parivritti')], { unverified: true }),
  // Not "the only method": D150 is a box of the Parivṛtti override above, which wins over it (engine vargaMethod).
  fx('vargas.d150.method', 'D150 method', 'vargas §4', 'Counted forward from the sign; the Parivṛtti override can replace it. Experimental and unverified.'),
  bo('vargas.experimental', 'Experimental vargas and methods', 'vargas §3.2, §4', 'Offer the unverified D150 and Somanātha’s D3 method.', { unverified: true }),
  ea('vargas.vargottama.charts', 'Vargottama charts', 'vargas §6', 'The vargas compared with D1 for vargottama. D9 is classical; the others are a modern extension, unverified as classical.', VARGA_OPTIONS.filter((v) => v !== 'D1'), { optionGroups: vargaOptionGroups(['D1']) }),
  en('vargas.vimshopaka.saptavargaWeights', 'Saptavarga weights', 'vargas §7.1', 'The order in which the seven Saptavarga weights fall to the vargas: R. Santhanam’s printed table, or the order of the vargas in BPHS ch. 6.', [['santhanamTable', SAPTAVARGA_WEIGHTS_NAMES.santhanamTable], ['chapter6Order', SAPTAVARGA_WEIGHTS_NAMES.chapter6Order]], { disputed: { sources: ['Santhanam’s table: R. Santhanam’s BPHS translation, printed table p. 97 (also PyJHora)', 'BPHS ch. 6 order: BPHS 6.18–19 read in the chapter 6 order of the vargas (no printed translation found; unverified)'] } }),
  en('vargas.vimshopaka.dignityMode', 'Viṃśopaka dignity mode', 'vargas §7.2', 'How a varga position is scored.', [['ownOrRelationship', 'Own sign or relationship'], ['exaltMtOwnFull', 'Exalted, mūlatrikoṇa or own: full', 'Unverified, secondary source']]),
  bo('vargas.vimshopaka.includeNodes', 'Viṃśopaka for Rāhu and Ketu', 'vargas §7.2', 'Score Rāhu and Ketu too, by this app’s rule: BPHS gives none for the nodes.', { unverified: true }),
  bo('vargas.vimshopaka.horaSpecial', 'Special horā scoring', 'vargas §7.2', 'Score the horā by BPHS 7.13–16: the Sun, Mars and Jupiter are effective in the Sun’s horā, the Moon, Venus and Saturn in the Moon’s, Mercury in both. Unverified as part of Viṃśopaka.', { unverified: true }),
  en('vargas.vimshopaka.grading', 'Viṃśopaka grading', 'vargas §7.3', 'The grade named beside a score: the four of BPHS 7.26–27, or R. Santhanam’s bands for the eight names of BPHS 7.30–32. A grade never changes a score.', [['bphs4', 'BPHS (four grades)'], ['santhanam8', 'Santhanam (eight grades)']]),
  en('vargas.amsa.goodVarga', 'Good varga rule (aṃśa groups)', 'vargas §8', 'Which varga positions count as good when the aṃśa groups (Pārijāta, Kusuma and the others) are counted.', [['ownExaltMt', 'Own, exaltation or mūlatrikoṇa sign'], ['bphsWithArudha', 'BPHS with ārūḍha', 'Unverified: which kendras, and which ārūḍha']]),
  en('vargas.shashtiamsa.natureSource', 'Ṣaṣṭyaṃśa natures', 'vargas §5.1', 'Which list says whether each of the sixty parts is benefic or malefic.', [['santhanam', 'Santhanam', 'R. Santhanam’s notes to BPHS 6.33–41'], ['phaladeepika', 'Phaladīpikā 3.5', 'Unverified: read from an unproofread scan of V. Subrahmanya Sastri’s translation']]),
]
