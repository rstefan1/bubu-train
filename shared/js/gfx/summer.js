/**
 * @file The things of the summer journey to the sea, drawn in the style of
 * the game: the sea and the beach, a lifebuoy, a frisbee, a beach ball, a
 * swimmer, a child in a swimsuit, a seagull, a watermelon, a fish, a kite,
 * a lighthouse, a dolphin and the birds of the Danube.
 *
 * Every drawing stands on (x, y) as its comment says, scaled by `s`, and
 * leaves only `fillStyle`, `strokeStyle` and `lineWidth` changed.
 */

import { TAU } from '../core/math.js';
import { fillCircle, fillRoundRect } from './shapes.js';

/**
 * The beach seen from the side: the sky, the sea to the horizon, the waves
 * and the sand in front. `sea` is the y of the horizon, `shore` where the
 * sand begins.
 * @param {CanvasRenderingContext2D} c
 * @param {{left: number, right: number, top: number, bottom: number}} v  the visible part
 * @param {number} sea
 * @param {number} shore
 * @param {number} t      seconds (the waves move)
 * @param {{sunset?: number}} [o]  sunset: 0..1, how far the evening has come
 */
export function drawBeach(c, v, sea, shore, t, o = {}) {
  const k = o.sunset ?? 0;
  const g = c.createLinearGradient(0, v.top, 0, sea);
  g.addColorStop(0, k ? `rgb(${Math.round(110 + 120 * k)},${Math.round(180 - 60 * k)},${Math.round(232 - 110 * k)})` : '#6ec3f0');
  g.addColorStop(1, k ? `rgb(255,${Math.round(220 - 50 * k)},${Math.round(200 - 90 * k)})` : '#d7f0fb');
  c.fillStyle = g;
  c.fillRect(v.left, v.top, v.right - v.left, sea - v.top);
  const w = c.createLinearGradient(0, sea, 0, shore);
  w.addColorStop(0, k ? '#3d6f9e' : '#1f7fc4');
  w.addColorStop(1, k ? '#5d9ec2' : '#3fb3d9');
  c.fillStyle = w;
  c.fillRect(v.left, sea, v.right - v.left, shore - sea);
  drawBeachWaves(c, v, sea, shore, t);
  c.fillStyle = '#f3dca6';
  c.fillRect(v.left, shore + 4, v.right - v.left, v.bottom - shore);
  c.fillStyle = 'rgba(200,160,100,0.25)';
  for (let i = 0; i < 40; i++) fillCircle(c, v.left + ((i * 0.618034) % 1) * (v.right - v.left), shore + 20 + ((i * 0.7548) % 1) * (v.bottom - shore - 20), 2.5);
  drawBeachFoam(c, v, shore, t);
}

/**
 * The moving part of a beach (over a painted backdrop): light lines of
 * waves drifting slowly on the sea.
 * @param {CanvasRenderingContext2D} c
 * @param {{left: number, right: number}} v
 * @param {number} sea
 * @param {number} shore
 * @param {number} t
 */
export function drawBeachWaves(c, v, sea, shore, t) {
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const y = sea + (shore - sea) * (0.15 + i * 0.15);
    const shift = ((t * 20 * (1 + i * 0.3)) % 120);
    c.beginPath();
    for (let x = v.left - 120 + shift; x < v.right; x += 120) {
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 15, y - 5, x + 30, y);
    }
    c.stroke();
  }
}

/**
 * The foam at the edge of the sea, coming and going.
 * @param {CanvasRenderingContext2D} c
 * @param {{left: number, right: number}} v
 * @param {number} shore
 * @param {number} t
 */
export function drawBeachFoam(c, v, shore, t) {
  c.fillStyle = 'rgba(255,255,255,0.8)';
  c.beginPath();
  c.moveTo(v.left, shore);
  for (let x = v.left; x <= v.right + 40; x += 40) c.lineTo(x, shore - 6 - Math.sin(x / 40 + t * 2) * 4);
  c.lineTo(v.right + 40, shore + 8);
  c.lineTo(v.left, shore + 8);
  c.closePath();
  c.fill();
}

/**
 * A red and white lifebuoy, centred on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} [spin=0]
 */
export function drawLifebuoy(c, x, y, r, spin = 0) {
  c.lineWidth = r * 0.45;
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = i % 2 ? '#ffffff' : '#e53935';
    c.beginPath();
    c.arc(x, y, r * 0.75, spin + (i * TAU) / 4, spin + ((i + 1) * TAU) / 4);
    c.stroke();
  }
}

/**
 * A frisbee seen a little from the side.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function drawFrisbee(c, x, y, r) {
  c.fillStyle = '#00897b';
  c.beginPath();
  c.ellipse(x, y + r * 0.08, r, r * 0.34, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#26c6da';
  c.beginPath();
  c.ellipse(x, y, r, r * 0.3, 0, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.7)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(x, y, r * 0.6, r * 0.17, 0, 0, TAU);
  c.stroke();
}

/**
 * A beach ball with coloured segments.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} [spin=0]
 */
