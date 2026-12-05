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
/** What each flag says, written under its button, and the sea it is for (drawn on the button). */
const LABELS = { green: 'liniștită', yellow: 'valuri', red: 'furtună' };
const SEA_OF = { green: 'calm', yellow: 'waves', red: 'storm' };

/**
 * The little waves on a button: a flat line, small waves or big ones.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x   middle
 * @param {number} y
 * @param {number} w   width
 * @param {'calm' | 'waves' | 'storm'} sea
 */
function drawWaveSign(c, x, y, w, sea) {
  const amp = sea === 'calm' ? 0 : sea === 'waves' ? w * 0.07 : w * 0.17;
  const n = sea === 'storm' ? 2 : 3;
  c.strokeStyle = sea === 'storm' ? '#37617d' : '#2b8fd0';
  c.lineWidth = Math.max(3, w * 0.09);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(x - w / 2, y);
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (w / n) * i;
    c.quadraticCurveTo(a + w / n / 4, y - amp * 2, a + w / n / 2, y);
    c.quadraticCurveTo(a + (w / n) * 0.75, y + amp, a + w / n, y);
  }
  c.stroke();
}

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
      draw: (/** @type {CanvasRenderingContext2D} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => {
        // the flag, the sea it is for, and its name under the button
        drawFlag(c, x - r * 0.3, y + r * 0.3, r * 1.15, COLORS[id], this.time);
        drawWaveSign(c, x, y + r * 0.62, r * 1.3, SEA_OF[id]);
        const ui = this.ctx.stage.ui;
        c.font = `800 ${Math.round(17 * ui)}px "Baloo 2", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'top';
        c.lineWidth = 5 * ui;
        c.strokeStyle = 'rgba(20,40,80,0.85)';
        c.lineJoin = 'round';
        const ty = y + r / 0.72 + 10 * ui;
        c.strokeText(LABELS[id], x, ty);
        c.fillStyle = '#ffffff';
        c.fillText(LABELS[id], x, ty);
      },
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
    // and under the answer buttons with their names; on a low screen, where there is no room
    // for it there, beside the buttons
    if (th.state === 'waiting') {
      const ui = this.ctx.stage.ui;
      const first = this.buttons[0];
      const last = this.buttons[this.buttons.length - 1];
      const above = TRACK_Y - 330 - this.ctx.world.cameraY;
      const under = first ? first.y + first.r + 86 * ui : -Infinity;
      const beside = last ? last.x + last.r + 110 * ui : Infinity;
      if (under > above && beside < this.ctx.stage.viewRight - 80 * ui) this.drawSea(c, beside, last.y, th.data.sea);
      else this.drawSea(c, x, Math.max(above, under), th.data.sea);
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
