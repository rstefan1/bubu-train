/**
 * @file Base class for travel missions where the train must stop on the
 * line to fix something ahead (a broken bridge, stones on the track…) or
 * wait for something to leave it (animals standing on the rails).
 *
 * Built like the "trees felled by the storm" mission: the mission takes the
 * controls of the train, which goes at a gentle pace and brakes by itself
 * so that it stops right before the next place, and the view pans forward
 * so that the whole place is on screen. When the place is done, the train
 * goes on to the next one; when all are done, the mission ends.
 *
 * Subclasses describe the places (`makePlaces`), draw them (`drawPlace`),
 * react to touches and say how it went (`result`). A place done before the
 * train had to stop never stops it.
 *
 * A subclass may give Bubu work on foot (`this.worker`, a BubuWorker): she
 * gets off at a place, and when the place is done she climbs back; the
 * train waits for her before it goes on.
 */

import { approach } from '../core/math.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { TrainPace } from './pace.js';
import { Mission } from './mission.js';

/**
 * @typedef {object} LinePlace
 * @property {number} worldX     where the place starts on the line (its left end)
 * @property {number} width      how long it is (stage units)
 * @property {boolean} done      fixed (or left by the animal): the train may pass
 * @property {number} reachedAt  mission time when the train stopped before it (−1 before)
 * @property {number} doneAt     mission time when it was done (−1 before)
 */

/**
 * @typedef {object} LineStopOptions
 * @property {number} speed        the train's pace between the places (stage units/s)
 * @property {number} firstAhead   where the first place is, ahead of the train's front
 * @property {number} spacing      the distance between two places
 * @property {number} [stopBefore=140]  the train stops with its front this far before a place
 * @property {number} [room=120]   space kept on screen beyond the right end of a place
 * @property {boolean} [holdView=false]  once the view has panned forward, it stays there until
 *   the mission ends: it never slides back towards the train (as the train comes closer to a
 *   place, between two places, or while it passes a place)
 */

/** The view pans towards a place from this far before the train stops at it. */
const FOCUS_AHEAD = 1700;
/** The front of the train always stays at least this far from the left edge of the screen. */
const KEEP_LOCO = 420;
/** The close-up makes the thing to touch at least this wide on screen (CSS pixels: a finger). */
const FINGER = 46;
/** The close-up never moves in more than this (the place must still be recognised). */
const MAX_CLOSE_UP = 3.4;

export class LineStopMission extends Mission {
  /**
   * @param {import('./mission.js').MissionContext} ctx
   * @param {import('./mission.js').MissionConfig} config
   * @param {LineStopOptions} options
   */
  constructor(ctx, config, options) {
    super(ctx, config);
    this.options = { stopBefore: 140, room: 120, ...options };
    /** @type {LinePlace[]} */
    this.places = [];
    this.time = 0;
    this.endT = 0;
    /** @type {TrainPace | null} */
    this.pace = null;
    /**
     * Bubu on foot, if she works at the places (see bubu-worker.js).
     * @type {import('./bubu-worker.js').BubuWorker | null}
     */
    this.worker = null;
    /** How far the view has panned forward so far (holdView: it never goes back). */
    this.framedPan = 0;
    /** Where the close-up looks (it slides there smoothly); null while there is none. */
    this.closeFocus = /** @type {{x: number, y: number} | null} */ (null);
  }

  /** @param {{duration?: number, window?: {from: number, to: number}}} hints */
  start(hints) {
    super.start(hints);
    const o = this.options;
    this.pace = new TrainPace(this.ctx.journey, { far: o.speed, brake: 240 });
    const j = this.ctx.journey;
    this.places = this.makePlaces((i) => j.distance + o.firstAhead + i * o.spacing);
  }

  /**
   * The places of the mission (subclasses add what they need to each one).
   * @protected
   * @param {(index: number) => number} at  world x of the place with this index
   * @returns {LinePlace[]}
   */
  makePlaces(at) {
    return [];
  }

  /**
   * A new place, with the fields every place needs.
   * @protected
   * @template {object} T
   * @param {number} worldX
   * @param {number} width
   * @param {T} extra
   * @returns {LinePlace & T}
   */
  place(worldX, width, extra) {
    return { worldX, width, done: false, reachedAt: -1, doneAt: -1, ...extra };
  }

  /** The next place the train has not passed yet (not done), if any. */
  get next() {
    return this.places.find(p => !p.done) ?? null;
  }

  /** The place the train is stopped before (it can be worked on), if any. */
  get stoppedAt() {
    const p = this.next;
    return p && p.reachedAt >= 0 ? p : null;
  }

  /**
   * Screen x of a world position.
   * @param {number} x
   */
  toScreen(x) {
    return x - this.ctx.journey.distance + this.ctx.world.anchorX;
  }

