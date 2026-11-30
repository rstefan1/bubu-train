/**
 * @file Forest animals drawn in the style of the game (flat colours, round
 * shapes, a darker belly and a shine in the eye): a red deer with antlers,
 * a fox with its bushy tail, a wild boar with its tusks.
 *
 * Every animal looks left, stands with its feet on (0, 0) and is about
 * `size` wide; it breathes and looks around a little while standing, and
 * its legs swing while it runs.
 */

import { fillCircle } from './shapes.js';

/** @typedef {'deer' | 'fox' | 'boar'} AnimalKind */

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
  if (kind === 'deer') drawDeer(c, gait, breath, t);
  else if (kind === 'fox') drawFox(c, gait, breath, t);
  else drawBoar(c, gait, breath, t);
  c.restore();
}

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
    c.roundRect(-width / 2, 0, width, -top, width / 2);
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
