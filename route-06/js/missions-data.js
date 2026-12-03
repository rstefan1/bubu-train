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
      at: 0.55,
      kicker: 'Uite!',
      title: 'Defileul Oltului',
      text: 'Intrăm printre munți! Oltul și-a săpat drumul prin Carpați, iar linia ferată merge chiar pe malul lui.',
    },
    {
      segment: 4,
      at: 0.45,
      kicker: 'Știai că?',
      title: 'Muntele Cozia',
      text: 'În stânga se înalță muntele Cozia. Pe stâncile lui trăiesc capre negre, care sar ușor din piatră în piatră.',
    },
    {
      segment: 5,
      at: 0.4,
      kicker: 'Aproape am ajuns!',
      title: 'Târgul ne așteaptă',
      text: 'Încă puțin și ajungem la Călimănești. Negustorii din târg au ieșit deja să vadă trenul recoltei!',
    },
  ],
};
