/**
 * @file Entry point of the autumn journey (Sibiu → Călimănești).
 *
 * Wires the shared engine to the autumn journey's content: builds the route,
 * the journey, the world view and the mission director, starts the render
 * loop and hands over to the campaign (introduction, menu, chapters,
 * saving).
 *
 * The missions are listed in missions-data.js. The four flat wagons leave
 * Sibiu empty and are filled along the way: every load is put on its wagon
 * by a station mission, which sets a flag (see WAGON_LOADS).
 *
 * The teacher can open every chapter with ?profesor.
 *
 * Testing helpers (URL parameters; they bypass the menu and do not save):
 *   ?from=<station id>   start stopped at that station (e.g. ?from=cozia)
 *   ?speed=<factor>      run the journey faster (e.g. ?speed=4)
 *   ?skip                skip the introduction
 *   ?at=<seconds>        skip the introduction and the first station's mission
 *                        and fast-forward the journey
 *   ?debug               expose the game objects as window.trenulDebug (for
 *                        automated tests)
 */

import { PointerInput } from '../../shared/js/core/input.js';
import { GameLoop } from '../../shared/js/core/loop.js';
import { clamp } from '../../shared/js/core/math.js';
import { Stage } from '../../shared/js/core/stage.js';
import { Campaign } from '../../shared/js/game/campaign.js';
import { ChapterBook } from '../../shared/js/game/chapters.js';
import { SaveStore } from '../../shared/js/game/save.js';
import { GameState } from '../../shared/js/game/state.js';
import { Journey } from '../../shared/js/journey/journey.js';
import { Route } from '../../shared/js/journey/route.js';
import { MissionDirector } from '../../shared/js/missions/director.js';
import { BasketMission } from '../../shared/js/missions/basket-mission.js';
import { GrapesMission } from '../../shared/js/missions/grapes-mission.js';
import { HarvestFairMission } from '../../shared/js/missions/harvest-fair-mission.js';
import { LeavesMission } from '../../shared/js/missions/leaves-mission.js';
import { PackingMission } from '../../shared/js/missions/packing-mission.js';
import { RaftMission } from '../../shared/js/missions/raft-mission.js';
import { AutumnTreesMission } from '../../shared/js/missions/autumn-trees-mission.js';
import { GarlandMission } from '../../shared/js/missions/garland-mission.js';
import { ChamoisMission } from '../../shared/js/missions/chamois-mission.js';
import { MushroomsMission } from '../../shared/js/missions/mushrooms-mission.js';
import { StorksMission } from '../../shared/js/missions/storks-mission.js';
import { StationClockMission } from '../../shared/js/missions/station-clock-mission.js';
import { ToacaMission } from '../../shared/js/missions/toaca-mission.js';
import { loadBubu } from '../../shared/js/train/bubu.js';
import { ChapterScreens } from '../../shared/js/ui/chapter-screens.js';
import { Hud } from '../../shared/js/ui/hud.js';
import { MissionHud } from '../../shared/js/ui/mission-hud.js';
import { AudioEngine, setupSoundButton } from '../../shared/js/audio/audio.js';
import { balanceSounds, chimeSound, clickSound, finaleSound, makeRiver, playSound } from '../../shared/js/audio/effects.js';
import { Ambience } from '../../shared/js/audio/ambience.js';
import { Music } from '../../shared/js/audio/music.js';
import { RAIL_VOLUME, RailSound } from '../../shared/js/audio/rail-sound.js';
import { setupExitButton, setupFullscreen, showOverlay } from '../../shared/js/ui/screens.js';
import { keepScreenAwake } from '../../shared/js/ui/wake-lock.js';
import { WorldView } from '../../shared/js/world/world-view.js';
import { HARVEST_CHAPTERS } from './chapters-data.js';
import { HARVEST_MISSIONS } from './missions-data.js';
import { HARVEST_PLACES, travelPlace } from './ambience-data.js';
import { HARVEST_ROUTE } from './route-data.js';
import { iconizeTree } from '../../shared/js/ui/icons.js';

// the emoji written in the page (buttons, titles), drawn the same on every system
iconizeTree();

/** Mission types used by the autumn journey. */
const MISSION_TYPES = {
  basket: BasketMission,
  grapes: GrapesMission,
  'harvest-fair': HarvestFairMission,
  leaves: LeavesMission,
  packing: PackingMission,
  raft: RaftMission,
  'autumn-trees': AutumnTreesMission,
  'station-clock': StationClockMission,
  storks: StorksMission,
  mushrooms: MushroomsMission,
  chamois: ChamoisMission,
  garland: GarlandMission,
  toaca: ToacaMission,
};

/**
 * What the flat wagons carry, from the front: each load is put on its
 * wagon by a station mission, which sets the flag.
 * @type {Array<{flag: string, load: string}>}
 */
