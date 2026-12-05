/**
 * @file Base class for travel missions with things along the line to
 * touch (or to answer about) while the train goes by: birds, dolphins,
 * mushrooms, flags, signs…
 *
 * It does what all of them share:
 *   - places the things along the stretch of line the mission lasts, evenly
 *     spread, never further apart than a few screens, the last one before
 *     the end of the stretch (so the train always reaches it);
 *   - paces the train (TrainPace): fast between the things, crawling while
 *     one waits on screen, and stopping when a thing still waiting is about
 *     to leave the screen on the left: nothing can be missed, nothing is a
 *     test of reactions;
 *   - finds the thing under a touch, or, for missions where a question is
 *     answered about each thing, shows round answer buttons high in the
 *     sky (never over the train) for the thing on screen;
 *   - counts, and ends with stars from the mistakes.
 *
 * A subclass gives `icon`, `makeThing`, `drawThing`, and either `touch`
 * (things to touch) or `choices` + `answerOf` (things to answer about).
 *
 * Configuration (besides id/title/text/fact):
 *   count      how many things
 *   pace       optional PaceOptions
 *   doneText   the sentence at the end (all done)
 */

import { clamp } from '../core/math.js';
import { Particles, SPARKS } from '../gfx/particles.js';
import { fillCircle, glow } from '../gfx/shapes.js';
import { TRACK_Y } from '../world/track.js';
import { Mission, starsForMistakes } from './mission.js';
import { TrainPace } from './pace.js';

/** Distance from the start of the mission to the first thing, and the most between two things. */
const FIRST = 1700;
const SPACING = 2400;
/** The last thing stands this far before the end of the mission's stretch of line. */
const LAST_BEFORE_END = 400;
/** A thing on the ground stands at least this far from the ends of a bridge. */
const OFF_BRIDGE = 260;
/** A waiting thing that gets this far into the screen from the left makes the train stop. */
const STOP_SHARE = 0.3;
/** Where things by the line stand: in front of the track. */
export const ROADSIDE_GROUND = TRACK_Y + 96;
/** Further down: the bank across the river that runs in front of the track in the gorge. */
export const ROADSIDE_FAR_BANK = TRACK_Y + 172;

/**
 * @typedef {object} Thing
 * @property {number} worldX
 * @property {number} index
 * @property {'waiting' | 'done'} state
 * @property {number} t        seconds since it last changed
 * @property {number} wrong    seconds since a wrong answer about it (∞: none)
 * @property {any} [data]      what the subclass keeps for it
 *
 * @typedef {object} Choice
 * @property {string} id
 * @property {(c: CanvasRenderingContext2D, x: number, y: number, r: number) => void} draw
 *
 * @typedef {import('./mission.js').MissionConfig & {count: number, pace?: import('./pace.js').PaceOptions, doneText: string}} RoadsideConfig
 */