export function drawBeachBall(c, x, y, r, spin = 0) {
  const colors = ['#e53935', '#ffffff', '#1e88e5', '#ffffff', '#fdd835', '#ffffff'];
  for (let i = 0; i < 6; i++) {
    c.fillStyle = colors[i];
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, spin + (i * TAU) / 6, spin + ((i + 1) * TAU) / 6);
    c.closePath();
    c.fill();
  }
  c.fillStyle = '#ffffff';
  fillCircle(c, x, y, r * 0.18);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  fillCircle(c, x - r * 0.35, y - r * 0.35, r * 0.25);
}

/**
 * A swimmer in the water, waving with one arm (head and shoulders above the water).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y   the level of the water
 * @param {number} s   the size of the head
 * @param {number} t
 * @param {{cap?: string, saved?: boolean}} [o]  saved: holding the lifebuoy, smiling
 */
export function drawSwimmer(c, x, y, s, t, o = {}) {
  const bob = Math.sin(t * 2.5) * s * 0.1;
  c.save();
  c.translate(x, y + bob);
  // the waving arm
  if (!o.saved) {
    const wave = Math.sin(t * 7) * 0.4;
    c.strokeStyle = '#f1c7a3';
    c.lineWidth = s * 0.3;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(s * 0.5, -s * 0.2);
    c.lineTo(s * 0.9 + wave * s * 0.4, -s * 1.5);
    c.stroke();
  }
  c.fillStyle = '#f1c7a3';
  c.beginPath();
  c.ellipse(0, s * 0.1, s * 0.75, s * 0.4, 0, Math.PI, TAU);
  c.fill();
  fillCircle(c, 0, -s * 0.55, s * 0.5);
  c.fillStyle = o.cap ?? '#fdd835';
  c.beginPath();
  c.arc(0, -s * 0.6, s * 0.52, Math.PI, TAU);
  c.fill();
  c.fillStyle = '#2b1d14';
  fillCircle(c, -s * 0.17, -s * 0.5, s * 0.07);
  fillCircle(c, s * 0.17, -s * 0.5, s * 0.07);
  c.strokeStyle = '#8d4a24';
  c.lineWidth = s * 0.06;
  c.beginPath();
  if (o.saved) c.arc(0, -s * 0.38, s * 0.18, 0.2, Math.PI - 0.2);
  else c.arc(0, -s * 0.22, s * 0.12, Math.PI + 0.3, TAU - 0.3);
  c.stroke();
  // the water in front
  c.fillStyle = 'rgba(63,179,217,0.85)';
  c.beginPath();
  c.ellipse(0, s * 0.15, s * 1.1, s * 0.25, 0, 0, TAU);
  c.fill();
  c.restore();
}

/**
 * A child on the beach in a swimsuit, standing with its feet on (x, y),
 * arms up (to catch) when `catching`.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s   the size of the head (the child is about 3.2 s tall)
 * @param {string} suit
 * @param {string} hair
 * @param {number} t
 * @param {boolean} [catching]
 */
export function drawBeachKid(c, x, y, s, suit, hair, t, catching = false) {
  const skin = '#f1c7a3';
  c.save();
  c.translate(x, y);
  c.strokeStyle = skin;
  c.lineCap = 'round';
  c.lineWidth = s * 0.28;
  c.beginPath();
  c.moveTo(-s * 0.2, -s * 1.1);
  c.lineTo(-s * 0.25, 0);
  c.moveTo(s * 0.2, -s * 1.1);
  c.lineTo(s * 0.25, 0);
  // the arms: up to catch, else waving a little
  const up = catching ? 1 : 0.3 + Math.sin(t * 4) * 0.15;
  c.moveTo(-s * 0.4, -s * 2.0);
  c.lineTo(-s * (0.6 + 0.1 * up), -s * (1.4 + 1.2 * up));
  c.moveTo(s * 0.4, -s * 2.0);
  c.lineTo(s * (0.6 + 0.1 * up), -s * (1.4 + 1.2 * up));
  c.stroke();
  c.fillStyle = skin;
  fillRoundRect(c, -s * 0.45, -s * 2.2, s * 0.9, s * 1.2, s * 0.3, skin);
  fillRoundRect(c, -s * 0.47, -s * 1.5, s * 0.94, s * 0.55, s * 0.15, suit);
  // (fillRoundRect left the suit's colour as the fill: the head is skin again)
  c.fillStyle = skin;
  fillCircle(c, 0, -s * 2.65, s * 0.48);
  c.fillStyle = hair;
  c.beginPath();
  c.arc(0, -s * 2.72, s * 0.5, Math.PI * 1.05, Math.PI * 1.95);
  c.fill();
  c.fillStyle = '#2b1d14';
  fillCircle(c, -s * 0.16, -s * 2.65, s * 0.06);
  fillCircle(c, s * 0.16, -s * 2.65, s * 0.06);
  c.restore();
}

/**
 * A seagull in flight, centred on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s   1 ≈ 60 units across
 * @param {number} flap 0..1
 * @param {boolean} [outline]  with a grey edge (against a pale sky)
 */
