/**
 * @file The little things of the spring journey, drawn in the style of the
 * game (flat colours, round shapes, a shine where the light falls): painted
 * Easter eggs, a bat, a sheepdog, a bee, a blossom, a swallow and a candle.
 *
 * Every drawing stands on (x, y) as its comment says, scaled by `s`
 * (1 = its usual size next to Bubu's train), and never leaves the context
 * changed except `fillStyle`, `strokeStyle` and `lineWidth`.
 */

import { TAU } from '../core/math.js';
import { fillCircle, fillStar } from './shapes.js';

/** The dyes of the Easter eggs: red (the oldest), yellow, blue, green, purple. */
export const EGG_DYES = Object.freeze(['#d32f2f', '#f9a825', '#1e88e5', '#43a047', '#8e24aa']);

/**
 * @typedef {'cross' | 'wave' | 'zigzag' | 'dots' | 'star' | 'leaf'} EggPattern
 */

/**
 * The path of an egg (the narrow end up), centred on (x, y), `r` wide on each side.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function eggPath(c, x, y, r) {
  const h = r * 1.3;
  c.beginPath();
  c.moveTo(x, y - h);
  c.bezierCurveTo(x + r * 0.95, y - h, x + r * 1.05, y + h * 0.35, x + r, y + h * 0.3);
  c.bezierCurveTo(x + r * 0.95, y + h * 1.02, x - r * 0.95, y + h * 1.02, x - r, y + h * 0.3);
  c.bezierCurveTo(x - r * 1.05, y + h * 0.35, x - r * 0.95, y - h, x, y - h);
  c.closePath();
}

/**
 * The points of a wax pattern on an egg centred on (0, 0) of half-width 1
 * (the narrow end up, about 1.3 tall each way): the line the child traces at
 * Oravița, and the pattern drawn on the eggs everywhere else.
 * @param {EggPattern} pattern
 * @returns {Array<Array<[number, number]>>} the strokes, each a list of points
 */
export function eggPatternStrokes(pattern) {
  /** @type {Array<Array<[number, number]>>} */
  const strokes = [];
  const line = (/** @type {(t: number) => [number, number]} */ f, n = 24) => {
    /** @type {Array<[number, number]>} */
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(f(i / n));
    strokes.push(pts);
  };
  switch (pattern) {
    case 'wave':
      line(t => [-0.82 + 1.64 * t, 0.05 + Math.sin(t * TAU * 2) * 0.22], 40);
      break;
    case 'zigzag':
      line(t => {
        const k = t * 6;
        const up = Math.floor(k) % 2 === 0;
        const f = k - Math.floor(k);
        return [-0.8 + 1.6 * t, (up ? 0.25 - 0.5 * f : -0.25 + 0.5 * f) + 0.05];
      }, 36);
      break;
    case 'cross':
      line(t => [0, -0.75 + 1.5 * t], 16);
      line(t => [-0.72 + 1.44 * t, 0.05], 16);
      break;
    case 'star':
      line(t => {
        const a = -Math.PI / 2 + t * TAU;
        const k = Math.floor(t * 10 + 0.5) % 2 === 0 ? 0.58 : 0.26;
        return [Math.cos(a) * k, 0.08 + Math.sin(a) * k];
      }, 10);
      break;
    case 'leaf':
      // a leaf standing up: its outline (down the right side from the tip, up the left)…
      line(t => {
        const right = t < 0.5;
        const s = right ? t * 2 : 2 - t * 2;
        const w = Math.sin(s * Math.PI) * 0.46 * (1 - 0.25 * s);
        return [right ? w : -w, -0.72 + 1.32 * s];
      }, 36);
      // …and its middle vein, from the stalk to the tip
      line(t => [0, 0.82 - 1.5 * t], 14);
      break;
    default:   // 'dots': a ring round the middle
      line(t => [Math.cos(t * TAU) * 0.6, 0.08 + Math.sin(t * TAU) * 0.6], 32);
  }
  return strokes;
}

/**
 * A painted Easter egg standing upright, centred on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r       half its width
 * @param {string} dye     its colour ('#fdf6e8' for a white, undyed egg)
 * @param {EggPattern | null} [pattern]  the wax pattern, left white by the dye
 * @param {number} [tilt=0]  radians
 */
