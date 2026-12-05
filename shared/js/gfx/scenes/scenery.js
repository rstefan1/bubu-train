/**
 * @file Painted backdrops for the station missions: a landscape seen from
 * the side (a sky with a soft sun and clouds, rolling hills in layers with
 * trees on them, a field with grass, flowers or fallen leaves) and a ground
 * seen from above (a meadow, a beach or an autumn grass, mottled, with tufts,
 * flowers and pebbles), in the colours of a season.
 *
 * A backdrop is rich (hundreds of shapes, gradients), so it is painted ONCE
 * into an offscreen canvas and then only copied each frame: as cheap as a
 * flat fill. Only one backdrop is kept (one mission is shown at a time), at
 * a resolution capped so that it never takes more than a few megabytes on a
 * sharp screen (a backdrop may be a little soft; what the child touches is
 * drawn sharp on top). It is painted again only when the screen changes
 * shape, and given back when the mission ends (releaseScenery).
 */

import { TAU } from '../../core/math.js';
import { canvasBytes, createOffscreen, releaseCanvas, sharpEnough } from '../../core/canvas-cache.js';
import { createRng } from '../../core/random.js';
import { drawLeafyTree, fillCircle } from '../shapes.js';

/**
 * @typedef {'spring' | 'summer' | 'autumn'} Season
 * @typedef {'meadow' | 'sand' | 'autumn' | 'gravel'} GroundKind
 */

/** At most this many device pixels in a backdrop (≈ 9 MB). */
const MAX_PIXELS = 2.3e6;

/** The colours of each season. */
const PALETTES = {
  spring: {
    sky: ['#7ec8f0', '#c8ecfb', '#f4fbff'],
    hills: ['#b9d9b0', '#94c77f', '#74b35a'],
    crowns: ['#7cb342', '#8bc34a', '#9ccc65'],
    dots: ['#ffffff', '#f8bbd0', '#fce4ec'],
    field: ['#9ed36a', '#6fae3c'],
    tuft: '#558b2f',
    flowers: ['#ffffff', '#fff176', '#f48fb1', '#ce93d8'],
  },
  summer: {
    sky: ['#4fb3ec', '#a6ddf8', '#fff6dc'],
    hills: ['#b8d4a2', '#8fbf6a', '#6ea64a'],
    crowns: ['#558b2f', '#689f38', '#7cb342'],
    dots: null,
    field: ['#b5d96a', '#7fb03d'],
    tuft: '#5b8c2a',
    flowers: ['#ffeb3b', '#ffffff', '#ff7043', '#ba68c8'],
  },
  autumn: {
    sky: ['#76b7e6', '#c3e2f5', '#fde9c4'],
    hills: ['#c9c6b4', '#c99a52', '#a39a45'],
    crowns: ['#e67e22', '#d35400', '#f1c40f', '#c0392b', '#8bab3c'],
    dots: null,
    field: ['#c9bf6a', '#9a8f3e'],
    tuft: '#7a6a2a',
    flowers: ['#e67e22', '#d35400', '#f1c40f', '#a0522d'],
  },
};

const GROUNDS = {
  meadow: { base: ['#a5d66f', '#7fbf4a'], patches: ['#b6df85', '#8cc457', '#74b23f'], tuft: '#5d9a2f', bits: ['#ffffff', '#fff176', '#f8bbd0', '#ffffff'], bitKind: 'flower' },
  sand: { base: ['#f6e3b4', '#ecd096'], patches: ['#f9ebc6', '#e8c98a', '#f1d9a6'], tuft: '#c9a96a', bits: ['#ffffff', '#f8bbd0', '#d7ccc8', '#ffe0b2'], bitKind: 'shell' },
  gravel: { base: ['#cdbf9f', '#b5a684'], patches: ['#d8ccb0', '#a99b7b', '#c2b391'], tuft: '#8a8f4a', bits: ['#9e9e9e', '#8d8070', '#d7ccc8', '#a1887f'], bitKind: 'pebble' },
  autumn: { base: ['#b9b663', '#97974a'], patches: ['#c7c372', '#a6a352', '#8f8c42'], tuft: '#6f6a2c', bits: ['#e67e22', '#d35400', '#f1c40f', '#c0392b'], bitKind: 'leaf' },
};

