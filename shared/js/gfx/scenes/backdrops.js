/**
 * @file Real landmarks that stand behind a station, seen from the train
 * while it waits there: the head frame of the coal mine at Anina, the Red
 * Tower (Turnu Roșu) by the Olt and the Cozia monastery.
 *
 * Every landmark is drawn around `cx` (its middle) on the ground line
 * `groundY` (stage units), in two passes: the buildings in the tinted pass
 * (`lights` false), the lit windows and lamps in the night pass (`lights`
 * true). The drawings are simplified on purpose, in the flat style of the
 * game: they show what makes the place recognisable.
 *
 * The Deva fortress, which has torches lit by a mission, lives apart, in
 * deva-fortress.js.
 */

import { TAU } from '../../core/math.js';
import { fillCircle, fillRoundRect, glow } from '../shapes.js';

/**
 * @callback BackdropPainter
 * @param {CanvasRenderingContext2D} c
 * @param {number} cx       the middle of the landmark
 * @param {number} groundY  the ground it stands on
 * @param {boolean} lights  the night pass (windows, lamps) instead of the buildings
 * @returns {void}
 */

/** Windows lit at night (the night pass). */
const LIT = '#ffd98a';

/**
 * Anina: the head frame over the shaft of the old coal mine, a steel tower
 * with two big wheels on top, its slanting leg, the winding house in brick
 * and a tall brick chimney.
 * @type {BackdropPainter}
 */
function aninaMine(c, cx, groundY, lights) {
  const top = groundY - 330;
  const left = cx - 60;
  const right = cx + 60;
  if (lights) {
    // the red lamp on top of the tower, and the windows of the winding house
    glow(c, cx, top - 34, 30, 'rgba(255,70,50,0.75)', 'rgba(255,70,50,0)');
    c.fillStyle = '#ff6a50';
    fillCircle(c, cx, top - 34, 5);
    c.fillStyle = LIT;
    for (let i = 0; i < 3; i++) c.fillRect(cx + 150 + i * 46, groundY - 92, 22, 34);
    return;
  }
  // the chimney, far behind
  c.fillStyle = '#9a4c38';
  c.beginPath();
  c.moveTo(cx - 190, groundY);
  c.lineTo(cx - 178, groundY - 360);
  c.lineTo(cx - 154, groundY - 360);
  c.lineTo(cx - 142, groundY);
  c.closePath();
  c.fill();
  c.fillStyle = '#7d3c2c';
  c.fillRect(cx - 182, groundY - 372, 32, 14);
  c.fillRect(cx - 180, groundY - 300, 28, 6);

  // the head frame: two legs and a lattice of cross braces
  c.strokeStyle = '#4f5866';
  c.lineCap = 'round';
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(left, groundY);
  c.lineTo(cx - 26, top);
  c.moveTo(right, groundY);
  c.lineTo(cx + 26, top);
  c.stroke();
  c.lineWidth = 4;
  c.beginPath();
  const rungs = 7;
  for (let i = 0; i < rungs; i++) {
    const y0 = groundY - (i / rungs) * (groundY - top);
    const y1 = groundY - ((i + 1) / rungs) * (groundY - top);
    const w0 = 60 - (34 * i) / rungs;
    const w1 = 60 - (34 * (i + 1)) / rungs;
    c.moveTo(cx - w0, y0);
    c.lineTo(cx + w1, y1);
    c.moveTo(cx + w0, y0);
    c.lineTo(cx - w1, y1);
    c.moveTo(cx - w1, y1);
    c.lineTo(cx + w1, y1);
  }
  c.stroke();
  // the slanting leg, towards the winding house
  c.lineWidth = 8;
  c.beginPath();
  c.moveTo(cx + 18, top + 30);
  c.lineTo(cx + 150, groundY - 90);
  c.stroke();
  // the platform and the two wheels on top
  fillRoundRect(c, cx - 50, top - 6, 100, 12, 3, '#4f5866');
  for (const dx of [-24, 24]) {
    c.strokeStyle = '#3c4350';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(cx + dx, top - 30, 24, 0, TAU);
    c.stroke();
    c.lineWidth = 2.5;
    c.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4;
      c.moveTo(cx + dx + Math.cos(a) * 24, top - 30 + Math.sin(a) * 24);
      c.lineTo(cx + dx - Math.cos(a) * 24, top - 30 - Math.sin(a) * 24);
    }
    c.stroke();
  }
  // the ropes, from the wheels down the slanting leg
  c.strokeStyle = 'rgba(40,40,40,0.6)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(cx + 46, top - 30);
  c.lineTo(cx + 160, groundY - 96);
  c.stroke();

  // the winding house, in brick, with tall arched windows
  c.fillStyle = '#b5603f';
  c.fillRect(cx + 130, groundY - 120, 160, 120);
  c.fillStyle = '#8f4a33';
  c.beginPath();
  c.moveTo(cx + 120, groundY - 118);
  c.lineTo(cx + 210, groundY - 160);
  c.lineTo(cx + 300, groundY - 118);
  c.closePath();
  c.fill();
  c.fillStyle = '#5a3a2e';
  for (let i = 0; i < 3; i++) {
    const wx = cx + 150 + i * 46;
    c.fillRect(wx, groundY - 92, 22, 34);
    c.beginPath();
    c.arc(wx + 11, groundY - 92, 11, Math.PI, 0);
    c.fill();
  }
}

