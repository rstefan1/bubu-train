/**
 * @file Travel mission "the chamois of Cozia" (Lotru → Cozia, through the
 * gorge under the Cozia mountain).
 *
 * Grey rocks stand by the line; behind some of them hides a chamois, only
 * its little hooked horns and the tips of its ears showing over the stone.
 * A touch on the rock (or the horns) makes the chamois leap up onto it,
 * where it stands and looks at the train. Rocks with nobody behind them are
 * there to look at closely; touching one does nothing bad, it just stays a
 * rock. No rock glows (looking for the horns is the point). The train waits
 * for every chamois. The rocks are low: they never reach the windows.
 *
 * Configuration (besides RoadsideMission's):
 *   count      how many rocks in all
 *   empty      the indexes of the rocks with no chamois behind them
 */

import { clamp } from '../core/math.js';
import { TRACK_Y } from '../world/track.js';
import { fillCircle } from '../gfx/shapes.js';
import { RoadsideMission } from './roadside-mission.js';

/** Seconds of the leap from behind the rock to its top. */
const LEAP = 0.7;

/**
 * A chamois standing on (x, y), facing left: a brown-grey goat with a
 * black and white face and small horns hooked backwards.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s   1 ≈ 70 units tall (with the horns)
 * @param {boolean} legsTucked  in the air, mid-leap
 */
export function drawChamois(c, x, y, s, legsTucked) {
  c.lineCap = 'round';
  c.strokeStyle = '#4e3b2c';
  c.lineWidth = 6 * s;
  const leg = legsTucked ? 9 : 18;
  c.beginPath();
  for (const dx of [-16, -10, 12, 18]) {
    c.moveTo(x + dx * s, y - 18 * s);
    c.lineTo(x + (dx + (legsTucked ? (dx < 0 ? 6 : -6) : 0)) * s, y - (18 - leg) * s);
  }
  c.stroke();
  c.fillStyle = '#7a5a3f';
  c.beginPath();
  c.ellipse(x, y - 28 * s, 26 * s, 15 * s, 0, 0, Math.PI * 2);
  c.fill();
  // the dark stripe along the back
  c.fillStyle = '#4e3b2c';
  c.beginPath();
  c.ellipse(x + 2 * s, y - 40 * s, 20 * s, 3.5 * s, 0, 0, Math.PI * 2);
  c.fill();
  // the neck and the head
  c.strokeStyle = '#7a5a3f';
  c.lineWidth = 11 * s;
  c.beginPath();
  c.moveTo(x - 18 * s, y - 32 * s);
  c.lineTo(x - 23 * s, y - 45 * s);
  c.stroke();
  drawChamoisHead(c, x - 26 * s, y - 51 * s, s);
}

