/**
 * @file Forest animals drawn in the style of the game (flat colours, round
 * shapes, a darker belly and a shine in the eye): a red deer with antlers,
 * a fox with its bushy tail, a wild boar with its tusks, a brown bear, a
 * winter hare, a squirrel with a nut, an owl, a beaver, a sheep and a
 * hedgehog.
 *
 * Every animal looks left (the owl looks at us), stands with its feet on
 * (0, 0) and is about `size` wide; it breathes and looks around a little
 * while standing, and its legs swing while it runs.
 */

import { TAU } from '../core/math.js';
import { fillCircle } from './shapes.js';

/** @typedef {'deer' | 'fox' | 'boar' | 'bear' | 'hare' | 'squirrel' | 'owl' | 'beaver' | 'sheep' | 'hedgehog'} AnimalKind */

/**
 * The box each animal fills, drawn 100 units wide: [left, top, right, bottom].
 * @type {Readonly<Record<AnimalKind, readonly [number, number, number, number]>>}
 */
const BOXES = Object.freeze({
  deer: [-52, -142, 50, 0],
  fox: [-52, -72, 78, 0],
  boar: [-48, -68, 52, 0],
  bear: [-60, -86, 48, 0],
  hare: [-34, -96, 42, 0],
  squirrel: [-26, -92, 48, 0],
  owl: [-32, -104, 32, 0],
  beaver: [-52, -54, 64, 0],
  sheep: [-46, -72, 50, 0],
  hedgehog: [-46, -46, 42, 0],
});

/**
 * How big each animal is next to the others, when they are seen together
 * (1 = the deer and the bear, the biggest): a little closer together than
 * in nature, so that the small ones are still easy to see and to touch.
 * @type {Readonly<Record<AnimalKind, number>>}
 */
export const LIFE_SIZE = Object.freeze({
  deer: 1, bear: 1, boar: 0.85, sheep: 0.8, fox: 0.75, beaver: 0.65,
  hare: 0.45, owl: 0.42, squirrel: 0.4, hedgehog: 0.34,
});

/**
 * An animal fitted in a square of side `size` centred on (x, y), the way
 * an emoji of that size would sit (used for the animals of the missions).
 * With `lifelike`, only the biggest animals fill the square, and the others
 * are as much smaller as {@link LIFE_SIZE} says (a hare is then smaller
 * than a fox, and a fox smaller than a deer).
 * @param {CanvasRenderingContext2D} c
 * @param {AnimalKind} kind
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @param {number} t
 * @param {{flip?: boolean, running?: boolean, lifelike?: boolean}} [options]  flip: it looks right
 */
export function drawAnimalIcon(c, kind, x, y, size, t, options = {}) {
  const [l, top, r, bottom] = BOXES[kind] ?? BOXES.fox;
  const k = (size * (options.lifelike ? LIFE_SIZE[kind] ?? 1 : 1)) / Math.max(r - l, bottom - top);
  c.save();
  c.translate(x, y);
  if (options.flip) c.scale(-1, 1);
  c.translate(-((l + r) / 2) * k, -((top + bottom) / 2) * k);
  drawAnimal(c, kind, 0, 0, 100 * k, t, options.running);
  c.restore();
}

/**
 * An animal standing with its feet at (x, y), centred on x, as big next to
 * the others as {@link LIFE_SIZE} says: `size` is the side of the square
 * the biggest animals (the deer, the bear) fill.
 * @param {CanvasRenderingContext2D} c
 * @param {AnimalKind} kind
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @param {number} t
 * @param {{flip?: boolean, running?: boolean}} [options]  flip: it looks right
 */
export function drawAnimalStanding(c, kind, x, y, size, t, options = {}) {
  const life = size * (LIFE_SIZE[kind] ?? 1);
  drawAnimalIcon(c, kind, x, y - animalIconHeight(kind, life) / 2, life, t, options);
}

/**
 * How tall an animal is when fitted in a square of side `size` (see
 * {@link drawAnimalIcon}: the long animals are not as tall as the square).
 * @param {AnimalKind} kind
 * @param {number} size
 */
