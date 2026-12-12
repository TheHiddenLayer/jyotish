/**
 * display §2 is normative for the name tables of src/shared/constants/labels.ts ("copy verbatim"): every name the
 * §2.1–§2.5 tables and lists give equals the constant, and every constant has its row. The two drifted apart once
 * (QA 2026-12-09: the spec still wrote मंगलवार, अमावस्या, आयुष्मान, ब्रह्म and कार्तिक after labels.ts had moved to the
 * spellings that agree with their IAST), so the agreement is checked here, both ways.
 *
 * Also the §2.2 abbreviation rule: each Devanagari sign and graha abbreviation is derived from its full name (the
 * shortest run of whole akṣaras that begins no other name of its table, a nasal joined to the stop after it written as
 * the anusvāra on the akṣara before it), so the set has one form, not a list copied from a source.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ABHIJIT_NAME,
  ADHIKA_NAME,
  AMAVASYA_NAME,
  BALADI_NAMES,
  DEEPTADI_NAMES,
  DIGNITY_NAMES,
  JAGRADADI_NAMES,
  JUPITER_HI_ALT,
  KARAKA_NAMES,
  karanaName,
  MASA_NAMES,
  NAKSHATRA_NAMES,
  PAKSHA_NAMES,
  POINT_NAMES,
  PURNIMA_NAME,
  SIGN_NAMES,
  TITHI_NAMES,
  VARA_NAMES,
  YOGA_NAMES,
} from '@shared/constants'
import type { PointId } from '@shared/types'

const SPEC = readFileSync(resolve('docs/spec/display.md'), 'utf8')

/** The text from a heading (or bold label) to the next given marker. */
function between(from: string, to: string): string {
  const a = SPEC.indexOf(from)
  if (a < 0) throw new Error(`display.md: no "${from}"`)
  const b = SPEC.indexOf(to, a + from.length)
  if (b < 0) throw new Error(`display.md: no "${to}" after "${from}"`)
  return SPEC.slice(a, b)
}

/** The body rows of the first Markdown table in `text`, as trimmed cells. */
function tableRows(text: string): string[][] {
  const lines = text.split('\n').filter((l) => l.startsWith('|'))
  return lines.slice(2).map((l) => l.slice(1, -1).split('|').map((c) => c.trim()))
}

/** A cell without a trailing source note ("अमावास्या (PYJH spells it अमावस्या)" → "अमावास्या"). */
const named = (cell: string): string => cell.replace(/\s*\((?:PYJH|one karaka)[^]*\)$/, '')

/** `IAST Devanagari` pairs of a comma list ("Ravivāra रविवार, Somavāra सोमवार, …"). */
function pairs(list: string): [string, string][] {
  return list.split(/,\s*/).map((item) => {
    const m = /^(?:\d+ )?(\S+) (\S+)$/.exec(item.trim())
    if (m === null) throw new Error(`display.md: not an "IAST Devanagari" pair: "${item}"`)
    return [m[1] ?? '', m[2] ?? '']
  })
}

/** The list after a bold label up to the closing period of its sentence ("**Vāra** (index 0 = Sunday): …."). */
function boldList(label: string): string {
  const block = between(`**${label}**`, '\n\n')
  const body = block.slice(block.indexOf(': ') + 2).replace(/\s*\n\s*/g, ' ')
  return body.slice(0, body.indexOf('.') >= 0 ? body.search(/\.(\s|$)/) : undefined)
}

