/**
 * @file The missions of the summer journey: what Bubu does on the way to the
 * sea and at every station, on the first day of the summer holidays.
 *
 * Bubu is the lifeguard of the summer: she packs the beach bag, flies a kite
 * over the Bărăgan, fishes on the Borcea, knocks on watermelons at Medgidia,
 * talks with the ships from the lighthouse of Constanța, fills the lock at
 * Agigea, and on the beaches throws lifebuoys, frisbees and balls.
 *
 * Every mission's `fact` teaches something true about the places on the way.
 * No brand or company names.
 */

/** @type {import('../../shared/js/missions/director.js').MissionPlan} */
export const SEASIDE_MISSIONS = {
  travel: [],
  stations: {
    'eforie-nord': {
      ambience: 'beach',
      type: 'throw',
      config: {
        id: 'lifebuoy-eforie',
        title: 'Salvamarul Bubu',
        text: 'Bubu e salvamar azi! Un înotător face semne că are nevoie de ajutor. Trage înapoi cu degetul și dă drumul, ca să arunci colacul lângă el.',
        thing: 'lifebuoy',
        targets: [
          { x: 0.45, depth: 0.8, wind: 0 },
          { x: 0.62, depth: 0.5, wind: 0.5 },
          { x: 0.8, depth: 0.25, wind: -0.6 },
        ],
        doneText: 'Toți înotătorii sunt în siguranță pe mal!',
        fact: 'Pe plajă, înoți doar unde e salvamar și steagul e verde. Steagul roșu înseamnă că marea e periculoasă.',
      },
    },
  },
  moments: [],
};
