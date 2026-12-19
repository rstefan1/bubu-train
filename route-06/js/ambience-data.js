/**
 * @file The sound of the places of the autumn journey: what is heard under
 * the station missions and along the way (see shared/js/audio/ambience.js).
 *
 * The levels are relative to the running train (1 = just as loud): a place
 * is a soft background, never louder than the journey. In the gorge the Olt
 * is heard all the way; the autumn forest still has its birds, a woodpecker,
 * a jay and crows.
 */

/** @typedef {import('../../shared/js/audio/ambience.js').Place} HarvestPlace */

/** @type {import('../../shared/js/audio/ambience.js').AmbienceLayer} */
// (soft: it is heard all the way through the gorge, so it must never cover the train)
const RIVER = { sound: 'river', level: 0.12 };

/**
 * The autumn forest: birds, a woodpecker, a jay, crows.
 * @type {import('../../shared/js/audio/ambience.js').AmbienceEvent[]}
 */
const WOODS = [
  { sound: 'birdsong', first: [2, 4], every: [5, 10], spread: 0.8 },
  { sound: 'woodpecker', first: [5, 10], every: [12, 22], spread: 0.9 },
  { sound: 'jay', first: [8, 14], every: [18, 32], spread: 0.8 },
  { sound: 'crow', first: [10, 18], every: [25, 40], spread: 0.8 },
];

/** @type {Record<string, HarvestPlace>} */
export const HARVEST_PLACES = {
  /** a big station: people on the platform, the crowd */
  station: {
    layers: [{ sound: 'station-platform', level: 0.6 }, { sound: 'station-crowd', level: 0.5 }],
    events: [{ sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 }],
  },
  /** a small station by the Olt */
  fields: { layers: [RIVER], events: WOODS },
};

/** @type {Record<string, import('../../shared/js/audio/ambience.js').AmbienceEvent[]>} what is heard in each landscape by day */
const TRAVEL_EVENTS = {
  city: [{ sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 }],
  hills: [{ sound: 'crow', first: [6, 12], every: [18, 32], spread: 0.8 }, { sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 }],
  orchard: [{ sound: 'birdsong', first: [1, 3], every: [4, 8], spread: 0.8 }],
  woods: WOODS,
  gorge: WOODS,
};

/** The landscapes beside the Olt, where the river is heard. */
const BY_THE_RIVER = new Set(['woods', 'gorge']);

/** @type {Map<string, HarvestPlace>} the same place object for the same landscape */
const travelCache = new Map();

/**
 * The sound of the landscape the train is going through.
 * @param {string} biome
 * @returns {HarvestPlace | null}
 */
export function travelPlace(biome) {
  const events = TRAVEL_EVENTS[biome];
  if (!events) return null;
  let place = travelCache.get(biome);
  if (!place) {
    place = { layers: BY_THE_RIVER.has(biome) ? [RIVER] : [], events };
    travelCache.set(biome, place);
  }
  return place;
}
