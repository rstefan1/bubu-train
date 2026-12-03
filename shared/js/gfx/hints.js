/**
 * @file The hint note: a yellow label whose tip points at what the child
 * should touch, and says what to do with it ("Verifică farurile", "Pune
 * nisip!"). Missions use it so that no child is left guessing.
 */

import { clamp } from '../core/math.js';
import { fillRoundRect } from './shapes.js';
import { zoomed } from './ui-style.js';
import { fillTextIcons, measureTextIcons } from '../ui/icons.js';

/** Height of the label (before it is enlarged), and the room between it and its tip. */
const NOTE_H = 44;
const NOTE_TIP = 14;

/**
 * How high a note above a point reaches, in the units drawn now: a mission
 * checks with it whether the note fits under the HUD.
 * @param {import('../core/stage.js').Stage} stage
 * @param {number} [size=1]
 */
export const touchNoteHeight = (stage, size = 1) => (NOTE_H + NOTE_TIP) * stage.zoomedUi * size;

/**
 * Draws the note with its tip on a point (the label is kept on screen, and
 * bigger on phones). It is drawn through the camera's zoom, like the
 * missions, but keeps its size on screen when the camera moves in.
 * @param {CanvasRenderingContext2D} c
 * @param {import('../core/stage.js').Stage} stage
 * @param {number} x
 * @param {number} y      the tip of the note
 * @param {string} text   what to do there
 * @param {boolean} [below=false]  the label hangs under the point, its tip upwards
 *        (when the room above is taken, e.g. by a card at the top of the screen)
 * @param {{fill?: string, size?: number, side?: boolean, leftX?: number}} [o]  fill: its colour (white for
 *        words said by someone, not something to touch); size: how much bigger than a usual note;
 *        side: the label stands to the right of the point, its tip to the left (when there is
 *        no room above or below, e.g. under the HUD on a low screen); if it does not fit there,
 *        it stands on the left of `leftX` (the same thing's left edge), its tip to the right,
 *        and if it fits on neither side it is made smaller: it is always all on screen
 */
export function drawTouchNote(c, stage, x, y, text, below = false, o = {}) {
  const fill = o.fill ?? '#ffcf3f';
  c.font = '800 21px "Baloo 2", system-ui, sans-serif';
  const w = Math.max(150, measureTextIcons(c, text) + 30);
  const h = NOTE_H;
  // the edges of the canvas in the units drawn now (through the camera's zoom, if any)
  const m = c.getTransform();
  const left = Math.max(stage.viewLeft, (0 - m.e) / m.a);
  const right = Math.min(stage.viewRight, (c.canvas.width - m.e) / m.a);
  // as big as on the usual UI, but never wider than the screen
  const k = Math.min(stage.zoomedUi * (o.size ?? 1), (right - left - 20) / w);
  if (o.side) {
    // the room on each side, for the label and its tip
    const roomRight = right - 10 - x;
    const lx = o.leftX ?? x;
    const roomLeft = lx - left - 10;
    const need = (w + 14) * k;
    const onLeft = need > roomRight && roomLeft > roomRight;
    const tx = onLeft ? lx : x;
    const ks = Math.min(k, (onLeft ? roomLeft : roomRight) / (w + 14));
    zoomed(c, ks, tx, y, () => {
      c.font = '800 21px "Baloo 2", system-ui, sans-serif';
      const bx = onLeft ? tx - 14 - w : tx + 14;
      const by = y - h / 2;
      const edge = onLeft ? bx + w - 1 : bx + 1;
      fillRoundRect(c, bx, by, w, h, 14, fill);
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(edge, y - 10);
      c.lineTo(edge, y + 10);
      c.lineTo(tx, y);
      c.closePath();
      c.fill();
      c.fillStyle = '#1b2440';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      fillTextIcons(c, text, bx + w / 2, by + h / 2 + 1);
    });
    return;
  }
  // the label is kept on screen once enlarged (it is enlarged around the tip)
  const shown = clamp(x - (w * k) / 2, left + 10, right - 10 - w * k);
  const bx = x + (shown - x) / k;
  zoomed(c, k, x, y, () => {
    c.font = '800 21px "Baloo 2", system-ui, sans-serif';
    const by = below ? y + NOTE_TIP : y - NOTE_TIP - h;
    const base = below ? by + 1 : by + h - 1;
    fillRoundRect(c, bx, by, w, h, 14, fill);
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(x - 10, base);
    c.lineTo(x + 10, base);
    c.lineTo(x, y);
    c.closePath();
    c.fill();
    c.fillStyle = '#1b2440';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    fillTextIcons(c, text, bx + w / 2, by + h / 2 + 1);
  });
}