/** The one backdrop kept. @type {{key: string, ratio: number[], canvas: HTMLCanvasElement, x: number, y: number, w: number, h: number} | null} */
let held = null;

/** Gives the backdrop's memory back (when a mission ends). */
export function releaseScenery() {
  if (held) releaseCanvas(held.canvas);
  held = null;
}

/** Memory the backdrop takes now (for the debug overlay). */
export const sceneryBytes = () => canvasBytes(held?.canvas);

/**
 * Copies the backdrop for `key` over the whole visible stage, painting it
 * first if needed. Also for a mission's own backdrop (a still picture that
 * would cost many drawing calls in every frame).
 * @param {CanvasRenderingContext2D} c
 * @param {import('../../core/stage.js').Stage} stage
 * @param {string} key   everything the painting depends on
 * @param {(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void} paint
 */
export function blit(c, stage, key, paint) {
  const x = stage.viewLeft;
  const y = stage.viewTop;
  const w = stage.viewRight - x;
  const h = stage.viewBottom - y;
  const full = stage.pixelRatio;
  const ratio = Math.min(full, Math.sqrt(MAX_PIXELS / (w * h)));
  const shape = `${key}|${Math.round(x)}|${Math.round(y)}|${Math.round(w)}|${Math.round(h)}`;
  if (!held || held.key !== shape || !sharpEnough(held.ratio, [ratio])) {
    releaseScenery();
    const off = createOffscreen({ x, y, width: w, height: h, ratio });
    paint(off.ctx, x, y, w, h);
    held = { key: shape, ratio: [ratio], canvas: off.canvas, x, y, w, h };
  }
  c.drawImage(held.canvas, held.x, held.y, held.w, held.h);
}

/**
 * A landscape seen from the side: the sky, the sun and clouds, two layers
 * of hills with trees, and a field from `horizon` down.
 * @param {CanvasRenderingContext2D} c
 * @param {import('../../core/stage.js').Stage} stage
 * @param {Season} season
 * @param {number} horizon  where the field begins (stage units)
 * @param {{trees?: boolean, flowers?: boolean, sunX?: number}} [o]
 */
export function drawLandscape(c, stage, season, horizon, o = {}) {
  const key = `land|${season}|${Math.round(horizon)}|${o.trees !== false}|${o.flowers !== false}|${o.sunX ?? 0.78}`;
  blit(c, stage, key, (g, x, y, w, h) => paintLandscape(g, x, y, w, h, PALETTES[season], horizon, o));
}

/**
 * The seaside seen from the beach: the sky (blue, or warm towards evening)
 * with the sun and clouds, the sea out to the horizon with a far sail and
 * the glitter of the sun, and the sand with ripples, shells, pebbles and a
 * few tufts of dune grass. The waves and the foam move, so they are drawn
 * each frame on top (drawBeachWaves, drawBeachFoam in summer.js).
 * @param {CanvasRenderingContext2D} c
 * @param {import('../../core/stage.js').Stage} stage
 * @param {number} sea     the horizon
 * @param {number} shore   where the water meets the sand
 * @param {number} [sunset] 0..1
 */
export function drawSeaside(c, stage, sea, shore, sunset = 0) {
  blit(c, stage, `sea|${Math.round(sea)}|${Math.round(shore)}|${sunset}`, (g, x, y, w, h) => paintSeaside(g, x, y, w, h, sea, shore, sunset));
}

/**
 * A ground seen from above, over the whole screen.
 * @param {CanvasRenderingContext2D} c
 * @param {import('../../core/stage.js').Stage} stage
 * @param {GroundKind} kind
 */
