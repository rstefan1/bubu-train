/**
 * @file Small pictures drawn in code, in place of emoji.
 *
 * Emoji look different on every system, and on some (an old Windows, a
 * browser without a colour emoji font) they are missing and show as empty
 * boxes. So every emoji the games put on screen has a drawing here, made of
 * a few flat shapes in a 24 × 24 box, used in two ways:
 *
 *   - in the page: withIcons() turns a text into text and <svg> pictures
 *     (el() and setText() of dom.js use it, iconizeTree() fixes the
 *     pictures written in the HTML files);
 *   - on the canvas: drawIcon() and fillTextIcons() draw the same shapes.
 *
 * An emoji without a drawing stays as it was (text), so a missing drawing
 * never hides anything. Plain symbols that every font has (★ ✔ ✓ ✗ ♪ ♫ ▶
 * and the arrows ← →) stay text.
 *
 * A layer is [fill, path] or [stroke, path, width]; 'cur' is the colour of
 * the text around (currentColor in the page, the fillStyle on the canvas),
 * for the pictures of the buttons (sound, full screen, arrows…).
 * A fourth item 'evenodd' cuts the inner shapes out (holes).
 */

/** @typedef {[string, string] | [string, string, number] | [string, string, number, 'evenodd']} Layer */

/* ------------------------------------------------------------ shape helpers */

/*
 * Every shape below is drawn clockwise, like R: shapes of one layer that
 * overlap then add up. (A circle drawn the other way round, in the same
 * path as a rectangle, cut a hole where they met: the bear's legs.)
 * Holes are made with 'evenodd', never by the direction of a shape.
 */

/** A circle. */
const C = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) =>
  `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
/** An ellipse. */
const E = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rx, /** @type {number} */ ry) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0Z`;
/** A rectangle, its corners rounded by r. */
function R(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, r = 0) {
  if (!r) return `M${x} ${y}h${w}v${h}h${-w}Z`;
  r = Math.min(r, w / 2, h / 2);
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}`
    + `h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}
/** A star with n points, outer radius r1, inner r2. */
function STAR(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r1, /** @type {number} */ r2, n = 5) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const r = i % 2 ? r2 : r1;
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * r).toFixed(2)} ${(y + Math.sin(a) * r).toFixed(2)}`;
  }
  return `${d}Z`;
}
/** A cog wheel with n teeth. */
function COG(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r1, /** @type {number} */ r2, n = 8) {
  let d = '';
  for (let i = 0; i < n * 4; i++) {
    const a = (i * Math.PI * 2) / (n * 4);
    const r = (i % 4 < 2) ? r1 : r2;
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * r).toFixed(2)} ${(y + Math.sin(a) * r).toFixed(2)}`;
  }
  return `${d}Z`;
}
/** A piece of a ring between radii r1 < r2, from angle a0 to a1 (degrees). */
function ARC(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r1, /** @type {number} */ r2, /** @type {number} */ a0, /** @type {number} */ a1) {
  const p = (/** @type {number} */ r, /** @type {number} */ a) =>
    `${(x + Math.cos((a * Math.PI) / 180) * r).toFixed(2)} ${(y + Math.sin((a * Math.PI) / 180) * r).toFixed(2)}`;
  return `M${p(r2, a0)}A${r2} ${r2} 0 0 1 ${p(r2, a1)}L${p(r1, a1)}A${r1} ${r1} 0 0 0 ${p(r1, a0)}Z`;
}

/* ------------------------------------------------------------ the drawings */

const SKIN = '#f3c7a0';
const EYE = '#3b2412';
const GLASS = '#bfe6fb';

/** A child's or a grown-up's head and shoulders (for 👧 👦 🧒 👩 👩‍🏫). */
function person(/** @type {string} */ hair, /** @type {string} */ shirt, /** @type {Layer[]} */ extra = [], /** @type {Layer[]} */ back = []) {
  return [
    ...back,
    [shirt, 'M4.5 23a7.5 5.5 0 0 1 15 0Z'],
    [SKIN, C(12, 11, 5.5)],
    ...extra,
    [EYE, C(10, 11.6, 0.75)],
    [EYE, C(14, 11.6, 0.75)],
    ['#b5543a', 'M10.2 14.2q1.8 1.3 3.6 0', 0.9],
    [hair, 'M6.4 10.5C6 4.2 18 4.2 17.6 10.5C16 8.4 14 7.8 12 8.2C10 7.8 8 8.4 6.4 10.5Z'],
  ];
}

/** The steam locomotive. */
const LOCO = /** @type {Layer[]} */ ([
  ['#d7372d', R(2.5, 9, 13, 8.5, 1.5)],
  ['#b52a22', R(13, 4.5, 8.5, 13, 1.2)],
  ['#3a3d42', R(4.5, 4, 3.4, 5.5, 0.6)],
  [GLASS, R(15, 6.5, 4.5, 4, 0.8)],
  ['#3a3d42', R(1.5, 16.5, 21, 2, 1)],
  ['#3a3d42', C(6.5, 19.5, 2.8)],
  ['#3a3d42', C(12.5, 19.5, 2.8)],
  ['#3a3d42', C(18.5, 19.8, 2.3)],
  ['#c9ced6', C(6.5, 19.5, 1)],
  ['#c9ced6', C(12.5, 19.5, 1)],
  ['#c9ced6', C(18.5, 19.8, 0.8)],
]);

const CAMERA = /** @type {Layer[]} */ ([
  ['#4a4f57', R(8, 4, 8, 4.5, 1.2)],
  ['#4a4f57', R(2, 7, 20, 13.5, 2.6)],
  ['#cfd6dd', C(12, 13.6, 4.6)],
  ['#2a2e33', C(12, 13.6, 2.7)],
  ['#ffffff', C(11, 12.6, 0.8)],
  ['#ffcf3f', R(17, 9, 3, 2, 0.6)],
]);

const MAGNIFIER = /** @type {Layer[]} */ ([
  [GLASS, C(10, 10, 6)],
  ['#4a4f57', C(10, 10, 6.4), 2.4],
  ['#4a4f57', 'M14.8 14.8L21 21', 3.6],
]);

const CLOUD = 'M6.5 19a4.5 4.5 0 0 1-.6-9a6 6 0 0 1 11.6-1.4a4.5 4.5 0 0 1 .5 10.4Z';
const RAIN_CLOUD = 'M6.5 14a4.5 4.5 0 0 1-.6-9a6 6 0 0 1 11.6-1.4a4.5 4.5 0 0 1 .5 10.4Z';
const PINE = 'M12 1.5L18 9h-3l5 6h-4l5 5.5H3L8 15H4l5-6H6Z';
const MOUNTAIN = 'M1 21L9 6l4 6l3-4l7 13Z';
const LOG = /** @type {Layer[]} */ ([
  ['#a8713f', R(4.5, 8, 14, 9)],
  ['#8a5a33', E(4.5, 12.5, 3.2, 4.5)],
  ['#e3c08a', E(18.5, 12.5, 3.2, 4.5)],
  ['#a8713f', E(18.5, 12.5, 1.6, 2.4), 1],
  ['#7a4f2a', 'M8 10.6h6M9 14.6h6.5', 0.9],
]);