/**
 * Turnu Roșu: the ruin of the old Red Tower, which guarded the pass of the
 * Olt, on a low mound, with a piece of the old wall beside it.
 * @type {BackdropPainter}
 */
function redTower(c, cx, groundY, lights) {
  if (lights) return;
  const base = groundY - 40;
  // the mound
  c.fillStyle = '#9fa05a';
  c.beginPath();
  c.moveTo(cx - 260, groundY + 4);
  c.quadraticCurveTo(cx - 140, base - 6, cx, base - 10);
  c.quadraticCurveTo(cx + 140, base - 6, cx + 260, groundY + 4);
  c.closePath();
  c.fill();
  // the piece of wall, broken off at the top
  c.fillStyle = '#a9604a';
  c.beginPath();
  c.moveTo(cx - 200, base + 14);
  c.lineTo(cx - 200, base - 60);
  c.lineTo(cx - 170, base - 74);
  c.lineTo(cx - 140, base - 56);
  c.lineTo(cx - 110, base - 66);
  c.lineTo(cx - 70, base - 40);
  c.lineTo(cx - 70, base + 14);
  c.closePath();
  c.fill();
  // the tower: square, of reddish stone, its top fallen in
  const w = 110;
  const h = 240;
  c.fillStyle = '#b3654d';
  c.beginPath();
  c.moveTo(cx - w / 2, base + 10);
  c.lineTo(cx - w / 2, base - h + 30);
  c.lineTo(cx - 30, base - h);
  c.lineTo(cx - 8, base - h + 22);
  c.lineTo(cx + 18, base - h + 8);
  c.lineTo(cx + w / 2, base - h + 44);
  c.lineTo(cx + w / 2, base + 10);
  c.closePath();
  c.fill();
  // its shaded side
  c.fillStyle = 'rgba(60,20,10,0.18)';
  c.fillRect(cx + 18, base - h + 30, w / 2 - 18, h - 20);
  // rows of stones and the dark loopholes
  c.fillStyle = 'rgba(80,30,20,0.25)';
  for (let y = base - h + 60; y < base; y += 26) c.fillRect(cx - w / 2, y, w, 3);
  c.fillStyle = '#4a2a22';
  for (const [dx, dy] of [[-22, -170], [14, -120], [-22, -70]]) {
    c.fillRect(cx + dx, base + dy, 10, 26);
  }
}

/**
 * Cozia: the church of the monastery, built in bands of red brick and
 * white stone, with its tall tower over the middle and a smaller one over
 * the entrance, inside the white walls of the courtyard, with the gate.
 * @type {BackdropPainter}
 */