export function animalIconHeight(kind, size) {
  const [l, top, r, bottom] = BOXES[kind] ?? BOXES.fox;
  return (size * (bottom - top)) / Math.max(r - l, bottom - top);
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {AnimalKind} kind
 * @param {number} x     where its feet are
 * @param {number} y
 * @param {number} size  about its width
 * @param {number} t     seconds (for the breathing and the legs)
 * @param {boolean} [running]
 */
export function drawAnimal(c, kind, x, y, size, t, running = false) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  // (from here on, the animal is drawn about 100 units wide)
  const gait = running ? Math.sin(t * 22) : 0;
  const breath = running ? 0 : Math.sin(t * 2.4) * 0.8;
  (PAINTERS[kind] ?? drawFox)(c, gait, breath, t);
  c.restore();
}

/** How far a leg goes up into the body, past the point where it joins it. */
const LEG_INTO_BODY = 14;

/**
 * Four legs, the far ones darker, swinging in pairs while it runs.
 * @param {CanvasRenderingContext2D} c
 * @param {number[]} xs     where the legs join the body (front first)
 * @param {number} top      how high they join it
 * @param {number} width
 * @param {string} near
 * @param {string} far
 * @param {number} gait     −1..1
 * @param {string} [hoof]
 */
function legs(c, xs, top, width, near, far, gait, hoof) {
  xs.forEach((lx, i) => {
    const back = i % 2 === 1;
    const swing = (i < 2 ? 1 : -1) * (back ? -1 : 1) * gait * 0.45;
    c.save();
    c.translate(lx, top);
    c.rotate(swing);
    c.fillStyle = back ? far : near;
    c.beginPath();
    // (each leg reaches well up into the body, which is drawn over it: the
    // body is round, so under its ends its edge is higher than at the middle)
    c.roundRect(-width / 2, -LEG_INTO_BODY, width, -top + LEG_INTO_BODY, width / 2);
    c.fill();
    if (hoof) {
      c.fillStyle = hoof;
      c.fillRect(-width / 2, -top - 4, width, 4);
    }
    c.restore();
  });
}

/**
 * An eye with a shine in it.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} t
 */
