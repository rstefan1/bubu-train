/**
 * @file The Easter journey: Oravița → Anina, on Holy Saturday, early in May,
 * on the "Semmering of Banat", the oldest mountain railway in Romania
 * (opened in 1863).
 *
 * The line climbs from the little town of Oravița through the beech forests
 * of the Banat mountains to the mining town of Anina and stops at every one
 * of its real stops: Brădișoru de Jos, Dobrei, Lișava, Ciudanovița and
 * Gârliște. It has 14 tunnels and 10 viaducts, all of them here, in their
 * order along the line: the steepest climb is between Lișava and Gârliște,
 * and the longest tunnel (660 m) starts right after Gârliște.
 *
 * The trip takes about two hours, as the real one does. At Anina the time
 * flies to the night of the Resurrection, past midnight, which is why the
 * journey has the Easter sky of shared/js/world/lighting.js.
 *
 * The fields of every segment are explained in route-01/js/route-data.js.
 */

/** @type {import('../../shared/js/journey/route.js').RouteData} */
export const EASTER_ROUTE = {
  firstDay: 1,
  sky: 'easter',
  season: 'spring',

  stations: [
    { id: 'oravita', name: 'Oravița', depart: '1 09:00', size: 'small' },
    { id: 'bradisoru-de-jos', name: 'Brădișoru de Jos', short: 'Brădișoru', arrive: '1 09:18', depart: '1 09:20', size: 'small' },
    { id: 'dobrei', name: 'Dobrei', arrive: '1 09:38', depart: '1 09:40', size: 'small' },
    { id: 'lisava', name: 'Lișava', arrive: '1 10:00', depart: '1 10:05', size: 'small' },
    { id: 'ciudanovita', name: 'Ciudanovița', arrive: '1 10:25', depart: '1 10:27', size: 'small' },
    { id: 'garliste', name: 'Gârliște', arrive: '1 10:48', depart: '1 10:50', size: 'small' },
    { id: 'anina', name: 'Anina', arrive: '1 11:15', size: 'small', backdrop: { kind: 'anina-mine' } },
  ],

  segments: [
    // Oravița → Brădișoru de Jos: out of the little town, past cherry orchards in
    // blossom, into the valley; the first tunnel and the first viaduct
    // (short, the tunnel in its middle: the bats' mission starts right after the departure,
    // and the train never runs long with nothing to do before or after it)
    {
      duration: 18,
      biomes: [[0, 'city'], [0.12, 'orchard'], [0.4, 'woods']],
      features: [
        { type: 'viaduct', at: 0.26, length: 560, depth: 300 },
        { type: 'tunnel', at: 0.52, length: 650 },
      ],
      train: 'regional',
    },
    // Brădișoru de Jos → Dobrei: the beech forest; three tunnels, two viaducts
    {
      duration: 26,
      biomes: [[0, 'woods'], [0.45, 'hills'], [0.6, 'woods']],
      features: [
        { type: 'tunnel', at: 0.14, length: 700 },
        { type: 'viaduct', at: 0.36, length: 520, depth: 320 },
        { type: 'tunnel', at: 0.56, length: 600 },
        { type: 'viaduct', at: 0.72, length: 600, depth: 340 },
        { type: 'tunnel', at: 0.86, length: 500 },
      ],
      train: 'regional',
    },
    // Dobrei → Lișava: the line winds along the slopes, in and out of the hills
    {
      duration: 28,
      biomes: [[0, 'woods'], [0.7, 'hills']],
      features: [
        { type: 'tunnel', at: 0.12, length: 640 },
        { type: 'viaduct', at: 0.3, length: 540, depth: 330 },
        { type: 'tunnel', at: 0.5, length: 760 },
        { type: 'tunnel', at: 0.7, length: 560 },
        { type: 'viaduct', at: 0.86, length: 500, depth: 280 },
      ],
      train: 'regional',
    },
    // Lișava → Ciudanovița: the Jitin viaduct, the highest of the line, high over its valley
    {
      duration: 26,
      biomes: [[0, 'hills'], [0.25, 'woods']],
      features: [
        { type: 'viaduct', at: 0.16, length: 760, depth: 420 },
        { type: 'tunnel', at: 0.42, length: 700 },
        { type: 'viaduct', at: 0.62, length: 520, depth: 320 },
        { type: 'tunnel', at: 0.82, length: 620 },
      ],
      train: 'regional',
    },
    // Ciudanovița → Gârliște: the steepest climb of the line, through the forest; three
    // tunnels, two viaducts
    {
      duration: 28,
      biomes: [[0, 'woods'], [0.5, 'forest'], [0.75, 'woods']],
      features: [
        { type: 'tunnel', at: 0.12, length: 680 },
        { type: 'viaduct', at: 0.32, length: 560, depth: 360 },
        { type: 'tunnel', at: 0.52, length: 720 },
        { type: 'viaduct', at: 0.68, length: 480, depth: 300 },
        { type: 'tunnel', at: 0.82, length: 600 },
      ],
      train: 'regional',
    },
    // Gârliște → Anina: the longest tunnel right after the station, a last viaduct and a
    // last tunnel, and down into the mining town
    // (the flocks of sheep on the line stand between them, see missions-data.js)
    {
      duration: 26,
      biomes: [[0, 'woods'], [0.55, 'hills'], [0.86, 'city']],
      features: [
        { type: 'tunnel', at: 0.1, length: 1900 },
        { type: 'viaduct', at: 0.46, length: 600, depth: 340 },
        { type: 'tunnel', at: 0.67, length: 560 },
      ],
      train: 'regional',
    },
  ],
};