const WAGON_LOADS = [
  { flag: 'loaded-apples', load: 'apples' },
  { flag: 'loaded-quinces', load: 'quinces' },
  { flag: 'loaded-pumpkins', load: 'pumpkins' },
  { flag: 'loaded-grapes', load: 'grapes' },
];

const params = new URLSearchParams(location.search);
const timeScale = clamp(Number(params.get('speed')) || 1, 0.25, 20);
/** Testing: start straight in the journey, without the menu and without saving. */
const testMode = ['from', 'at', 'skip'].some(p => params.has(p));

const byId = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

// ------------------------------------------------------------ model and view
const canvas = /** @type {HTMLCanvasElement} */ (byId('game'));
const stage = new Stage(canvas);
const route = new Route(HARVEST_ROUTE);
const journey = new Journey(route);
const startIndex = Math.max(0, route.stations.findIndex(s => s.id === params.get('from')));
journey.placeAt(startIndex);

const state = new GameState();
const world = new WorldView(stage, journey);
const hud = new Hud(route, { month: 9, dayLabels: { 3: 'Toamna' } });
const missionHud = new MissionHud(state);
world.flags = state.flags;
// ------------------------------------------------------------ sound
const audio = new AudioEngine();
audio.register('train', '../shared/assets/sounds/train.mp3');
audio.register('whistle', '../shared/assets/sounds/whistle.mp3', { normalize: true });
audio.register('brakes', '../shared/assets/sounds/brakes.mp3', { normalize: true });
// the sounds of the places (see ambience-data.js)
for (const [name, file] of [['station-platform', 'railway-station-platform'], ['station-crowd', 'station-crowd']]) {
  audio.register(name, `../shared/assets/sounds/${file}.mp3`, { normalize: true, lazy: true });
}
// the water of the Olt, made in code
audio.registerGenerated('river', makeRiver);
setupSoundButton(audio, /** @type {HTMLButtonElement} */ (byId('btnSound')));
// every effect is measured once, so they can all be heard equally well
audio.on('unlock', () => setTimeout(() => balanceSounds(audio), 1500));
const railSound = new RailSound(audio, 'train', 'brakes');
/** The train whistles this far before a tunnel (stage units); the tunnel it last whistled for. */
const HORN_AHEAD = 700;
let hornedFor = -1;
// every button clicks softly
document.addEventListener('click', e => {
  if (e.target instanceof Element && e.target.closest('button')) clickSound(audio);
});
const music = new Music(audio);
// the places are matched to the running train: never louder than the journey
const ambience = new Ambience(audio, { sound: 'train', volume: RAIL_VOLUME }, (name, o) => playSound(audio, /** @type {any} */ (name), o));
/** The overlays (menu, intro, chapter end, finale). */
const overlays = [...document.querySelectorAll('.overlay')];

/**
 * The place the train waits at, for its sounds (null on the menus and at
 * stations without a place).
 * @returns {import('./ambience-data.js').HarvestPlace | null}
 */
function placeNow() {
  if (overlays.some(o => !o.hidden)) return null;
  if (journey.state === 'running') {
    // inside a tunnel only the train is heard
    if (world.features.placeAt(journey.distance) === 'tunnel') return null;
    return travelPlace(route.biomeAt(journey.distance));
  }
  const station = route.stations[journey.stationIndex];
  const key = station && (HARVEST_MISSIONS.stations[station.id]?.ambience ?? (station.size === 'large' ? 'station' : 'fields'));
  return key ? HARVEST_PLACES[key] ?? null : null;
}

/**
 * The music for what is on screen: none yet (the songs of the game are
 * Christmas carols; the autumn journey will get its own), so only the train
 * and the places are heard.
 * @returns {[import('../../shared/js/audio/songs.js').Song | null, number, {far?: boolean}]}
 */
function musicNow() {
  return [null, 0, { far: true }];
}

const director = new MissionDirector(
  { stage, journey, world, state, hud: missionHud, panel: byId('missionPanel'), audio },
  HARVEST_MISSIONS,
  MISSION_TYPES,
);

// the wagons show what was loaded on the way
state.on('change', (/** @type {string} */ what) => {
  if (what === 'flags') {
    world.flags = state.flags;
    world.train.setCargo(WAGON_LOADS.map(w => (state.flags.has(w.flag) ? w.load : null)));
  }
});

journey.on('arrive', (/** @type {import('../../shared/js/journey/route.js').Station} */ station) => {
  hud.showStation(station.name);
  world.panTarget = 0;
  setTimeout(() => chimeSound(audio), 1500);
});