function eye(c, x, y, r, t) {
  // it blinks now and then
  const blink = (t % 4.2) < 0.12;
  c.fillStyle = '#1b1410';
  if (blink) {
    c.fillRect(x - r, y - 1, r * 2, 2);
    return;
  }
  fillCircle(c, x, y, r);
  c.fillStyle = '#ffffff';
  fillCircle(c, x - r * 0.35, y - r * 0.35, r * 0.38);
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawDeer(c, gait, breath, t) {
  const coat = '#a8693a';
  const dark = '#7e4c27';
  const light = '#e2c29a';
  legs(c, [-26, -18, 24, 32], -44, 7, dark, '#5f3a1e', gait, '#2c1d12');
  // the white rump and the little tail
  c.fillStyle = '#f3e6d2';
  c.beginPath();
  c.ellipse(36, -58, 10, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = dark;
  c.beginPath();
  c.ellipse(44, -64, 4, 7, 0.5, 0, Math.PI * 2);
  c.fill();
  // the body, its belly lighter
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(4, -58 - breath, 38, 17 + breath, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = light;
  c.beginPath();
  c.ellipse(4, -47 - breath, 28, 6, 0, 0, Math.PI * 2);
  c.fill();
  // the neck, up and forward, and the head, looking around a little
  const look = Math.sin(t * 0.9) * 0.06;
  c.save();
  c.translate(-24, -66);
  c.rotate(look);
  c.fillStyle = coat;
  c.beginPath();
  c.moveTo(-6, 8);
  c.lineTo(10, 6);
  c.lineTo(-6, -34);
  c.lineTo(-20, -30);
  c.closePath();
  c.fill();
  // the mane of a stag, darker
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(-6, 6);
  c.quadraticCurveTo(-2, -14, -10, -30);
  c.lineTo(-18, -28);
  c.quadraticCurveTo(-16, -8, -10, 8);
  c.fill();
  // the antlers: two beams with tines
  c.strokeStyle = '#6b4a2b';
  c.lineWidth = 3.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [dx, lean] of [[-14, -1], [-20, -0.4]]) {
    c.beginPath();
    c.moveTo(dx, -40);
    c.quadraticCurveTo(dx + 10 * lean, -58, dx + 4 + 6 * lean, -74);
    c.moveTo(dx + 3 * lean, -50);
    c.lineTo(dx - 8 + 2 * lean, -56);
    c.moveTo(dx + 6 * lean, -60);
    c.lineTo(dx - 4 + 4 * lean, -68);
    c.moveTo(dx + 8 * lean, -64);
    c.lineTo(dx + 12 + 6 * lean, -70);
    c.stroke();
  }
  // the head and the muzzle
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(-20, -38, 12, 10, -0.3, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(-34, -32, 9, 6.5, -0.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#3a2618';
  fillCircle(c, -41, -33, 3);
  // the ear
  c.fillStyle = dark;
  c.beginPath();
  c.ellipse(-8, -46, 9, 4, -0.6, 0, Math.PI * 2);
  c.fill();
  eye(c, -24, -41, 2.6, t);
  c.restore();
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawFox(c, gait, breath, t) {
  const coat = '#e8742a';
  const dark = '#b9531a';
  // the bushy tail, waving, its tip white
  const wave = Math.sin(t * 3) * 0.12 + gait * 0.15;
  c.save();
  c.translate(30, -32);
  c.rotate(-0.35 + wave);
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(22, -4, 26, 10, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fbf3e8';
  c.beginPath();
  c.ellipse(42, -4, 8, 7, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  legs(c, [-20, -13, 20, 27], -26, 6, '#3b2a20', '#2a1d16', gait);
  // the body, low and long, with a white chest
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(4, -36 - breath, 32, 13 + breath, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fbf3e8';
  c.beginPath();
  c.ellipse(-20, -32 - breath, 10, 9, 0, 0, Math.PI * 2);
  c.fill();
  // the head, a pointed muzzle, white cheeks and big ears with dark tips
  const look = Math.sin(t * 1.1) * 0.08;
  c.save();
  c.translate(-28, -46);
  c.rotate(look);
  for (const ex of [2, 10]) {
    c.fillStyle = ex === 2 ? dark : coat;
    c.beginPath();
    c.moveTo(ex - 6, -6);
    c.lineTo(ex, -24);
    c.lineTo(ex + 6, -6);
    c.closePath();
    c.fill();
    c.fillStyle = '#2a1d16';
    c.beginPath();
    c.moveTo(ex - 2.4, -17);
    c.lineTo(ex, -24);
    c.lineTo(ex + 2.4, -17);
    c.closePath();
    c.fill();
  }
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(4, -2, 12, 10, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(-4, -6);
  c.lineTo(-22, 2);
  c.lineTo(-4, 8);
  c.closePath();
  c.fill();
  c.fillStyle = '#fbf3e8';
  c.beginPath();
  c.moveTo(-2, 2);
  c.lineTo(-20, 3);
  c.lineTo(-2, 9);
  c.quadraticCurveTo(6, 8, 8, 4);
  c.closePath();
  c.fill();
  c.fillStyle = '#1b1410';
  fillCircle(c, -21, 2, 2.6);
  eye(c, -1, -3, 2.4, t + 1.7);
  c.restore();
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawBoar(c, gait, breath, t) {
  const coat = '#5e4a3a';
  const dark = '#45352a';
  legs(c, [-22, -14, 22, 30], -26, 8, dark, '#33271f', gait, '#1d1510');
  // the little curly tail
  c.strokeStyle = dark;
  c.lineWidth = 2.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(42, -46);
  c.quadraticCurveTo(52, -50, 48, -40);
  c.stroke();
  // the body, big and round, bristles along the back
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(6, -44 - breath, 38, 22 + breath, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(-26, -58);
  for (let k = 0; k <= 10; k++) {
    const bx = -26 + k * 6.2;
    const by = -63 - breath - Math.sin((k / 10) * Math.PI) * 3;
    c.lineTo(bx + 3, by - (k % 2 ? 3.5 : 0.5));
  }
  c.lineTo(38, -56);
  c.quadraticCurveTo(8, -62 - breath, -26, -58);
  c.fill();
  c.fillStyle = '#7a6350';
  c.beginPath();
  c.ellipse(6, -28 - breath, 26, 6, 0, 0, Math.PI * 2);
  c.fill();
  // the head: a wedge down to the snout, a tusk, a small ear
  const root = Math.sin(t * 1.6) * 1.5;
  c.save();
  c.translate(-26, -40 + root);
  c.fillStyle = coat;
  c.beginPath();
  c.moveTo(8, -16);
  c.lineTo(-20, -2);
  c.lineTo(-20, 8);
  c.lineTo(10, 12);
  c.closePath();
  c.fill();
  c.fillStyle = '#9a7a68';
  c.beginPath();
  c.ellipse(-21, 3, 4, 6.5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#3a2a20';
  fillCircle(c, -22, 1, 1.2);
  fillCircle(c, -22, 5, 1.2);
  c.fillStyle = '#fbf3e8';
  c.beginPath();
  c.moveTo(-12, 7);
  c.quadraticCurveTo(-18, 4, -16, -2);
  c.lineTo(-13, 3);
  c.closePath();
  c.fill();
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(4, -14);
  c.lineTo(10, -24);
  c.lineTo(12, -10);
  c.closePath();
  c.fill();
  eye(c, -4, -6, 2.2, t + 0.8);
  c.restore();
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawBear(c, gait, breath, t) {
  const coat = '#7a4f2e';
  const dark = '#5c3a21';
  legs(c, [-30, -20, 20, 30], -30, 13, dark, '#47301c', gait);
  // the little tail
  c.fillStyle = dark;
  fillCircle(c, 44, -58 - breath, 6);
  // the big body, with the hump over the shoulders
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(4, -50 - breath, 42, 27 + breath, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(-16, -60 - breath, 24, 20, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#8d6040';
  c.beginPath();
  c.ellipse(4, -32 - breath, 30, 7, 0, 0, TAU);
  c.fill();
  // the round head with its round ears and a light muzzle
  const look = Math.sin(t * 0.8) * 0.07;
  c.save();
  c.translate(-38, -58);
  c.rotate(look);
  c.fillStyle = dark;
  fillCircle(c, 6, -16, 7);
  c.fillStyle = coat;
  fillCircle(c, -4, -18, 7);
  fillCircle(c, 0, 0, 19);
  c.fillStyle = '#c4946a';
  fillCircle(c, -4, -18, 3.5);
  c.beginPath();
  c.ellipse(-12, 6, 11, 8, -0.15, 0, TAU);
  c.fill();
  c.fillStyle = '#1b1410';
  c.beginPath();
  c.ellipse(-20, 2, 4.5, 3.5, 0, 0, TAU);
  c.fill();
  eye(c, -6, -5, 2.6, t + 0.4);
  c.restore();
}

/**
 * The winter hare, sitting up, with its long ears.
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawHare(c, gait, breath, t) {
  const coat = '#b9a48c';
  const dark = '#8f7a63';
  const light = '#f1e9dc';
  const hop = gait ? Math.abs(gait) * 6 : 0;
  c.save();
  c.translate(0, -hop);
  // the white tail
  c.fillStyle = '#ffffff';
  fillCircle(c, 30, -24, 8);
  // the body, leaning forward
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(6, -28 - breath, 26, 21 + breath, -0.35, 0, TAU);
  c.fill();
  // the big hind leg and its long foot
  c.fillStyle = dark;
  c.beginPath();
  c.ellipse(12, -14, 17, 12, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(4 + gait * 6, -3, 18, 4.5, 0, 0, TAU);
  c.fill();
  // the front legs
  c.fillStyle = coat;
  c.beginPath();
  c.roundRect(-18 - gait * 5, -26, 7, 26, 3.5);
  c.roundRect(-10 - gait * 5, -24, 7, 24, 3.5);
  c.fill();
  c.fillStyle = light;
  c.beginPath();
  c.ellipse(-8, -26 - breath, 10, 12, -0.3, 0, TAU);
  c.fill();
  // the head and the long ears, twitching now and then
  const twitch = (t % 3.1) < 0.25 ? Math.sin(t * 40) * 0.08 : 0;
  c.save();
  c.translate(-16, -50);
  for (const [ex, col, lean] of [[8, dark, 0.42], [2, coat, 0.28]]) {
    c.save();
    c.translate(ex, -8);
    c.rotate(lean + twitch);
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(0, -18, 5.5, 19, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#e8b4a8';
    c.beginPath();
    c.ellipse(0, -18, 2.4, 13, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#3a2c22';
    c.beginPath();
    c.ellipse(0, -34, 3.2, 4, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(0, 0, 14, 12, -0.2, 0, TAU);
  c.fill();
  c.fillStyle = light;
  c.beginPath();
  c.ellipse(-8, 5, 7, 5.5, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#d98a8a';
  fillCircle(c, -14, 2, 2.4);
  eye(c, -5, -3, 2.6, t + 2.3);
  c.restore();
  c.restore();
}

/**
 * The squirrel, sitting up with a nut in its paws, its tail curled over its back.
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawSquirrel(c, gait, breath, t) {
  const coat = '#c4622d';
  const dark = '#9c4a1f';
  const light = '#f3dfc0';
  // the bushy tail, swaying
  const sway = Math.sin(t * 2.2) * 3 + gait * 4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = dark;
  c.lineWidth = 24;
  c.beginPath();
  c.moveTo(10, -8);
  c.bezierCurveTo(44, -16, 46 + sway, -58, 28 + sway, -76);
  c.quadraticCurveTo(16 + sway, -88, 12 + sway, -72);
  c.stroke();
  c.strokeStyle = coat;
  c.lineWidth = 15;
  c.stroke();
  // the hind leg and foot
  c.fillStyle = dark;
  c.beginPath();
  c.ellipse(6, -12, 12, 10, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(-2 + gait * 4, -3, 11, 3.5, 0, 0, TAU);
  c.fill();
  // the body and the light belly
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(0, -30 - breath, 16, 24 + breath, -0.2, 0, TAU);
  c.fill();
  c.fillStyle = light;
  c.beginPath();
  c.ellipse(-6, -28 - breath, 9, 17, -0.2, 0, TAU);
  c.fill();
  // the nut, held in both front paws, nibbled now and then
  const nibble = (t % 2.6) < 0.5 ? Math.sin(t * 30) * 1.2 : 0;
  c.fillStyle = '#8d5a2b';
  c.beginPath();
  c.ellipse(-15, -40 + nibble, 5, 6, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#6b4220';
  c.fillRect(-19, -46 + nibble, 8, 2.5);
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(-12, -36, 6, 3.5, -0.4, 0, TAU);
  c.fill();
  // the head, the ear with its tuft
  c.save();
  c.translate(-6, -58);
  c.rotate(Math.sin(t * 1.3) * 0.06);
  c.fillStyle = coat;
  c.beginPath();
  c.moveTo(2, -8);
  c.lineTo(8, -24);
  c.lineTo(12, -6);
  c.closePath();
  c.fill();
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(6, -20);
  c.lineTo(9, -30);
  c.lineTo(11, -19);
  c.closePath();
  c.fill();
  c.fillStyle = coat;
  fillCircle(c, 0, 0, 13);
  c.beginPath();
  c.ellipse(-11, 3, 8, 6.5, 0, 0, TAU);
  c.fill();
  c.fillStyle = light;
  c.beginPath();
  c.ellipse(-8, 7, 6, 4, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#2a1d16';
  fillCircle(c, -18, 2, 2.2);
  eye(c, -4, -3, 2.6, t + 1.1);
  c.restore();
}

/**
 * The owl, standing and looking at us with its big round eyes.
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawOwl(c, gait, breath, t) {
  const coat = '#8d6748';
  const dark = '#6a4b33';
  const light = '#dcc39c';
  // the feet
  c.fillStyle = '#e0a030';
  for (const fx of [-9, 9]) {
    for (const toe of [-4, 0, 4]) fillCircle(c, fx + toe, -2, 2.6);
  }
  // the body and the speckled belly
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(0, -36 - breath, 26, 34 + breath, 0, 0, TAU);
  c.fill();
  c.fillStyle = light;
  c.beginPath();
  c.ellipse(0, -30 - breath, 17, 24, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#a5845f';
  c.lineWidth = 2;
  c.lineCap = 'round';
  for (const [vx, vy] of [[-7, -40], [6, -40], [0, -31], [-7, -22], [6, -22], [0, -14]]) {
    c.beginPath();
    c.moveTo(vx - 3, vy - breath - 2);
    c.lineTo(vx, vy - breath + 1);
    c.lineTo(vx + 3, vy - breath - 2);
    c.stroke();
  }
  // the folded wings, flapping a little when it moves
  const flap = gait * 0.4;
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 22, -48 - breath);
    c.rotate(side * (0.15 + flap));
    c.fillStyle = dark;
    c.beginPath();
    c.ellipse(0, 12, 9, 25, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  // the head, turning a little, with its ear tufts and the face discs
  c.save();
  c.translate(0, -78);
  c.rotate(Math.sin(t * 0.7) * 0.1);
  c.fillStyle = coat;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(side * 10, -16);
    c.lineTo(side * 22, -26);
    c.lineTo(side * 21, -8);
    c.closePath();
    c.fill();
  }
  fillCircle(c, 0, 0, 23);
  c.fillStyle = '#f1e3c8';
  fillCircle(c, -10, 0, 11.5);
  fillCircle(c, 10, 0, 11.5);
  // the big eyes, blinking slowly now and then
  const blink = (t % 5.3) < 0.2;
  for (const ex of [-10, 10]) {
    if (blink) {
      c.fillStyle = dark;
      c.fillRect(ex - 6.5, -1.5, 13, 3);
      continue;
    }
    c.fillStyle = '#ffc928';
    fillCircle(c, ex, 0, 7);
    c.fillStyle = '#1b1410';
    fillCircle(c, ex, 0, 4);
    c.fillStyle = '#ffffff';
    fillCircle(c, ex - 1.6, -1.6, 1.5);
  }
  c.fillStyle = '#e0a030';
  c.beginPath();
  c.moveTo(-4, 6);
  c.lineTo(4, 6);
  c.lineTo(0, 14);
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * The beaver, with its flat tail and its big front teeth.
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawBeaver(c, gait, breath, t) {
  const coat = '#8a5a35';
  const dark = '#6b4226';
  // the flat, scaly tail
  c.save();
  c.translate(40, -10);
  c.rotate(0.18 + Math.sin(t * 1.5) * 0.05);
  c.fillStyle = '#4e3f35';
  c.beginPath();
  c.ellipse(12, 0, 22, 8, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#3a2f28';
  c.lineWidth = 1.4;
  c.beginPath();
  for (let x = -4; x <= 28; x += 7) {
    c.moveTo(x, -6);
    c.lineTo(x + 3, 6);
  }
  c.stroke();
  c.restore();
  legs(c, [-22, -14, 16, 24], -14, 9, dark, '#523219', gait, '#2c1d12');
  // the round body
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(4, -28 - breath, 36, 20 + breath, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#a5704a';
  c.beginPath();
  c.ellipse(0, -14 - breath, 26, 5, 0, 0, TAU);
  c.fill();
  // the head: a small round ear, a light muzzle and the two teeth
  c.save();
  c.translate(-30, -32);
  c.rotate(Math.sin(t * 1.2) * 0.06);
  c.fillStyle = dark;
  fillCircle(c, 6, -12, 4.5);
  c.fillStyle = coat;
  fillCircle(c, 0, 0, 15);
  c.fillStyle = '#b8865c';
  c.beginPath();
  c.ellipse(-11, 4, 9, 7.5, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#ffffff';
  c.fillRect(-16, 10, 6, 6);
  c.fillStyle = '#cfc6b8';
  c.fillRect(-13.4, 10, 0.8, 6);
  c.fillStyle = '#1b1410';
  c.beginPath();
  c.ellipse(-19, 1, 3.6, 2.8, 0, 0, TAU);
  c.fill();
  eye(c, -3, -4, 2.4, t + 2.9);
  c.restore();
}

/**
 * The sheep: a cloud of white wool on four dark legs.
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawSheep(c, gait, breath, t) {
  const wool = '#f4f1ea';
  const shade = '#ddd6c8';
  const skin = '#3b3330';
  legs(c, [-20, -12, 18, 26], -28, 6, skin, '#2a2422', gait);
  // the woolly body: a cloud of round puffs
  c.fillStyle = shade;
  c.beginPath();
  c.ellipse(4, -40 - breath, 36, 20 + breath, 0, 0, TAU);
  c.fill();
  c.fillStyle = wool;
  for (const [px, py, r] of [[-24, -44, 13], [-10, -56, 14], [8, -58, 14], [26, -52, 13], [34, -38, 11], [22, -30, 12], [2, -28, 13], [-18, -30, 12], [4, -44, 16]]) {
    fillCircle(c, px, py - breath, r);
  }
  // the dark face and ears, a tuft of wool on top
  c.save();
  c.translate(-32, -50);
  c.rotate(Math.sin(t * 1.1) * 0.08);
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(8, -4, 9, 3.6, 0.4, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(-2, 4, 10, 14, 0.45, 0, TAU);
  c.fill();
  c.fillStyle = wool;
  fillCircle(c, 4, -8, 7);
  fillCircle(c, -2, -10, 5.5);
  // light eyes on the dark face
  c.fillStyle = '#ffffff';
  fillCircle(c, -3, 0, 3.4);
  c.fillStyle = '#1b1410';
  fillCircle(c, -4, 0.4, 1.8);
  c.restore();
}

/**
 * The hedgehog: a dome of prickles and a pointed little snout.
 * @param {CanvasRenderingContext2D} c
 * @param {number} gait
 * @param {number} breath
 * @param {number} t
 */
function drawHedgehog(c, gait, breath, t) {
  // the little feet
  c.fillStyle = '#4a3a2c';
  for (const [fx, i] of [[-16, 0], [-4, 1], [14, 2], [26, 3]]) {
    c.beginPath();
    c.ellipse(fx + (i % 2 ? -1 : 1) * gait * 3, -2, 5, 3, 0, 0, TAU);
    c.fill();
  }
  // the light belly and face
  c.fillStyle = '#d9b98f';
  c.beginPath();
  c.ellipse(-2, -10, 30, 9, 0, 0, TAU);
  c.fill();
  // the prickles: a dome with a jagged edge, darker tips
  const spikes = (/** @type {number} */ grow, /** @type {string} */ color) => {
    c.fillStyle = color;
    c.beginPath();
    const n = 14;
    for (let k = 0; k <= n; k++) {
      const a = Math.PI + (k / n) * Math.PI;
      const rx = (k % 2 ? 34 : 27) + grow;
      const ry = (k % 2 ? 30 : 23) + grow * 0.8 + breath;
      c.lineTo(8 + Math.cos(a) * rx, -8 + Math.sin(a) * ry);
    }
    c.closePath();
    c.fill();
  };
  spikes(4, '#3e3024');
  spikes(0, '#7a644d');
  // the head with its pointed snout
  c.save();
  c.translate(-22, -14);
  c.rotate(Math.sin(t * 1.6) * 0.06);
  c.fillStyle = '#d9b98f';
  c.beginPath();
  c.moveTo(6, -10);
  c.quadraticCurveTo(-8, -9, -22, 2);
  c.quadraticCurveTo(-8, 8, 8, 6);
  c.closePath();
  c.fill();
  c.fillStyle = '#1b1410';
  fillCircle(c, -22, 2, 3);
  eye(c, -5, -3, 2.2, t + 0.6);
  c.restore();
}

/** @type {Readonly<Record<AnimalKind, (c: CanvasRenderingContext2D, gait: number, breath: number, t: number) => void>>} */
const PAINTERS = Object.freeze({
  deer: drawDeer, fox: drawFox, boar: drawBoar, bear: drawBear, hare: drawHare,
  squirrel: drawSquirrel, owl: drawOwl, beaver: drawBeaver, sheep: drawSheep, hedgehog: drawHedgehog,
});