export class RoadsideMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {RoadsideConfig} config
   */
  constructor(ctx, config) {
    super(ctx, config);
    this.config = config;
    /** @type {Thing[]} */
    this.things = [];
    this.found = 0;
    this.mistakes = 0;
    this.time = 0;
    /** How fast the things move compared with the track (lower: further away). */
    this.parallax = 1;
    /** Seconds since the last thing was done (the end waits a moment). */
    this.sinceDone = 0;
    /** @type {TrainPace | null} */
    this.pace = null;
    this.particles = new Particles();
  }

  /** The counter's icon (one of shared/js/ui/icons.js). */
  get icon() {
    return '⭐';
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    const j = this.ctx.journey;
    const seg = j.segment;
    const n = this.config.count;
    const end = hints?.window ? seg.start + hints.window.to * seg.length - LAST_BEFORE_END : j.distance + FIRST + SPACING * n;
    // (with parallax, a thing comes on screen when the train has gone `x / parallax`)
    const first = Math.min(j.distance + FIRST, end);
    const spacing = n > 1 ? Math.min(SPACING, (end - first) / (n - 1)) : 0;
    this.things = Array.from({ length: n }, (_, i) => this.placeAt(first + i * spacing, i));
    if (this.onLand) this.keepOffBridges();
    this.pace = new TrainPace(j, this.config.pace ?? { far: 520, slow: 130, brake: 420 });
    this.ctx.hud.setCounter(this.icon, 0, this.targets);
  }

  /**
   * Whether a thing is one to do (the others are there to be left alone,
   * e.g. a poisonous mushroom: the train does not wait for them).
   * @protected
   * @param {Thing} th
   */
  isTarget(th) {
    return true;
  }

  /** Whether things waiting glow softly (not where choosing is the point: it would give the answer). */
  get glows() {
    return true;
  }

  /** How many things are to be done. */
  get targets() {
    return this.things.filter(th => this.isTarget(th)).length;
  }

  /** Whether the things stand on the ground (then never in the middle of a bridge or a viaduct). */
  get onLand() {
    return false;
  }

  /**
   * Moves the things that would stand on a bridge (in the air over a river
   * or a valley) to just past its end.
   * @protected
   */
  keepOffBridges() {
    const spans = this.ctx.journey.route.features.filter(f => f.type === 'bridge' || f.type === 'viaduct');
    for (const th of this.things) {
      for (const f of spans) {
        const b = /** @type {{x0: number, x1: number}} */ (/** @type {unknown} */ (f));
        if (th.worldX > b.x0 - OFF_BRIDGE && th.worldX < b.x1 + OFF_BRIDGE) th.worldX = b.x1 + OFF_BRIDGE;
      }
    }
    this.things.sort((a, b) => a.worldX - b.worldX);
  }

  /**
   * A thing at a distance along the line.
   * @protected
   * @param {number} distance  where the train is when the thing is level with the locomotive
   * @param {number} index
   * @returns {Thing}
   */
  placeAt(distance, index) {
    return { worldX: distance, index, state: 'waiting', t: 0, wrong: Infinity, data: this.makeThing(index) };
  }

  /**
   * What the subclass keeps for a thing.
   * @protected
   * @param {number} index
   * @returns {any}
   */
  makeThing(index) {
    return {};
  }

  /** Screen x of a thing. */
  xOf(/** @type {Thing} */ th) {
    return (th.worldX - this.ctx.journey.distance) * this.parallax + this.ctx.world.anchorX;
  }

  /**
   * Screen y of a thing (where it stands); by default on the ground in front of the track.
   * @protected
   * @param {Thing} th
   */
  yOf(th) {
    return ROADSIDE_GROUND - this.ctx.world.cameraY;
  }

  /** The answers to choose from (empty: the things are touched instead). @returns {Choice[]} */
  get choices() {
    return [];
  }

  /**
   * The right answer for a thing (with choices).
   * @protected
   * @param {Thing} th
   * @returns {string}
   */
  answerOf(th) {
    return '';
  }

  /** The thing the answer buttons are about: the first one still waiting that is on screen. */
  get current() {
    const stage = this.ctx.stage;
    return this.things.find(th => th.state === 'waiting' && this.xOf(th) < stage.viewRight - 60 && this.xOf(th) > stage.viewLeft) ?? null;
  }

  /** The answer buttons: round, high in the sky, under the HUD. */
  get buttons() {
    const { stage, hud } = this.ctx;
    const list = this.choices;
    // (smaller when many would not fit across a phone held upright)
    const n = Math.max(1, list.length);
    const r = Math.min(46 * stage.ui, ((stage.viewRight - stage.viewLeft) * 0.94) / (n * 2 + (n - 1) * 0.6));
    const gap = r * 0.6;
    const y = Math.max(stage.viewTop + 90, stage.toStage(0, hud.hudBottom).y) + r + 20 * stage.ui;
    const w = list.length * 2 * r + (list.length - 1) * gap;
    const x0 = (stage.viewLeft + stage.viewRight) / 2 - w / 2 + r;
    return list.map((ch, i) => ({ choice: ch, x: x0 + i * (2 * r + gap), y, r }));
  }

  /**
   * How far from a thing (its middle, see `centerOf`) a touch still counts.
   * @protected
   */
  get reach() {
    return Math.max(80 * this.ctx.stage.ui, 50 / this.ctx.stage.scale);
  }

  /**
   * The middle of a thing, for touching it.
   * @protected
   * @param {Thing} th
   */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - 50 };
  }

  /** @param {import('../core/input.js').PointerInfo} p */
  pointerDown(p) {
    if (this.phase === 'finished') return;
    if (this.choices.length) {
      const cur = this.current;
      if (!cur) return;
      const b = this.buttons.find(x => Math.hypot(x.x - p.x, x.y - p.y) < x.r * 1.1);
      if (!b) return;
      if (b.choice.id === this.answerOf(cur)) this.markDone(cur);
      else {
        cur.wrong = 0;
        this.mistakes += 1;
        this.oops();
      }
      return;
    }
    let best = null;
    let bestD = this.reach;
    for (const th of this.things) {
      if (th.state !== 'waiting') continue;
      const q = this.centerOf(th);
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) {
        best = th;
        bestD = d;
      }
    }
    if (best) this.touch(best, p);
  }

  /**
   * A thing was touched (missions without choices). By default it is done.
   * @protected
   * @param {Thing} th
   * @param {import('../core/input.js').PointerInfo} p
   */
  touch(th, p) {
    this.markDone(th);
  }

  /**
   * A thing is done: counted, sparkles, a sound.
   * @protected
   * @param {Thing} th
   */
  markDone(th) {
    th.state = 'done';
    th.t = 0;
    this.found += 1;
    this.sinceDone = 0;
    const q = this.centerOf(th);
    this.particles.burst(q.x, q.y, SPARKS, 16, 220);
    this.sound('collect', q.x);
    this.ctx.hud.setCounter(this.icon, this.found, this.targets);
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.sinceDone += dt;
    this.particles.update(dt);
    for (const th of this.things) {
      th.t += dt;
      th.wrong += dt;
    }
    const stage = this.ctx.stage;
    const waiting = this.things.filter(th => th.state === 'waiting' && this.isTarget(th));
    const stopX = stage.viewLeft + (stage.viewRight - stage.viewLeft) * STOP_SHARE;
    if (waiting.some(th => this.xOf(th) < stopX && this.xOf(th) > stage.viewLeft - 300)) this.pace?.stopAt(0);
    else this.pace?.slowNear(waiting.map(th => this.xOf(th)), { left: stopX, right: stage.viewRight });
    const over = waiting.length === 0 && this.sinceDone > 1.2;
    if (over || this.phase === 'wrapping') this.finishMission();
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    this.pace?.release();
    this.ctx.hud.hideCounter();
    const n = this.found;
    const total = this.targets;
    const stars = n < total ? (n >= total - 1 ? 2 : 1) : starsForMistakes(this.mistakes, 2, 0);
    this.complete(stars, n >= total ? this.config.doneText : `${n} din ${total}. Data viitoare le prinzi pe toate!`);
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    const cur = this.choices.length ? this.current : null;
    for (const th of this.things) {
      const x = this.xOf(th);
      if (x < stage.viewLeft - 300 || x > stage.viewRight + 300) continue;
      if (this.glows && th.state === 'waiting' && (cur ? th === cur : x < stage.viewRight - 60)) {
        const q = this.centerOf(th);
        glow(c, q.x, q.y, 110 * stage.ui, `rgba(255,236,150,${0.28 + 0.14 * Math.sin(this.time * 5)})`, 'rgba(255,236,150,0)');
      }
      this.drawThing(c, th, x, this.yOf(th));
    }
    this.particles.draw(c);
    if (cur) this.drawButtons(c, cur);
  }

  /**
   * Draws a thing (standing at x, y).
   * @protected
   * @param {CanvasRenderingContext2D} c
   * @param {Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {}

  /**
   * The round answer buttons (a wrong one shakes the row a little).
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {Thing} cur
   */
  drawButtons(c, cur) {
    const shake = cur.wrong < 0.4 ? Math.sin(cur.wrong * 50) * 6 : 0;
    for (const b of this.buttons) {
      c.fillStyle = 'rgba(0,0,0,0.22)';
      fillCircle(c, b.x + shake, b.y + 5, b.r);
      c.fillStyle = '#ffffff';
      fillCircle(c, b.x + shake, b.y, b.r);
      c.lineWidth = 4;
      c.strokeStyle = '#1e3a6e';
      c.beginPath();
      c.arc(b.x + shake, b.y, b.r, 0, Math.PI * 2);
      c.stroke();
      b.choice.draw(c, b.x + shake, b.y, b.r * 0.72);
    }
    // a line from the buttons down to the thing they are about
    const q = this.centerOf(cur);
    const mid = this.buttons[Math.floor(this.buttons.length / 2)];
    if (!mid) return;
    c.save();
    c.setLineDash([8, 10]);
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(mid.x, mid.y + mid.r + 6);
    c.lineTo(clamp(q.x, this.ctx.stage.viewLeft + 20, this.ctx.stage.viewRight - 20), q.y - 70);
    c.stroke();
    c.restore();
  }

  dispose() {
    this.pace?.release();
  }
}