describe('display §2 name tables equal src/shared/constants/labels.ts', () => {
  it('§2.1 grahas and lagna: English, IAST, Devanagari and both abbreviations', () => {
    const rows = tableRows(between('### 2.1 ', '### 2.2 '))
    expect(rows.map((r) => r[0])).toEqual(Object.keys(POINT_NAMES))
    for (const [code, english, iast, deva, abbrEn, abbrHi, alt] of rows) {
      const n = POINT_NAMES[code as PointId]
      expect([english, iast, deva, abbrEn, abbrHi], code).toEqual([n.english, n.iast, n.devanagari, n.abbrEn, n.abbrHi])
      if (code === 'Ju') expect(alt?.startsWith(`${JUPITER_HI_ALT} `)).toBe(true)
    }
  })

  it('§2.2 signs: IAST, Devanagari, English and both abbreviations', () => {
    const rows = tableRows(between('### 2.2 ', '### 2.3 '))
    expect(rows).toHaveLength(12)
    rows.forEach(([s, iast, deva, english, abbrEn, abbrHi], i) => {
      const n = SIGN_NAMES[i]
      expect([Number(s), iast, deva, english, abbrEn, abbrHi], `sign ${i + 1}`).toEqual([n?.number, n?.iast, n?.devanagari, n?.english, n?.abbrEn, n?.abbrHi])
    })
  })

  it('§2.3 nakṣatras: IAST, Devanagari, search alias, lord, PYJH variant and both short lists', () => {
    const text = between('### 2.3 ', '### 2.4 ')
    const rows = tableRows(text)
    expect(rows).toHaveLength(28)
    rows.forEach(([n, iast, deva, simple, lord, , , variant], i) => {
      const x = i === 27 ? ABHIJIT_NAME : NAKSHATRA_NAMES[i]
      expect([Number(n), iast, deva, simple, lord === '—' ? null : lord, variant === '=' ? null : variant], `nakṣatra ${i + 1}`).toEqual([
        x?.number,
        x?.iast,
        x?.devanagari,
        x?.simple,
        x?.lord,
        x?.hiVariant,
      ])
    })
    // the list is the line's last code span (the English line names PYJH's list first: `NAKSHATRA_SHORT_LIST`)
    const short = (label: string): string[] => ([...(text.split('\n').find((l) => l.startsWith(label)) ?? '').matchAll(/`([^`]+)`/g)].at(-1)?.[1] ?? '').split(' ')
    expect(short('Short English labels')).toEqual([...NAKSHATRA_NAMES.map((x) => x.shortEn), ABHIJIT_NAME.shortEn])
    expect(short('Short Hindi labels')).toEqual([...NAKSHATRA_NAMES.map((x) => x.shortHi), ABHIJIT_NAME.shortHi])
  })

  it('§2.4 vāra, pakṣa, tithi, yoga, karaṇa, month and adhika', () => {
    expect(pairs(boldList('Vāra'))).toEqual(VARA_NAMES.map((n) => [n.iast, n.devanagari]))
    expect(pairs(boldList('Pakṣa').replace(/ \(tithi [^)]*\)/g, ''))).toEqual([
      [PAKSHA_NAMES.shukla.iast, PAKSHA_NAMES.shukla.devanagari],
      [PAKSHA_NAMES.krishna.iast, PAKSHA_NAMES.krishna.devanagari],
    ])
    const tithi = tableRows(between('**Tithi**', '**Yoga**'))
    expect(tithi.map((r) => [r[2], named(r[3] ?? '')])).toEqual([
      ...TITHI_NAMES.map((n) => [n.iast, n.devanagari]),
      [PURNIMA_NAME.iast, PURNIMA_NAME.devanagari],
      [AMAVASYA_NAME.iast, AMAVASYA_NAME.devanagari],
    ])
    expect(pairs(boldList('Yoga'))).toEqual(YOGA_NAMES.map((n) => [n.iast, n.devanagari]))
    const slots = [1, 2, 3, 4, 5, 6, 7, 8, 58, 59, 60]
    expect(tableRows(between('**Karaṇa**', '**Lunar month**')).map((r) => [r[1], r[2]])).toEqual(
      slots.map((k) => [karanaName(k).iast, karanaName(k).devanagari]),
    )
    expect(pairs(boldList('Lunar month'))).toEqual(MASA_NAMES.map((n) => [n.iast, n.devanagari]))
    expect(SPEC).toContain(`"${ADHIKA_NAME.iast} ${ADHIKA_NAME.devanagari}"`)
  })

  it('§2.5 dignities, avasthās and kārakas', () => {
    const dig = tableRows(between('**Dignity**', '**Avasthas**'))
    expect(dig.map((r) => r[0])).toEqual(Object.keys(DIGNITY_NAMES))
    for (const [key, english, iast, deva, abbr] of dig) {
      const n = DIGNITY_NAMES[key as keyof typeof DIGNITY_NAMES]
      expect([english, iast, deva, abbr], key).toEqual([n.english, n.iast, n.devanagari, n.abbr])
    }
    const av = Object.fromEntries(tableRows(between('**Avasthas**', 'Labels MUST')).map((r) => [r[0], pairs(r[2] ?? '')]))
    expect(av['baladi']).toEqual(BALADI_NAMES.map((n) => [n.iast, n.devanagari]))
    expect(av['jagradadi']).toEqual(JAGRADADI_NAMES.map((n) => [n.iast, n.devanagari]))
    expect(av['deeptadi']).toEqual(Object.values(DEEPTADI_NAMES).map((n) => [n.iast, n.devanagari]))
    const kar = tableRows(between('**Chara kārakas**', '**Special points**'))
    expect(kar.map((r) => r[0])).toEqual(Object.keys(KARAKA_NAMES))
    for (const [code, iast, deva] of kar) {
      const n = KARAKA_NAMES[code as keyof typeof KARAKA_NAMES]
      expect([named(iast ?? ''), deva], code).toEqual([n.iast, n.devanagari])
    }
  })

  it('no retired spelling is left in §2 (one Devanagari spelling per word, the one that agrees with its IAST)', () => {
    // A retired form may appear only on a line that attributes it to PYJH.
    const s2 = between('## 2. Name tables', '## 3. Settings keys')
      .split('\n')
      .filter((l) => !l.includes('PYJH'))
      .join('\n')
    for (const old of ['मंगलवार', 'अमावस्या', 'आयुष्मान,', 'ब्रह्म,', 'ब्रह्म ', 'कार्तिक']) expect(s2, old).not.toContain(old)
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.2 abbreviation rule
// ---------------------------------------------------------------------------------------------------

const CONSONANT = '[\\u0915-\\u0939\\u0958-\\u095F]'
/** An orthographic syllable (akṣara): a consonant cluster or an independent vowel, its vowel sign, then ं ँ ः. */
const AKSHARA = new RegExp(`(?:${CONSONANT}(?:\\u094D${CONSONANT})*\\u094D?|[\\u0904-\\u0914])[\\u093E-\\u094C\\u0962\\u0963]?[\\u0900-\\u0903]?`, 'gu')
const NASALS = new Set(['ङ', 'ञ', 'ण', 'न', 'म'])
/** The 25 stops (sparśa, क to म). */
const STOP = /^[क-म]$/u

function aksharas(name: string): string[] {
  const out = name.match(AKSHARA) ?? []
  expect(out.join(''), `akṣaras of ${name}`).toBe(name)
  return out
}

/** The first n akṣaras of a name, a nasal joined to the stop after it (`म्भ`) written as ं on the last of them. */
function prefix(a: readonly string[], n: number): string {
  const head = a.slice(0, n).join('')
  const next = a[n] ?? ''
  const cluster = [...next]
  return cluster.length >= 3 && NASALS.has(cluster[0] ?? '') && cluster[1] === '्' && STOP.test(cluster[2] ?? '') ? `${head}ं` : head
}

/** A letter without its anusvāra (मं → म): the form a dot alone tells apart. */
const undotted = (x: string): string => x.replace(/\u0902/gu, '')

/** display §2.2 rule over one table of names; `avoid` = letters of the other table a candidate may not be, dot or no dot. */
function abbreviations(names: readonly string[], avoid: readonly string[] = []): string[] {
  const all = names.map(aksharas)
  const taken = new Set(avoid.map(undotted))
  return all.map((a, i) => {
    for (let n = 1; n <= a.length; n++) {
      const p = prefix(a, n)
      if (all.every((b, j) => j === i || prefix(b, n) !== p) && !taken.has(undotted(p))) return p
    }
    throw new Error(`no unique abbreviation for ${names[i]}`)
  })
}

describe('display §2.2 Devanagari abbreviation rule', () => {
  it('akṣara segmentation of the twelve sign names', () => {
    expect(SIGN_NAMES.map((s) => aksharas(s.devanagari).join('|'))).toEqual([
      'मे|ष', 'वृ|ष|भ', 'मि|थु|न', 'क|र्क', 'सिं|ह', 'क|न्या', 'तु|ला', 'वृ|श्चि|क', 'ध|नु', 'म|क|र', 'कु|म्भ', 'मी|न',
    ])
  })

  it('the sign abbreviations are the rule applied to the sign names: मे वृष मि कर्क सिं कन्या तु वृश्चि ध मक कुं मी', () => {
    const grahaLetters = Object.values(POINT_NAMES).map((p) => p.abbrHi)
    expect(abbreviations(SIGN_NAMES.map((s) => s.devanagari), grahaLetters)).toEqual(SIGN_NAMES.map((s) => s.abbrHi))
    expect(SIGN_NAMES.map((s) => s.abbrHi).join(' ')).toBe('मे वृष मि कर्क सिं कन्या तु वृश्चि ध मक कुं मी')
    // Without the graha-letter clause the rule would give म for मकर: one dot from मं (Maṅgala) in the same table row.
    expect(abbreviations(SIGN_NAMES.map((s) => s.devanagari))[9]).toBe('म')
  })

  it('no sign abbreviation is a graha letter with or without its anusvāra (म beside मं)', () => {
    const grahas = new Set(Object.values(POINT_NAMES).map((p) => undotted(p.abbrHi)))
    for (const s of SIGN_NAMES) expect(grahas.has(undotted(s.abbrHi)), s.abbrHi).toBe(false)
  })

  // Ruling W12: a sign abbreviation never equals a graha letter, and neither is the other with one Devanagari combining
  // mark inserted or removed (any sign of the Devanagari block that sits on a letter: candrabindu, anusvāra, visarga,
  // the vowel signs, nukta, virāma, the stress and vowel-sign extensions), not only the anusvāra the test above drops.
  // A substituted mark is a different letter and passes: PyJHora's मे, मि and मी beside मं.
  it('no sign abbreviation equals a graha letter or differs from one by one inserted or removed combining mark (W12)', () => {
    const MARK = /^[ऀ-ःऺ-ॏ॑-ॗॢॣ]$/u
    /** Every string made from x by removing one combining mark. */
    const lessOneMark = (x: string): Set<string> => {
      const cps = [...x]
      const out = new Set<string>()
      cps.forEach((c, i) => {
        if (MARK.test(c)) out.add([...cps.slice(0, i), ...cps.slice(i + 1)].join(''))
      })
      return out
    }
    const close = (a: string, b: string): boolean => a === b || lessOneMark(a).has(b) || lessOneMark(b).has(a)
    const letters = [...Object.values(POINT_NAMES).map((p) => p.abbrHi), JUPITER_HI_ALT]
    const clashes = SIGN_NAMES.flatMap((s) => letters.filter((g) => close(s.abbrHi, g)).map((g) => `${s.abbrHi} ~ ${g}`))
    expect(clashes).toEqual([])
    // the guard is not vacuous: the old Makara form म is मं with its anusvāra removed; मे, मि, मी substitute a mark
    expect([close('म', 'मं'), close('मं', 'म'), close('मे', 'मं'), close('मि', 'मं'), close('मी', 'मं'), close('कु', 'कुं')]).toEqual([true, true, false, false, false, true])
  })

  it('the same rule gives the traditional graha letters (सू चं मं बु गु शु श रा के ल), and बृ from Bṛhaspati', () => {
    const points = Object.values(POINT_NAMES)
    expect(abbreviations(points.map((p) => p.devanagari))).toEqual(points.map((p) => p.abbrHi))
    expect(prefix(aksharas('बृहस्पति'), 1)).toBe(JUPITER_HI_ALT)
  })

  it('every abbreviation is unique within its table', () => {
    for (const set of [SIGN_NAMES.map((s) => s.abbrHi), Object.values(POINT_NAMES).map((p) => p.abbrHi)]) expect(new Set(set).size).toBe(set.length)
  })
})