export function drawSeagull(c, x, y, s, flap, outline = false) {
  const lift = (flap - 0.5) * 16 * s;
  if (outline) {
    // a grey edge, so it shows against a pale sky
    c.strokeStyle = '#607d8b';
    c.lineWidth = 8 * s;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - 30 * s, y - lift);
    c.quadraticCurveTo(x - 12 * s, y - 10 * s - lift, x, y);
    c.quadraticCurveTo(x + 12 * s, y - 10 * s - lift, x + 30 * s, y - lift);
    c.stroke();
  }
  c.strokeStyle = '#ffffff';
  c.lineWidth = 5 * s;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - 30 * s, y - lift);
  c.quadraticCurveTo(x - 12 * s, y - 10 * s - lift, x, y);
  c.quadraticCurveTo(x + 12 * s, y - 10 * s - lift, x + 30 * s, y - lift);
  c.stroke();
  c.strokeStyle = '#90a4ae';
  c.lineWidth = 2 * s;
  c.beginPath();
  c.moveTo(x - 30 * s, y - lift);
  c.lineTo(x - 22 * s, y - 4 * s - lift);
  c.moveTo(x + 30 * s, y - lift);
  c.lineTo(x + 22 * s, y - 4 * s - lift);
  c.stroke();
}

/**
 * A herring gull flying, seen from the side, close by: white head and body,
 * pale grey wings with black tips and white spots, a yellow beak with its
 * red spot, a black eye. It faces left (mirror it to face right).
 * About 70 units from beak to tail at s = 1.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s
 * @param {number} flap   0..1, how far the wings are up
 */
export function drawGull(c, x, y, s, flap) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const up = (flap - 0.5) * 2;   // −1 (down) … 1 (up)
  // the far wing, behind the body (darker)
  drawGullWing(c, up, '#90a4ae', 0.85);
  // the tail
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(14, -5);
  c.lineTo(34, -6);
  c.lineTo(34, 2);
  c.lineTo(14, 5);
  c.closePath();
  c.fill();
  c.fillStyle = '#263238';
  c.fillRect(31, -6, 3, 8);
  // the body and the head
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.ellipse(0, 0, 21, 8.5, -0.05, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(-20, -5, 7.5, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(96,125,139,0.55)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.ellipse(0, 0, 21, 8.5, -0.05, 0.2, Math.PI - 0.2);
  c.stroke();
  // the beak, its red spot, the eye
  c.fillStyle = '#fbc02d';
  c.beginPath();
  c.moveTo(-26, -7);
  c.lineTo(-37, -4);
  c.lineTo(-26, -2);
  c.closePath();
  c.fill();
  c.fillStyle = '#e53935';
  c.beginPath();
  c.arc(-32, -3.6, 1.4, 0, TAU);
  c.fill();
  c.fillStyle = '#212121';
  c.beginPath();
  c.arc(-22, -7, 1.6, 0, TAU);
  c.fill();
  // the near wing, over the body
  drawGullWing(c, up, '#b0bec5', 1);
  c.restore();
}

/**
 * One wing of a gull (see drawGull), from the shoulder up or down to the tip.
 * @param {CanvasRenderingContext2D} c
 * @param {number} up      −1 … 1
 * @param {string} color
 * @param {number} reach   how long it looks (the far wing is foreshortened)
 */
function drawGullWing(c, up, color, reach) {
  const tipX = 18 * reach;
  const tipY = -34 * up * reach;
  const midY = -16 * up * reach;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-10, -3);
  c.quadraticCurveTo(-6, midY - 2, tipX - 6, tipY);
  c.lineTo(tipX + 6, tipY + 3 * Math.sign(up || 1));
  c.quadraticCurveTo(12, midY + 4, 10, -2);
  c.closePath();
  c.fill();
  // the black tip with a white spot
  c.fillStyle = '#263238';
  c.beginPath();
  c.moveTo(tipX - 6, tipY);
  c.lineTo(tipX + 6, tipY + 3 * Math.sign(up || 1));
  c.lineTo(tipX + 4, tipY + 12 * up * reach * 0.5 + 2);
  c.lineTo(tipX - 4, tipY + 10 * up * reach * 0.5 + 1);
  c.closePath();
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(tipX, tipY + 3 * up * reach + 1, 1.6, 0, TAU);
  c.fill();
}

/**
 * A watermelon lying on the ground, its bottom on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r   half its length
 * @param {number} [shade=0]  0..1, darker stripes for some
 */
