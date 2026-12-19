/**
 * @file The missions of the Easter journey: what Bubu does on the way and at
 * every station, on Holy Saturday, on the oldest mountain railway in Romania.
 *
 * Bubu is the gardener of the spring: she paints eggs at Oravița, finds her
 * way through the dark tunnels with a flashlight, helps the shepherd, the
 * bees and the swallows, and at Anina waits with everyone for the night of
 * the Resurrection.
 *
 * Every mission's `fact` teaches something true about the railway or the
 * places it passes. No brand or company names.
 */

/** @type {import('../../shared/js/missions/director.js').MissionPlan} */
export const EASTER_MISSIONS = {
  travel: [
    // Oravița → Brădișoru de Jos: the first tunnel of the line
    {
      segment: 0,
      from: 0.06,
      to: 0.99,
      type: 'flashlight',
      config: {
        id: 'flashlight-bats',
        title: 'Liliecii din tunel',
        text: 'Intrăm în primul tunel, unde e întuneric beznă! Plimbă lanterna cu degetul pe tavanul tunelului și găsește cei 4 lilieci care dorm.',
        finds: 'bats',
        count: 4,
        mode: 'crawl',
        doneText: 'Liliecii s-au trezit și au zburat afară, în pădure.',
        fact: 'Liliecii dorm ziua agățați cu capul în jos. Noaptea vânează țânțari și fluturi, așa că sunt prieteni ai livezilor.',
      },
    },
    // Brădișoru de Jos → Dobrei: the beech forest and its first two viaducts
    {
      segment: 1,
      from: 0.02,
      to: 0.97,
      type: 'photo',
      config: {
        id: 'photos-banat',
        title: 'Fotografii din pădurea de fagi',
        text: 'Când trenul trece pe un viaduct, caută un animal în vale. Atinge-l ca să-i faci o fotografie.',
        animals: ['deer', 'fox'],
        pace: { far: 480, slow: 120 },
        fact: 'În pădurile de fag din Banat trăiesc cerbi, căprioare, vulpi și mistreți. Primăvara se nasc puii lor.',
      },
    },
    // Dobrei → Lișava: the children of the villages wave at the train
    {
      segment: 2,
      from: 0.05,
      to: 0.95,
      type: 'whistle',
      config: {
        id: 'whistle-banat',
        title: 'Copiii din sate',
        text: 'E Sâmbăta Mare, iar copiii ies lângă linie să vadă trenul. Când treci pe lângă ei, apasă „Fluieră!”.',
        groups: 4,
        greeting: 'Paște fericit, Bubu!',
        clothes: 'summer',
        pace: { far: 520, slow: 150, brake: 450, near: { ahead: 60, behind: 420 } },
        fact: 'Trenul de pe Semmeringul bănățean a fost multă vreme singurul drum spre satele din munți. Copiii veneau la linie să-l vadă trecând.',
      },
    },
    // Lișava → Ciudanovița: the Jitin viaduct, the highest of the line
    {
      segment: 3,
      from: 0.02,
      to: 0.95,
      type: 'arches',
      config: {
        id: 'arches-jitin',
        title: 'Viaductul Jitin',
        text: 'O arcadă e golul rotunjit dintre doi stâlpi ai viaductului. Numără arcadele fiecărui viaduct!',
        fact: 'Viaductul Jitin are 37 de metri înălțime: e cel mai înalt de pe linie. Viaductele de pe Semmeringul bănățean sunt din piatră și au peste 150 de ani.',
      },
    },
    // Ciudanovița → Gârliște: the steepest climb of the line, after the spring rain
    {
      segment: 4,
      from: 0.02,
      to: 0.9,
      type: 'sand',
      config: {
        id: 'sand-garliste',
        title: 'Urcușul pe șinele ude',
        text: 'Urcăm cea mai grea rampă a liniei, iar ploaia a udat șinele. Când roțile patinează și scot scântei, apasă „Nisip!”.',
        slips: 3,
        fact: 'Locomotivele au cutii cu nisip lângă roți. Nisipul pus pe șine le ajută să nu alunece la urcare, pe ploaie sau pe gheață.',
      },
    },
    // Gârliște → Anina: the longest tunnel of the line, right after the station
    {
      segment: 5,
      from: 0.02,
      to: 0.3,
      type: 'flashlight',
      config: {
        id: 'flashlight-lambs',
        title: 'Mieii din tunelul mare',
        text: 'Trenul se oprește în tunel: s-au rătăcit 4 miei! Caută-i cu lanterna în nișele din perete.',
        finds: 'lambs',
        count: 4,
        mode: 'stop',
        doneText: 'Toți mieii sunt în tren. Ciobanul îi așteaptă la Anina!',
        fact: 'Tunelul de la Gârliște are 660 de metri: e cel mai lung de pe linie. În pereții tunelurilor sunt nișe în care muncitorii se puteau feri de tren.',
      },
    },
    // after the long tunnel: the shepherds' flocks graze on the slopes, and some sheep stand
    // on the line (between the viaduct and the last tunnel, never on them)
    {
      segment: 5,
      from: 0.3,
      to: 0.97,
      type: 'animals',
      config: {
        id: 'sheep-anina',
        title: 'Turmele de pe linie',
        text: 'Ciobanii au scos oile la păscut, iar unele au ieșit pe linie! Când vezi o turmă, apasă „Fluieră!”, ca oile să se dea la o parte.',
        speed: 420,
        animals: [
          { emoji: '🐑', name: 'O turmă de oi', kind: 'sheep', count: 3, at: 0.38 },
          { emoji: '🐑', name: 'O turmă de oi', kind: 'sheep', count: 4, at: 0.6 },
          { emoji: '🐑', name: 'O turmă de oi', kind: 'sheep', count: 4, at: 0.8 },
        ],
        fact: 'Primăvara, ciobanii urcă turmele pe pășunile din munți, unde stau toată vara. Câinii lor ciobănești le păzesc de lupi și de urși.',
      },
    },
  ],
  stations: {
    oravita: {
      ambience: 'station',
      type: 'egg-painting',
      config: {
        id: 'eggs-oravita',
        title: 'Ouăle încondeiate',
        text: 'E Sâmbăta Mare și Bubu încondeiază ouă! Trage cu degetul peste punctele de pe ou, ca să desenezi modelul cu ceară. Apoi alege vopseaua.',
        eggs: ['wave', 'star', 'leaf'],
        dyes: ['#d32f2f', '#f9a825', '#1e88e5'],
        doneText: 'Trei ouă încondeiate pentru noaptea de Înviere!',
        fact: 'În Banat și în Bucovina, modelele se desenează pe ou cu ceară fierbinte. Unde e ceară, vopseaua nu prinde, iar modelul rămâne alb.',
      },
    },
    'bradisoru-de-jos': {
      ambience: 'forest',
      type: 'saplings',
      config: {
        id: 'saplings-bradisoru',
        title: 'Cireșii cei tineri',
        text: 'Livezile sunt în floare și grădinarul plantează pomi noi. Trage cireșii tineri în gropi, apoi udă-i cu stropitoarea. Crengile uscate nu se plantează!',
        trees: 4,
        sticks: 2,
        doneText: 'Patru cireși tineri au înflorit în livadă!',
        fact: 'Un cireș plantat acum face primele cireșe după trei-patru ani. Florile lui albe sunt vizitate de albine, fără de care n-ar fi cireșe.',
      },
    },
    dobrei: {
      ambience: 'forest',
      type: 'herding',
      config: {
        id: 'lambs-dobrei',
        title: 'Mieii de pe pajiște',
        text: 'Mieii ciobanului au fugit pe pajiștea de lângă gară! Câinele aleargă după degetul tău, iar mieii fug de câine. Du-i pe toți în țarc!',
        lambs: 4,
        doneText: 'Toți mieii sunt la adăpost. Ciobanul îi mulțumește lui Bubu!',
        fact: 'Câinii ciobănești păzesc turmele de sute de ani. Ei nu mușcă oile: le adună doar alergând în jurul lor.',
      },
    },
    lisava: {
      ambience: 'station',
      type: 'bee-paths',
      config: {
        id: 'bees-lisava',
        title: 'Albinele din livadă',
        text: 'Cireșii au înflorit! Trage cu degetul drumul fiecărei albine până la floarea de aceeași culoare. Drumurile nu au voie să se încrucișeze.',
        levels: [
          {
            size: 4,
            pairs: [
              { color: '#e53935', bee: [0, 0], flower: [3, 2] },
              { color: '#1e88e5', bee: [0, 3], flower: [3, 3] },
              { color: '#8e24aa', bee: [1, 0], flower: [3, 1] },
            ],
          },
          {
            size: 5,
            pairs: [
              { color: '#e53935', bee: [4, 2], flower: [1, 0] },
              { color: '#1e88e5', bee: [0, 0], flower: [3, 3] },
              { color: '#fb8c00', bee: [0, 4], flower: [4, 3] },
              { color: '#8e24aa', bee: [2, 0], flower: [4, 1] },
            ],
          },
        ],
        doneText: 'Albinele au polenizat florile: la vară vor fi multe cireșe!',
        fact: 'Albinele duc polenul din floare în floare. Fără ele, pomii ar face foarte puține fructe.',
      },
    },
    ciudanovita: {
      ambience: 'station',
      type: 'nest',
      config: {
        id: 'nest-ciudanovita',
        title: 'Cuibul de rândunele',
        text: 'Rândunelele s-au întors și vor un cuib sub streașina gării. Trage bulgări de noroi din baltă și lasă-i pe cercurile care strălucesc.',
        rows: [2, 3, 4],
        doneText: 'Rândunelele au un cuib nou sub streașina gării!',
        fact: 'Rândunelele își fac cuibul din noroi și paie, sub streașina caselor. Toamna zboară până în Africa, iar primăvara se întorc la același cuib.',
      },
    },
    garliste: {
      ambience: 'forest',
      type: 'rainbow',
      config: {
        id: 'rainbow-garliste',
        title: 'Curcubeul de după ploaie',
        text: 'A stat ploaia și a apărut un curcubeu, dar e încă gol! Trage fiecare picătură de culoare pe dunga ei: roșu, portocaliu, galben, verde, albastru, indigo, violet.',
        doneText: 'Curcubeul strălucește peste munții Banatului!',
        fact: 'Curcubeul apare când soarele luminează picăturile de ploaie. Fiecare picătură desface lumina albă în cele 7 culori.',
      },
    },
    anina: {
      ambience: 'night',
      type: 'easter-light',
      config: {
        id: 'light-anina',
        title: 'Noaptea de Înviere',
        text: 'Am ajuns la Anina! Așteptăm cu toții miezul nopții la biserică. Apoi trage lumina de la o lumânare la alta, ca să aibă toată lumea lumină.',
        people: 6,
        midnight: 24 * 60,
        doneText: 'Toată lumea are lumină, iar clopotele bat de Înviere!',
        fact: 'În noaptea de Înviere, la miezul nopții, preotul iese din biserică cu o lumânare aprinsă. Lumina trece apoi de la un om la altul.',
      },
      then: [
        {
          type: 'egg-tapping',
          config: {
            id: 'tapping-anina',
            title: 'Ciocnitul ouălor',
            text: 'După slujbă, toată lumea ciocnește ouă! Ține degetul apăsat ca să iei avânt, apoi dă-i drumul când acul e în zona verde.',
            rounds: [
              { name: 'Bunica', dye: '#43a047' },
              { name: 'Bunicul', dye: '#8e24aa' },
              { name: 'Bubu', dye: '#d32f2f' },
            ],
            doneText: 'Oul tău a rămas întreg: ești campionul ciocnitului!',
            fact: 'Când ciocnim ouăle, spunem „Hristos a înviat!” și răspundem „Adevărat a înviat!”. Oul roșu e cel mai vechi semn al Paștelui la români.',
          },
        },
      ],
    },
  },
  moments: [],
};
