/**
 * @file Base class for station missions that take over the whole screen
 * with a scene of their own (the Deva fortress, the Alba Iulia maze, the
 * square in Cluj…).
 *
 * It provides what all of them share:
 *   - the scene fades in over the world (and stays behind the mission's end);
 *   - the ending: what was achieved and a short real fact about the place,
 *     told by the mission's end, over the scene;
 *   - cleaning up the panel, the announcement and the counter.
 */

import { releaseScenery } from '../gfx/scenes/scenery.js';
import { approach } from '../core/math.js';
import { Mission } from './mission.js';
import { showPanel } from '../ui/panel.js';

/** Seconds of the fade from the world to the scene. */
const FADE = 0.5;

/**
 * @typedef {object} Ending
 * @property {string} doneText   what was achieved
 * @property {string} fact       a real fact about the place
 * @property {number} stars
 * @property {string} result     sentence shown with the stars
 * @property {number} [delay=1.2]  seconds before the mission's end appears (time to enjoy the scene)
 */

export class SceneMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {import('./mission.js').MissionConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    /** Opacity of the scene (0 = the world is visible). */
    this.fade = 0;
  }

  /**
   * To be called from update(): fades the scene in over the world.
   * @protected
   * @param {number} dt
   */
  updateFade(dt) {
    this.fade = approach(this.fade, 1, 3 / FADE, dt);
    // (the approach only comes ever closer: the last hair is not seen, and at 1 the world can rest)
    if (this.fade > 0.99) this.fade = 1;
  }

  /**
   * Once faded in, the scene covers the whole screen (every scene does, on
   * every shape of screen): the world behind it is not drawn, which saves
   * old devices the work of a whole landscape in every frame.
   */
  get coversWorld() {
    return this.fade >= 1;
  }

  /**
   * Ends the mission once the child has had a moment to enjoy the scene:
   * the mission's end (what was achieved, the stars and the fact about the
   * place) comes over the scene, which stays behind it until "Mai departe".
   * @protected
   * @param {Ending} ending
   */
  showEnding(ending) {
    this.ctx.hud.hideAnnouncement();
    this.later(() => {
      if (this.phase === 'finished') return;
      this.setPanel(null);
      this.doneTitle = ending.doneText;
      this.fact = ending.fact;
      this.complete(ending.stars, ending.result);
    }, (ending.delay ?? 1.2) * 1000);
  }

  /**
   * Shows a panel (or removes it).
   * @protected
   * @param {HTMLElement | null} node
   * @param {boolean} [bottom=true]  at the bottom (the scene stays visible) or in the middle
   */
  setPanel(node, bottom = true) {
    showPanel(this.ctx.panel, node, { bottom });
  }

  dispose() {
    releaseScenery();
    this.setPanel(null);
    this.ctx.hud.hideAnnouncement();
    this.ctx.hud.hideCounter();
  }
}
