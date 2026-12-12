# Release notes

## Changes in this release

**This list is not complete yet.** It gives five changes so far. These entries are still to be written before release
(plan-final INT item 3, plan-fixes E-INT item 1):

- the other default changes, each with the note that existing users are asked through the in-app notice: the Mandi
  point (`jaimini.upagraha.mandiPoint`, D2), the masa and year of charts under a non-Lahiri ayanamsa
  (`panchanga.calendarAyanamsa`, D5) and the USER ayanamsa (`core.ayanamsa.userAyanT0Kind`);
- births on local, Paris or Dublin mean time (LMT, PMT, DMT);
- births before 1970 where the backzone time-zone data differ;
- polar charts;
- births before 1800;
- the advice to choose "Always Allow" in the Keychain prompt after each update, until the app is signed.

Written so far:

- **Rāhu and Ketu in transit are judged like the Sun.** In the transit (gochara) view the nodes are now favourable in
  the 3rd, 6th, 10th and 11th houses from the natal Moon, the Sun's houses, because Phaladīpikā 26.2 says the two
  serpents act like the Sun. The other reading, both nodes like Saturn (the 3rd, 6th and 11th), can still be chosen in
  Settings ("Rāhu and Ketu in gochara": "As Saturn"). It is marked unverified, because no verse for it was found.
  (transits §5.2; docs/plan/SCOPE.md ruling 1)
- **Births in what is now Northern Ireland from 1880 to 1916, and in Alsace and Moselle from 1893 to 1918, are read on
  the legal clock of the time.** By law Ireland kept Dublin Mean Time (25 minutes 21 seconds behind Greenwich) from 2
  August 1880 until 1 October 1916, with Irish summer time in 1916. Alsace and Moselle, then part of Germany, kept
  German time (one hour ahead of Greenwich) from 1 April 1893, with German summer time from 1916 to 1918; the day the
  clocks there went back to French time is not recorded, so the app ends German time at the Armistice, 11 November
  1918. The time-zone database gives what is now Northern Ireland London's clock, and Alsace and Moselle Paris's
  clocks, for those years, which were not the clocks people there used. The rest of Ireland is on Dublin's zone, whose
  data already give Dublin Mean Time for those years. There the legal clock affects only birth times near midnight on
  1–2 August 1880 (within about 17 minutes of it in the far west, less further east), because Dublin Mean Time now
  begins everywhere in Ireland at midnight of the birthplace's own mean time. Charts there from 2 August 1880 to 21 May
  1916 still differ from the previous release, for another reason: by default it read those years on the birthplace's
  own mean time, not on Dublin Mean Time, so a birth at Cork now falls 8½ minutes earlier (the entry on Dublin Mean
  Time, still to be written, gives the details). A birth time in these places and years is now read on
  the legal clock by default, and the chart says which law it followed. The reading the time-zone database would give
  is offered beside it, for a birth record that was written in that other time. Within about 3 km of today's border of
  Moselle and Alsace the old frontier is not certain, so there the time-zone database's reading stays and the note
  says that German time may have applied. (astro-core §4.4, LM-10; docs/plan/SCOPE.md ruling 3)
- **Such a chart saves and reopens on the clock it was computed with.** Saving one of these charts, which an earlier
  build of this release refused, now works, and reopening it keeps the legal-clock reading it was saved with; it is
  not re-read, like every saved chart.
- **Iṣṭa and Kaṣṭa phala of the Sun and the Moon are corrected.** Under the default method ("Geometric mean", Raman
  §138–139) each graha's Iṣṭa and Kaṣṭa are built from its Uccha bala and a cheṣṭā value C. For the Sun and the Moon
  that value now follows BPHS 28.3–4 and Raman §136–137 (Ex. 60–63): the Sun's is his sāyana longitude plus 90°,
  folded to 0–180° and divided by 3; the Moon's is the distance from the Sun to the Moon, folded the same way and
  divided by 3. Before, the Sun used his Ayana bala and the Moon her Pakṣa bala. So the Sun's Iṣṭa and Kaṣṭa change in
  every chart. The Moon's change where her Pakṣa bala takes the malefic value (a waning Moon under "Waxing only", or a
  Moon outside the Aṣṭamī-to-Aṣṭamī span under that setting); under the default "Always benefic" they do not. The
  values always stay between 0 and 60, nothing is clipped, and the old warning about a negative product no longer
  appears. The "BPHS raśmi average" method already used these values and is unchanged. (strength §B8)
- **The Moon's Pakṣa bala now follows her phase through the whole month** ("Always benefic"), for new settings. Saved
  settings keep "Waxing only" until you adopt the change from the notice. In charts with a waning Moon (about half)
  her Ṣaḍbala changes by up to 120 virūpas: up just after Full Moon, down just before New Moon. The change also reaches
  the Bhāva bala of every house whose middle lies in Cancer, the Moon's sign, by the same amount. Where every
  quadrant of the chart spans at least 45° there are at most two such houses; at high latitudes, where one is
  narrower, there can be three or four (in the test charts, houses 2–4 at Oslo and houses 1–4 at 66.3° N). Her
  nature for aspects and for Mercury is unchanged: a waning Moon is still a malefic there. (strength §B3.2, D21;
  vector E7b-BB-01)