export function drawWatermelon(c, x, y, r, shade = 0) {
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.beginPath();
  c.ellipse(x, y, r * 0.9, r * 0.15, 0, 0, TAU);
  c.fill();
  c.fillStyle = shade > 0.5 ? '#2e7d32' : '#43a047';
  c.beginPath();
  c.ellipse(x, y - r * 0.7, r, r * 0.7, 0, 0, TAU);
  c.fill();
  // the dark wavy stripes, from end to end
  c.strokeStyle = '#1b5e20';
  c.lineWidth = r * 0.1;
  c.lineCap = 'round';
  for (const k of [-0.42, 0, 0.42]) {
    c.beginPath();
    for (let i = 0; i <= 10; i++) {
      const u = -0.92 + (i / 10) * 1.84;
      const px = x + u * r;
      const py = y - r * 0.7 + k * r * Math.sqrt(Math.max(0, 1 - u * u)) * 1.4 + Math.sin(i * 1.7) * r * 0.03;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,0.18)';
  c.beginPath();
  c.ellipse(x - r * 0.4, y - r * 1.05, r * 0.3, r * 0.12, -0.2, 0, TAU);
  c.fill();
}

/**
 * Half a watermelon, cut, red inside, its bottom on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {boolean} ripe  red (ripe) or pale pink (not yet)
 */
export function drawWatermelonCut(c, x, y, r, ripe) {
  c.fillStyle = '#2e7d32';
  c.beginPath();
  c.ellipse(x, y - r * 0.65, r, r * 0.65, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#e8f5e9';
  c.beginPath();
  c.ellipse(x, y - r * 0.68, r * 0.9, r * 0.58, 0, 0, TAU);
  c.fill();
  c.fillStyle = ripe ? '#e53935' : '#f8bbd0';
  c.beginPath();
  c.ellipse(x, y - r * 0.68, r * 0.8, r * 0.5, 0, 0, TAU);
  c.fill();
  c.fillStyle = ripe ? '#212121' : '#fafafa';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * r * 0.45, y - r * 0.68 + Math.sin(a) * r * 0.28, r * 0.04, r * 0.07, a, 0, TAU);
    c.fill();
  }
}

/**
 * A fish, centred on (x, y), looking left (right with `flip`).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s   1 ≈ 60 units long
 * @param {string} color
 * @param {number} t
 * @param {boolean} [flip]
 */
export function drawFish(c, x, y, s, color, t, flip = false) {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -s : s, s);
  const tail = Math.sin(t * 10) * 4;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(18, 0);
  c.lineTo(32, -10 + tail);
  c.lineTo(32, 10 + tail);
  c.closePath();
  c.fill();
  c.beginPath();
  c.ellipse(0, 0, 22, 11, 0, 0, TAU);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath();
  c.ellipse(-2, -4, 14, 3, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#fff';
  fillCircle(c, -13, -3, 3.5);
  c.fillStyle = '#111';
  fillCircle(c, -14, -3, 2);
  c.restore();
}

/**
 * A diamond kite with its tail, centred on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s   1 ≈ 80 units tall
 * @param {number} t
 * @param {number} [tilt=0]
 */
export function drawKite(c, x, y, s, t, tilt = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(s, s);
  // the tail with its bows
  c.strokeStyle = '#5d4037';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 40);
  for (let i = 1; i <= 4; i++) c.lineTo(Math.sin(t * 4 + i) * 10, 40 + i * 20);
  c.stroke();
  for (let i = 1; i <= 4; i++) {
    c.fillStyle = i % 2 ? '#fdd835' : '#1e88e5';
    const bx = Math.sin(t * 4 + i) * 10;
    const by = 40 + i * 20;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - 7, by - 5);
    c.lineTo(bx - 7, by + 5);
    c.closePath();
    c.moveTo(bx, by);
    c.lineTo(bx + 7, by - 5);
    c.lineTo(bx + 7, by + 5);
    c.closePath();
    c.fill();
  }
  const parts = [['#e53935', 0, -40, 28, 0], ['#fdd835', 0, -40, -28, 0], ['#1e88e5', 0, 40, 28, 0], ['#43a047', 0, 40, -28, 0]];
  for (const [color, x0, y0, x1, y1] of parts) {
    c.fillStyle = /** @type {string} */ (color);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(/** @type {number} */ (x0), /** @type {number} */ (y0));
    c.lineTo(/** @type {number} */ (x1), /** @type {number} */ (y1));
    c.closePath();
    c.fill();
  }
  c.restore();
}

/**
 * A lighthouse standing on (x, y), white with red bands, its lamp lit or not.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} h   its height
 * @param {number} light  0..1, how bright the lamp is
 */
export function drawLighthouse(c, x, y, h, light) {
  const w0 = h * 0.18;
  const w1 = h * 0.12;
  c.fillStyle = '#fafafa';
  c.beginPath();
  c.moveTo(x - w0, y);
  c.lineTo(x - w1, y - h * 0.78);
  c.lineTo(x + w1, y - h * 0.78);
  c.lineTo(x + w0, y);
  c.closePath();
  c.fill();
  c.fillStyle = '#e53935';
  for (const [a, b] of [[0.18, 0.3], [0.48, 0.6]]) {
    const wa = w0 + (w1 - w0) * a;
    const wb = w0 + (w1 - w0) * b;
    c.beginPath();
    c.moveTo(x - wa, y - h * a);
    c.lineTo(x - wb, y - h * b);
    c.lineTo(x + wb, y - h * b);
    c.lineTo(x + wa, y - h * a);
    c.closePath();
    c.fill();
  }
  // the gallery and the lamp room
  c.fillStyle = '#37474f';
  c.fillRect(x - w1 * 1.4, y - h * 0.8, w1 * 2.8, h * 0.03);
  c.fillStyle = light > 0.05 ? `rgba(255,236,120,${0.5 + light * 0.5})` : '#b0bec5';
  c.fillRect(x - w1 * 0.8, y - h * 0.92, w1 * 1.6, h * 0.12);
  c.fillStyle = '#e53935';
  c.beginPath();
  c.moveTo(x - w1 * 1.1, y - h * 0.92);
  c.lineTo(x, y - h * 1.0);
  c.lineTo(x + w1 * 1.1, y - h * 0.92);
  c.closePath();
  c.fill();
}