function coziaMonastery(c, cx, groundY, lights) {
  const wallTop = groundY - 70;
  if (lights) {
    c.fillStyle = LIT;
    for (const dx of [-40, 30]) c.fillRect(cx + dx, groundY - 170, 10, 22);
    return;
  }
  // the walls of the courtyard, with the gate tower on the left
  c.fillStyle = '#efe8dc';
  c.fillRect(cx - 300, wallTop, 600, 70);
  c.fillStyle = '#6b5e55';
  c.fillRect(cx - 306, wallTop - 10, 612, 12);
  c.fillStyle = '#efe8dc';
  c.fillRect(cx - 270, wallTop - 80, 70, 150);
  c.fillStyle = '#5f544c';
  c.beginPath();
  c.moveTo(cx - 280, wallTop - 78);
  c.lineTo(cx - 235, wallTop - 120);
  c.lineTo(cx - 190, wallTop - 78);
  c.closePath();
  c.fill();
  c.fillStyle = '#4a3a30';
  c.beginPath();
  c.moveTo(cx - 250, groundY);
  c.lineTo(cx - 250, groundY - 40);
  c.arc(cx - 235, groundY - 40, 15, Math.PI, 0);
  c.lineTo(cx - 220, groundY);
  c.closePath();
  c.fill();

  // the church: the body, in bands of brick and stone
  const left = cx - 120;
  const right = cx + 140;
  const top = groundY - 200;
  for (let y = top, i = 0; y < groundY - 10; y += 14, i++) {
    c.fillStyle = i % 2 ? '#b65a3e' : '#efe4d0';
    c.fillRect(left, y, right - left, Math.min(14, groundY - 10 - y));
  }
  // the blind arches along its side
  c.fillStyle = 'rgba(90,40,25,0.35)';
  for (let x = left + 14; x < right - 30; x += 40) {
    c.beginPath();
    c.moveTo(x, groundY - 30);
    c.lineTo(x, top + 50);
    c.arc(x + 14, top + 50, 14, Math.PI, 0);
    c.lineTo(x + 28, groundY - 30);
    c.closePath();
    c.fill();
  }
  // the roof
  c.fillStyle = '#5a5552';
  c.beginPath();
  c.moveTo(left - 12, top + 4);
  c.lineTo(left + 20, top - 30);
  c.lineTo(right - 20, top - 30);
  c.lineTo(right + 12, top + 4);
  c.closePath();
  c.fill();
  // the two towers: a tall one over the middle, a smaller one over the entrance
  for (const [tx, w, h] of [[cx + 40, 54, 110], [cx - 70, 40, 70]]) {
    const tTop = top - 30 - h;
    for (let y = tTop + 20, i = 0; y < top - 30; y += 12, i++) {
      c.fillStyle = i % 2 ? '#b65a3e' : '#efe4d0';
      c.fillRect(tx - w / 2, y, w, Math.min(12, top - 30 - y));
    }
    c.fillStyle = '#4a3a30';
    c.fillRect(tx - 5, tTop + 34, 10, 22);
    // the pointed roof and its cross
    c.fillStyle = '#5a5552';
    c.beginPath();
    c.moveTo(tx - w / 2 - 6, tTop + 22);
    c.lineTo(tx, tTop - 26);
    c.lineTo(tx + w / 2 + 6, tTop + 22);
    c.closePath();
    c.fill();
    c.strokeStyle = '#d9a640';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(tx, tTop - 26);
    c.lineTo(tx, tTop - 50);
    c.moveTo(tx - 8, tTop - 42);
    c.lineTo(tx + 8, tTop - 42);
    c.stroke();
  }
}

/** @type {Readonly<Record<string, BackdropPainter>>} by the `kind` of a station's backdrop */
export const BACKDROPS = Object.freeze({
  'anina-mine': aninaMine,
  'red-tower': redTower,
  'cozia-monastery': coziaMonastery,
});