// ------------------------------------------------------------ input and loop
const input = new PointerInput(stage);
input.on('down', (/** @type {import('../../shared/js/core/input.js').PointerInfo} */ p) => {
  world.train.lookAt(p.x);   // Bubu turns towards what the child touches
  // a tap on Bubu: she spins, with her "wheee … boing" (not during a mission: its taps are for the mission)
  if (!director.wantsPointer && world.bubuAtStage(world.unzoom(p)) && world.train.spin()) playSound(audio, 'bubuSpin');
  director.pointerDown(p);
});
input.on('move', (/** @type {import('../../shared/js/core/input.js').PointerInfo} */ p) => director.pointerMove(p));
input.on('up', (/** @type {import('../../shared/js/core/input.js').PointerInfo} */ p) => director.pointerUp(p));

setupFullscreen(/** @type {HTMLButtonElement} */ (byId('btnFullscreen')));
setupExitButton(
  /** @type {HTMLButtonElement} */ (byId('btnExit')), byId('exitDialog'),
  /** @type {HTMLButtonElement} */ (byId('btnExitChapters')), /** @type {HTMLButtonElement} */ (byId('btnExitStay')), missionHud,
);
keepScreenAwake();

loadBubu('../shared/assets/bubu.webp');
// texts painted on the train need the game font
document.fonts?.ready.then(() => world.train.dropBody());

const loop = new GameLoop(dt => {
  // while the child reads a mission's instructions, the game waits
  const step = missionHud.paused ? 0 : dt * timeScale;
  director.update(step);
  journey.update(step);
  world.update(step);
}, () => {
  render();
  hud.update(journey);
  updateSound();
  // (set only when it changes: a style written in every frame makes the browser recheck the page)
  const cursor = director.wantsPointer ? 'pointer' : 'default';
  if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
}, ms => stage.reportWork(ms));

/** How much the place echoes: a tunnel most, a station a little, the open valley almost not at all. */
function roomNow() {
  if (world.features.placeAt(journey.distance) === 'tunnel') return 0.45;
  return journey.state !== 'running' ? 0.18 : 0.06;
}

/** The sound problem already reported in the console (reported only once). */
let soundError = '';

/**
 * The sounds that follow the game every frame: the train, the whistle
 * before tunnels, the music and the places. A failure here is reported once
 * and never stops the rest of the frame (or the other sounds).
 */
function updateSound() {
  const parts = [
    () => railSound.update(journey.speed, {
      paused: missionHud.paused,
      toStop: journey.toStop,
      place: world.features.placeAt(journey.distance),
    }),
    () => {
      // a whistle before every tunnel
      const tunnel = world.features.nextTunnel(journey.distance);
      if (journey.state === 'running' && tunnel - journey.distance < HORN_AHEAD && tunnel !== hornedFor) {
        hornedFor = tunnel;
        audio.play('whistle', 0.6);
      }
    },
    () => music.update(...musicNow()),
    () => ambience.update(placeNow()),
    () => audio.setSpace(roomNow()),
  ];
  for (const part of parts) {
    try {
      part();
    } catch (err) {
      if (String(err) !== soundError) console.error('Sound:', (soundError = String(err)));
    }
  }
}

function render() {
  const ctx = stage.ctx;
  stage.fillBars(ctx, '#0b1a3a');
  stage.applyTransform(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.rect(stage.viewLeft, stage.viewTop, stage.viewRight - stage.viewLeft, stage.viewBottom - stage.viewTop);
  ctx.clip();
  // (behind a mission's full-screen scene the world is not seen: it is not drawn)
  if (!director.coversWorld) world.draw(ctx);
  director.draw(ctx);
  ctx.restore();
}

// ------------------------------------------------------------ test mode
async function startTest() {
  director.on('complete', () => setTimeout(async () => {
    finaleSound(audio);
    await showOverlay(byId('finale'), byId('btnAgain'));
    // "Înapoi la meniu": the same page without the test parameters
    location.href = location.pathname;
  }, 2500));
  if (params.has('at')) fastForward(Number(params.get('at')) || 0);
  else director.atStation(journey.station);
}

/**
 * Simulates `seconds` of play instantly (testing helper, see ?at).
 * @param {number} seconds
 */
function fastForward(seconds) {
  journey.depart();
  const step = 1 / 30;
  for (let t = 0; t < seconds; t += step) {
    director.update(step);
    journey.update(step);
    world.update(step);
  }
}

if (params.has('debug')) {
  Object.assign(window, { trenulDebug: { stage, journey, world, state, director, audio } });
}

loop.start();
if (testMode) {
  startTest();
} else {
  const campaign = new Campaign({
    journey, director, world, state, hud, missionHud,
    store: new SaveStore('train/route-06'),
    book: new ChapterBook(route, HARVEST_CHAPTERS, HARVEST_MISSIONS),
    screens: new ChapterScreens(audio),
    teacher: params.has('profesor'),
  });
  campaign.open();
}