/**
 * A dolphin leaping, centred on (x, y), its nose up along `angle` (0 =
 * pointing right, positive turns it down, as on the way back into the water).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s      1 ≈ 90 units long
 * @param {number} angle
 */
export function drawDolphin(c, x, y, s, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  // the body: a long curved drop, grey above, pale below
  c.fillStyle = '#5f7d95';
  c.beginPath();
  c.moveTo(45 * s, 0);
  c.quadraticCurveTo(20 * s, -18 * s, -25 * s, -10 * s);
  c.quadraticCurveTo(-40 * s, -6 * s, -45 * s, 0);
  c.quadraticCurveTo(-20 * s, 10 * s, 45 * s, 3 * s);
  c.closePath();
  c.fill();
  c.fillStyle = '#d8e3ea';
  c.beginPath();
  c.moveTo(42 * s, 3 * s);
  c.quadraticCurveTo(0, 12 * s, -30 * s, 3 * s);
  c.quadraticCurveTo(0, 4 * s, 42 * s, 1 * s);
  c.fill();
  // the fin on its back, the tail, the snout and the eye
  c.fillStyle = '#4e6a80';
  c.beginPath();
  c.moveTo(4 * s, -14 * s);
  c.quadraticCurveTo(-6 * s, -30 * s, -12 * s, -28 * s);
  c.quadraticCurveTo(-8 * s, -18 * s, -12 * s, -12 * s);
  c.fill();
  c.beginPath();
  c.moveTo(-42 * s, 0);
  c.lineTo(-56 * s, -12 * s);
  c.lineTo(-52 * s, 0);
  c.lineTo(-56 * s, 12 * s);
  c.closePath();
  c.fill();
  c.fillStyle = '#5f7d95';
  fillRoundRect(c, 40 * s, -2 * s, 12 * s, 5 * s, 2.5 * s, '#5f7d95');
  c.fillStyle = '#1d2733';
  fillCircle(c, 30 * s, -5 * s, 2.2 * s);
  c.restore();
}

/**
 * @typedef {'heron' | 'stork' | 'pelican' | 'swan' | 'cormorant' | 'duck'} RiverBird
 */

/**
 * A bird of the Danube standing on the bank, its feet on (x, y), facing
 * left, in its real size against the others (and the train): at s = 1 a
 * metre is 95 units, so the grey heron and the white stork stand about
 * 95 tall, the pelican is the biggest (long and heavy), the swan floats
 * low, the cormorant dries its spread wings and the mallard is small.
 * @param {CanvasRenderingContext2D} c
 * @param {RiverBird} kind
 * @param {number} x
 * @param {number} y
 * @param {number} s
 * @param {number} t   seconds (it moves its head a little)
 */
export function drawRiverBird(c, kind, x, y, s, t) {
  const bob = Math.sin(t * 2) * 1.5 * s;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // its shadow on the ground (or the ring of water around a swimming bird)
  c.fillStyle = kind === 'swan' || kind === 'duck' ? 'rgba(63,143,196,0.75)' : 'rgba(0,0,0,0.14)';
  c.beginPath();
  c.ellipse(0, 0, kind === 'pelican' ? 46 : kind === 'swan' ? 50 : kind === 'duck' ? 26 : 26, 5, 0, 0, TAU);
  c.fill();
  if (kind === 'heron' || kind === 'stork') wader(c, kind, bob);
  else if (kind === 'pelican') pelican(c, bob);
  else if (kind === 'swan') swan(c, bob);
  else if (kind === 'cormorant') cormorant(c, bob, t);
  else duck(c, bob);
  c.restore();
}

/**
 * The tall birds on long legs: the grey heron (grey, a black stripe over the
 * eye, its neck folded in an S, a yellow dagger of a beak) and the white
 * stork (white with black wing feathers, red legs and a long red beak).
 * Drawn in units of a metre = 95, feet at (0, 0).
 * @param {CanvasRenderingContext2D} c
 * @param {'heron' | 'stork'} kind
 * @param {number} bob
 */
