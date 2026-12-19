/**
 * @file The sound of the places of the summer journey: what is heard under
 * the station missions and along the way (see shared/js/audio/ambience.js).
 *
 * The levels are relative to the running train (1 = just as loud): a place
 * is a soft background, never louder than the journey. It is summer: birds
 * in the fields and in the towns; the game has no sound of the sea yet, so
 * the coast is heard as the fields are, until one is added.
 */

/** @typedef {import('../../shared/js/audio/ambience.js').Place} SeasidePlace */

/** @type {Record<string, SeasidePlace>} */
export const SEASIDE_PLACES = {
  /** a big station: people on the platform, the crowd */
  station: {
    layers: [{ sound: 'station-platform', level: 0.6 }, { sound: 'station-crowd', level: 0.5 }],
    events: [{ sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 }],
  },
  /** a small station in the fields */
  fields: { layers: [], events: [{ sound: 'birdsong', first: [2, 5], every: [5, 10], spread: 0.8 }] },
  /** the beach: only the train and the missions' own sounds (the sea still has no recording) */
  beach: { layers: [], events: [] },
};

/** @type {Record<string, import('../../shared/js/audio/ambience.js').AmbienceEvent[]>} what is heard in each landscape by day */
const TRAVEL_EVENTS = {
  city: [{ sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 }],
  plain: [{ sound: 'crow', first: [4, 9], every: [14, 28], spread: 0.8 }, { sound: 'birdsong', first: [3, 6], every: [8, 14], spread: 0.8 }],
  fields: [{ sound: 'birdsong', first: [2, 5], every: [5, 10], spread: 0.8 }],
  hills: [{ sound: 'crow', first: [6, 12], every: [18, 32], spread: 0.8 }, { sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 }],
  coast: [{ sound: 'birdsong', first: [4, 8], every: [10, 18], spread: 0.8 }],
};

/** @type {Map<string, SeasidePlace>} the same place object for the same landscape */
const travelCache = new Map();

/**
 * The sound of the landscape the train is going through.
 * @param {string} biome
 * @returns {SeasidePlace | null}
 */
export function travelPlace(biome) {
  const events = TRAVEL_EVENTS[biome];
  if (!events) return null;
  let place = travelCache.get(biome);
  if (!place) {
    place = { layers: [], events };
    travelCache.set(biome, place);
  }
  return place;
}