export function drawEgg(c, x, y, r, dye, pattern = null, tilt = 0) {
  c.save();
  c.translate(x, y);
  if (tilt) c.rotate(tilt);
  c.fillStyle = dye;
  eggPath(c, 0, 0, r);
  c.fill();
  if (pattern) {
    c.strokeStyle = '#fffaf0';
    c.lineWidth = Math.max(1.5, r * 0.11);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const pts of eggPatternStrokes(pattern)) {
      c.beginPath();
      pts.forEach(([u, v], i) => (i ? c.lineTo(u * r, v * r) : c.moveTo(u * r, v * r)));
      c.stroke();
    }
    // the white band round the middle, as the eggs of Banat often have
    c.lineWidth = Math.max(1, r * 0.06);
    c.beginPath();
    c.moveTo(-r * 0.98, r * 0.62);
    c.quadraticCurveTo(0, r * 0.8, r * 0.98, r * 0.62);
    c.stroke();
  }
  // the shine
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath();
  c.ellipse(-r * 0.4, -r * 0.55, r * 0.18, r * 0.32, -0.4, 0, TAU);
  c.fill();
  c.restore();
}

/**
 * A bat: hanging asleep upside down from the vault, or flying with open wings.
 * Its middle is at (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s      1 ≈ 60 units across with open wings
 * @param {number} flap   0..1, how far the wings are up (flying)
 * @param {boolean} flying
 */
export function drawBat(c, x, y, s, flap, flying) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#4a3f5c';
  if (!flying) {
    // asleep: wrapped in its wings, hanging from its feet
    c.strokeStyle = '#4a3f5c';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-3, -18);
    c.lineTo(-3, -24);
    c.moveTo(3, -18);
    c.lineTo(3, -24);
    c.stroke();
    c.beginPath();
    c.ellipse(0, -4, 10, 15, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#5d5172';
    c.beginPath();
    c.ellipse(-3, -6, 4, 11, 0.2, 0, TAU);
    c.fill();
    // the head hangs at the bottom, ears down
    c.fillStyle = '#4a3f5c';
    fillCircle(c, 0, 12, 7);
    c.beginPath();
    c.moveTo(-6, 15);
    c.lineTo(-7, 22);
    c.lineTo(-2, 17);
    c.moveTo(6, 15);
    c.lineTo(7, 22);
    c.lineTo(2, 17);
    c.fill();
    c.strokeStyle = '#2d2638';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-4, 11);
    c.lineTo(-1.5, 11);
    c.moveTo(1.5, 11);
    c.lineTo(4, 11);
    c.stroke();
    c.restore();
    return;
  }
  const lift = (flap - 0.5) * 22;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(side * 4, -2);
    c.quadraticCurveTo(side * 16, -10 - lift, side * 30, -4 - lift);
    c.lineTo(side * 25, 2 - lift * 0.3);
    c.lineTo(side * 20, 0);
    c.lineTo(side * 15, 6);
    c.lineTo(side * 9, 3);
    c.lineTo(side * 4, 8);
    c.closePath();
    c.fill();
  }
  c.beginPath();
  c.ellipse(0, 1, 6, 9, 0, 0, TAU);
  c.fill();
  fillCircle(c, 0, -8, 5.5);
  c.beginPath();
  c.moveTo(-5, -10);
  c.lineTo(-6, -17);
  c.lineTo(-1.5, -12);
  c.moveTo(5, -10);
  c.lineTo(6, -17);
  c.lineTo(1.5, -12);
  c.fill();
  c.fillStyle = '#ffd54a';
  fillCircle(c, -2, -8.5, 1.2);
  fillCircle(c, 2, -8.5, 1.2);
  c.restore();
}

/**
 * A lamb, standing with its feet on (x, y), looking left (or right with `flip`).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s      1 ≈ 64 units long
 * @param {number} t      seconds (the legs, the ears)
 * @param {{flip?: boolean, running?: boolean}} [o]
 */
