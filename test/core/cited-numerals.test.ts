/**
 * display §4.4 (SCOPE C23): `citedNumerals`, the one helper that writes a text's figures in the Numerals setting and
 * leaves every citation and identifier in Latin digits as printed.
 */
import { describe, expect, it } from 'vitest'
import { citedNumerals } from '@shared/format'
import { KAKSHYA_SOURCE } from '@engine/ashtakavarga'
import { CALENDAR_YEAR_SOURCE } from '@engine/calendarYear'

const d = (t: string): string => citedNumerals(t, 'devanagari')

describe('citedNumerals (display §4.4, SCOPE C23)', () => {
  it('leaves a text unchanged under Latin numerals', () => {
    expect(citedNumerals('Before 1880 at 05:30; BPHS 30; 3 notes', 'latin')).toBe('Before 1880 at 05:30; BPHS 30; 3 notes')
  })

  it('writes every figure outside a citation in Devanagari digits and keeps identifiers as written', () => {
    expect(d('01:30 New York time happened twice on 2021-11-07. UTC−05:00 was used')).toBe('०१:३० New York time happened twice on २०२१-११-०७. UTC−०५:०० was used')
    expect(d('difference up to about 1 s; 0.81 s; in 13h 42m')).toBe('difference up to about १ s; ०.८१ s; in १३h ४२m')
    expect(d('D5, D6, D8, D11, D81, D108, D144: rules from secondary sources only')).toBe('D5, D6, D8, D11, D81, D108, D144: rules from secondary sources only')
    expect(d('saved by Jyotish 0.2.0 (tzdata 2025b, Swiss Ephemeris 2.10.04), 3 values')).toBe('saved by Jyotish 0.2.0 (tzdata 2025b, Swiss Ephemeris 2.10.04), ३ values')
    expect(d('Ma AD 2027-03-16 · 6 y, D9 of 16')).toBe('Ma AD २०२७-०३-१६ · ६ y, D9 of १६')
  })

  it('keeps every citation of the river, the Vargas view and the shell in Latin digits', () => {
    const kept = [
      'BPHS 32.13-17',
      'BPHS 30',
      'Phaladīpikā ch. 3',
      '§15.12',
      'p. 106',
      'pp. 99–100',
      'verse 46.23',
      'PD 15.1',
      'PD 15.1 against 15.5',
      'PD 15.1 against PD 15.5',
      'BPHS 34.2–7 against PD 15.5',
      'D10',
      'D108',
      'BPHS 26.2–5, 52–60',
      'BPHS 46.195–199',
      'BPHS 7.26–27',
      'Bṛhat Parāśara Horā Śāstra 7.17–27',
      'BPHS-S p. 101',
      'BPHS ch. 6',
      'BPHS\u00A047',
      'vargas section 7.3',
      'chapter 6',
    ]
    for (const c of kept) expect(d(`${c}; 3 notes`), c).toBe(`${c}; ३ notes`)
    expect(d('disputed (PD 15.1 against PD 15.5) in 2 places')).toBe('disputed (PD 15.1 against PD 15.5) in २ places')
    expect(d('the chapter 6 order of 12 vargas')).toBe('the chapter 6 order of १२ vargas')
    expect(d('Aṣṭakavarga: BPHS literal-text table (known errata; Jupiter total 54, SAV 335) — traceability only')).toBe('Aṣṭakavarga: BPHS literal-text table (known errata; Jupiter total ५४, SAV ३३५) — traceability only')
  })

  it('keeps every text the engine cites in Latin digits: Phaladīpikā and Sūrya Siddhānta, Siddhānta Śiromaṇi, the Muhūrta texts', () => {
    expect(d(KAKSHYA_SOURCE)).toBe('Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31')
    expect(d(CALENDAR_YEAR_SOURCE)).toBe(CALENDAR_YEAR_SOURCE)
    expect(d('B. V. Raman, Muhurtha (1948) pp. 99-100')).toBe('B. V. Raman, Muhurtha (1948) pp. 99-100')
    expect(d('Muhurta Chintamani 6.32 (reading of Tiwari)')).toBe('Muhurta Chintamani 6.32 (reading of Tiwari)')
    expect(d('Trivedi p. 12 (attributed to Muhurta Chintamani; not found there)')).toBe('Trivedi p. 12 (attributed to Muhurta Chintamani; not found there)')
    expect(d('SS 9.2–9.5 decides by longitude order; 2 grahas')).toBe('SS 9.2–9.5 decides by longitude order; २ grahas')
  })

  it('keeps the IAST names of Compare, Settings and the matching rules in Latin digits: Muhūrta Cintāmaṇi, Bṛhat Saṃhitā, Jaimini Upadeśa Sūtras', () => {
    expect(d('Muhūrta Cintāmaṇi 6.22; 3 notes')).toBe('Muhūrta Cintāmaṇi 6.22; ३ notes')
    expect(d('Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.24 (2 readings)')).toBe('Pīyūṣadhārā on Muhūrta Cintāmaṇi 6.24 (२ readings)')
    expect(d('Muhūrta Cintāmaṇi 6.25–26: 14 yonis')).toBe('Muhūrta Cintāmaṇi 6.25–26: १४ yonis')
    expect(d('Bṛhat Saṃhitā 17.10, Sūrya Siddhānta 7.21; then latitude')).toBe('Bṛhat Saṃhitā 17.10, Sūrya Siddhānta 7.21; then latitude')
    expect(d('Jaimini Upadeśa Sūtras 1.1.10 (viparītaṃ ketoḥ); 2 readings')).toBe('Jaimini Upadeśa Sūtras 1.1.10 (viparītaṃ ketoḥ); २ readings')
  })

  // SCOPE C99: the place words gain note, exercise and Raman's numbered yoga; `yoga` alone stays a figure's word.
  it('C99: keeps a note, an exercise and Raman’s numbered yoga in Latin digits, and a pañcāṅga yoga’s count in the setting', () => {
    // the texts of Settings and Yogas that cite this way (settingsMeta/points.ts, yuddha.ts, strength.ts; model/yogas.ts)
    expect(d('Vedic Astrology: An Integrated Approach, section 10.6, and his Exercise 16 answer; 2 readings')).toBe('Vedic Astrology: An Integrated Approach, section 10.6, and his Exercise 16 answer; २ readings')
    expect(d('Chidambaram Iyer’s note 7 to Bṛhat Saṃhitā 17; 3 notes')).toBe('Chidambaram Iyer’s note 7 to Bṛhat Saṃhitā 17; ३ notes')
    expect(d('Note 4 and exercise 22 (2 answers)')).toBe('Note 4 and exercise 22 (२ answers)')
    expect(d('Jātaka Pārijāta 6.35; Raman, yoga 252')).toBe('Jātaka Pārijāta 6.35; Raman, yoga 252')
    expect(d('(B. V. Raman, yoga 1; Phaladīpikā 6.14), 4 kendras')).toBe('(B. V. Raman, yoga 1; Phaladīpikā 6.14), ४ kendras')
    expect(d('B. V. Raman, Three Hundred Important Combinations, yoga 1: 2 grahas')).toBe('B. V. Raman, Three Hundred Important Combinations, yoga 1: २ grahas')
    expect(d('Raman, yogas 5–6')).toBe('Raman, yogas 5–6')
    // `yoga` without Raman's name is the pañcāṅga's count, a figure; a place word inside a longer word is no place word
    expect(d('Harṣaṇa (yoga 14 of 27); Vyatīpāta and Vaidhṛti (yogas 17 and 27)')).toBe('Harṣaṇa (yoga १४ of २७); Vyatīpāta and Vaidhṛti (yogas १७ and २७)')
    expect(d('Ramanujan, yoga 3; footnotes 4')).toBe('Ramanujan, yoga ३; footnotes ४')
  })

  it('C99: a bare verse after a citation in the same sentence is cited; before any citation, after the sentence, or as a figure it is not', () => {
    expect(d('Muhūrta Cintāmaṇi 6.25–26: the enemy pairs of 6.26 graded by the Daivajña-manohara; the other 14 cells from software tables')).toBe(
      'Muhūrta Cintāmaṇi 6.25–26: the enemy pairs of 6.26 graded by the Daivajña-manohara; the other १४ cells from software tables',
    )
    expect(d('BPHS 3.5, read with 3.7–9 and 4.1.2, in 2 editions')).toBe('BPHS 3.5, read with 3.7–9 and 4.1.2, in २ editions')
    // before the first citation, and after the sentence ends: figures
    expect(d('6.26 before PD 15.1')).toBe('६.२६ before PD 15.1')
    expect(d('PD 15.1 holds. Then 6.26 is a figure!')).toBe('PD 15.1 holds. Then ६.२६ is a figure!')
    expect(d('PD 15.1 holds? 6.26 too')).toBe('PD 15.1 holds? ६.२६ too')
    // a ` · ` between two fields ends the sentence too (the strata's titles: a verse, then its weight)
    expect(d('BPHS 7.18–19 · weight 2.5 · D60')).toBe('BPHS 7.18–19 · weight २.५ · D60')
    expect(d('BPHS 7.18–19, with 7.20 · 2.5')).toBe('BPHS 7.18–19, with 7.20 · २.५')
    // the bare verse's shape: no leading zero, never part of a longer number, a clock time or a word
    expect(d('PD 15.1: 0.81 s, 05:30.5, 12:6.2, 1,234.5 and 6.26')).toBe('PD 15.1: ०.८१ s, ०५:३०.५, १२:६.२, १,२३४.५ and 6.26')
    // the stated limit: a decimal after a citation in the same sentence reads as a verse
    expect(d('BPHS 3.5 gives 1.5 rūpa. A rūpa is 60 virūpa')).toBe('BPHS 3.5 gives 1.5 rūpa. A rūpa is ६० virūpa')
  })

  it('reads a figure after `against` with no citation before it, a place word inside another word and a text named without numbers as figures', () => {
    expect(d('15 against 16; epoch 3; at 5 p.m.')).toBe('१५ against १६; epoch ३; at ५ p.m.')
    expect(d('BPHS, see 3 notes; Siddhānta Śiromaṇi 12')).toBe('BPHS, see ३ notes; Siddhānta Śiromaṇi 12')
    expect(d('BPHS (12 notes)')).toBe('BPHS (१२ notes)')
  })
})
