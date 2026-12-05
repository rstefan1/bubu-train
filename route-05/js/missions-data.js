/**
 * @file The missions of the summer journey: what Bubu does on the way to the
 * sea and at every station, on the first day of the summer holidays.
 *
 * Bubu is the lifeguard of the summer: she packs the beach bag, flies a kite
 * over the Bărăgan, fishes on the Borcea, builds a model of Saligny's bridge
 * at Cernavodă, knocks on watermelons at Medgidia, talks with the ships from
 * the lighthouse of Constanța, fills the lock at
 * Agigea, and on the beaches throws lifebuoys, frisbees and balls.
 *
 * Every mission's `fact` teaches something true about the places on the way.
 * No brand or company names.
 */

/** @type {import('../../shared/js/missions/director.js').MissionPlan} */
export const SEASIDE_MISSIONS = {
  travel: [
    // București Nord → Fetești: across the Bărăgan, where the wind blows freely
    {
      segment: 0,
      from: 0.12,
      to: 0.95,
      type: 'kite',
      config: {
        id: 'kite-baragan',
        title: 'Zmeul peste Bărăgan',
        text: 'În Bărăgan bate vântul! Ține degetul apăsat ca zmeul să urce și dă drumul ca să coboare. Ține-l în dunga de vânt bun.',
        seconds: 14,
        fact: 'Bărăganul e o câmpie foarte întinsă, fără dealuri. Vântul bate liber aici, iar vara se coace grâul cât vezi cu ochii.',
      },
    },
    // Fetești → Cernavodă Pod: the birds on the banks between the Borcea and the Danube
    {
      segment: 1,
      from: 0.03,
      to: 0.97,
      type: 'river-birds',
      config: {
        id: 'birds-danube',
        title: 'Păsările Dunării',
        text: 'Pe malurile Dunării stau păsări. Atinge fiecare pasăre ca să-i faci o fotografie!',
        count: 5,
        birds: ['heron', 'pelican', 'stork', 'swan', 'cormorant'],
        doneText: 'Ai fotografiat stârcul, pelicanul, barza, lebăda și cormoranul!',
        fact: 'Stârcul cenușiu stă nemișcat în apa mică și prinde pești cu ciocul lui lung. Pe Dunăre trăiesc sute de feluri de păsări.',
      },
    },
    // Cernavodă Pod → Medgidia: children by the line in the villages of Dobrogea
    {
      segment: 2,
      from: 0.04,
      to: 0.97,
      type: 'whistle',
      config: {
        id: 'whistle-dobrogea',
        title: 'Copiii din vacanță',
        text: 'Și copiii din satele Dobrogei sunt în vacanță! Când treci pe lângă ei, apasă „Fluieră!” ca să-i saluți.',
        groups: 4,
        greeting: 'Vacanță plăcută, Bubu!',
        clothes: 'summer',
        pace: { far: 520, slow: 150, brake: 450, near: { ahead: 60, behind: 420 } },
        fact: 'În Dobrogea bat vânturi puternice, așa că pe dealurile ei s-au construit multe turbine de vânt, care fac curent electric.',
      },
    },
    // Medgidia → Constanța: the boats on the Danube–Black Sea Canal, in front of the train
    {
      segment: 3,
      from: 0.04,
      to: 0.97,
      type: 'boats',
      config: {
        id: 'boats-canal',
        title: 'Bărcile de pe canal',
        text: 'Trenul merge pe lângă canalul care duce apa Dunării până la mare. Pe canal plutesc bărci! În colț vezi ce barcă trebuie să găsești: uită-te la formă și la culoare, apoi atinge-o.',
        targets: [
          { shape: 'sail', color: 'red' },
          { shape: 'motor', color: 'yellow' },
          { shape: 'fishing', color: 'blue' },
          { shape: 'row', color: 'green' },
        ],
        doneText: 'Ai găsit toate bărcile! Ai ochi de marinar.',
        fact: 'Canalul Dunăre–Marea Neagră are 64 de kilometri și leagă Dunărea de portul Constanța. Pe el merg vapoare, șlepuri și bărci, pe un drum mai scurt spre mare.',
      },
    },
    // Constanța → Agigea Ecluză: out of the port city, over the canal; the seagulls want Bubu's sandwich
    {
      segment: 4,
      from: 0.05,
      to: 0.97,
      type: 'seagulls',
      config: {
        id: 'seagulls-port',
        title: 'Pescărușii lacomi',
        text: 'Bubu mănâncă un sandviș, iar pescărușii din port îl vor! Atinge fiecare pescăruș înainte să ajungă la geamul lui Bubu.',
        count: 4,
        doneText: 'Sandvișul lui Bubu a scăpat întreg!',
        fact: 'Pescărușii trăiesc lângă mare și în porturi. Nu le dăm mâncare de-a noastră: pâinea și chipsurile le fac rău.',
      },
    },
    // Agigea Ecluză → Eforie Nord: the first sight of the sea, and dolphins far out
    {
      segment: 5,
      from: 0.36,
      to: 0.97,
      type: 'dolphins',
      config: {
        id: 'dolphins-sea',
        title: 'Marea! Și delfinii!',
        text: 'Uite marea, chiar lângă tren! Delfinii înoată odată cu noi. Când unul sare din apă și strălucește, atinge-l ca să-l saluți. Salută 4 delfini!',
        count: 4,
        doneText: 'Ai salutat toți delfinii din larg!',
        fact: 'În Marea Neagră trăiesc trei feluri de delfini. Delfinii nu sunt pești: respiră aer, așa că ies des la suprafață.',
      },
    },
    // Eforie Nord → Costinești: the lifeguards' posts along the beaches
    {
      segment: 6,
      from: 0.26,
      to: 0.97,
      type: 'beach-flags',
      config: {
        id: 'flags-beaches',
        title: 'Steagurile salvamarilor',
        text: 'Ajută salvamarii de pe plaje! Lângă fiecare post vezi cum e marea. Ridică steagul potrivit: verde dacă marea e liniștită, galben dacă are valuri, roșu dacă e furtună.',
        count: 3,
        seas: ['waves', 'calm', 'storm'],
        doneText: 'Toate plajele au steagul potrivit!',
        fact: 'Salvamarii stau în turnulețe înalte, ca să vadă toată plaja. Ei schimbă steagul de mai multe ori pe zi, după cum se schimbă marea.',
      },
    },
    // Costinești → Mangalia: the resorts named after planets
    {
      segment: 7,
      from: 0.06,
      to: 0.97,
      type: 'planets',
      config: {
        id: 'planets-resorts',
        title: 'Stațiunile cu nume de planete',
        text: 'Trecem pe lângă stațiuni cu nume de planete! Citește fiecare indicator și alege planeta potrivită de sus.',
        count: 4,
        signs: [
          { planet: 'neptune', name: 'NEPTUN', clue: 'planeta albastră' },
          { planet: 'jupiter', name: 'JUPITER', clue: 'cea mai mare, cu dungi' },
          { planet: 'venus', name: 'VENUS', clue: 'galbenă, cu nori' },
          { planet: 'saturn', name: 'SATURN', clue: 'cea cu inele' },
        ],
        doneText: 'Ai găsit toate planetele de pe litoral!',
        fact: 'Între Costinești și Mangalia sunt stațiunile Olimp, Neptun, Jupiter, Venus și Saturn. Jupiter e cea mai mare planetă: în ea ar încăpea peste o mie de planete ca Pământul.',
      },
    },
  ],
  stations: {
    mangalia: {
      ambience: 'beach',
      type: 'sand-drawing',
      config: {
        id: 'sand-mangalia',
        title: 'Desene în nisip',
        text: 'Pe nisipul ud sunt scoici cu numere. Unește-le cu degetul, în ordine: 1, 2, 3... Ce desen iese?',
        figures: ['heart', 'fish', 'star'],
        doneText: 'Valurile au șters desenele, dar Bubu le ține minte!',
        fact: 'Mangalia e unul dintre cele mai vechi orașe din România. Pe vremuri, aici era cetatea grecească Callatis, construită acum mai bine de 2500 de ani.',
      },
      then: [
        {
          type: 'throw',
          config: {
            id: 'ball-mangalia',
            title: 'Mingea la apus',
            text: 'Copiii de pe plajă se joacă cu mingea până la apus. Trage înapoi cu degetul și dă drumul ca mingea să ajungă la fiecare copil.',
            thing: 'ball',
            sunset: true,
            targets: [
              { x: 0.45, depth: 0.6, wind: 0 },
              { x: 0.65, depth: 0.3, wind: 0.4 },
              { x: 0.85, depth: 0.7, wind: -0.6 },
              { x: 0.6, depth: 0.9, wind: 0.8 },
            ],
            doneText: 'Ce zi minunată la mare! Vacanța abia a început.',
            fact: 'Marea Neagră se numește așa pentru că, pe vreme de furtună, apa ei pare foarte întunecată. Vara însă e albastră și caldă.',
          },
        },
      ],
    },
    costinesti: {
      ambience: 'beach',
      type: 'differences',
      config: {
        id: 'differences-costinesti',
        title: 'Ce s-a schimbat pe plajă?',
        text: 'Bubu a făcut două poze pe plajă, una după alta. Dar câteva lucruri s-au schimbat între timp! Atinge-le, în oricare poză.',
        count: 5,
        doneText: 'Ce ochi ageri ai!',
        fact: 'Lângă plaja de la Costinești se vede o navă veche, eșuată de mulți ani în apă puțin adâncă. A ajuns un loc pe care îl vizitează turiștii.',
      },
      then: [
        {
          type: 'throw',
          config: {
            id: 'frisbee-costinesti',
            title: 'Frisbee cu cățelul',
            text: 'Un cățel vrea să se joace! Trage înapoi cu degetul și dă drumul, ca frisbee-ul să zboare până la el. Atenție la vânt!',
            thing: 'frisbee',
            targets: [
              { x: 0.5, depth: 0.7, wind: 0 },
              { x: 0.7, depth: 0.4, wind: 0.6 },
              { x: 0.85, depth: 0.8, wind: -0.5 },
            ],
            doneText: 'Cățelul a prins toate frisbee-urile și dă din coadă!',
            fact: 'Câinii pot prinde din zbor lucruri aruncate pentru că văd foarte bine mișcarea, chiar și când e departe.',
          },
        },
      ],
    },
    'bucuresti-nord': {
      ambience: 'station',
      type: 'beach-bag',
      config: {
        id: 'beach-bag',
        title: 'Geanta de plajă',
        text: 'A început vacanța de vară și plecăm la mare! Trage în geantă doar lucrurile de care Bubu are nevoie pe plajă.',
        pack: ['🩱', '👒', '🩴', '🕶', '🧴', '🛟'],
        decoys: ['🧣', '🧤', '🛷'],
        doneText: 'Geanta e gata. Hai la mare!',
        fact: 'Vara, soarele e cel mai puternic între ora 12 și ora 4 după-amiaza. Atunci stăm la umbră, cu pălărie și cu cremă de soare.',
      },
    },
    'cernavoda-pod': {
      ambience: 'fields',
      type: 'bridge-model',
      config: {
        id: 'bridge-cernavoda',
        title: 'Podul lui Saligny',
        text: 'Lângă noi e podul vechi peste Dunăre. Construiește macheta lui: trage fiecare bucată de pod în golul de aceeași lungime.',
        spans: [140, 140, 190, 140, 140],
        doneText: 'Podul e gata și primul tren trece peste Dunăre!',
        fact: 'Podul vechi de la Cernavodă a fost terminat în 1895, după planurile inginerului Anghel Saligny. Deschiderea din mijloc are 190 de metri, ca vapoarele să treacă pe sub el.',
      },
    },
    'agigea-ecluza': {
      ambience: 'fields',
      type: 'lock',
      config: {
        id: 'lock-agigea',
        title: 'Ecluza de la Agigea',
        text: 'O barcă vrea să treacă dintr-un canal în altul. Ține apăsată roata ca să umpli sau să golești ecluza și dă drumul când apa ajunge la dunga verde.',
        boats: ['up', 'down', 'up'],
        doneText: 'Bărcile au trecut prin ecluză, de la canal la mare!',
        fact: 'Canalul Dunăre–Marea Neagră scurtează drumul navelor spre mare cu aproape 400 de kilometri. Ecluzele ridică și coboară navele ca un lift de apă.',
      },
    },
    constanta: {
      ambience: 'beach',
      type: 'lighthouse',
      config: {
        id: 'lighthouse-constanta',
        title: 'Farul din Constanța',
        text: 'Se înserează în port. Fiecare navă cere un semnal de lumină: punct = apasă scurt, linie = ține apăsat. Răspunde-i cu farul, semn cu semn!',
        signals: ['.-', '-.', '..-', '-.-.'],
        doneText: 'Navele au văzut lumina farului și au intrat în port!',
        fact: 'Constanța are cel mai mare port de la Marea Neagră. Farurile le arată marinarilor drumul noaptea, iar navele își vorbesc și prin semnale de lumină.',
      },
    },
    medgidia: {
      ambience: 'fields',
      type: 'watermelon',
      config: {
        id: 'melons-medgidia',
        title: 'Pepenele copt',
        text: 'Bate cu degetul în pepeni și ascultă: cel copt răspunde „BUM!”, adânc, cel necopt doar „toc”. Găsește cei 3 pepeni copți și apasă butonul verde „Cumpăr” de sub fiecare.',
        melons: 6,
        ripe: 3,
        doneText: 'Trei pepeni copți și dulci pentru drumul spre mare!',
        fact: 'Dobrogea e una dintre cele mai calde și mai însorite regiuni ale României. Pepenii de aici se coc la sfârșitul verii.',
      },
    },
    fetesti: {
      ambience: 'fields',
      type: 'fishing',
      config: {
        id: 'fishing-fetesti',
        title: 'La pescuit pe Borcea',
        text: 'Atinge apa ca să arunci undița. Când pluta se scufundă, atinge repede, apoi ține apăsat ca să tragi peștele. Dacă firul ajunge la roșu, dă drumul puțin!',
        fish: [
          { name: 'Caras', color: '#c9a227', size: 0.7 },
          { name: 'Crap', color: '#a1887f', size: 1 },
          { name: 'Șalău', color: '#90a4ae', size: 1.25 },
        ],
        doneText: 'Trei pești frumoși, înapoi în Dunăre!',
        fact: 'Borcea e un braț al Dunării. În Dunăre trăiesc peste 100 de feluri de pești, printre care crapul, șalăul și somnul.',
      },
    },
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
  moments: [
    {
      segment: 1,
      at: 0.55,
      kicker: 'Uite!',
      title: 'Podul peste Dunăre',
      text: 'Trecem Dunărea! Alături se vede podul vechi, construit de inginerul Anghel Saligny acum mai bine de 125 de ani.',
    },
    {
      segment: 6,
      at: 0.03,
      kicker: 'Știai că?',
      title: 'Lacul Techirghiol',
      text: 'Lângă Eforie e lacul Techirghiol, mai sărat decât marea. Oamenii se ung cu nămolul lui negru, care e bun pentru sănătate.',
    },
  ],
};
