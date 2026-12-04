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
    // Sibiu → Tălmaciu: through the orchards of the foothills, the young trees by the line
    {
      segment: 0,
      from: 0.1,
      to: 0.96,
      type: 'autumn-trees',
      config: {
        id: 'trees-autumn',
        title: 'Culorile toamnei',
        text: 'Pomii de lângă linie sunt încă verzi. Alege culoarea în care se schimbă fiecare toamna: mesteacănul se face galben, arțarul roșu, iar stejarul arămiu.',
        count: 3,
        trees: ['maple', 'birch', 'oak'],
        doneText: 'Toamna a ajuns la toți pomii de lângă linie!',
        fact: 'Toamna, frunzele nu mai fac verdele din care se hrănește copacul. Atunci se văd culorile galbene și roșii, care erau acolo și vara, ascunse.',
      },
    },
    // Tălmaciu → Podu Olt: the storks gather in the fields before flying south
    {
      segment: 1,
      from: 0.04,
      to: 0.97,
      type: 'storks',
      config: {
        id: 'storks-south',
        title: 'Berzele pleacă',
        text: 'E toamnă și berzele se adună pentru drumul lung spre țările calde. Atinge fiecare barză ca să zboare în stol.',
        count: 4,
        doneText: 'Stolul de berze a pornit spre Africa!',
        fact: 'Berzele zboară toamna până în Africa, peste zece mii de kilometri. Primăvara se întorc, de multe ori la același cuib.',
      },
    },
    // Podu Olt → Turnu Roșu: mushrooms in the moss of the woods
    {
      segment: 2,
      from: 0.04,
      to: 0.97,
      type: 'mushrooms',
      config: {
        id: 'mushrooms-woods',
        title: 'Ciupercile din pădure',
        text: 'În mușchiul de lângă linie au răsărit ciuperci. Atinge hribii maronii ca să-i pui în coș, dar ferește-te de muscărițe: cele roșii cu buline albe sunt otrăvitoare!',
        count: 6,
        bad: [1, 4],
        doneText: 'Coșul e plin de hribi pentru târg!',
        fact: 'Muscărița e frumoasă, dar otrăvitoare. Ciupercile se culeg doar împreună cu un adult care le cunoaște foarte bine.',
      },
    },
    // Turnu Roșu → Lotru: the gorge of the Olt, rafters on the river beside the line
    {
      segment: 3,
      from: 0.06,
      to: 0.94,
      type: 'raft',
      config: {
        id: 'raft-olt',
        title: 'Cu pluta pe Olt',
        text: 'Pe Olt, chiar lângă linie, coboară plutele! Bubu încearcă una. Mișcă degetul stânga-dreapta ca să ocolești stâncile.',
        rocks: 12,
        fact: 'Defileul Oltului desparte munții Carpați. Pe vremuri, plutașii coborau pe Olt bușteni legați între ei, ca pe niște plute uriașe.',
      },
    },
    // Lotru → Cozia: chamois hide behind the rocks under the Cozia mountain
    {
      segment: 4,
      from: 0.04,
      to: 0.97,
      type: 'chamois',
      config: {
        id: 'chamois-cozia',
        title: 'Caprele negre',
        text: 'Sub muntele Cozia, după pietre, s-au ascuns capre negre. Uită-te după cornițele lor și atinge piatra ca să sară capra pe ea.',
        count: 6,
        empty: [1, 4],
        doneText: 'Ai găsit toate caprele negre!',
        fact: 'Muntele Cozia e parc național. Caprele negre au copite care se prind de stâncă, așa că sar ușor pe pereți de piatră pe care omul nu poate urca.',
      },
    },
    // Cozia → Călimănești: the fair is being got ready, garlands of little flags by the line
    {
      segment: 5,
      from: 0.06,
      to: 0.97,
      type: 'garland',
      config: {
        id: 'garland-fair',
        title: 'Ghirlandele târgului',
        text: 'Oamenii din târg au atârnat ghirlande cu stegulețe. Culorile se repetă, dar ultimul steguleț lipsește. Alege culoarea care vine la rând!',
        count: 4,
        patterns: [['red', 'yellow'], ['blue', 'green', 'green'], ['yellow', 'red', 'blue'], ['green', 'green', 'red']],
        doneText: 'Ghirlandele sunt gata. Târgul ne așteaptă!',
        fact: 'Călimăneștiul e o stațiune cu ape minerale calde. Oamenii vin aici din toată țara să se odihnească și să se plimbe pe malul Oltului.',
      },
    },
  ],
  stations: {
    calimanesti: {
      ambience: 'station',
      type: 'harvest-fair',
      config: {
        id: 'fair-calimanesti',
        title: 'Târgul de toamnă',
        text: 'Am ajuns la târg! Fiecare negustor are pe tarabă lista cu ce a cerut. Trage fructele din lăzile trenului la tarabele care le-au cerut.',
        stalls: [
          { name: 'Tanti Ileana', wants: { apples: 3, quinces: 1 } },
          { name: 'Nea Vasile', wants: { pumpkins: 2, apples: 1 } },
          { name: 'Bunica Lina', wants: { grapes: 2, quinces: 2 } },
        ],
        doneText: 'Tarabele sunt pline, târgul de toamnă poate începe!',
        fact: 'Călimănești e o stațiune cunoscută pentru apele ei minerale calde, care izvorăsc din adâncul pământului.',
      },
      then: [
        {
          type: 'grapes',
          config: {
            id: 'grapes-calimanesti',
            title: 'Călcăm strugurii',
            text: 'La târg, strugurii se calcă în picioare, ca pe vremuri! Apasă pe rând piciorul stâng și piciorul drept ca Bubu să facă must.',
            steps: 24,
            doneText: 'Must dulce pentru toată lumea! Ce călătorie frumoasă de toamnă!',
            fact: 'Din struguri se face mustul, un suc dulce. Pe dealurile de lângă Valea Oltului cresc vii de sute de ani.',
          },
        },
      ],
    },
    cozia: {
      ambience: 'fields',
      type: 'toaca',
      config: {
        id: 'toaca-cozia',
        title: 'Toaca de la Cozia',
        text: 'La mănăstirea Cozia, un călugăr bate toaca. Ascultă ritmul lui, apoi bate și tu la fel, atingând ecranul.',
        rhythms: ['ssl', 'sls', 'lssl'],
        doneText: 'Toaca a răsunat peste valea Oltului!',
        fact: 'Mănăstirea Cozia a fost ridicată de domnitorul Mircea cel Bătrân acum peste 600 de ani. Toaca e o scândură lungă din lemn: când e bătută, îi cheamă pe oameni la slujbă.',
      },
    },
    lotru: {
      ambience: 'fields',
      type: 'leaves',
      config: {
        id: 'leaves-lotru',
        title: 'Frunze pe linie',
        text: 'Vântul a adus un covor de frunze pe linie, iar pe frunzele ude roțile trenului alunecă! Mătură-le cu degetul, în mișcări lungi.',
        leaves: 80,
        doneText: 'Linia e curată, roțile nu mai alunecă!',
        fact: 'Toamna, frunzele căzute pe șine fac un strat lunecos, ca săpunul. Trenurile speciale curăță atunci liniile cu jeturi de apă.',
      },
    },
    'podu-olt': {
      ambience: 'fields',
      type: 'basket',
      config: {
        id: 'apples-podu-olt',
        title: 'Merele din livadă',
        text: 'În livadă cad merele coapte! Mișcă degetul stânga-dreapta ca Bubu să le prindă în coș. Ferește-te de merele viermănoase!',
        apples: 10,
        flag: 'loaded-apples',
        doneText: 'Coșurile cu mere sunt pe primul vagon!',
        fact: 'Mărul e fructul cel mai cultivat în România. Toamna, merele se culeg cu mâna, ca să nu se lovească.',
      },
    },
    'turnu-rosu': {
      ambience: 'fields',
      type: 'packing',
      config: {
        id: 'packing-turnu-rosu',
        title: 'Lăzile cu struguri',
        text: 'Podgorenii au adus lăzi cu struguri. Încarcă-le pe ultimul vagon, fără să rămână niciun loc gol. Lăzile au forme diferite: gândește-te bine!',
        board: [
          'AABBCC',
          'ADDBEC',
          'FDGGEE',
          'FFGHHH',
        ],
        fruits: { A: 'grapes', B: 'grapes', C: 'grapes', D: 'grapes', E: 'grapes', F: 'grapes', G: 'grapes', H: 'grapes' },
        flags: ['loaded-grapes'],
        result: 'Strugurii sunt pe vagon!',
        doneText: 'Toate cele patru vagoane sunt pline. Mergem la târg!',
        fact: 'Turnu Roșu își are numele de la un turn vechi de apărare, de lângă Olt. Se spune că zidurile lui s-au înroșit în urma unei bătălii.',
      },
    },
    talmaciu: {
      ambience: 'fields',
      type: 'packing',
      config: {
        id: 'packing-talmaciu',
        title: 'Încărcăm vagoanele',
        text: 'Lăzile cu gutui și dovleci trebuie încărcate pe vagon. Trage-le pe vagon așa încât să nu rămână niciun loc gol!',
        board: [
          'AABBBC',
          'ADDEEC',
          'FDDEEC',
          'FFGGHH',
        ],
        fruits: { A: 'quinces', B: 'quinces', C: 'quinces', D: 'pumpkins', E: 'pumpkins', F: 'quinces', G: 'pumpkins', H: 'quinces' },
        flags: ['loaded-quinces', 'loaded-pumpkins'],
        result: 'Gutuile și dovlecii sunt pe vagoane!',
        doneText: 'Vagoanele 2 și 3 sunt pline, fără niciun loc gol!',
        fact: 'Gutuia seamănă cu un măr galben, dar e tare și acrișoară. Din ea se face o dulceață foarte parfumată.',
      },
    },
    sibiu: {
      ambience: 'station',
      type: 'station-clock',
      config: {
        id: 'clock-sibiu',
        title: 'Trenul recoltei',
        text: 'Mecanicul trebuie să știe orele trenului. Rotește cu degetul acul cel mare până ceasul arată ora de pe foaia de parcurs, apoi apasă „Gata!”.',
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
        start: 8 * 60,
        times: [
          { label: 'Plecarea din Sibiu', minutes: 8 * 60 + 30 },
          { label: 'Plecarea din Tălmaciu', minutes: 8 * 60 + 55 },
          { label: 'Sosirea la Călimănești', minutes: 10 * 60 + 30 },
        ],
        doneText: 'Mecanicul Bubu știe toate orele trenului!',
        fact: 'Sibiul a fost Capitală Culturală Europeană în 2007. Centrul lui vechi are case cu ferestre mici în acoperiș, care par niște ochi.',
      },
    },
  },
  moments: [
    {
      segment: 1,
      at: 0.5,
      kicker: 'Uite!',
      title: 'Oltul',
      text: 'Trecem peste Olt! De aici, râul și trenul merg împreună, prin munți, până la Călimănești.',
    },
    {
      segment: 2,
      at: 0.78,
      kicker: 'Uite!',
      title: 'Defileul Oltului',
      text: 'Intrăm printre munți! Oltul și-a săpat drumul prin Carpați, iar linia ferată merge chiar pe malul lui.',
    },
  ],
};