/** @type {Record<string, Layer[]>} */
const ICONS = {
  // ---- vehicles and the way
  '🚂': LOCO,
  '🚃': [
    ['#2f6fc4', R(2.5, 5.5, 19, 11.5, 2)],
    [GLASS, R(4.5, 7.5, 4, 4, 0.8)],
    [GLASS, R(10, 7.5, 4, 4, 0.8)],
    [GLASS, R(15.5, 7.5, 4, 4, 0.8)],
    ['#22549a', R(2.5, 13.5, 19, 1.5)],
    ['#3a3d42', C(7, 19, 2.3)],
    ['#3a3d42', C(17, 19, 2.3)],
  ],
  '🚆': [
    ['#d7372d', R(5, 2.5, 14, 16.5, 4)],
    [GLASS, R(7, 4.5, 10, 6, 1.6)],
    ['#ffe08a', C(8.6, 15, 1.4)],
    ['#ffe08a', C(15.4, 15, 1.4)],
    ['#5f6670', 'M7.5 19.5L5.5 22.5M16.5 19.5l2 3', 1.6],
  ],
  '🚡': [
    ['#5f6670', 'M1 6L23 3', 1.3],
    ['#5f6670', 'M12 4.5V9', 1.3],
    ['#d7372d', R(6, 9, 12, 11, 2.2)],
    [GLASS, R(8, 11, 8, 4.5, 1)],
  ],
  '🚲': [
    ['#3a3d42', C(6, 16, 4), 1.8],
    ['#3a3d42', C(18, 16, 4), 1.8],
    ['#e53935', 'M6 16L10 9h6l2 7M10 9l2 7l4-7M12 16H6', 1.7],
    ['#3a3d42', 'M8.5 7H11M15 6.5L16 9M14.5 6.5h2', 1.8],
  ],
  '⛵': [
    ['#5a3a1e', 'M12 2V16', 1.2],
    ['#fffaf0', 'M12.7 3L20 14h-7.3Z'],
    ['#e53935', 'M11.3 5L5 14h6.3Z'],
    ['#8a5a33', 'M3 16h18l-3 4H6Z'],
    ['#3f9be0', 'M2 21.6q2.5-1.5 5 0t5 0t5 0t5 0', 1.4],
  ],
  '🛷': [
    ['#c62828', R(4, 10.5, 15, 3.6, 1)],
    ['#6b7580', 'M7 14v4M16 14v4', 1.5],
    ['#6b7580', 'M2 18h17q3 0 3-3', 1.8],
  ],
  '🚀': [
    ['#e53935', 'M8 13l-4 5l4.5-1ZM16 13l4 5l-4.5-1Z'],
    ['#ff9800', 'M9.5 16h5L12 22Z'],
    ['#d5dce3', 'M12 2c4 3 5 8 4 14H8C7 10 8 5 12 2Z'],
    ['#3f9be0', C(12, 9, 2)],
  ],
  '🛞': [
    ['#3a3d42', C(12, 12, 10)],
    ['#9aa3ad', C(12, 12, 6)],
    ['#5f6670', C(12, 12, 2.4)],
  ],
  '🚦': [
    ['#3a3d42', R(7, 2, 10, 20, 3)],
    ['#e53935', C(12, 6.5, 2.3)],
    ['#ffc928', C(12, 12, 2.3)],
    ['#2e9d57', C(12, 17.5, 2.3)],
  ],
  '⛽': [
    ['#3a3d42', 'M15 8h2a2 2 0 0 1 2 2v7a1.5 1.5 0 0 0 3 0V8l-2-3', 1.6],
    ['#e53935', R(4, 3, 11, 18, 1.5)],
    ['#fffaf0', R(6, 5, 7, 5, 1)],
    ['#b71c1c', R(3, 20, 13, 2.6, 1)],
  ],
  '🌉': [
    ['#b8a48a', 'M1 10H23V22H20V16.5A3.25 3.25 0 0 0 13.5 16.5V22H10.5V16.5A3.25 3.25 0 0 0 4 16.5V22H1Z'],
    ['#7a4f2a', R(0.5, 8, 23, 2.6)],
  ],
  '🪧': [
    ['#8a5a33', R(10.8, 10, 2.4, 13)],
    ['#c48a4a', R(3, 3, 18, 9, 1.5)],
    ['#fffaf0', 'M6.5 6.4h11M6.5 9h7', 1.3],
  ],
  '🗺': [
    ['#e9d4a8', 'M2 5l6-2l8 2l6-2v16l-6 2l-8-2l-6 2Z'],
    ['#f6e9c8', 'M8 3l8 2v16l-8-2Z'],
    ['#e53935', 'M4 16q4-6 8-2t8-6', 1.3],
  ],
  '🏠': [
    ['#f2e6cf', R(5, 11, 14, 10.5)],
    ['#d7372d', 'M2 12.5L12 3.5l10 9Z'],
    ['#8a5a33', R(10, 14.5, 4, 7)],
    [GLASS, R(15, 13.5, 2.8, 2.8, 0.4)],
  ],
  '🏫': [
    ['#e0a26a', R(3, 10, 18, 12)],
    ['#b53c2e', 'M1.5 11L12 4l10.5 7Z'],
    ['#7a4f2a', R(10, 15, 4, 7)],
    [GLASS, R(5, 13, 3, 3)],
    [GLASS, R(16, 13, 3, 3)],
    ['#5f6670', 'M12 4.5V1', 1],
    ['#e53935', 'M12 1h3l-1 1l1 1h-3Z'],
  ],
  '🏙': [
    ['#7d8aa0', R(2, 9, 6, 13)],
    ['#5f6b80', R(8, 4, 7, 18)],
    ['#8a96aa', R(15, 11, 7, 11)],
    ['#ffe08a', `${R(10, 7, 1.5, 1.5)}${R(12.5, 7, 1.5, 1.5)}${R(10, 11, 1.5, 1.5)}${R(12.5, 11, 1.5, 1.5)}${R(10, 15, 1.5, 1.5)}${R(12.5, 15, 1.5, 1.5)}${R(4, 12, 1.5, 1.5)}${R(4, 16, 1.5, 1.5)}${R(17.5, 14, 1.5, 1.5)}${R(17.5, 18, 1.5, 1.5)}`],
  ],
  '⛺': [
    ['#e8892a', 'M12 3l10 18H2Z'],
    ['#8a4b1f', 'M12 9l4 12H8Z'],
    ['#5a3a1e', 'M12 1.5V4', 1.1],
    ['#6b8e3a', 'M1 21.5h22', 1.5],
  ],

  // ---- nature and the weather
  '🌲': [['#2f7a46', PINE], ['#8a5a33', R(10.5, 20.5, 3, 3)]],
  '🎄': [
    ['#2e8b4f', PINE],
    ['#8a5a33', R(10.5, 20.5, 3, 3)],
    ['#e53935', C(9, 13.5, 1.1)],
    ['#e53935', C(15, 17.5, 1.1)],
    ['#ffcf3f', C(13.5, 10.5, 1)],
    ['#ffcf3f', C(8.5, 18, 1)],
    ['#ffcf3f', STAR(12, 2.6, 2.6, 1.1)],
  ],
  '🌿': [
    ['#2e7d32', 'M12 22C12 15 14 9 19 3', 1.5],
    ['#43a047', 'M12.5 16C8 16 5 13 4 10c4 0 7 2 8.5 6ZM13.5 12c.5-4 3.5-6 7-5.5c-1.5 3.5-4 5-7 5.5ZM12.3 19c3.2-.5 6.2-3 7.2-6c-3.5 0-6 2.5-7.2 6Z'],
  ],
  '🌷': [
    ['#2e7d32', 'M12 12V22', 1.6],
    ['#43a047', 'M12 20c-4-1-6-4-6-7c3 1 5 3 6 7Z'],
    ['#e8649a', 'M7 5l2.5 2.5L12 3.5l2.5 4L17 5v5a5 5 0 0 1-10 0Z'],
  ],
  '🍂': [
    ['#e0892a', 'M4 20C3 10 10 4 20 4c0 10-6 17-16 16Z'],
    ['#a8561c', 'M4 20L15 9M8 16v-5M11 13l3 1', 1.2],
  ],
  '🍄': [
    ['#f2e6cf', 'M8.5 13h7l.5 8a2 2 0 0 1-2 1.5h-4A2 2 0 0 1 8 21Z'],
    ['#e53935', 'M2 13.5C2 5 22 5 22 13.5Z'],
    ['#ffffff', `${C(7, 10, 1.3)}${C(12, 7.6, 1.5)}${C(17, 10, 1.3)}`],
  ],
  '🪨': [
    ['#8d8f94', 'M3 19l2-8l5-4l6 1l4 4l1 7Z'],
    ['#a7a9ad', 'M10 7l2 6l-7-2Z'],
    ['#75777c', 'M12 13l8-1l1 7h-7Z'],
  ],
  '🪵': LOG,
  '🏔': [
    ['#7d8aa0', MOUNTAIN],
    ['#ffffff', 'M9 6L6.4 11l1.6-1l1.5 1.5l1.5-1.5l.6-.7ZM16 8l-1.6 3l1.6-.7l1.6.7Z'],
  ],
  '⛰': [
    ['#9a8c78', MOUNTAIN],
    ['#7d705e', 'M9 6l4 6l-1.5 9H9ZM16 8l7 13h-5Z'],
  ],
  '🕳': [['#3b2a1e', E(12, 15, 10, 4.6)], ['#120c08', E(12, 14.6, 7.5, 3)]],
  '☀': [
    ['#ffb300', 'M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1', 2],
    ['#ffc928', C(12, 12, 5.2)],
  ],
  '☁': [['#aebccb', CLOUD], ['#d3dce5', 'M7 17.5a3 3 0 0 1-.4-6a4.5 4.5 0 0 1 8.6-1Z']],
  '🌧': [
    ['#9aa8b8', RAIN_CLOUD],
    ['#3f9be0', 'M8 17l-1 3.5M12 17l-1 3.5M16 17l-1 3.5', 1.7],
  ],
  '⛈': [
    ['#7d8aa0', RAIN_CLOUD],
    ['#ffc928', 'M13 13l-4 6h3l-1.5 4L16 16h-3l1.5-3Z'],
  ],
  '🌫': [['#9aa8b8', 'M3 7h14M6 11h15M3 15h13M7 19h13', 2]],
  '❄': [
    ['#4aa8e8', 'M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10', 2],
    ['#4aa8e8', 'M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.6 10.6L7 9.7l-.9-3.4M20.4 13.4L17 14.3l.9 3.4M3.6 13.4L7 14.3l-.9 3.4M20.4 10.6L17 9.7l.9-3.4', 1.4],
  ],
  '💧': [
    ['#3f9be0', 'M12 2s-7 8-7 13a7 7 0 0 0 14 0c0-5-7-13-7-13Z'],
    ['#bfe6fb', E(9.4, 15, 1.3, 2.3)],
  ],
  '⚡': [['#ffc928', 'M14 2L5 13h6l-2 9l10-12h-6l2-8Z']],
  '🔥': [
    ['#ff7a1a', 'M12 2c2 4 7 6 7 12a7 7 0 0 1-14 0c0-4 3-5 3-9c2 2 2 4 3 5c1-3 0-6 1-8Z'],
    ['#ffd54a', 'M12 11c1 2 3.5 3 3.5 5.5a3.5 3.5 0 0 1-7 0c0-2 1.5-3 1.5-4.5c1 1 1.5 1 2-1Z'],
  ],

  // ---- animals
  '🦌': [
    ['#8a5530', 'M8 15v6M10 15v6M14 15v6M16 15v6', 1.5],
    ['#a0673a', E(12, 13, 6, 3.6)],
    ['#a0673a', 'M15.5 12L18 6l3 1l-2 2l-1 4.5Z'],
    ['#7a4f2a', 'M18.5 6L17 2M17.6 4L16 3.4M19.5 6.2L21 2.5M20.4 4.3L22 4', 1.1],
    ['#f2e6cf', C(6.3, 11.6, 1)],
  ],
  '🦊': [
    ['#3b2a1e', 'M8 16.5V21M10 16.5V21M13 16.5V21M15 16.5V21', 1.4],
    ['#e07a2a', 'M5 13C1 12 1 17 3 18c1-1 2-2 3-3Z'],
    ['#ffffff', C(2.7, 17, 1.3)],
    ['#e07a2a', E(11, 14, 6, 3.5)],
    ['#e07a2a', 'M15.5 13L22 11l-4-3l-1-2l-1 2.5L15 7l-.5 3Z'],
    ['#ffffff', 'M19 10.4l3 .6l-2.5 1Z'],
  ],
  '🐗': [
    ['#3b2a1e', 'M7 17v4M9.5 18v3M13 18v3M15.5 17v4', 1.7],
    ['#5a4636', E(11, 14, 7, 4.6)],
    ['#5a4636', 'M16 10l6 3l-.5 3L16 17Z'],
    ['#3b2a1e', 'M16 10l1-2.5l1.5 3Z'],
    ['#d79a8a', R(21, 13, 1.8, 2.6, 0.5)],
    ['#ffffff', 'M20.5 15.5q1 1 0 2', 1],
    ['#3b2a1e', 'M7 10q4-2 9 0', 1.2],
    ['#111111', C(18.5, 12.5, 0.6)],
  ],
  '🐇': [
    ['#a08c72', E(12, 19.5, 3, 1)],
    ['#b8a48a', E(10, 15, 6, 4.5)],
    ['#b8a48a', C(16, 11, 3.2)],
    ['#b8a48a', 'M15 9l-1.5-7l2.3.5l.7 6ZM17 9l1-7l1.8 1l-1.6 6Z'],
    ['#f2ede4', C(4, 13.5, 1.6)],
    ['#111111', C(17.2, 10.5, 0.6)],
  ],
  '🐻': [
    ['#6b4a2e', `${E(11, 14, 8, 5)}${R(5, 16, 3, 5, 1)}${R(9, 17, 3, 4, 1)}${R(14, 17, 3, 4, 1)}${R(17, 16, 3, 5, 1)}${C(18, 10, 4)}${C(16.5, 6.5, 1.4)}`],
    ['#a0784e', E(21.2, 11, 1.8, 1.3)],
    ['#111111', `${C(22.6, 10.7, 0.6)}${C(18.8, 9, 0.6)}`],
  ],
  '🐢': [
    ['#8fbf5a', `${C(21.5, 15, 2)}${E(6, 17.5, 1.6, 1.2)}${E(17, 17.5, 1.6, 1.2)}`],
    ['#2e8b4f', 'M3 16a9 8 0 0 1 18 0Z'],
    ['#1d6e3b', 'M8 9.5L9.5 16M16 9.5L14.5 16M4 13h16', 1],
    ['#8fbf5a', R(3, 15.5, 18, 1.5)],
    ['#111111', C(22, 14.4, 0.4)],
  ],
  '🐦': [
    ['#c79a1c', 'M10 18v3M13 18v3', 1],
    ['#2c6fae', 'M4 12L1 10l.5 4Z'],
    ['#3f8fd9', E(11, 13, 7, 5)],
    ['#ffd54a', E(11, 15, 5, 3)],
    ['#3f8fd9', C(16, 9, 3.5)],
    ['#e0a800', 'M19 9l3.5.8l-3.5 1Z'],
    ['#2c6fae', 'M6 11q5-2 8 2q-4 2-8-2Z'],
    ['#111111', C(17, 8.3, 0.7)],
  ],
  '🦇': [
    ['#4a3f5c', 'M12 9c1 0 1.5-1 2-2l.5 2c2.5-1 5.5-1 8.5 1c-3 0-4 2-4 4c-2-1.5-4-1-5 1c-1-1-1.5-1-2-1s-1 0-2 1c-1-2-3-2.5-5-1c0-2-1-4-4-4c3-2 6-2 8.5-1l.5-2c.5 1 1 2 2 2Z'],
    ['#ffd54a', `${C(11.2, 10.5, 0.5)}${C(12.8, 10.5, 0.5)}`],
  ],
  '🐹': [
    ['#a0784e', `${E(12, 15, 7, 6)}${C(12, 8, 4.5)}`],
    ['#7a5a38', `${C(8.5, 4.8, 1.2)}${C(15.5, 4.8, 1.2)}`],
    ['#c9a77a', E(12, 16, 4, 4.5)],
    ['#e6cfa8', E(12, 9.6, 2.2, 1.6)],
    ['#7a5a38', `${E(10, 12, 1.2, 0.9)}${E(14, 12, 1.2, 0.9)}`],
    ['#111111', `${C(10.3, 7.2, 0.6)}${C(13.7, 7.2, 0.6)}${C(12, 8.8, 0.6)}`],
  ],
  '🐑': [
    ['#3b3632', 'M8 17v4M11 18v3M14 18v3M16.5 17v4', 1.6],
    ['#cfc8b8', `${C(8, 12, 4.7)}${C(12, 10, 5.2)}${C(16, 12, 4.7)}${C(12, 14, 5.2)}`],
    ['#f6f3ea', `${C(8, 12, 4)}${C(12, 10, 4.5)}${C(16, 12, 4)}${C(12, 14, 4.5)}`],
    ['#3b3632', `${E(19.5, 12, 2.6, 3.2)}${E(18, 10, 1.5, 0.8)}`],
    ['#ffffff', C(20.2, 11.4, 0.5)],
  ],
  '🐝': [
    ['rgba(225,240,255,0.95)', `${E(10, 7, 3, 4.5)}${E(14.5, 7, 3, 4.5)}`],
    ['#ffc107', E(12, 14, 7.5, 5.5)],
    ['#3e2723', 'M9 9h2.4v10H9ZM13 8.6h2.4v10.8H13Z'],
    ['#3e2723', C(19.5, 13.5, 2.6)],
  ],
  '🐕': [
    ['#efe7d6', 'M7 15v6M9.5 15v6M16 15v6M18.5 15v6', 2],
    ['#7b4a26', `${E(13, 13, 7.5, 3.8)}${C(5.5, 9.5, 3.4)}`],
    ['#7b4a26', 'M20 12q3-1 3-5', 1.8],
    ['#5a3418', E(7, 8, 1.4, 2.6)],
    ['#efe7d6', E(3.4, 10.8, 2, 1.4)],
    ['#111111', `${C(2.4, 10.4, 0.8)}${C(5, 8.8, 0.6)}`],
  ],
  '🐾': [['#8a5a33', `${E(12, 16.2, 4.8, 4.2)}${E(6, 10.2, 2.1, 2.7)}${E(9.9, 6.6, 2.1, 2.7)}${E(14.1, 6.6, 2.1, 2.7)}${E(18, 10.2, 2.1, 2.7)}`]],

  // ---- people
  '👧': person('#6b3f22', '#e8649a', [], [['#6b3f22', `${C(4.6, 13, 2)}${C(19.4, 13, 2)}`]]),
  '👦': person('#3b2412', '#2f6fc4'),
  '🧒': person('#a0673a', '#2e9d57'),
  '👩': person('#3b2412', '#d7372d', [], [['#3b2412', `${C(12, 10, 6.6)}${C(12, 3.6, 2.2)}`]]),
  '👩‍🏫': person('#3b2412', '#8a4fc2', [['#1b2440', `${C(10, 11.6, 1.7)}${C(14, 11.6, 1.7)}M11.7 11.6h.6`, 0.8]], [['#3b2412', `${C(12, 10, 6.6)}${C(12, 3.6, 2.2)}`]]),
  '👷': [
    ['#e8892a', 'M4 23a8 6 0 0 1 16 0Z'],
    ['#ffffff', 'M6 21.6h12', 1],
    [SKIN, C(12, 14, 5)],
    [EYE, `${C(10, 14, 0.7)}${C(14, 14, 0.7)}`],
    ['#b5543a', 'M10.5 16.5q1.5 1 3 0', 0.8],
    ['#ffc928', 'M5 10a7 7 0 0 1 14 0Z'],
    ['#e0a800', R(4, 9.5, 16, 2, 1)],
  ],
  '✋': [
    [SKIN, `${R(6, 5, 3, 9, 1.5)}${R(9.2, 3, 3, 10, 1.5)}${R(12.4, 3.5, 3, 10, 1.5)}${R(15.6, 6, 3, 9, 1.5)}${R(6, 10, 12.6, 11, 4.5)}M6.6 13L3.6 10.5a1.6 1.6 0 0 0-2 2.4L6 18Z`],
  ],
  '👀': [
    ['#ffffff', `${E(7.5, 12, 4.5, 6)}${E(16.5, 12, 4.5, 6)}`],
    ['#1b2440', `${E(7.5, 12, 4.5, 6)}${E(16.5, 12, 4.5, 6)}`, 1],
    ['#1b2440', `${C(8.6, 13, 2.2)}${C(17.6, 13, 2.2)}`],
  ],
  '🐟': [
    ['#4fa3d9', 'M16 12l6-5v10Z'],
    ['#4fa3d9', E(10.5, 12, 8, 5)],
    ['#ffffff', C(6.5, 11, 1.4)],
    ['#111111', C(6.3, 11, 0.7)],
  ],
  '🐬': [
    // a dolphin leaping: the curved body, its fin, the tail, a pale belly and the eye
    ['#5f7d95', 'M21 9.5C17 5.5 10 5 5.5 8.5L2 6.5L3.2 10.6L1.5 14.5L5.6 12.6C9.5 15 15 14.5 19 11.5L22.5 11Z'],
    ['#4e6a80', 'M11 6.6L9.5 2.8L13.6 6.4Z'],
    ['#d8e3ea', 'M19 11.5C15 13.8 10 14 6.5 12.4C10 12.6 14.5 12.2 19 11.5Z'],
    ['#1d2733', C(17.4, 9.2, 0.8)],
  ],
  '🪁': [
    ['#e53935', 'M12 2L5 9.5L12 12Z'],
    ['#fdd835', 'M12 2L19 9.5L12 12Z'],
    ['#1e88e5', 'M5 9.5L12 21L12 12Z'],
    ['#43a047', 'M19 9.5L12 21L12 12Z'],
    ['#5d4037', 'M12 21q2 1 1 3', 1.2],
  ],
  '🥚': [
    ['#efe2c8', 'M12 2.5c4.2 0 7.2 6.6 7.2 11.6a7.2 7.2 0 0 1-14.4 0C4.8 9.1 7.8 2.5 12 2.5Z'],
    ['#fdf8ec', 'M12 3.6c3.6 0 6.1 6 6.1 10.4a6.1 6.1 0 0 1-12.2 0C5.9 9.6 8.4 3.6 12 3.6Z'],
    ['#d32f2f', 'M6.2 13.5q2.9-2 5.8 0t5.8 0', 1.6],
    ['#ffffff', E(9.4, 8.6, 1.1, 2)],
  ],
  '🌈': [
    ['#e53935', 'M3 19a9 9 0 0 1 18 0', 2.2],
    ['#fbc02d', 'M5.4 19a6.6 6.6 0 0 1 13.2 0', 2.2],
    ['#43a047', 'M7.8 19a4.2 4.2 0 0 1 8.4 0', 2.2],
    ['#1e88e5', 'M10.1 19a1.9 1.9 0 0 1 3.8 0', 2.2],
  ],
  '🪺': [
    ['#8d6e63', 'M3 12h18c0 5-4 8.5-9 8.5S3 17 3 12Z'],
    ['#6d4c41', 'M4 13.5h16M5 16h14', 1.2],
    ['#f3e9d6', `${E(9, 10.5, 2.4, 3)}${E(14.5, 10.5, 2.4, 3)}`],
  ],
  '❤': [['#e53950', 'M12 21C5 16 2 12 2 8.5A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 10 2.5C22 12 19 16 12 21Z']],

  // ---- things
  '⭐': [['#ffc928', STAR(12, 12.8, 10.5, 4.4)], ['#e0a800', STAR(12, 12.8, 10.5, 4.4), 0.8]],
  '🪙': [['#e0a800', C(12, 12, 9.8)], ['#ffcf3f', C(12, 12, 7.6)], ['#e0a800', STAR(12, 12.4, 4.2, 1.8)]],
  '🔔': [
    ['#ffc928', 'M12 3c-4 0-6 3-6 7v4l-2 3h16l-2-3v-4c0-4-2-7-6-7Z'],
    ['#c79a1c', `${C(12, 19.6, 2)}${C(12, 2.6, 1.3)}`],
  ],
  '🎁': [
    ['#d7372d', R(3, 10, 18, 12, 1)],
    ['#b52a22', R(2, 7, 20, 4, 1)],
    ['#ffcf3f', `${R(10.5, 7, 3, 15)}M12 7C9 2 5 4 8 7ZM12 7c3-5 7-3 4 0Z`],
  ],
  '🎀': [
    ['#d84b85', 'M11 12L8 21l2.5-1l1.5-7ZM13 12l3 9l-2.5-1l-1.5-7Z'],
    ['#e8649a', 'M12 11C8 5 2 6 3 11c-1 5 5 6 9 0ZM12 11c4-6 10-5 9 0c1 5-5 6-9 0Z'],
    ['#c43d76', C(12, 11, 2)],
  ],
  '🎉': [
    ['#ffc928', 'M3 21l5-12l7 7Z'],
    ['#e0472e', 'M5.5 15.5L9 18.5M7 12l5 4.5', 1.2],
    ['#2f6fc4', 'M11 7q1-3 3-3M15 11q3-1 4 1', 1.3],
    ['#e53935', C(14, 5, 1.2)],
    ['#2f6fc4', C(19.5, 8.5, 1.2)],
    ['#2e9d57', R(17, 2.5, 2.2, 2.2)],
    ['#e8649a', C(20, 14.5, 1.1)],
  ],
  '🎆': [
    ['#ff5c5c', 'M12 9V2M12 9l7-4M12 9l-7 7', 1.7],
    ['#ffc928', 'M12 9l9 2M12 9l-6-6M12 9l3 9', 1.7],
    ['#4aa8e8', 'M12 9l-9 2M12 9l6 7M12 9l-1 10', 1.7],
    ['#ffcf3f', C(12, 9, 1.8)],
  ],
  '🧨': [
    ['#6b4a2e', 'M10 8q1-4 5-4', 1.2],
    ['#e53935', R(6, 8, 8, 14, 1.5)],
    ['#ffc928', `${R(6, 11, 8, 1.6)}${R(6, 18, 8, 1.6)}`],
    ['#ffb300', STAR(16.5, 3.6, 3, 1.1)],
  ],
  '🎯': [
    ['#d7372d', C(12, 12, 10)],
    ['#ffffff', C(12, 12, 7)],
    ['#d7372d', C(12, 12, 4.4)],
    ['#ffffff', C(12, 12, 1.9)],
  ],
  '✨': [['#ffc928', 'M10 2q1 7 8 8q-7 1-8 8q-1-7-8-8q7-1 8-8ZM19 13q.5 3 3 3.5q-2.5.5-3 3.5q-.5-3-3-3.5q2.5-.5 3-3.5ZM18 2q.4 2 2 2.4q-1.6.4-2 2.4q-.4-2-2-2.4q1.6-.4 2-2.4Z']],
  '🎨': [
    ['#e9c48a', 'M12 2C6 2 2 6.5 2 12c0 5 4 9 9 9c1.5 0 2-1 2-2c0-1.5-1-2 0-3s3-.5 5-.5c2.5 0 4-2 4-4.5C22 6 17.5 2 12 2Z'],
    ['#e53935', C(7, 11, 1.8)],
    ['#f2c230', C(9, 6.5, 1.8)],
    ['#2e9d57', C(14.5, 6, 1.8)],
    ['#2f6fc4', C(18, 10, 1.8)],
  ],
  '🔨': [
    ['#a8713f', 'M6 21L14 10', 3],
    ['#6b7580', 'M9 6l6-4l5 7l-6 4Z'],
  ],
  '🔧': [['#9aa3ad', 'M15 2a5 5 0 0 0-4.6 7L3 16.4a2.1 2.1 0 0 0 3 3l7.4-7.4A5 5 0 0 0 20.5 7.5L17.5 10L14 9.5L13.5 6L16.5 3Z']],
  '🪓': [
    ['#a8713f', 'M6 22L16 4', 2.6],
    ['#9aa3ad', 'M13 3l7 3q1 5-3 6l-2-4Z'],
  ],
  '⚙': [['#8a96aa', `${COG(12, 12, 10.5, 8, 8)}${C(12, 12, 3)}`, 0, 'evenodd']],
  '🔗': [['#6b7580', 'M10 14l-2 2a3.5 3.5 0 0 1-5-5l3-3a3.5 3.5 0 0 1 5 0M14 10l2-2a3.5 3.5 0 0 1 5 5l-3 3a3.5 3.5 0 0 1-5 0M9 15l6-6', 2.4]],
  '🔒': [
    ['#6b7580', 'M7.5 11V8a4.5 4.5 0 0 1 9 0v3', 2.4],
    ['#ffc928', R(5, 11, 14, 11, 2)],
    ['#7a5a00', `${C(12, 15.5, 1.6)}${R(11.3, 16, 1.4, 3)}`],
  ],
  '📏': [
    ['#ffcf3f', 'M2 17L17 2l5 5L7 22Z'],
    ['#7a5a00', 'M6 13l2 2M9 10l1.5 1.5M12 7l2 2M15 4l1.5 1.5', 1],
  ],
  '🔦': [
    ['#4a4f57', R(2, 9, 12, 6, 1.5)],
    ['#6b7580', 'M14 7h4l3-2v14l-3-2h-4Z'],
    ['#ffe08a', R(20, 6.5, 1.6, 11, 0.6)],
    ['#ffcf3f', R(6, 8, 3, 1.6, 0.5)],
  ],
  '💡': [
    ['#ffd54a', C(12, 9, 7)],
    ['#fff3c4', E(9.5, 7, 1.2, 2)],
    ['#e09c00', 'M10 13l1-4l1 2l1-2l1 4', 1],
    ['#9aa3ad', R(9, 15, 6, 5, 1)],
    ['#6b7580', `M9 17h6M9 19h6`, 0.8],
    ['#6b7580', R(10.5, 20, 3, 2, 1)],
  ],
  '🕯': [
    ['#f6f1e2', R(8, 9, 8, 13, 1)],
    ['#d9cba9', R(8, 9, 8, 13, 1), 0.8],
    ['#3a3d42', 'M12 9V7', 1],
    ['#ffb300', 'M12 1.5c2.5 3 2 5.5 0 6c-2-.5-2.5-3 0-6Z'],
    ['#fff3c4', E(12, 5.6, 0.9, 1.4)],
  ],
  '📷': CAMERA,
  '📸': [...CAMERA, ['#ffcf3f', STAR(20, 3.6, 3.6, 1.4)]],
  '🔍': MAGNIFIER,
  '🔎': MAGNIFIER,
  '📖': [
    ['#2f6fc4', 'M1 6v15c4-1.5 7-1.5 11 0c4-1.5 7-1.5 11 0V6Z'],
    ['#fffaf0', 'M2 5.5c3.5-1 7-.8 9.5 1V19c-2.5-1.4-6-1.6-9.5-1ZM22 5.5c-3.5-1-7-.8-9.5 1V19c2.5-1.4 6-1.6 9.5-1Z'],
    ['#c9bea9', 'M4 9q3-.6 6 .3M4 12q3-.6 6 .3M14 9.3q3-.9 6-.3M14 12.3q3-.9 6-.3', 0.8],
  ],
  '📋': [
    ['#a8713f', R(4, 4, 16, 19, 2)],
    ['#fffaf0', R(6, 6, 12, 15, 1)],
    ['#6b7580', R(9, 2, 6, 4, 1.5)],
    ['#9aa3ad', 'M8 11h8M8 14h8M8 17h5', 1.2],
  ],
  '✏': [
    ['#ffc928', 'M3 21l1-5L16 4l4 4L8 20Z'],
    ['#e9c48a', 'M3 21l1-5l4 4Z'],
    ['#3a3d42', 'M3 21l.6-2.8l2.2 2.2Z'],
    ['#e8649a', 'M16 4l2-2l4 4l-2 2Z'],
  ],
  '✉': [
    ['#fffaf0', R(2, 5, 20, 14, 2)],
    ['#9aa3ad', R(2, 5, 20, 14, 2), 1],
    ['#9aa3ad', 'M2.5 6L12 13l9.5-7', 1.2],
  ],
  '📦': [
    ['#c48a4a', 'M3 8l9 4v10l-9-4Z'],
    ['#a8713f', 'M21 8l-9 4v10l9-4Z'],
    ['#d9a466', 'M3 8l9-4l9 4l-9 4Z'],
    ['#efdcb4', 'M7.5 6l9 4v4', 1.5],
  ],
  '📣': [
    ['#6b7580', R(7, 14, 3, 5, 1)],
    ['#d7372d', 'M3 10h4l11-6v16l-11-6H3Z'],
    ['#b52a22', R(2, 9, 5, 6, 1)],
    ['#6b7580', 'M20 9l2-1M20 15l2 1M20.5 12h2', 1.5],
  ],
  '📯': [
    ['#e0a800', 'M3 10h9l9-6v16l-9-6H3Z'],
    ['#c79a1c', `${R(1, 11, 3, 2)}${E(21, 12, 1.5, 8)}`],
  ],
  '🎺': [
    ['#e0a800', 'M5 13v3h8v-3', 1.4],
    ['#e0a800', R(3, 10, 12, 3, 1)],
    ['#ffc928', 'M14 11.5L22 6v11Z'],
    ['#c79a1c', `${R(7, 7, 1.5, 3)}${R(9.5, 7, 1.5, 3)}${R(12, 7, 1.5, 3)}${R(1, 10.7, 2.5, 1.6)}`],
  ],
  '🔖': [['#d7372d', 'M6 2h12v20l-6-5l-6 5Z']],
  '🗑': [
    ['#5f8f5f', 'M5 7h14l-1 15H6Z'],
    ['#4a7a4a', `${R(3.5, 4.5, 17, 2.5, 1)}${R(9.5, 2.5, 5, 2, 1)}`],
    ['#3f6b3f', 'M9.5 10v9M12 10v9M14.5 10v9', 1.2],
  ],
  '🎒': [
    ['#8a2a20', 'M9 6a3 3 0 0 1 6 0', 2],
    ['#d7372d', R(5, 6, 14, 16, 4)],
    ['#a82920', `${R(6, 5, 12, 6, 3)}${R(7.5, 14, 9, 6, 2)}`],
    ['#f2c230', R(10, 15.6, 4, 1.2, 0.6)],
  ],
  '🥾': [
    ['#8a5a33', 'M7 3h6v9l6 3a3 3 0 0 1 2 3v2H4V6a3 3 0 0 1 3-3Z'],
    ['#3b2a1e', R(4, 19, 17, 2.6, 1)],
    ['#f2e6cf', 'M8 7h4M8 10h4', 1.2],
  ],
  '👒': [
    ['#e9c48a', `${E(12, 16, 10.5, 3.5)}M6.5 16C6.5 8 17.5 8 17.5 16Z`],
    ['#e8649a', 'M6.8 13.5h10.4v2H6.8ZM15 14.5l4-2.5v5Z'],
  ],
  '🧤': [
    ['#e53935', 'M7 21V10a5 5 0 0 1 10 0v11ZM7 13c-3-1-4-4-2-5c1.5-.5 2.5 1.5 3 3Z'],
    ['#fffaf0', R(6.5, 18, 11, 4, 1)],
  ],
  '🧣': [
    ['#e53935', 'M5 6c4-2 10-2 14 0v4c-4-2-10-2-14 0ZM13 8h4l1 13h-4Z'],
    ['#fffaf0', `${R(13.5, 13, 4.2, 1.5)}${R(13.8, 17, 4.2, 1.5)}`],
    ['#e53935', 'M14.5 21v2M16 21v2M17.5 21v2', 1],
  ],
  '🧦': [
    ['#2f6fc4', 'M8 2h7v10l4 3a3 3 0 0 1-2 6l-8-4a3 3 0 0 1-1-2.5Z'],
    ['#fffaf0', R(8, 2, 7, 3)],
    ['#e53935', R(8, 7, 7, 1.8)],
  ],
  '🪥': [
    ['#3f9be0', 'M3 21L15 9', 3],
    ['#3f9be0', 'M14 8l5-5l2 2l-5 5Z'],
    ['#cfe9fb', 'M14 8l5-5l-1.5-1.5l-5 5Z'],
  ],
  '🩱': [['#3f9be0', 'M7 2h2v3c0 2 6 2 6 0V2h2v7c0 2-1 3-1 4l2 8c-3 0-5-2-6-4c-1 2-3 4-6 4l2-8c0-1-1-2-1-4Z']],
  '🛟': [
    ['#e53935', `${C(12, 12, 10)}${C(12, 12, 5)}`, 0, 'evenodd'],
    ['#fffaf0', `${ARC(12, 12, 5, 10, 25, 65)}${ARC(12, 12, 5, 10, 115, 155)}${ARC(12, 12, 5, 10, 205, 245)}${ARC(12, 12, 5, 10, 295, 335)}`],
  ],
  '⛱': [
    ['#6b7580', 'M12 3V21', 1.4],
    ['#e53935', 'M2 11a10 8 0 0 1 20 0q-2.5-1.5-5 0q-2.5-1.5-5 0q-2.5-1.5-5 0q-2.5-1.5-5 0Z'],
    ['#fffaf0', 'M12 3q-2 3-2.5 7.3Q11 10 12 11q1-1 2.5-.7Q14 6 12 3Z'],
    ['#e9c48a', 'M3 22q9-4 18 0Z'],
  ],
  '🩴': [
    ['#ffc928', 'M8 2c5-1 9 1 9 7c0 5-2 13-6 13s-5-7-5-13c0-4 0-6.5 2-7Z'],
    ['#e53935', 'M11.5 4L7 11M11.5 4L16 11', 1.6],
  ],
  '🕶': [
    ['#263238', 'M1.5 9h21v1.6h-1.3', 1.4],
    ['#263238', 'M2.5 10h8l-.6 4.2C9.6 16 8.4 17 6.5 17S3.4 16 3.1 14.2Z'],
    ['#263238', 'M13.5 10h8l-.6 4.2c-.3 1.8-1.5 2.8-3.4 2.8s-3.1-1-3.4-2.8Z'],
    ['#78909c', 'M4.5 11.2h3l-2.6 3.4ZM15.5 11.2h3l-2.6 3.4Z'],
  ],
  '🧴': [
    ['#ef6c00', R(10, 1.5, 4, 3, 0.8)],
    ['#ffffff', R(9.5, 4, 5, 2.5)],
    ['#ffb74d', 'M7 8.5q0-2 2-2h6q2 0 2 2V20q0 2.5-2.5 2.5h-5Q7 22.5 7 20Z'],
    ['#fff59d', C(12, 14, 2.6)],
  ],
  '⚓': [
    ['#90caf9', `${C(12, 4.5, 2.2)}${C(12, 4.5, 1)}`, 0, 'evenodd'],
    ['#90caf9', 'M12 7V21M7.5 10h9', 2],
    ['#90caf9', 'M3.5 13q1 7.5 8.5 8q7.5-.5 8.5-8', 2],
    ['#90caf9', 'M2 14.5l1.5-2.5l2 2.2ZM22 14.5l-1.5-2.5l-2 2.2Z'],
  ],
  '🍉': [
    ['#2e9d57', 'M2 9a10 10 0 0 0 20 0Z'],
    ['#e53950', 'M3.6 9a8.4 8.4 0 0 0 16.8 0Z'],
    ['#3b2412', `${E(8, 12, 0.6, 0.9)}${E(12, 14, 0.6, 0.9)}${E(16, 12, 0.6, 0.9)}${E(10, 10.5, 0.6, 0.9)}${E(14, 10.5, 0.6, 0.9)}`],
  ],
  '🍎': [
    ['#e53935', 'M12 7c-2-1.5-7-1.5-8 3c-1 5 2 11 5 11c1.2 0 2-.6 3-.6s1.8.6 3 .6c3 0 6-6 5-11c-1-4.5-6-4.5-8-3Z'],
    ['#6d4c41', 'M12 7.5q0-3 1.5-5', 1.4],
    ['#43a047', 'M13 5q3-3 6-1q-3 3-6 1Z'],
    ['#ffffff', E(8, 11, 1, 1.8)],
  ],
  '🍐': [
    ['#cddc39', 'M12 5c-2 0-2.5 2.5-3 4.5C8.5 12 5 13 5 17c0 3 3 5 7 5s7-2 7-5c0-4-3.5-5-4-7.5C14.5 7.5 14 5 12 5Z'],
    ['#6d4c41', 'M12 5.5q0-2.5 1-4', 1.4],
    ['#558b2f', 'M12.6 3.5q2.5-2 5-.6q-2.5 2.4-5 .6Z'],
  ],
  '🎃': [
    ['#ef6c00', E(12, 14, 9.5, 7.5)],
    ['#e65100', 'M12 7c-2.5 2-2.5 12 0 14M12 7c2.5 2 2.5 12 0 14M6.5 8.5c-2 3-2 8 0 11M17.5 8.5c2 3 2 8 0 11', 1],
    ['#558b2f', 'M11 7.5q0-3 2-5l1.4 1q-1.6 1.6-1.4 4Z'],
  ],
  '🍇': [
    ['#7b1fa2', `${C(9, 9, 2.6)}${C(14, 9, 2.6)}${C(11.5, 13, 2.6)}${C(7, 13, 2.4)}${C(16, 13, 2.4)}${C(9.3, 17, 2.4)}${C(13.8, 17, 2.4)}${C(11.5, 20.5, 2.2)}`],
    ['#6d4c41', 'M11.5 7V2.5', 1.4],
    ['#43a047', 'M12 4q4-3 7 0q-4 2.6-7 0Z'],
  ],
  '🍞': [
    ['#d9a24e', 'M3 11C3 6 21 6 21 11c0 2-1 2-1 3v6H4v-6c0-1-1-1-1-3Z'],
    ['#a8713f', 'M8 9l2 2M12 8.5l2 2M16 9l2 2', 1],
  ],
  '🥔': [
    ['#c49a5a', 'M4 14C3 9 9 6 14 7c6 .5 8 4 6.5 8C19 19 9 20.5 6 18c-1.2-1-1.8-2.4-2-4Z'],
    ['#9a7440', `${C(9, 11, 0.8)}${C(15, 10, 0.7)}${C(13, 15, 0.8)}${C(18, 14, 0.6)}`],
  ],
  '🧶': [
    ['#8a4fc2', C(12, 12, 9)],
    ['#b07ee0', 'M5 8q7 4 14-1M4 13q8 4 16-1M7 19q3-10 10-15M10 21q5-9 5-18', 1],
  ],
  '🪢': [['#c49a5a', 'M2 14c4 0 5-6 9-6s4 8 0 8s-3-6 2-6s5 4 9 4', 2.5]],
  '🧺': [
    ['#8a5a33', 'M6 10C6 3 18 3 18 10', 1.8],
    ['#3949ab', `${C(9, 9, 1.4)}${C(12, 8.5, 1.4)}${C(15, 9, 1.4)}`],
    ['#c48a4a', 'M3 10h18l-2 11H5Z'],
    ['#8a5a33', 'M4 14h16M4.6 17.5h14.8M9 10l.5 11M15 10l-.5 11', 1],
  ],
  '🏺': [
    ['#2a2522', 'M16 8q4 0 3.5 4', 1.6],
    ['#2a2522', 'M9 3h6v2c0 1-1 1.5-1 2.5c4 1.5 6 4.5 6 8c0 4-3.5 6.5-8 6.5s-8-2.5-8-6.5c0-3.5 2-6.5 6-8c0-1-1-1.5-1-2.5Z'],
    ['#7a736c', 'M6 14q6 3 12 0', 0.9],
  ],
  '🪞': [
    ['#8a5a33', R(7, 21, 10, 2, 1)],
    ['#a8713f', `${R(10.5, 17, 3, 4)}${E(12, 10, 7, 8.5)}`],
    [GLASS, E(12, 10, 5.3, 6.8)],
    ['#ffffff', 'M9 7l2-2M9.5 10l4-4', 1.2],
  ],
  '⛑': [
    ['#e53935', 'M3 15a9 9 0 0 1 18 0Z'],
    ['#b71c1c', R(2, 14.5, 20, 2.6, 1.3)],
    ['#ffffff', `${R(10.5, 7, 3, 6.5)}${R(8.5, 8.8, 7, 3)}`],
  ],
  '🔢': [
    ['#2f6fc4', R(2, 4, 20, 16, 3)],
    ['#ffffff', 'M5 9l1.5-1v8M10 9.5Q10.5 8 12 8q1.5 0 1.5 1.5q0 1.5-3.5 6.5h4M16.5 8.5q1-.5 2-.5q1.5 0 1.5 1.7q0 1.8-2 2.1q2.3.2 2.3 2.2q0 2-2 2q-1.3 0-2-.7', 1.6],
  ],
  '☕': [
    ['#aab2bb', 'M8 2q-1.5 2 0 3.5M12 2q-1.5 2 0 3.5', 1.2],
    ['#d7372d', 'M17 11a3 3 0 0 1 0 6', 2],
    ['#d7372d', 'M4 9h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6Z'],
    ['#b52a22', E(11, 21.6, 8, 1.5)],
  ],
  '🥄': [
    ['#b7bec6', 'M12 10v12', 2.6],
    ['#b7bec6', E(12, 6, 4, 5)],
    ['#d9dfe5', E(12, 6, 2.5, 3.3)],
  ],
  '✅': [['#2e9d57', R(2, 2, 20, 20, 4)], ['#ffffff', 'M6.5 12.5l4 4l7-8.5', 3]],
  '❌': [['#e53935', 'M5 5l14 14M19 5L5 19', 4]],
  '⛔': [['#e53935', C(12, 12, 10)], ['#ffffff', R(5, 10.3, 14, 3.4, 0.8)]],
  '🟢': [['#2e9d57', C(12, 12, 9)]],
  '🟫': [['#8a5a33', R(3, 3, 18, 18, 2)]],
  '⚫': [['cur', C(12, 12, 6)]],
  '🎵': [['cur', `${E(7, 18, 3, 2.2)}${E(17, 16, 3, 2.2)}M9 4l11.6-2v3.5L9 7.5Z`], ['cur', 'M9.8 18V5M19.8 16V3', 1.8]],
  '🌀': [['cur', 'M12 12a1.5 1.5 0 0 1 3 0a3 3 0 0 1-6 0a4.5 4.5 0 0 1 9 0a6 6 0 0 1-12 0a7.5 7.5 0 0 1 15 0', 2]],

  // ---- the buttons (drawn in the colour of their text)
  '🔊': [['cur', 'M3 9h4l6-5v16l-6-5H3Z'], ['cur', 'M16 8.5a5 5 0 0 1 0 7M18.8 5.5a9 9 0 0 1 0 13', 2]],
  '🔇': [['cur', 'M3 9h4l6-5v16l-6-5H3Z'], ['cur', 'M16 9l6 6M22 9l-6 6', 2]],
  '⛶': [['cur', 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6', 2.4]],
  '🔄': [['cur', 'M19 12a7 7 0 1 1-2.1-5', 2.4], ['cur', 'M15 3l6.2 1.2L19.5 10Z']],
  '➖': [['cur', R(4, 10.5, 16, 3, 1.5)]],
  '➕': [['cur', `${R(4, 10.5, 16, 3, 1.5)}${R(10.5, 4, 3, 16, 1.5)}`]],
  '⬆': [['cur', 'M12 3l8 8h-5v10H9V11H4Z']],
  '⬇': [['cur', 'M12 21l8-8h-5V3H9v10H4Z']],
  '⬅': [['cur', 'M3 12l8-8v5h10v6H11v5Z']],
  '➡': [['cur', 'M21 12l-8-8v5H3v6h10v5Z']],
  '🚩': [['#6b7580', 'M5 2v20', 1.8], ['#e53935', 'M5.5 3H19l-3 4.5l3 4.5H5.5Z']],
};

/* ------------------------------------------------------------ finding them in a text */

/** The variation selector that asks for the emoji look (️), dropped when matching. */
const VS16 = '️';

const KEYS = Object.keys(ICONS).sort((a, b) => b.length - a.length);
const escape = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Any emoji with a drawing, with its optional variation selector. */
const FIND = new RegExp(`(?:${KEYS.map(escape).join('|')})${VS16}?`, 'gu');
/** A quick test, without the /g state. */
const HAS = new RegExp(FIND.source, 'u');

/** True when the text has a drawn emoji. */
export function hasIcons(/** @type {string} */ text) {
  return HAS.test(text);
}

/**
 * The text cut into plain parts and emoji with a drawing (each emoji
 * without its variation selector). Kept for the texts drawn again at every
 * frame on the canvas, so they are cut only once.
 * @type {Map<string, string[]>}
 */
const pieces = new Map();
const PIECES_MAX = 300;

/**
 * @param {string} text
 * @returns {string[]} even indexes: text; odd indexes: an emoji
 */
function split(text) {
  let out = pieces.get(text);
  if (out) return out;
  out = [];
  let last = 0;
  FIND.lastIndex = 0;
  for (let m = FIND.exec(text); m; m = FIND.exec(text)) {
    out.push(text.slice(last, m.index), m[0].replace(VS16, ''));
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  if (pieces.size >= PIECES_MAX) pieces.clear();
  pieces.set(text, out);
  return out;
}

/* ------------------------------------------------------------ in the page */

const SVG_NS = 'http://www.w3.org/2000/svg';
/** @type {Map<string, SVGSVGElement>} one finished picture per emoji, cloned where needed */
const svgs = new Map();

/**
 * The picture of an emoji, as an <svg> the size of the text around it.
 * @param {string} emoji  a key of ICONS
 * @returns {SVGSVGElement}
 */
export function iconNode(emoji) {
  let svg = svgs.get(emoji);
  if (!svg) {
    svg = /** @type {SVGSVGElement} */ (document.createElementNS(SVG_NS, 'svg'));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('data-emoji', emoji);
    // the size of an emoji in the same text, without any stylesheet
    svg.setAttribute('style', 'display:inline-block;width:1.2em;height:1.2em;vertical-align:-0.22em;flex:none;overflow:visible');
    for (const layer of ICONS[emoji] ?? []) {
      const path = document.createElementNS(SVG_NS, 'path');
      const color = layer[0] === 'cur' ? 'currentColor' : layer[0];
      path.setAttribute('d', layer[1]);
      if (layer[2]) {
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', String(layer[2]));
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
      } else {
        path.setAttribute('fill', color);
        if (layer[3] === 'evenodd') path.setAttribute('fill-rule', 'evenodd');
      }
      svg.append(path);
    }
    svgs.set(emoji, svg);
  }
  return /** @type {SVGSVGElement} */ (svg.cloneNode(true));
}

/**
 * A text as nodes: its words, and a picture for every emoji with a drawing.
 * @param {string} text
 * @returns {Array<string | SVGSVGElement>}
 */
export function withIcons(text) {
  if (!hasIcons(text)) return [text];
  const parts = split(text);
  /** @type {Array<string | SVGSVGElement>} */
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    if (i % 2) out.push(iconNode(parts[i]));
    else if (parts[i]) out.push(parts[i]);
  }
  return out;
}

/**
 * Puts a text in an element (like textContent), with the emoji drawn.
 * @param {Element} node
 * @param {string} text
 */
export function setText(node, text) {
  if (!hasIcons(text)) node.textContent = text;
  else node.replaceChildren(...withIcons(text));
}

/** Tags whose text is not shown as such. */
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT', 'TITLE', 'OPTION']);

/**
 * Draws the emoji written in the page's HTML (the buttons, the titles):
 * once, when the page starts.
 * @param {Node} [root]
 */
export function iconizeTree(root = document.body) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement && SKIP.has(n.parentElement.tagName)) || !hasIcons(n.nodeValue ?? '')
      ? NodeFilter.FILTER_REJECT
      : NodeFilter.FILTER_ACCEPT,
  });
  /** @type {Text[]} */
  const found = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) found.push(/** @type {Text} */ (n));
  for (const text of found) text.replaceWith(...withIcons(text.nodeValue ?? ''));
}