/**
 * The head of a chamois, centred on (x, y), facing left: pale with a dark
 * band from the horn to the muzzle, small black horns hooked backwards.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function drawChamoisHead(c, x, y, s) {
  c.strokeStyle = '#1b1b1b';
  c.lineWidth = 3 * s;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - 1 * s, y - 6 * s);
  c.quadraticCurveTo(x - 2 * s, y - 20 * s, x + 6 * s, y - 18 * s);
  c.moveTo(x + 4 * s, y - 5 * s);
  c.quadraticCurveTo(x + 4 * s, y - 19 * s, x + 11 * s, y - 16 * s);
  c.stroke();
  c.fillStyle = '#9c7a58';
  c.beginPath();
  c.ellipse(x + 10 * s, y - 6 * s, 6 * s, 3 * s, -0.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#efe6d6';
  c.beginPath();
  c.ellipse(x, y, 9 * s, 7 * s, 0, 0, Math.PI * 2);
  c.ellipse(x - 8 * s, y + 3 * s, 6 * s, 4.5 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#2b2118';
  c.lineWidth = 3.5 * s;
  c.beginPath();
  c.moveTo(x + 2 * s, y - 6 * s);
  c.lineTo(x - 11 * s, y + 4 * s);
  c.stroke();
  c.fillStyle = '#111111';
  fillCircle(c, x - 2 * s, y - 2 * s, 1.6 * s);
}

/**
 * A grey rock, standing on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function drawRock(c, x, y, s) {
  c.fillStyle = '#7d8790';
  c.beginPath();
  c.moveTo(x - 48 * s, y);
  c.lineTo(x - 40 * s, y - 34 * s);
  c.lineTo(x - 18 * s, y - 52 * s);
  c.lineTo(x + 14 * s, y - 56 * s);
  c.lineTo(x + 40 * s, y - 36 * s);
  c.lineTo(x + 50 * s, y);
  c.closePath();
  c.fill();
  c.fillStyle = '#a3adb5';
  c.beginPath();
  c.moveTo(x - 40 * s, y - 34 * s);
  c.lineTo(x - 18 * s, y - 52 * s);
  c.lineTo(x + 14 * s, y - 56 * s);
  c.lineTo(x + 2 * s, y - 36 * s);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(40,50,60,0.35)';
  c.lineWidth = 2 * s;
  c.beginPath();
  c.moveTo(x + 2 * s, y - 36 * s);
  c.lineTo(x + 10 * s, y);
  c.moveTo(x - 24 * s, y - 20 * s);
  c.lineTo(x - 30 * s, y - 6 * s);
  c.stroke();
  // a tuft of grass at its foot
  c.fillStyle = '#6b8e3a';
  c.beginPath();
  c.ellipse(x - 44 * s, y, 14 * s, 4 * s, 0, 0, Math.PI * 2);
  c.ellipse(x + 46 * s, y, 12 * s, 4 * s, 0, 0, Math.PI * 2);
  c.fill();
}

export class ChamoisMission extends RoadsideMission {
  get icon() {
    return '⛰';
  }

  get onLand() {
    return true;
  }

  get glows() {
    return false;
  }

  /** @param {number} index */
  makeThing(index) {
    return { empty: this.config.empty.includes(index), poked: Infinity };
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  isTarget(th) {
    return !th.data.empty;
  }

  /**
   * The rocks stand on the bank across the Olt, which runs right in front
   * of the track in the gorge (never in the water).
   * @param {import('./roadside-mission.js').Thing} th
   */
  yOf(th) {
    return TRACK_Y + 172 - this.ctx.world.cameraY;
  }

  /** How big the rocks are drawn (bigger on phones). */
  get size() {
    return Math.max(1.4, this.ctx.stage.ui * 1.3);
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - 36 * this.size };
  }

  /**
   * @param {import('./roadside-mission.js').Thing} th
   * @param {import('../core/input.js').PointerInfo} p
   */
  touch(th, p) {
    if (!th.data.empty) {
      this.markDone(th);
      this.sound('whoosh', this.xOf(th));
      return;
    }
    // just a rock: it wobbles a little
    th.data.poked = 0;
  }

  /** @param {number} dt */
  update(dt) {
    super.update(dt);
    for (const th of this.things) th.data.poked += dt;
  }

  /**
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {
    const s = this.size;
    const top = y - 54 * s;
    if (th.state === 'waiting' && !th.data.empty) {
      // hidden: only the horns and the ears peek over the rock, now and then
      const peek = (Math.sin(this.time * 1.4 + th.index * 2) + 1) / 2;
      drawChamoisHead(c, x + 6 * s, top + 4 * s - peek * 6 * s, s * 0.9);
    }
    const wobble = th.data.poked < 0.4 ? Math.sin(th.data.poked * 40) * 2 * s : 0;
    drawRock(c, x + wobble, y, s);
    if (th.state === 'done') {
      // the leap: up from behind, onto the top of the rock
      const u = clamp(th.t / LEAP, 0, 1);
      const lift = Math.sin(u * Math.PI) * 60 * s;
      drawChamois(c, x + 4 * s, top + 4 * s + (1 - u) * 20 * s - lift, s * 0.9, u < 1);
    }
  }
}
