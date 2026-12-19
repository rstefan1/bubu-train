/**
 * @file The autumn journey: Sibiu → Valea Oltului → Călimănești, early in
 * October, on the harvest train.
 *
 * The train leaves Sibiu through the orchards of the foothills, crosses the
 * Olt at Podu Olt and enters the gorge of the Olt at Turnu Roșu, by the
 * ruin of the old Red Tower. It follows the river through the mountains,
 * over the Lotru at Lotru, past the Cozia monastery, to the spa town of
 * Călimănești, where the autumn fair waits for its goods. Every stop is a
 * real one (lines 200 and 201).
 *
 * The line has no overhead wire, so a diesel locomotive pulls the four
 * flat wagons. It leaves Sibiu in the morning and reaches Călimănești
 * before eleven, in the golden light of the autumn day of
 * shared/js/world/lighting.js.
 *
 * The landmarks of Turnu Roșu and Cozia stand to the left of their stations,
 * behind the flat wagons, which leave them in view.
 *
 * The fields of every segment are explained in route-01/js/route-data.js.
 */

/** @type {import('../../shared/js/journey/route.js').RouteData} */
export const HARVEST_ROUTE = {
  firstDay: 3,
  sky: 'autumnDay',
  season: 'autumn',

  stations: [
    { id: 'sibiu', name: 'Sibiu', depart: '3 08:30', size: 'large' },
    { id: 'talmaciu', name: 'Tălmaciu', arrive: '3 08:52', depart: '3 08:55', size: 'small' },
    { id: 'podu-olt', name: 'Podu Olt', arrive: '3 09:05', depart: '3 09:08', size: 'small' },
    { id: 'turnu-rosu', name: 'Turnu Roșu', arrive: '3 09:15', depart: '3 09:17', size: 'small', backdrop: { kind: 'red-tower', at: -560 } },
    { id: 'lotru', name: 'Lotru', arrive: '3 09:58', depart: '3 10:00', size: 'small' },
    { id: 'cozia', name: 'Cozia', arrive: '3 10:22', depart: '3 10:24', size: 'small', backdrop: { kind: 'cozia-monastery', at: -600 } },
    { id: 'calimanesti', name: 'Călimănești', arrive: '3 10:32', size: 'small' },
  ],

  segments: [
    // Sibiu → Tălmaciu: out of the city, through the orchards of the foothills, the
    // Făgăraș mountains far ahead
    {
      duration: 28,
      biomes: [[0, 'city'], [0.2, 'hills'], [0.5, 'orchard']],
      train: 'harvest',
    },
    // Tălmaciu → Podu Olt: more orchards, and over the Olt, just before its station
    {
      duration: 28,
      biomes: [[0, 'orchard'], [0.6, 'woods']],
      features: [{ type: 'bridge', at: 0.6, length: 900, depth: 240, water: true }],
      train: 'harvest',
    },
    // Podu Olt → Turnu Roșu: through the woods to the mouth of the gorge
    {
      duration: 28,
      biomes: [[0, 'woods'], [0.72, 'gorge']],
      train: 'harvest',
    },
    // Turnu Roșu → Lotru: the long ride through the gorge of the Olt, between the
    // mountains, the river beside the track all the way, and over the Lotru at the end
    {
      duration: 36,
      biomes: [[0, 'gorge']],
      features: [{ type: 'bridge', at: 0.8, length: 900, depth: 260, water: true, riverBeside: true }],
      train: 'harvest',
    },
    // Lotru → Cozia: the gorge again, the Cozia mountain on the left
    {
      duration: 28,
      biomes: [[0, 'gorge']],
      train: 'harvest',
    },
    // Cozia → Călimănești: past the monastery, into the spa town
    {
      duration: 30,
      biomes: [[0, 'gorge'], [0.6, 'city']],
      train: 'harvest',
    },
  ],
};