  /**
   * Marks a place as done: the train may go on.
   * @protected
   * @param {LinePlace} p
   */
  markDone(p) {
    if (p.done) return;
    p.done = true;
    p.doneAt = this.time;
    // the work is done: Bubu climbs back into her train
    this.worker?.comeBack();
  }

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    this.worker?.update(dt);
    const j = this.ctx.journey;
    const w = this.ctx.world;
    const p = this.next;
    // the view pans forward so the whole place ahead is on screen
    const f = this.focusPlace();
    const near = f && f.worldX - this.options.stopBefore - j.distance < FOCUS_AHEAD;
    const right = f ? f.worldX + f.width + this.options.room - j.distance + w.baseAnchorX : 0;
    // (never so far that the locomotive leaves the screen)
    const most = Math.max(0, w.baseAnchorX - this.ctx.stage.viewLeft - KEEP_LOCO);
    const want = near ? Math.min(most, Math.max(0, right - this.ctx.stage.viewRight)) : 0;
    if (this.options.holdView) {
      // the view stays where it went, until the mission ends
      this.framedPan = Math.max(this.framedPan, want);
      w.panTarget = this.framedPan;
    } else {
      w.panTarget = want;
    }
    if (this.pace && this.worker && !this.worker.aboard) {
      // the train never leaves without Bubu
      this.pace.stopAt(0);
    } else if (this.pace) {
      if (p) {
        const gap = p.worldX - this.options.stopBefore - j.distance;
        this.pace.stopAt(gap);
        if (p.reachedAt < 0 && gap < 6 && j.speed < 3) {
          p.reachedAt = this.time;
          this.onReached(p);
        }
      } else {
        this.pace.cruise();
      }
    }
    this.frameCloseUp(dt);
    const done = this.places.length > 0 && this.places.every(x => x.done) && (!this.worker || this.worker.aboard);
    this.endT = done ? this.endT + dt : 0;
    if ((this.endT > 1.2 && this.canEnd) || this.phase === 'wrapping') this.finishMission();
  }

  /**
   * What the camera shows close up while the train waits at a place: the
   * point of the stage (camera lift included) of the next thing to touch
   * and its size. On small screens (phones) the camera moves in until that
   * thing is big enough for a finger; null: no close-up (the usual view).
   * @protected
   * @returns {{x: number, y: number, size: number} | null}
   */
  closeUp() {
    return null;
  }

  /**
   * Moves the camera in on {@link closeUp} (sliding along as the next thing
   * to touch changes), or back out.
   * @private
   * @param {number} dt
   */
  frameCloseUp(dt) {
    const w = this.ctx.world;
    const s = this.ctx.stage;
    const want = this.phase === 'running' ? this.closeUp() : null;
    const k = want ? Math.min(MAX_CLOSE_UP, FINGER / (want.size * s.scale)) : 1;
    if (!want || k < 1.15) {
      if (this.closeFocus) w.zoomOn(null);
      this.closeFocus = null;
      return;
    }
    const f = this.closeFocus ?? { x: want.x, y: want.y };
    f.x = approach(f.x, want.x, 3, dt);
    f.y = approach(f.y, want.y, 3, dt);
    this.closeFocus = f;
    const hw = (s.viewRight - s.viewLeft) / k / 2;
    const hh = (s.viewBottom - s.viewTop) / k / 2;
    w.zoomOn({ left: f.x - hw, right: f.x + hw, top: f.y - hh, bottom: f.y + hh });
  }

  /**
   * True when the mission may end once every place is done (a place drawn
   * under the line, like a bridge, must first be left behind by the train).
   * @protected
   */
  get canEnd() {
    return true;
  }

  /**
   * The place the view keeps on screen: the next one (a subclass may keep a
   * place it has just done framed a little longer).
   * @protected
   * @returns {LinePlace | null}
   */
  focusPlace() {
    return this.next;
  }

  /**
   * The train has just stopped before a place.
   * @protected
   * @param {LinePlace} p
   */
  onReached(p) {}

  /**
   * How it went: stars and the sentence shown with them.
   * @protected
   * @returns {[number, string]}
   */
  result() {
    return [3, 'Bravo!'];
  }

  /** @private */
  finishMission() {
    if (this.phase === 'finished') return;
    this.pace?.release();
    this.pace = null;
    this.ctx.hud.hideCounter();
    this.complete(...this.result());
  }

  /** @param {CanvasRenderingContext2D} c */
  draw(c) {
    const stage = this.ctx.stage;
    c.save();
    c.translate(0, -this.ctx.world.cameraY);
    for (const p of this.places) {
      const x = this.toScreen(p.worldX);
      if (x + p.width < stage.viewLeft - 200 || x > stage.viewRight + 200) continue;
      this.drawPlace(c, p, x);
    }
    c.restore();
    this.worker?.draw(c);
    this.drawOver(c);
  }

  /**
   * Draws a place (the camera's lift is already applied: y = TRACK_Y is the rail).
   * @protected
   * @param {CanvasRenderingContext2D} c
   * @param {LinePlace} p
   * @param {number} x  screen x of its left end
   */
  drawPlace(c, p, x) {}

  /**
   * Draws what goes on top of everything (notes, tools), without the camera's lift.
   * @protected
   * @param {CanvasRenderingContext2D} c
   */
  drawOver(c) {}

  dispose() {
    this.ctx.world.panTarget = 0;
    if (this.closeFocus) this.ctx.world.zoomOn(null);
    if (this.worker && !this.worker.aboard) this.ctx.world.train.setBubuVisible(true);
    this.pace?.release();
    this.ctx.hud.hideCounter();
  }
}

/**
 * A hammer, its head at (x, y), turned by `angle` (0 = handle down to the right).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} angle
 */
export function drawHammer(c, x, y, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  fillRoundRect(c, -4, 0, 9, 62, 4, '#9c6a3a');
  fillRoundRect(c, -20, -12, 40, 18, 4, '#5f6b7a');
  c.fillStyle = 'rgba(255,255,255,0.3)';
  c.fillRect(-18, -10, 36, 4);
  c.restore();
}
