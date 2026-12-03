/**
 * @file The sound of the places of the Easter journey: what is heard under
 * the station missions and along the way (see shared/js/audio/ambience.js).
 *
 * The levels are relative to the running train (1 = just as loud): a place
 * is a soft background, never louder than the journey. It is spring: the
 * forests and the orchards are full of birds; there is no winter wind and
 * no snow falling off the branches. At night (Anina, waiting for the
 * Resurrection) only an owl is heard.
 */

/** @typedef {import('../../shared/js/audio/ambience.js').Place} EasterPlace */

/**
 * The beech forest by day: birds singing, a woodpecker, a jay, a twig.
 * @type {import('../../shared/js/audio/ambience.js').AmbienceEvent[]}
 */
const WOODS_DAY = [
  { sound: 'birdsong', first: [1, 3], every: [3, 7], spread: 0.8 },
  { sound: 'woodpecker', first: [5, 10], every: [12, 22], spread: 0.9 },
  { sound: 'jay', first: [8, 14], every: [18, 32], spread: 0.8 },
  { sound: 'twig', first: [5, 10], every: [12, 22], spread: 0.8 },
];

/** @type {Record<string, EasterPlace>} */
export const EASTER_PLACES = {
  /** the station of a little town: people on the platform, birds in the gardens */
  station: {
    layers: [{ sound: 'station-platform', level: 0.5 }],
    events: [{ sound: 'birdsong', first: [2, 5], every: [5, 10], spread: 0.8 }],
  },
  /** a stop in the forest */
  forest: { layers: [], events: WOODS_DAY },
  /** the night of the Resurrection */
  night: { layers: [], events: [{ sound: 'owl', first: [3, 6], every: [14, 24], spread: 0.8 }] },
};

/** @type {Record<string, import('../../shared/js/audio/ambience.js').AmbienceEvent[]>} what is heard in each landscape by day */
const TRAVEL_EVENTS = {
  city: [{ sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 }],
  orchard: [{ sound: 'birdsong', first: [1, 3], every: [4, 8], spread: 0.8 }],
  hills: [
    { sound: 'crow', first: [6, 12], every: [18, 32], spread: 0.8 },
    { sound: 'birdsong', first: [2, 5], every: [6, 12], spread: 0.8 },
  ],
  woods: WOODS_DAY,
  forest: WOODS_DAY,
};

/** @type {Map<string, EasterPlace>} the same place object for the same landscape */
const travelCache = new Map();

/**
 * The sound of the landscape the train is going through.
 * @param {string} biome
 * @returns {EasterPlace | null}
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
