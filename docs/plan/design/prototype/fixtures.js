/* App-shell fixtures — NOT engine output. Library metadata, notes, activity log and gazetteer rows are
   user/app data that the real app stores in the vault; they are fixed here so screenshots are deterministic.
   Every astronomical or calendrical value on screen still comes from data.js (engine JSON). */
(function () {
  const A = window.APP;
  /* Shell clock: 2026-12-07 10:48:00 IST, exact (05:18:00 UTC). */
  A.now.jdUt = 2440587.5 + Date.UTC(2026, 11, 7, 5, 18, 0) / 86400000;
  A.library = {
    tags: { client: ['c1'], sample: ['c2'] },
    timeConfidence: { c1: '±15m', c2: 'exact' },
    pinned: [],
    homePlace: 'Chennai, Tamil Nadu',
  };
  /* Notes are anchored to semantic keys (NORTH-STAR §4.10): a period path, a graha, a house. */
  A.notes = [
    { id: 'n1', chart: 'c1', anchor: { kind: 'period', path: ['Ve', 'Me', 'Ju'] }, created: '2026-11-12', visibility: 'private',
      text: 'Asked about a move abroad. Revisit when the Śani PD begins; compare with D10 lagna lord.' },
  ];
  /* Activity log rows (vault events). Times are wall-clock IST on 2026-12-07. */
  A.activity = [
    { kind: 'copy', chart: 'c1', what: 'Copied D9 as SVG', when: '10:40' },
    { kind: 'open', chart: 'c1', what: 'Overview · D1 Candra D9', when: '10:31' },
    { kind: 'verify', what: 'Library verified · 2 charts recomputed, no drift', when: '09:02' },
    { kind: 'open', chart: 'c2', what: 'Daśā explorer', when: 'yesterday' },
    { kind: 'open', chart: 'c2', what: 'Vargas · grid', when: 'yesterday' },
  ];
})();