/* ------------------------------------------------------------ on the canvas */

/** @type {Map<string, Path2D[]>} */
const paths = new Map();
const canPath = typeof Path2D === 'function';

/**
 * Draws an emoji's picture, centred on x, y, `size` units wide.
 * @param {CanvasRenderingContext2D} c
 * @param {string} emoji  an emoji (with or without its variation selector)
 * @param {number} x
 * @param {number} y
 * @param {number} size
 */
export function drawIcon(c, emoji, x, y, size) {
  const key = emoji.replace(VS16, '');
  const layers = ICONS[key];
  if (!layers || !canPath) {
    // no drawing (or a very old browser): the emoji, as text
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `${size}px system-ui, sans-serif`;
    c.fillText(emoji, x, y);
    c.restore();
    return;
  }
  let list = paths.get(key);
  if (!list) {
    list = layers.map(l => new Path2D(l[1]));
    paths.set(key, list);
  }
  c.save();
  const cur = c.fillStyle;
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    const color = l[0] === 'cur' ? cur : l[0];
    if (l[2]) {
      c.strokeStyle = color;
      c.lineWidth = l[2];
      c.stroke(list[i]);
    } else {
      c.fillStyle = color;
      c.fill(list[i], l[3] === 'evenodd' ? 'evenodd' : 'nonzero');
    }
  }
  c.restore();
}

