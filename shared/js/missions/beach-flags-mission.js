/**
 * @file Travel mission "the lifeguards' flags" (Eforie → Costinești, along
 * the beaches).
 *
 * By the line stand the lifeguards' posts of the beaches, each with an
 * empty flagpole and a bubble showing what the sea looks like there: calm,
 * with waves, or stormy. The child raises the right flag with the round
 * buttons in the sky: green (swimming is allowed), yellow (careful: waves),
 * red (no swimming). A wrong flag is a gentle mistake; the train waits.
 *
 * Configuration (besides RoadsideMission's):
 *   seas       what the sea is like at each post, in order: 'calm' | 'waves' | 'storm'
 */

import { TAU } from '../core/math.js';
import { fillRoundRect } from '../gfx/shapes.js';
import { TRACK_Y } from '../world/track.js';
import { RoadsideMission } from './roadside-mission.js';

/** The flag for each kind of sea. */
const FLAG_OF = { calm: 'green', waves: 'yellow', storm: 'red' };
const COLORS = { green: '#2e9d57', yellow: '#fbc02d', red: '#e53935' };

/**
 * A flag on a short pole (for the buttons and the posts).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x   foot of the pole
 * @param {number} y
 * @param {number} h   height of the pole
 * @param {string} color
 * @param {number} t   seconds (it waves)
 */
function drawFlag(c, x, y, h, color, t) {
  c.strokeStyle = '#eceff1';
  c.lineWidth = Math.max(3, h * 0.05);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - h);
  c.stroke();
  const w = h * 0.55;
  const fh = h * 0.36;
  const wave = Math.sin(t * 6) * fh * 0.12;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - h);
  c.quadraticCurveTo(x + w * 0.5, y - h - wave, x + w, y - h + wave);
  c.lineTo(x + w, y - h + fh + wave);
  c.quadraticCurveTo(x + w * 0.5, y - h + fh - wave, x, y - h + fh);
  c.closePath();
  c.fill();
}

export class BeachFlagsMission extends RoadsideMission {
  get icon() {
    return '🚩';
  }

  /** @param {number} index */
  makeThing(index) {
    return { sea: this.config.seas[index % this.config.seas.length] };
  }

  get choices() {
    return ['green', 'yellow', 'red'].map(id => ({
      id,
      draw: (/** @type {CanvasRenderingContext2D} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => drawFlag(c, x - r * 0.35, y + r * 0.75, r * 1.5, COLORS[id], this.time),
    }));
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  answerOf(th) {
    return FLAG_OF[th.data.sea];
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - 120 * this.k };
  }

  /** How big the posts are drawn (bigger on phones). */
  get k() {
    return Math.max(1.35, this.ctx.stage.ui * 1.1);
  }

  /**
   * The lifeguard's post: a little wooden tower, the flagpole (with the flag
   * once raised) and the bubble with the sea.
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {
    const k = this.k;
    // the tower
    c.strokeStyle = '#8d6e63';
    c.lineWidth = 6 * k;
    c.beginPath();
    c.moveTo(x - 34 * k, y);
    c.lineTo(x - 22 * k, y - 70 * k);
    c.moveTo(x + 10 * k, y);
    c.lineTo(x - 2 * k, y - 70 * k);
    c.stroke();
    fillRoundRect(c, x - 40 * k, y - 82 * k, 56 * k, 14 * k, 4 * k, '#a1887f');
    c.fillStyle = '#e53935';
    c.beginPath();
    c.moveTo(x - 46 * k, y - 96 * k);
    c.lineTo(x - 12 * k, y - 118 * k);
    c.lineTo(x + 22 * k, y - 96 * k);
    c.closePath();
    c.fill();
    // the flagpole: empty until the right flag is raised
    if (th.state === 'done') drawFlag(c, x + 40 * k, y, 150 * k, COLORS[FLAG_OF[th.data.sea]], this.time);
    else {
      c.strokeStyle = '#eceff1';
      c.lineWidth = 6 * k;
      c.beginPath();
      c.moveTo(x + 40 * k, y);
      c.lineTo(x + 40 * k, y - 150 * k);
      c.stroke();
    }
    // the bubble: what the sea is like here, above the roofs of the coaches (never over a window)
    // (and always under the answer buttons, on a low screen)
    if (th.state === 'waiting') {
      const b = this.buttons[0];
      const under = b ? b.y + b.r + 60 * this.ctx.stage.ui : -Infinity;
      this.drawSea(c, x, Math.max(TRACK_Y - 330 - this.ctx.world.cameraY, under), th.data.sea);
    }
  }

  /**
   * A rounded picture of the sea: calm, with waves, or stormy.
   * @private
   * @param {CanvasRenderingContext2D} c
   * @param {number} x   its middle
   * @param {number} y
   * @param {'calm' | 'waves' | 'storm'} sea
   */
  drawSea(c, x, y, sea) {
    const k = this.ctx.stage.ui;
    const w = 150 * k;
    const h = 90 * k;
    c.save();
    fillRoundRect(c, x - w / 2 - 5 * k, y - h / 2 - 5 * k, w + 10 * k, h + 10 * k, 20 * k, '#ffffff');
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, 16 * k);
    c.clip();
    c.fillStyle = sea === 'storm' ? '#78909c' : '#9fd8f5';
    c.fillRect(x - w / 2, y - h / 2, w, h);
    c.fillStyle = sea === 'storm' ? '#37617d' : '#2b8fd0';
    c.fillRect(x - w / 2, y, w, h / 2);
    // the waves: none, small, big with white crests
    const amp = sea === 'calm' ? 1.5 * k : sea === 'waves' ? 7 * k : 15 * k;
    const len = sea === 'storm' ? 50 * k : 34 * k;
    c.fillStyle = sea === 'storm' ? '#37617d' : '#2b8fd0';
    c.beginPath();
    c.moveTo(x - w / 2, y + h / 2);
    for (let px = x - w / 2; px <= x + w / 2 + 2; px += 4) c.lineTo(px, y - amp * Math.abs(Math.sin((px + this.time * 40 * k) / len * Math.PI)));
    c.lineTo(x + w / 2, y + h / 2);
    c.closePath();
    c.fill();
    if (sea !== 'calm') {
      c.fillStyle = '#ffffff';
      for (let px = x - w / 2; px < x + w / 2; px += len) {
        const cx = px + ((this.time * 40 * k) % len);
        c.beginPath();
        c.arc(cx, y - amp + 2 * k, (sea === 'storm' ? 6 : 3) * k, 0, TAU);
        c.fill();
      }
    }
    if (sea === 'calm') {
      // the sun, on a calm day
      c.fillStyle = '#ffd54f';
      c.beginPath();
      c.arc(x + w * 0.3, y - h * 0.22, 12 * k, 0, TAU);
      c.fill();
    }
    c.restore();
  }
}