export function drawGround(c, stage, kind) {
  blit(c, stage, `ground|${kind}`, (g, x, y, w, h) => paintGround(g, x, y, w, h, GROUNDS[kind]));
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {typeof PALETTES.spring} P
 * @param {number} horizon
 * @param {{trees?: boolean, flowers?: boolean, sunX?: number}} o
 */
function paintLandscape(c, x, y, w, h, P, horizon, o) {
  const rng = createRng(7);
  const bottom = y + h;
  // the sky, lighter towards the horizon
  const sky = c.createLinearGradient(0, y, 0, horizon);
  sky.addColorStop(0, P.sky[0]);
  sky.addColorStop(0.6, P.sky[1]);
  sky.addColorStop(1, P.sky[2]);
  c.fillStyle = sky;
  c.fillRect(x, y, w, horizon - y + 2);
  // the sun with its soft halo
  const sunX = x + w * (o.sunX ?? 0.78);
  const sunY = y + Math.max(90, (horizon - y) * 0.28);
  const halo = c.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, 'rgba(255,248,214,0.9)');
  halo.addColorStop(1, 'rgba(255,248,214,0)');
  c.fillStyle = halo;
  c.fillRect(sunX - 260, sunY - 260, 520, 520);
  c.fillStyle = '#fff6cf';
  fillCircle(c, sunX, sunY, 46);
  // puffy clouds, flat at the bottom
  for (let i = 0; i < 4; i++) {
    const cx = x + w * (0.08 + i * 0.26 + rng() * 0.08);
    const cy = y + (horizon - y) * (0.18 + rng() * 0.3);
    if (Math.abs(cx - sunX) < 120 && Math.abs(cy - sunY) < 80) continue;
    drawCloud(c, cx, cy, 0.7 + rng() * 0.5);
  }
  // the hills: far (pale, high), middle, near (with trees)
  const layers = [
    { top: horizon - Math.min(210, (horizon - y) * 0.55), amp: 46, color: P.hills[0], trees: 0 },
    { top: horizon - Math.min(130, (horizon - y) * 0.36), amp: 30, color: P.hills[1], trees: 0.5 },
    { top: horizon - Math.min(60, (horizon - y) * 0.18), amp: 16, color: P.hills[2], trees: 1 },
  ];
  layers.forEach((L, li) => {
    const ph = rng() * TAU;
    const ridge = (/** @type {number} */ px) => L.top + Math.sin(px / 260 + ph) * L.amp + Math.sin(px / 97 + ph * 2) * L.amp * 0.35;
    c.fillStyle = L.color;
    c.beginPath();
    c.moveTo(x, horizon + 4);
    for (let px = x; px <= x + w + 20; px += 20) c.lineTo(px, ridge(px));
    c.lineTo(x + w, horizon + 4);
    c.closePath();
    c.fill();
    if (o.trees !== false && L.trees) {
      const step = li === 1 ? 70 : 110;
      for (let px = x + rng() * step; px < x + w; px += step * (0.6 + rng() * 0.9)) {
        const th = (li === 1 ? 40 : 70) * (0.8 + rng() * 0.5);
        const gy = Math.min(ridge(px) + 6 + rng() * (horizon - ridge(px)) * 0.5, horizon);
        drawLeafyTree(c, px, gy, th, P.crowns[Math.floor(rng() * P.crowns.length)], rng, 0, P.dots);
      }
    }
  });
  // the field: lighter far away, richer near, with soft bands across it
  const field = c.createLinearGradient(0, horizon, 0, bottom);
  field.addColorStop(0, P.field[0]);
  field.addColorStop(1, P.field[1]);
  c.fillStyle = field;
  c.fillRect(x, horizon, w, bottom - horizon);
  c.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 4; i++) {
    const by = horizon + (bottom - horizon) * (0.12 + i * 0.24);
    c.beginPath();
    c.ellipse(x + w * (0.2 + rng() * 0.6), by, w * (0.5 + rng() * 0.3), (bottom - horizon) * 0.06, 0, 0, TAU);
    c.fill();
  }
  // tufts and flowers, smaller and fewer far away
  const n = Math.round((w * (bottom - horizon)) / 5200);
  for (let i = 0; i < n; i++) {
    const fy = horizon + 8 + rng() * (bottom - horizon - 8);
    const near = (fy - horizon) / Math.max(1, bottom - horizon);
    const s = 0.5 + near * 0.9;
    const fx = x + rng() * w;
    if (rng() < 0.62) drawTuft(c, fx, fy, s, P.tuft);
    else if (o.flowers !== false) drawBit(c, fx, fy, s, P.flowers[Math.floor(rng() * P.flowers.length)], P === PALETTES.autumn ? 'leaf' : 'flower', rng);
  }
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} sea
 * @param {number} shore
 * @param {number} k   sunset 0..1
 */
