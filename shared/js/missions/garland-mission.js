/**
 * @file Travel mission "the garlands of the fair" (Cozia → Călimănești, into
 * the spa town, where the autumn fair is being got ready).
 *
 * By the line, the people of the fair have hung garlands of little flags
 * between two poles, the colours in a pattern that repeats (one colour all
 * along, or red, yellow, red, yellow…). The last flag of each garland is
 * missing: the child picks its colour with the round buttons, drawn as
 * flags, among more colours than the garlands use. The right flag flies up
 * into its place; a wrong one is a gentle mistake. The garlands are low,
 * well under the windows of the train.
 *
 * Configuration (besides RoadsideMission's):
 *   patterns   one per garland: the colours that repeat (a key of COLORS); one colour
 *              alone makes a garland all of that colour
 */

import { clamp } from '../core/math.js';
import { ROADSIDE_FAR_BANK, RoadsideMission } from './roadside-mission.js';

const COLORS = {
  red: '#e53935', orange: '#fb8c00', yellow: '#fdd835', green: '#43a047', blue: '#1e88e5', purple: '#8e24aa',
};
/** Flags shown on a garland before the missing one. */
const SHOWN = 5;
/** Units between two flags (before scaling). */
const STEP = 30;

/**
 * A little triangular flag hanging from (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {string} color
 */
function drawFlag(c, x, y, w, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x + w / 2, y);
  c.lineTo(x, y + w * 1.1);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.25)';
  c.lineWidth = Math.max(1, w * 0.06);
  c.stroke();
}

export class GarlandMission extends RoadsideMission {
  get icon() {
    return '🚩';
  }

  get onLand() {
    return true;
  }

  get glows() {
    return false;
  }

  /** @param {number} index */
  makeThing(index) {
    const pattern = this.config.patterns[index % this.config.patterns.length];
    return { pattern };
  }

  get choices() {
    return Object.keys(COLORS).map(id => ({
      id,
      draw: (/** @type {CanvasRenderingContext2D} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => drawFlag(c, x, y - r * 0.6, r * 1.1, COLORS[id]),
    }));
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  answerOf(th) {
    const p = th.data.pattern;
    return p[SHOWN % p.length];
  }

  /**
   * Across the river that runs in front of the track out of the gorge (and
   * as far from the train in the town), so the garlands never reach the wheels.
   * @param {import('./roadside-mission.js').Thing} th
   */
  yOf(th) {
    return ROADSIDE_FAR_BANK - this.ctx.world.cameraY;
  }

  /** How big the garlands are drawn. */
  get k() {
    return Math.max(1.6, Math.min(1.9, this.ctx.stage.ui * 1.4));
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - 45 * this.k };
  }

  /**
   * Two poles, the string sagging between them, the flags in their pattern,
   * the last place empty (a dashed outline) until its colour is found.
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {
    const k = this.k;
    const n = SHOWN + 1;
    const half = ((n + 1) * STEP * k) / 2;
    const poleTop = y - 70 * k;
    c.fillStyle = '#795548';
    c.fillRect(x - half - 4 * k, poleTop, 8 * k, 70 * k);
    c.fillRect(x + half - 4 * k, poleTop, 8 * k, 70 * k);
    const sag = 18 * k;
    const yAt = (/** @type {number} */ u) => poleTop + 6 * k + Math.sin(u * Math.PI) * sag;
    c.strokeStyle = '#5d4037';
    c.lineWidth = 2 * k;
    c.beginPath();
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const px = x - half + u * half * 2;
      if (i === 0) c.moveTo(px, yAt(u));
      else c.lineTo(px, yAt(u));
    }
    c.stroke();
    const p = th.data.pattern;
    const w = 20 * k;
    const wave = th.state === 'done' ? Math.sin(this.time * 6) * 2 * k : 0;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / (n + 1);
      const fx = x - half + u * half * 2;
      const fy = yAt(u);
      if (i < SHOWN) {
        drawFlag(c, fx, fy + (i % 2 ? wave : -wave), w, COLORS[p[i % p.length]]);
      } else if (th.state === 'done') {
        // the new flag flies up into its place
        const e = clamp(th.t / 0.5, 0, 1);
        drawFlag(c, fx, fy + (1 - e) * 70 * k, w, COLORS[p[i % p.length]]);
      } else {
        c.save();
        c.setLineDash([4 * k, 4 * k]);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2.5 * k;
        c.beginPath();
        c.moveTo(fx - w / 2, fy);
        c.lineTo(fx + w / 2, fy);
        c.lineTo(fx, fy + w * 1.1);
        c.closePath();
        c.stroke();
        c.restore();
        c.fillStyle = '#ffffff';
        c.font = `900 ${Math.round(14 * k)}px "Baloo 2", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.fillText('?', fx, fy + w * 0.6);
      }
    }
  }
}
