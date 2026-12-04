/**
 * @file Travel mission "the colours of autumn" (Sibiu → Tălmaciu, through
 * the orchards of the foothills).
 *
 * Young trees by the line are still green: a birch (white trunk with black
 * marks), a maple (a round crown) and an oak (a broad crown on a thick
 * trunk). For each one, the child picks the colour its leaves turn in
 * autumn with the round buttons in the sky, drawn as leaves: yellow for the
 * birch, red for the maple, rusty brown for the oak. The tree then turns
 * that colour and drops a few leaves. A wrong colour is a gentle mistake.
 * The trees are low, so they never hide the windows of the train.
 *
 * Configuration (besides RoadsideMission's):
 *   trees      the trees in order: 'birch' | 'maple' | 'oak'
 */

import { TAU } from '../core/math.js';
import { fillCircle } from '../gfx/shapes.js';
import { RoadsideMission } from './roadside-mission.js';

/** The colour each tree turns in autumn, and how those colours look. */
const AUTUMN = { birch: 'yellow', maple: 'red', oak: 'brown' };
const LEAF = { yellow: '#f6c430', red: '#d84315', brown: '#a0522d' };
const LEAF_DARK = { yellow: '#e0a800', red: '#b71c1c', brown: '#7b3f1d' };
const GREEN = '#5f9e3a';

/**
 * A leaf, pointing up, centred on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} color
 * @param {number} [turn]
 */
function drawLeaf(c, x, y, r, color, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(r * 0.9, -r * 0.3, 0, r * 0.8);
  c.quadraticCurveTo(-r * 0.9, -r * 0.3, 0, -r);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.25)';
  c.lineWidth = Math.max(1, r * 0.08);
  c.beginPath();
  c.moveTo(0, -r * 0.8);
  c.lineTo(0, r);
  c.stroke();
  c.restore();
}

export class AutumnTreesMission extends RoadsideMission {
  get icon() {
    return '🍂';
  }

  /** @param {number} index */
  makeThing(index) {
    return { kind: this.config.trees[index % this.config.trees.length] };
  }

  get choices() {
    return ['yellow', 'red', 'brown'].map(id => ({
      id,
      draw: (/** @type {CanvasRenderingContext2D} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => drawLeaf(c, x, y, r, LEAF[id], 0.3),
    }));
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  answerOf(th) {
    return AUTUMN[th.data.kind];
  }

  /** How big the trees are drawn (low: they never reach the windows). */
  get k() {
    return Math.max(1.4, Math.min(1.6, this.ctx.stage.ui));
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - 90 * this.k };
  }

  /**
   * A young tree: green until its colour is found, then in autumn colours,
   * a few leaves falling around it.
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {
    const k = this.k;
    const kind = th.data.kind;
    const done = th.state === 'done';
    const col = done ? LEAF[AUTUMN[kind]] : GREEN;
    const dark = done ? LEAF_DARK[AUTUMN[kind]] : '#467a2a';
    // the trunk
    if (kind === 'birch') {
      c.fillStyle = '#f4f1ea';
      c.fillRect(x - 6 * k, y - 95 * k, 12 * k, 95 * k);
      c.fillStyle = '#263238';
      for (let i = 0; i < 5; i++) c.fillRect(x - (i % 2 ? 6 : 2) * k, y - (18 + i * 17) * k, (i % 2 ? 7 : 8) * k, 3 * k);
    } else {
      c.fillStyle = '#6d4c41';
      const w = kind === 'oak' ? 18 : 11;
      c.fillRect(x - (w / 2) * k, y - 80 * k, w * k, 80 * k);
    }
    // the crown
    c.fillStyle = dark;
    if (kind === 'birch') {
      c.beginPath();
      c.ellipse(x + 3 * k, y - 112 * k, 30 * k, 44 * k, 0, 0, TAU);
      c.fill();
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x, y - 116 * k, 26 * k, 40 * k, 0, 0, TAU);
      c.fill();
    } else if (kind === 'maple') {
      fillCircle(c, x + 4 * k, y - 106 * k, 44 * k);
      c.fillStyle = col;
      fillCircle(c, x, y - 110 * k, 40 * k);
    } else {
      for (const [dx, dy, r] of [[-30, -92, 30], [30, -94, 30], [0, -116, 36]]) fillCircle(c, x + (dx + 4) * k, y + (dy + 3) * k, r * k);
      c.fillStyle = col;
      for (const [dx, dy, r] of [[-30, -95, 27], [30, -97, 27], [0, -120, 33]]) fillCircle(c, x + dx * k, y + dy * k, r * k);
    }
    // its name on a little sign at its foot, so the child knows which tree it is
    c.fillStyle = '#fff8e1';
    const name = kind === 'birch' ? 'mesteacăn' : kind === 'maple' ? 'arțar' : 'stejar';
    c.font = `800 ${Math.round(17 * k)}px "Baloo 2", system-ui, sans-serif`;
    const w = c.measureText(name).width + 14 * k;
    c.fillRect(x - w / 2, y + 4 * k, w, 24 * k);
    c.fillStyle = '#5d4037';
    c.textAlign = 'center';
    c.fillText(name, x, y + 22 * k);
    // falling leaves once it has turned
    if (done) {
      for (let i = 0; i < 4; i++) {
        const u = ((th.t * 0.4 + i * 0.27) % 1);
        drawLeaf(c, x + Math.sin(u * 6 + i) * 40 * k, y - 120 * k + u * 120 * k, 7 * k, col, u * 6 + i);
      }
    }
  }
}