function paintSeaside(c, x, y, w, h, sea, shore, k) {
  const rng = createRng(5);
  const bottom = y + h;
  const mix = (/** @type {number[]} */ a, /** @type {number[]} */ b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
  const sky = c.createLinearGradient(0, y, 0, sea);
  sky.addColorStop(0, mix([62, 160, 230], [120, 120, 190]));
  sky.addColorStop(0.65, mix([150, 212, 245], [255, 170, 120]));
  sky.addColorStop(1, mix([232, 247, 252], [255, 214, 150]));
  c.fillStyle = sky;
  c.fillRect(x, y, w, sea - y + 1);
  const sunX = x + w * 0.72;
  const sunY = k ? sea - (sea - y) * 0.16 : y + Math.max(80, (sea - y) * 0.3);
  const halo = c.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, k ? 'rgba(255,200,120,0.9)' : 'rgba(255,250,220,0.9)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = halo;
  c.fillRect(sunX - 240, sunY - 240, 480, 480);
  c.fillStyle = k ? '#ffcc80' : '#fff7d1';
  fillCircle(c, sunX, sunY, 44);
  for (let i = 0; i < 3; i++) {
    const cx = x + w * (0.1 + i * 0.3 + rng() * 0.08);
    const cy = y + (sea - y) * (0.2 + rng() * 0.3);
    if (Math.abs(cx - sunX) > 140) drawCloud(c, cx, cy, 0.6 + rng() * 0.4);
  }
  // the sea: deep blue at the horizon, turquoise near the shore
  const water = c.createLinearGradient(0, sea, 0, shore);
  water.addColorStop(0, k ? '#3a5f95' : '#13609e');
  water.addColorStop(0.55, k ? '#4f86b2' : '#1f8fcf');
  water.addColorStop(1, k ? '#6fb0c8' : '#4cc9d9');
  c.fillStyle = water;
  c.fillRect(x, sea, w, shore - sea + 2);
  // the glitter of the sun on the water, under the sun
  c.fillStyle = k ? 'rgba(255,214,150,0.7)' : 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 26; i++) {
    const u = rng();
    const gy = sea + 4 + u * u * (shore - sea) * 0.6;
    const spread = 30 + (gy - sea) * 0.9;
    c.fillRect(sunX + (rng() - 0.5) * spread * 2, gy, 10 + rng() * 26, 2);
  }
  // a far sail on the horizon
  const sx = x + w * 0.22;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(sx, sea - 2);
  c.lineTo(sx + 2, sea - 30);
  c.lineTo(sx + 20, sea - 4);
  c.closePath();
  c.fill();
  c.fillStyle = '#37474f';
  c.fillRect(sx - 8, sea - 4, 30, 4);
  // the sand: wet and darker near the water, dry and pale further up
  const sand = c.createLinearGradient(0, shore, 0, bottom);
  sand.addColorStop(0, '#e2c48a');
  sand.addColorStop(0.12, '#f3dca6');
  sand.addColorStop(1, '#f8e7bf');
  c.fillStyle = sand;
  c.fillRect(x, shore, w, bottom - shore);
  // ripples left by the wind
  c.strokeStyle = 'rgba(190,150,90,0.22)';
  c.lineWidth = 2;
  for (let i = 0; i < Math.round((w * (bottom - shore)) / 9000); i++) {
    const rx = x + rng() * w;
    const ry = shore + 30 + rng() * (bottom - shore - 30);
    c.beginPath();
    c.moveTo(rx - 26, ry);
    c.quadraticCurveTo(rx, ry - 6, rx + 26, ry);
    c.stroke();
  }
  // shells and pebbles, and dune grass at the bottom
  for (let i = 0; i < Math.round((w * (bottom - shore)) / 7000); i++) {
    drawBit(c, x + rng() * w, shore + 24 + rng() * (bottom - shore - 24), 1 + rng() * 0.4, GROUNDS.sand.bits[Math.floor(rng() * 4)], 'shell', rng);
  }
  for (let px = x + rng() * 140; px < x + w; px += 120 + rng() * 220) drawTuft(c, px, bottom - 6 - rng() * 30, 1.6 + rng() * 0.8, '#9aa95a');
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {typeof GROUNDS.meadow} G
 */
function paintGround(c, x, y, w, h, G) {
  const rng = createRng(11);
  const base = c.createLinearGradient(x, y, x + w * 0.3, y + h);
  base.addColorStop(0, G.base[0]);
  base.addColorStop(1, G.base[1]);
  c.fillStyle = base;
  c.fillRect(x, y, w, h);
  // soft patches of lighter and darker colour (no flat colour anywhere)
  const patches = Math.round((w * h) / 16000);
  for (let i = 0; i < patches; i++) {
    c.fillStyle = G.patches[i % G.patches.length];
    c.globalAlpha = 0.16 + rng() * 0.18;
    c.beginPath();
    c.ellipse(x + rng() * w, y + rng() * h, 30 + rng() * 80, 18 + rng() * 40, rng() * Math.PI, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  const n = Math.round((w * h) / 3800);
  for (let i = 0; i < n; i++) {
    const fx = x + rng() * w;
    const fy = y + rng() * h;
    if (rng() < (G.bitKind === 'pebble' ? 0.12 : 0.6)) drawTuft(c, fx, fy, 0.9 + rng() * 0.5, G.tuft);
    else drawBit(c, fx, fy, 0.9 + rng() * 0.4, G.bits[Math.floor(rng() * G.bits.length)], G.bitKind, rng);
  }
}

/**
 * A cloud: a few puffs on a flat bottom, white with a faint shade below.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function drawCloud(c, x, y, s) {
  c.fillStyle = 'rgba(210,225,240,0.8)';
  c.beginPath();
  c.ellipse(x, y + 10 * s, 92 * s, 18 * s, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  for (const [dx, dy, r] of [[-56, 0, 30], [-18, -20, 42], [26, -12, 36], [62, 2, 26]]) {
    c.moveTo(x + (dx + r) * s, y + dy * s);
    c.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
  }
  c.fill();
  c.fillRect(x - 86 * s, y, 172 * s, 12 * s);
}

/**
 * A tuft of grass: a few blades fanned out.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s
 * @param {string} color
 */
function drawTuft(c, x, y, s, color) {
  c.strokeStyle = color;
  c.lineWidth = 2.2 * s;
  c.lineCap = 'round';
  c.beginPath();
  for (const a of [-0.5, -0.15, 0.2, 0.55]) {
    c.moveTo(x, y);
    c.quadraticCurveTo(x + a * 6 * s, y - 7 * s, x + a * 14 * s, y - 14 * s * (1 - Math.abs(a) * 0.5));
  }
  c.stroke();
}

/**
 * A little thing on the ground: a flower (five petals and a heart), a
 * shell, or a fallen leaf.
 * @param {CanvasRenderingContext2D} c
 * @param {number} x
 * @param {number} y
 * @param {number} s
 * @param {string} color
 * @param {string} kind
 * @param {() => number} rng
 */
function drawBit(c, x, y, s, color, kind, rng) {
  if (kind === 'flower') {
    c.fillStyle = color;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      fillCircle(c, x + Math.cos(a) * 4 * s, y + Math.sin(a) * 4 * s, 3.4 * s);
    }
    c.fillStyle = '#f9a825';
    fillCircle(c, x, y, 2.4 * s);
  } else if (kind === 'pebble') {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, 4 * s, 3 * s, rng() * TAU, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    fillCircle(c, x - s, y - s, 1.2 * s);
  } else if (kind === 'shell') {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, 5 * s, 4 * s, rng() * TAU, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(120,90,60,0.35)';
    c.lineWidth = 1;
    c.stroke();
  } else {
    c.save();
    c.translate(x, y);
    c.rotate(rng() * TAU);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, -7 * s);
    c.quadraticCurveTo(6 * s, -2 * s, 0, 6 * s);
    c.quadraticCurveTo(-6 * s, -2 * s, 0, -7 * s);
    c.fill();
    c.restore();
  }
}
