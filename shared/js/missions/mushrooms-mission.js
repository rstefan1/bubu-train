/**
 * @file Travel mission "the mushrooms of the forest" (Podu Olt → Turnu
 * Roșu, through the woods to the mouth of the gorge).
 *
 * By the line, in the moss, grow mushrooms: brown-capped boletes (good to
 * eat) and fly agarics (red with white spots: poisonous). The child picks
 * the boletes with a touch, into Bubu's basket; a touch on a fly agaric is a
 * gentle mistake ("Nu! Muscărița e otrăvitoare!") and it stays where it
 * grows. The train waits for every bolete, not for the fly agarics, and no
 * mushroom glows (choosing is the point).
 *
 * Configuration (besides RoadsideMission's):
 *   count      how many mushrooms in all
 *   bad        the indexes of the fly agarics among them
 */

import { clamp } from '../core/math.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { fillTextIcons } from '../ui/icons.js';
import { RoadsideMission } from './roadside-mission.js';

/**
 * A mushroom standing on (x, y): a bolete (brown cap, thick pale stem) or a
 * fly agaric (red cap with white spots, white stem with a ring).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s   1 ≈ 50 units tall
 * @param {boolean} poisonous
 */
export function drawMushroom(c, x, y, s, poisonous) {
  // the moss it grows in
  c.fillStyle = '#6b8e3a';
  c.beginPath();
  c.ellipse(x, y, 26 * s, 6 * s, 0, 0, Math.PI * 2);
  c.fill();
  if (poisonous) {
    fillRoundRect(c, x - 5 * s, y - 34 * s, 10 * s, 34 * s, 4 * s, '#f5f5f0');
    fillRoundRect(c, x - 8 * s, y - 24 * s, 16 * s, 4 * s, 2 * s, '#e0e0d8');
    c.fillStyle = '#d32f2f';
    c.beginPath();
    c.ellipse(x, y - 34 * s, 22 * s, 14 * s, 0, Math.PI, Math.PI * 2);
    c.lineTo(x + 22 * s, y - 32 * s);
    c.lineTo(x - 22 * s, y - 32 * s);
    c.fill();
    c.fillStyle = '#ffffff';
    for (const [dx, dy] of [[-12, -38], [-2, -44], [9, -40], [15, -35], [-17, -34], [3, -37]]) fillCircle(c, x + dx * s, y + dy * s, 2.4 * s);
  } else {
    c.fillStyle = '#efe3c8';
    c.beginPath();
    c.moveTo(x - 7 * s, y - 28 * s);
    c.quadraticCurveTo(x - 11 * s, y - 4 * s, x - 6 * s, y);
    c.lineTo(x + 6 * s, y);
    c.quadraticCurveTo(x + 11 * s, y - 4 * s, x + 7 * s, y - 28 * s);
    c.closePath();
    c.fill();
    c.fillStyle = '#8d5a32';
    c.beginPath();
    c.ellipse(x, y - 30 * s, 21 * s, 13 * s, 0, Math.PI, Math.PI * 2);
    c.lineTo(x + 21 * s, y - 28 * s);
    c.lineTo(x - 21 * s, y - 28 * s);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.beginPath();
    c.ellipse(x - 7 * s, y - 36 * s, 7 * s, 3 * s, -0.3, 0, Math.PI * 2);
    c.fill();
  }
}

export class MushroomsMission extends RoadsideMission {
  get icon() {
    return '🍄';
  }

  /** The mushrooms grow in the woods, never on a bridge. */
  get onLand() {
    return true;
  }

  get glows() {
    return false;
  }

  /** @param {number} index */
  makeThing(index) {
    return { bad: this.config.bad.includes(index), refused: Infinity };
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  isTarget(th) {
    return !th.data.bad;
  }

  /** How big the mushrooms are drawn (bigger on phones). */
  get size() {
    return Math.max(2, this.ctx.stage.ui * 1.5);
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.yOf(th) - 25 * this.size };
  }

  /**
   * @param {import('./roadside-mission.js').Thing} th
   * @param {import('../core/input.js').PointerInfo} p
   */
  touch(th, p) {
    if (!th.data.bad) {
      this.markDone(th);
      return;
    }
    if (th.data.refused < 1.5) return;
    th.data.refused = 0;
    this.mistakes += 1;
    this.oops();
  }

  /** @param {number} dt */
  update(dt) {
    super.update(dt);
    for (const th of this.things) th.data.refused += dt;
  }

  /**
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   * @param {number} y
   */
  drawThing(c, th, x, y) {
    const s = this.size;
    if (th.state === 'done') {
      // picked: it flies up into the basket, getting smaller
      const u = clamp(th.t / 0.6, 0, 1);
      if (u < 1) drawMushroom(c, x, y - u * 160, s * (1 - u * 0.6), false);
      return;
    }
    const shake = th.data.refused < 0.4 ? Math.sin(th.data.refused * 50) * 4 : 0;
    drawMushroom(c, x + shake, y, s, th.data.bad);
    if (th.data.refused < 2) {
      const ui = this.ctx.stage.ui;
      c.save();
      c.globalAlpha = clamp((2 - th.data.refused) * 2, 0, 1);
      c.font = `800 ${Math.round(22 * ui)}px "Baloo 2", system-ui, sans-serif`;
      const text = 'Nu! Muscărița e otrăvitoare!';
      const w = c.measureText(text).width + 26 * ui;
      // under the mushroom, on the ground (above it would cover the train)
      fillRoundRect(c, x - w / 2, y + 12 * s, w, 38 * ui, 19 * ui, '#ffffff');
      c.textAlign = 'center';
      c.fillStyle = '#c62828';
      fillTextIcons(c, text, x, y + 12 * s + 26 * ui);
      c.restore();
    }
  }
}
