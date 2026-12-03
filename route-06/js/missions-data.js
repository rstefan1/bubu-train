/**
 * @file The missions of the autumn journey: the harvest train.
 *
 * Bubu drives the harvest train down the valley of the Olt to the autumn
 * fair at Călimănești. The four flat wagons leave Sibiu empty and fill up on
 * the way (apples, quinces, pumpkins, grapes: see WAGON_LOADS in main.js);
 * at the fair the goods go to the stalls that asked for them.
 *
 * Every mission's `fact` teaches something true about the places on the way.
 * No brand or company names.
 */

/** @type {import('../../shared/js/missions/director.js').MissionPlan} */
export const HARVEST_MISSIONS = {
  travel: [
    // Sibiu → Tălmaciu: through the orchards, Bubu drives
    {
      segment: 0,
      from: 0.12,
      to: 0.96,
      type: 'signals',
      config: {
        id: 'signals-orchards',
        title: 'Semnalele din livezi',
        text: 'Trenul recoltei pornește prin livezi. Tu conduci trenul! La roșu, apasă „Oprește trenul”. La verde, apasă „Pornește trenul”.',
        signals: ['green', 'red', 'green', 'red'],
        fact: 'Semnalul de cale ferată e ca semaforul de pe stradă: roșu înseamnă stai, verde înseamnă poți merge.',
      },
    },
  ],
  stations: {
    sibiu: {
      ambience: 'station',
      type: 'driver-check',
      config: {
        id: 'driver-harvest',
        title: 'Trenul recoltei',
        text: 'O scrisoare pentru Bubu!',
        letter: {
          from: 'De la târgul de toamnă din Călimănești',
          lines: [
            'Dragă Bubu,',
            'Sâmbătă e târgul de toamnă la Călimănești, iar tarabele noastre sunt încă goale! Livezile și grădinile de pe Valea Oltului sunt pline de roade.',
            'Ne aduci, te rugăm, cu trenul recoltei:',
          ],
          needs: [
            { icon: '🍎', label: 'mere' },
            { icon: '🍐', label: 'gutui' },
            { icon: '🎃', label: 'dovleci' },
            { icon: '🍇', label: 'struguri' },
          ],
          sign: 'Te așteptăm! Negustorii din târg',
        },
        waybill: {
          train: 'Marfă 70315',
          from: 'Sibiu',
          to: 'Călimănești',
          date: '3 octombrie',
          time: '08:30',
          wagons: 'locomotivă diesel și 4 vagoane platformă, goale',
        },
        checkText: 'Înainte de plecare, mecanicul verifică locomotiva. Atinge pe rând fiecare lucru de pe fișă. Bubu îți arată unde este fiecare.',
        checks: [
          { part: 'headlights', hint: 'Verifică farurile', where: 'în fața locomotivei: un far jos și unul sus', icon: '💡', label: 'Farurile', fact: 'Toamna sunt des ceață și ploaie. Farurile aprinse fac trenul să se vadă de departe.' },
          { part: 'wheels', hint: 'Verifică roțile', where: 'jos, sub locomotivă', icon: '⚙️', label: 'Roțile', fact: 'Roțile de oțel ale trenului sunt verificate des: pe Valea Oltului linia are multe curbe.' },
          { part: 'fuel', hint: 'Verifică rezervorul', where: 'sub locomotivă, între roți', icon: '⛽', label: 'Rezervorul de motorină', fact: 'Pe Valea Oltului linia nu are fir electric deasupra, așa că aici merg locomotive diesel, cu motorină.' },
          { part: 'wagon', hint: 'Verifică vagonul', where: 'primul vagon, chiar în spatele locomotivei', icon: '🚃', label: 'Primul vagon', fact: 'Vagoanele platformă sunt goale. Pe drum le vom umple cu roadele toamnei!' },
          { part: 'horn', hint: 'Sună din claxon', where: 'pe acoperiș, deasupra cabinei din față', icon: '📯', label: 'Claxonul', fact: 'Cu claxonul, mecanicul anunță plecarea. Trenul recoltei pornește spre Valea Oltului!' },
        ],
        fact: 'Sibiul a fost Capitală Culturală Europeană în 2007. Centrul lui vechi are case cu ferestre mici în acoperiș, care par niște ochi.',
      },
    },
  },
  moments: [],
};