function wader(c, kind, bob) {
  const heron = kind === 'heron';
  // the legs, with their knees bent backwards
  c.strokeStyle = heron ? '#b9a26a' : '#e0503a';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-6, 0);
  c.lineTo(-3, -22);
  c.lineTo(-1, -44);
  c.moveTo(5, 0);
  c.lineTo(5, -22);
  c.lineTo(3, -44);
  c.stroke();
  c.beginPath();
  c.moveTo(-6, 0);
  c.lineTo(-13, 0);
  c.moveTo(5, 0);
  c.lineTo(-2, 0);
  c.stroke();
  // the body: a drop, its tail down to the right
  c.fillStyle = heron ? '#9aa6ae' : '#fafafa';
  c.beginPath();
  c.moveTo(-14, -62);
  c.quadraticCurveTo(-4, -72, 14, -62);
  c.quadraticCurveTo(26, -54, 30, -44);
  c.quadraticCurveTo(14, -42, 0, -46);
  c.quadraticCurveTo(-14, -50, -14, -62);
  c.closePath();
  c.fill();
  // the wing: darker grey on the heron, the black flight feathers of the stork
  c.fillStyle = heron ? '#77848d' : '#1f2328';
  c.beginPath();
  c.moveTo(-2, -64);
  c.quadraticCurveTo(14, -64, 31, -45);
  c.quadraticCurveTo(14, -48, 2, -52);
  c.closePath();
  c.fill();
  // the neck
  c.strokeStyle = heron ? '#d6dde1' : '#fafafa';
  c.lineWidth = heron ? 6 : 7;
  c.beginPath();
  c.moveTo(-10, -62);
  if (heron) c.bezierCurveTo(-2, -74, -18, -78, -10, -88 + bob);
  else c.quadraticCurveTo(-16, -76, -12, -88 + bob);
  c.stroke();
  // the head
  c.fillStyle = heron ? '#eef2f4' : '#fafafa';
  fillCircle(c, -11, -91 + bob, 5);
  if (heron) {
    // the black stripe over the eye, ending in a little crest
    c.strokeStyle = '#263238';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-13, -94 + bob);
    c.lineTo(-3, -95 + bob);
    c.lineTo(5, -92 + bob);
    c.stroke();
    // the speckles down the front of the neck
    c.fillStyle = '#5d6b73';
    for (let i = 0; i < 3; i++) fillCircle(c, -9 - i * 0.8, -82 + i * 6, 0.9);
  }
  // the beak
  c.fillStyle = heron ? '#f2b632' : '#e0503a';
  c.beginPath();
  c.moveTo(-14, -93 + bob);
  c.lineTo(heron ? -32 : -34, (heron ? -90 : -86) + bob);
  c.lineTo(-14, -89 + bob);
  c.closePath();
  c.fill();
  c.fillStyle = '#1d2733';
  fillCircle(c, -12, -92 + bob, 1.1);
}

/**
 * A white pelican: the biggest bird of the Danube Delta, heavy, on short
 * pink legs, its long bill with the yellow pouch below. Feet at (0, 0).
 * @param {CanvasRenderingContext2D} c
 * @param {number} bob
 */
function pelican(c, bob) {
  c.strokeStyle = '#f0a08a';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-6, 0);
  c.lineTo(-4, -18);
  c.moveTo(8, 0);
  c.lineTo(8, -18);
  c.stroke();
  // the body, long and round, a little pink
  c.fillStyle = '#fbf3ef';
  c.beginPath();
  c.ellipse(6, -36, 34, 21, -0.12, 0, TAU);
  c.fill();
  // the black tips of the wings, folded on the back
  c.fillStyle = '#2a2d31';
  c.beginPath();
  c.moveTo(14, -44);
  c.quadraticCurveTo(36, -44, 46, -30);
  c.quadraticCurveTo(30, -32, 16, -36);
  c.closePath();
  c.fill();
  c.fillStyle = '#e9ddd6';
  c.beginPath();
  c.ellipse(12, -42, 20, 8, -0.2, 0, TAU);
  c.fill();
  // the short thick neck and the head
  c.strokeStyle = '#fbf3ef';
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(-20, -44);
  c.quadraticCurveTo(-30, -58, -22, -70 + bob);
  c.stroke();
  fillCircle(c, -22, -72 + bob, 8);
  // the long bill, and the yellow pouch under it
  c.fillStyle = '#f6c343';
  c.beginPath();
  c.moveTo(-26, -66 + bob);
  c.quadraticCurveTo(-46, -50 + bob, -62, -58 + bob);
  c.lineTo(-28, -60 + bob);
  c.closePath();
  c.fill();
  c.fillStyle = '#e9b8a0';
  c.beginPath();
  c.moveTo(-26, -73 + bob);
  c.lineTo(-64, -62 + bob);
  c.lineTo(-62, -59 + bob);
  c.lineTo(-26, -68 + bob);
  c.closePath();
  c.fill();
  c.fillStyle = '#e8834a';
  fillCircle(c, -63, -60 + bob, 2.2);
  c.fillStyle = '#1d2733';
  fillCircle(c, -24, -74 + bob, 1.6);
}

/**
 * A mute swan floating at the water's edge: white, its neck in a soft S,
 * an orange beak with the black knob. Its waterline at (0, 0).
 * @param {CanvasRenderingContext2D} c
 * @param {number} bob
 */