export function drawLamb(c, x, y, s, t, o = {}) {
  c.save();
  c.translate(x, y);
  c.scale(o.flip ? -s : s, s);
  const step = o.running ? Math.sin(t * 16) * 5 : 0;
  // the legs
  c.strokeStyle = '#3b3632';
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.beginPath();
  for (const [lx, d] of [[-16, 1], [-8, -1], [10, -1], [17, 1]]) {
    c.moveTo(lx, -14);
    c.lineTo(lx + step * d, 0);
  }
  c.stroke();
  // the woolly body: a cloud of white curls
  c.fillStyle = '#d8d2c4';
  for (const [cx, cy, r] of [[-12, -24, 11], [0, -28, 13], [12, -24, 11], [0, -18, 12], [-16, -18, 8], [16, -18, 8]]) fillCircle(c, cx, cy + 1, r);
  c.fillStyle = '#faf7ef';
  for (const [cx, cy, r] of [[-12, -24, 10], [0, -28, 12], [12, -24, 10], [0, -18, 11], [-16, -18, 7], [16, -18, 7]]) fillCircle(c, cx, cy, r);
  // the head, at the front (left)
  const nod = Math.sin(t * 2.2) * 1.5;
  c.fillStyle = '#3b3632';
  c.beginPath();
  c.ellipse(-26, -30 + nod, 8, 10, -0.3, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(-20, -36 + nod, 6, 3, 0.5 + Math.sin(t * 3) * 0.15, 0, TAU);
  c.fill();
  c.fillStyle = '#faf7ef';
  fillCircle(c, -22, -39 + nod, 5);
  c.fillStyle = '#ffffff';
  fillCircle(c, -28, -32 + nod, 1.8);
  c.fillStyle = '#111';
  fillCircle(c, -28.3, -32 + nod, 1);
  c.restore();
}

/**
 * The shepherd's dog (a white and brown sheepdog), standing with its feet on
 * (x, y), looking left (or right with `flip`).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s      1 ≈ 80 units long
 * @param {number} t      seconds
 * @param {{flip?: boolean, running?: boolean}} [o]
 */
export function drawDog(c, x, y, s, t, o = {}) {
  c.save();
  c.translate(x, y);
  c.scale(o.flip ? -s : s, s);
  const step = o.running ? Math.sin(t * 18) * 7 : 0;
  c.strokeStyle = '#efe7d6';
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.beginPath();
  for (const [lx, d] of [[-22, 1], [-14, -1], [14, -1], [22, 1]]) {
    c.moveTo(lx, -18);
    c.lineTo(lx + step * d, 0);
  }
  c.stroke();
  // the tail, wagging
  const wag = Math.sin(t * (o.running ? 10 : 6)) * 0.4;
  c.strokeStyle = '#7b4a26';
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(26, -30);
  c.quadraticCurveTo(40, -36 + wag * 12, 42, -48 + wag * 14);
  c.stroke();
  // the body: brown back, white belly
  c.fillStyle = '#7b4a26';
  c.beginPath();
  c.ellipse(0, -28, 30, 13, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#efe7d6';
  c.beginPath();
  c.ellipse(-4, -21, 22, 7, 0, 0, TAU);
  c.fill();
  // the head with its white blaze and floppy ear
  c.fillStyle = '#7b4a26';
  fillCircle(c, -30, -42, 12);
  c.beginPath();
  c.ellipse(-42, -38, 10, 6, 0.2, 0, TAU);
  c.fill();
  c.fillStyle = '#efe7d6';
  c.beginPath();
  c.ellipse(-40, -37, 8, 5, 0.2, 0, TAU);
  c.fill();
  c.fillStyle = '#5a3418';
  c.beginPath();
  c.ellipse(-24, -48, 5, 9, -0.5 + Math.sin(t * 4) * 0.1, 0, TAU);
  c.fill();
  c.fillStyle = '#111';
  fillCircle(c, -48, -38, 2.6);
  fillCircle(c, -33, -45, 1.8);
  c.restore();
}

/**
 * A honey bee in flight, centred on (x, y), looking right (left with `flip`).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s      1 ≈ 30 units long
 * @param {number} t      seconds (the wings buzz)
 * @param {boolean} [flip]
 */
export function drawBee(c, x, y, s, t, flip = false) {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -s : s, s);
  const buzz = Math.sin(t * 60) * 0.35;
  c.fillStyle = 'rgba(225,240,255,0.85)';
  c.beginPath();
  c.ellipse(-2, -9, 6, 10, -0.5 + buzz, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(4, -9, 5, 9, 0.4 - buzz, 0, TAU);
  c.fill();
  c.fillStyle = '#ffc107';
  c.beginPath();
  c.ellipse(0, 0, 13, 9, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#3e2723';
  c.fillRect(-6, -8, 4, 16);
  c.fillRect(1, -8.5, 4, 17);
  c.beginPath();
  c.moveTo(-13, 0);
  c.lineTo(-18, 1);
  c.lineTo(-12, 3);
  c.fill();
  fillCircle(c, 13, -1, 6);
  c.fillStyle = '#fff';
  fillCircle(c, 15, -3, 2);
  c.fillStyle = '#111';
  fillCircle(c, 15.5, -3, 1.1);
  c.restore();
}

/**
 * A five-petal blossom (cherry, sour cherry, apple), centred on (x, y).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r      radius of the flower
 * @param {string} petal  colour of the petals
 * @param {string} [heart='#f9a825']
 */
export function drawBlossom(c, x, y, r, petal, heart = '#f9a825') {
  c.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 5;
    fillCircle(c, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5);
  }
  c.fillStyle = heart;
  fillCircle(c, x, y, r * 0.28);
}

/**
 * A swallow seen from the side, wings spread, centred on (x, y), flying
 * left (right with `flip`).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s      1 ≈ 50 units long
 * @param {number} flap   0..1
 * @param {boolean} [flip]
 */
export function drawSwallow(c, x, y, s, flap, flip = false) {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -s : s, s);
  const lift = (flap - 0.5) * 18;
  c.fillStyle = '#1f2f5a';
  // the forked tail
  c.beginPath();
  c.moveTo(10, 0);
  c.lineTo(30, -6);
  c.lineTo(20, 1);
  c.lineTo(30, 7);
  c.closePath();
  c.fill();
  // the wing
  c.beginPath();
  c.moveTo(-4, -2);
  c.quadraticCurveTo(6, -18 - lift, 18, -20 - lift);
  c.quadraticCurveTo(8, -6, 6, 0);
  c.closePath();
  c.fill();
  c.beginPath();
  c.ellipse(0, 0, 14, 6, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#fbf3e4';
  c.beginPath();
  c.ellipse(-2, 3, 10, 3.5, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#c62828';
  fillCircle(c, -12, 1, 3.5);
  c.fillStyle = '#1f2f5a';
  fillCircle(c, -11, -2, 4.5);
  c.fillStyle = '#fff';
  fillCircle(c, -13, -3, 1.2);
  c.restore();
}

/**
 * An Easter candle standing on (x, y): white, with a red ribbon, lit or not.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y      the bottom of the candle
 * @param {number} s      1 ≈ 70 units tall
 * @param {boolean} lit
 * @param {number} t      seconds (the flame flickers)
 */
export function drawCandle(c, x, y, s, lit, t) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#fbf6ea';
  c.fillRect(-6, -60, 12, 60);
  c.fillStyle = '#e8dfcc';
  c.fillRect(2, -60, 4, 60);
  c.fillStyle = '#c62828';
  c.fillRect(-6, -30, 12, 6);
  c.strokeStyle = '#3b3632';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, -60);
  c.lineTo(0, -65);
  c.stroke();
  if (lit) {
    const f = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
    c.fillStyle = 'rgba(255,200,80,0.25)';
    fillCircle(c, 0, -72, 16 * f);
    c.fillStyle = '#ffb300';
    c.beginPath();
    c.ellipse(0, -72, 4.5, 9 * f, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#fff5c4';
    c.beginPath();
    c.ellipse(0, -70, 2.2, 4.5 * f, 0, 0, TAU);
    c.fill();
  }
  c.restore();
}

/**
 * A small yellow star of light, for things that are found (reused sparkle).
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function drawTwinkle(c, x, y, r) {
  c.fillStyle = '#fff59d';
  fillStar(c, x, y, r, r * 0.35, 4);
}