/** The size of the font set on the canvas, in its units. */
function fontSize(/** @type {CanvasRenderingContext2D} */ c) {
  const m = /(\d+(?:\.\d+)?)px/.exec(c.font);
  return m ? Number(m[1]) : 16;
}

/** How wide an emoji's picture is, next to text of this size. */
const ICON_EM = 1.2;
/** The room left on each side of a picture. */
const ICON_GAP = 0.04;

/**
 * How wide a text is with its emoji drawn (like measureText().width).
 * @param {CanvasRenderingContext2D} c
 * @param {string} text
 */
export function measureTextIcons(c, text) {
  if (!hasIcons(text)) return c.measureText(text).width;
  const parts = split(text);
  const em = fontSize(c);
  let w = 0;
  for (let i = 0; i < parts.length; i++) {
    w += i % 2 ? em * (ICON_EM + 2 * ICON_GAP) : (parts[i] ? c.measureText(parts[i]).width : 0);
  }
  return w;
}

/**
 * Writes a text on the canvas (like fillText), its emoji drawn: with the
 * canvas's font, colour, textAlign and textBaseline.
 * @param {CanvasRenderingContext2D} c
 * @param {string} text
 * @param {number} x
 * @param {number} y
 */
export function fillTextIcons(c, text, x, y) {
  if (!hasIcons(text)) {
    c.fillText(text, x, y);
    return;
  }
  const parts = split(text);
  const em = fontSize(c);
  const width = measureTextIcons(c, text);
  const align = c.textAlign;
  let left = x;
  if (align === 'center') left = x - width / 2;
  else if (align === 'right' || align === 'end') left = x - width;
  // the middle of the letters, for the pictures
  const base = c.textBaseline;
  const mid = base === 'middle' ? y
    : base === 'top' || base === 'hanging' ? y + em * 0.5
      : base === 'bottom' || base === 'ideographic' ? y - em * 0.5
        : y - em * 0.33;
  c.textAlign = 'left';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2) {
      const w = em * (ICON_EM + 2 * ICON_GAP);
      drawIcon(c, parts[i], left + w / 2, mid, em * ICON_EM);
      left += w;
    } else if (parts[i]) {
      c.fillText(parts[i], left, y);
      left += c.measureText(parts[i]).width;
    }
  }
  c.textAlign = align;
}

/** The emoji that have a drawing (for the tests). */
export const ICON_KEYS = KEYS;