function swan(c, bob) {
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(-26, -6);
  c.quadraticCurveTo(-30, -22, -10, -26);
  c.quadraticCurveTo(22, -34, 44, -22);
  c.quadraticCurveTo(36, -16, 40, -10);
  c.quadraticCurveTo(10, 2, -26, -6);
  c.closePath();
  c.fill();
  // the wing raised a little over the back
  c.fillStyle = '#eceff1';
  c.beginPath();
  c.moveTo(-6, -24);
  c.quadraticCurveTo(20, -38, 42, -22);
  c.quadraticCurveTo(18, -20, -6, -24);
  c.closePath();
  c.fill();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(-20, -18);
  c.bezierCurveTo(-34, -34, -14, -46, -22, -58 + bob);
  c.stroke();
  fillCircle(c, -24, -60 + bob, 5);
  c.fillStyle = '#ef7a1a';
  c.beginPath();
  c.moveTo(-27, -62 + bob);
  c.lineTo(-40, -56 + bob);
  c.lineTo(-27, -57 + bob);
  c.closePath();
  c.fill();
  c.fillStyle = '#263238';
  fillCircle(c, -28, -61 + bob, 2);
}

/**
 * A great cormorant on a post-like stump, drying its spread black wings in
 * the sun. Feet at (0, 0).
 * @param {CanvasRenderingContext2D} c
 * @param {number} bob
 * @param {number} t
 */
function cormorant(c, bob, t) {
  // the stump it stands on
  c.fillStyle = '#7a5a3e';
  fillRoundRect(c, -9, -16, 18, 16, 3, '#7a5a3e');
  const flap = Math.sin(t * 3) * 3;
  // the spread wings, dark with a bronze sheen
  c.fillStyle = '#26282c';
  for (const dir of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -52);
    c.quadraticCurveTo(dir * 22, -66 - flap, dir * 38, -58 - flap);
    c.lineTo(dir * 34, -48 - flap);
    c.lineTo(dir * 28, -44 - flap * 0.6);
    c.quadraticCurveTo(dir * 14, -40, 0, -36);
    c.closePath();
    c.fill();
  }
  c.strokeStyle = 'rgba(160,120,70,0.45)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-6, -50);
  c.quadraticCurveTo(-20, -58 - flap, -32, -55 - flap);
  c.moveTo(6, -50);
  c.quadraticCurveTo(20, -58 - flap, 32, -55 - flap);
  c.stroke();
  // the upright body and the neck
  c.fillStyle = '#1c1e22';
  c.beginPath();
  c.ellipse(0, -36, 9, 20, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#1c1e22';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(-1, -52);
  c.quadraticCurveTo(-6, -62, -4, -70 + bob);
  c.stroke();
  // the white cheek, the hooked beak, the green eye
  c.fillStyle = '#1c1e22';
  fillCircle(c, -5, -72 + bob, 4.5);
  c.fillStyle = '#f2f2f2';
  fillCircle(c, -7, -70 + bob, 2.2);
  c.strokeStyle = '#8a8a7a';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-8, -73 + bob);
  c.lineTo(-19, -72 + bob);
  c.quadraticCurveTo(-21, -71 + bob, -19, -69 + bob);
  c.stroke();
  c.fillStyle = '#4caf50';
  fillCircle(c, -6, -74 + bob, 1.1);
}

/**
 * A mallard drake on the water's edge: a brown breast, grey sides, a green
 * head with a white collar, a yellow bill and orange feet. Feet at (0, 0).
 * @param {CanvasRenderingContext2D} c
 * @param {number} bob
 */
