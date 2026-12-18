/**
 * @file The common shape of every mission.
 *
 * Two families of missions exist:
 *
 *   travel missions   run while the train is moving between two stations,
 *                     inside a window of the segment (e.g. from 10 % to
 *                     88 % of the way). When the window closes the director
 *                     calls {@link Mission#wrapUp}: no new challenges
 *                     appear, and the mission finishes as soon as what is
 *                     still in progress has settled.
 *
 *   station missions  run while the train waits at a station; the train
 *                     leaves only after the mission is finished.
 *
 * A mission draws on the canvas (in stage units, on top of the world) and/or
 * builds its own HTML panel, receives pointer events on the canvas, and
 * finishes by calling {@link Mission#complete} with 1–3 stars. Missions can
 * never be lost: the worst result is one star.
 */

import { oopsSound, playSound } from '../audio/effects.js';
import { layoutRect } from '../ui/dom.js';

/** How far to the sides the missions' sounds go (1 = fully into one speaker). */
const PAN_WIDTH = 0.7;

/**
 * Everything a mission may use.
 * @typedef {object} MissionContext
 * @property {import('../core/stage.js').Stage} stage
 * @property {import('../journey/journey.js').Journey} journey
 * @property {import('../world/world-view.js').WorldView} world
 * @property {import('../game/state.js').GameState} state
 * @property {import('../ui/mission-hud.js').MissionHud} hud
 * @property {HTMLElement} panel   container for the mission's HTML panels
 * @property {import('../audio/audio.js').AudioEngine} [audio]  plays the recorded sounds
 */

/**
 * @typedef {object} MissionConfig
 * @property {string} id       unique, used to record the stars
 * @property {string} title    shown when the mission starts
 * @property {string} text     one or two sentences explaining what to do
 * @property {string} [fact]   a real fact about it, told at the end ("Știai că?")
 */

/** @typedef {'idle' | 'running' | 'wrapping' | 'finished'} MissionPhase */

export class Mission {
  /**
   * @param {MissionContext} ctx
   * @param {MissionConfig} config
   */
  constructor(ctx, config) {
    this.ctx = ctx;
    this.config = config;
    /** The background music stays silent while this mission runs (it has sounds of its own). */
    this.quietMusic = false;
    /**
     * The sound of the place where the mission is right now (a key of the
     * journey's places), for missions that move between places; undefined
     * keeps the sound of the station.
     * (Named so that it cannot clash with a mission's own methods.)
     * @type {string | undefined}
     */
    this.soundOfPlace = undefined;
    /** @type {MissionPhase} */
    this.phase = 'idle';
    this.stars = 0;
    /** Short sentence shown with the stars at the end. */
    this.resultText = '';
    /** A real fact told at the end, with the stars ("Știai că?"). */
    this.fact = config.fact ?? '';
    /** What was achieved, shown above the stars at the end (optional). */
    this.doneTitle = '';
    /** @type {Set<number>} the mission's timers still waiting (see later) */
    this.timers = new Set();
  }

  get id() {
    return this.config.id;
  }

  get finished() {
    return this.phase === 'finished';
  }

  /**
   * True while the mission's picture covers the whole screen, so the world
   * behind it need not be drawn (see SceneMission).
   */
  get coversWorld() {
    return false;
  }

  /**
   * Starts the mission.
   * @param {{duration?: number, window?: {from: number, to: number}}} [hints]
   *        travel missions: expected play seconds, and the window in the segment
   */
  start(hints = {}) {
    this.phase = 'running';
    this.ctx.hud.instruct(this.config.title, this.config.text);
  }

  /** Travel missions: the window is closing, finish what is in progress. */
  wrapUp() {
    if (this.phase === 'running') this.phase = 'wrapping';
  }

  /** @param {number} dt */
  update(dt) {}

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {}

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {}

  /** @param {import('../core/input.js').PointerInfo} p  (mouse: also without a button pressed) */
  pointerMove(p) {}

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerUp(p) {}

  /**
   * Ends the mission.
   * @protected
   * @param {number} stars   1..3
   * @param {string} text
   */
  complete(stars, text) {
    this.stars = Math.max(1, Math.min(3, Math.round(stars)));
    this.resultText = text;
    this.phase = 'finished';
  }

  /**
   * A wrong choice: a gentle "oops" (never a punishing buzzer).
   * @protected
   */
  oops() {
    oopsSound(this.ctx.audio);
    this.ctx.world.train.react('sad');
  }

  /**
   * Plays one of the sound effects, from where it happens on screen.
   * @protected
   * @param {import('../audio/effects.js').SoundName} name
   * @param {number} [x]  stage x of what makes the sound (centre if omitted)
   */
  sound(name, x) {
    const stage = this.ctx.stage;
    const half = (stage.viewRight - stage.viewLeft) / 2;
    const pan = x === undefined ? 0 : ((x - (stage.viewLeft + half)) / half) * PAN_WIDTH;
    playSound(this.ctx.audio, name, { pan });
  }

  /**
   * On phones held sideways, keeps a band of the world (e.g. two trains on
   * their tracks, in stage units without the camera) in the middle of the
   * free screen: below the HUD (and `below`, stage units), above a button
   * of the mission (on any screen with `anyScreen`). See WorldView#frameBand.
   * @protected
   * @param {{top: number, bottom: number}} band
   * @param {{button?: HTMLElement | null, below?: number, anyScreen?: boolean}} [o]
   */
  frameBand(band, o = {}) {
    const { stage, hud, world } = this.ctx;
    const top = stage.toStage(0, hud.hudBottom).y + (o.below ?? 0);
    const r = o.button && layoutRect(o.button);
    const bottom = r && r.height ? stage.toStage(0, r.top).y : stage.viewBottom;
    world.frameBand(band, { top, bottom }, o.anyScreen);
  }

  /**
   * Runs `fn` after `ms` milliseconds, unless the mission is put away first
   * (see {@link clearTimers}): a step that comes later never acts on a
   * screen that has moved on (the menu, the next mission).
   * @param {() => void} fn
   * @param {number} ms
   */
  later(fn, ms) {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
  }

  /** Cancels every timer of {@link later} still waiting (the director calls it with dispose). */
  clearTimers() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
  }

  /** Called by the director after the mission has finished (remove panels, listeners). */
  dispose() {}
}

/**
 * Stars from a count of mistakes: few mistakes give three stars.
 * @param {number} mistakes
 * @param {number} forTwo    at most this many mistakes for two stars
 * @param {number} forThree  at most this many mistakes for three stars
 */
export const starsForMistakes = (mistakes, forTwo, forThree) => (mistakes <= forThree ? 3 : mistakes <= forTwo ? 2 : 1);
