/**
 * @file The summer journey: București → Constanța → Mangalia, on the first
 * day of the summer holidays, on the train to the seaside.
 *
 * The train crosses the Bărăgan plain, the Borcea arm of the Danube at
 * Fetești and the Danube itself at Cernavodă, next to Anghel Saligny's old
 * bridge (1895), then the low hills of Dobrogea to Medgidia and Constanța.
 * From there it runs south along the coast, over the Danube–Black Sea Canal
 * at Agigea, to the resorts of Eforie, Costinești and Mangalia. Every stop
 * is a real one on line 800.
 *
 * It leaves București in the morning and reaches Mangalia before noon; the
 * long summer day of shared/js/world/lighting.js has room for missions on
 * the beach until the sunset.
 *
 * The fields of every segment are explained in route-01/js/route-data.js.
 */

/** @type {import('../../shared/js/journey/route.js').RouteData} */
export const SEASIDE_ROUTE = {
  firstDay: 21,
  sky: 'summerDay',
  season: 'summer',

  stations: [
    { id: 'bucuresti-nord', name: 'București Nord', short: 'București', depart: '21 07:00', size: 'large' },
    { id: 'fetesti', name: 'Fetești', arrive: '21 08:40', depart: '21 08:42', size: 'small' },
    { id: 'cernavoda-pod', name: 'Cernavodă Pod', short: 'Cernavodă', arrive: '21 09:00', depart: '21 09:02', size: 'small' },
    { id: 'medgidia', name: 'Medgidia', arrive: '21 09:28', depart: '21 09:30', size: 'small' },
    { id: 'constanta', name: 'Constanța', arrive: '21 10:00', depart: '21 10:15', size: 'large' },
    { id: 'agigea-ecluza', name: 'Agigea Ecluză', short: 'Agigea', arrive: '21 10:30', depart: '21 10:31', size: 'small' },
    { id: 'eforie-nord', name: 'Eforie Nord', short: 'Eforie', arrive: '21 10:40', depart: '21 10:42', size: 'small' },
    { id: 'costinesti', name: 'Costinești', arrive: '21 11:00', depart: '21 11:02', size: 'small' },
    { id: 'mangalia', name: 'Mangalia', arrive: '21 11:35', size: 'small' },
  ],

  segments: [
    // București Nord → Fetești: out of the city and across the Bărăgan, wheat and sunflowers
    // as far as the eye can see
    {
      duration: 34,
      biomes: [[0, 'city'], [0.18, 'fields'], [0.55, 'plain'], [0.7, 'fields']],
      train: 'seaside',
    },
    // Fetești → Cernavodă Pod: over the Borcea arm of the Danube, across the island
    // between the arms, and over the Danube, beside Saligny's bridge
    {
      duration: 26,
      biomes: [[0, 'plain'], [0.4, 'fields']],
      features: [
        { type: 'bridge', at: 0.16, length: 1500, depth: 260, water: true },
        { type: 'bridge', at: 0.6, length: 2600, depth: 300, water: true },
      ],
      train: 'seaside',
    },
    // Cernavodă Pod → Medgidia: the low, open hills of Dobrogea, with wind turbines
    {
      duration: 26,
      biomes: [[0, 'fields'], [0.45, 'plain'], [0.6, 'fields']],
      train: 'seaside',
    },
    // Medgidia → Constanța: along the Danube–Black Sea Canal, and into the big port city
    {
      duration: 26,
      biomes: [[0, 'canal'], [0.8, 'city']],
      train: 'seaside',
    },
    // Constanța → Agigea Ecluză: south out of the city, over the Danube–Black Sea Canal
    {
      duration: 28,
      biomes: [[0, 'city'], [0.45, 'fields']],
      features: [{ type: 'bridge', at: 0.55, length: 1100, depth: 260, water: true }],
      train: 'seaside',
    },
    // Agigea Ecluză → Eforie Nord: the first sight of the sea
    {
      duration: 26,
      biomes: [[0, 'fields'], [0.2, 'coast']],
      train: 'seaside',
    },
    // Eforie Nord → Costinești: along the beaches
    {
      duration: 28,
      biomes: [[0, 'coast'], [0.45, 'fields'], [0.7, 'coast']],
      train: 'seaside',
    },
    // Costinești → Mangalia: past Olimp, Neptun and Saturn, by the sea, to the last station
    {
      duration: 30,
      biomes: [[0, 'coast'], [0.85, 'city']],
      train: 'seaside',
    },
  ],
};