function duck(c, bob) {
  c.fillStyle = '#ef7a1a';
  c.fillRect(-4, -4, 3, 4);
  c.fillRect(3, -4, 3, 4);
  // the body: grey sides, the brown breast, the dark tail with its curl
  c.fillStyle = '#b8b6ae';
  c.beginPath();
  c.ellipse(2, -14, 20, 10, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#7b4a35';
  c.beginPath();
  c.ellipse(-12, -15, 9, 8, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#2b2b2b';
  c.beginPath();
  c.moveTo(16, -18);
  c.lineTo(26, -16);
  c.lineTo(18, -10);
  c.closePath();
  c.fill();
  // the wing with its blue patch
  c.fillStyle = '#8f8a80';
  c.beginPath();
  c.ellipse(6, -17, 12, 5, -0.1, 0, TAU);
  c.fill();
  c.fillStyle = '#3949ab';
  c.fillRect(6, -18, 6, 2.5);
  // the white collar, the green head, the yellow bill
  c.fillStyle = '#ffffff';
  c.fillRect(-17, -22 + bob * 0.3, 8, 2.5);
  c.fillStyle = '#1f7a3a';
  fillCircle(c, -14, -28 + bob, 6.5);
  c.fillStyle = '#f2c230';
  c.beginPath();
  c.moveTo(-19, -29 + bob);
  c.quadraticCurveTo(-28, -28 + bob, -27, -25 + bob);
  c.lineTo(-19, -25 + bob);
  c.closePath();
  c.fill();
  c.fillStyle = '#1d2733';
  fillCircle(c, -15, -30 + bob, 1.2);
}

/**
 * @typedef {'sail' | 'motor' | 'row' | 'fishing'} BoatShape
 */

/**
 * A small boat on the water, its waterline at (x, y), its hull in `color`:
 * a sailing boat (a white sail on a mast), a motorboat (a low white cabin
 * with a windscreen), a rowing boat (with its two oars) or a fishing boat
 * (a wheelhouse at the back and a pole with a net). At k = 1 the sailing
 * boat is 90 units long (a metre is 11 units, as for the train).
 * @param {CanvasRenderingContext2D} c
 * @param {BoatShape} shape
 * @param {string} color
 * @param {number} x
 * @param {number} y
 * @param {number} k
 * @param {number} t     seconds (it rocks a little, the oars row)
 * @param {boolean} [right]  facing right (default left)
 */
export function drawBoat(c, shape, color, x, y, k, t, right = false) {
  c.save();
  c.translate(x, y);
  c.scale(right ? -k : k, k);
  c.rotate(Math.sin(t * 2.2) * 0.03);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const L = { sail: 90, motor: 76, row: 50, fishing: 96 }[shape];
  // its reflection on the water
  c.fillStyle = 'rgba(20,50,80,0.25)';
  c.beginPath();
  c.ellipse(0, 4, L * 0.55, 5, 0, 0, TAU);
  c.fill();
  // the hull: the bow (on the left) higher and pointed
  const hull = (/** @type {number} */ h) => {
    c.beginPath();
    c.moveTo(-L / 2 - 6, -h - 4);
    c.lineTo(L / 2, -h);
    c.lineTo(L / 2 - 4, 2);
    c.quadraticCurveTo(-L / 2 + 6, 4, -L / 2 - 6, -h - 4);
    c.closePath();
  };
  const h = shape === 'row' ? 9 : 12;
  if (shape === 'sail') {
    c.strokeStyle = '#6d4c33';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(4, -h);
    c.lineTo(4, -h - 88);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(6, -h - 86);
    c.quadraticCurveTo(30, -h - 40, 38, -h - 6);
    c.lineTo(6, -h - 6);
    c.closePath();
    c.fill();
    c.fillStyle = '#f1f3f5';
    c.beginPath();
    c.moveTo(2, -h - 80);
    c.lineTo(-34, -h - 6);
    c.lineTo(2, -h - 6);
    c.closePath();
    c.fill();
    // a stripe of the hull's colour on the mainsail
    c.fillStyle = color;
    c.fillRect(8, -h - 30, 22, 5);
  } else if (shape === 'motor') {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-14, -h);
    c.lineTo(-2, -h - 18);
    c.lineTo(24, -h - 18);
    c.lineTo(28, -h);
    c.closePath();
    c.fill();
    c.fillStyle = '#6fa8d6';
    c.beginPath();
    c.moveTo(-9, -h - 2);
    c.lineTo(0, -h - 15);
    c.lineTo(8, -h - 15);
    c.lineTo(4, -h - 2);
    c.closePath();
    c.fill();
    // the white wake at the back
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(L / 2 + 8 + i * 9, 0, 6 - i, 2.5, 0, 0, TAU);
      c.fill();
    }
  } else if (shape === 'fishing') {
    c.fillStyle = '#f4efe4';
    c.fillRect(18, -h - 26, 24, 26);
    c.fillStyle = '#7a4a32';
    c.fillRect(15, -h - 30, 30, 5);
    c.fillStyle = '#6fa8d6';
    c.fillRect(22, -h - 20, 7, 8);
    c.fillRect(32, -h - 20, 7, 8);
    // the pole with the net hanging from it
    c.strokeStyle = '#6d4c33';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-6, -h);
    c.lineTo(-10, -h - 50);
    c.lineTo(-38, -h - 30);
    c.stroke();
    c.strokeStyle = 'rgba(80,70,50,0.7)';
    c.lineWidth = 1.2;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      c.moveTo(-38 + i * 4, -h - 30 + i * 2);
      c.lineTo(-36 + i * 4, -h - 8);
    }
    c.moveTo(-38, -h - 20);
    c.lineTo(-24, -h - 22);
    c.stroke();
  }
  c.fillStyle = color;
  hull(h);
  c.fill();
  // a white line along the hull, and its dark keel
  c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-L / 2 - 2, -h - 1);
  c.lineTo(L / 2 - 1, -h + 3);
  c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.2)';
  c.beginPath();
  c.moveTo(-L / 2 + 4, 0);
  c.lineTo(L / 2 - 4, 0);
  c.lineTo(L / 2 - 4, 2);
  c.quadraticCurveTo(-L / 2 + 6, 4, -L / 2 + 4, 0);
  c.closePath();
  c.fill();
  if (shape === 'row') {
    // the two oars, rowing
    const a = Math.sin(t * 3) * 0.35;
    c.strokeStyle = '#a07850';
    c.lineWidth = 2.5;
    for (const ox of [-6, 8]) {
      c.save();
      c.translate(ox, -h);
      c.rotate(0.9 + a);
      c.beginPath();
      c.moveTo(-6, 0);
      c.lineTo(26, 0);
      c.stroke();
      c.fillStyle = '#a07850';
      c.beginPath();
      c.ellipse(28, 0, 6, 2.5, 0, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  c.restore();
}
