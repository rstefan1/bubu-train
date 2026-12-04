/**
 * @file Travel mission "the resorts named after planets" (Costinești →
 * Mangalia, past Neptun, Jupiter, Venus and Saturn).
 *
 * The signs of the seaside resorts go by, high above the roofs of the
 * coaches (their posts go down behind the train), each with the name of a
 * planet and a short clue ("cea cu inele"). The child picks the planet from
 * the round buttons in the sky, drawn as they look: Neptune blue, Jupiter
 * big and striped, with its red spot, Venus pale yellow and cloudy, Saturn
 * with its rings. A wrong planet is a gentle mistake; the train waits.
 *
 * Configuration (besides RoadsideMission's):
 *   signs      [{planet: 'neptune' | 'jupiter' | 'venus' | 'saturn', name, clue}] in order
 */

import { TAU } from '../core/math.js';
import { fillCircle, fillRoundRect } from '../gfx/shapes.js';
import { TRACK_Y } from '../world/track.js';
import { fillTextIcons } from '../ui/icons.js';
import { RoadsideMission } from './roadside-mission.js';

/**
 * A planet as it looks, centred on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {string} planet
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function drawPlanet(c, planet, x, y, r) {
  const ring = r;
  c.save();
  if (planet === 'saturn') {
    // the far half of the rings, the planet, then the near half over it
    c.strokeStyle = '#c9b48a';
    c.lineWidth = ring * 0.16;
    c.beginPath();
    c.ellipse(x, y, ring, ring * 0.3, -0.35, Math.PI, TAU);
    c.stroke();
    r *= 0.62;
  }
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  if (planet === 'neptune') {
    c.fillStyle = '#3f6fd8';
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.fillStyle = '#5b8af0';
    c.fillRect(x - r, y - r * 0.35, 2 * r, r * 0.25);
    c.fillStyle = '#2a4fa8';
    fillCircle(c, x + r * 0.3, y + r * 0.35, r * 0.18);
  } else if (planet === 'jupiter') {
    const bands = ['#e8c9a0', '#c98e5a', '#f1dcc0', '#b97a48', '#ead2b0', '#c98e5a', '#e8c9a0'];
    bands.forEach((b, i) => {
      c.fillStyle = b;
      c.fillRect(x - r, y - r + (i * 2 * r) / bands.length, 2 * r, (2 * r) / bands.length + 1);
    });
    c.fillStyle = '#c0503a';
    c.beginPath();
    c.ellipse(x + r * 0.3, y + r * 0.3, r * 0.22, r * 0.13, 0, 0, TAU);
    c.fill();
  } else if (planet === 'venus') {
    c.fillStyle = '#f3dc9a';
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.fillStyle = 'rgba(255,255,240,0.7)';
    fillCircle(c, x - r * 0.3, y - r * 0.2, r * 0.45);
    fillCircle(c, x + r * 0.35, y + r * 0.3, r * 0.4);
  } else {
    c.fillStyle = '#e3c88f';
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.fillStyle = '#cfae6c';
    c.fillRect(x - r, y - r * 0.2, 2 * r, r * 0.3);
  }
  // the shadow on the side away from the sun
  c.fillStyle = 'rgba(0,0,30,0.22)';
  fillCircle(c, x + r * 0.55, y + r * 0.35, r);
  c.restore();
  if (planet === 'saturn') {
    c.strokeStyle = '#c9b48a';
    c.lineWidth = ring * 0.16;
    c.beginPath();
    c.ellipse(x, y, ring, ring * 0.3, -0.35, 0, Math.PI);
    c.stroke();
  }
}

export class PlanetsMission extends RoadsideMission {
  get icon() {
    return '⭐';
  }

  /** @param {number} index */
  makeThing(index) {
    return this.config.signs[index % this.config.signs.length];
  }

  get choices() {
    return ['neptune', 'jupiter', 'venus', 'saturn'].map(id => ({
      id,
      draw: (/** @type {CanvasRenderingContext2D} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => drawPlanet(c, id, x, y, r * (id === 'jupiter' ? 1.05 : id === 'saturn' ? 1.15 : 0.85)),
    }));
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  answerOf(th) {
    return th.data.planet;
  }

  /** The middle of the sign's board, high above the coaches (under the buttons on a low screen). */
  boardY() {
    const b = this.buttons[0];
    const under = b ? b.y + b.r + 70 * this.k : -Infinity;
    return Math.max(TRACK_Y - 350 - this.ctx.world.cameraY, under);
  }

  /** How big the signs are drawn (bigger on phones). */
  get k() {
    return Math.max(1.2, this.ctx.stage.ui);
  }

  /** @param {import('./roadside-mission.js').Thing} th */
  centerOf(th) {
    return { x: this.xOf(th), y: this.boardY() };
  }

  /**
   * The sign of a resort: a blue board with the name and the clue, on two
   * posts that go down behind the train; the planet appears on it once found.
   * @param {CanvasRenderingContext2D} c
   * @param {import('./roadside-mission.js').Thing} th
   * @param {number} x
   */
  drawThing(c, th, x) {
    const k = this.k;
    const y = this.boardY();
    const w = 230 * k;
    const h = 92 * k;
    const roof = TRACK_Y - 250 - this.ctx.world.cameraY;
    c.fillStyle = '#90a4ae';
    for (const dx of [-w * 0.32, w * 0.32]) c.fillRect(x + dx - 4 * k, y, 8 * k, Math.max(0, roof - y));
    fillRoundRect(c, x - w / 2 - 4 * k, y - h / 2 - 4 * k, w + 8 * k, h + 8 * k, 14 * k, '#ffffff');
    fillRoundRect(c, x - w / 2, y - h / 2, w, h, 11 * k, '#1e5fb4');
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = `900 ${Math.round(34 * k)}px "Baloo 2", system-ui, sans-serif`;
    const nameX = th.state === 'done' ? x + 24 * k : x;
    fillTextIcons(c, th.data.name, nameX, y - 2 * k);
    c.font = `700 ${Math.round(17 * k)}px "Baloo 2", system-ui, sans-serif`;
    c.fillStyle = '#ffe082';
    fillTextIcons(c, th.data.clue, nameX, y + 28 * k);
    if (th.state === 'done') drawPlanet(c, th.data.planet, x - w / 2 + 34 * k, y, 24 * k);
  }
}
